<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\PromotionSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Admin thêm/gỡ ưu đãi tay (% hoặc số tiền) vào "Ưu đãi đã dùng" của đơn.
 * Bất biến: Σ discount_breakdown.amount === discount_total, kẹp theo trần/đơn và tổng thuê.
 */
class AdminOrderDiscountTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['is_admin' => true]);
    }

    private function order(array $attrs = []): Order
    {
        return Order::create(array_merge([
            'code' => 'BOP-'.strtoupper(uniqid()),
            'customer_name' => 'Khách', 'customer_phone' => '0900000000',
            'start_date' => '2030-08-01', 'end_date' => '2030-08-02',
            'status' => 'confirmed', 'payment_method' => 'cod',
            'total_price' => 200000, 'deposit_total' => 100000,
        ], $attrs));
    }

    private function add(Order $o, array $data)
    {
        return $this->actingAs($this->admin())->post(route('admin.orders.discount.add', $o), $data);
    }

    /** @test */
    public function percent_discount_is_computed_on_rental_and_recorded_with_rate(): void
    {
        $o = $this->order();

        $this->add($o, ['mode' => 'percent', 'value' => 10, 'note' => 'Khách quen'])->assertSessionHasNoErrors();

        $o->refresh();
        $this->assertSame(20000, $o->discount_total);
        $this->assertEquals(
            [['source' => 'admin', 'amount' => 20000, 'percent' => true, 'note' => 'Khách quen', 'rate' => 10]],
            $o->discount_breakdown
        );
        $this->assertSame(
            (int) $o->discount_total,
            (int) array_sum(array_column($o->discount_breakdown, 'amount'))
        );
    }

    /** @test */
    public function fixed_amount_discount_is_recorded_and_stacks_with_existing_lines(): void
    {
        $o = $this->order([
            'discount_total' => 10000,
            'discount_breakdown' => [['source' => 'voucher', 'code' => 'ABC', 'amount' => 10000, 'percent' => false]],
        ]);

        $this->add($o, ['mode' => 'amount', 'value' => 30000, 'note' => 'Sinh nhật'])->assertSessionHasNoErrors();

        $o->refresh();
        $this->assertSame(40000, $o->discount_total);
        $this->assertCount(2, $o->discount_breakdown);
        $this->assertSame('voucher', $o->discount_breakdown[0]['source']);
        $this->assertFalse($o->discount_breakdown[1]['percent']);
    }

    /** @test */
    public function discount_over_cap_is_clamped_with_a_negative_cap_line_keeping_sum_invariant(): void
    {
        PromotionSetting::current()->update(['max_discount_percent_per_order' => 25]);
        $o = $this->order();

        // 40% của 200k = 80k, trần 25% = 50k → kẹp 50k.
        $this->add($o, ['mode' => 'percent', 'value' => 40, 'note' => 'Thử'])
            ->assertSessionHas('success');

        $o->refresh();
        $this->assertSame(50000, $o->discount_total);
        $this->assertSame('cap', $o->discount_breakdown[1]['source']);
        $this->assertSame(-30000, $o->discount_breakdown[1]['amount']);
        $this->assertSame(50000, (int) array_sum(array_column($o->discount_breakdown, 'amount')));
    }

    /** @test */
    public function note_is_required_and_percent_cannot_exceed_100(): void
    {
        $o = $this->order();

        $this->add($o, ['mode' => 'amount', 'value' => 1000, 'note' => ''])->assertSessionHasErrors('note');
        $this->add($o, ['mode' => 'percent', 'value' => 101, 'note' => 'x'])->assertSessionHasErrors('discount');
        $this->assertSame(0, (int) $o->fresh()->discount_total);
    }

    /** @test */
    public function only_admin_lines_can_be_removed_and_total_recomputes(): void
    {
        $o = $this->order([
            'discount_total' => 10000,
            'discount_breakdown' => [['source' => 'voucher', 'code' => 'ABC', 'amount' => 10000, 'percent' => false]],
        ]);
        $this->add($o, ['mode' => 'amount', 'value' => 20000, 'note' => 'A']);
        $admin = $this->admin();

        // Dòng 0 là voucher → không gỡ được.
        $this->actingAs($admin)->delete(route('admin.orders.discount.remove', [$o, 0]))
            ->assertSessionHasErrors('discount');
        $this->assertSame(30000, $o->fresh()->discount_total);

        $this->actingAs($admin)->delete(route('admin.orders.discount.remove', [$o, 1]))
            ->assertSessionHasNoErrors();
        $o->refresh();
        $this->assertSame(10000, $o->discount_total);
        $this->assertCount(1, $o->discount_breakdown);
    }

    /** @test */
    public function parent_order_discount_is_allocated_to_active_children_and_child_cannot_be_edited_alone(): void
    {
        $parent = $this->order(['is_parent' => true, 'total_price' => 300000]);
        $a = $this->order(['parent_id' => $parent->id, 'total_price' => 100000]);
        $b = $this->order(['parent_id' => $parent->id, 'total_price' => 200000]);
        $cancelled = $this->order(['parent_id' => $parent->id, 'total_price' => 50000, 'status' => 'cancelled']);

        $this->add($parent, ['mode' => 'amount', 'value' => 30000, 'note' => 'Gộp'])->assertSessionHasNoErrors();

        $this->assertSame(30000, $parent->fresh()->discount_total);
        $this->assertSame(10000, $a->fresh()->discount_total);
        $this->assertSame(20000, $b->fresh()->discount_total);
        $this->assertSame(0, (int) $cancelled->fresh()->discount_total);

        $this->add($a, ['mode' => 'amount', 'value' => 1000, 'note' => 'x'])->assertSessionHasErrors('discount');
    }

    /** @test */
    public function cancelled_order_rejects_discount_and_guests_are_blocked(): void
    {
        $o = $this->order(['status' => 'cancelled']);
        $this->add($o, ['mode' => 'amount', 'value' => 1000, 'note' => 'x'])->assertSessionHasErrors('discount');

        auth()->logout();
        $this->post(route('admin.orders.discount.add', $this->order()), ['mode' => 'amount', 'value' => 1, 'note' => 'x'])
            ->assertRedirect();
        $this->assertSame(0, (int) $o->fresh()->discount_total);
    }
}
