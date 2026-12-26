<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\Review;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Tên người đánh giá hiện công khai: chỉ là tên, không bao giờ là thông tin liên hệ. */
class ReviewerPublicNameTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{0: string|null, 1: string}> */
    public static function names(): array
    {
        return [
            'tên thường' => ['Minh Anh', 'Minh Anh'],
            'tên có số ngắn' => ['Tuấn 95', 'Tuấn 95'],
            'số liền' => ['0900000001', 'Khách thuê'],
            'số có dấu cách' => ['0900 000 001', 'Khách thuê'],
            'số có dấu chấm và mã nước' => ['+84 900.000.001', 'Khách thuê'],
            'tên kèm số' => ['Lan 0900000001', 'Khách thuê'],
            'email' => ['khach@example.test', 'Khách thuê'],
            'trống' => ['  ', 'Khách thuê'],
        ];
    }

    #[DataProvider('names')]
    public function test_ten_cong_khai(?string $stored, string $expected): void
    {
        $this->assertSame($expected, (new Review(['reviewer_name' => $stored]))->publicName());
    }

    public function test_trang_san_pham_va_trang_chu_khong_in_so_dien_thoai(): void
    {
        $cat = Category::create(['name' => 'Lều cắm trại', 'slug' => 'leu-cam-trai']);
        $p = Product::create([
            'category_id' => $cat->id, 'name' => 'Lều A', 'slug' => 'leu-a',
            'price_per_day' => 100000, 'quantity' => 1, 'status' => 'active',
        ]);
        $base = ['reviewer_name' => '0900000001', 'rating' => 5, 'content' => 'Tốt', 'status' => 'approved'];
        Review::create($base + ['category' => 'product', 'product_id' => $p->id]);
        Review::create($base + ['category' => 'system']);

        foreach (['/thiet-bi/leu-a', '/'] as $url) {
            $page = $this->get($url)->assertOk()->assertDontSee('0900000001', false);

            // Props in dạng \\uXXXX trong HTML nên so trên dữ liệu đã giải mã.
            $this->assertStringContainsString('Khách thuê', json_encode($page->inertiaProps(), JSON_UNESCAPED_UNICODE));
        }
    }
}
