<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Voucher;
use Illuminate\Support\Collection;

/**
 * Tách dòng "Giảm giá" của PHIẾU THUÊ thành từng khoản kèm mức % (nếu khoản đó giảm theo %).
 *
 * KHÔNG tính lại tiền: tổng các dòng luôn bằng đúng số giảm mà InvoiceService đã có. Chỉ in %
 * khi chắc chắn; không chắc (đơn cũ, giảm tiền cố định…) thì để nhãn trơn, vì con số sai trên
 * phiếu gửi khách tệ hơn là không có.
 *
 * Giảm thuê dài ngày và ưu đãi của đơn là HAI dòng: ưu đãi tính trên giá đã giảm dài ngày,
 * nên 10% và 5% không cộng thành 15% được.
 */
class InvoiceDiscountLines
{
    /**
     * @param  Order  $order  đơn thường hoặc đơn cha (nguồn ưu đãi nằm ở đây)
     * @param  Collection<int, Order>  $parts  các đơn có món thật (các đợt, hoặc chính $order)
     * @param  int  $discount  tổng giảm in trên phiếu
     * @return list<array{label: string, amount: int}>
     */
    public function build(Order $order, Collection $parts, int $discount): array
    {
        if ($discount <= 0) {
            return [];
        }

        $orderLevel = (int) $parts->sum('discount_total');
        $duration = $discount - $orderLevel;
        if ($duration < 0) {
            return [['label' => 'Giảm giá', 'amount' => $discount]]; // dữ liệu cũ/sửa tay
        }

        $lines = [];
        if ($duration > 0) {
            $lines[] = ['name' => 'Giảm thuê dài ngày', 'rate' => $this->durationRate($parts), 'amount' => $duration];
        }
        if ($orderLevel > 0) {
            array_push($lines, ...$this->orderLines($order, $parts, $orderLevel));
        }

        $single = count($lines) === 1;

        return array_map(fn (array $l) => [
            'label' => ($single ? 'Giảm giá' : $l['name']).($l['rate'] !== null ? " ({$l['rate']})" : ''),
            'amount' => $l['amount'],
        ], $lines);
    }

    /** Bậc giảm dài ngày: "10%" khi mọi món cùng mức, "5%, 10% tuỳ món" khi khác nhau. */
    private function durationRate(Collection $parts): ?string
    {
        $rates = $parts->flatMap(fn (Order $o) => $o->items)
            ->filter(fn (OrderItem $i) => (int) $i->subtotal > 0)
            ->map(fn (OrderItem $i) => (float) $i->duration_discount_percent)
            ->unique()->sort()->values();
        $positive = $rates->filter(fn (float $r) => $r > 0);
        if ($positive->isEmpty()) {
            return null;
        }

        return $positive->map(fn (float $r) => $this->format($r))->implode(', ')
            .($rates->count() > 1 ? ' tuỳ món' : '');
    }

    /**
     * @param  Collection<int, Order>  $parts
     * @return list<array{name: string, rate: ?string, amount: int}>
     */
    private function orderLines(Order $order, Collection $parts, int $amount): array
    {
        $all = collect($order->discount_breakdown ?? [])->filter(fn (array $l) => (int) $l['amount'] !== 0);
        [$percent, $fixed] = $all->where('source', '!=', 'cap')->partition(fn (array $l) => ! empty($l['percent']));

        if ($fixed->isEmpty()) {
            return [['name' => 'Ưu đãi', 'rate' => $this->orderRate($percent, $parts, $amount), 'amount' => $amount]];
        }

        $percentAmount = (int) $percent->sum('amount');
        // Bị kẹp trần (hoặc số liệu lệch) thì không biết phần nào bị cắt → một dòng, không ghi %.
        if ($percent->isEmpty() || $percentAmount + (int) $fixed->sum('amount') !== $amount) {
            return [['name' => 'Ưu đãi', 'rate' => null, 'amount' => $amount]];
        }

        return [
            ['name' => 'Ưu đãi', 'rate' => $this->orderRate($percent, $parts, $percentAmount), 'amount' => $percentAmount],
            ['name' => 'Giảm thêm', 'rate' => null, 'amount' => (int) $fixed->sum('amount')],
        ];
    }

    /**
     * Mức % thật của phần ưu đãi. Các dòng % cùng tính trên tiền thuê nên suy ngược từ số tiền
     * được — đúng cả khi cộng nhiều ưu đãi lẫn khi bị kẹp trần. Mức nào cũng phải tính lại ra
     * đúng số tiền mới được in.
     */
    private function orderRate(Collection $percent, Collection $parts, int $amount): ?string
    {
        $base = (int) $parts->sum('total_price');
        if ($percent->isEmpty() || $base <= 0) {
            return null;
        }

        $tolerance = $percent->count() + 1; // mỗi dòng làm tròn lệch tối đa 1đ, đổi lịch thêm 1đ
        $matches = fn (float $rate, int $on): bool => abs($on * $rate / 100 - $amount) <= $tolerance;

        if ($percent->count() === 1) {
            $only = $percent->first();
            if (isset($only['rate']) && $matches((float) $only['rate'], $base)) {
                return $this->format((float) $only['rate']);
            }

            // Voucher thường không giảm phần combo (AC-8, xem VoucherService::apply): in mức của
            // voucher chứ không in mức trung bình cả đơn, vì khách biết voucher của họ là 10%.
            $voucherRate = $this->regularOnlyVoucherRate($only);
            $regular = (int) $parts->flatMap(fn (Order $o) => $o->items)->whereNull('combo_id')->sum('subtotal');
            if ($voucherRate !== null && $regular < $base && $matches($voucherRate, $regular)) {
                return $this->format($voucherRate).' tuỳ món';
            }
        }

        $derived = round($amount / $base * 100, 1);

        return $derived > 0 && $matches($derived, $base) ? $this->format($derived) : null;
    }

    /** @param  array<string, mixed>  $line */
    private function regularOnlyVoucherRate(array $line): ?float
    {
        if (($line['source'] ?? null) !== 'voucher' || empty($line['code'])) {
            return null;
        }
        $voucher = Voucher::where('code', $line['code'])
            ->where('type', 'percent')->where('applicable_to_combos', false)->first();

        return $voucher ? (float) $voucher->value : null;
    }

    private function format(float $rate): string
    {
        return rtrim(rtrim(number_format($rate, 2, ',', ''), '0'), ',').'%';
    }
}
