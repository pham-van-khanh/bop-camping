<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\SiteSetting;
use App\Support\VietnameseMoneyWords;
use Illuminate\Support\Collection;

/**
 * Dựng dữ liệu HỢP ĐỒNG THUÊ THIẾT BỊ từ 1 đơn (bopcamping-45ga) — nguồn duy nhất cho mọi
 * con số in trên hợp đồng; view chỉ việc in ra, không tự tính.
 *
 * Quy ước (chủ shop chốt 02/12/2026):
 *  - Điều 1: SP lẻ 1 dòng; combo 1 dòng với giá combo. Đơn theo buổi in đơn giá /buổi.
 *    Cột bồi thường in nguyên câu chữ của mẫu (chưa có giá trị từng SP).
 *  - Phụ lục A/B: combo TÁCH ra từng món (kiểm đồ là kiểm từng món), gộp theo SP.
 *  - Mỗi đơn CON 1 hợp đồng — đơn cha là vỏ gom, không có món (caller chặn).
 *
 * Tiền (Điều 3) khớp đúng số admin đang thu, chỉ trình bày lại:
 *  - Tổng theo bảng = Σ đơn giá × SL × số ngày (giá gốc, chưa giảm thuê dài ngày).
 *  - Giảm giá = tổng theo bảng − (total_price − discount_total): gồm cả giảm thuê dài
 *    ngày lẫn voucher/giới thiệu.
 *  - Phụ phí = extraFeeLines() (phí giao, ngoài giờ…), tổng = fee_due.
 *  - Tổng thanh toán = tiền thuê sau giảm + phụ phí (= rental_due của đơn).
 */
class RentalContractService
{
    /** @return array<string, mixed> */
    public function build(Order $order): array
    {
        $order->loadMissing(['items.product', 'items.combo', 'serviceLocation']);

        $settings = SiteSetting::current();
        $halfDay = (bool) $order->is_half_day;
        $items = $order->items->sortBy('id')->values();

        $rows = $this->rentalRows($items, $halfDay);

        $afterDiscount = max(0, (int) $order->total_price - (int) $order->discount_total);
        // Bảng giá gốc không thể thấp hơn số khách thực trả (dữ liệu cũ/sửa tay): kẹp để
        // phép tính trên giấy luôn khớp "tổng − giảm = sau giảm".
        $gross = max($afterDiscount, (int) collect($rows)->sum('line_total'));
        $feeLines = $order->extraFeeLines();
        $feeTotal = (int) $order->fee_due;
        $total = $afterDiscount + $feeTotal;
        $place = $this->handoverPlace($order);

        return [
            'number' => $order->code.'/HĐTTB',
            'order_id' => $order->id,
            'code' => $order->code,
            'year' => $order->start_date->year,
            'place' => $place,
            'lessor' => [
                'business_name' => $settings->contract_business_name,
                'representative' => $settings->contract_representative,
                'representative_title' => $settings->contract_representative_title,
                'business_code' => $settings->contract_business_code,
                'address' => $settings->contract_address,
                'phone' => $settings->contract_phone,
                'email' => $settings->contract_email,
            ],
            // KHÔNG in tên khách (chủ shop 02/12/2026): khách tự ghi họ tên lúc ký.
            'customer' => [
                'phone' => $order->customer_phone,
                'address' => $order->customer_address,
            ],
            'is_half_day' => $halfDay,
            'unit_label' => $halfDay ? 'buổi' : 'ngày',
            'rows' => $rows,
            'pickup' => [
                'time' => $order->confirmed_pickup_time ?: $order->requested_pickup_time,
                'date' => $order->start_date->format('d/m/Y'),
            ],
            'return' => [
                'time' => $order->confirmed_return_time ?: $order->requested_return_time,
                'date' => $order->end_date->format('d/m/Y'),
            ],
            'days' => $order->days,
            'session_label' => match ($order->session) {
                'morning' => 'buổi sáng',
                'afternoon' => 'buổi chiều',
                default => null,
            },
            'money' => [
                'gross' => $gross,
                'discount' => $gross - $afterDiscount,
                'after_discount' => $afterDiscount,
                'fee_lines' => $feeLines,
                'fee_total' => $feeTotal,
                'total' => $total,
                'total_words' => VietnameseMoneyWords::format($total),
                'deposit' => (int) $order->deposit_total,
                // Phụ lục B "Tiền đặt cọc đã thu": số đã thu thật nếu đã đánh dấu, không thì số cọc thoả thuận.
                'deposit_collected' => $order->depositPaid() ? $order->depositPaidAmount() : (int) $order->deposit_total,
            ],
            'handover' => $this->handoverRows($items),
            'missing' => $this->missingInfo($settings, $items),
        ];
    }

    /**
     * Thông tin CÒN THIẾU để hợp đồng in đủ — trang in hiện cảnh báo (chỉ trên màn hình,
     * không in ra) kèm link sửa, để admin bổ sung trước khi in thay vì phát hiện trên giấy.
     *
     * @param  Collection<int, OrderItem>  $items
     * @return array{lessor: list<string>, products: list<array{id: int, name: string}>}
     */
    private function missingInfo(SiteSetting $settings, Collection $items): array
    {
        $lessorLabels = [
            'contract_business_name' => 'tên hộ kinh doanh',
            'contract_representative' => 'người đại diện',
            'contract_business_code' => 'mã số hộ kinh doanh',
            'contract_address' => 'địa chỉ',
            'contract_phone' => 'điện thoại',
        ];

        return [
            'lessor' => collect($lessorLabels)
                ->filter(fn (string $label, string $column) => blank($settings->{$column}))
                ->values()
                ->all(),
            'products' => $items
                ->pluck('product')
                ->filter()
                ->unique('id')
                ->filter(fn ($p) => $p->handoverPartLines() === [])
                ->map(fn ($p) => ['id' => $p->id, 'name' => $p->name])
                ->values()
                ->all(),
        ];
    }

