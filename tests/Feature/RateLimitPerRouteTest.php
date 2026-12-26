<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Mỗi đường dẫn đếm lượt RIÊNG. Mặc định Laravel gom mọi route `throttle:N,1` của cùng một
 * khách vào một bộ đếm, nên khách đổi ngày thuê vài lần là hết lượt đăng nhập / đặt hàng.
 */
class RateLimitPerRouteTest extends TestCase
{
    use RefreshDatabase;

    private function product(string $name): Product
    {
        $category = Category::firstOrCreate(['slug' => 'leu'], ['name' => 'Lều']);

        return Product::create([
            'category_id' => $category->id,
            'name' => $name,
            'slug' => str($name)->slug()->toString(),
            'description' => 'Mô tả',
            'price_per_day' => 100000,
            'deposit' => 200000,
            'quantity' => 3,
            'is_active' => true,
        ]);
    }

    private function checkDates(Product $product, int $times): void
    {
        $url = route('products.availability', [
            'product' => $product->slug,
            'start' => now()->addDays(3)->toDateString(),
            'end' => now()->addDays(4)->toDateString(),
        ]);

        for ($i = 0; $i < $times; $i++) {
            $this->getJson($url)->assertOk();
        }
    }

    public function test_xem_lich_trong_nhieu_lan_khong_chan_dang_nhap_hay_dat_hang(): void
    {
        $this->checkDates($this->product('Lều A'), 25);

        // Dữ liệu rỗng nên bị từ chối vì thiếu thông tin (422), KHÔNG phải vì hết lượt (429).
        $this->postJson(route('guest.login'))->assertStatus(422);
        $this->postJson(route('order.store'))->assertStatus(422);
        $this->postJson(route('feedback.store'))->assertStatus(422);
    }

    public function test_khach_da_dang_nhap_cung_dem_rieng_tung_duong_dan(): void
    {
        $this->actingAs(User::factory()->create(['phone' => '0900000001']));

        $this->checkDates($this->product('Lều A'), 25);

        $this->postJson(route('order.store'))->assertStatus(422);
    }

    public function test_moi_duong_dan_van_giu_gioi_han_cua_no(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->postJson(route('guest.login'))->assertStatus(422);
        }

        $this->postJson(route('guest.login'))->assertStatus(429);
        $this->getJson(route('cart.refresh'))->assertOk();
    }

    public function test_doi_san_pham_khong_duoc_them_luot(): void
    {
        $this->checkDates($this->product('Lều A'), 30);
        $second = $this->product('Lều B');
        $this->checkDates($second, 30);

        $this->getJson(route('products.availability', $second->slug))->assertStatus(429);
    }

    /** Hai cửa cùng thử mật khẩu trên một bảng users: tách bộ đếm là tặng gấp đôi lượt dò. */
    public function test_dang_nhap_admin_va_shipper_dung_chung_so_lan_thu_mat_khau(): void
    {
        $wrong = ['phone' => '0900000009', 'password' => 'sai'];

        for ($i = 0; $i < 5; $i++) {
            $this->post(route('admin.login.store'), $wrong)->assertRedirect();
            $this->post(route('shipper.login.store'), $wrong)->assertRedirect();
        }

        $this->post(route('admin.login.store'), $wrong)->assertStatus(429);
        $this->post(route('shipper.login.store'), $wrong)->assertStatus(429);
    }
}
