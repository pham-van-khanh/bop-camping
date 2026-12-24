<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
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
}
