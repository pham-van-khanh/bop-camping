<?php

namespace App\Services;

use App\Models\SiteSetting;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/**
 * Giao diện theo mùa (bopcamping-md6g, docs/seasonal-theme/SPEC.md §5) — NGUỒN DUY NHẤT
 * phía server cho: cấu hình admin "Thiết kế" (mặc định + kiểm lại + cache), chọn giao diện
 * cho từng request, và prop `theme` gửi xuống trang khách.
 *
 * 5 lựa chọn: 'default' = giao diện gốc (màu be, slideshow ảnh) + 4 mùa.
 * Màu/chữ/cảnh của từng mùa nằm ở resources/js/seasons/*.ts; font ở config/theme_fonts.php.
 */
class SeasonThemeService
{
    public const DEFAULT = 'default';

    /** Thứ tự cố định Xuân → Hè → Thu → Đông (dùng khi phải chọn "mùa được bật đầu tiên"). */
    public const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

    public const THEMES = [self::DEFAULT, ...self::SEASONS];

    /** Tháng → mùa (miền Bắc VN): Xuân 2–4 · Hè 5–7 · Thu 8–10 · Đông 11, 12, 1. */
    private const MONTH_SEASON = [
        1 => 'winter', 2 => 'spring', 3 => 'spring', 4 => 'spring',
        5 => 'summer', 6 => 'summer', 7 => 'summer',
        8 => 'autumn', 9 => 'autumn', 10 => 'autumn',
        11 => 'winter', 12 => 'winter',
    ];

    public const BANNER_ACCENT_MAX = 60;

    private const CACHE_KEY = 'season_theme.settings';

    private const TIMEZONE = 'Asia/Ho_Chi_Minh';

    /** Giá trị khi admin chưa lưu lần nào (SPEC §5.2 + lựa chọn "Mặc định"). */
    public function defaults(): array
    {
        $fonts = [];
        foreach (self::SEASONS as $season) {
            $fonts[$season] = config("theme_fonts.seasons.$season.default");
        }

        return [
            'enabled' => true,
            'enabled_themes' => self::THEMES,
            'mode' => 'auto',
            'fixed_theme' => 'winter',
            'allow_guest_switch' => true,
            'show_floating_switcher' => false,
            'banner_text' => 'keep',
            'banner_accent_text' => 'đi bất cứ đâu.',
            'font_mode' => 'season',
            'fonts' => $fonts,
            'motion' => ['enabled' => true, 'mobile' => true],
            'show_picks' => true,
        ];
    }

    /** Cấu hình hiện hành (đã gộp mặc định + kiểm lại), cache tới khi admin lưu. */
    public function settings(): array
    {
        return Cache::rememberForever(
            self::CACHE_KEY,
            fn () => $this->normalize(SiteSetting::current()->theme ?? []),
        );
    }

    /** Lưu cấu hình đã validate (admin "Thiết kế") rồi xoá cache. */
    public function save(array $settings): void
    {
        $setting = SiteSetting::current();
        $setting->theme = $this->normalize($settings);
        $setting->save();
        $this->forget();
    }

