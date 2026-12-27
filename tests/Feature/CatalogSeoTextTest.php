<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Combo;
use App\Models\Post;
use App\Models\Product;
use App\Models\ServiceLocation;
use App\Services\SeoService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Chữ gửi Google + thứ tự hàng ở danh sách và trang khu vực (SEO audit 26/12/2026). */
class CatalogSeoTextTest extends TestCase
{
    use RefreshDatabase;

    private ServiceLocation $nghean;

    private ServiceLocation $hanoi;

    private Category $tents;

    protected function setUp(): void
    {
        parent::setUp();
        $this->nghean = ServiceLocation::create(['name' => 'Nghệ An', 'slug' => 'nghe-an', 'status' => 'open', 'sort_order' => 1, 'area' => 'TP Vinh, Cửa Lò, Nghi Lộc']);
        $this->hanoi = ServiceLocation::create(['name' => 'Hà Nội', 'slug' => 'ha-noi', 'status' => 'open', 'sort_order' => 2]);
        $this->tents = Category::create(['name' => 'Lều cắm trại', 'slug' => 'leu-cam-trai']);
    }

    /** @param  array<int, int>  $stocks */
    private function product(string $name, array $stocks, ?Category $cat = null, array $extra = []): Product
    {
        $p = Product::create($extra + [
            'category_id' => ($cat ?? $this->tents)->id, 'name' => $name, 'slug' => str($name)->slug()->toString(),
            'price_per_day' => 169000, 'deposit' => 600000, 'quantity' => array_sum($stocks), 'status' => 'active',
        ]);
        foreach ($stocks as $id => $q) {
            $p->serviceLocations()->attach($id, ['quantity' => $q, 'buffer_days' => 0]);
        }

        return $p;
    }

    /** @return array<string, mixed> */
    private function props(string $url): array
    {
        return $this->get($url)->assertOk()->inertiaProps();
    }

    public function test_mo_ta_san_pham_noi_ro_cho_thue_gia_va_kho(): void
    {
        $this->product('Lều Village 6.0', [$this->nghean->id => 2, $this->hanoi->id => 3], extra: [
            'description' => str_repeat('Lều dựng nhanh chống mưa thường. ', 10),
        ]);
        $seo = $this->props('/thiet-bi/leu-village-60')['seo'];

        $this->assertStringStartsWith('Thuê Lều Village 6.0 giá 169.000đ/ngày tại Nghệ An và Hà Nội. Lều dựng nhanh', $seo['description']);
        $this->assertLessThanOrEqual(163, mb_strlen($seo['description']));
        $this->assertStringStartsWith('Thuê Lều Village 6.0', $seo['title']);
        $this->assertSame(1, substr_count($seo['title'], 'BỐP CAMPING'));
    }

    public function test_ten_da_bat_dau_bang_thue_thi_khong_lap(): void
    {
        $this->product('Thuê lều đôi', [$this->nghean->id => 1]);

        $this->assertStringStartsWith('Thuê lều đôi giá', $this->props('/thiet-bi/thue-leu-doi')['seo']['description']);
    }

    public function test_mo_ta_khong_bao_gio_cat_giua_chu(): void
    {
        $text = trim(str_repeat('nghiêng ', 40));
        $out = app(SeoService::class)->plainText($text, 50);

        $this->assertMatchesRegularExpression('/^(nghiêng )*nghiêng\.\.\.$/u', $out);
    }

    public function test_mo_ta_combo_liet_ke_gia_kho_va_mon(): void
    {
        $tent = $this->product('Lều A', [$this->nghean->id => 2]);
        $combo = Combo::create(['name' => 'Camping Couples', 'slug' => 'camping-couples', 'combo_price' => 300000, 'suitable_for' => 2, 'is_active' => true, 'description' => 'Chữ quảng cáo.']);
        $combo->items()->create(['product_id' => $tent->id, 'quantity' => 2]);
        $combo->serviceLocations()->attach($this->nghean->id);
        $seo = $this->props('/combos/camping-couples')['seo'];

        $this->assertStringStartsWith('Thuê combo Camping Couples cho 2 người, 300.000đ/ngày tại Nghệ An. Gồm 2 Lều A.', $seo['description']);
        $this->assertStringStartsWith('Thuê combo Camping Couples trọn bộ', $seo['title']);
    }

