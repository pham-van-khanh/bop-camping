<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Post;
use App\Models\Product;
use App\Models\ServiceLocation;
use App\Services\SeoService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\AssertsSeoTitle;
use Tests\TestCase;

/**
 * bopcamping-kffr.1 — trang chủ nhắm từ khoá "thuê đồ cắm trại / thuê lều": title, description,
 * khối link danh mục (chỉ danh mục còn hàng) và 3 bài Cẩm nang mới nhất (chỉ bài đã đăng).
 * h1 nằm ở React nên khoá bằng Vitest (tests/js/HomeSeoKeywords.test.tsx).
 */
class SeoHomeKeywordsTest extends TestCase
{
    use AssertsSeoTitle;
    use RefreshDatabase;

    private function location(string $name, string $slug, ?string $area): void
    {
        ServiceLocation::create(['name' => $name, 'slug' => $slug, 'area' => $area, 'status' => 'open', 'sort_order' => ServiceLocation::count() + 1]);
    }

    /** @test */
    public function home_title_has_keywords_fits_serp_and_brand_once(): void
    {
        $title = $this->assertSeoTitleSingleSource($this->get('/'));

        $this->assertSame('Thuê đồ cắm trại, thuê lều camping theo ngày | BỐP CAMPING', $title);
        $this->assertLessThanOrEqual(60, mb_strlen($title));
    }

    /** @test */
    public function home_description_mentions_keywords_areas_and_stays_in_range(): void
    {
        $this->location('Vinh', 'vinh', 'Nghệ An');
        $this->location('Hà Nội', 'ha-noi', 'Nội thành');
        foreach (['Lều cắm trại', 'Tăng bạt', 'Bàn ghế'] as $name) {
            Category::create(['name' => $name, 'slug' => str($name)->slug()]);
        }

        $this->get('/')->assertInertia(function (Assert $p) {
            $p->has('seo.description')->etc();
            $d = $p->toArray()['props']['seo']['description'];

            $this->assertGreaterThanOrEqual(120, mb_strlen($d), $d);
            $this->assertLessThanOrEqual(160, mb_strlen($d), $d);
            foreach (['Thuê lều', 'đồ cắm trại', 'Hà Nội', 'Vinh và Hà Nội', 'Giao tận nơi', 'COD'] as $needle) {
                $this->assertStringContainsString($needle, $d);
            }
            $this->assertStringNotContainsString('túi ngủ', mb_strtolower($d));
            // area là chữ tự do của admin, không được lọt vào meta.
            $this->assertStringNotContainsString('Nội thành', $d);
        });
    }

    /** @test */
    public function home_description_drops_categories_before_cutting_the_cod_tail(): void
    {
        $this->location('Vinh', 'vinh', 'Nghệ An');
        $this->location('Hà Nội', 'ha-noi', 'Nội thành');
        foreach (['Lều cắm trại gia đình lớn', 'Dụng cụ nấu ăn ngoài trời', 'Bàn ghế dã ngoại gấp gọn'] as $name) {
            Category::create(['name' => $name, 'slug' => str($name)->slug()]);
        }

        $d = app(SeoService::class)->homeDescription();

        $this->assertLessThanOrEqual(160, mb_strlen($d), $d);
        $this->assertStringEndsWith('(COD).', $d);
    }

    /**
     * Danh mục bị cắt bớt thì cụm danh mục kết thúc bằng "..." — không được nối thêm dấu
     * chấm thành "...." (bopcamping-kffr.13). Đã lên production 11/12/2026:
     * "…lều cắm trại, tăng bạt.... Giao tận nơi…" — hiện thẳng trên kết quả Google.
     *
     * @test
     */
    public function home_description_never_has_four_dots_when_categories_are_truncated(): void
    {
        $this->location('Vinh', 'vinh', 'Nghệ An');
        foreach (['Lều', 'Ghế', 'Bàn', 'Bếp', 'Tăng'] as $name) {
            Category::create(['name' => $name, 'slug' => str($name)->slug()]);
        }

        $d = app(SeoService::class)->homeDescription();

        $this->assertStringContainsString('...', $d, 'Có 5 danh mục, chỉ nêu 3 → phải có dấu "..."');
        $this->assertStringNotContainsString('....', $d, $d);
        $this->assertStringEndsWith('(COD).', $d);
    }

    /** @test */
    public function category_links_only_for_categories_with_active_products(): void
    {
        $withStock = Category::create(['name' => 'Lều cắm trại', 'slug' => 'leu-cam-trai']);
        $inactiveOnly = Category::create(['name' => 'Đồ cũ ngưng bán', 'slug' => 'do-cu']);
        Category::create(['name' => 'Danh mục rỗng', 'slug' => 'rong']);
        Product::factory()->create(['category_id' => $withStock->id, 'status' => 'active']);
        Product::factory()->create(['category_id' => $inactiveOnly->id, 'status' => 'hidden']);

        $this->get('/')->assertInertia(fn (Assert $p) => $p
            ->has('rental_categories', 1)
            ->where('rental_categories.0.name', 'Lều cắm trại')
            ->where('rental_categories.0.url', $withStock->publicUrl())
            ->where('rental_categories.0.url', url('/thiet-bi').'?cat=leu-cam-trai')
            ->etc());
    }

    /** @test */
    public function latest_posts_are_the_three_newest_published_only(): void
    {
        Post::factory()->create(['title' => 'Bài cũ nhất', 'slug' => 'cu-nhat', 'published_at' => now()->subDays(10)]);
        Post::factory()->create(['title' => 'Bài B', 'slug' => 'bai-b', 'published_at' => now()->subDays(3)]);
        Post::factory()->create(['title' => 'Bài C', 'slug' => 'bai-c', 'published_at' => now()->subDays(2)]);
        Post::factory()->create(['title' => 'Bài D', 'slug' => 'bai-d', 'published_at' => now()->subDay()]);
        Post::factory()->draft()->create(['title' => 'Bản nháp', 'slug' => 'ban-nhap']);
        Post::factory()->scheduled()->create(['title' => 'Bài hẹn giờ', 'slug' => 'hen-gio']);

        $this->get('/')->assertInertia(fn (Assert $p) => $p
            ->has('latest_posts', 3)
            ->where('latest_posts.0.slug', 'bai-d')
            ->where('latest_posts.1.slug', 'bai-c')
            ->where('latest_posts.2.slug', 'bai-b')
            ->etc());
    }

    /** @test */
    public function home_without_categories_or_posts_has_empty_blocks(): void
    {
        $this->get('/')->assertInertia(fn (Assert $p) => $p
            ->has('rental_categories', 0)
            ->has('latest_posts', 0)
            ->etc());
    }
}
