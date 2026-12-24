<?php

namespace Tests\Feature;

use App\Models\Banner;
use App\Services\SeasonThemeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * bopcamping-b4c3 — preload ảnh LCP trang chủ phải trỏ đúng ảnh slide đầu đang hiện.
 *
 * Trước đây href ghi cứng `beach-night-tent.webp` trong khi HeroSlideshow lại render
 * banner hero từ admin (seed là `.jpg`) → trình duyệt tải ảnh preload rồi bỏ đó, ảnh
 * LCP thật lại phải tải sau: hại LCP thay vì giúp.
 *
 * Slideshow chỉ có ở giao diện "Mặc định" (bopcamping-md6g). Trang chủ 4 mùa có một ảnh đầu
 * trang theo mùa (bopcamping-qmrr, docs/home-v2): preload đúng ảnh của mùa đang hiện, bản
 * điện thoại và bản lớn loại trừ nhau bằng `media`.
 */
class HeroPreloadTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        app(SeasonThemeService::class)->save(['mode' => 'fixed', 'fixed_theme' => 'default']);
    }

    /** @test */
    public function preload_points_at_first_active_hero_banner(): void
    {
        $first = Banner::query()->active()->placement('hero')->ordered()->first()
            ?? Banner::create(['placement' => 'hero', 'image' => '/images/album/bay-overview.jpg', 'is_active' => true]);

        $this->get('/')
            ->assertOk()
            ->assertSee('<link rel="preload" as="image" href="'.$first->imageUrl().'" fetchpriority="high">', false);
    }

    /** @test */
    public function preload_falls_back_to_default_slide_without_hero_banners(): void
    {
        Banner::query()->where('placement', 'hero')->delete();

        $this->get('/')
            ->assertSee('<link rel="preload" as="image" href="/images/album/beach-night-tent.webp" fetchpriority="high">', false);
    }

    /** @test */
    public function giao_dien_mua_chi_preload_anh_cua_mua_dang_hien(): void
    {
        foreach (SeasonThemeService::SEASONS as $season) {
            app(SeasonThemeService::class)->save(['mode' => 'fixed', 'fixed_theme' => $season]);

            $html = $this->get('/')->assertOk()->getContent();
            preg_match_all('#<link rel="preload" as="image"[^>]* href="([^"]+)" media="([^"]+)" fetchpriority="high">#', $html, $m);

            $this->assertSame(
                [
                    "/images/hero/$season-mobile.webp" => '(max-width: 639.98px)',
                    "/images/hero/$season.webp" => '(min-width: 640px)',
                ],
                array_combine($m[1], $m[2]),
                $season,
            );
            // Không còn thẻ preload ảnh nào khác (vd ảnh slideshow của giao diện Mặc định).
            $this->assertSame(2, substr_count($html, 'rel="preload" as="image"'), $season);
        }
    }

    /** @test */
    public function anh_dau_trang_cua_4_mua_dung_kich_thuoc_khai_trong_html(): void
    {
        foreach (SeasonThemeService::SEASONS as $season) {
            $this->assertSame([2172, 724], array_slice(getimagesize(public_path("images/hero/$season.webp")), 0, 2), $season);
            $this->assertSame([800, 724], array_slice(getimagesize(public_path("images/hero/$season-mobile.webp")), 0, 2), "$season-mobile");
        }
    }

    /**
     * Ảnh đầu trang phải về trước JS (docs/home-v2/README.md): header "Link" của Laravel làm gần
     * 20 file JS xếp hàng trước ảnh, trên 4G chậm ảnh hiện muộn hơn 2 giây.
     *
     * @test
     */
    public function trang_chu_4_mua_nhuong_bang_thong_cho_anh(): void
    {
        app(SeasonThemeService::class)->save(['mode' => 'fixed', 'fixed_theme' => 'winter']);

        $response = $this->get('/')->assertOk()->assertHeaderMissing('Link');
        $scripts = $this->scriptPreloads($response->getContent());

        $this->assertNotEmpty($scripts);
        foreach ($scripts as $tag) {
            $this->assertStringContainsString('fetchpriority="low"', $tag);
        }
    }

    /** @test */
    public function trang_khac_va_giao_dien_mac_dinh_van_nap_js_nhu_cu(): void
    {
        foreach (['/', '/thiet-bi'] as $url) {
            $response = $this->get($url)->assertOk()->assertHeader('Link');
            foreach ($this->scriptPreloads($response->getContent()) as $tag) {
                $this->assertStringNotContainsString('fetchpriority', $tag, $url);
            }
        }
    }

    /** @return list<string> các thẻ nạp trước file JS */
    private function scriptPreloads(string $html): array
    {
        preg_match_all('#<link rel="modulepreload"[^>]*>#', $html, $m);

        return $m[0];
    }

    /** @test */
    public function other_pages_do_not_preload_the_hero(): void
    {
        $this->get('/thiet-bi')->assertDontSee('rel="preload" as="image"', false);

        app(SeasonThemeService::class)->save(['mode' => 'fixed', 'fixed_theme' => 'winter']);
        $this->get('/thiet-bi')->assertDontSee('rel="preload" as="image"', false);
    }
}
