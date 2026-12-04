<?php

namespace App\Services;

use App\Models\Order;
use App\Models\SiteSetting;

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
    public function __construct(private RentalContractService $contracts) {}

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
                'fee_lines' => $feeLines,
                'total' => $total,
                'deposit' => $deposit,
                'pay_on_receive' => $total + $deposit,
            ],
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