    public function test_mo_ta_trang_combos_chi_ke_loai_do_co_trong_combo(): void
    {
        $mat = Category::create(['name' => 'Nệm bơm hơi', 'slug' => 'nem']);
        $this->product('Nệm 1', [$this->hanoi->id => 1], $mat);
        $this->product('Nệm 2', [$this->hanoi->id => 1], $mat);
        $combo = Combo::create(['name' => 'Relax', 'slug' => 'relax', 'combo_price' => 90000, 'is_active' => true]);
        $combo->items()->create(['product_id' => $this->product('Lều A', [$this->hanoi->id => 1])->id, 'quantity' => 1]);

        $desc = $this->props('/combos')['seo']['description'];
        $this->assertStringContainsString('lều cắm trại', $desc);
        $this->assertStringNotContainsString('nệm', mb_strtolower($desc));
        $this->assertStringContainsString('90.000đ/ngày', $desc);
    }

    public function test_danh_muc_trong_bi_an_va_khong_cho_index(): void
    {
        $this->product('Lều A', [$this->nghean->id => 1]);
        Category::create(['name' => 'Đèn', 'slug' => 'den']);

        $this->assertSame(['leu-cam-trai'], collect($this->props('/thiet-bi')['categories'])->pluck('slug')->all());

        $empty = $this->props('/thiet-bi?cat=den');
        $this->assertSame('noindex, follow', $empty['seo']['robots']);
        $this->assertContains('den', collect($empty['categories'])->pluck('slug')->all());
        $this->assertArrayNotHasKey('robots', $this->props('/thiet-bi?cat=leu-cam-trai')['seo']);
    }

    public function test_danh_muc_loc_theo_kho_tro_canonical_ve_trang_danh_muc(): void
    {
        $this->product('Lều A', [$this->nghean->id => 1]);
        $url = $this->tents->publicUrl();

        $this->assertSame($url, $this->props('/thiet-bi?cat=leu-cam-trai&vi-tri=nghe-an')['seo']['url']);
        $this->assertSame($url, $this->props('/thue-do-cam-trai/nghe-an')['tent_category']['page_url']);
    }

    public function test_mon_het_o_kho_xep_cuoi_va_khong_dem_vao_so_san_kho(): void
    {
        $this->product('A hết', [$this->nghean->id => 0, $this->hanoi->id => 1]);
        $this->product('B còn', [$this->nghean->id => 1]);
        $area = $this->props('/thue-do-cam-trai/nghe-an');

        $this->assertSame(1, $area['product_count']);
        $this->assertSame(['B còn', 'A hết'], collect($area['products'])->pluck('name')->all());
        $this->assertSame(['B còn', 'A hết'], collect($area['tents'])->pluck('name')->all());
        $this->assertStringContainsString('1 món', $area['seo']['description']);
        $this->assertSame(['B còn', 'A hết'], collect($this->props('/thiet-bi?vi-tri=nghe-an')['products'])->pluck('name')->all());
    }

    public function test_mo_ta_khu_vuc_nhac_leu_truoc_va_khong_bi_cat(): void
    {
        foreach (['Ghế gấp di động', 'Thảm trải sàn lều', 'Tăng bạt'] as $name) {
            $c = Category::create(['name' => $name, 'slug' => str($name)->slug()->toString()]);
            $this->product($name.' 1', [$this->nghean->id => 1], $c);
            $this->product($name.' 2', [$this->nghean->id => 1], $c);
        }
        $this->product('Lều A', [$this->nghean->id => 2]);
        $area = $this->props('/thue-do-cam-trai/nghe-an');

        $this->assertStringStartsWith('Thuê lều cắm trại, ', $area['seo']['description']);
        $this->assertStringEndsWith('(COD).', $area['seo']['description']);
        $this->assertLessThanOrEqual(160, mb_strlen($area['seo']['description']));
        $this->assertSame('leu-cam-trai', $area['categories'][0]['slug']);
    }

