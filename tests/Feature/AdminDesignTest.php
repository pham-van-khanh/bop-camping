<?php

namespace Tests\Feature;

use App\Models\SiteSetting;
use App\Models\User;
use App\Services\SeasonThemeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Admin "Thiết kế" (bopcamping-md6g, docs/seasonal-theme/SPEC.md §5) — form cấu hình giao
 * diện theo mùa: chỉ admin vào được, validate phía server với câu báo lỗi tiếng Việt, lưu
 * xong xoá cache để trang khách đổi ngay.
 */
class AdminDesignTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['is_admin' => true]);
    }

    /** Payload đầy đủ hợp lệ (đúng hình dạng form gửi lên). */
    private function payload(array $override = []): array
    {
        return array_replace_recursive([
            'enabled' => true,
            'enabled_themes' => ['default', 'spring', 'summer', 'autumn', 'winter'],
            'mode' => 'fixed',
            'fixed_theme' => 'autumn',
            'allow_guest_switch' => true,
            'show_floating_switcher' => true,
            'banner_text' => 'season',
            'banner_accent_text' => 'lên núi thôi.',
            'font_mode' => 'season',
            'fonts' => ['spring' => 'base', 'summer' => 'baloo', 'autumn' => 'rslab', 'winter' => 'playfair'],
            'motion' => ['enabled' => true, 'mobile' => false],
            'show_picks' => false,
        ], $override);
    }

    /** @test */
    public function khach_va_khach_thuong_khong_vao_duoc(): void
    {
        $this->get(route('admin.design'))->assertRedirect(route('admin.login'));
        $this->put(route('admin.design.update'), $this->payload())->assertRedirect(route('admin.login'));

        $customer = User::factory()->create(['is_admin' => false]);
        $this->actingAs($customer)->put(route('admin.design.update'), $this->payload())
            ->assertRedirect(route('admin.login'));

        $this->assertNull(SiteSetting::current()->theme, 'không được lưu gì');
    }

    /** @test */
    public function admin_mo_trang_thay_cau_hinh_va_danh_sach_font_theo_mua(): void
    {
        $this->actingAs($this->admin())->get(route('admin.design'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Design')
                ->where('settings.mode', 'auto')
                ->where('settings.enabled_themes', SeasonThemeService::THEMES)
                ->where('settings.fonts.autumn', 'bitter')
                ->has('fontOptions.autumn', 4)
                ->where('fontOptions.autumn.0.key', 'bitter')
                ->where('fontOptions.autumn.0.label', 'Bitter')
                ->has('fontOptions.winter', 4)
                ->where('previewFontHref', fn (string $href) => str_contains($href, 'lora:700,700i')
                    && str_contains($href, 'nunito:800')
                    && ! str_contains($href, 'be-vietnam-pro'))
                // Trang admin không mang theme mùa.
                ->where('theme', null)
            );
    }

    /** @test */
    public function luu_thanh_cong_va_trang_khach_doi_ngay(): void
    {
        $service = app(SeasonThemeService::class);
        $this->assertSame('auto', $service->settings()['mode']); // làm nóng cache

        $this->actingAs($this->admin())
            ->from(route('admin.design'))
            ->put(route('admin.design.update'), $this->payload())
            ->assertRedirect(route('admin.design'))
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Đã lưu giao diện.');

        $s = $service->settings();
        $this->assertSame('fixed', $s['mode']);
        $this->assertSame('autumn', $s['fixed_theme']);
        $this->assertSame('rslab', $s['fonts']['autumn']);
        $this->assertSame(['enabled' => true, 'mobile' => false], $s['motion']);
        $this->assertFalse($s['show_picks']);
        $this->assertSame('lên núi thôi.', SiteSetting::current()->theme['banner_accent_text']);

        // Cache đã xoá → trang khách đổi ngay sang giao diện vừa lưu (admin xem trang khách
        // cũng là một request khách bình thường).
        auth()->logout();
        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('theme.active', 'autumn')
            ->where('theme.fonts.autumn.key', 'rslab')
            ->where('theme.show_floating_switcher', true)
        );
    }

    /** @test */
    public function co_dinh_mac_dinh_va_chi_bat_mac_dinh_hop_le(): void
    {
        $data = $this->payload();
        $data['enabled_themes'] = ['default'];
        $data['fixed_theme'] = 'default';

        $this->actingAs($this->admin())
            ->put(route('admin.design.update'), $data)
            ->assertSessionHasNoErrors();

        $s = app(SeasonThemeService::class)->settings();
        $this->assertSame(['default'], $s['enabled_themes']);
        $this->assertSame('default', $s['fixed_theme']);
    }

    /**
     * @test
     *
     * @dataProvider duLieuSai
     */
    public function tu_choi_du_lieu_sai_bang_tieng_viet(array $override, string $field, string $message): void
    {
        $data = $this->payload();
        foreach ($override as $key => $value) {
            data_set($data, $key, $value);
        }

        $this->actingAs($this->admin())
            ->from(route('admin.design'))
            ->put(route('admin.design.update'), $data)
            ->assertRedirect(route('admin.design'))
            ->assertSessionHasErrors([$field => $message]);

        $this->assertNull(SiteSetting::current()->theme, 'dữ liệu sai thì không lưu gì');
    }

    public static function duLieuSai(): array
    {
        return [
            'font ngoài danh sách' => [['fonts.autumn' => 'comic-sans'], 'fonts.autumn', 'Font này không có trong danh sách cho mùa Thu.'],
            'font của mùa khác' => [['fonts.winter' => 'nunito'], 'fonts.winter', 'Font này không có trong danh sách cho mùa Đông.'],
            'thiếu font một mùa' => [['fonts.spring' => null], 'fonts.spring', 'Chọn font cho mùa Xuân.'],
            'không bật giao diện nào' => [['enabled_themes' => []], 'enabled_themes', 'Phải bật ít nhất một giao diện.'],
            'giao diện lạ' => [['enabled_themes' => ['default', 'monsoon']], 'enabled_themes.1', 'Giao diện không hợp lệ.'],
            'cố định vào giao diện đang tắt' => [
                ['enabled_themes' => ['spring', 'winter'], 'fixed_theme' => 'autumn'],
                'fixed_theme', 'Giao diện cố định phải là một giao diện đang bật.',
            ],
            'cố định Mặc định khi Mặc định đang tắt' => [
                ['enabled_themes' => ['spring'], 'fixed_theme' => 'default'],
                'fixed_theme', 'Giao diện cố định phải là một giao diện đang bật.',
            ],
            'chữ nhấn quá dài' => [['banner_accent_text' => str_repeat('a', 61)], 'banner_accent_text', 'Phần chữ nhấn tối đa 60 ký tự.'],
            'chữ nhấn rỗng' => [['banner_accent_text' => ''], 'banner_accent_text', 'Nhập phần chữ nhấn của tiêu đề.'],
            'chế độ lạ' => [['mode' => 'random'], 'mode', 'Cách chọn giao diện không hợp lệ.'],
            'font_mode lạ' => [['font_mode' => 'comic'], 'font_mode', 'Lựa chọn font tiêu đề không hợp lệ.'],
            'bật/tắt không phải boolean' => [['motion.enabled' => 'có'], 'motion.enabled', 'Giá trị bật/tắt không hợp lệ.'],
        ];
    }
}
