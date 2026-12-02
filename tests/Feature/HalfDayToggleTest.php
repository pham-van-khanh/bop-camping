<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Combo;
use App\Models\Order;
use App\Models\Product;
use App\Models\PromotionSetting;
use App\Models\ServiceLocation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * bopcamping-0gd4 — bật/tắt "thuê theo buổi" cho TỪNG sản phẩm/combo trong admin.
 * Mặc định TẮT. Tắt → trang chi tiết chỉ chọn ngày, checkout từ chối sáng/chiều của món đó.
 */
class HalfDayToggleTest extends TestCase
{
    use RefreshDatabase;

    private Category $cat;

    private ServiceLocation $loc;

    protected function setUp(): void
    {
        parent::setUp();
        PromotionSetting::current()->update(['email_bonus_enabled' => false]);
        $this->cat = Category::create(['name' => 'Ghế', 'slug' => 'ghe']);
        $this->loc = ServiceLocation::create(['name' => 'Vinh', 'area' => 'Nghệ An', 'status' => 'open', 'sort_order' => 1]);
    }

    private function product(array $attrs = []): Product
    {
        $p = Product::create($attrs + [
            'category_id' => $this->cat->id, 'name' => 'Ghế '.uniqid(), 'slug' => 'ghe-'.uniqid(),
            'price_per_day' => 100000, 'quantity' => 5, 'early_return_discount_pct' => 10,
        ]);
        $p->serviceLocations()->attach($this->loc->id, ['quantity' => 5]);

        return $p;
    }

    private function combo(Product $p, array $attrs = []): Combo
    {
        $c = Combo::create($attrs + [
            'name' => 'Combo '.uniqid(), 'slug' => 'combo-'.uniqid(), 'combo_price' => 80000, 'is_active' => true,
        ]);
        $c->items()->create(['product_id' => $p->id, 'quantity' => 1]);
        $c->serviceLocations()->attach($this->loc->id);

        return $c;
    }

    private function admin(): User
    {
        return User::factory()->create(['is_admin' => true]);
    }

    /** @test */
    public function new_products_and_combos_default_to_half_day_off(): void
    {
        $p = $this->product();
        $this->assertFalse($p->fresh()->allows_half_day);
        $this->assertFalse($this->combo($p)->fresh()->allows_half_day);
    }

    /** @test */
    public function admin_can_turn_half_day_on_and_off_for_a_product(): void
    {
        $p = $this->product();
        $payload = [
            '_method' => 'put', 'name' => $p->name, 'category_id' => $p->category_id,
            'price_per_day' => 100000, 'service_location_ids' => [$this->loc->id],
        ];

        // FormData gửi boolean thành '1'/'0'.
        $this->actingAs($this->admin())->post(route('admin.products.update', $p), $payload + ['allows_half_day' => '1'])
            ->assertSessionHasNoErrors();
        $this->assertTrue($p->fresh()->allows_half_day);

        $this->actingAs($this->admin())->post(route('admin.products.update', $p), $payload + ['allows_half_day' => '0'])
            ->assertSessionHasNoErrors();
        $this->assertFalse($p->fresh()->allows_half_day);
    }

    /** @test */
    public function product_update_without_the_flag_keeps_it(): void
    {
        $p = $this->product(['allows_half_day' => true]);

        $this->actingAs($this->admin())->post(route('admin.products.update', $p), [
            '_method' => 'put', 'name' => $p->name, 'category_id' => $p->category_id,
            'price_per_day' => 100000, 'service_location_ids' => [$this->loc->id],
        ])->assertSessionHasNoErrors();

        $this->assertTrue($p->fresh()->allows_half_day);
    }

    /** @test */
    public function admin_can_turn_half_day_on_for_a_combo(): void
    {
        $p = $this->product();
        $c = $this->combo($p);

        $this->actingAs($this->admin())->put(route('admin.combos.update', $c), [
            'name' => $c->name, 'combo_price' => 80000, 'is_active' => true,
            'items' => [['product_id' => $p->id, 'quantity' => 1]],
            'service_location_ids' => [$this->loc->id],
            'allows_half_day' => true,
        ])->assertSessionHasNoErrors();

        $this->assertTrue($c->fresh()->allows_half_day);
    }

