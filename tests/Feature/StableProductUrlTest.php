<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Combo;
use App\Models\Product;
use App\Models\ServiceLocation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * SEO audit 26/12/2026 (M01) — đổi tên trong admin từng đổi luôn đường dẫn, nên 6 địa chỉ
 * sản phẩm Google đã biết thành 404 và 12 link trong Cẩm nang bị hỏng.
 *
 * Hai lớp chặn: đổi tên KHÔNG đổi slug, và 6 địa chỉ đã chết được chuyển hướng 301.
 */
class StableProductUrlTest extends TestCase
{
    use RefreshDatabase;

    private const OLD = 'leu-cam-trai-village-60-danh-cho-4-nguoi-dung-nhanh-chong';

    private const NEW = 'leu-cam-trai-village-60-4-nguoi';

    private Category $category;

    private ServiceLocation $vinh;

    protected function setUp(): void
    {
        parent::setUp();

        $this->category = Category::create(['name' => 'Lều cắm trại', 'slug' => 'leu-cam-trai']);
        $this->vinh = ServiceLocation::create(['name' => 'Vinh', 'area' => 'Nghệ An', 'status' => 'open', 'sort_order' => 1]);
    }

    private function admin(): User
    {
        return User::factory()->create(['is_admin' => true]);
    }

    private function product(string $slug, string $status = 'active'): Product
    {
        $p = Product::create([
            'category_id' => $this->category->id,
            'name' => 'Lều Village 6.0',
            'slug' => $slug,
            'price_per_day' => 338000,
            'quantity' => 2,
            'status' => $status,
        ]);
        $p->serviceLocations()->attach($this->vinh->id, ['quantity' => 2, 'buffer_days' => 0]);

        return $p;
    }

    public function test_doi_ten_san_pham_giu_nguyen_duong_dan(): void
    {
        $p = $this->product('leu-village-60');

        $this->actingAs($this->admin())->put(route('admin.products.update', $p), [
            'name' => 'Lều Village 6.0 bản mới',
            'category_id' => $p->category_id,
            'price_per_day' => 338000,
            'quantity' => 2,
            'status' => 'active',
            'service_location_ids' => [$this->vinh->id],
            'stocks' => [$this->vinh->id => 2],
        ])->assertSessionHasNoErrors();

        $p->refresh();
        $this->assertSame('Lều Village 6.0 bản mới', $p->name);
        $this->assertSame('leu-village-60', $p->slug);
    }

    public function test_doi_ten_combo_giu_nguyen_duong_dan(): void
    {
        $p = $this->product('leu-village-60');
        $combo = Combo::create(['name' => 'Camping Couples', 'slug' => 'camping-couples', 'combo_price' => 300000, 'is_active' => true]);
        $combo->items()->create(['product_id' => $p->id, 'quantity' => 1]);

        $this->actingAs($this->admin())->put(route('admin.combos.update', $combo), [
            'name' => 'Combo cặp đôi',
            'combo_price' => 300000,
            'deposit' => 500000,
            'is_active' => true,
            'items' => [['product_id' => $p->id, 'quantity' => 1]],
            'service_location_ids' => [$this->vinh->id],
        ])->assertSessionHasNoErrors();

        $combo->refresh();
        $this->assertSame('Combo cặp đôi', $combo->name);
        $this->assertSame('camping-couples', $combo->slug);
    }

    public function test_doi_ten_danh_muc_giu_nguyen_duong_dan(): void
    {
        $this->actingAs($this->admin())
            ->put(route('admin.categories.update', $this->category), ['name' => 'Lều dã ngoại'])
            ->assertSessionHasNoErrors();

        $this->category->refresh();
        $this->assertSame('Lều dã ngoại', $this->category->name);
        $this->assertSame('leu-cam-trai', $this->category->slug);
    }

    public function test_dia_chi_cu_chuyen_huong_301_va_giu_tham_so_theo_doi(): void
    {
        $this->product(self::NEW);

        $this->get('/thiet-bi/'.self::OLD)
            ->assertStatus(301)
            ->assertRedirect('/thiet-bi/'.self::NEW);
        $this->get('/thiet-bi/'.self::OLD.'?utm_source=zalo')
            ->assertStatus(301)
            ->assertRedirect('/thiet-bi/'.self::NEW.'?utm_source=zalo');
    }

    /** Chuyển hướng tới một trang 404 còn tệ hơn 404 thẳng. */
    public function test_dich_khong_con_ban_thi_van_404(): void
    {
        $this->get('/thiet-bi/'.self::OLD)->assertNotFound();

        $this->product(self::NEW, 'hidden');
        $this->get('/thiet-bi/'.self::OLD)->assertNotFound();
    }

    public function test_san_pham_that_mang_slug_cu_duoc_uu_tien(): void
    {
        $this->product(self::NEW);
        $this->product(self::OLD);

        $this->get('/thiet-bi/'.self::OLD)->assertOk();
    }

    public function test_dia_chi_la_van_404(): void
    {
        $this->product(self::NEW);

        $this->get('/thiet-bi/khong-co-mon-nay')->assertNotFound();
    }

    /** Bảng chuyển hướng không được trỏ vòng hoặc trỏ tới một địa chỉ cũ khác. */
    public function test_bang_chuyen_huong_khong_noi_chuoi(): void
    {
        $map = config('legacy_slugs.products');

        $this->assertCount(6, $map);
        $this->assertSame([], array_intersect(array_values($map), array_keys($map)));
    }
}
