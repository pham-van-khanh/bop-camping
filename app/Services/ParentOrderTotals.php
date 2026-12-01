<?php

namespace App\Services;

use App\Models\Order;
use App\Models\PromotionSetting;

/**
 * Tính lại tổng/cọc/giảm giá của đơn CHA sau khi một đơn con thay đổi (bopcamping-wtuv T4/T7).
 *
 * Gọi sau khi 1 con huỷ/khôi phục, đổi lịch, hoặc sửa món (bopcamping-3oky). Tách khỏi
 * Admin\OrderController để luồng khách tự sửa đơn dùng chung — một nguồn chân lý.
 */
class ParentOrderTotals
{
    /**
     * Tính lại tổng + voucher của cha trên các con CÒN active rồi phân bổ lại. Voucher % scale
     * theo tổng mới, tiền cố định giữ, áp lại trần % (van an toàn).
     * Bất biến: Σ discount con active === discount cha.
     */
    public function recompute(?Order $parent): void
    {
        if (! $parent) {
            return;
        }
        $parent->load('children');
        $active = $parent->children->reject(fn (Order $c) => $c->status === 'cancelled')->values();
        $newTotal = (int) $active->sum('total_price');
        $oldTotal = (int) $parent->total_price;

        $maxPercent = (float) PromotionSetting::current()->max_discount_percent_per_order;
        $cap = (int) floor($newTotal * $maxPercent / 100);

        // Tính lại discount cha: bỏ dòng cap cũ, scale dòng % theo tổng mới, giữ dòng cố định, kẹp.
        $breakdown = $parent->discount_breakdown ?? [];
        $lines = [];
        foreach ($breakdown as $line) {
            if (($line['source'] ?? null) === 'cap') {
                continue;
            }
            if (! empty($line['percent'])) {
                $line['amount'] = $oldTotal > 0 ? (int) round((int) $line['amount'] * $newTotal / $oldTotal) : 0;
            }
            $lines[] = $line;
        }
        $preCap = (int) array_sum(array_column($lines, 'amount'));
        $discountTotal = max(0, min($preCap, $cap, $newTotal));
        if ($lines && $discountTotal !== $preCap) {
            $lines[] = ['source' => 'cap', 'amount' => $discountTotal - $preCap, 'percent' => true];
        }

        $parent->update([
            'total_price' => $newTotal,
            'deposit_total' => (int) $active->sum('deposit_total'),
            'discount_total' => $discountTotal,
            'discount_breakdown' => $lines ?: null,
            // Envelope ngày của cha bám theo các con còn active (đổi lịch con / huỷ con).
            ...($active->isNotEmpty() ? [
                'start_date' => $active->min('start_date'),
                'end_date' => $active->max('end_date'),
            ] : []),
        ]);

        // Phân bổ lại xuống con active ∝ tiền thuê (nguồn chung ở Order model); con huỷ → 0.
        $parent->allocateDiscountToChildren($active);
        foreach ($parent->children->where('status', 'cancelled') as $c) {
            $c->update(['discount_total' => 0, 'discount_breakdown' => null]);
        }
    }
}
