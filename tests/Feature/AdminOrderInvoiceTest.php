<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Combo;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Models\Voucher;
use App\Services\AdminDiscountService;
use App\Services\InvoiceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

/** Phiếu thuê gửi khách (mẫu C): số liệu khớp hợp đồng, đơn gộp ra MỘT phiếu. */
class AdminOrderInvoiceTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['is_admin' => true]);
    }

    private function product(string $name, int $price): Product
    {
        $cat = Category::firstOrCreate(['slug' => 'leu'], ['name' => 'Lều']);

        return Product::create([
            'category_id' => $cat->id, 'name' => $name, 'slug' => Str::slug($name).'-'.uniqid(),
            'price_per_day' => $price, 'quantity' => 5, 'deposit' => 100000,
        ]);
    }

    private function order(array $attrs = []): Order
    {
        return Order::create(array_merge([
            'customer_name' => 'Trần Thị Bích Ngọc', 'customer_phone' => '0911222333',
            'customer_address' => 'Thôn Đa Phú, Lạc Dương', 'delivery_method' => 'ship',
            'start_date' => '2030-07-01', 'end_date' => '2030-07-01', 'status' => 'confirmed', 'payment_method' => 'cod',
            'total_price' => 0, 'deposit_total' => 0,
        ], $attrs));
    }

    private function item(Order $o, Product $p, int $price): void
    {
        $o->items()->create([
            'product_id' => $p->id, 'quantity' => 1, 'price_per_day' => $price, 'days' => 1,
            'start_date' => $o->start_date, 'end_date' => $o->end_date, 'subtotal' => $price,
        ]);
    }

    /** @test */
    public function single_order_invoice_matches_sample_numbers(): void
    {
        $o = $this->order([
            'total_price' => 195000, 'deposit_total' => 800000,
            'extra_fees' => [['name' => 'Phí giao/nhận', 'value' => 45000]], 'extra_fee' => 45000,
        ]);
        $this->item($o, $this->product('Bàn gấp gọn', 80000), 80000);
        $this->item($o, $this->product('Che nắng Naturehike', 115000), 115000);

        $v = app(InvoiceService::class)->build($o->fresh());

        $this->assertSame('0373 655 008', $v['phone']);
        $this->assertSame('Địa chỉ nhận', $v['place_label']);
        $this->assertSame('Thôn Đa Phú, Lạc Dương', $v['place']);
        $this->assertSame(195000, $v['money']['gross']);
        $this->assertSame(240000, $v['money']['total']);
        $this->assertSame(1040000, $v['money']['pay_on_receive']);
        $this->assertNull($v['groups'][0]['title'], 'đơn 1 đợt không có tiêu đề đợt');
    }

    /** @test */
    public function parent_order_is_one_invoice_grouped_by_batch_and_skips_cancelled(): void
    {
        $parent = $this->order(['is_parent' => true, 'start_date' => '2030-07-01', 'end_date' => '2030-07-08', 'total_price' => 370000, 'deposit_total' => 1200000]);
        $a = $this->order(['parent_id' => $parent->id, 'start_date' => '2030-07-01', 'end_date' => '2030-07-01', 'total_price' => 330000, 'deposit_total' => 800000]);
        $b = $this->order(['parent_id' => $parent->id, 'start_date' => '2030-07-08', 'end_date' => '2030-07-08', 'total_price' => 40000, 'deposit_total' => 400000, 'discount_total' => 4000]);
        $x = $this->order(['parent_id' => $parent->id, 'status' => 'cancelled', 'total_price' => 999000, 'deposit_total' => 999000]);
        $this->item($a, $this->product('Lều 4 người', 330000), 330000);
        $this->item($b, $this->product('Bếp gas mini', 40000), 40000);
        $this->item($x, $this->product('Món đã huỷ', 999000), 999000);

        $v = app(InvoiceService::class)->build($parent->fresh());

        $this->assertCount(2, $v['groups']);
        $this->assertStringStartsWith('Đợt 1', $v['groups'][0]['title']);
        $this->assertStringStartsWith('Đợt 2', $v['groups'][1]['title']);
        $this->assertSame(370000, $v['money']['gross']);
        $this->assertSame(4000, $v['money']['discount']);
        $this->assertSame(366000, $v['money']['total']);
        $this->assertSame(1200000, $v['money']['deposit']);
        $this->assertSame(1566000, $v['money']['pay_on_receive']);
    }

    /** @test */
    public function invoice_page_renders_for_admin_and_child_order_is_redirected_to_parent_only(): void
    {
        $this->withoutVite();
        $parent = $this->order(['is_parent' => true, 'total_price' => 80000]);
        $child = $this->order(['parent_id' => $parent->id, 'total_price' => 80000]);
        $this->item($child, $this->product('Bàn', 80000), 80000);
        $admin = $this->admin();

        $this->actingAs($admin)->get(route('admin.orders.invoice', $parent))
            ->assertOk()
            ->assertSee($parent->code)
            ->assertSee('Trần Thị Bích Ngọc')
            ->assertSee('0373 655 008')
            ->assertSee('Tải ảnh PNG');
        $this->actingAs($admin)->get(route('admin.orders.invoice', $child))->assertNotFound();

        auth()->logout();
        $this->get(route('admin.orders.invoice', $parent))->assertRedirect();
    }

    /** @test */
    public function customer_input_is_escaped_on_the_invoice(): void
    {
        $this->withoutVite();
        $o = $this->order(['customer_name' => '<script>alert(1)</script>', 'total_price' => 0]);

        $this->actingAs($this->admin())->get(route('admin.orders.invoice', $o))
            ->assertOk()->assertDontSee('<script>alert(1)</script>', false);
    }

    /** @test */
    public function qr_option_is_embedded_as_data_uri_when_bank_configured_and_absent_otherwise(): void
    {
        $this->withoutVite();
        $o = $this->order(['total_price' => 80000, 'deposit_total' => 100000]);
        $this->item($o, $this->product('Bàn', 80000), 80000);
        $admin = $this->admin();

        // Chưa cấu hình tài khoản nhận tiền → không có QR, không có công tắc.
        config(['services.sepay.bank' => null, 'services.sepay.account' => null]);
        $this->actingAs($admin)->get(route('admin.orders.invoice', $o))
            ->assertOk()->assertDontSee('toggle-qr');

        config(['services.sepay.bank' => 'MBBank', 'services.sepay.account' => '0123456789']);
        Http::fake(['qr.sepay.vn/*' => Http::response('PNGDATA', 200, ['Content-Type' => 'image/png'])]);
        $this->actingAs($admin)->get(route('admin.orders.invoice', $o))
            ->assertOk()
            ->assertSee('toggle-qr')
            ->assertSee('data:image/png;base64,'.base64_encode('PNGDATA'), false)
            ->assertSee('Hoặc chuyển khoản trước')
            ->assertSee('data-embedded="1"', false);
    }

    /** @test */
    public function parent_order_invoice_has_no_qr_to_avoid_double_counting_children(): void
    {
        $this->withoutVite();
        config(['services.sepay.bank' => 'MBBank', 'services.sepay.account' => '0123456789']);
        $parent = $this->order(['is_parent' => true, 'total_price' => 80000]);

        $this->actingAs($this->admin())->get(route('admin.orders.invoice', $parent))
            ->assertOk()->assertDontSee('toggle-qr');
    }

    /** Món thuê nhiều ngày có bậc giảm dài ngày — subtotal là giá đã giảm, như lúc đặt đơn. */
    private function longItem(Order $o, int $price, int $days, float $percent, array $attrs = []): int
    {
        $net = (int) round($price * $days * (1 - $percent / 100));
        $o->items()->create(array_merge([
            'product_id' => $this->product('Món '.uniqid(), $price)->id, 'quantity' => 1,
            'price_per_day' => $price, 'days' => $days, 'start_date' => $o->start_date, 'end_date' => $o->end_date,
            'subtotal' => $net, 'duration_discount_percent' => $percent,
        ], $attrs));

        return $net;
    }

    private function voucher(string $code, float $percent): void
    {
        Voucher::create([
            'user_id' => User::factory()->create()->id, 'code' => $code, 'type' => 'percent', 'value' => $percent,
            'source' => 'campaign', 'status' => 'used', 'max_uses' => 1,
        ]);
    }

    /** @return array<string, int> nhãn dòng giảm giá => số tiền */
    private function discountLines(Order $o): array
    {
        $money = app(InvoiceService::class)->build($o->fresh())['money'];
        $lines = collect($money['discount_lines'])->pluck('amount', 'label')->all();
        $this->assertSame($money['discount'], array_sum($lines), 'các dòng giảm phải cộng đúng bằng tổng giảm');

        return $lines;
    }

    /** @test */
    public function percent_discount_shows_its_rate_on_the_invoice(): void
    {
        $this->withoutVite();
        $o = $this->order(['total_price' => 195000]);
        $this->item($o, $this->product('Lều', 195000), 195000);
        app(AdminDiscountService::class)->add($o, 'percent', 10, 'Khách quen');

        $this->assertSame(['Giảm giá (10%)' => 19500], $this->discountLines($o));
        $this->actingAs($this->admin())->get(route('admin.orders.invoice', $o))
            ->assertOk()->assertSee('Giảm giá (10%)')->assertSee('-19.500');
    }

    /** @test */
    public function decimal_rate_is_written_the_vietnamese_way(): void
    {
        $o = $this->order(['total_price' => 333000]);
        $this->item($o, $this->product('Lều', 333000), 333000);
        app(AdminDiscountService::class)->add($o, 'percent', 7.25, 'Khách quen');

        $this->assertSame(['Giảm giá (7,25%)' => 24143], $this->discountLines($o));
    }

    /** @test */
    public function fixed_amount_discount_has_no_rate_even_when_it_happens_to_be_a_round_percent(): void
    {
        $o = $this->order(['total_price' => 500000]);
        $this->item($o, $this->product('Lều', 500000), 500000);
        app(AdminDiscountService::class)->add($o, 'amount', 50000, 'Bớt cho khách');

        $this->assertSame(['Giảm giá' => 50000], $this->discountLines($o));
    }

    /** @test */
    public function old_order_without_breakdown_keeps_plain_label_and_no_discount_prints_zero(): void
    {
        $this->withoutVite();
        $old = $this->order(['total_price' => 500000, 'discount_total' => 50000]);
        $this->item($old, $this->product('Lều', 500000), 500000);
        $this->assertSame(['Giảm giá' => 50000], $this->discountLines($old));

        $none = $this->order(['total_price' => 80000]);
        $this->item($none, $this->product('Bàn', 80000), 80000);
        $this->assertSame([], $this->discountLines($none));
        $this->actingAs($this->admin())->get(route('admin.orders.invoice', $none))
            ->assertOk()->assertSee('<span>Giảm giá</span><span>0</span>', false);
    }

    /** @test */
    public function long_rental_discount_shows_its_tier_rate(): void
    {
        $o = $this->order(['end_date' => '2030-07-03']);
        $o->update(['total_price' => $this->longItem($o, 100000, 3, 10) + $this->longItem($o, 55000, 3, 10)]);

        $this->assertSame(['Giảm giá (10%)' => 46500], $this->discountLines($o));
    }

    /** @test */
    public function long_rental_and_extra_percent_are_two_separate_lines(): void
    {
        // Hai mức tính trên hai nền khác nhau (5% tính trên giá ĐÃ giảm 10%) → không gộp thành 15%.
        $o = $this->order(['end_date' => '2030-07-03']);
        $o->update(['total_price' => $this->longItem($o, 200000, 3, 10)]);
        app(AdminDiscountService::class)->add($o, 'percent', 5, 'Khách quen');

        $this->assertSame(['Giảm thuê dài ngày (10%)' => 60000, 'Ưu đãi (5%)' => 27000], $this->discountLines($o));
    }

    /** @test */
    public function percent_and_fixed_discounts_are_not_mixed_into_one_rate(): void
    {
        $o = $this->order(['total_price' => 500000]);
        $this->item($o, $this->product('Lều', 500000), 500000);
        app(AdminDiscountService::class)->add($o, 'percent', 10, 'Khách quen');
        app(AdminDiscountService::class)->add($o->fresh(), 'amount', 20000, 'Bù phí');

        $this->assertSame(['Ưu đãi (10%)' => 50000, 'Giảm thêm' => 20000], $this->discountLines($o));
    }

    /** @test */
    public function rate_that_does_not_cover_every_item_says_so(): void
    {
        $o = $this->order(['end_date' => '2030-07-03']);
        $trial = $this->longItem($o, 0, 3, 0, ['is_trial' => true, 'trial_price' => 90000, 'subtotal' => 90000]);
        $o->update(['total_price' => $this->longItem($o, 100000, 3, 10) + $trial + 90000]);

        $this->assertSame(['Giảm giá (10% tuỳ món)' => 30000], $this->discountLines($o));
    }

    /** @test */
    public function capped_discount_shows_the_rate_the_customer_really_gets(): void
    {
        // Trần mặc định 25%/đơn: nhập 40% thì khách chỉ được 25%.
        $o = $this->order(['total_price' => 195000]);
        $this->item($o, $this->product('Lều', 195000), 195000);
        app(AdminDiscountService::class)->add($o, 'percent', 40, 'Khách quen');

        $this->assertSame(['Giảm giá (25%)' => 48750], $this->discountLines($o));
    }

    /** @test */
    public function voucher_that_skips_combos_shows_its_own_rate_not_the_average(): void
    {
        $o = $this->order(['total_price' => 500000]);
        $this->item($o, $this->product('Lều lẻ', 200000), 200000);
        $combo = Combo::create(['name' => 'Combo đôi', 'slug' => 'combo-doi', 'combo_price' => 300000]);
        $this->longItem($o, 300000, 1, 0, ['combo_id' => $combo->id, 'combo_group_uuid' => (string) Str::uuid(), 'allocated_price' => 300000]);
        $this->voucher('HE10', 10);
        // 10% của 200.000đ hàng lẻ = 20.000đ, tức 4% cả đơn — in "4%" là sai lời hứa của voucher.
        $o->applyDiscountLines([['source' => 'voucher', 'code' => 'HE10', 'amount' => 20000, 'percent' => true]]);

        $this->assertSame(['Giảm giá (10% tuỳ món)' => 20000], $this->discountLines($o));
    }

    /** @test */
    public function voucher_cut_by_the_order_cap_shows_the_cap_not_the_voucher_rate(): void
    {
        $o = $this->order(['total_price' => 200000]);
        $this->item($o, $this->product('Lều lẻ', 200000), 200000);
        $this->voucher('HE30', 30);
        $o->applyDiscountLines([['source' => 'voucher', 'code' => 'HE30', 'amount' => 50000, 'percent' => true]]);

        $this->assertSame(['Giảm giá (25%)' => 50000], $this->discountLines($o));
    }

    /** @test */
    public function parent_order_invoice_uses_the_rate_set_on_the_whole_group(): void
    {
        $parent = $this->order(['is_parent' => true, 'end_date' => '2030-07-08', 'total_price' => 370001]);
        $a = $this->order(['parent_id' => $parent->id, 'total_price' => 330001]);
        $b = $this->order(['parent_id' => $parent->id, 'start_date' => '2030-07-08', 'end_date' => '2030-07-08', 'total_price' => 40000]);
        $this->item($a, $this->product('Lều', 330001), 330001);
        $this->item($b, $this->product('Bếp', 40000), 40000);
        app(AdminDiscountService::class)->add($parent, 'percent', 10, 'Khách quen');

        $this->assertSame(['Giảm giá (10%)' => 37000], $this->discountLines($parent));
    }
}
