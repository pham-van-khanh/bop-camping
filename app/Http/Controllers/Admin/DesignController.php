<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\SeasonThemeService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin "Thiết kế" — cấu hình giao diện theo mùa (bopcamping-md6g,
 * docs/seasonal-theme/SPEC.md §5). Lưu/đọc/cache đều qua SeasonThemeService — controller
 * chỉ validate và chuyển dữ liệu, không giữ logic chọn giao diện.
 */
class DesignController extends Controller
{
    public function __construct(private SeasonThemeService $themes) {}

    public function edit(): Response
    {
        $fonts = [];
        $families = [];
        foreach (SeasonThemeService::SEASONS as $season) {
            foreach ($this->themes->fontOptions($season) as $key) {
                $fonts[$season][] = [
                    ...$this->themes->fontPayload($key),
                    'label' => config("theme_fonts.fonts.$key.label"),
                ];
                if ($family = config("theme_fonts.fonts.$key.bunny")) {
                    $families[$family] = true;
                }
            }
        }

        return Inertia::render('Admin/Design', [
            'settings' => $this->themes->settings(),
            'fontOptions' => $fonts,
            // Câu xem trước hiện bằng chính font đó → tải mọi font trong danh sách, gộp một
            // request, và CHỈ ở trang này (SPEC §5.1) — trang khách vẫn chỉ tải 1 font.
            'previewFontHref' => 'https://fonts.bunny.net/css?family='.implode('|', array_keys($families)).'&display=swap',
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $themes = SeasonThemeService::THEMES;
        $enabled = array_values(array_filter((array) $request->input('enabled_themes', []), 'is_string'));

        $rules = [
            'enabled' => 'required|boolean',
            'enabled_themes' => 'required|array|min:1',
            'enabled_themes.*' => ['required', 'distinct', Rule::in($themes)],
            'mode' => ['required', Rule::in(['auto', 'fixed'])],
            'fixed_theme' => ['required', Rule::in($themes), Rule::in($enabled)],
            'allow_guest_switch' => 'required|boolean',
            'show_floating_switcher' => 'required|boolean',
            'banner_text' => ['required', Rule::in(['keep', 'season'])],
            'banner_accent_text' => 'required|string|max:'.SeasonThemeService::BANNER_ACCENT_MAX,
            'font_mode' => ['required', Rule::in(['season', 'keep'])],
            'fonts' => 'required|array',
            'motion' => 'required|array',
            'motion.enabled' => 'required|boolean',
            'motion.mobile' => 'required|boolean',
            'show_picks' => 'required|boolean',
        ];
        $messages = [
            'enabled_themes.required' => 'Phải bật ít nhất một giao diện.',
            'enabled_themes.min' => 'Phải bật ít nhất một giao diện.',
            'enabled_themes.*.in' => 'Giao diện không hợp lệ.',
            'enabled_themes.*.distinct' => 'Giao diện bị lặp.',
            'mode.in' => 'Cách chọn giao diện không hợp lệ.',
            'fixed_theme.in' => 'Giao diện cố định phải là một giao diện đang bật.',
            'banner_text.in' => 'Lựa chọn chữ banner không hợp lệ.',
            'banner_accent_text.required' => 'Nhập phần chữ nhấn của tiêu đề.',
            'banner_accent_text.max' => 'Phần chữ nhấn tối đa '.SeasonThemeService::BANNER_ACCENT_MAX.' ký tự.',
            'font_mode.in' => 'Lựa chọn font tiêu đề không hợp lệ.',
            'boolean' => 'Giá trị bật/tắt không hợp lệ.',
        ];

        $names = ['spring' => 'Xuân', 'summer' => 'Hè', 'autumn' => 'Thu', 'winter' => 'Đông'];
        foreach (SeasonThemeService::SEASONS as $season) {
            $rules["fonts.$season"] = ['required', Rule::in($this->themes->fontOptions($season))];
            $messages["fonts.$season.required"] = "Chọn font cho mùa {$names[$season]}.";
            $messages["fonts.$season.in"] = "Font này không có trong danh sách cho mùa {$names[$season]}.";
        }

        $data = $request->validate($rules, $messages);

        $this->themes->save([
            ...$data,
            'enabled' => (bool) $data['enabled'],
            'allow_guest_switch' => (bool) $data['allow_guest_switch'],
            'show_floating_switcher' => (bool) $data['show_floating_switcher'],
            'show_picks' => (bool) $data['show_picks'],
            'motion' => [
                'enabled' => (bool) $data['motion']['enabled'],
                'mobile' => (bool) $data['motion']['mobile'],
            ],
        ]);

        return back()->with('success', 'Đã lưu giao diện.');
    }
}
