<?php

namespace Tests\Feature;

use App\Models\CampingSpot;
use App\Models\Category;
use App\Models\Post;
use App\Models\Product;
use App\Models\ServiceLocation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\Concerns\AssertsSeoTitle;
use Tests\TestCase;

/**
 * bopcamping-kffr.2 — trang khu vực Nghệ An phải nói "Vinh": địa danh SEO, slug phụ 301,
 * mục "Thuê lều tại …", FAQ riêng + FAQPage, bài Cẩm nang liên quan.
 */
class AreaLandingSeoTest extends TestCase
{
    use AssertsSeoTitle;
    use RefreshDatabase;

    private ServiceLocation $nghean;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->nghean = ServiceLocation::create([
            'name' => 'Nghệ An', 'slug' => 'nghe-an', 'area' => 'TP Vinh, Cửa Lò, Nghi Lộc',
            'seo_place' => 'Vinh, Nghệ An', 'status' => 'open', 'sort_order' => 1,
        ]);
    }

    private function tent(string $categorySlug = 'leu-cam-trai', ?array $locationIds = null, string $name = 'Lều 4 người'): Product
    {
        $cat = Category::firstOrCreate(['slug' => $categorySlug], ['name' => 'Lều cắm trại']);
        $p = Product::create([
            'category_id' => $cat->id, 'name' => $name, 'slug' => str($name)->slug()->value(),
            'price_per_day' => 90000, 'quantity' => 3, 'status' => 'active',
        ]);
        foreach ($locationIds ?? [$this->nghean->id] as $id) {
            $p->serviceLocations()->attach($id, ['quantity' => 3, 'buffer_days' => 0]);
        }

        return $p;
    }

    private function makePost(array $attrs = []): Post
    {
        static $n = 0;
        $n++;

        return Post::create(array_merge([
            'title' => 'Bài số '.$n, 'slug' => 'bai-so-'.$n, 'content' => '<p>Nội dung chung.</p>',
            'status' => 'published', 'published_at' => now()->subDay(),
        ], $attrs));
    }

    /** @return list<string|null> */
    private function jsonldTypes(string $html): array
    {
        preg_match_all('#application/ld\+json">(.*?)</script>#s', $html, $m);
        $types = [];
        foreach ($m[1] as $json) {
            $d = json_decode(html_entity_decode($json), true);
            foreach (array_is_list($d) ? $d : [$d] as $block) {
                $types[] = $block['@type'] ?? null;
            }
        }

        return $types;
    }

    /** @test */
    public function title_and_place_prop_include_the_main_city(): void
    {
        $r = $this->get('/thue-do-cam-trai/nghe-an');
        $title = $this->assertSeoTitleSingleSource($r);

        $this->assertStringContainsString('Vinh, Nghệ An', $title);
        $this->assertLessThanOrEqual(60, mb_strlen($title));
        $r->assertInertia(fn ($p) => $p->where('location.place', 'Vinh, Nghệ An'));
    }

    /** @test */
    public function without_seo_place_title_falls_back_to_name(): void
    {
        $this->nghean->update(['seo_place' => null]);

        $title = $this->assertSeoTitleSingleSource($this->get('/thue-do-cam-trai/nghe-an'));

        $this->assertStringContainsString('Thuê đồ cắm trại tại Nghệ An', $title);
        $this->assertStringNotContainsString('Vinh', $title);
    }

    /** @test */
    public function alias_slug_redirects_301_and_unknown_slug_is_404(): void
    {
        $this->get('/thue-do-cam-trai/vinh')->assertStatus(301)->assertRedirect(url('/thue-do-cam-trai/nghe-an'));
        $this->get('/thue-do-cam-trai/khong-co')->assertNotFound();

        // Route chỉ nhận GET/HEAD — không có redirect nào nuốt dữ liệu ghi.
        $this->post('/thue-do-cam-trai/vinh')->assertStatus(405);
    }

    /** @test */
    public function alias_ignores_coming_soon_locations_and_never_overrides_a_real_slug(): void
    {
        $this->nghean->update(['status' => 'coming']);
        $this->get('/thue-do-cam-trai/vinh')->assertNotFound();

        $this->nghean->update(['status' => 'open']);
        ServiceLocation::create(['name' => 'Vinh', 'slug' => 'vinh', 'status' => 'open']);
        $this->get('/thue-do-cam-trai/vinh')->assertOk();
    }

    /** @test */
    public function tent_section_shows_tents_at_this_location_with_category_link(): void
    {
        $this->tent();

        $this->get('/thue-do-cam-trai/nghe-an')->assertInertia(fn ($p) => $p
            ->has('tents', 1)
            ->where('tents.0.name', 'Lều 4 người')
            ->where('tent_category.url', url('/thiet-bi?cat=leu-cam-trai&vi-tri=nghe-an')));
    }

    /** @test */
    public function tent_section_includes_leu_prefixed_categories_and_excludes_other_stock(): void
    {
        $this->tent('leu-gia-dinh', null, 'Lều gia đình');
        $other = ServiceLocation::create(['name' => 'Hà Nội', 'status' => 'open']);
        $this->tent('leu-cam-trai', [$other->id], 'Lều ở Hà Nội');
        Product::create([
            'category_id' => Category::create(['name' => 'Bếp', 'slug' => 'bep'])->id, 'name' => 'Bếp nướng',
            'slug' => 'bep-nuong', 'price_per_day' => 1000, 'quantity' => 1, 'status' => 'active',
        ])->serviceLocations()->attach($this->nghean->id, ['quantity' => 1, 'buffer_days' => 0]);

        $this->get('/thue-do-cam-trai/nghe-an')->assertInertia(fn ($p) => $p
            ->has('tents', 1)->where('tents.0.name', 'Lều gia đình'));
    }

    /** @test */
    public function tent_section_is_empty_when_no_tents(): void
    {
        $this->get('/thue-do-cam-trai/nghe-an')->assertInertia(fn ($p) => $p
            ->has('tents', 0)->where('tent_category', null));
    }

    /** @test */
    public function spots_appear_automatically_once_a_spot_is_linked(): void
    {
        $this->get('/thue-do-cam-trai/nghe-an')->assertInertia(fn ($p) => $p->has('spots', 0));

        CampingSpot::create([
            'name' => 'Đồi chè', 'province' => 'Nghệ An', 'terrain_tag' => 'Đồi',
            'nearest_service_location_id' => $this->nghean->id,
        ]);

        $this->get('/thue-do-cam-trai/nghe-an')->assertInertia(fn ($p) => $p->has('spots', 1));
    }

    /** @test */
    public function faq_page_schema_matches_visible_faqs_and_is_absent_without_them(): void
    {
        $html = $this->get('/thue-do-cam-trai/nghe-an')->getContent();
        $this->assertNotContains('FAQPage', $this->jsonldTypes($html));

        $this->nghean->update(['faqs' => [['question' => 'Giao lều ở Vinh không?', 'answer' => 'Có, giao nội thành.']]]);

        $r = $this->get('/thue-do-cam-trai/nghe-an');
        $r->assertInertia(fn ($p) => $p->where('faqs.0.question', 'Giao lều ở Vinh không?'));
        $this->assertSame(1, count(array_keys($this->jsonldTypes($r->getContent()), 'FAQPage')), 'đúng một FAQPage');
        $r->assertSee('Giao lều ở Vinh không?', false);
    }

    /** @test */
    public function related_posts_prefer_mentions_of_the_place_and_only_published(): void
    {
        $vinh = $this->makePost(['title' => 'Điểm cắm trại gần Vinh', 'published_at' => now()->subDays(5)]);
        $draft = $this->makePost(['title' => 'Nháp về Vinh', 'status' => 'draft', 'published_at' => null]);
        $future = $this->makePost(['title' => 'Hẹn giờ về Vinh', 'published_at' => now()->addDay()]);
        $linked = $this->makePost(['content' => '<p>Xem <a href="/thue-do-cam-trai/nghe-an">thuê đồ</a></p>', 'published_at' => now()->subDays(6)]);
        $this->makePost(['title' => 'Bài mới không liên quan', 'published_at' => now()->subHour()]);

        $r = $this->get('/thue-do-cam-trai/nghe-an');

        $r->assertInertia(fn ($p) => $p->has('posts', 3)
            ->where('posts.0.id', $vinh->id)
            ->where('posts.1.id', $linked->id));
        $ids = collect($r->viewData('page')['props']['posts'])->pluck('id');
        $this->assertFalse($ids->contains($draft->id));
        $this->assertFalse($ids->contains($future->id));
    }

    /** @test */
    public function related_posts_fall_back_to_latest_and_are_empty_without_posts(): void
    {
        $this->get('/thue-do-cam-trai/nghe-an')->assertInertia(fn ($p) => $p->has('posts', 0));

        $this->makePost();
        $this->get('/thue-do-cam-trai/nghe-an')->assertInertia(fn ($p) => $p->has('posts', 1));
    }

    /* ---------------- Admin ---------------- */

    private function admin(): User
    {
        return User::firstOrCreate(
            ['phone' => '0976544370'],
            ['name' => 'Admin', 'email' => 'admin@bop.test', 'is_admin' => true],
        );
    }

    /** @test */
    public function admin_validates_and_persists_seo_place_and_faqs(): void
    {
        $admin = $this->admin();
        $url = route('admin.service-locations.update', $this->nghean);
        $base = ['name' => 'Nghệ An', 'status' => 'open'];

        $this->actingAs($admin)->put($url, $base + ['seo_place' => str_repeat('a', 101)])->assertSessionHasErrors('seo_place');
        $this->actingAs($admin)->put($url, $base + ['faqs' => [['question' => 'Hỏi?', 'answer' => '']]])->assertSessionHasErrors('faqs.0.answer');
        $this->actingAs($admin)->put($url, $base + ['faqs' => array_fill(0, 13, ['question' => 'q', 'answer' => 'a'])])->assertSessionHasErrors('faqs');

        $this->actingAs($admin)->put($url, $base + [
            'seo_place' => 'Vinh, Nghệ An',
            'faqs' => [['question' => ' Giao tận nơi? ', 'answer' => 'Có.']],
        ])->assertSessionHasNoErrors();
        $this->assertSame([['question' => 'Giao tận nơi?', 'answer' => 'Có.']], $this->nghean->fresh()->faqs);

        // Không gửi khoá faqs -> giữ nguyên; gửi rỗng -> xoá.
        $this->actingAs($admin)->put($url, $base)->assertSessionHasNoErrors();
        $this->assertCount(1, $this->nghean->fresh()->faqs);
        $this->actingAs($admin)->put($url, $base + ['faqs' => ''])->assertSessionHasNoErrors();
        $this->assertNull($this->nghean->fresh()->faqs);
    }

    /** @test */
    public function guest_cannot_update_service_location(): void
    {
        $this->put(route('admin.service-locations.update', $this->nghean), ['name' => 'x', 'status' => 'open'])
            ->assertRedirect(route('admin.login'));
    }
}