    /**
     * Bảng Điều 1. SP lẻ gộp theo product_id; combo gộp theo combo_id (SL = số bộ).
     *
     * Đơn giá: nhiều ngày/cả ngày → giá gốc /ngày (giảm thuê dài ngày nằm ở dòng "Mức giảm
     * giá"); theo buổi → giá THẬT của 1 buổi (đã áp ưu đãi trả sớm), vì "giá/ngày" không
     * có nghĩa với khách thuê nửa ngày.
     *
     * @param  Collection<int, OrderItem>  $items
     * @return list<array<string, mixed>>
     */
    private function rentalRows(Collection $items, bool $halfDay): array
    {
        $rows = [];
        $groups = $items->whereNotNull('combo_group_uuid')->groupBy('combo_group_uuid');

        // Duyệt theo thứ tự món trong đơn để bảng hợp đồng giống màn admin.
        foreach ($items as $item) {
            // Thuê trải nghiệm (bopcamping-8v5k): dòng riêng, thành tiền = giá cả đợt admin đặt;
            // đơn giá/ngày suy ra từ đó để khớp cột "Đơn giá thuê/ngày".
            if ($item->is_trial) {
                $key = 't'.$item->product_id;
                $rows[$key] ??= [
                    'name' => ($item->product?->name ?? '(sản phẩm đã xoá)').' (thuê trải nghiệm)',
                    'is_combo' => false,
                    'quantity' => 0,
                    'line_total' => 0,
                    'unit_price' => (int) round((int) $item->trial_price / max(1, (int) $item->days)),
                ];
                $rows[$key]['quantity'] += (int) $item->quantity;
                $rows[$key]['line_total'] += (int) $item->subtotal;

                continue;
            }

            if ($item->combo_group_uuid === null) {
                $key = 'p'.$item->product_id;
                $line = $halfDay
                    ? (int) $item->subtotal
                    : (int) $item->price_per_day * (int) $item->quantity * (int) $item->days;

                $rows[$key] ??= [
                    'name' => $item->product?->name ?? '(sản phẩm đã xoá)',
                    'is_combo' => false,
                    'quantity' => 0,
                    'line_total' => 0,
                    'unit_price' => (int) $item->price_per_day,
                ];
                $rows[$key]['quantity'] += (int) $item->quantity;
                $rows[$key]['line_total'] += $line;

                continue;
            }

            // Mỗi bộ combo (1 group uuid) chỉ tính 1 lần — ở món đầu tiên của bộ.
            $group = $groups->pull($item->combo_group_uuid);
            if ($group === null) {
                continue;
            }

            $key = 'c'.($item->combo_id ?? $item->combo_group_uuid);
            // Giá 1 bộ/ngày = tổng phần giá đã phân bổ cho từng món (= giá combo lúc đặt).
            $perDay = (int) $group->sum(fn (OrderItem $i) => $i->allocated_price ?? (int) $i->price_per_day * (int) $i->quantity);
            $line = $halfDay ? (int) $group->sum('subtotal') : $perDay * (int) $item->days;

            $rows[$key] ??= [
                'name' => $item->combo?->name ?? 'Combo (đã xoá)',
                'is_combo' => true,
                'quantity' => 0,
                'line_total' => 0,
                'unit_price' => $perDay,
            ];
            $rows[$key]['quantity'] += 1;
            $rows[$key]['line_total'] += $line;
        }

        return collect($rows)
            ->map(function (array $row) use ($halfDay) {
                if ($halfDay) {
                    // 1 buổi = 1 "ngày" thuê: đơn giá suy từ thành tiền thật của dòng.
                    $row['unit_price'] = (int) round($row['line_total'] / max(1, $row['quantity']));
                }

                return $row;
            })
            ->values()
            ->all();
    }

    /**
     * Phụ lục A/B: từng món THẬT phải kiểm (combo tách món), gộp theo SP, kèm thành phần
     * bàn giao admin khai ở trang sản phẩm.
     *
     * @param  Collection<int, OrderItem>  $items
     * @return list<array{name: string, quantity: int, parts: list<string>}>
     */
    private function handoverRows(Collection $items): array
    {
        return $items
            ->groupBy('product_id')
            ->map(fn (Collection $group) => [
                'name' => $group->first()->product?->name ?? '(sản phẩm đã xoá)',
                'quantity' => (int) $group->sum('quantity'),
                'parts' => $group->first()->product?->handoverPartLines() ?? [],
            ])
            ->values()
            ->all();
    }

    /**
     * Nơi giao/nhận đồ = nơi ký: khách chọn giao tận nơi → địa chỉ khách hẹn; còn lại → kho.
     */
    private function handoverPlace(Order $order): ?string
    {
        if ($order->delivery_method === 'ship' && filled($order->customer_address)) {
            return $order->customer_address;
        }

        $store = $order->serviceLocation;
        if (! $store) {
            return null; // in dòng chấm — KHÔNG lấy địa chỉ nhà khách khi khách tự tới kho
        }

        return filled($store->address) ? $store->address : trim($store->name.($store->area ? ', '.$store->area : ''));
    }
}
