<?php

namespace App\Services;

use App\Models\Order;
use App\Models\PromotionSetting;
use RuntimeException;

/**
 * Admin tự thêm/gỡ ƯU ĐÃI (% hoặc số tiền) vào 1 đơn đã tạo — dòng `source = 'admin'` trong
 * discount_breakdown, hiện ở mục "Ưu đãi đã dùng".
 *
 * Bất biến giữ nguyên như chỗ khác: Σ breakdown.amount === discount_total, giảm không vượt
 * tổng tiền thuê và không vượt trần % mỗi đơn (PromotionSetting — van an toàn). Vượt trần thì
 * kẹp lại bằng dòng `cap` ÂM, y như khi sửa món/đổi lịch (rescaleDiscount) sẽ làm — nên số
 * admin thấy ở đây không đổi lén ở lần sửa đơn sau.
 *
 * Dòng % mang cờ `percent = true` (kèm `rate`) → khi đổi số ngày/món, hệ thống tự scale theo
 * tổng mới; dòng số tiền giữ nguyên.
 *
 * Đơn gộp (cha): giảm tính trên tổng cả cụm rồi phân bổ xuống các đợt ∝ tiền thuê (cùng hàm
 * allocateDiscountToChildren như checkout). Đơn con trong cụm không sửa riêng.
 */
class AdminDiscountService
{
    public const MODES = ['percent', 'amount'];

    /** @return string thông báo kết quả (có nhắc nếu bị kẹp trần) */
    public function add(Order $order, string $mode, float $value, string $note): string
    {
        $this->guard($order);

        $base = (int) $order->total_price;
        $amount = $mode === 'percent' ? (int) round($base * $value / 100) : (int) round($value);
        if ($amount <= 0) {
            throw new RuntimeException('Ưu đãi phải lớn hơn 0đ.');
        }

        $line = ['source' => 'admin', 'amount' => $amount, 'percent' => $mode === 'percent', 'note' => $note];
        if ($mode === 'percent') {
            $line['rate'] = $value;
        }

        $before = (int) $order->discount_total;
        $this->save($order, [...($order->discount_breakdown ?? $this->legacyLines($order)), $line]);

        $applied = (int) $order->discount_total - $before;
        $clamped = $applied < $amount;

        return $clamped
            ? 'Đã thêm ưu đãi nhưng bị kẹp ở trần giảm giá/đơn — thực giảm thêm '.number_format($applied, 0, ',', '.').'đ.'
            : 'Đã thêm ưu đãi −'.number_format($amount, 0, ',', '.').'đ.';
    }

    /** Gỡ 1 dòng ưu đãi admin theo vị trí trong breakdown. Voucher/giới thiệu không gỡ ở đây. */
    public function remove(Order $order, int $index): void
    {
        $this->guard($order);

        $lines = $order->discount_breakdown ?? [];
        if (($lines[$index]['source'] ?? null) !== 'admin') {
            throw new RuntimeException('Chỉ gỡ được ưu đãi do admin thêm.');
        }
        unset($lines[$index]);

        $this->save($order, array_values($lines));
    }

    private function guard(Order $order): void
    {
        if ($order->parent_id !== null) {
            throw new RuntimeException('Đơn này nằm trong đơn gộp — thêm ưu đãi ở đơn gộp (cha) để chia đều các đợt.');
        }
        if ($order->status === 'cancelled') {
            throw new RuntimeException('Đơn đã huỷ — không thêm ưu đãi.');
        }
    }

    /** Đơn cũ không có breakdown: giữ số giảm hiện có làm 1 dòng cố định để bất biến không vỡ. */
    private function legacyLines(Order $order): array
    {
        return (int) $order->discount_total > 0
            ? [['source' => 'legacy', 'amount' => (int) $order->discount_total, 'percent' => false]]
            : [];
    }

    /** Ghi lại breakdown: bỏ dòng cap cũ, kẹp theo tổng + trần, rồi phân bổ xuống con nếu là đơn gộp. */
    private function save(Order $order, array $lines): void
    {
        $lines = array_values(array_filter($lines, fn (array $l) => ($l['source'] ?? null) !== 'cap'));

        $total = (int) $order->total_price;
        $cap = (int) floor($total * (float) PromotionSetting::current()->max_discount_percent_per_order / 100);
        $preCap = (int) array_sum(array_column($lines, 'amount'));
        $clamped = max(0, min($preCap, $cap, $total));
        if ($clamped !== $preCap) {
            $lines[] = ['source' => 'cap', 'amount' => $clamped - $preCap, 'percent' => true];
        }

        $order->update([
            'discount_total' => $clamped,
            'discount_breakdown' => $lines ?: null,
        ]);

        if ($order->is_parent) {
            $order->allocateDiscountToChildren(
                $order->children()->where('status', '!=', 'cancelled')->get()
            );
        }
    }
}
