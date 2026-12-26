<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\ServiceLocation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * SEO audit 26/12/2026 (M31) — khi khách CHƯA chọn ngày, thẻ sản phẩm hiện
 * products.quantity, tức TỔNG các kho. Một đơn chỉ lấy đồ từ MỘT kho, nên trang Nghệ An
 * ghi "Còn 5 bộ" trong khi kho Nghệ An chỉ có 2, và "Còn 1 bộ" cho món kho đó không có.
 *
 * Cùng quy tắc với lúc đã chọn ngày (ListingBestLocationTest): trang biết kho nào thì hiện
 * số của kho đó; chưa biết thì hiện kho nhiều nhất, kèm tên khi các kho lệch nhau.
 */
class CardStockPerStoreTest extends TestCase
{
    use RefreshDatabase;

    private ServiceLocation $nghean;

    private ServiceLocation $hanoi;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();

        $this->nghean = ServiceLocation::create(['name' => 'Nghệ An', 'slug' => 'nghe-an', 'status' => 'open', 'sort_order' => 1]);
        $this->hanoi = ServiceLocation::create(['name' => 'Hà Nội', 'slug' => 'ha-noi', 'status' => 'open', 'sort_order' => 2]);
        $this->category = Category::create(['name' => 'Lều cắm trại', 'slug' => 'leu-cam-trai']);
    }

    /** @param  array<int, int>  $stocks  [location_id => quantity] */
    private function product(string $slug, array $stocks, ?int $total = null): Product
    {
        $p = Product::create([
            'category_id' => $this->category->id,
            'name' => $slug,
            'slug' => $slug,
            'price_per_day' => 100000,
            'quantity' => $total ?? array_sum($stocks),
            'status' => 'active',
        ]);
        foreach ($stocks as $id => $qty) {
            $p->serviceLocations()->attach($id, ['quantity' => $qty, 'buffer_days' => 0]);
        }

        return $p;
    }

    /** @return array{0: int, 1: string|null} */
    private function stock(string $url, string $prop, string $slug): array
    {
        $card = collect($this->get($url)->assertOk()->inertiaProps()[$prop])->firstWhere('slug', $slug);

        return [$card['quantity'], $card['quantity_at']];
    }

    public function test_trang_khu_vuc_hien_ton_cua_dung_kho_do(): void
    {
        $this->product('leu', [$this->nghean->id => 2, $this->hanoi->id => 3]);
        $this->product('dem-doi', [$this->nghean->id => 0, $this->hanoi->id => 1]);

        $this->assertSame([2, null], $this->stock('/thue-do-cam-trai/nghe-an', 'products', 'leu'));
        $this->assertSame([2, null], $this->stock('/thue-do-cam-trai/nghe-an', 'tents', 'leu'));
        $this->assertSame([0, null], $this->stock('/thue-do-cam-trai/nghe-an', 'products', 'dem-doi'));
        $this->assertSame([3, null], $this->stock('/thue-do-cam-trai/ha-noi', 'products', 'leu'));
    }

    public function test_trang_chu_va_danh_sach_hien_kho_nhieu_nhat_kem_ten(): void
    {
        $this->product('leu', [$this->nghean->id => 2, $this->hanoi->id => 3]);

        $this->assertSame([3, 'Hà Nội'], $this->stock('/', 'featured', 'leu'));
        $this->assertSame([3, 'Hà Nội'], $this->stock('/thiet-bi?cat=leu-cam-trai', 'products', 'leu'));
    }

    public function test_danh_sach_loc_theo_co_so_hien_ton_co_so_do(): void
    {
        $this->product('leu', [$this->nghean->id => 2, $this->hanoi->id => 3]);

        $this->assertSame([2, null], $this->stock('/thiet-bi?vi-tri=nghe-an', 'products', 'leu'));
    }

    public function test_cac_kho_bang_nhau_thi_khong_kem_ten(): void
    {
        $this->product('leu', [$this->nghean->id => 2, $this->hanoi->id => 2]);

        $this->assertSame([2, null], $this->stock('/thiet-bi', 'products', 'leu'));
    }

    /** Món chỉ có ở một kho: badge cơ sở đã nói kho nào, không lặp lại. */
    public function test_mon_mot_kho_khong_kem_ten(): void
    {
        $this->product('leu', [$this->hanoi->id => 3]);

        $this->assertSame([3, null], $this->stock('/thiet-bi', 'products', 'leu'));
    }

    public function test_kho_chua_mo_khong_duoc_tinh(): void
    {
        $coming = ServiceLocation::create(['name' => 'Đà Nẵng', 'slug' => 'da-nang', 'status' => 'coming', 'sort_order' => 3]);
        $this->product('leu', [$this->hanoi->id => 1, $coming->id => 9]);

        $this->assertSame([1, null], $this->stock('/thiet-bi', 'products', 'leu'));
    }

    /** Dữ liệu cũ chưa gắn kho nào: giữ số chung, không biến thành hết hàng. */
    public function test_mon_chua_gan_kho_giu_so_chung(): void
    {
        $this->product('leu', [], 4);

        $this->assertSame([4, null], $this->stock('/thiet-bi', 'products', 'leu'));
    }

    public function test_khong_them_query_theo_so_san_pham(): void
    {
        $count = function (): int {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->get('/thiet-bi')->assertOk();

            return count(DB::getQueryLog());
        };
        $this->product('leu-0', [$this->nghean->id => 1, $this->hanoi->id => 2]);
        $count();
        $one = $count();
        foreach (range(1, 5) as $i) {
            $this->product("leu-{$i}", [$this->nghean->id => 1, $this->hanoi->id => 2]);
        }

        $this->assertSame($one, $count());
    }
}
