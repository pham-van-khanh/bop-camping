<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Combo;
use App\Models\Post;
use App\Models\Product;
use App\Models\ServiceLocation;
use App\Models\SiteSetting;
use App\Services\SeoService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Dữ liệu có cấu trúc: đúng ô, đúng nghĩa (SEO audit 26/12/2026 — M70…M74). */
class SeoEntityDataTest extends TestCase
{
    use RefreshDatabase;

    private function seo(): SeoService
    {
        return app(SeoService::class);
    }

    private function nghean(array $extra = []): ServiceLocation
    {
        return ServiceLocation::create($extra + [
            'name' => 'Nghệ An', 'slug' => 'nghe-an', 'status' => 'open', 'sort_order' => 1,
            'area' => 'TP Vinh, Cửa Lò', 'address' => 'Đường 72M',
        ]);
    }

    private function product(array $extra = []): Product
    {
        $cat = Category::firstOrCreate(['slug' => 'leu-cam-trai'], ['name' => 'Lều cắm trại']);

        return Product::create($extra + [
            'category_id' => $cat->id, 'name' => 'Lều A', 'slug' => 'leu-a',
            'price_per_day' => 100000, 'quantity' => 1, 'status' => 'active',
        ]);
    }

    /** @return array<string, mixed> */
    private function node(string $url, string $type): array
    {
        $jsonld = $this->get($url)->assertOk()->inertiaProps()['seo']['jsonld'];

        return collect(array_is_list($jsonld) ? $jsonld : [$jsonld])->firstWhere('@type', $type);
    }

    public function test_dia_chi_kho_dung_o_tinh_va_khu_phuc_vu(): void
    {
        $b = $this->seo()->localBusinessFor($this->nghean(), '0373 655 008', '8:00 - 21:00 hàng ngày');

        $this->assertSame('Nghệ An', $b['address']['addressRegion']);
        $this->assertArrayNotHasKey('addressLocality', $b['address']);
        $this->assertSame(['Nghệ An', 'TP Vinh', 'Cửa Lò'], $b['areaServed']);
        $this->assertSame('+84373655008', $b['telephone']);
        $this->assertSame(['@id' => url('/').'#organization'], $b['parentOrganization']);
    }

    public function test_dia_danh_co_thanh_pho_thi_khai_thanh_pho(): void
    {
        $b = $this->seo()->localBusinessFor($this->nghean(['seo_place' => 'Vinh, Nghệ An']), '0373655008', null);

        $this->assertSame('Vinh', $b['address']['addressLocality']);
        $this->assertSame('Nghệ An', $b['address']['addressRegion']);
    }

    public function test_gio_mo_cua_o_dang_may_doc_duoc(): void
    {
        $hours = fn (?string $text) => $this->seo()->localBusinessFor($this->nghean(), '0373655008', $text)['openingHoursSpecification'] ?? null;

        $spec = $hours('8:00 - 21:00 hàng ngày');
        $this->assertSame('08:00', $spec['opens']);
        $this->assertSame('21:00', $spec['closes']);
        $this->assertCount(7, $spec['dayOfWeek']);
        ServiceLocation::query()->delete();

        // Câu không nói rõ "hằng ngày" hoặc có nhiều khung giờ: không đoán.
        $this->assertNull($hours('8:00 - 21:00 thứ 2 đến thứ 6'));
        ServiceLocation::query()->delete();
        $this->assertNull($hours('Gọi trước khi tới'));
    }

    public function test_to_chuc_co_ma_dinh_danh_va_kenh_chinh_thuc(): void
    {
        SiteSetting::current()->update(['hotline_primary' => '0373655008', 'facebook_url' => 'https://www.facebook.com/bop']);

        $org = $this->seo()->siteJsonLd()[0];

        $this->assertSame(url('/').'#organization', $org['@id']);
        $this->assertSame('+84373655008', $org['telephone']);
        $this->assertSame(['https://www.facebook.com/bop', SiteSetting::ZALO_OA_URL], $org['sameAs']);
    }

    public function test_san_pham_khai_cho_thue_theo_ngay_va_khong_nhan_la_hang(): void
    {
        $this->product();
        $data = $this->node('/thiet-bi/leu-a', 'Product');

        $this->assertArrayNotHasKey('brand', $data);
        $this->assertSame('http://purl.org/goodrelations/v1#LeaseOut', $data['offers']['businessFunction']);
        $this->assertSame(100000, $data['offers']['price']);
        $this->assertSame('DAY', $data['offers']['priceSpecification']['unitCode']);
        $this->assertSame(['@id' => url('/').'#organization'], $data['offers']['seller']);
    }

    public function test_san_pham_co_nhap_hang_thi_khai_dung_hang_do(): void
    {
        $this->product(['brand' => 'Naturehike']);

        $this->assertSame('Naturehike', $this->node('/thiet-bi/leu-a', 'Product')['brand']['name']);
    }

    public function test_combo_khong_dung_has_part(): void
    {
        $combo = Combo::create(['name' => 'Relax', 'slug' => 'relax', 'combo_price' => 90000, 'is_active' => true]);
        $combo->items()->create(['product_id' => $this->product()->id, 'quantity' => 1]);
        $data = $this->node('/combos/relax', 'Product');

        $this->assertArrayNotHasKey('hasPart', $data);
        $this->assertSame('BỐP CAMPING', $data['brand']['name']);
        $this->assertSame('http://purl.org/goodrelations/v1#LeaseOut', $data['offers']['businessFunction']);
        $this->assertSame(90000, $data['offers']['priceSpecification']['price']);
    }

    public function test_tac_gia_la_doi_ngu_shop_thi_khai_to_chuc(): void
    {
        Post::factory()->create(['slug' => 'bai-a', 'status' => 'published', 'published_at' => now()->subDay(), 'author_name' => 'Đội ngũ BỐP CAMPING']);
        Post::factory()->create(['slug' => 'bai-b', 'status' => 'published', 'published_at' => now()->subDay(), 'author_name' => 'Minh Anh']);

        $this->assertSame('Organization', $this->node('/cam-nang/bai-a', 'BlogPosting')['author']['@type']);
        $this->assertSame('Person', $this->node('/cam-nang/bai-b', 'BlogPosting')['author']['@type']);
    }
}