    public function forget(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /**
     * Gộp với mặc định và loại mọi giá trị không hợp lệ. Controller đã validate trước khi
     * lưu, nhưng dữ liệu cũ (vd font bị gỡ khỏi config) hay sửa tay DB vẫn phải ra một cấu
     * hình chạy được — không bao giờ để trang khách vỡ vì một ô cấu hình sai.
     */
    public function normalize(array $raw): array
    {
        $d = $this->defaults();
        $bool = fn ($v, bool $fallback) => is_bool($v) ? $v : $fallback;
        $oneOf = fn ($v, array $allowed, $fallback) => in_array($v, $allowed, true) ? $v : $fallback;

        $enabled = array_values(array_intersect(self::THEMES, (array) ($raw['enabled_themes'] ?? [])));
        if ($enabled === []) {
            $enabled = $d['enabled_themes'];
        }

        $fonts = [];
        foreach (self::SEASONS as $season) {
            $fonts[$season] = $oneOf(
                $raw['fonts'][$season] ?? null,
                $this->fontOptions($season),
                $d['fonts'][$season],
            );
        }

        $accent = $raw['banner_accent_text'] ?? $d['banner_accent_text'];
        $accent = is_string($accent) ? mb_substr(trim($accent), 0, self::BANNER_ACCENT_MAX) : $d['banner_accent_text'];

        return [
            'enabled' => $bool($raw['enabled'] ?? null, $d['enabled']),
            'enabled_themes' => $enabled,
            'mode' => $oneOf($raw['mode'] ?? null, ['auto', 'fixed'], $d['mode']),
            'fixed_theme' => $oneOf($raw['fixed_theme'] ?? null, self::THEMES, $d['fixed_theme']),
            'allow_guest_switch' => $bool($raw['allow_guest_switch'] ?? null, $d['allow_guest_switch']),
            'show_floating_switcher' => $bool($raw['show_floating_switcher'] ?? null, $d['show_floating_switcher']),
            'banner_text' => $oneOf($raw['banner_text'] ?? null, ['keep', 'season'], $d['banner_text']),
            'banner_accent_text' => $accent,
            'font_mode' => $oneOf($raw['font_mode'] ?? null, ['season', 'keep'], $d['font_mode']),
            'fonts' => $fonts,
            'motion' => [
                'enabled' => $bool($raw['motion']['enabled'] ?? null, $d['motion']['enabled']),
                'mobile' => $bool($raw['motion']['mobile'] ?? null, $d['motion']['mobile']),
            ],
            'show_picks' => $bool($raw['show_picks'] ?? null, $d['show_picks']),
        ];
    }

    /** Font admin được chọn cho một mùa (config/theme_fonts.php → seasons.<mùa>.options). */
    public function fontOptions(string $season): array
    {
        return config("theme_fonts.seasons.$season.options", []);
    }

    public function seasonForMonth(int $month): string
    {
        return self::MONTH_SEASON[$month];
    }

    /**
     * Giao diện server render cho request này (SPEC §5.3 bước 1–4; bước 5 — lựa chọn đã
     * lưu của khách — làm ở client vì nó nằm trong localStorage).
     */
    public function resolve(Request $request, ?CarbonInterface $now = null): string
    {
        if ($preview = $this->previewFor($request)) {
            return $preview;
        }

        $s = $this->settings();
        if (! $s['enabled']) {
            return self::DEFAULT;
        }

        if ($s['mode'] === 'fixed' && in_array($s['fixed_theme'], $s['enabled_themes'], true)) {
            return $s['fixed_theme'];
        }

        $now ??= now(self::TIMEZONE);
        $season = $this->seasonForMonth((int) $now->copy()->setTimezone(self::TIMEZONE)->month);
        if (in_array($season, $s['enabled_themes'], true)) {
            return $season;
        }

        // Mùa của tháng bị tắt → mùa được bật đầu tiên; chỉ bật "Mặc định" → Mặc định.
        foreach (self::SEASONS as $candidate) {
            if (in_array($candidate, $s['enabled_themes'], true)) {
                return $candidate;
            }
        }

        return self::DEFAULT;
    }

    /**
     * `?preview_season=<id>` — admin "Xem trước" mở trang chủ ở tab mới. Chỉ có tác dụng
     * khi người xem là admin (khách thường gõ tham số này thì bị bỏ qua), không lưu gì.
     * Xem được cả giao diện đang tắt — để thử trước khi bật.
     * Máy dev (APP_ENV=local): không cần đăng nhập, để duyệt nhanh cả 4 mùa.
     */
    public function previewFor(Request $request): ?string
    {
        $id = $request->query('preview_season');

        return is_string($id) && in_array($id, self::THEMES, true)
            && (app()->isLocal() || $request->user()?->is_admin)
            ? $id
            : null;
    }

    /**
     * Font tiêu đề của một mùa theo cấu hình (font_mode "keep" → font gốc).
     *
     * @return array{key: string, display: string, accent: string, accent_style: string, accent_weight: int, href: ?string}
     */
    public function fontFor(string $season): array
    {
        $s = $this->settings();
        $key = $s['font_mode'] === 'keep' ? 'base' : $s['fonts'][$season];

        return $this->fontPayload($key);
    }

    /** @return array{key: string, display: string, accent: string, accent_style: string, accent_weight: int, href: ?string} */
    public function fontPayload(string $key): array
    {
        $font = config("theme_fonts.fonts.$key");

        return [
            'key' => $key,
            'display' => $font['display'],
            'accent' => $font['accent'],
            'accent_style' => $font['accent_style'],
            'accent_weight' => $font['accent_weight'],
            'href' => $font['bunny'] ? 'https://fonts.bunny.net/css?family='.$font['bunny'].'&display=swap' : null,
        ];
    }

    /**
     * Prop `theme` cho trang khách (HandleInertiaRequests). app.blade.php đọc lại chính prop
     * này để in sẵn data-season + đúng 1 thẻ font, nên server và React luôn cùng một ý.
     */
    public function forRequest(Request $request): array
    {
        $s = $this->settings();
        $active = $this->resolve($request);
        $preview = $this->previewFor($request) !== null;
        $themes = $s['enabled'] ? $s['enabled_themes'] : [self::DEFAULT];
        $canSwitch = $s['enabled'] && ! $preview && $s['allow_guest_switch'] && count($themes) > 1;

        $fonts = [];
        foreach (self::SEASONS as $season) {
            if ($season === $active || ($canSwitch && in_array($season, $themes, true))) {
                $fonts[$season] = $this->fontFor($season);
            }
        }

        return [
            'active' => $active,
            'enabled_themes' => $themes,
            'allow_guest_switch' => $canSwitch,
            'show_floating_switcher' => $canSwitch && $s['show_floating_switcher'],
            'preview' => $preview,
            'banner_text' => $s['banner_text'],
            'banner_accent_text' => $s['banner_accent_text'],
            'motion' => $s['motion'],
            'show_picks' => $s['show_picks'],
            'fonts' => $fonts,
            // Trang chủ 4 mùa dùng font riêng của thiết kế, cùng một font cho mọi mùa.
            'home_font' => $fonts === [] ? null : $this->fontPayload(config('theme_fonts.home')),
        ];
    }
}
