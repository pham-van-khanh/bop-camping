<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ServiceLocation;
use App\Models\SiteSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Cài đặt shop — thông tin liên hệ/mạng xã hội (singleton, update-only,
 * mirror PromotionController). ADR home_faq_contact B5.
 */
class SiteSettingController extends Controller
{
    public function edit(): Response
    {
        return Inertia::render('Admin/SiteSettings', [
            'settings' => SiteSetting::current(),
            // Địa chỉ hiển thị ở footer lấy từ Điểm cắm trại — cho admin xem, không sửa ở đây
            'locations' => ServiceLocation::open()->ordered()->get(['name', 'area']),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'hotline_primary' => 'nullable|string|max:20',
            'hotline_secondary' => 'nullable|string|max:20',
            'zalo1_label' => 'nullable|string|max:60',
            'zalo1_phone' => 'nullable|string|max:20',
            'zalo1_url' => 'nullable|url|max:255',
            'zalo2_label' => 'nullable|string|max:60',
            'zalo2_phone' => 'nullable|string|max:20',
            'zalo2_url' => 'nullable|url|max:255',
            'facebook_url' => 'nullable|url|max:255',
            'tiktok_url' => 'nullable|url|max:255',
            'working_hours' => 'nullable|string|max:100',
            // Khung giờ giao/trả mặc định (adr_turnaround_buffer) — chỉ hiển thị kỳ vọng.
            // 'sometimes' để form cũ/không gửi vẫn giữ giá trị mặc định (tương thích ngược).
            'pickup_hour' => 'sometimes|integer|min:0|max:23',
            'return_hour' => 'sometimes|integer|min:0|max:23',
            'morning_end_hour' => 'sometimes|integer|min:0|max:23',
            'afternoon_start_hour' => 'sometimes|integer|min:0|max:23',
            // SEO: GA4 dạng "G-XXXXXXXX"; mã xác minh Search Console là chuỗi token.
            'ga_measurement_id' => ['nullable', 'string', 'max:40', 'regex:'.SiteSetting::TRACKING_ID_PATTERNS['ga_measurement_id']],
            'google_site_verification' => 'nullable|string|max:120',
            // Pixel quảng cáo (bopcamping-wi6h). Regex chặt vì giá trị được in thẳng vào
            // <script> ở app.blade.php — chỉ chữ số (Meta) / chữ+số (TikTok) thì không thể
            // chèn mã (CWE-79), kể cả khi tài khoản admin bị lộ.
            // Định dạng: SiteSetting::TRACKING_ID_PATTERNS (dùng chung với chốt kiểm lúc in ra blade).
            'meta_pixel_id' => ['nullable', 'string', 'regex:'.SiteSetting::TRACKING_ID_PATTERNS['meta_pixel_id']],
            'tiktok_pixel_id' => ['nullable', 'string', 'regex:'.SiteSetting::TRACKING_ID_PATTERNS['tiktok_pixel_id']],
            // Bên cho thuê (Bên A) in lên hợp đồng thuê (bopcamping-45ga). 'sometimes' để
            // form cũ không gửi các khoá này thì giữ nguyên, không xoá trắng.
            'contract_business_name' => 'sometimes|nullable|string|max:150',
            'contract_representative' => 'sometimes|nullable|string|max:100',
            'contract_representative_title' => 'sometimes|nullable|in:Ông,Bà',
            'contract_business_code' => 'sometimes|nullable|string|max:50',
            'contract_address' => 'sometimes|nullable|string|max:255',
            'contract_phone' => 'sometimes|nullable|string|max:20',
            'contract_email' => 'sometimes|nullable|string|max:150',
        ], [
            'zalo1_url.url' => 'Link Zalo phải là URL hợp lệ.',
            'zalo2_url.url' => 'Link Zalo phải là URL hợp lệ.',
            'facebook_url.url' => 'Link Facebook phải là URL hợp lệ.',
            'tiktok_url.url' => 'Link TikTok phải là URL hợp lệ.',
            'ga_measurement_id.regex' => 'Mã GA4 có dạng G-XXXXXXXX.',
            'meta_pixel_id.regex' => 'Meta Pixel ID chỉ gồm chữ số (thường 15–16 số).',
            'tiktok_pixel_id.regex' => 'TikTok Pixel ID chỉ gồm chữ và số (vd C4ABC123DEF456).',
        ]);

        // Ràng buộc thứ tự khung giờ (feedback 2026-07-27): giao ≤ cuối sáng ≤ đầu chiều ≤ trả.
        // Dùng giá trị hiện tại làm fallback cho field không gửi → chặn được cả khi gửi 1 phần.
        $s = SiteSetting::current();
        $pickup = (int) ($data['pickup_hour'] ?? $s->pickup_hour);
        $morningEnd = (int) ($data['morning_end_hour'] ?? $s->morning_end_hour);
        $afternoonStart = (int) ($data['afternoon_start_hour'] ?? $s->afternoon_start_hour);
        $return = (int) ($data['return_hour'] ?? $s->return_hour);
        if (! ($pickup <= $morningEnd && $morningEnd <= $afternoonStart && $afternoonStart <= $return)) {
            throw ValidationException::withMessages([
                'afternoon_start_hour' => 'Khung giờ phải theo thứ tự: giờ giao ≤ kết thúc sáng ≤ bắt đầu chiều ≤ giờ trả.',
            ]);
        }

        $s->update($data);

        return back()->with('success', 'Đã lưu thông tin liên hệ.');
    }
}
