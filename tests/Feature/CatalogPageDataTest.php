<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Combo;
use App\Models\MediaVariant;
use App\Models\Product;
use App\Models\ServiceLocation;
use App\Services\MediaVariantService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** Dữ liệu giao diện cần: món trong thẻ combo, đường dẫn về danh mục, ảnh nhỏ, ảnh chính tải sớm. */
class CatalogPageDataTest extends TestCase
{
    use RefreshDatabase;

    private Product $tent;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('media');
        $na = ServiceLocation::create(['name' => 'Nghệ An', 'slug' => 'nghe-an', 'address' => '12 Lê Duẩn', 'status' => 'open']);
        $cat = Category::create(['name' => 'Lều cắm trại', 'slug' => 'leu-cam-trai']);
        $this->tent = Product::create([
            'category_id' => $cat->id, 'name' => 'Lều A', 'slug' => 'leu-a', 'thumbnail' => 'p/leu.jpg',
            'price_per_day' => 100000, 'quantity' => 2, 'status' => 'active',
        ]);
        $this->tent->serviceLocations()->sync([$na->id => ['quantity' => 2]]);
        $this->tent->images()->create(['path' => 'p/leu.jpg', 'type' => 'image', 'sort_order' => 1]);

        $combo = Combo::create(['name' => 'Relax', 'slug' => 'relax', 'combo_price' => 250000, 'deposit' => 700000, 'is_active' => true]);
        $combo->items()->create(['product_id' => $this->tent->id, 'quantity' => 2]);
        $combo->serviceLocations()->sync([$na->id]);
        $combo->images()->create(['path' => 'c/relax.jpg', 'type' => 'image', 'sort_order' => 1]);

        foreach (['p/leu.jpg', 'c/relax.jpg'] as $path) {
            foreach ([400, 800] as $w) {
                MediaVariant::create(['source_path' => $path, 'width' => $w, 'height' => $w, 'path' => "variants/{$w}/{$path}.webp"]);
            }
        }
        MediaVariantService::flushMemo();
    }

    public function test_the_combo_o_trang_chu_co_mon_va_tien_coc(): void
    {
        $this->get('/')->assertInertia(fn ($p) => $p
            ->where('featured_combos.0.deposit', 700000)
            ->where('featured_combos.0.items.0.name', 'Lều A')
            ->where('featured_combos.0.items.0.quantity', 2));
    }

    public function test_breadcrumb_cua_san_pham_co_danh_muc(): void
    {
        $this->get('/thiet-bi/leu-a')->assertInertia(fn ($p) => $p
            ->where('seo.jsonld.1.itemListElement.2.name', 'Lều cắm trại')
            ->where('seo.jsonld.1.itemListElement.2.item', url('/thiet-bi').'?cat=leu-cam-trai')
            ->where('seo.jsonld.1.itemListElement.3.name', 'Lều A'));
    }

    public function test_o_phu_kien_dung_anh_nho(): void
    {
        $main = Product::create([
            'category_id' => $this->tent->category_id, 'name' => 'Lều B', 'slug' => 'leu-b',
            'price_per_day' => 100000, 'quantity' => 2, 'status' => 'active',
        ]);
        $main->accessories()->attach($this->tent->id);

        $this->get('/thiet-bi/leu-b')->assertInertia(fn ($p) => $p
            ->where('accessories.0.thumbnail_srcset', fn (?string $s) => str_contains((string) $s, '400w')));
    }

    public function test_anh_chinh_duoc_tai_som(): void
    {
        foreach (['/thiet-bi/leu-a', '/combos/relax'] as $url) {
            $html = $this->get($url)->assertOk()->getContent();
            $this->assertMatchesRegularExpression('#<link rel="preload" as="image"[^>]+imagesrcset="[^"]+400w[^"]*"[^>]+imagesizes="[^"]+"#', $html, $url);
        }
        // Trang không có ảnh chính riêng thì không tải sớm gì.
        $this->assertStringNotContainsString('imagesrcset', $this->get('/thiet-bi')->getContent());
    }

    public function test_chan_trang_nhan_dia_chi_kho(): void
    {
        $this->get('/thiet-bi')->assertInertia(fn ($p) => $p->where('site.addresses.0.address', '12 Lê Duẩn'));
    }
}
