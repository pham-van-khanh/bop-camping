<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Category;
use App\Models\Combo;
use App\Models\Order;
use App\Models\Product;
use App\Models\ServiceLocation;
use App\Models\SiteSetting;
use App\Models\User;
use App\Services\RentalContractService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Xuất hợp đồng thuê thiết bị từ đơn (bopcamping-45ga): admin bấm "In hợp đồng" → trang
 * A4 tự điền từ đơn. Combo 1 dòng ở Điều 1 nhưng tách món ở Phụ lục; mỗi đơn con 1 hợp
 * đồng; tiền Điều 3 khớp đúng số admin đang thu.
 */
class AdminOrderContractTest extends TestCase
{
    use RefreshDatabase;

    private Category $cat;

    private ServiceLocation $store;

    protected function setUp(): void
    {
        parent::setUp();
        $this->cat = Category::create(['name' => 'Lều', 'slug' => 'leu']);
        $this->store = ServiceLocation::create([
            'name' => 'Kho Vinh', 'area' => 'Nghệ An', 'address' => '12 Phong Vinh, Vinh Lộc, Nghệ An',
            'status' => 'open', 'sort_order' => 1,
        ]);
    }

    private function admin(): User
    {
        return User::factory()->create(['is_admin' => true]);
    }

    private function product(string $name, int $price, array $attrs = []): Product
    {
        return Product::create(array_merge([
            'category_id' => $this->cat->id, 'name' => $name, 'slug' => Str::slug($name).'-'.uniqid(),
            'price_per_day' => $price, 'quantity' => 5, 'deposit' => 100000,
        ], $attrs));
    }

    private function order(array $attrs = []): Order
    {
        return Order::create(array_merge([
            'customer_name' => 'Nguyễn Văn Khách', 'customer_phone' => '0911222333',
            'customer_address' => '5 Lê Lợi, Vinh', 'service_location_id' => $this->store->id,
            'delivery_method' => 'self_pickup',
            'start_date' => '2030-07-01', 'end_date' => '2030-07-03', 'status' => 'confirmed', 'payment_method' => 'cod',
            'total_price' => 0, 'deposit_total' => 0,
            'requested_pickup_time' => '08:00', 'requested_return_time' => '20:00',
        ], $attrs));
    }

