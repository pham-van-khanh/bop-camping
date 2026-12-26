<?php

namespace App\Http\Controllers\Shop;

use App\Http\Controllers\Concerns\ParsesRentalRange;
use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Combo;
use App\Models\ComboImage;
use App\Models\ComboItem;
use App\Models\Product;
use App\Models\Review;
use App\Models\ServiceLocation;
use App\Services\AvailabilityService;
use App\Services\MediaVariantService;
use App\Services\SeoService;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ComboController extends Controller
{
    use ParsesRentalRange;

    public function __construct(private AvailabilityService $availability, private SeoService $seo) {}

    /** Combo bán được: đang active và có ít nhất 1 món. */
    private function sellable()
    {
        return Combo::active()
            ->whereHas('items')
            ->with(['items.product.serviceLocations', 'serviceLocations', 'images'])
            ->orderBy('sort_order')
            ->orderBy('name');
    }

    /** GET /combos — danh sách combo + date-picker chung (?start=&end=). */
    public function index(Request $request): Response
    {
        [$start, $end] = $this->parseRange($request);

        // ?vi-tri= vừa LỌC combo (chỉ trả combo được gán kho đó) vừa dùng để tính khả dụng đúng kho
        // (bopcamping-zdeh — combo giờ có kho riêng, không còn dùng chung logic "không lọc" cũ).
        $openLocations = ServiceLocation::open()->ordered()->get();
        $locParam = $request->query('vi-tri', '');
        $activeLocation = is_string($locParam) && $locParam !== ''
            ? $openLocations->firstWhere('slug', $locParam)
            : null;

        $comboModels = $this->sellable()
            ->when(
                $activeLocation,
                fn ($q) => $q->whereHas('serviceLocations', fn ($q2) => $q2->whereKey($activeLocation->id))
            )
            ->get();
        $hasRange = $start && $end;

        // 1 query cho toàn bộ món con của mọi combo (trước đây N combo × M món = N×M query).
        $availability = $hasRange
            ? $this->availability->comboQuantitiesFor($comboModels, $start, $end, $activeLocation)
            : [];

        // Đếm 1 lần cho cả danh sách — trong shape() sẽ thành 1 query/combo (N+1).
        $openLocationCount = $openLocations->count();
        $this->warmImages($comboModels);

        $combos = $comboModels->map(function (Combo $combo) use ($hasRange, $availability, $openLocationCount) {
            $shaped = $this->shape($combo, $openLocationCount);
            // Còn/hết theo khoảng ngày đã chọn — null khi khách chưa chọn ngày
            $shaped['available'] = $hasRange ? ($availability[$combo->id] ?? 0) : null;
            $shaped['in_range'] = $hasRange ? ($shaped['available'] >= 1) : null;

            return $shaped;
        });

        if ($hasRange) {
            // Combo đặt được lên trước, giữ thứ tự phụ (sort_order, name) — sort của PHP 8 là stable.
            $combos = $combos->sortByDesc(fn (array $c) => $c['in_range'] ? 1 : 0)->values();
        }

        return Inertia::render('Combos', [
            // Không khai seo riêng thì rơi vào mặc định site-wide, tức là với Google trang
            // này trùng hệt trang chủ (bopcamping-u3u3).
            'seo' => $this->seo->page(
                'Combo thuê đồ cắm trại trọn bộ',
                $this->listDescription($comboModels),
                jsonld: [
                    $this->seo->breadcrumb([
                        ['Trang chủ', url('/')],
                        ['Combo', url('/combos')],
                    ]),
                    // ItemList để Google hiểu đây là trang DANH SÁCH và biết có gì trong
                    // đó, thay vì chỉ thấy một trang chữ (bopcamping-gyg8). Dùng thứ tự
                    // đang render — khách thấy sao thì khai vậy.
                    $this->comboListJsonLd($combos),
                ],
            ),
            'combos' => $combos,
            'service_locations' => $openLocations->map(fn (ServiceLocation $l) => [
                'name' => $l->name,
                'slug' => $l->slug,
            ])->values(),
            'filters' => [
                'start' => $start?->toDateString() ?? '',
                'end' => $end?->toDateString() ?? '',
                'vi_tri' => $activeLocation ? $activeLocation->slug : '',
            ],
            'range_summary' => $hasRange ? [
                'days' => $start->diffInDays($end) + 1,
                'unavailable_count' => $combos->where('in_range', false)->count(),
            ] : null,
        ]);
    }

    /** GET /combos/{slug} — chi tiết combo: gallery, so sánh giá, check tồn kho, đánh giá. */
    public function show(string $slug): Response
    {
        /** @var Combo $combo */
        $combo = $this->sellable()->where('slug', $slug)->firstOrFail();

        $this->warmImages([$combo]);
        $shaped = $this->shape($combo, ServiceLocation::open()->count());
        // FAQ riêng của combo: chỉ trang chi tiết cần, không chở theo ở danh sách.
        $shaped['faqs'] = $combo->faqs ?? [];

        $reviewCount = $combo->reviews()->where('status', 'approved')->count();
        $reviewAvg = $combo->averageRating();
        // Một lần query cho cả carousel lẫn JSON-LD `review` (markup = đúng thứ đang hiện).
        $approvedReviews = $combo->approvedReviews()->with(['images', 'orderItem'])->limit(20)->get();

        $seoDesc = $this->seo->comboDescription($combo);

        // Tên combo là tên thương hiệu ("Relax"), không khớp truy vấn nào. Có phụ đề thì
        // đưa phụ đề (chứa từ khoá) lên ĐẦU title; chưa có thì mở đầu bằng "Thuê combo".
        $seoTitle = $combo->subtitle
            ? $combo->subtitle.' — '.$combo->name.' | BỐP CAMPING'
            : $this->seo->rentComboName($combo->name).' trọn bộ | BỐP CAMPING';

        // Combo chưa có ảnh thì rơi về bìa thương hiệu 1200x630 (bopcamping-marf).
        // Dùng file GỐC như trang sản phẩm: không phải app chat nào cũng bóc được ảnh WebP.
        $cover = $combo->images->first();
        $seoImage = $cover ? Storage::disk('media')->url($cover->path) : url('/images/og-cover.jpg');

        return Inertia::render('ComboDetail', [
            'combo' => $shaped,
            'stores' => $this->storesFor($combo),
            'reviews' => $this->reviews($approvedReviews),
            'review_summary' => ['count' => $reviewCount, 'avg' => $reviewAvg],
            'seo' => $this->seo->page(
                $seoTitle,
                $seoDesc,
                $seoImage,
                // Trước đây chi tiết combo chỉ có title/desc, thiếu hẳn Product + Breadcrumb
                // mà chi tiết sản phẩm đã có (bopcamping-u3u3).
                jsonld: array_values(array_filter([
                    $this->comboJsonLd($combo, $shaped, $seoImage, $seoDesc, $reviewCount, $reviewAvg, $approvedReviews),
                    $this->seo->breadcrumb([
                        ['Trang chủ', url('/')],
                        ['Combo', url('/combos')],
                        [$combo->name, url()->current()],
                    ]),
                    // Chỉ khi combo có FAQ riêng — sinh từ đúng mảng đang hiện trên trang.
                    $this->seo->faqPage($combo->faqs ?? []),
                ])),
            ) + $this->seo->preloadImage($shaped['images'][0] ?? null),
        ]);
    }

    /**
     * GET /combos/{slug}/kha-dung?start=&end= — check tồn kho realtime (Case 4).
     *
     * Trả: số combo còn thuê được; món nào hết (tên + còn/cần); khoảng gần nhất
     * còn đủ trong 30 ngày tới; sản phẩm thay thế cùng danh mục (chỉ tham khảo).
     */
    public function availability(Request $request, string $slug): JsonResponse
    {
        $data = $request->validate([
            'start' => ['required', 'date_format:Y-m-d'],
            'end' => ['required', 'date_format:Y-m-d', 'after_or_equal:start'],
            // Có location_id → tính đúng kho khách chọn; không có → kho nhiều bộ nhất.
            'location_id' => ['nullable', 'integer', 'exists:service_locations,id'],
        ]);

        /** @var Combo $combo */
        $combo = $this->sellable()->where('slug', $slug)->firstOrFail();

        $start = Carbon::parse($data['start']);
        $end = Carbon::parse($data['end']);

        $byLocation = $this->availability->comboByLocations($combo, $start, $end);
        $stores = $combo->openServiceLocations();
        $location = $stores->firstWhere('id', (int) ($data['location_id'] ?? 0));
        $available = empty($data['location_id'])
            ? $this->availability->comboAvailable($combo, $start, $end)
            : ($byLocation[(int) $data['location_id']] ?? 0);

        $insufficient = [];
        $insufficientAt = null;
        $nextWindow = null;
        $substitutes = [];

        if ($available < 1) {
            // Giải thích theo MỘT kho cụ thể: cộng tồn các kho lại thì có khi đủ món trong khi
            // không kho nào đủ. Khách chưa chọn thì lấy kho thiếu ít món nhất.
            [$at, $rows] = ($location ? collect([$location]) : $stores)
                ->map(fn (ServiceLocation $l) => [$l, $this->availability->comboInsufficientItems($combo, $start, $end, 1, $l)])
                ->sortBy(fn (array $pair) => count($pair[1]))
                ->first() ?? [null, $this->availability->comboInsufficientItems($combo, $start, $end)];
            $insufficientAt = $at?->name;
            $insufficient = array_map(fn (array $row) => [
                'product_id' => $row['product']->id,
                'name' => $row['product']->name,
                'available' => $row['available'],
                'required' => $row['required'],
                'reason' => $row['reason'],
            ], $rows);

            $nextWindow = $this->availability->nextComboWindow($combo, $start, $end, location: $location);

            // Thay thế cùng danh mục với các món hết, còn hàng trong khoảng — v1 chỉ hiển thị
            // tham khảo, chưa cho swap trong combo (PRD 5.5).
            $categoryIds = collect($rows)->map(fn (array $row) => $row['product']->category_id)->unique();
            $excludeIds = $combo->items->pluck('product_id');
            $substitutes = Product::active()
                ->whereIn('category_id', $categoryIds)
                ->whereNotIn('id', $excludeIds)
                ->orderBy('price_per_day')
                ->limit(6)
                ->get()
                ->filter(fn (Product $p) => $this->availability->isAvailable($p, $start, $end, 1, $location))
                ->take(4)
                ->map(fn (Product $p) => [
                    'id' => $p->id,
                    'slug' => $p->slug,
                    'name' => $p->name,
                    'price_per_day' => (int) $p->price_per_day,
                    'thumbnail' => $p->thumbnail ? Storage::disk('media')->url($p->thumbnail) : null,
                ])
                ->values()
                ->all();
        }

        return response()->json([
            'available' => $available,
            'by_location' => (object) $byLocation,
            'insufficient' => $insufficient,
            'insufficient_at' => $insufficientAt,
            'next_window' => $nextWindow,
            'substitutes' => $substitutes,
        ]);
    }

    /**
     * Combo Eloquent → array cho Inertia (card + detail dùng chung).
     *
     * @param  int  $openLocationCount  số kho đang mở — TRUYỀN VÀO, đếm sẵn 1 lần ở phía gọi.
     *                                  Đếm bên trong đây = 1 query/combo (N+1) khi map danh sách.
     */
    /**
     * Danh sách cơ sở để hiện trên trang combo.
     *
     * Chủ shop chốt: mỗi combo dựng ở MỘT địa điểm cố định, nhưng vẫn hiện đủ các cơ sở và
     * KHOÁ những nơi không có — để khách (và admin) nhìn phát biết combo nằm ở đâu, thay vì
     * phải đoán từ một nhãn chữ.
     *
     * Cố ý KHÔNG ép "đúng một cơ sở" trong dữ liệu: hiện đã có combo gắn 2 cơ sở (chủ shop
     * tự chỉnh). Hàm này đúng cho cả hai — 1 nơi thì khoá cái còn lại, 2 nơi thì không khoá
     * cái nào.
     *
     * @return array<int, array{id: int, name: string, slug: string, served: bool}>
     */
    /**
     * ItemList cho trang /combos (bopcamping-gyg8).
     *
     * Trang danh sách trước đây chỉ có BreadcrumbList nên với Google nó là một trang chữ
     * không rõ chứa gì. ItemList nêu tên + link + giá từng combo, giúp Google hiểu cấu
     * trúc và có cửa hiện dạng danh sách trên SERP.
     *
     * Dạng "trang tóm tắt" của Google: mỗi ListItem CHỈ có `url` trỏ trang chi tiết, KHÔNG
     * lồng Product (bopcamping-kffr.12). Bản cũ lồng Product chỉ có tên + giá → Search
     * Console coi là 9 sản phẩm bán hàng thiếu ảnh, báo lỗi nghiêm trọng cho từng combo.
     * Product đầy đủ (ảnh, mô tả, availability) nằm ở /combos/{slug} — xem comboJsonLd().
     *
     * Khai theo ĐÚNG thứ tự đang render (đã sắp: combo đặt được lên trước) — khách thấy
     * thứ tự nào thì markup nói thứ tự đó.
     *
     * @param  Collection<int, array<string, mixed>>  $combos
     * @return array<string, mixed>
     */
    private function comboListJsonLd($combos): array
    {
        $urls = $combos->values()
            ->filter(fn (array $c) => ! empty($c['slug']))
            ->map(fn (array $c) => url('/combos/'.$c['slug']))
            ->values();

        return [
            '@context' => 'https://schema.org',
            '@type' => 'ItemList',
            'name' => 'Combo thuê đồ cắm trại',
            'numberOfItems' => $urls->count(),
            'itemListElement' => $urls->map(fn (string $url, int $i) => [
                '@type' => 'ListItem',
                'position' => $i + 1,
                'url' => $url,
            ])->all(),
        ];
    }

    /**
     * Product JSON-LD cho combo (bopcamping-u3u3, mở rộng ở bopcamping-gyg8).
     *
     * Dùng `Product` chứ không `ProductCollection`: combo bán như MỘT món — một giá,
     * một mức cọc, không cho khách tách lẻ. `price` là giá thuê/ngày trọn bộ, cùng đơn
     * vị với sản phẩm lẻ (KHÔNG phải tổng nhiều ngày).
     *
     * `aggregateRating`/`review` lấy từ đánh giá RIÊNG của combo (`reviews.combo_id`,
     * đã duyệt) — đúng những đánh giá hiện trên trang. KHÔNG mượn điểm của món bên
     * trong rồi gán cho combo: đó là bịa số, Google phạt nặng. Chưa có đánh giá thì
     * không khai gì.
     *
     * @param  array<string, mixed>  $shaped
     * @param  EloquentCollection<int, Review>  $approvedReviews
     * @return array<string, mixed>
     */
    private function comboJsonLd(Combo $combo, array $shaped, string $image, string $desc, int $reviewCount, float $reviewAvg, EloquentCollection $approvedReviews): array
    {
        // Nhiều ảnh giúp Google chọn được ảnh hợp ngữ cảnh; ảnh chính vẫn đứng đầu.
        $images = collect($shaped['images'] ?? [])
            ->pluck('url')->filter()->values()->all();

        $data = [
            '@context' => 'https://schema.org',
            '@type' => 'Product',
            'name' => $combo->name,
            'description' => $desc,
            'image' => $images ?: $image,
            'sku' => 'COMBO-'.$combo->slug,
            'category' => 'Combo thuê đồ cắm trại',
            'brand' => ['@type' => 'Brand', 'name' => SeoService::BRAND],
            // Trang này không tra tồn theo ngày (khách chưa chọn ngày ở đây) nên khai InStock
            // khi combo còn bán — đừng bịa OutOfStock lúc chưa biết.
            'offers' => $this->seo->rentalOffer((int) $combo->combo_price, true, url()->current(), 'Giá thuê trọn bộ theo ngày'),
            // Danh sách món nằm ở chữ trên trang và trong `description`. KHÔNG dùng `hasPart`
            // (chỉ dành cho tác phẩm) hay `isSimilarTo` (nghĩa là "sản phẩm tương tự").
        ];

        // Mức tiết kiệm là lợi thế bán hàng chính của combo — khai ra để Google đọc được.
        $props = [];
        if (($shaped['savings_percent'] ?? 0) > 0) {
            $props[] = [
                '@type' => 'PropertyValue',
                'name' => 'Tiết kiệm so với thuê lẻ',
                'value' => $shaped['savings_percent'].'%',
            ];
        }
        if (($shaped['deposit'] ?? 0) > 0) {
            $props[] = [
                '@type' => 'PropertyValue',
                'name' => 'Tiền cọc (hoàn lại)',
                'value' => $shaped['deposit'].' VND',
            ];
        }
        if ($props) {
            $data['additionalProperty'] = $props;
        }

        // suitable_for là SỐ NGƯỜI (không phải nhãn đối tượng) — map sang suggestedMinAge
        // thì sai, dùng PeopleAudience.suggestedMaxAge cũng sai. Diễn đạt bằng audience
        // có tên rõ ràng là an toàn và vẫn đúng nghĩa.
        if (($combo->suitable_for ?? 0) > 0) {
            $data['audience'] = [
                '@type' => 'PeopleAudience',
                'name' => 'Nhóm '.$combo->suitable_for.' người',
            ];
        }

        return $data + $this->seo->reviewMarkup($reviewCount, $reviewAvg, $approvedReviews);
    }

    /**
     * Đánh giá đã duyệt của combo, cùng hình dáng payload với đánh giá sản phẩm để
     * component ProductReviews dùng lại được nguyên (bopcamping-saeb).
     *
     * @param  EloquentCollection<int, Review>  $approved
     * @return array<int, array<string, mixed>>
     */
    private function reviews(EloquentCollection $approved): array
    {
        return $approved
            ->map(fn (Review $r) => [
                'id' => $r->id,
                'reviewer_name' => $r->publicName(),
                'rating' => $r->rating,
                'content' => $r->content,
                'meta' => trim(($r->orderItem ? $r->orderItem->days.' ngày · ' : '').'Tháng '.$r->created_at->format('n, Y')),
                'media' => $r->images->map(fn ($m) => [
                    'type' => $m->type,
                    'url' => Storage::disk('media')->url($m->path),
                ])->values(),
            ])->values()->all();
    }

    /**
     * Meta description của /combos. Chỉ kể loại đồ CÓ THẬT trong các combo (loại nằm trong
     * nhiều combo nhất đứng trước): lấy danh mục toàn shop thì từng hứa nệm hơi trong khi
     * không combo nào có.
     *
     * @param  EloquentCollection<int, Combo>  $combos
     */
    private function listDescription(EloquentCollection $combos): string
    {
        $perCombo = $combos->flatMap(fn (Combo $c) => $c->items->pluck('product.category_id')->filter()->unique());
        $rank = $perCombo->countBy()->sortDesc();
        $names = Category::whereKey($rank->keys())->pluck('name', 'id');
        $what = Str::lower($rank->keys()->map(fn (int $id) => $names[$id] ?? null)->filter()->take(3)->implode(', '));
        $from = $combos->min('combo_price');

        return 'Thuê combo đồ cắm trại trọn bộ'.($what !== '' ? ': '.$what : '').'.'
            .($from ? ' Giá từ '.$this->seo->vnd((int) $from).'/ngày.' : '')
            .' Cọc linh hoạt, trả tiền khi nhận (COD).';
    }

    private function storesFor(Combo $combo): array
    {
        $servedIds = $combo->openLocationIds();

        return ServiceLocation::open()
            ->orderBy('sort_order')
            ->get()
            ->map(fn (ServiceLocation $l) => [
                'id' => $l->id,
                'name' => $l->name,
                'slug' => $l->slug,
                'served' => in_array($l->id, $servedIds, true),
                // 0 = kho được gán combo nhưng đang thiếu hẳn món → không cho chọn.
                'sets' => $combo->setsInStockAt($l->id),
            ])
            ->values()
            ->all();
    }

    /**
     * Nạp biến thể WebP của mọi ảnh shape() sẽ dùng trong MỘT query. shape() từng trả file
     * gốc nên /combos nặng 5,7 MB (SEO audit 26/12/2026).
     *
     * @param  iterable<Combo>  $combos
     */
    private function warmImages(iterable $combos): void
    {
        $paths = [];
        foreach ($combos as $combo) {
            array_push($paths, ...$combo->images->pluck('path'), ...$combo->items->pluck('product.thumbnail'));
        }
        MediaVariantService::warm($paths);
    }

    private function shape(Combo $combo, int $openLocationCount): array
    {
        $sumIndividual = $combo->sumIndividualPrice();

        $data = [
            'id' => $combo->id,
            'name' => $combo->name,
            'slug' => $combo->slug,
            'subtitle' => $combo->subtitle,
            'description' => $combo->description,
            'combo_price' => (int) $combo->combo_price,
            'deposit' => (int) ($combo->deposit ?? 0),
            'early_return_pct' => (int) $combo->early_return_discount_pct,
            // Tắt = trang combo chỉ có ô chọn ngày, không có lựa chọn ngày/buổi (bopcamping-0gd4).
            'allows_half_day' => (bool) $combo->allows_half_day,
            'suitable_for' => $combo->suitable_for,
            'sum_individual' => $sumIndividual,
            'savings_amount' => $combo->savingsAmount(),
            'savings_percent' => $combo->savingsPercent(),
            'items' => $combo->items->map(function (ComboItem $item) {
                $thumb = $item->product?->thumbnail
                    ? MediaVariantService::payload($item->product->thumbnail)
                    : null;

                return [
                    'product_id' => $item->product_id,
                    'slug' => $item->product?->slug,
                    'name' => $item->product?->name,
                    'quantity' => $item->quantity,
                    'price_per_day' => (int) ($item->product?->price_per_day ?? 0),
                    'thumbnail' => $thumb['url'] ?? null,
                    'thumbnail_srcset' => $thumb['srcset'] ?? null,
                ];
            })->values()->all(),
            // Video không có biến thể nên payload() tự trả file gốc với srcset = null.
            'images' => $combo->images->map(function (ComboImage $img) {
                $media = MediaVariantService::payload($img->path);

                return ['url' => $media['url'], 'srcset' => $media['srcset'], 'type' => $img->type];
            })->values()->all(),
            'locations' => $combo->openLocations(),
        ];

        $data['all_locations'] = count($data['locations']) > 0
            && count($data['locations']) === $openLocationCount;

        return $data;
    }
}
