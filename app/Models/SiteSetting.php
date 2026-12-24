<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Thông tin liên hệ/mạng xã hội của shop (singleton — 1 dòng duy nhất).
 * Admin chỉnh ở trang "Cài đặt shop". Footer + dải Zalo đọc qua shared prop 'site'.
 * Địa chỉ KHÔNG lưu ở đây — lấy từ ServiceLocation::open() (single source).
 */
class SiteSetting extends Model
{
    protected $guarded = [];

    /** Giờ giao/trả mặc định (adr_turnaround_buffer) — đảm bảo bản ghi mới có sẵn 8/20. */
    protected $attributes = [
        'pickup_hour' => 8,
        'return_hour' => 20,
        'morning_end_hour' => 12,
        'afternoon_start_hour' => 13,
    ];

    protected $casts = [
        'pickup_hour' => 'integer',
        'return_hour' => 'integer',
        'morning_end_hour' => 'integer',
        'afternoon_start_hour' => 'integer',
        // Cấu hình giao diện theo mùa (admin "Thiết kế"). Đọc qua SeasonThemeService —
        // đừng đọc thẳng cột này: service gộp giá trị mặc định + kiểm lại + cache.
        'theme' => 'array',
    ];

    /**
     * Định dạng mã đo lường/quảng cáo (bopcamping-wi6h) — NGUỒN DUY NHẤT cho cả validate lúc
     * admin lưu (SiteSettingController) lẫn kiểm lại lúc in vào <script> (trackingId()).
     * Cờ `D`: `$` không khớp trước "\n" cuối chuỗi.
     */
    public const TRACKING_ID_PATTERNS = [
        'ga_measurement_id' => '/^G-[A-Z0-9]{4,30}$/iD',
        'meta_pixel_id' => '/^[0-9]{8,20}$/D',
        'tiktok_pixel_id' => '/^[A-Za-z0-9]{8,30}$/D',
    ];

    /**
     * Mã đo lường đã KIỂM LẠI định dạng, hoặc null. Giá trị được in vào <script> ở
     * app.blade.php, nên không tin rằng mọi đường ghi (seeder, tinker, sửa tay DB) đều
     * đã đi qua validate của controller (CWE-79, phòng thủ nhiều lớp).
     */
    public function trackingId(string $column): ?string
    {
        $value = $this->getAttribute($column);
        $pattern = self::TRACKING_ID_PATTERNS[$column] ?? null;

        return is_string($value) && $pattern !== null && preg_match($pattern, $value) === 1 ? $value : null;
    }

    /** Lấy bản ghi cấu hình duy nhất (tạo mặc định nếu chưa có). */
    public static function current(): self
    {
        return static::query()->firstOrCreate([]);
    }

    /**
     * Zalo OA chính thức của shop (bopcamping-yki5) — SINGLE SOURCE, đừng chép link
     * này ra chỗ khác. Hiện ở footer (icon + cột "Liên hệ Zalo"), form đăng nhập,
     * trang khu vực.
     */
    public const ZALO_OA_URL = 'https://zalo.me/791036380751013489';

    /**
     * Zalo cho nút nổi cạnh "Góp ý" (bopcamping-ygsu) — SINGLE SOURCE. Chủ shop đổi
     * 23/10/2026: nút nổi mở thẳng Zalo cá nhân số này thay cho OA, OA chuyển xuống
     * footer. Cố định chứ không đọc zalo1/zalo2 trong admin, để sửa số ở footer không
     * vô tình đổi luôn nút nổi.
     */
    public const ZALO_FLOAT_URL = 'https://zalo.me/0373655008';

    /**
     * URL Zalo THEO SỐ cho tài khoản thứ $n (1|2): url override → zalo.me/<sđt> → null.
     *
     * Cố ý KHÁC với OA ở trên (bopcamping-h0hh). Hai đường liên hệ phục vụ hai nhu
     * cầu khác nhau, đừng gộp lại:
     *   - OA (nút nổi): kênh chính thức, tiện, hiện to.
     *   - Theo số (footer): khách chưa tin OA thì vẫn nhắn thẳng được số nhân viên.
     * Từng gộp hết về OA ở bopcamping-yki5 và hậu quả là mất hẳn đường thứ hai.
     */
    public function zaloUrl(int $n): ?string
    {
        $url = $this->{"zalo{$n}_url"};
        if ($url) {
            return $url;
        }

        $phone = $this->{"zalo{$n}_phone"};

        return $phone ? 'https://zalo.me/'.$phone : null;
    }
}
