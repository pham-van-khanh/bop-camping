<?php

namespace Tests\Feature;

use App\Models\SiteSetting;
use App\Models\User;
use App\Services\SeasonThemeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Giao diện theo mùa (bopcamping-md6g) — SeasonThemeService chọn 1 trong 5 giao diện
 * (Mặc định + 4 mùa) theo cấu hình admin "Thiết kế", và trang chủ server render sẵn
 * giao diện đó + đúng 1 thẻ font (docs/seasonal-theme/SPEC.md §3.5, §5.3).
 */
class SeasonThemeResolutionTest extends TestCase
{
    use RefreshDatabase;

    private function service(): SeasonThemeService
    {
        return app(SeasonThemeService::class);
    }

    private function configure(array $theme): void
    {
        SiteSetting::current()->update(['theme' => $theme]);
        $this->service()->forget();
    }

    private function resolveAt(string $date, ?Request $request = null): string
    {
        return $this->service()->resolve($request ?? Request::create('/'), Carbon::parse($date, 'Asia/Ho_Chi_Minh'));
    }

    /**
     * Các thẻ <link> font MÙA trong HTML (bỏ qua font gốc be-vietnam-pro). Không đếm chuỗi
     * thô: JSON props trong data-page có chứa URL font của các mùa khác (để khách đổi mùa
     * không cần gọi server) nhưng không có thẻ nào tải chúng.
     *
     * @return list<string> phần family= của từng thẻ
     */
    private function seasonFontLinks(string $html): array
    {
        // Thẻ thật ngoài <noscript>: font gốc là <link href=...>, font mùa là
        // <link rel="preload" as="style" href=... onload=...> (tải không chặn vẽ).
        $html = preg_replace('#<noscript>.*?</noscript>#s', '', $html);
        preg_match_all('#<link (?:rel="preload" as="style" )?href="https://fonts\.bunny\.net/css\?family=([^"&]+)#', $html, $m);

        return array_values(array_filter($m[1], fn ($f) => ! str_starts_with($f, 'be-vietnam-pro')));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @test */
    public function chua_luu_cau_hinh_thi_dung_gia_tri_mac_dinh_cua_spec(): void
    {
        $s = $this->service()->settings();

        $this->assertTrue($s['enabled']);
        $this->assertSame(['default', 'spring', 'summer', 'autumn', 'winter'], $s['enabled_themes']);
        $this->assertSame('auto', $s['mode']);
        $this->assertSame('keep', $s['banner_text']);
        $this->assertSame('season', $s['font_mode']);
        $this->assertSame(
            ['spring' => 'nunito', 'summer' => 'baloo', 'autumn' => 'bitter', 'winter' => 'lora'],
            $s['fonts'],
        );
        $this->assertFalse($s['show_floating_switcher']);
    }

    /** @test */
    public function tu_dong_chon_mua_theo_thang_gio_viet_nam(): void
    {
        $expected = [
            1 => 'winter', 2 => 'spring', 3 => 'spring', 4 => 'spring', 5 => 'summer', 6 => 'summer',
            7 => 'summer', 8 => 'autumn', 9 => 'autumn', 10 => 'autumn', 11 => 'winter', 12 => 'winter',
        ];
        foreach ($expected as $month => $season) {
            $this->assertSame($season, $this->resolveAt(sprintf('2026-%02d-15 10:00', $month)), "tháng $month");
        }
    }

    /** @test */
    public function ranh_gioi_thang_tinh_theo_gio_viet_nam_khong_theo_utc(): void
    {
        // 31/01 23:30 UTC = 01/02 06:30 giờ VN → đã sang Xuân.
        $utc = Carbon::parse('2026-01-31 23:30', 'UTC');

        $this->assertSame('spring', $this->service()->resolve(Request::create('/'), $utc));
    }

    /** @test */
    public function tat_mua_dong_trong_thang_12_thi_dung_mua_duoc_bat_dau_tien(): void
    {
        $this->configure(['enabled_themes' => ['default', 'spring', 'summer', 'autumn']]);

        $this->assertSame('spring', $this->resolveAt('2026-12-07'));
    }

    /** @test */
    public function chi_bat_mac_dinh_thi_dung_mac_dinh(): void
    {
        $this->configure(['enabled_themes' => ['default']]);

        $this->assertSame('default', $this->resolveAt('2026-12-07'));
    }

    /** @test */
    public function tat_giao_dien_theo_mua_thi_luon_la_mac_dinh(): void
    {
        $this->configure(['enabled' => false, 'mode' => 'fixed', 'fixed_theme' => 'summer']);

        $this->assertSame('default', $this->resolveAt('2026-06-01'));
    }

    /** @test */
    public function co_dinh_mot_giao_dien_ke_ca_mac_dinh(): void
    {
        $this->configure(['mode' => 'fixed', 'fixed_theme' => 'autumn']);
        $this->assertSame('autumn', $this->resolveAt('2026-03-01'));

        $this->configure(['mode' => 'fixed', 'fixed_theme' => 'default']);
        $this->assertSame('default', $this->resolveAt('2026-03-01'));
    }

    /** @test */
    public function co_dinh_vao_giao_dien_dang_tat_thi_quay_ve_tu_dong(): void
    {
        $this->configure(['mode' => 'fixed', 'fixed_theme' => 'summer', 'enabled_themes' => ['spring', 'winter']]);

        $this->assertSame('winter', $this->resolveAt('2026-12-07'));
    }

    /** @test */
    public function preview_season_chi_co_tac_dung_voi_admin(): void
    {
        $guestRequest = Request::create('/', 'GET', ['preview_season' => 'summer']);
        $this->assertSame('winter', $this->resolveAt('2026-12-07', $guestRequest));

        $customer = User::factory()->create(['is_admin' => false]);
        $customerRequest = Request::create('/', 'GET', ['preview_season' => 'summer']);
        $customerRequest->setUserResolver(fn () => $customer);
        $this->assertSame('winter', $this->resolveAt('2026-12-07', $customerRequest));

        $admin = User::factory()->create(['is_admin' => true]);
        $adminRequest = Request::create('/', 'GET', ['preview_season' => 'summer']);
        $adminRequest->setUserResolver(fn () => $admin);
        $this->assertSame('summer', $this->resolveAt('2026-12-07', $adminRequest));

        // Xem trước được cả giao diện đang tắt (thử trước khi bật).
        $this->configure(['enabled' => false]);
        $this->assertSame('summer', $this->resolveAt('2026-12-07', $adminRequest));
    }

    /** @test */
    public function may_dev_xem_truoc_tung_mua_khong_can_dang_nhap(): void
    {
        $guestRequest = Request::create('/', 'GET', ['preview_season' => 'summer']);

        $this->app['env'] = 'local';
        $this->assertSame('summer', $this->resolveAt('2026-12-07', $guestRequest));

        // Staging/production: khách vẫn không tự đổi được bằng tham số này.
        foreach (['staging', 'production'] as $env) {
            $this->app['env'] = $env;
            $this->assertSame('winter', $this->resolveAt('2026-12-07', $guestRequest), $env);
        }
    }

    /** @test */
    public function du_lieu_hong_trong_db_khong_lam_vo_trang(): void
    {
        $this->configure([
            'enabled_themes' => ['bogus'],
            'mode' => 'sometimes',
            'fixed_theme' => 'monsoon',
            'fonts' => ['autumn' => 'comic-sans', 'winter' => 'nunito'],
            'banner_accent_text' => str_repeat('x', 500),
            'motion' => 'yes',
        ]);
        $s = $this->service()->settings();

        $this->assertSame(SeasonThemeService::THEMES, $s['enabled_themes']);
        $this->assertSame('auto', $s['mode']);
        $this->assertSame('winter', $s['fixed_theme']);
        $this->assertSame('bitter', $s['fonts']['autumn']);
        $this->assertSame('lora', $s['fonts']['winter'], 'nunito không thuộc danh sách của Đông');
        $this->assertSame(SeasonThemeService::BANNER_ACCENT_MAX, mb_strlen($s['banner_accent_text']));
        $this->assertSame(['enabled' => true, 'mobile' => true], $s['motion']);
    }

    /** @test */
    public function cau_hinh_duoc_cache_va_luu_thi_xoa_cache(): void
    {
        $this->assertSame('auto', $this->service()->settings()['mode']);

        // Sửa thẳng DB (không qua service) → vẫn đọc bản cache.
        SiteSetting::current()->update(['theme' => ['mode' => 'fixed']]);
        $this->assertSame('auto', $this->service()->settings()['mode']);

        $this->service()->save(['mode' => 'fixed', 'fixed_theme' => 'spring']);
        $this->assertSame('fixed', $this->service()->settings()['mode']);
    }

    /** @test */
    public function moi_font_trong_config_deu_hop_le(): void
    {
        $fonts = config('theme_fonts.fonts');
        foreach (config('theme_fonts.seasons') as $season => $cfg) {
            $this->assertContains($cfg['default'], $cfg['options'], $season);
            $this->assertContains('base', $cfg['options'], "$season phải cho chọn font gốc");
            foreach ($cfg['options'] as $key) {
                $this->assertArrayHasKey($key, $fonts, "$season → $key");
            }
        }
        foreach ($fonts as $key => $font) {
            $this->assertSame($key === 'base', $font['bunny'] === null, $key);
        }
    }

    /** @test */
    public function trang_khach_in_san_mua_va_dung_mot_the_font(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-09-10 09:00', 'Asia/Ho_Chi_Minh'));
        $this->configure(['fonts' => ['autumn' => 'alegreya']]);

        $html = $this->get('/thiet-bi')->assertOk()->getContent();

        $this->assertStringContainsString('data-season="autumn"', $html);
        $this->assertSame(['alegreya:800,700i'], $this->seasonFontLinks($html));
        // Không chặn vẽ trang (FCP mobile): preload → stylesheet khi tải xong, có <noscript>.
        $this->assertStringContainsString('<link rel="preload" as="style" href="https://fonts.bunny.net/css?family=alegreya', $html);
        $this->assertMatchesRegularExpression('#<noscript><link rel="stylesheet" href="https://fonts\.bunny\.net/css\?family=alegreya#', $html);
        $this->assertStringContainsString('--font-display:&quot;Alegreya&quot;', $html);
    }

    /**
     * Trang chủ 4 mùa = Home V2 (docs/home-v2): bảng màu data-look="outdoor" + font Lora cho
     * mọi mùa, không theo font admin chọn. Các trang khác và giao diện "Mặc định" không dính.
     *
     * @test
     */
    public function trang_chu_4_mua_dung_bang_mau_va_font_cua_home_v2(): void
    {
        foreach (SeasonThemeService::SEASONS as $season) {
            $this->configure(['mode' => 'fixed', 'fixed_theme' => $season, 'fonts' => ['autumn' => 'alegreya']]);

            $home = $this->get('/')->assertOk()->getContent();
            $this->assertMatchesRegularExpression('#<html[^>]* data-season="'.$season.'"[^>]* data-look="outdoor"#', $home);
            $this->assertSame(['lora:700,400i'], $this->seasonFontLinks($home), $season);
            $this->assertStringContainsString('--font-display:&quot;Lora&quot;', $home);

            $this->assertStringNotContainsString('data-look=', $this->get('/thiet-bi')->getContent());
        }

        $this->configure(['mode' => 'fixed', 'fixed_theme' => 'default']);
        $this->assertStringNotContainsString('data-look=', $this->get('/')->getContent());
    }

    /** @test */
    public function font_giu_nguyen_hoac_giao_dien_mac_dinh_thi_khong_tai_font_mua_nao(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-09-10 09:00', 'Asia/Ho_Chi_Minh'));

        $this->configure(['font_mode' => 'keep']);
        $html = $this->get('/thiet-bi')->getContent();
        $this->assertStringContainsString('data-season="autumn"', $html);
        $this->assertSame([], $this->seasonFontLinks($html));

        $this->configure(['mode' => 'fixed', 'fixed_theme' => 'default']);
        foreach (['/', '/thiet-bi'] as $url) {
            $html = $this->get($url)->getContent();
            $this->assertStringNotContainsString('data-season=', $html);
            $this->assertSame([], $this->seasonFontLinks($html), $url);
        }
    }

    /** @test */
    public function prop_theme_chi_gui_cac_giao_dien_dang_bat(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 09:00', 'Asia/Ho_Chi_Minh'));
        $this->configure(['enabled_themes' => ['default', 'spring', 'autumn'], 'show_floating_switcher' => true]);

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('theme.active', 'spring')
            ->where('theme.enabled_themes', ['default', 'spring', 'autumn'])
            ->where('theme.allow_guest_switch', true)
            ->where('theme.show_floating_switcher', true)
            ->where('theme.preview', false)
            ->has('theme.fonts', 2)
            ->where('theme.fonts.autumn.key', 'bitter')
            ->where('theme.home_font.key', 'lora-home')
        );

        // Không mùa nào hiện được → không gửi font nào.
        $this->configure(['enabled_themes' => ['default']]);
        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->has('theme.fonts', 0)
            ->where('theme.home_font', null)
        );
    }

    /** @test */
    public function khong_cho_khach_doi_thi_an_ca_dai_chon_va_nut_noi(): void
    {
        $this->configure(['allow_guest_switch' => false, 'show_floating_switcher' => true]);

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('theme.allow_guest_switch', false)
            ->where('theme.show_floating_switcher', false)
        );
    }

    /** @test */
    public function trang_admin_khong_gan_mua(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-09-10 09:00', 'Asia/Ho_Chi_Minh'));
        $admin = User::factory()->create(['is_admin' => true]);

        $html = $this->actingAs($admin)->get(route('admin.settings'))->assertOk()->getContent();

        $this->assertStringNotContainsString('data-season=', $html);
        $this->assertSame([], $this->seasonFontLinks($html));
    }
}