    /** @test */
    public function contract_fills_parties_items_dates_and_money_from_order(): void
    {
        SiteSetting::current()->update([
            'contract_business_name' => 'BỐP CAMPING', 'contract_representative' => 'Người Đại Diện', 'contract_representative_title' => 'Ông',
            'contract_business_code' => '0400000000', 'contract_address' => 'Khối X, Nghệ An',
            'contract_phone' => '0900000000', 'contract_email' => 'shop@example.test',
        ]);
        $tarp = $this->product('Tăng bạt lớn', 245000, [
            'handover_parts' => "- 1 túi\n10 đinh ghim\n\n  1 bạt  ",
        ]);

        // 3 ngày × 245k = 735k gốc; giảm thuê dài ngày 5% (36.750) → net 698.250;
        // voucher 50k; phí giao 30k; cọc 300k.
        $order = $this->order([
            'total_price' => 698250, 'discount_total' => 50000, 'deposit_total' => 300000,
            'extra_fees' => [['name' => 'Phí giao nhận', 'value' => 30000]], 'extra_fee' => 30000,
            'confirmed_pickup_time' => '09:30',
        ]);
        $order->items()->create([
            'product_id' => $tarp->id, 'quantity' => 1, 'price_per_day' => 245000, 'days' => 3,
            'start_date' => '2030-07-01', 'end_date' => '2030-07-03', 'subtotal' => 698250, 'duration_discount_percent' => 5,
        ]);

        $c = app(RentalContractService::class)->build($order->fresh());

        $this->assertSame($order->code.'/HĐTTB', $c['number']);
        $this->assertSame('12 Phong Vinh, Vinh Lộc, Nghệ An', $c['place']);
        $this->assertSame('09:30', $c['pickup']['time'], 'giờ đã chốt ưu tiên hơn giờ khách xin');
        $this->assertSame('20:00', $c['return']['time']);
        $this->assertSame(3, $c['days']);
        $this->assertSame([['name' => 'Tăng bạt lớn', 'is_combo' => false, 'quantity' => 1, 'line_total' => 735000, 'unit_price' => 245000,
        ]], $c['rows']);
        $this->assertSame(735000, $c['money']['gross']);
        $this->assertSame(86750, $c['money']['discount'], 'gồm cả giảm dài ngày lẫn voucher');
        $this->assertSame(648250, $c['money']['after_discount']);
        $this->assertSame(678250, $c['money']['total']);
        $this->assertSame($order->fresh()->rental_due, $c['money']['total'], 'khớp số admin đang thu');
        $this->assertSame(300000, $c['money']['deposit']);
        $this->assertSame(['1 túi', '10 đinh ghim', '1 bạt'], $c['handover'][0]['parts']);
        $this->assertSame([], $c['missing']['lessor']);
        $this->assertSame([], $c['missing']['products']);

        $this->actingAs($this->admin())->get(route('admin.orders.contract', $order))
            ->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertSee('Số: '.$order->code.'/HĐTTB')
            ->assertSee('BỐP CAMPING')
            ->assertSee('(đại diện: Ông Người Đại Diện)')
            ->assertSee('Bên A (Ông Người Đại Diện)')
            // Tên khách để trống cho khách tự ghi (chủ shop 02/12/2026).
            ->assertDontSee('Nguyễn Văn Khách')
            ->assertSee('Bên B (Ông/Bà ....')
            // Phụ lục B: mỗi phụ kiện có ô tích.
            ->assertSee('☐ 10 đinh ghim')
            ->assertSee('0911222333')
            ->assertSee('Đơn giá thuê/ngày')
            // Cột bồi thường giữ nguyên câu chữ mẫu (chủ shop chưa chốt giá trị từng SP).
            ->assertSee('Căn cứ vào mức độ hư hỏng của sản phẩm/ người thuê sẽ chịu bồi thường 15-90% giá trị thiết bị')
            // Đủ ô lề trống → Chrome không chèn header ngày giờ/tiêu đề trang khi in.
            ->assertSee('@top-left { content: ""; }', false)
            // Chừa mép phải khi in, không thì Chrome/Edge cắt mất viền phải của bảng (đo 600dpi).
            ->assertSee('margin: 0; padding: 0 2px 0 0;', false)
            ->assertSee('678.250 VNĐ')
            ->assertSee('Sáu trăm bảy mươi tám nghìn hai trăm năm mươi đồng')
            ->assertSee('Phí giao nhận: 30.000 VNĐ')
            // Lỗi mẫu gốc: 5d trỏ nhầm Khoản 3.2 (phí giao nhận).
            ->assertSee('theo đúng quy định tại Khoản 3.4.')
            ->assertDontSee('Hợp đồng còn thiếu thông tin');
    }

    /** @test */
    public function combo_is_one_row_in_article_1_but_split_per_item_in_appendix(): void
    {
        $tent = $this->product('Lều 4 người', 200000, ['handover_parts' => "1 túi lều\n8 cọc"]);
        $chair = $this->product('Ghế gấp', 50000);
        $combo = Combo::create(['name' => 'Combo cặp đôi', 'slug' => 'combo-cap-doi', 'combo_price' => 250000, 'is_active' => true, 'sort_order' => 1]);

        $order = $this->order(['start_date' => '2030-07-01', 'end_date' => '2030-07-02', 'total_price' => 500000]);
        foreach (['g1', 'g2'] as $g) {
            $uuid = Str::uuid()->toString();
            $order->items()->create([
                'product_id' => $tent->id, 'combo_id' => $combo->id, 'combo_group_uuid' => $uuid, 'quantity' => 1,
                'price_per_day' => 200000, 'days' => 2, 'subtotal' => 360000, 'allocated_price' => 180000,
                'start_date' => '2030-07-01', 'end_date' => '2030-07-02', 'duration_discount_percent' => 0,
            ]);
            $order->items()->create([
                'product_id' => $chair->id, 'combo_id' => $combo->id, 'combo_group_uuid' => $uuid, 'quantity' => 2,
                'price_per_day' => 50000, 'days' => 2, 'subtotal' => 140000, 'allocated_price' => 70000,
                'start_date' => '2030-07-01', 'end_date' => '2030-07-02', 'duration_discount_percent' => 0,
            ]);
        }
        // Chỉ 1 bộ đã đủ total 500k; 2 bộ ⇒ total thật 1.000.000.
        $order->update(['total_price' => 1000000]);

        $c = app(RentalContractService::class)->build($order->fresh());

        $this->assertCount(1, $c['rows'], '2 bộ cùng combo gộp 1 dòng');
        $this->assertSame('Combo cặp đôi', $c['rows'][0]['name']);
        $this->assertSame(2, $c['rows'][0]['quantity']);
        $this->assertSame(250000, $c['rows'][0]['unit_price'], 'giá 1 bộ/ngày = giá combo');
        $this->assertSame(1000000, $c['money']['gross']);
        $this->assertSame(0, $c['money']['discount']);

        // Phụ lục: tách món, cộng dồn qua các bộ.
        $this->assertSame([
            ['name' => 'Lều 4 người', 'quantity' => 2, 'parts' => ['1 túi lều', '8 cọc']],
            ['name' => 'Ghế gấp', 'quantity' => 4, 'parts' => []],
        ], $c['handover']);

        // Ghế chưa khai thành phần bàn giao → trang in nhắc admin bổ sung (không in ra giấy).
        $this->assertSame([['id' => $chair->id, 'name' => 'Ghế gấp']], $c['missing']['products']);

        $this->actingAs($this->admin())->get(route('admin.orders.contract', $order))
            ->assertOk()
            ->assertSee('Combo cặp đôi')
            ->assertSee('Hợp đồng còn thiếu thông tin')
            ->assertSee(route('admin.products.edit', $chair->id), false);
    }

