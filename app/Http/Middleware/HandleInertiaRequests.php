<?php

namespace App\Http\Middleware;

use App\Models\DurationDiscountTier;
use App\Models\Feedback;
use App\Models\Order;
use App\Models\PromotionSetting;
use App\Models\ReferralCode;
use App\Models\Review;
use App\Models\ServiceLocation;
use App\Models\SiteSetting;
use App\Services\SeasonThemeService;
use App\Services\SeoService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'auth' => [
                // Chỉ chia sẻ field cần thiết — tránh lộ cả model ra client (CWE-200).
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'phone' => $user->phone,
                    'email' => $user->email,
                    'email_verified_at' => $user->email_verified_at,
                    // Vai shipper — FE dùng để điều hướng đúng khu vực (bopcamping-lsch).
                    'is_shipper' => $user->isShipper(),
                ] : null,
            ],
            'flash' => [
                'order_code' => session('order_code'),
                'order_name' => session('order_name'),
                'order_phone' => session('order_phone'),
                'order_pay' => session('order_pay'),
                'order_value' => session('order_value'),
                'order_discount' => session('order_discount'),
                'order_items' => session('order_items'),
                'success' => session('success'),
                // Đăng nhập OTP: tín hiệu cho LoginModal chuyển sang bước nhập mã.
                'otp_sent' => session('otp_sent'),
                'otp_email' => session('otp_email'),
                // SĐT đã có chủ nhưng không hộp thư nào nhận được mã (bopcamping-kuhg) →
                // LoginModal hiện nút Zalo. Cần flash riêng vì lookup() KHÔNG báo trước được
                // ca khách vãng lai (có đơn, chưa có tài khoản) — cố tình không lộ ở đó.
                'login_needs_support' => session('login_needs_support'),
            ],
            // Mã giới thiệu đang chờ (từ link ?ref= hoặc nhập tay) — để hiện popup + prefill.
            // Lazy: resolve khi render (SAU khi CaptureReferralCode lưu session) — nếu eager sẽ rỗng ở request đầu.
            'referral' => fn () => $this->sharedReferral($request),
            // Ưu đãi khuyến khích thêm email (đơn đầu) — LoginModal hiện % lấy từ đây, KHÔNG hardcode.
            'emailBonus' => fn () => $this->sharedEmailBonus(),
            // Bậc giảm giá thuê dài ngày (bopcamping-e36e) — client hiển thị + tính giá net theo
            // đúng nguồn cấu hình admin (KHÔNG hardcode %). Sort min_days giảm dần (bậc cao trước).
            'durationTiers' => fn () => DurationDiscountTier::activeDescending()
                ->map(fn ($t) => ['minDays' => (int) $t->min_days, 'percent' => (float) $t->discount_percent])
                ->values(),
            // Số đánh giá chờ duyệt — badge sidebar admin (chỉ tính cho admin).
            'pending_reviews' => fn () => $request->user()?->is_admin
                ? Review::where('status', 'pending')->count()
                : null,
            // Số đơn mới (chờ xác nhận) — badge sidebar admin ở mục Đơn thuê.
            // Loại đơn CHA (container, không thao tác trực tiếp) — đếm việc CẦN LÀM:
            // đơn thường + từng đợt (con) đang chờ xác nhận (bopcamping-wtuv T8).
            'pending_orders' => fn () => $request->user()?->is_admin
                ? Order::where('is_parent', false)->where('status', 'pending')->count()
                : null,
            // Số góp ý chưa phản hồi — badge sidebar admin ở mục Góp ý (Epic 2).
            'pending_feedback' => fn () => $request->user()?->is_admin
                ? Feedback::where('status', 'new')->count()
                : null,
            // Đang xem hộ khách nào (bopcamping-bqsv) — layout hiện thanh nhắc + nút Thoát.
            // Không có thanh này thì admin rất dễ quên mình đang ở trong tài khoản khách.
            'impersonating' => fn () => $request->session()->has('impersonator_id')
                ? ['name' => $request->user()?->name]
                : null,
            // Thông tin liên hệ/mạng xã hội (footer + dải Zalo đọc chung) — lazy, 1 row.
            'site' => fn () => $this->sharedSite(),
            // Giao diện theo mùa (bopcamping-md6g): giao diện server chọn + các lựa chọn khách
            // được đổi + font từng mùa. app.blade.php đọc lại prop này để in sẵn data-season
            // và đúng 1 thẻ font. Trang admin không theo mùa → null.
            'theme' => fn () => $request->is('admin', 'admin/*')
                ? null
                : app(SeasonThemeService::class)->forRequest($request),
            // SEO mặc định site-wide (controller có thể ghi đè bằng prop 'seo'); blade dựng meta head.
            'seo' => [
                'url' => $request->url(),
            ],
            // SEO site-wide KHÔNG bị controller ghi đè (prop riêng): Google verification +
            // LocalBusiness — admin nhập ở Cài đặt shop, blade gate theo giá trị.
            'seoSite' => fn () => $this->sharedSeoSite(),
            // Mã GA4/GTM/Meta Pixel/TikTok Pixel cho banner đồng ý cookie (bopcamping-vqwr).
            // Blade KHÔNG in script đo lường nữa: lib/consent.ts chỉ nạp sau khi khách bấm
            // "Đồng ý". null = shop chưa bật công cụ nào (không có cookie nào cần hỏi, không
            // hiện banner) hoặc đang ở trang nội bộ.
            'analytics' => fn () => $this->sharedAnalytics($request),
        ];
    }

    /**
     * Mã nào in vào <script> đều đọc qua trackingId() (kiểm lại định dạng, sai = null).
     * /admin và /shipper luôn null: nhân viên thao tác — đếm vào thì sai số liệu traffic,
     * pixel quảng cáo sẽ gom nhân viên vào tệp remarketing (bopcamping-wi6h).
     *
     * @return array{ga_id: ?string, gtm_id: ?string, meta_pixel_id: ?string, tiktok_pixel_id: ?string}|null
     */
    private function sharedAnalytics(Request $request): ?array
    {
        if ($request->is('admin', 'admin/*', 'shipper', 'shipper/*')) {
            return null;
        }

        $s = SiteSetting::current();
        $ids = [
            'ga_id' => $s->trackingId('ga_measurement_id'),
            'gtm_id' => config('services.gtm.id') ?: null,
            'meta_pixel_id' => $s->trackingId('meta_pixel_id'),
            'tiktok_pixel_id' => $s->trackingId('tiktok_pixel_id'),
        ];

        return array_filter($ids) === [] ? null : $ids;
    }

    /**
     * SEO site-wide dùng ở blade head (độc lập với prop 'seo' per-page):
     * Google verification (admin nhập), LocalBusiness JSON-LD.
     *
     * @return array<string, mixed>
     */
    private function sharedSeoSite(): array
    {
        $s = SiteSetting::current();
        $hotlines = array_values(array_filter([$s->hotline_primary, $s->hotline_secondary]));

        return [
            'google_verification' => $s->google_site_verification,
            // Organization + WebSite dựng ở PHP rồi mới đưa sang blade. Viết thẳng trong
            // .blade.php thì Laravel 11+ nuốt mất '@context' (có directive cùng tên) —
            // đo trên production 11/08: cả hai khối này đều hỏng @context.
            'site_jsonld' => app(SeoService::class)->siteJsonLd(),
            // LocalBusiness — 1 khối/cơ sở khi đã có địa chỉ, gộp chung khi chưa (xem
            // SeoService::localBusinessJsonLd()). null khi chưa có hotline.
            'local_business' => app(SeoService::class)->localBusinessJsonLd($hotlines[0] ?? null, $s->working_hours),
        ];
    }

    /**
     * Thông tin liên hệ dùng chung cho footer + dải Zalo. Địa chỉ lấy từ
     * ServiceLocation đang mở.
     *
     * Các đường Zalo tách bạch (bopcamping-h0hh, bopcamping-ygsu): `zalo_float` cho nút
     * nổi; `zalo_oa` là kênh chính thức ở footer; `zalo_1/zalo_2` là liên hệ THEO SỐ
     * cho footer.
     *
     * @return array<string, mixed>
     */
    private function sharedSite(): array
    {
        $s = SiteSetting::current();

        return [
            'hotline_primary' => $s->hotline_primary,
            'hotline_secondary' => $s->hotline_secondary,
            'zalo_oa' => SiteSetting::ZALO_OA_URL,
            'zalo_float' => SiteSetting::ZALO_FLOAT_URL,
            'zalo_1' => ['label' => $s->zalo1_label, 'phone' => $s->zalo1_phone, 'url' => $s->zaloUrl(1)],
            'zalo_2' => ['label' => $s->zalo2_label, 'phone' => $s->zalo2_phone, 'url' => $s->zaloUrl(2)],
            'facebook_url' => $s->facebook_url,
            'tiktok_url' => $s->tiktok_url,
            'working_hours' => $s->working_hours,
            // Khung giờ giao/trả mặc định (adr_turnaround_buffer) — hiển thị kỳ vọng cho khách.
            'pickup_hour' => (int) $s->pickup_hour,
            'return_hour' => (int) $s->return_hour,
            'morning_end_hour' => (int) $s->morning_end_hour,
            'afternoon_start_hour' => (int) $s->afternoon_start_hour,
            // slug: footer link sang trang khu vực /thue-do-cam-trai/{slug} (bopcamping-y05c).
            'addresses' => ServiceLocation::open()->ordered()->get(['name', 'slug', 'area', 'address'])
                ->map(fn (ServiceLocation $l) => ['name' => $l->name, 'slug' => $l->slug, 'area' => $l->area, 'address' => $l->address])
                ->values(),
        ];
    }

    /** @return array{code: string, referrer_name: string|null}|null */
    private function sharedReferral(Request $request): ?array
    {
        $ref = $request->session()->get('referral_ref');
        if (! $ref) {
            return null;
        }

        $rc = ReferralCode::with('user:id,name')
            ->whereRaw('UPPER(code) = ?', [strtoupper($ref)])
            ->first();

        return [
            'code' => $rc?->code ?? strtoupper($ref),
            'referrer_name' => $rc?->user?->name,
        ];
    }

    /** @return array{enabled: bool, type: string, value: float} */
    private function sharedEmailBonus(): array
    {
        $settings = PromotionSetting::current();

        return [
            'enabled' => $settings->email_bonus_enabled,
            'type' => $settings->email_bonus_discount_type,
            'value' => (float) $settings->email_bonus_discount_value,
        ];
    }
}
