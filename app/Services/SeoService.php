<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Review;
use App\Models\ServiceLocation;
use Illuminate\Support\Str;

/**
 * Nguồn chân lý sinh meta SEO cho từng trang (Epic 5). Controller gọi rồi truyền
 * prop 'seo' qua Inertia; app.blade.php dựng title/description/OG/canonical/JSON-LD.
 */
class SeoService
{
    public const BRAND = 'BỐP CAMPING';

    /**
     * Chuẩn hoá 1 mảng seo cho trang. description tự cắt ~160 ký tự + strip tag
     * (tự sinh từ tên/mô tả). image → URL tuyệt đối; url mặc định = current.
     *
     * @param  array|null  $jsonld  JSON-LD riêng của trang (Product, BreadcrumbList...)
     */
    public function page(string $title, ?string $description = null, ?string $image = null, ?string $url = null, ?array $jsonld = null): array
    {
        $seo = [
            // Brand đúng 1 lần trong MỌI seo.title — bất biến mà client dựa vào
            // (resources/js/lib/seo.ts documentTitle không nối thêm khi đã có brand),
            // nhờ đó document.title sau hydrate trùng khít <title> server (bopcamping-ft1j).
            'title' => $this->withBrand($title),
            'description' => $this->plainText($description),
            'url' => $url ?? url()->current(),
        ];

        if ($image) {
            $seo['image'] = Str::startsWith($image, ['http://', 'https://']) ? $image : url($image);
        }
        if ($jsonld) {
            $seo['jsonld'] = $jsonld;
        }

        return array_filter($seo, fn ($v) => $v !== null);
    }

