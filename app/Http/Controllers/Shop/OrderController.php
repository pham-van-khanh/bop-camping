<?php

namespace App\Http\Controllers\Shop;

use App\Http\Controllers\Controller;
use App\Mail\NewOrderAdminMail;
use App\Mail\OrderPlacedMail;
use App\Models\Combo;
use App\Models\Order;
use App\Models\Product;
use App\Models\PromotionSetting;
use App\Models\User;
use App\Services\AttributionService;
use App\Services\OrderPlacementService;
use App\Services\Promotion\EmailBonusService;
use App\Services\Promotion\VoucherService;
use App\Services\Referral\ReferralService;
use App\Services\TelegramNotifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;

class OrderController extends Controller
{
    public function __construct(
        private ReferralService $referrals,
        private VoucherService $vouchers,
        private EmailBonusService $emailBonus,
        private OrderPlacementService $placement,
        private AttributionService $attribution,
    ) {}

    /**
     * POST /dat-hang — tạo đơn thuê từ giỏ hàng.
     *
     * Body: { name, phone, address?, note?,
     *         items:  [{ product_id, quantity, start, end }],   // thuê lẻ
     *         combos: [{ combo_id, quantity, start, end }] }    // thuê trọn bộ
     * Combo được bung thành order_items per-product cùng combo_group_uuid (PRD combo mục 4).
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:100'],
            'phone' => ['required', 'string', 'regex:/^0[0-9]{8,10}$/'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            // Mã địa chỉ sau sát nhập (bopcamping-9299) — CHỈ để thống kê, KHÔNG kiểm tồn tại.
            // Dữ liệu tỉnh/xã không có trong DB (FE gọi provinces.open-api.vn); muốn validate
            // thì phải gọi API bên thứ ba ngay lúc tạo đơn = đưa dependency vào đường tiền.
            // customer_address (thứ khách thấy và shipper dùng) mới là nguồn chân lý.
            'province_code' => ['nullable', 'integer', 'min:1'],
            'ward_code' => ['nullable', 'integer', 'min:1'],
            'street' => ['nullable', 'string', 'max:255'],
            'note' => ['nullable', 'string', 'max:500'],
            // Hình thức GIAO (bopcamping-z3ug). Thiếu → 'self_pickup': phương án rẻ nhất,
            // KHÔNG im lặng rơi vào 'ship' (Nghệ An phải thuê xe ngoài, rơi nhầm là tốn tiền thật).
            'delivery_method' => ['nullable', 'in:'.implode(',', Order::DELIVERY_METHODS)],
            // max:50 — chặn giỏ khổng lồ tạo hàng loạt đơn con/1 request (CWE-770, bopcamping-wtuv).
            'items' => ['nullable', 'array', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:99'],
            'items.*.start' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'items.*.end' => ['required', 'date_format:Y-m-d', 'after_or_equal:items.*.start'],
            'items.*.location_id' => ['nullable', 'integer', 'exists:service_locations,id'],
            // Buổi khách chọn khi thuê 1 ngày (spec 2026-07-26) — server tự suy giờ + is_half_day + % giảm.
            // null = thuê nhiều ngày (khung mặc định). KHÔNG nhận giờ/half_day thô từ client.
            'items.*.session' => ['nullable', 'in:morning,afternoon,full'],
            'combos' => ['nullable', 'array', 'max:20'],
            'combos.*.combo_id' => ['required', 'integer', 'exists:combos,id'],
            'combos.*.quantity' => ['required', 'integer', 'min:1', 'max:10'],
            'combos.*.start' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'combos.*.end' => ['required', 'date_format:Y-m-d', 'after_or_equal:combos.*.start'],
            'combos.*.location_id' => ['nullable', 'integer', 'exists:service_locations,id'],
            // Buổi cho combo (bopcamping-w7gi) — cùng luật với items.*.session. Thiếu dòng này
            // thì Laravel loại session khỏi $validated và lựa chọn của khách mất im lặng.
            'combos.*.session' => ['nullable', 'in:morning,afternoon,full'],
            'referral_code' => ['nullable', 'string', 'max:20'],
            'voucher_codes' => ['nullable', 'array', 'max:10'],
            'voucher_codes.*' => ['string', 'max:30'],
        ], [
            'name.required' => 'Vui lòng nhập họ tên.',
            'phone.required' => 'Vui lòng nhập số điện thoại.',
            'email.email' => 'Email không hợp lệ.',
        ]);

        $itemLines = $validated['items'] ?? [];
        $comboLines = $validated['combos'] ?? [];

        // Món đang TẮT thuê theo buổi (bopcamping-0gd4) không được đặt sáng/chiều — giỏ đã tự
        // đưa dòng cũ về cả ngày, nên tới đây là client cũ/giả: từ chối rõ ràng, đừng âm thầm
        // đổi sang cả ngày (giá sẽ khác cái khách vừa thấy).
        if ($blocked = $this->halfDayNotAllowed($itemLines, $comboLines)) {
            return back()->withErrors(['items' => "\"{$blocked}\" hiện không cho thuê theo buổi. Bạn tải lại giỏ hàng rồi đặt lại theo ngày nhé."])->withInput();
        }

        // Cửa hàng khách chọn (per-store): id đầu tiên khác null; 2 store khác nhau → lỗi (giỏ 1 cơ sở).
        $chosenIds = collect($itemLines)->concat($comboLines)
            ->pluck('location_id')->filter()->unique()->values();
        if ($chosenIds->count() > 1) {
            return back()->withErrors(['items' => 'Giỏ đang chọn 2 cơ sở khác nhau. Mỗi đơn chỉ thuê tại một cơ sở.'])->withInput();
        }

        // Email xác nhận đơn: ưu tiên email khách nhập ở checkout; bỏ trống thì lấy email tài
        // khoản (bỏ email tạm .local). Email này chỉ dùng để GỬI MAIL CHO ĐƠN NÀY.
        //
        // Checkout KHÔNG còn gắn email vào tài khoản (gỡ 27/08/2026, thay cho bopcamping-kuhg).
        // Đổi email đăng nhập không được là tác dụng phụ của một hành động khác: khách gõ email
        // ở đây là để nhận mail xác nhận đơn, không phải để đổi cách mình đăng nhập.
        //
        // Bản cũ gắn cho tài khoản chỉ-có-SĐT, và chốt duy nhất là hasPlaceholderEmail() — tức
        // chỉ che cho người ĐÃ có email thật. Người CHƯA có, đúng nhóm mà tính năng sinh ra để
        // phục vụ, thì không được che gì: bác khách chỉ có SĐT đặt đồ hộ đứa cháu và điền email
        // của cháu để nó nhận mail, thế là email đăng nhập của bác thành email đứa cháu — lần
        // sau mã xác thực bay vào hộp thư của cháu. Đúng cảnh mục 5.3 checklist cảnh báo.
        //
        // Không ai bị kẹt vì bỏ: luồng đăng nhập đã có sẵn bước "Email (bắt buộc)" + OTP cho tài
        // khoản chỉ-có-SĐT (bopcamping-kuhg). Đó mới là chỗ đúng để gắn — khách đang chủ động
        // làm việc đó, và có OTP chứng minh họ mở được hộp thư.
        $customerEmail = $validated['email'] ?? null;
        $buyer = Auth::user();
        if (! $customerEmail) {
            $customerEmail = ($buyer && ! $buyer->hasPlaceholderEmail()) ? $buyer->email : null;
        }

        $base = [
            'user_id' => Auth::id(),
            'customer_name' => $validated['name'],
            'customer_phone' => $validated['phone'],
            'customer_email' => $customerEmail,
            'customer_address' => $validated['address'] ?? null,
            'province_code' => $validated['province_code'] ?? null,
            'ward_code' => $validated['ward_code'] ?? null,
            'street' => $validated['street'] ?? null,
            'note' => $validated['note'] ?? null,
            // Nằm trong $base nên đơn CHA và mọi đơn CON đều thừa hưởng (bopcamping-wtuv).
            'delivery_method' => $validated['delivery_method'] ?? 'self_pickup',
            // Nguồn đơn (bopcamping-wi6h): đọc từ cookie first-touch do CaptureAttribution ghi,
            // đã làm sạch trong AttributionService — KHÔNG nhận giá trị nguồn từ body request.
            ...$this->attribution->forOrder($request),
        ];

        // Combo còn bán → kiểm tồn + chọn cơ sở → tách đơn (nguồn chung với admin tạo hộ).
        try {
            $order = $this->placement->place($base, $itemLines, $comboLines, $chosenIds->first());
        } catch (\RuntimeException $e) {
            return back()->withErrors(['items' => $e->getMessage()])->withInput();
        }

        // Khuyến mãi (chỉ khách đăng nhập). Đơn cha (bopcamping-wtuv T3): áp trên TỔNG cha
        // rồi PHÂN BỔ xuống con ∝ tiền thuê; đơn thường: áp trực tiếp như cũ.
        if ($order->user_id) {
            $settings = PromotionSetting::current();
            $referralCode = $validated['referral_code'] ?? null;
            $voucherCodes = $validated['voucher_codes'] ?? [];

            if ($order->is_parent) {
                $order->loadMissing('children.items');
                // Voucher không giảm phần combo — gộp combo subtotal của các con (đơn cha không có món).
                $comboPart = (int) $order->children->flatMap(fn ($c) => $c->items)->whereNotNull('combo_id')->sum('subtotal');
                $this->applyPromotions($order, $referralCode, $voucherCodes, $settings, $comboPart);
                // Phân bổ discount cha xuống con ∝ tiền thuê (nguồn chung ở Order model).
                $parent = $order->fresh();
                $parent->allocateDiscountToChildren($parent->children()->get());
            } else {
                $this->applyPromotions($order, $referralCode, $voucherCodes, $settings);
            }
        }

        // Mail đều là ShouldQueue → gửi nền qua queue. Đơn gộp: 1 email cấp CHA liệt kê
        // từng đợt giao (bopcamping-wtuv T9); đơn thường: mail như cũ.
        if ($email = $order->notifiableEmail()) {
            Mail::to($email)->send(new OrderPlacedMail($order));
        }
        if ($admins = User::adminNotifyEmails()) {
            Mail::to($admins)->send(new NewOrderAdminMail($order));
        }
        app(TelegramNotifier::class)->send(
            '🛎 <b>Đơn mới '.e($order->code).'</b>'."\n"
            .e($order->customer_name).' · '.e($order->customer_phone)."\n"
            .'Thuê '.$order->start_date->format('d/m').' → '.$order->end_date->format('d/m')
            .' · '.number_format($order->total_price - $order->discount_total, 0, ',', '.').'đ'
        );

        return back()->with([
            'order_code' => $order->code,
            'order_name' => $validated['name'],
            'order_phone' => $validated['phone'],
            'order_pay' => $order->total_price + $order->deposit_total - $order->discount_total,
            'order_discount' => $order->discount_total,
            // Giá trị đơn cho GA4/pixel (purchase): tiền thuê phải thu (Order::rental_due — đơn
            // cha đã gộp Σ con + giảm giá phân bổ), KHÔNG gồm cọc (cọc hoàn lại).
            'order_value' => max(0, $order->rental_due),
            'order_items' => count($itemLines) + count($comboLines),
        ]);
    }

    /**
     * Tên món đầu tiên đặt buổi sáng/chiều (thuê 1 ngày) trong khi món đó đang tắt thuê
     * theo buổi; null = hợp lệ. Dòng nhiều ngày bỏ qua — server vốn bỏ buổi của chúng.
     */
    private function halfDayNotAllowed(array $itemLines, array $comboLines): ?string
    {
        $isHalf = fn (array $l) => in_array($l['session'] ?? null, ['morning', 'afternoon'], true)
            && $l['start'] === $l['end'];

        $productIds = collect($itemLines)->filter($isHalf)->pluck('product_id')->unique();
        if ($productIds->isNotEmpty()) {
            $name = Product::whereIn('id', $productIds)->where('allows_half_day', false)->value('name');
            if ($name !== null) {
                return $name;
            }
        }

        $comboIds = collect($comboLines)->filter($isHalf)->pluck('combo_id')->unique();
        if ($comboIds->isNotEmpty()) {
            return Combo::whereIn('id', $comboIds)->where('allows_half_day', false)->value('name');
        }

        return null;
    }

    /**
     * Áp khuyến mãi lên 1 đơn (referee + email bonus + voucher) + van an toàn trần %.
     * $comboPart: phần combo không được voucher giảm (đơn cha truyền gộp từ con).
     */
    private function applyPromotions(Order $order, ?string $referralCode, array $voucherCodes, PromotionSetting $settings, ?int $comboPart = null): void
    {
        $this->referrals->applyRefereeFirstOrderDiscount($order, $referralCode, $settings);
        $order->refresh();

        $this->emailBonus->applyFirstOrderDiscount($order, $settings);
        $order->refresh();

        $this->vouchers->apply($order, $voucherCodes, $settings, $comboPart);
        $order->refresh();

        // Van an toàn: tổng giảm không vượt trần % giá trị đơn / không vượt tổng thuê.
        $cap = (int) floor((int) $order->total_price * (float) $settings->max_discount_percent_per_order / 100);
        $clamped = min((int) $order->discount_total, $cap, (int) $order->total_price);
        if ($clamped !== (int) $order->discount_total) {
            $order->applyDiscountLines([
                ['source' => 'cap', 'amount' => $clamped - (int) $order->discount_total, 'percent' => true],
            ]);
        }
    }
}
