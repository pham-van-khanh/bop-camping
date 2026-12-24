<?php

namespace Tests\Feature;

use App\Mail\OrderItemsChangedMail;
use App\Models\Category;
use App\Models\Combo;
use App\Models\ComboItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\PromotionSetting;
use App\Models\ServiceLocation;
use App\Models\User;
use App\Models\Voucher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * bopcamping-3oky — sửa món của đơn đã đặt: thêm / đổi SL / bỏ món (lẻ + combo),
 * kiểm tồn (không tự chặn mình), giữ giá đã chốt, tính lại cọc + giảm giá, quyền admin/khách.
 *
 * Đơn mẫu đặt qua checkout thật (route order.store) để dữ liệu món y như production.
 * Khoảng 2 ngày 01→02/07/2030, không có bậc giảm dài ngày.
 */
class OrderItemsEditTest extends TestCase
{
    use RefreshDatabase;

    private User $customer;

    private User $admin;

    private ServiceLocation $vinh;

    private Product $tent;   // 50k/ngày, cọc 100k, tồn 3

    private Product $stove;  // 30k/ngày, cọc 50k, tồn 4

    private Combo $combo;    // lều + bếp, 70k/ngày, cọc 120k

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        PromotionSetting::current()->update(['email_bonus_enabled' => false, 'max_discount_percent_per_order' => 25]);

        $this->customer = User::factory()->create(['phone' => '0911000001']);
        $this->admin = User::factory()->create(['is_admin' => true, 'phone' => '0911999999']);
        $this->vinh = ServiceLocation::create(['name' => 'Vinh', 'area' => 'Nghệ An', 'status' => 'open', 'sort_order' => 1]);

        $cat = Category::create(['name' => 'Đồ trại', 'slug' => 'do-trai']);
        $this->tent = Product::create(['category_id' => $cat->id, 'name' => 'Tent 2P', 'slug' => 'tent-2p', 'price_per_day' => 50000, 'quantity' => 3, 'deposit' => 100000]);
        $this->stove = Product::create(['category_id' => $cat->id, 'name' => 'Stove', 'slug' => 'stove', 'price_per_day' => 30000, 'quantity' => 4, 'deposit' => 50000]);
        $this->tent->serviceLocations()->sync([$this->vinh->id => ['quantity' => 3]]);
        $this->stove->serviceLocations()->sync([$this->vinh->id => ['quantity' => 4]]);

