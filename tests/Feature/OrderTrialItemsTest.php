<?php

namespace Tests\Feature;

use App\Mail\OrderItemsChangedMail;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\PromotionSetting;
use App\Models\ServiceLocation;
use App\Models\User;
use App\Models\Voucher;
use App\Services\RentalContractService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * bopcamping-8v5k — thuê trải nghiệm: admin thêm SP bất kỳ (kể cả đang ẩn) vào đơn với giá
 * CẢ ĐỢT + cọc / 1 món tự đặt (mặc định 0đ / cọc SP). Giữ kho chung với món thường, không áp
 * voucher, đổi lịch không đổi giá. Khách chỉ xem, sửa món thường không đụng tới dòng trải nghiệm.
 *
 * Đơn mẫu đặt qua checkout thật, 2 ngày 01→02/07/2030 (không có bậc giảm dài ngày).
 */
class OrderTrialItemsTest extends TestCase
{
    use RefreshDatabase;

    private User $customer;

    private User $admin;

    private ServiceLocation $vinh;

    private Product $tent;     // 50k/ngày, cọc 100k, tồn 3

    private Product $hammock;  // ĐANG ẨN, 40k/ngày, cọc 70k, tồn 2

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
        $this->hammock = Product::create(['category_id' => $cat->id, 'name' => 'Hammock X', 'slug' => 'hammock-x', 'price_per_day' => 40000, 'quantity' => 2, 'deposit' => 70000, 'status' => 'hidden']);
        $this->tent->serviceLocations()->sync([$this->vinh->id => ['quantity' => 3]]);
        $this->hammock->serviceLocations()->sync([$this->vinh->id => ['quantity' => 2]]);
    }

    private function placeOrder(array $items, array $vouchers = []): Order
    {
        $range = ['start' => '2030-07-01', 'end' => '2030-07-02', 'location_id' => $this->vinh->id];
        $this->actingAs($this->customer)->post(route('order.store'), [
            'name' => $this->customer->name, 'phone' => $this->customer->phone, 'email' => 'khach@example.com',
            'items' => collect($items)->map(fn ($q, $id) => ['product_id' => $id, 'quantity' => $q] + $range)->values()->all(),
            'voucher_codes' => $vouchers,
        ])->assertSessionHas('order_code');

        return Order::latest('id')->first();
    }

    /** @param  array<int,array{0:int,1:int,2:int}>  $trials  product_id => [qty, giá cả đợt, cọc] */
    private function adminEdit(Order $order, array $items, array $trials)
    {
        return $this->actingAs($this->admin)->put(route('admin.orders.items.update', $order), [
            'items' => collect($items)->map(fn ($q, $id) => ['product_id' => $id, 'quantity' => $q])->values()->all(),
            'combos' => [],
            'trials' => collect($trials)->map(fn ($t, $id) => ['product_id' => $id, 'quantity' => $t[0], 'price' => $t[1], 'deposit' => $t[2]])->values()->all(),
        ]);
    }

    private function trialLine(Order $order): ?OrderItem
    {
        return $order->items()->where('is_trial', true)->first();
    }

    /** @test */
    public function admin_adds_a_hidden_product_as_trial_at_zero_price_with_its_own_deposit(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]); // 100k thuê, 100k cọc

        $this->adminEdit($order, [$this->tent->id => 1], [$this->hammock->id => [1, 0, 70000]])
            ->assertRedirect(route('admin.orders.show', $order))->assertSessionHas('success');

        $order->refresh();
        $line = $this->trialLine($order);
        $this->assertNotNull($line);
        $this->assertSame(1, $line->quantity);
        $this->assertSame(0, $line->subtotal);
        $this->assertSame(0, $line->trial_price);
        $this->assertSame(70000, $line->trial_deposit);
        $this->assertSame(0, $line->price_per_day);
        $this->assertSame('2030-07-01', $line->start_date->format('Y-m-d'));
        $this->assertSame(100000, $order->total_price);
        $this->assertSame(170000, $order->deposit_total);

        Mail::assertQueued(OrderItemsChangedMail::class, fn ($m) => $m->changes === ['+1 Hammock X (trải nghiệm), giá 0đ cả đợt']);
    }

    /** @test */
    public function admin_changes_trial_quantity_price_and_deposit(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $this->adminEdit($order, [$this->tent->id => 1], [$this->hammock->id => [1, 0, 70000]]);

        $this->adminEdit($order, [$this->tent->id => 1], [$this->hammock->id => [2, 50000, 0]])->assertSessionHas('success');

        $order->refresh();
        $line = $this->trialLine($order);
        $this->assertSame(2, $line->quantity);
        $this->assertSame(100000, $line->subtotal); // 50k cả đợt × 2, KHÔNG nhân số ngày
        $this->assertSame(200000, $order->total_price);
        $this->assertSame(100000, $order->deposit_total); // cọc lều, trải nghiệm 0đ
        Mail::assertQueued(OrderItemsChangedMail::class, fn ($m) => $m->changes === ['Hammock X (trải nghiệm): 1 → 2, giá 0đ → 50.000đ, cọc 70.000đ → 0đ']);
    }

    /** @test */
    public function removing_a_trial_item_gives_back_its_price_and_deposit(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $this->adminEdit($order, [$this->tent->id => 1], [$this->hammock->id => [1, 30000, 70000]]);
        $this->assertSame(130000, $order->fresh()->total_price);

        $this->adminEdit($order, [$this->tent->id => 1], [$this->hammock->id => [0, 30000, 70000]])->assertSessionHas('success');

        $order->refresh();
        $this->assertNull($this->trialLine($order));
        $this->assertSame(100000, $order->total_price);
        $this->assertSame(100000, $order->deposit_total);
    }

    /** @test */
    public function trial_and_regular_lines_of_the_same_product_share_stock(): void
    {
        $order = $this->placeOrder([$this->tent->id => 2]); // tồn 3

        $this->adminEdit($order, [$this->tent->id => 2], [$this->tent->id => [2, 0, 0]])
            ->assertSessionHasErrors(['items' => '"Tent 2P" chỉ còn 3 cho khoảng ngày của đơn (cần 4).']);
        $this->assertNull($this->trialLine($order));

        $this->adminEdit($order, [$this->tent->id => 2], [$this->tent->id => [1, 0, 0]])->assertSessionHas('success');
        // Hai dòng riêng: dòng thường giữ giá đã chốt, dòng trải nghiệm 0đ.
        $this->assertSame(2, $order->items()->where('is_trial', false)->first()->quantity);
        $this->assertSame(1, $this->trialLine($order)->quantity);
        $this->assertSame(200000, $order->fresh()->total_price);
    }

    /** @test */
    public function trial_price_is_not_discounted_by_a_percent_voucher(): void
    {
        Voucher::create(['user_id' => $this->customer->id, 'code' => 'GIAM10', 'type' => 'percent', 'value' => 10, 'status' => 'active', 'max_uses' => 1, 'used_count' => 0]);
        $order = $this->placeOrder([$this->tent->id => 1], ['GIAM10']);
        $this->assertSame(10000, $order->discount_total);

        $this->adminEdit($order, [$this->tent->id => 1], [$this->hammock->id => [1, 50000, 70000]])->assertSessionHas('success');

        $order->refresh();
        $this->assertSame(150000, $order->total_price);
        $this->assertSame(10000, $order->discount_total); // 10% của 100k món thường, không phải 150k
        $this->assertSame(10000, (int) collect($order->discount_breakdown)->sum('amount'));
    }

    /** @test */
    public function an_order_cannot_be_left_with_only_trial_items(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);

        $this->adminEdit($order, [$this->tent->id => 0], [$this->hammock->id => [1, 0, 0]])
            ->assertSessionHasErrors(['items' => 'Đơn phải còn ít nhất 1 món. Muốn bỏ hết thì huỷ đơn.']);
        $this->assertNull($this->trialLine($order));
    }

    /** @test */
    public function customer_edit_keeps_trial_lines_and_ignores_a_trials_payload(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $this->adminEdit($order, [$this->tent->id => 1], [$this->hammock->id => [1, 20000, 70000]]);

        // Khách tự gửi trials (cố xoá / đổi giá) → bị bỏ qua; chỉ món thường đổi.
        $this->actingAs($this->customer)->put(route('account.orders.items.update', $order), [
            'items' => [['product_id' => $this->tent->id, 'quantity' => 2]],
            'combos' => [],
            'trials' => [['product_id' => $this->hammock->id, 'quantity' => 0, 'price' => 0, 'deposit' => 0]],
        ])->assertSessionHas('success');

        $order->refresh();
        $line = $this->trialLine($order);
        $this->assertSame(1, $line->quantity);
        $this->assertSame(20000, $line->trial_price);
        $this->assertSame(220000, $order->total_price); // 200k lều + 20k trải nghiệm
        $this->assertSame(270000, $order->deposit_total);
    }

    /** @test */
    public function changing_dates_keeps_the_trial_price_for_the_whole_rental(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $this->adminEdit($order, [$this->tent->id => 1], [$this->hammock->id => [1, 50000, 70000]]);

        $this->actingAs($this->admin)->patch(route('admin.orders.dates', $order), [
            'start_date' => '2030-07-01', 'end_date' => '2030-07-03',
        ])->assertSessionHasNoErrors();

        $order->refresh();
        $line = $this->trialLine($order);
        $this->assertSame(50000, $line->subtotal);
        $this->assertSame(3, $line->days);
        $this->assertSame('2030-07-03', $line->end_date->format('Y-m-d'));
        $this->assertSame(150000 + 50000, $order->total_price); // lều 50k×3 + trải nghiệm 50k
    }

    /** @test */
    public function only_the_admin_page_lists_products_for_trial_including_hidden_ones(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $this->adminEdit($order, [$this->tent->id => 1], [$this->hammock->id => [1, 0, 70000]]);

        $this->actingAs($this->admin)->get(route('admin.orders.items.edit', $order))
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Admin/Orders/EditItems')
                ->where('can_edit_trials', true)
                ->where('trials.0.name', 'Hammock X')
                ->where('trials.0.deposit', 70000)
                ->where('trial_products.0.name', 'Hammock X')
                ->where('trial_products.0.active', false)
                // Danh sách món THƯỜNG vẫn không có SP đang ẩn.
                ->has('products', 1)
                ->where('products.0.name', 'Tent 2P'));

        $this->actingAs($this->customer)->get(route('account.orders.items.edit', $order))
            ->assertInertia(fn (AssertableInertia $page) => $page->component('AccountOrderEdit')
                ->where('can_edit_trials', false)
                ->where('trials.0.name', 'Hammock X')
                ->where('trial_products', []));
    }

    /** @test */
    public function trial_items_are_labelled_on_the_contract_and_admin_order_page(): void
    {
        $order = $this->placeOrder([$this->tent->id => 1]);
        $this->adminEdit($order, [$this->tent->id => 1], [$this->hammock->id => [1, 30000, 70000]]);

        $rows = collect(app(RentalContractService::class)->build($order->fresh())['rows']);
        $trialRow = $rows->firstWhere('name', 'Hammock X (thuê trải nghiệm)');
        $this->assertNotNull($trialRow);
        $this->assertSame(1, $trialRow['quantity']);
        $this->assertSame(15000, $trialRow['unit_price']); // 30k cả đợt / 2 ngày

        $this->actingAs($this->admin)->get(route('admin.orders.show', $order))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('order.items.1.is_trial', true)
                ->where('order.items.1.trial_price', 30000));
    }
}