    /** @test */
    public function detail_pages_expose_the_flag(): void
    {
        $off = $this->product();
        $on = $this->product(['allows_half_day' => true]);

        $this->get(route('products.show', $off))->assertInertia(fn (Assert $page) => $page
            ->component('ProductDetail')->where('product.allows_half_day', false));
        $this->get(route('products.show', $on))->assertInertia(fn (Assert $page) => $page
            ->where('product.allows_half_day', true));

        $combo = $this->combo($on, ['allows_half_day' => true]);
        $this->get(route('combos.show', $combo->slug))->assertInertia(fn (Assert $page) => $page
            ->component('ComboDetail')->where('combo.allows_half_day', true));
    }

    /** @test */
    public function cart_refresh_reports_the_flag(): void
    {
        $p = $this->product();
        $c = $this->combo($p, ['allows_half_day' => true]);

        $this->getJson(route('cart.refresh', ['ids' => [$p->id], 'combo_ids' => [$c->id]]))
            ->assertOk()
            ->assertJsonPath("products.{$p->id}.allows_half_day", false)
            ->assertJsonPath("combos.{$c->id}.allows_half_day", true);
    }

    private function checkout(array $body)
    {
        $user = User::factory()->create(['phone' => '09110'.random_int(10000, 99999)]);

        return $this->actingAs($user)->post(route('order.store'), $body + [
            'name' => $user->name, 'phone' => $user->phone,
        ]);
    }

    /** @test */
    public function checkout_rejects_a_session_for_a_product_with_half_day_off(): void
    {
        $p = $this->product(['name' => 'Ghế xếp']);

        $this->checkout(['items' => [[
            'product_id' => $p->id, 'quantity' => 1,
            'start' => '2030-07-01', 'end' => '2030-07-01', 'session' => 'morning',
        ]]])->assertSessionHasErrors(['items' => '"Ghế xếp" hiện không cho thuê theo buổi. Bạn tải lại giỏ hàng rồi đặt lại theo ngày nhé.']);

        $this->assertSame(0, Order::count());
    }

    /** @test */
    public function checkout_rejects_a_session_for_a_combo_with_half_day_off(): void
    {
        $p = $this->product(['allows_half_day' => true]);
        $c = $this->combo($p, ['name' => 'Combo đôi']);

        $this->checkout(['combos' => [[
            'combo_id' => $c->id, 'quantity' => 1,
            'start' => '2030-07-01', 'end' => '2030-07-01', 'session' => 'afternoon',
        ]]])->assertSessionHasErrors('items');

        $this->assertSame(0, Order::count());
    }

    /** @test */
    public function checkout_with_half_day_off_still_accepts_full_day_and_multi_day(): void
    {
        $p = $this->product();

        // Cả ngày — luồng "theo ngày" bình thường.
        $this->checkout(['items' => [[
            'product_id' => $p->id, 'quantity' => 1,
            'start' => '2030-07-01', 'end' => '2030-07-01', 'session' => 'full',
        ]]])->assertSessionHas('order_code');
        $this->assertFalse(Order::latest('id')->first()->is_half_day);

        // Nhiều ngày: server vốn bỏ buổi của dòng nhiều ngày → không chặn.
        $this->checkout(['items' => [[
            'product_id' => $p->id, 'quantity' => 1,
            'start' => '2030-07-03', 'end' => '2030-07-04', 'session' => 'morning',
        ]]])->assertSessionHas('order_code');
    }

    /** @test */
    public function checkout_with_half_day_on_keeps_the_session(): void
    {
        $p = $this->product(['allows_half_day' => true]);

        $this->checkout(['items' => [[
            'product_id' => $p->id, 'quantity' => 1,
            'start' => '2030-07-01', 'end' => '2030-07-01', 'session' => 'morning',
        ]]])->assertSessionHas('order_code');

        $order = Order::latest('id')->first();
        $this->assertTrue($order->is_half_day);
        $this->assertSame(90000, $order->total_price);
    }
}
