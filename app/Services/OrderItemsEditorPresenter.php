<?php

namespace App\Services;

use App\Models\Combo;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;

/**
 * Props cho trang "Sửa món" (bopcamping-3oky) — dùng chung admin và khách.
 *
 * Số còn cho thuê chỉ để HIỂN THỊ (giới hạn nút +); lúc lưu OrderItemsEditor kiểm lại chính xác.
 * Giá xem trước: món cũ theo giá đã chốt, món mới theo giá hiện tại + % giảm theo số ngày
 * của đơn — cùng công thức server sẽ tính, nên con số khách thấy khớp con số sau khi lưu.
 *
 * Thuê trải nghiệm (bopcamping-8v5k): `trials` = món trải nghiệm đang có (khách cũng thấy, chỉ
 * xem); `trial_products` = danh mục để admin chọn thêm — MỌI SP kể cả đang ẩn, chỉ gửi cho admin.
 */
class OrderItemsEditorPresenter
{
    public function __construct(
        private AvailabilityService $availability,
        private RentalPricingService $pricing,
    ) {}

    /** @return array<string,mixed> */
    public function props(Order $order, bool $forAdmin = false): array
    {
        $order->loadMissing('items.product', 'items.combo', 'serviceLocation');
        $location = $order->serviceLocation;
        $days = $order->days;
        $halfDay = $order->is_half_day && $days === 1;

        $trialItems = $order->items->filter(fn (OrderItem $i) => $i->is_trial);
        $loose = $order->items->whereNull('combo_id')->reject(fn (OrderItem $i) => $i->is_trial);
        $comboItems = $order->items->whereNotNull('combo_id');
        $haveProduct = $loose->groupBy('product_id')->map(fn ($g) => (int) $g->sum('quantity'));
        $instances = $comboItems->groupBy(fn (OrderItem $i) => $i->combo_id.'|'.($i->combo_group_uuid ?? 'item-'.$i->id));
        $haveCombo = $instances->groupBy(fn ($g) => (int) $g->first()->combo_id)->map->count();
        $haveTrial = $trialItems->groupBy('product_id')->map(fn ($g) => (int) $g->sum('quantity'));

        // Catalog: sản phẩm/combo đang cho thuê + những món đã có trong đơn (dù đã ẩn).
        // Admin: lấy MỌI SP — trải nghiệm chọn được cả SP đang ẩn.
        $products = Product::query()
            ->when(! $forAdmin, fn ($q) => $q->where(fn ($q) => $q->where('status', 'active')->orWhereIn('id', $haveProduct->keys())))
            ->with('category:id,name', 'serviceLocations')
            ->orderBy('name')
            ->get();
        $combos = Combo::where(fn ($q) => $q->where('is_active', true)->whereHas('items')->orWhereIn('id', $haveCombo->keys()))
            ->with('items.product.serviceLocations', 'serviceLocations')
            ->orderBy('name')
            ->get();

        $availP = $this->availability->availableQuantitiesFor($products, $order->start_date, $order->end_date, $location);
        $availC = $this->availability->comboQuantitiesFor($combos, $order->start_date, $order->end_date, $location);
        // "Còn cho thuê" đã TRỪ phần đơn này giữ nếu đơn đang giữ hàng (confirmed/renting) → cộng
        // lại cho chính nó; đơn pending chưa giữ gì nên không cộng. Gần đúng — server kiểm lại khi lưu.
        $holdsStock = in_array($order->status, Order::activeStatuses(), true);
        $held = fn (int $have): int => $holdsStock ? $have : 0;
        // Món thường + trải nghiệm cùng SP dùng chung kho: mỗi bên trừ phần bên kia đang có.
        $spare = fn (Product $p, int $mine, int $other): int => max(0, (int) ($availP[$p->id] ?? 0) + $held($mine + $other) - $other);

        $atLocation = fn (Product $p) => $location === null
            || $p->serviceLocations->contains('id', $location->id) || $p->serviceLocations->isEmpty();

        $productRows = $products
            ->filter(fn (Product $p) => $haveProduct->has($p->id) || ($p->status === 'active' && $atLocation($p)))
            ->map(function (Product $p) use ($haveProduct, $haveTrial, $loose, $days, $halfDay, $spare) {
                $have = (int) ($haveProduct[$p->id] ?? 0);
                $line = $loose->firstWhere('product_id', $p->id);
                // Giá 1 đơn vị cho cả khoảng: món cũ theo giá + % đã chốt, món mới theo giá hiện tại.
                $unit = $line
                    ? $this->unitNet((int) $line->price_per_day, $days, (float) $line->duration_discount_percent)
                    : $this->pricing->priceLine((int) $p->price_per_day, 1, $days, $halfDay ? (int) $p->early_return_discount_pct : 0)['net'];

                return [
                    'id' => $p->id,
                    'name' => $p->name,
                    'category' => $p->category?->name,
                    'unit_total' => $unit,
                    'deposit' => (int) $p->deposit,
                    'in_order' => $have,
                    'max' => $p->status === 'active' ? $spare($p, $have, (int) ($haveTrial[$p->id] ?? 0)) : $have,
                    'active' => $p->status === 'active',
                ];
            })->values();

        $comboRows = $combos
            ->filter(fn (Combo $c) => $haveCombo->has($c->id) || $location === null || in_array($location->id, $c->openLocationIds(), true))
            ->map(function (Combo $c) use ($haveCombo, $availC, $instances, $days, $halfDay, $held) {
                $have = (int) ($haveCombo[$c->id] ?? 0);
                $existing = $instances->first(fn ($g) => (int) $g->first()->combo_id === $c->id);
                $unit = $existing
                    ? (int) $existing->sum('subtotal')
                    : $this->pricing->priceLine((int) $c->combo_price, 1, $days, $halfDay ? (int) $c->early_return_discount_pct : 0)['net'];

                return [
                    'id' => $c->id,
                    'name' => $c->name,
                    'unit_total' => $unit,
                    'deposit' => $existing ? (int) $existing->sum('allocated_deposit') : (int) $c->deposit,
                    'in_order' => $have,
                    'max' => $c->is_active ? (int) ($availC[$c->id] ?? 0) + $held($have) : $have,
                    'active' => (bool) $c->is_active,
                    'contents' => $c->items->map(fn ($i) => ($i->product?->name ?? '(đã xoá)').' ×'.$i->quantity)->implode(', '),
                ];
            })->values();

        return [
            'order' => [
                'id' => $order->id,
                'code' => $order->code,
                'status' => $order->status,
                'start_date' => $order->start_date->format('d/m/Y'),
                'end_date' => $order->end_date->format('d/m/Y'),
                'days' => $days,
                'location' => $location?->name,
                'total_price' => (int) $order->total_price,
                'deposit_total' => (int) $order->deposit_total,
                'discount_total' => (int) $order->discount_total,
                'is_child' => (bool) $order->parent_id,
            ],
            'products' => $productRows,
            'combos' => $comboRows,
            'trials' => $trialItems->groupBy('product_id')->map(fn ($g) => [
                'product_id' => (int) $g->first()->product_id,
                'name' => $g->first()->product?->name ?? '(sản phẩm đã xoá)',
                'quantity' => (int) $g->sum('quantity'),
                'price' => (int) $g->first()->trial_price,
                'deposit' => (int) $g->first()->trial_deposit,
            ])->values(),
            'trial_products' => $forAdmin
                ? $products
                    ->filter(fn (Product $p) => $haveTrial->has($p->id) || $atLocation($p))
                    ->map(fn (Product $p) => [
                        'id' => $p->id,
                        'name' => $p->name,
                        'category' => $p->category?->name,
                        'deposit' => (int) $p->deposit,
                        'max' => $spare($p, (int) ($haveTrial[$p->id] ?? 0), (int) ($haveProduct[$p->id] ?? 0)),
                        'active' => $p->status === 'active',
                    ])->values()
                : [],
            'can_edit_trials' => $forAdmin,
        ];
    }

    private function unitNet(int $perDay, int $days, float $percent): int
    {
        return (int) round($perDay * $days * (1 - $percent / 100));
    }
}