        $this->combo = Combo::create(['name' => 'Combo Duo', 'slug' => 'combo-duo', 'combo_price' => 70000, 'deposit' => 120000, 'is_active' => true, 'sort_order' => 1]);
        ComboItem::create(['combo_id' => $this->combo->id, 'product_id' => $this->tent->id, 'quantity' => 1]);
        ComboItem::create(['combo_id' => $this->combo->id, 'product_id' => $this->stove->id, 'quantity' => 1]);
        $this->combo->serviceLocations()->sync([$this->vinh->id]);
    }

    /** Khách đặt đơn qua checkout thật. $items: [product_id => qty], $combos: [combo_id => qty]. */
    private function placeOrder(array $items, array $combos = [], array $vouchers = [], ?User $as = null, string $start = '2030-07-01', string $end = '2030-07-02'): Order
    {
        $as ??= $this->customer;
        $range = ['start' => $start, 'end' => $end, 'location_id' => $this->vinh->id];
        $this->actingAs($as)->post(route('order.store'), [
            'name' => $as->name, 'phone' => $as->phone, 'email' => 'khach@example.com',
            'items' => collect($items)->map(fn ($q, $id) => ['product_id' => $id, 'quantity' => $q] + $range)->values()->all(),
            'combos' => collect($combos)->map(fn ($q, $id) => ['combo_id' => $id, 'quantity' => $q] + $range)->values()->all(),
            'voucher_codes' => $vouchers,
        ])->assertSessionHas('order_code');

        return Order::latest('id')->first();
    }

    private function customerEdit(Order $order, array $items, array $combos = [], ?User $as = null)
    {
        return $this->actingAs($as ?? $this->customer)->put(route('account.orders.items.update', $order), $this->payload($items, $combos));
    }

    private function adminEdit(Order $order, array $items, array $combos = [])
    {
        return $this->actingAs($this->admin)->put(route('admin.orders.items.update', $order), $this->payload($items, $combos));
    }

    private function payload(array $items, array $combos): array
    {
        return [
            'items' => collect($items)->map(fn ($q, $id) => ['product_id' => $id, 'quantity' => $q])->values()->all(),
            'combos' => collect($combos)->map(fn ($q, $id) => ['combo_id' => $id, 'quantity' => $q])->values()->all(),
        ];
    }

    /** @test */
    public function customer_adds_a_product_to_pending_order(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $this->assertSame(100000, $order->total_price);

        $this->customerEdit($order, [$this->tent->id => 1, $this->stove->id => 2])
            ->assertRedirect(route('account'))->assertSessionHas('success');

        $order->refresh();
        // Lều 50k×1×2 + bếp 30k×2×2 = 100k + 120k
        $this->assertSame(220000, $order->total_price);
        $this->assertSame(200000, $order->deposit_total);
        $stoveLine = $order->items()->where('product_id', $this->stove->id)->first();
        $this->assertSame(2, $stoveLine->quantity);
        $this->assertSame('2030-07-01', $stoveLine->start_date->format('Y-m-d'));
        $this->assertSame('pending', $order->status);

        Mail::assertQueued(OrderItemsChangedMail::class, fn ($m) => $m->hasTo('khach@example.com')
            && $m->changes === ['+2 Stove']);
    }

    /** @test */
    public function changing_quantity_keeps_the_price_locked_at_order_time(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $this->tent->update(['price_per_day' => 80000]);

        $this->customerEdit($order, [$this->tent->id => 2])->assertSessionHas('success');

        $line = $order->items()->first();
        $this->assertSame(2, $line->quantity);
        $this->assertSame(50000, $line->price_per_day);
        $this->assertSame(200000, $line->subtotal);
        $this->assertSame(200000, $order->fresh()->total_price);
        $this->assertSame(200000, $order->fresh()->deposit_total);
    }

    /** @test */
    public function removing_an_item_lowers_total_and_deposit(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1, $this->stove->id => 1]);

        $this->customerEdit($order, [$this->tent->id => 1, $this->stove->id => 0])->assertSessionHas('success');

        $order->refresh();
        $this->assertSame(1, $order->items()->count());
        $this->assertSame(100000, $order->total_price);
        $this->assertSame(100000, $order->deposit_total);
    }

    /** @test */
    public function cannot_remove_every_item(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);

        $this->customerEdit($order, [$this->tent->id => 0])->assertSessionHasErrors('items');

        $this->assertSame(1, $order->items()->count());
        Mail::assertNotQueued(OrderItemsChangedMail::class);
    }

    /** @test */
    public function adds_and_removes_a_combo(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);

        $this->customerEdit($order, [$this->tent->id => 1], [$this->combo->id => 1])->assertSessionHas('success');
        $order->refresh();
        // 100k lều lẻ + combo 70k×2 ngày
        $this->assertSame(240000, $order->total_price);
        $this->assertSame(220000, $order->deposit_total);
        $this->assertSame(2, $order->items()->where('combo_id', $this->combo->id)->count());
        $this->assertSame(1, $order->items()->where('combo_id', $this->combo->id)->distinct()->count('combo_group_uuid'));

        $this->customerEdit($order, [$this->tent->id => 1], [$this->combo->id => 0])->assertSessionHas('success');
        $order->refresh();
        $this->assertSame(100000, $order->total_price);
        $this->assertSame(100000, $order->deposit_total);
        $this->assertSame(0, $order->items()->whereNotNull('combo_id')->count());
    }

    /** @test */
    public function blocks_when_stock_is_short_but_never_blocks_on_its_own_booking(): void
    {
        $other = User::factory()->create(['phone' => '0911000002']);
        // Chỉ đơn confirmed/renting mới giữ hàng (Order::activeStatuses) — đơn khác đã xác nhận.
        $this->placeOrder([$this->tent->id => 1], as: $other)->update(['status' => 'confirmed']);
        $order = $this->placeOrder([$this->tent->id => 1]);

        // Còn 3 − 1 (đơn khác) = 2 cho đơn này: lên 2 được, lên 3 thì không.
        $this->customerEdit($order, [$this->tent->id => 3])->assertSessionHasErrors('items');
        $this->assertSame(1, $order->items()->first()->quantity);

        $this->customerEdit($order, [$this->tent->id => 2])->assertSessionHas('success');
        $this->assertSame(2, $order->items()->first()->quantity);
    }

    /** @test */
    public function combo_stock_counts_together_with_loose_items(): void
    {
        $order = $this->placeOrder([$this->tent->id => 2]);

        // 2 lều lẻ + combo (1 lều) = 3 lều ≤ tồn 3 → được; thêm suất thứ 2 → 4 lều → chặn.
        $this->customerEdit($order, [$this->tent->id => 2], [$this->combo->id => 2])->assertSessionHasErrors('items');
        $this->customerEdit($order, [$this->tent->id => 2], [$this->combo->id => 1])->assertSessionHas('success');
    }

    /** @test */
    public function customer_cannot_edit_after_shop_confirms_but_admin_still_can(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $order->update(['status' => 'confirmed']);

        $this->customerEdit($order, [$this->tent->id => 2])->assertSessionHasErrors('items');
        $this->assertSame(1, $order->items()->first()->quantity);
        $this->actingAs($this->customer)->get(route('account.orders.items.edit', $order))->assertRedirect(route('account'));

        // Đơn đã xác nhận đang giữ 1 lều — lên 3 (= toàn bộ tồn) vẫn được vì không tự chặn mình.
        $this->adminEdit($order, [$this->tent->id => 3])->assertRedirect(route('admin.orders.show', $order));
        $this->assertSame(3, $order->items()->first()->quantity);
        Mail::assertQueued(OrderItemsChangedMail::class);
    }

    /** @test */
    public function admin_cannot_edit_order_already_delivered(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $order->update(['status' => 'renting']);

        $this->adminEdit($order, [$this->tent->id => 2])->assertSessionHasErrors('items');
        $this->assertSame(1, $order->items()->first()->quantity);
    }

    /** @test */
    public function customer_cannot_touch_someone_elses_order(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $stranger = User::factory()->create(['phone' => '0911000003']);

        $this->actingAs($stranger)->get(route('account.orders.items.edit', $order))->assertForbidden();
        $this->customerEdit($order, [$this->tent->id => 2], as: $stranger)->assertForbidden();
        $this->put(route('account.orders.items.update', $order), [])->assertStatus(403);
    }

    /** @test */
    public function percent_voucher_scales_with_the_new_total(): void
    {
        Voucher::create(['user_id' => $this->customer->id, 'code' => 'GIAM10', 'type' => 'percent', 'value' => 10, 'status' => 'active', 'max_uses' => 1, 'used_count' => 0]);
        $order = $this->placeOrder([$this->tent->id => 1], vouchers: ['GIAM10']);
        $this->assertSame(10000, $order->discount_total);

        $this->customerEdit($order, [$this->tent->id => 2])->assertSessionHas('success');

        $order->refresh();
        $this->assertSame(20000, $order->discount_total);
        $this->assertSame(20000, (int) collect($order->discount_breakdown)->sum('amount'));
    }

    /** @test */
    public function voucher_is_dropped_and_returned_when_total_falls_below_minimum(): void
    {
        Voucher::create(['user_id' => $this->customer->id, 'code' => 'MIN150', 'type' => 'fixed', 'value' => 30000, 'min_order_amount' => 150000, 'status' => 'active', 'max_uses' => 1, 'used_count' => 0]);
        $order = $this->placeOrder([$this->tent->id => 2], vouchers: ['MIN150']); // 200k ≥ 150k
        $this->assertSame(30000, $order->discount_total);
        $this->assertSame('used', Voucher::where('code', 'MIN150')->first()->status);

        $this->customerEdit($order, [$this->tent->id => 1])->assertSessionHas('success'); // 100k < 150k

        $order->refresh();
        $this->assertSame(0, $order->discount_total);
        $voucher = Voucher::where('code', 'MIN150')->first();
        $this->assertSame('active', $voucher->status);
        $this->assertSame(0, $voucher->used_count);
        $this->assertNull($voucher->order_id);
    }

    /** @test */
    public function editing_a_child_order_recomputes_the_parent(): void
    {
        Voucher::create(['user_id' => $this->customer->id, 'code' => 'GIAM10', 'type' => 'percent', 'value' => 10, 'status' => 'active', 'max_uses' => 1, 'used_count' => 0]);
        $range = fn ($s, $e) => ['start' => $s, 'end' => $e, 'location_id' => $this->vinh->id];
        $this->actingAs($this->customer)->post(route('order.store'), [
            'name' => $this->customer->name, 'phone' => $this->customer->phone,
            'voucher_codes' => ['GIAM10'],
            'items' => [
                ['product_id' => $this->tent->id, 'quantity' => 1] + $range('2030-07-01', '2030-07-02'),  // 100k
                ['product_id' => $this->stove->id, 'quantity' => 1] + $range('2030-07-05', '2030-07-06'), // 60k
            ],
        ])->assertSessionHas('order_code');
        $parent = Order::where('is_parent', true)->latest('id')->first();
        $child = $parent->children()->orderBy('start_date')->first();

        $this->actingAs($this->customer)->get(route('account.orders.items.edit', $parent))->assertRedirect(route('account'));
        $this->customerEdit($child, [$this->tent->id => 2])->assertSessionHas('success');

        $parent->refresh();
        $children = $parent->children()->get();
        $this->assertSame(260000, $parent->total_price);
        $this->assertSame((int) $children->sum('total_price'), $parent->total_price);
        $this->assertSame((int) $children->sum('deposit_total'), $parent->deposit_total);
        $this->assertSame(26000, $parent->discount_total);
        $this->assertSame($parent->discount_total, (int) $children->sum('discount_total'));
    }

    /** @test */
    public function edit_pages_render_for_admin_and_owner(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);

        $this->actingAs($this->customer)->get(route('account.orders.items.edit', $order))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('AccountOrderEdit')
                ->where('order.code', $order->code)
                ->where('products.0.name', 'Stove')
                ->where('products.1.in_order', 1)
                ->where('products.1.max', 3)
                // Số trên từng dòng tính riêng (lều 3, bếp 4 → combo 3); ràng buộc CHUNG lều lẻ + combo
                // do server kiểm khi lưu (combo_stock_counts_together_with_loose_items).
                ->where('combos.0.max', 3));

        // Đơn pending chưa giữ hàng: tối đa = tồn trống 3. Đã xác nhận: trống 2 + 1 đơn đang giữ = 3.
        $order->update(['status' => 'confirmed']);
        $this->actingAs($this->admin)->get(route('admin.orders.items.edit', $order))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Admin/Orders/EditItems')
                ->where('products.1.in_order', 1)
                ->where('products.1.max', 3));
    }
}