    /**
     * Biến nội dung HTML thành một dòng văn xuôi sạch cho meta description.
     *
     * strip_tags() KHÔNG chèn khoảng trắng khi gỡ thẻ, nên hai khối liền nhau dính lại.
     * Đo trên production 13/08/2026, cả 6 trang tĩnh đều hỏng:
     *   "Câu chuyện BỐP CAMPING" + "BỐP CAMPING ra đời…"  →  "CAMPINGBỐP CAMPING"
     *   "…cho khách." + "1. Khu vực phục vụ" + "Chúng tôi…" → "khách.1. Khu vực phục vụChúng tôi"
     * Đây là chữ hiện thẳng trên kết quả Google.
     *
     * Mô tả sản phẩm còn chứa xuống dòng thật (\r\n) lọt vào content="…" — meta phải là
     * MỘT dòng; xuống dòng trong đó làm hỏng cả bộ phân tích ngây thơ (chính lệnh grep
     * lúc audit cũng đọc nhầm thành "không có description").
     *
     * Thứ tự quan trọng: chèn khoảng trắng THAY cho thẻ trước, rồi mới gộp khoảng trắng,
     * rồi mới cắt — cắt trước thì đếm nhầm cả khoảng trắng thừa vào 160 ký tự.
     *
     * public vì controller chi tiết sản phẩm/combo cần chính hàm này cho cả meta lẫn
     * JSON-LD. Trước đây mỗi nơi tự viết `Str::limit(strip_tags(...))` một bản — ba bản
     * cùng một lỗi, sửa một chỗ không hết.
     */
    public function plainText(?string $html, int $limit = 160): ?string
    {
        if (blank($html)) {
            return null;
        }

        // Thẻ -> khoảng trắng (không phải xoá trắng), rồi giải mã thực thể (&amp; …).
        $text = html_entity_decode(strip_tags(preg_replace('/<[^>]*>/', ' $0', $html)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        // Mọi loại khoảng trắng (\r \n \t, cả no-break space) gộp thành một dấu cách.
        $text = trim(preg_replace('/[\s\x{00A0}]+/u', ' ', $text));

        return Str::limit($text, $limit) ?: null;
    }

    /**
     * Cụm địa điểm phục vụ cho meta/intro: "Vinh và Hà Nội". Lấy từ TÊN các cơ sở đang mở
     * (admin quản lý) nên mở/đóng cơ sở thì tự đổi — không gõ tay (bài học bopcamping-gyg8).
     * Không nối `area`: đó là chữ tự do (có khi là "Nội thành", có khi là quận) chứ không
     * phải địa danh chuẩn.
     */
    public function servedAreasPhrase(): string
    {
        $names = ServiceLocation::open()->ordered()->pluck('name')->filter()->values();

        return $names->count() > 1
            ? $names->slice(0, -1)->implode(', ').' và '.$names->last()
            : (string) $names->first();
    }

    /**
     * Description trang chủ (120–160 ký tự): từ khoá "thuê lều / đồ cắm trại" + nơi phục vụ +
     * giao tận nơi/COD. Danh mục lấy từ DB (shop không cho thuê túi ngủ — không gõ tay tên món).
     * Quá 160 thì bớt danh mục trước, giữ phần đuôi COD vì đó mới là thứ đáng đọc.
     */
    public function homeDescription(): string
    {
        $where = $this->servedAreasPhrase();
        $head = 'Thuê lều, thuê đồ cắm trại theo ngày'.($where !== '' ? " tại {$where}" : '');
        $tail = 'Giao tận nơi, cọc linh hoạt, trả tiền khi nhận (COD).';

        foreach ([3, 2, 1] as $limit) {
            // categoryPhrase() tự thêm "..." khi cắt bớt danh mục — khi đó không nối thêm
            // dấu chấm, kẻo ra "...." trên SERP (bopcamping-kffr.13).
            $phrase = $this->categoryPhrase($limit);
            $sep = str_ends_with($phrase, '...') ? ' ' : '. ';
            $text = "{$head}: {$phrase}{$sep}{$tail}";
            if (mb_strlen($text) <= 160) {
                return $text;
            }
        }

        return "{$head}. {$tail}";
    }

    /**
     * Liệt kê danh mục đang có để nhét vào description (bopcamping-gyg8).
     *
     * Trước đây description gõ tay "lều, bếp, túi ngủ, đèn trại..." — thêm/đổi tên
     * danh mục trong admin thì câu này đứng yên, y hệt bài học của FAQ. Giờ lấy thẳng
     * từ bảng `categories`.
     *
     * Khác với faqPage(): chỗ này KHÔNG phải structured data mirror nội dung trên
     * trang, chỉ là câu văn mô tả, và danh mục là taxonomy toàn site chứ không phải
     * dữ liệu riêng của một trang — nên tự query ở đây là hợp lý, không vi phạm quy
     * tắc "markup phải khớp nội dung nhìn thấy".
     *
     * Cắt ở $limit vì description chỉ có ~160 ký tự: đã đo với 6 danh mục hiện có thì
     * câu dài 179 ký tự và bị Str::limit chặt mất đuôi "cọc linh hoạt, trả tiền khi
     * nhận (COD)" — mà đuôi đó mới là thứ đáng đọc. limit=3 cho ra 141–143 ký tự, còn
     * dư chỗ nếu sau này tên danh mục dài hơn.
     *
     * Sắp theo SỐ SẢN PHẨM giảm dần chứ không theo bảng chữ cái: mặt hàng chủ lực phải
     * đứng đầu description. Xếp theo alphabet thì "Lều cắm trại" (nhiều hàng nhất) rơi
     * xuống áp chót và bị cắt, trong khi "Ba lô & Túi" lại lên đầu.
     */
    public function categoryPhrase(int $limit = 3): string
    {
        $names = Category::withCount('products')
            ->orderByDesc('products_count')
            ->orderBy('name')
            ->pluck('name')
            ->filter()
            ->values();

        if ($names->isEmpty()) {
            return 'lều, tăng bạt, bàn ghế, bếp nướng';
        }

        return Str::lower($names->take($limit)->implode(', '))
            .($names->count() > $limit ? '...' : '');
    }

    /**
     * Organization + WebSite JSON-LD (site-wide).
     *
     * PHẢI dựng ở PHP, KHÔNG được viết thẳng trong .blade.php: Laravel 11+ có directive
     * `@context`, nên chuỗi '@context' nằm trong file blade bị compiler biến thành mã
     * PHP và key JSON-LD ra thành "<?php $__contextArgs = []; ...". Đo trên production
     * 11/08: Organization, WebSite, FAQPage đều mất @context => Google không đọc được.
     * LocalBusiness thoát vì nó vốn đã dựng ở PHP.
     *
     * areaServed suy từ ServiceLocation đang mở thay vì ghi cứng ['Vinh','Hà Nội'] —
     * cùng lỗi cũ: mở cơ sở mới thì schema nói sai khu vực phục vụ.
     *
     * `description` tả TỔ CHỨC, không lấy description của trang đang xem: Organization
     * là một thực thể cố định, mô tả nó phải giống nhau ở mọi trang. Bản cũ nhét
     * $seoDesc vào nên trang sản phẩm nào thì Organization mang mô tả sản phẩm đó.
     *
     * @return array<int, array<string, mixed>>
     */
    public function siteJsonLd(): array
    {
        $areas = ServiceLocation::open()
            ->pluck('name')->filter()->unique()->values()->all();

        return [
            array_filter([
                '@context' => 'https://schema.org',
                '@type' => 'Organization',
                'name' => self::BRAND,
                'url' => url('/'),
                'logo' => url('/images/logo.png'),
                'image' => url('/images/album/forest-camp-aerial.jpg'),
                'description' => 'Cho thuê '.$this->categoryPhrase().' theo ngày. Cọc linh hoạt, trả tiền khi nhận (COD).',
                'areaServed' => $areas ?: null,
            ], fn ($v) => $v !== null),
            [
                '@context' => 'https://schema.org',
                '@type' => 'WebSite',
                'name' => self::BRAND,
                'url' => url('/'),
                'potentialAction' => [
                    '@type' => 'SearchAction',
                    'target' => url('/thiet-bi').'?q={search_term_string}',
                    'query-input' => 'required name=search_term_string',
                ],
            ],
        ];
    }

    /**
     * LocalBusiness JSON-LD — MỘT khối/cơ sở khi admin đã điền địa chỉ cụ thể (Cài đặt >
     * Điểm cắm trại), gộp chung MỘT khối generic khi chưa điền.
     *
     * Trước đây luôn khai 1 khối chung dùng `areaServed` (chỉ tên khu vực, vd "Vinh"),
     * dù `service_locations.address` đã có sẵn cột và form admin đã cho nhập từ lâu —
     * chỉ là chưa ai điền. Rich result "gần bạn"/Google Maps cần `address` (PostalAddress)
     * cụ thể mới xếp hạng local pack tốt; tên khu vực suông không đủ.
     *
     * Vinh và Hà Nội là hai CƠ SỞ THẬT (kho riêng, sản phẩm/tồn kho riêng — xem ADR
     * per-store stock), không phải một cơ sở phục vụ nhiều khu vực, nên khi đã có địa chỉ
     * thì khai MỖI cơ sở một LocalBusiness riêng — đúng hơn là nhét chung một khối.
     *
     * Trả null khi chưa có hotline (đủ dữ liệu tối thiểu cho rich result).
     *
     * @return array<int, array<string, mixed>>|null
     */
    public function localBusinessJsonLd(?string $telephone, ?string $workingHours): ?array
    {
        if (blank($telephone)) {
            return null;
        }

        $locations = ServiceLocation::open()->ordered()->get();
        $withAddress = $locations->filter(fn (ServiceLocation $l) => filled($l->address));

        if ($withAddress->isEmpty()) {
            return [array_filter([
                '@context' => 'https://schema.org',
                '@type' => 'LocalBusiness',
                'name' => self::BRAND,
                'description' => 'Cho thuê thiết bị cắm trại theo ngày — lều, tăng bạt, bàn ghế, bếp nướng, nệm hơi.',
                'url' => url('/'),
                'image' => url('/images/album/forest-camp-aerial.jpg'),
                'telephone' => $telephone,
                'areaServed' => $locations->pluck('name')->all() ?: ['Vinh', 'Hà Nội'],
                'openingHours' => $workingHours,
                'priceRange' => '$$',
            ], fn ($v) => $v !== null)];
        }

        return $withAddress
            ->map(fn (ServiceLocation $l) => $this->localBusinessFor($l, $telephone, $workingHours))
            ->values()->all();
    }

    /**
     * LocalBusiness của MỘT cơ sở — single source cho cả khối site-wide (khi cơ sở đã có địa
     * chỉ) lẫn trang khu vực /thue-do-cam-trai/{slug} (bopcamping-y05c). Hai chỗ cùng gọi hàm
     * này nên không bao giờ lệch nhau.
     *
     * `@id` + `url` trỏ về trang khu vực: đó là trang mô tả đúng cơ sở này (địa chỉ, giờ, hàng
     * có sẵn). Cùng @id ở khối site-wide và khối trên trang khu vực -> Google gộp làm một thực
     * thể, không thành hai cửa hàng trùng nhau.
     *
     * `address` chỉ khai khi admin đã điền — không bịa PostalAddress từ tên khu vực.
     *
     * @return array<string, mixed>
     */
    public function localBusinessFor(ServiceLocation $l, string $telephone, ?string $workingHours): array
    {
        $pageUrl = url('/thue-do-cam-trai/'.$l->slug);

        return array_filter([
            '@context' => 'https://schema.org',
            '@type' => 'LocalBusiness',
            '@id' => $pageUrl.'#store',
            'name' => self::BRAND.' - '.$l->name,
            'description' => 'Cho thuê thiết bị cắm trại theo ngày — lều, tăng bạt, bàn ghế, bếp nướng, nệm hơi.',
            'url' => $pageUrl,
            'image' => url('/images/album/forest-camp-aerial.jpg'),
            'telephone' => $telephone,
            'address' => filled($l->address) ? array_filter([
                '@type' => 'PostalAddress',
                'streetAddress' => $l->address,
                'addressLocality' => $l->name,
                'addressRegion' => $l->area,
                'addressCountry' => 'VN',
            ], fn ($v) => filled($v)) : null,
            'hasMap' => $l->map_url ?: null,
            'areaServed' => [$l->name],
            'openingHours' => $workingHours,
            'priceRange' => '$$',
        ], fn ($v) => $v !== null);
    }

    /**
     * Bỏ các khối site-wide (vd LocalBusiness của từng cơ sở) mà trang đang xem ĐÃ tự khai
     * cùng `@id` trong `seo.jsonld`.
     *
     * Trang khu vực /thue-do-cam-trai/{slug} khai LocalBusiness `…#store` của chính cơ sở đó,
     * trong khi khối site-wide (khi cơ sở đã có địa chỉ) cũng in đúng node đó — hai node trùng
     * `@id` trên một trang. Giữ bản của trang (nó mô tả đúng trang), bỏ bản site-wide.
     * app.blade.php là chỗ DUY NHẤT gọi hàm này, ngay trước khi in khối site-wide.
     *
     * @param  array<int, array<string, mixed>>  $siteBlocks
     * @param  array<mixed>|null  $pageJsonld  một khối hoặc danh sách khối
     * @return array<int, array<string, mixed>>
     */
    public function withoutIdsDeclaredByPage(array $siteBlocks, ?array $pageJsonld): array
    {
        if (empty($pageJsonld)) {
            return array_values($siteBlocks);
        }

        $pageIds = collect(array_is_list($pageJsonld) ? $pageJsonld : [$pageJsonld])
            ->map(fn ($block) => is_array($block) ? ($block['@id'] ?? null) : null)
            ->filter()
            ->all();

        return array_values(array_filter(
            $siteBlocks,
            fn (array $block) => ! isset($block['@id']) || ! in_array($block['@id'], $pageIds, true),
        ));
    }

    /**
     * Ngưỡng "trang mỏng" (thin content): ít hơn số ký tự văn bản này VÀ không có ảnh nào.
     *
     * Trang điểm cắm trại sinh tự động từ một bản ghi admin có khi chỉ gõ 1 câu (~60 ký tự).
     * Google gặp hàng loạt trang na ná nhau gần như rỗng thì hạ chất lượng cả site — nên
     * trang mỏng vẫn mở cho khách (và liên kết nội bộ vẫn chạy) nhưng gắn `noindex` và
     * không khai trong sitemap, tới khi admin viết thêm mô tả hoặc tải ảnh lên.
     */
    public const THIN_CONTENT_CHARS = 200;

    /** True khi nội dung chính quá ít để đáng được index — xem THIN_CONTENT_CHARS. */
    public function isThinContent(?string $html, int $imageCount): bool
    {
        if ($imageCount > 0) {
            return false;
        }

        return mb_strlen((string) $this->plainText($html, 100000)) < self::THIN_CONTENT_CHARS;
    }

    /**
     * Gắn `<meta name="robots" content="noindex, follow">` cho trang (app.blade.php đọc
     * `seo.robots`, mặc định "index, follow"). `follow` để Google vẫn đi theo liên kết
     * nội bộ từ trang này sang trang khu vực / điểm khác.
     *
     * @param  array<string, mixed>  $seo  kết quả của page()
     * @return array<string, mixed>
     */
    public function noindex(array $seo): array
    {
        $seo['robots'] = 'noindex, follow';

        return $seo;
    }

    /**
     * Nối brand vào title, nhưng CHỈ KHI title chưa có (bopcamping-12n9).
     *
     * Tiêu đề trang tĩnh do admin nhập trong panel, mà người nhập thường tự gõ luôn
     * brand — rồi controller nối thêm lần nữa thành "… — BỐP CAMPING | BỐP CAMPING",
     * ăn mất chỗ trong ~60 ký tự hiển thị trên SERP. Nửa nguyên nhân nằm ở DỮ LIỆU
     * admin nhập nên đọc code không thấy được, phải chặn ở đây.
     *
     * So khớp không phân biệt hoa/thường và bỏ dấu phụ để "Bốp Camping" cũng tính là có.
     */
    public function withBrand(?string $title): string
    {
        $title = trim((string) $title);
        if ($title === '') {
            return self::BRAND;
        }

        $norm = fn (string $s) => Str::lower(Str::ascii($s));

        return Str::contains($norm($title), $norm(self::BRAND))
            ? $title
            : $title.' | '.self::BRAND;
    }

    /**
     * FAQPage JSON-LD sinh từ CHÍNH dữ liệu đang render ra màn hình (bopcamping-s5ct).
     *
     * Google đòi markup phải ứng với FAQ nhìn thấy được trên trang đó. Trước đây khối
     * này hardcode 4 câu trong app.blade.php còn trang chủ hiện 8 câu lấy từ bảng
     * `faqs` — khớp 0/4, lại xuất ở mọi trang kể cả trang sản phẩm không có FAQ nào.
     * Nên phải truyền vào đúng collection vừa đưa cho React, KHÔNG tự query lại ở đây:
     * query lại là mở đường cho hai bên lệch nhau lần nữa.
     *
     * Trả null khi rỗng — không có FAQ thì đừng khai FAQPage.
     *
     * @param  iterable<int, array{question: string, answer: string}|object>  $faqs
     * @return array<string, mixed>|null
     */
    public function faqPage(iterable $faqs): ?array
    {
        $items = collect($faqs)
            ->map(fn ($f) => [
                'question' => trim((string) (is_array($f) ? ($f['question'] ?? '') : $f->question)),
                // Câu trả lời FAQ cũng là HTML do admin nhập — dính chữ ở đây thì rich result
                // hiện sai y hệt meta description.
                'answer' => (string) $this->plainText(is_array($f) ? ($f['answer'] ?? '') : $f->answer, 5000),
            ])
            ->filter(fn (array $qa) => $qa['question'] !== '' && $qa['answer'] !== '')
            ->values();

        if ($items->isEmpty()) {
            return null;
        }

        return [
            '@context' => 'https://schema.org',
            '@type' => 'FAQPage',
            'mainEntity' => $items->map(fn (array $qa) => [
                '@type' => 'Question',
                'name' => $qa['question'],
                'acceptedAnswer' => ['@type' => 'Answer', 'text' => $qa['answer']],
            ])->all(),
        ];
    }

    /**
     * Mảnh `aggregateRating` + `review` gắn vào node Product (sản phẩm lẻ VÀ combo).
     *
     * Dùng chung một chỗ cho hai controller: trước đây chỉ ProductController khai
     * aggregateRating, còn combo bỏ trống dù đã có đánh giá riêng theo `combo_id`.
     *
     * Chỉ nhận đánh giá ĐÃ DUYỆT của chính sản phẩm/combo đang xem — tức đúng những
     * đánh giá đang hiện trên trang (Google đòi markup khớp nội dung nhìn thấy). KHÔNG
     * dùng cho Organization/LocalBusiness: Google coi review tự khai về chính doanh
     * nghiệp là "self-serving" và không hiện sao.
     *
     * Trả mảng rỗng khi chưa có đánh giá — không bịa điểm.
     *
     * @param  iterable<int, Review>  $reviews  đánh giá đã duyệt (mới nhất trước)
     * @return array<string, mixed>
     */
    public function reviewMarkup(int $count, float $avg, iterable $reviews, int $limit = 5): array
    {
        if ($count < 1) {
            return [];
        }

        $items = collect($reviews)->take($limit)->map(fn ($r) => array_filter([
            '@type' => 'Review',
            'author' => ['@type' => 'Person', 'name' => $r->reviewer_name ?: 'Khách thuê'],
            'datePublished' => $r->created_at?->toDateString(),
            'reviewBody' => $this->plainText($r->content, 500),
            'reviewRating' => [
                '@type' => 'Rating',
                'ratingValue' => (int) $r->rating,
                'bestRating' => 5,
                'worstRating' => 1,
            ],
        ], fn ($v) => $v !== null))->values()->all();

        return array_filter([
            'aggregateRating' => [
                '@type' => 'AggregateRating',
                'ratingValue' => $avg,
                'reviewCount' => $count,
                'bestRating' => 5,
                'worstRating' => 1,
            ],
            'review' => $items ?: null,
        ], fn ($v) => $v !== null);
    }

    /**
     * BlogPosting JSON-LD cho một bài Cẩm nang (bopcamping-ennp).
     *
     * Chỉ gọi ở trang chi tiết bài — đúng nội dung đang hiện (Cạm bẫy #1 trong skill SEO).
     * Không có tác giả cá nhân thì author = chính tổ chức, Google chấp nhận cả hai.
     * headline cắt 110 ký tự theo khuyến nghị của Google; đi qua plainText() để chắc
     * chắn không còn thẻ HTML nào lọt vào khối <script>.
     *
     * @return array<string, mixed>
     */
    public function blogPosting(
        string $headline,
        string $url,
        ?string $description,
        ?string $image,
        ?\DateTimeInterface $published,
        ?\DateTimeInterface $modified,
        ?string $authorName = null,
    ): array {
        $publisher = [
            '@type' => 'Organization',
            'name' => self::BRAND,
            'url' => url('/'),
            'logo' => ['@type' => 'ImageObject', 'url' => url('/images/logo.png')],
        ];

        return array_filter([
            '@context' => 'https://schema.org',
            '@type' => 'BlogPosting',
            'headline' => $this->plainText($headline, 110),
            'description' => $this->plainText($description),
            'image' => $image ? [Str::startsWith($image, ['http://', 'https://']) ? $image : url($image)] : null,
            'datePublished' => $published?->format(DATE_ATOM),
            'dateModified' => ($modified ?? $published)?->format(DATE_ATOM),
            'author' => filled($authorName)
                ? ['@type' => 'Person', 'name' => trim($authorName)]
                : ['@type' => 'Organization', 'name' => self::BRAND, 'url' => url('/')],
            'publisher' => $publisher,
            'mainEntityOfPage' => ['@type' => 'WebPage', '@id' => $url],
            'inLanguage' => 'vi-VN',
        ], fn ($v) => $v !== null);
    }

    /**
     * BreadcrumbList JSON-LD từ danh sách [tên => url].
     *
     * @param  array<array{0:string,1:string}>  $items  [[name, url], ...]
     */
    public function breadcrumb(array $items): array
    {
        return [
            '@context' => 'https://schema.org',
            '@type' => 'BreadcrumbList',
            'itemListElement' => collect($items)->values()->map(fn (array $it, int $i) => [
                '@type' => 'ListItem',
                'position' => $i + 1,
                'name' => $it[0],
                'item' => $it[1],
            ])->all(),
        ];
    }
}