    /** Kho Nghệ An phục vụ TP Vinh: khách gõ "Vinh", nên mô tả không được đánh rơi tên thành phố. */
    private function stockArea(ServiceLocation $location, int $productsPerCategory): string
    {
        foreach (['Ghế gấp di động', 'Thảm trải sàn lều', 'Tăng bạt'] as $name) {
            $c = Category::firstOrCreate(['slug' => str($name)->slug()->toString()], ['name' => $name]);
            foreach (range(1, $productsPerCategory) as $i) {
                $this->product($name.' '.$location->id.$i, [$location->id => 1], $c);
            }
        }
        $this->product('Lều '.$location->id, [$location->id => 2]);

        return $this->props('/thue-do-cam-trai/'.$location->slug)['seo']['description'];
    }

    public function test_mo_ta_khu_vuc_giu_ten_thanh_pho_khi_phai_rut_gon(): void
    {
        // 13 món: số hai chữ số, trường hợp dài nhất trên web thật.
        $d = $this->stockArea($this->nghean, 4);

        $this->assertSame('Thuê lều cắm trại, ghế gấp di động tại Nghệ An (TP Vinh) theo ngày: 13 món sẵn kho. Tự đến lấy hoặc nhận tại điểm hẹn, cọc linh hoạt, trả tiền khi nhận (COD).', $d);
        $this->assertLessThanOrEqual(160, mb_strlen($d));
    }

    public function test_mo_ta_khu_vuc_khong_nhac_vinh_hai_lan_khi_da_dien_dia_danh(): void
    {
        $this->nghean->update(['seo_place' => 'Vinh, Nghệ An']);

        $this->assertStringContainsString(' tại Vinh, Nghệ An theo ngày', $this->stockArea($this->nghean, 4));
    }

    public function test_mo_ta_khu_vuc_khong_chen_khu_giao_hang_khong_phai_thanh_pho(): void
    {
        $this->hanoi->update(['area' => 'Nội Thành']);

        $this->assertStringContainsString(' tại Hà Nội theo ngày', $this->stockArea($this->hanoi, 4));
    }

    private function article(string $slug, string $title, int $daysAgo, string $content = '<p>Nội dung.</p>'): Post
    {
        return Post::factory()->create(['slug' => $slug, 'title' => $title, 'content' => $content, 'status' => 'published', 'published_at' => now()->subDays($daysAgo)]);
    }

    public function test_trang_khu_vuc_uu_tien_bai_co_dia_danh_trong_tieu_de(): void
    {
        $this->article('dia-phuong', '7 điểm cắm trại gần Vinh', 90);
        foreach ([1, 2, 3] as $i) {
            $this->article('moi-'.$i, 'Bài mới số '.$i, $i, '<p>Có kho ở Nghệ An.</p>');
        }
        $this->nghean->update(['seo_place' => 'Vinh, Nghệ An']);

        $this->assertSame('dia-phuong', $this->props('/thue-do-cam-trai/nghe-an')['posts'][0]['slug']);
    }

    public function test_bai_lien_quan_uu_tien_cung_loai_do(): void
    {
        $tent = $this->product('Lều A', [$this->nghean->id => 1]);
        $tent2 = $this->product('Lều B', [$this->nghean->id => 1]);
        $this->article('leu-1', 'Chọn lều', 50)->products()->attach($tent->id);
        $this->article('leu-2', 'Dựng lều', 90)->products()->attach($tent2->id);
        foreach ([1, 2, 3] as $i) {
            $this->article('khac-'.$i, 'Chuyện khác '.$i, $i);
        }

        $related = collect($this->props('/cam-nang/leu-1')['related'])->pluck('slug');
        $this->assertSame('leu-2', $related[0]);
        $this->assertCount(3, $related);
        $this->assertNotContains('leu-1', $related);
    }

    public function test_sitemap_danh_muc_lay_ca_lan_sua_danh_muc(): void
    {
        $p = $this->product('Lều A', [$this->nghean->id => 1]);
        Product::whereKey($p->id)->toBase()->update(['updated_at' => '2026-01-01 00:00:00']);
        Category::whereKey($this->tents->id)->toBase()->update(['updated_at' => '2026-06-01 00:00:00']);

        $xml = $this->get('/sitemap.xml')->assertOk()->getContent();
        $this->assertMatchesRegularExpression('#cat=leu-cam-trai</loc>\s*<lastmod>2026-06-01#', $xml);
    }
}