    /** @test */
    public function half_day_order_prints_price_per_session(): void
    {
        $stove = $this->product('Bếp gas mini', 100000);
        $order = $this->order([
            'start_date' => '2030-07-01', 'end_date' => '2030-07-01', 'is_half_day' => true, 'session' => 'morning',
            'total_price' => 140000,
        ]);
        // 2 bếp × 100k, ưu đãi trả sớm 30% → 140k.
        $order->items()->create([
            'product_id' => $stove->id, 'quantity' => 2, 'price_per_day' => 100000, 'days' => 1, 'subtotal' => 140000,
            'start_date' => '2030-07-01', 'end_date' => '2030-07-01', 'duration_discount_percent' => 30,
        ]);

        $c = app(RentalContractService::class)->build($order->fresh());

        $this->assertSame('buổi', $c['unit_label']);
        $this->assertSame(70000, $c['rows'][0]['unit_price'], 'giá thật 1 buổi, đã áp ưu đãi');
        $this->assertSame(140000, $c['money']['gross']);
        $this->assertSame(0, $c['money']['discount']);

        $this->actingAs($this->admin())->get(route('admin.orders.contract', $order))
            ->assertOk()
            ->assertSee('Đơn giá thuê/buổi')
            ->assertSee('01 buổi (buổi sáng)');
    }

    /** @test */
    public function ship_order_uses_customer_address_as_handover_place(): void
    {
        $order = $this->order(['delivery_method' => 'ship', 'customer_address' => 'Bãi cắm trại Hồ Xá']);

        $this->assertSame('Bãi cắm trại Hồ Xá', app(RentalContractService::class)->build($order)['place']);
    }

    /** @test */
    public function missing_lessor_info_prints_blank_lines_and_warns(): void
    {
        $order = $this->order();

        $c = app(RentalContractService::class)->build($order);
        $this->assertContains('mã số hộ kinh doanh', $c['missing']['lessor']);

        $this->actingAs($this->admin())->get(route('admin.orders.contract', $order))
            ->assertOk()
            ->assertSee('Mã số hộ kinh doanh: ..............................')
            ->assertSee(route('admin.settings'), false);
    }

    /** @test */
    public function customer_input_is_escaped(): void
    {
        $order = $this->order(['customer_address' => '<script>alert(1)</script>']);

        $this->actingAs($this->admin())->get(route('admin.orders.contract', $order))
            ->assertOk()
            ->assertDontSee('<script>alert(1)</script>', false)
            ->assertSee('&lt;script&gt;alert(1)&lt;/script&gt;', false);
    }

    /** @test */
    public function parent_order_has_no_contract_each_child_does(): void
    {
        $parent = $this->order(['is_parent' => true]);
        $child = $this->order(['parent_id' => $parent->id]);

        $admin = $this->admin();
        $this->actingAs($admin)->get(route('admin.orders.contract', $parent))->assertNotFound();
        $this->actingAs($admin)->get(route('admin.orders.contract', $child))->assertOk();
    }

