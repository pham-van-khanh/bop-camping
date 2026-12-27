<?php

namespace App\Services;

use App\Models\Order;
use App\Models\SiteSetting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Dựng dữ liệu PHIẾU THUÊ gửi khách (ảnh PNG/PDF) cho 1 đơn.
 *
 * KHÔNG tự tính tiền: mọi số lấy từ RentalContractService (nguồn duy nhất của hợp đồng) nên
 * phiếu và hợp đồng không bao giờ lệch nhau. Việc của service này chỉ là gộp.
 *
 * Quy ước (chủ shop chốt 04/12/2026):
 *  - Đơn thường: 1 nhóm món. Đơn gộp (cha): MỘT phiếu duy nhất, món nhóm theo từng đợt,
 *    tiền cộng dồn các đợt chưa huỷ.
 *  - "Thanh toán khi nhận" = tổng tiền thuê (đã trừ ưu đãi, đã cộng phụ phí) + tiền cọc.
 */
class InvoiceService
{
    public function __construct(
        private RentalContractService $contracts,
        private PaymentQrService $paymentQr,
        private InvoiceDiscountLines $discountLines,
    ) {}

    /** @return array<string, mixed> */
    public function build(Order $order): array
    {
        $order->loadMissing('serviceLocation');

        $parts = $order->is_parent
            ? $order->children()->where('status', '!=', 'cancelled')->get()
            : collect([$order]);

        $built = $parts->values()->map(fn (Order $o) => ['order' => $o, 'c' => $this->contracts->build($o)]);

        $gross = (int) $built->sum(fn ($b) => $b['c']['money']['gross']);
        $discount = (int) $built->sum(fn ($b) => $b['c']['money']['discount']);
        $feeLines = $built->flatMap(fn ($b) => $b['c']['money']['fee_lines'])->values()->all();
        $feeTotal = (int) $built->sum(fn ($b) => $b['c']['money']['fee_total']);
        $deposit = (int) $built->sum(fn ($b) => $b['c']['money']['deposit']);
        $total = $gross - $discount + $feeTotal;

        $multi = $order->is_parent && $built->count() > 1;

        return [
            'code' => $order->code,
            'phone' => $this->shopPhone(),
            'customer' => [
                'name' => $order->customer_name,
                'phone' => $order->customer_phone,
            ],
            // "Địa chỉ nhận": giao tận nơi → địa chỉ khách hẹn; khách tự tới → kho/điểm nhận.
            'place_label' => $order->delivery_method === 'ship' ? 'Địa chỉ nhận' : 'Nhận tại',
            'place' => $built->first()['c']['place'] ?? $order->customer_address,
            'pickup' => $order->start_date->format('d/m/Y'),
            'return' => $order->end_date->format('d/m/Y'),
            'groups' => $built->map(fn ($b, int $i) => [
                'title' => $multi
                    ? 'Đợt '.($i + 1).' · '.$b['order']->start_date->format('d/m').' → '.$b['order']->end_date->format('d/m')
                    : null,
                'unit_label' => $b['c']['unit_label'],
                'days' => $b['c']['days'],
                'rows' => $b['c']['rows'],
            ])->values()->all(),
            'money' => [
                'gross' => $gross,
                'discount' => $discount,
                'discount_lines' => $this->discountLines->build($order, $parts, $discount),
                'fee_lines' => $feeLines,
                'total' => $total,
                'deposit' => $deposit,
                'pay_on_receive' => $total + $deposit,
            ],
        ];
    }

    /**
     * QR chuyển khoản tuỳ chọn trên phiếu (admin bật/tắt ở trang phiếu). Null khi đơn không có
     * QR theo luật của PaymentQrService (đơn gộp, đã huỷ, hết nợ, thiếu cấu hình tài khoản).
     *
     * Ảnh được NHÚNG dạng data URI: ảnh QR nằm ở miền SePay không có CORS nên html-to-image
     * không chụp được → PNG tải về sẽ mất QR. Tải ảnh phía server (cùng URL trình duyệt vẫn
     * gọi ở chi tiết đơn, không thêm dữ liệu nào đi ra ngoài). Tải lỗi → rơi về URL gốc để
     * phiếu in/xem vẫn có QR, chỉ riêng PNG có thể thiếu.
     *
     * @return array{src: string, amount: int, content: string, bank: ?string, account: ?string, holder: ?string}|null
     */
    public function qr(Order $order): ?array
    {
        $qr = $this->paymentQr->payloadFor($order, forAdmin: true);
        if ($qr === null) {
            return null;
        }

        $src = $qr['url'];
        try {
            $res = Http::timeout(10)->retry(2, 300, throw: false)->get($qr['url']);
            $type = (string) $res->header('Content-Type');
            if ($res->successful() && str_starts_with($type, 'image/')) {
                $src = 'data:'.explode(';', $type)[0].';base64,'.base64_encode($res->body());
            }
            if (! str_starts_with($src, 'data:')) {
                Log::warning('Phiếu thuê: không nhúng được ảnh QR', ['status' => $res->status(), 'type' => $type]);
            }
        } catch (Throwable $e) {
            // giữ URL gốc — ảnh PNG sẽ thiếu QR, trang phiếu cảnh báo admin
            Log::warning('Phiếu thuê: lỗi tải ảnh QR', ['error' => $e->getMessage()]);
        }

        return [
            'src' => $src,
            'amount' => $qr['amount'],
            'content' => $qr['content'],
            'bank' => $qr['bank'],
            'account' => $qr['account'],
            'holder' => $qr['holder'],
        ];
    }

    /** Số liên hệ hiện trên web (nút Zalo nổi) — cùng nguồn SiteSetting::ZALO_FLOAT_URL. */
    public function shopPhone(): string
    {
        $digits = preg_replace('/\D+/', '', basename(SiteSetting::ZALO_FLOAT_URL)) ?? '';

        return strlen($digits) === 10
            ? substr($digits, 0, 4).' '.substr($digits, 4, 3).' '.substr($digits, 7)
            : $digits;
    }
}