    /** @test */
    public function only_admin_can_open_contract(): void
    {
        $order = $this->order();

        $this->get(route('admin.orders.contract', $order))->assertRedirect(route('admin.login'));
        $this->actingAs(User::factory()->create(['is_admin' => false]))
            ->get(route('admin.orders.contract', $order))
            ->assertRedirect(route('admin.login'));
    }

    /** @test */
    public function admin_saves_handover_parts_on_product_and_quick_edit_keeps_them(): void
    {
        $product = $this->product('Tăng bạt lớn', 245000);
        $admin = $this->admin();
        $base = [
            '_method' => 'put', 'name' => $product->name, 'category_id' => $product->category_id,
            'price_per_day' => 245000, 'service_location_ids' => [$this->store->id],
        ];

        $this->actingAs($admin)->post(route('admin.products.update', $product), $base + [
            'handover_parts' => "1 túi\n10 đinh ghim",
        ])->assertSessionHasNoErrors();
        $this->assertSame(['1 túi', '10 đinh ghim'], $product->fresh()->handoverPartLines());

        // Form không gửi khoá này (sửa nhanh) → giữ nguyên, không xoá trắng.
        $this->actingAs($admin)->post(route('admin.products.update', $product), $base)->assertSessionHasNoErrors();
        $this->assertSame(['1 túi', '10 đinh ghim'], $product->fresh()->handoverPartLines());

        // Gửi rỗng (FormData '' → null) = admin chủ động xoá.
        $this->actingAs($admin)->post(route('admin.products.update', $product), $base + ['handover_parts' => ''])
            ->assertSessionHasNoErrors();
        $this->assertNull($product->fresh()->handover_parts);
    }

    /** @test */
    public function handover_parts_has_a_length_limit(): void
    {
        $product = $this->product('Tăng bạt lớn', 245000);

        $this->actingAs($this->admin())->post(route('admin.products.update', $product), [
            '_method' => 'put', 'name' => $product->name, 'category_id' => $product->category_id,
            'price_per_day' => 245000, 'service_location_ids' => [$this->store->id],
            'handover_parts' => str_repeat('a', 2001),
        ])->assertSessionHasErrors('handover_parts');
    }

    /** @test */
    public function admin_saves_lessor_info_in_site_settings_and_it_is_not_shared_publicly(): void
    {
        $this->actingAs($this->admin())->put(route('admin.settings.update'), [
            'contract_business_name' => 'BỐP CAMPING', 'contract_business_code' => '0400000000',
        ])->assertSessionHasNoErrors();

        $this->assertSame('0400000000', SiteSetting::current()->contract_business_code);

        // Prop 'site' dùng chung cho trang khách KHÔNG mang thông tin hợp đồng.
        $this->assertArrayNotHasKey('contract_business_code', app(HandleInertiaRequests::class)
            ->share(request())['site']());
    }

    /** @test */
    public function lessor_migration_fills_only_blank_fields(): void
    {
        // Admin đã tự nhập tên hộ KD → migration không được ghi đè; ô trống thì điền.
        SiteSetting::current()->update(['contract_business_name' => 'Tên admin tự nhập']);

        $migration = require database_path('migrations/2026_12_02_000004_fill_contract_lessor_in_site_settings.php');
        $migration->fillLessor();

        $s = SiteSetting::current()->fresh();
        $this->assertSame('Tên admin tự nhập', $s->contract_business_name);
        $this->assertSame('Ông', $s->contract_representative_title);
        $this->assertSame('Phạm Văn Khánh', $s->contract_representative);
        $this->assertSame('040202015437', $s->contract_business_code);
    }

    /** @test */
    public function representative_title_only_accepts_ong_or_ba(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)->put(route('admin.settings.update'), ['contract_representative_title' => 'Bà'])
            ->assertSessionHasNoErrors();
        $this->assertSame('Bà', SiteSetting::current()->fresh()->contract_representative_title);

        $this->actingAs($admin)->put(route('admin.settings.update'), ['contract_representative_title' => '<b>x</b>'])
            ->assertSessionHasErrors('contract_representative_title');
    }
}
