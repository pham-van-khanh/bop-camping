<?php

namespace App\Services;

use App\Models\Combo;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\PromotionSetting;
use App\Models\Voucher;
use App\Services\Promotion\VoucherService;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Sửa món của một đơn đã đặt (bopcamping-3oky) — MỘT chỗ duy nhất cho cả admin lẫn khách.
 *
 * Caller gửi trạng thái CUỐI mong muốn (sản phẩm lẻ → SL, combo → số suất). Service so với
 * hiện tại rồi thêm / đổi SL / bỏ món, kiểm tồn kho, tính lại tiền thuê, cọc và giảm giá.
 * Luật chi tiết: artifacts/plan_sua_don_hang.md.
 *
 *  - Món cũ GIỮ giá đã chốt lúc đặt (price_per_day / allocated_price + % giảm đã lưu).
 *  - Món/combo mới lấy giá hiện tại qua RentalPricingService (nguồn chân lý).
 *  - Tồn kho qua AvailabilityService, loại chính đơn này; chỉ kiểm món có nhu cầu TĂNG.
 *  - Món THUÊ TRẢI NGHIỆM (bopcamping-8v5k, chỉ admin): SP bất kỳ kể cả đang ẩn, giá CẢ ĐỢT
 *    + cọc cho 1 món do admin đặt (mặc định 0đ / cọc SP). Vẫn giữ kho như món thường, nhưng
 *    KHÔNG tính vào nền voucher/trần giảm — giá đó là giá chốt riêng.
 *
 * Lỗi nghiệp vụ ném RuntimeException với câu hiển thị được cho người dùng.
 */
class OrderItemsEditor
{
    /** Khách chỉ sửa được đơn chưa xác nhận. */
    public const CUSTOMER_EDITABLE = ['pending'];

    /** Admin sửa được đơn chưa giao — cùng luật với đổi lịch (changeDates). */
    public const ADMIN_EDITABLE = ['pending', 'confirmed'];

    public function __construct(
        private AvailabilityService $availability,
        private RentalPricingService $pricing,
        private ComboPricingService $comboPricing,
        private VoucherService $vouchers,
        private ParentOrderTotals $parentTotals,
    ) {}

    /**
     * Đơn này có sửa món được không với tập trạng thái cho phép — dùng cho UI ẩn/hiện nút.
     *
     * @param  array<int,string>  $allowedStatuses
     */
    public static function canEdit(Order $order, array $allowedStatuses): bool
    {
        return ! $order->is_parent && in_array($order->status, $allowedStatuses, true);
    }

    /** Khách tự sửa được: đơn chưa xác nhận và ngày nhận chưa qua. (Quyền sở hữu kiểm ở controller.) */
    public static function customerCanEdit(Order $order): bool
    {
        return self::canEdit($order, self::CUSTOMER_EDITABLE)
            && $order->start_date->greaterThanOrEqualTo(today());
    }

    /**
     * @param  array<int,array{product_id:int,quantity:int}>  $itemLines  SL cuối của từng sản phẩm lẻ
     * @param  array<int,array{combo_id:int,quantity:int}>  $comboLines  số suất cuối của từng combo
     * @param  array<int,string>  $allowedStatuses
     * @param  array<int,array{product_id:int,quantity:int,price:int,deposit:int}>|null  $trialLines  món thuê trải nghiệm (chỉ admin); null = không đụng tới
     * @return array<int,string> danh sách thay đổi, dạng câu ngắn ("+2 Lều 4P", "Bếp gas: 1 → 3").
     *                           Rỗng = không có gì thay đổi (không ghi gì).
     *
     * @throws RuntimeException
     */
    public function edit(Order $order, array $itemLines, array $comboLines, array $allowedStatuses, ?array $trialLines = null): array
    {
        if ($order->is_parent) {
            throw new RuntimeException('Đơn gộp: sửa món trên từng đợt (đơn con).');
        }

        $wantItems = $this->sumBy($itemLines, 'product_id');
        $wantCombos = $this->sumBy($comboLines, 'combo_id');
        if (array_sum($wantItems) + array_sum($wantCombos) <= 0) {
            throw new RuntimeException('Đơn phải còn ít nhất 1 món. Muốn bỏ hết thì huỷ đơn.');
        }

        $wantTrials = $trialLines === null ? null : $this->trialsBy($trialLines);

        $changes = DB::transaction(function () use ($order, $wantItems, $wantCombos, $wantTrials, $allowedStatuses) {
            // Khoá đơn + đọc lại trạng thái: admin vừa bấm xác nhận thì khách không sửa lọt.
            $locked = Order::whereKey($order->id)->lockForUpdate()->first();
            if (! $locked || ! in_array($locked->status, $allowedStatuses, true)) {
                throw new RuntimeException('Đơn này đã được xác nhận hoặc đã đổi trạng thái — không sửa món được nữa.');
            }
            $locked->load('items.product', 'serviceLocation');

            return $this->apply($locked, $wantItems, $wantCombos, $wantTrials);
        });

        if ($changes !== [] && $order->parent_id) {
            // Đơn con: giảm giá nằm ở CHA → tính lại tổng + phân bổ lại (bopcamping-wtuv).
            $this->parentTotals->recompute($order->parent()->first());
        }

        $order->refresh();

        return $changes;
    }

    /**
     * @param  array<int,int>  $wantItems  product_id => qty
     * @param  array<int,int>  $wantCombos  combo_id => số suất
     * @param  array<int,array{qty:int,price:int,deposit:int}>|null  $wantTrials  null = giữ nguyên
     * @return array<int,string>
     */
    private function apply(Order $order, array $wantItems, array $wantCombos, ?array $wantTrials): array
    {
        /** @var Collection<int,OrderItem> $trialItems */
        $trialItems = $order->items->filter(fn (OrderItem $i) => $i->is_trial)->values();
        /** @var Collection<int,OrderItem> $loose */
        $loose = $order->items->whereNull('combo_id')->reject(fn (OrderItem $i) => $i->is_trial)->values();
        /** @var Collection<int,OrderItem> $comboItems */
        $comboItems = $order->items->whereNotNull('combo_id')->values();

        $haveItems = $loose->groupBy('product_id')->map(fn ($g) => (int) $g->sum('quantity'))->all();
        // Suất combo = một combo_group_uuid (dữ liệu cũ thiếu uuid → mỗi dòng là một suất).
        $instances = $comboItems->groupBy(fn (OrderItem $i) => $i->combo_id.'|'.($i->combo_group_uuid ?? 'item-'.$i->id));
        $haveCombos = $instances->groupBy(fn ($g) => (int) $g->first()->combo_id)->map->count()->all();
        $haveTrials = $trialItems->groupBy('product_id')->map(fn ($g) => [
            'qty' => (int) $g->sum('quantity'),
            'price' => (int) $g->first()->trial_price,
            'deposit' => (int) $g->first()->trial_deposit,
        ])->all();
        $wantTrials ??= $haveTrials;

        // Món MỚI phải còn cho thuê; món đã có trong đơn thì cho giữ / đổi SL dù đã ẩn.
        $newProductIds = array_keys(array_filter($wantItems, fn ($q, $id) => $q > 0 && ! isset($haveItems[$id]), ARRAY_FILTER_USE_BOTH));
        $products = Product::whereIn('id', array_merge(array_keys($wantItems), array_keys($haveItems), array_keys($wantTrials), array_keys($haveTrials)))
            ->with('serviceLocations')->get()->keyBy('id');
        foreach ($newProductIds as $id) {
            $p = $products->get($id);
            if (! $p || $p->status !== 'active') {
                throw new RuntimeException('Có sản phẩm không còn cho thuê — tải lại trang rồi chọn lại giúp nhé.');
            }
        }
        // Trải nghiệm: SP đang ẩn vẫn được, chỉ cần còn tồn tại.
        foreach (array_keys($wantTrials) as $id) {
            if (! $products->has($id)) {
                throw new RuntimeException('Có sản phẩm trải nghiệm đã bị xoá — tải lại trang rồi chọn lại giúp nhé.');
            }
        }

        $addedComboIds = array_keys(array_filter($wantCombos, fn ($q, $id) => $q > ($haveCombos[$id] ?? 0), ARRAY_FILTER_USE_BOTH));
        $combos = Combo::whereIn('id', array_merge(array_keys($wantCombos), array_keys($haveCombos)))
            ->with('items.product.serviceLocations', 'serviceLocations')->get()->keyBy('id');
        foreach ($addedComboIds as $id) {
            $combo = $combos->get($id);
            if (! $combo || ! $combo->is_active || $combo->items->isEmpty()) {
                throw new RuntimeException('Có combo không còn cho thuê — tải lại trang rồi chọn lại giúp nhé.');
            }
            $loc = $order->serviceLocation;
            if ($loc && ! in_array($loc->id, $combo->openLocationIds(), true)) {
                throw new RuntimeException("Combo \"{$combo->name}\" không cho thuê tại {$loc->name}.");
            }
        }

        $this->assertStock(
            $order,
            $this->addQty($haveItems, array_map(fn ($t) => $t['qty'], $haveTrials)),
            $this->addQty($wantItems, array_map(fn ($t) => $t['qty'], $wantTrials)),
            $haveCombos, $wantCombos, $instances, $combos, $products,
        );

        // Nền giảm giá KHÔNG gồm món trải nghiệm (giá chốt riêng, không áp voucher).
        $oldTotal = (int) $order->total_price - (int) $trialItems->sum('subtotal');
        $oldRegular = (int) $loose->sum('subtotal');
        $depositDelta = 0;
        $changes = [];

        // ── Sản phẩm lẻ ────────────────────────────────────────────────────────────
        foreach (array_unique(array_merge(array_keys($haveItems), array_keys($wantItems))) as $pid) {
            $have = $haveItems[$pid] ?? 0;
            $want = $wantItems[$pid] ?? 0;
            if ($have === $want) {
                continue;
            }
            $product = $products->get($pid);
            $name = $product?->name ?? '(sản phẩm đã xoá)';
            $depositDelta += ((int) ($product?->deposit ?? 0)) * ($want - $have);

            $lines = $loose->where('product_id', $pid)->values();
            if ($want === 0) {
                $lines->each->delete();
                $changes[] = "Bỏ {$name} (×{$have})";
            } elseif ($have === 0) {
                $this->createLooseLine($order, $product, $want);
                $changes[] = "+{$want} {$name}";
            } else {
                // Đổi SL: gộp về dòng đầu, GIỮ giá + % giảm đã chốt lúc đặt.
                $first = $lines->first();
                $lines->slice(1)->each->delete();
                $first->update([
                    'quantity' => $want,
                    'subtotal' => $this->lockedNet((int) $first->price_per_day, $want, (int) $first->days, (float) $first->duration_discount_percent),
                ]);
                $changes[] = "{$name}: {$have} → {$want}";
            }
        }

        // ── Combo (theo suất) ──────────────────────────────────────────────────────
        foreach (array_unique(array_merge(array_keys($haveCombos), array_keys($wantCombos))) as $cid) {
            $have = $haveCombos[$cid] ?? 0;
            $want = $wantCombos[$cid] ?? 0;
            if ($have === $want) {
                continue;
            }
            $combo = $combos->get($cid);
            $name = 'combo '.($combo?->name ?? '(đã xoá)');

            if ($want < $have) {
                // Bỏ các suất MỚI NHẤT (id lớn nhất) — suất cũ giữ nguyên giá đã chốt.
                $drop = $instances->filter(fn ($g) => (int) $g->first()->combo_id === $cid)
                    ->sortByDesc(fn ($g) => $g->max('id'))
                    ->take($have - $want);
                foreach ($drop as $group) {
                    $depositDelta -= (int) $group->sum('allocated_deposit');
                    $group->each->delete();
                }
            } else {
                for ($n = $have; $n < $want; $n++) {
                    $depositDelta += $this->createComboInstance($order, $combo);
                }
            }
            $changes[] = match (true) {
                $want === 0 => "Bỏ {$name} (×{$have})",
                $have === 0 => "+{$want} {$name}",
                default => "{$name}: {$have} → {$want}",
            };
        }

        // ── Thuê trải nghiệm (giá cả đợt + cọc / 1 món do admin đặt) ──────────────────
        foreach (array_unique(array_merge(array_keys($haveTrials), array_keys($wantTrials))) as $pid) {
            $have = $haveTrials[$pid] ?? null;
            $want = $wantTrials[$pid] ?? null;
            if ($have == $want) {
                continue;
            }
            $name = ($products->get($pid)?->name ?? '(sản phẩm đã xoá)').' (trải nghiệm)';
            $depositDelta += ($want ? $want['qty'] * $want['deposit'] : 0) - ($have ? $have['qty'] * $have['deposit'] : 0);
            $lines = $trialItems->where('product_id', $pid)->values();

            if ($want === null) {
                $lines->each->delete();
                $changes[] = "Bỏ {$name} (×{$have['qty']})";

                continue;
            }
            $fields = [
                'quantity' => $want['qty'],
                'subtotal' => $want['price'] * $want['qty'],
                'trial_price' => $want['price'],
                'trial_deposit' => $want['deposit'],
            ];
            if ($have === null) {
                $order->items()->create($fields + [
                    'product_id' => $pid,
                    'is_trial' => true,
                    // Giá cả đợt nằm ở trial_price; price_per_day = 0 để không công thức "giá/ngày" nào tính ra tiền.
                    'price_per_day' => 0,
                    'days' => $order->days,
                    'start_date' => $order->start_date,
                    'end_date' => $order->end_date,
                    'duration_discount_percent' => 0,
                ]);
                $changes[] = "+{$want['qty']} {$name}, giá ".$this->vnd($want['price']).' cả đợt';

                continue;
            }
            $lines->slice(1)->each->delete();
            $lines->first()->update($fields);
            $parts = [];
            if ($have['qty'] !== $want['qty']) {
                $parts[] = "{$have['qty']} → {$want['qty']}";
            }
            if ($have['price'] !== $want['price']) {
                $parts[] = 'giá '.$this->vnd($have['price']).' → '.$this->vnd($want['price']);
            }
            if ($have['deposit'] !== $want['deposit']) {
                $parts[] = 'cọc '.$this->vnd($have['deposit']).' → '.$this->vnd($want['deposit']);
            }
            $changes[] = "{$name}: ".implode(', ', $parts);
        }

        if ($changes === []) {
            return [];
        }

        $items = $order->items()->get();
        $newTrial = (int) $items->filter(fn (OrderItem $i) => $i->is_trial)->sum('subtotal');
        $newTotal = (int) $items->sum('subtotal');
        $newRegular = (int) $items->whereNull('combo_id')->reject(fn (OrderItem $i) => $i->is_trial)->sum('subtotal');

        $update = [
            'total_price' => $newTotal,
            'deposit_total' => max(0, (int) $order->deposit_total + $depositDelta),
        ];
        // Đơn con: dòng giảm là 'parent_alloc' — để ParentOrderTotals tính lại ở CHA.
        if (! $order->parent_id) {
            [$update['discount_total'], $update['discount_breakdown']] =
                $this->rescaleDiscount($order, $oldTotal, $newTotal - $newTrial, $oldRegular, $newRegular);
        }
        $order->update($update);

        return $changes;
    }

    /**
     * Chặn khi kho không đủ cho phần TĂNG thêm. Gộp nhu cầu lẻ + combo bung theo sản phẩm
     * (như OrderPlacementService) rồi so với khả dụng tại cơ sở của đơn, loại chính đơn này.
     *
     * @param  array<int,int>  $haveItems
     * @param  array<int,int>  $wantItems
     * @param  array<int,int>  $haveCombos
     * @param  array<int,int>  $wantCombos
     * @param  Collection<string,Collection<int,OrderItem>>  $instances
     * @param  Collection<int,Combo>  $combos
     * @param  Collection<int,Product>  $products
     */
    private function assertStock(Order $order, array $haveItems, array $wantItems, array $haveCombos, array $wantCombos, Collection $instances, Collection $combos, Collection $products): void
    {
        $have = $haveItems;
        foreach ($instances as $group) {
            foreach ($group as $item) {
                $have[$item->product_id] = ($have[$item->product_id] ?? 0) + (int) $item->quantity;
            }
        }

        $want = $wantItems;
        foreach ($wantCombos as $cid => $qty) {
            $keep = min($qty, $haveCombos[$cid] ?? 0);
            // Suất giữ lại: số món thực tế trong đơn (giữ nguyên dù combo đã đổi thành phần).
            $kept = $instances->filter(fn ($g) => (int) $g->first()->combo_id === $cid)
                ->sortBy(fn ($g) => $g->max('id'))->take($keep);
            foreach ($kept as $group) {
                foreach ($group as $item) {
                    $want[$item->product_id] = ($want[$item->product_id] ?? 0) + (int) $item->quantity;
                }
            }
            // Suất mới: theo thành phần combo hiện tại.
            $combo = $combos->get($cid);
            foreach (($combo?->items ?? []) as $ci) {
                $want[$ci->product_id] = ($want[$ci->product_id] ?? 0) + (int) $ci->quantity * max(0, $qty - $keep);
                if ($ci->product) {
                    $products->put($ci->product_id, $ci->product);
                }
            }
        }

        foreach ($want as $pid => $qty) {
            if ($qty <= ($have[$pid] ?? 0)) {
                continue; // không tăng → không chặn (kho vừa giảm cũng không làm hỏng đơn cũ)
            }
            $product = $products->get($pid);
            if (! $product) {
                throw new RuntimeException('Có sản phẩm không còn cho thuê — tải lại trang rồi chọn lại giúp nhé.');
            }
            $avail = $this->availability->availableQuantity($product, $order->start_date, $order->end_date, $order->serviceLocation, $order->id);
            if ($avail < $qty) {
                throw new RuntimeException("\"{$product->name}\" chỉ còn {$avail} cho khoảng ngày của đơn (cần {$qty}).");
            }
        }
    }

    private function createLooseLine(Order $order, Product $product, int $qty): void
    {
        $days = $order->days;
        // Đơn nửa ngày: hưởng ưu đãi trả sớm của CHÍNH sản phẩm — như OrderSplitter.
        $earlyPct = ($order->is_half_day && $days === 1) ? (int) $product->early_return_discount_pct : 0;
        $line = $this->pricing->priceLine((int) $product->price_per_day, $qty, $days, $earlyPct);

        $order->items()->create([
            'product_id' => $product->id,
            'quantity' => $qty,
            'price_per_day' => $product->price_per_day,
            'days' => $days,
            'start_date' => $order->start_date,
            'end_date' => $order->end_date,
            'subtotal' => $line['net'],
            'duration_discount_percent' => $line['percent'],
        ]);
    }

    /** Tạo 1 suất combo (giá hiện tại) — trả cọc của suất đó. */
    private function createComboInstance(Order $order, Combo $combo): int
    {
        $days = $order->days;
        $earlyPct = ($order->is_half_day && $days === 1) ? (int) $combo->early_return_discount_pct : 0;
        $groupUuid = (string) Str::uuid();
        $deposit = 0;

        foreach ($this->comboPricing->allocate($combo) as $alloc) {
            $priced = $this->pricing->priceLine((int) $alloc['allocated_price'], 1, $days, $earlyPct);
            $order->items()->create([
                'product_id' => $alloc['product_id'],
                'combo_id' => $combo->id,
                'combo_group_uuid' => $groupUuid,
                'quantity' => $alloc['quantity'],
                'price_per_day' => $alloc['price_per_day'],
                'days' => $days,
                'start_date' => $order->start_date,
                'end_date' => $order->end_date,
                'subtotal' => $priced['net'],
                'duration_discount_percent' => $priced['percent'],
                'allocated_price' => $alloc['allocated_price'],
                'allocated_deposit' => $alloc['allocated_deposit'],
            ]);
            $deposit += (int) $alloc['allocated_deposit'];
        }

        return $deposit;
    }

    private function vnd(int $amount): string
    {
        return number_format($amount, 0, ',', '.').'đ';
    }

    /**
     * Cộng SL theo product_id của hai bảng (lẻ + trải nghiệm) — tồn kho tính chung theo SP.
     *
     * @param  array<int,int>  $a
     * @param  array<int,int>  $b
     * @return array<int,int>
     */
    private function addQty(array $a, array $b): array
    {
        foreach ($b as $pid => $qty) {
            $a[$pid] = ($a[$pid] ?? 0) + $qty;
        }

        return $a;
    }

    /** Thành tiền theo giá + % giảm ĐÃ CHỐT (không tra lại bậc giảm hiện tại). */
    private function lockedNet(int $perDay, int $qty, int $days, float $percent): int
    {
        return (int) round($perDay * $qty * $days * (1 - $percent / 100));
    }

    /**
     * Tính lại giảm giá khi tổng thuê đổi vì sửa món:
     *  - voucher có min_order_amount mà tổng mới tụt dưới → bỏ dòng + trả voucher cho khách;
     *  - dòng % scale theo nền của nó (voucher không áp combo → phần không-combo; còn lại → tổng);
     *    scale ra 0đ thì bỏ + trả voucher, như apply() không đánh dấu voucher 0đ;
     *  - dòng tiền cố định giữ nguyên; bỏ dòng cap cũ rồi áp lại trần % trên tổng mới.
     *
     * @return array{0:int, 1:array<int,array<string,mixed>>|null}
     */
    private function rescaleDiscount(Order $order, int $oldTotal, int $newTotal, int $oldRegular, int $newRegular): array
    {
        $cap = (int) floor($newTotal * (float) PromotionSetting::current()->max_discount_percent_per_order / 100);

        $breakdown = $order->discount_breakdown;
        if (empty($breakdown)) {
            // Đơn cũ không có breakdown: chỉ kẹp để không vượt tổng mới / trần.
            return [max(0, min((int) $order->discount_total, $cap, $newTotal)), $breakdown];
        }

        $codes = collect($breakdown)->where('source', 'voucher')->pluck('code')->filter()->all();
        $voucherByCode = Voucher::whereIn('code', $codes)->get()->keyBy('code');

        $lines = [];
        foreach ($breakdown as $line) {
            $source = $line['source'] ?? null;
            if ($source === 'cap') {
                continue;
            }
            $voucher = $source === 'voucher' ? $voucherByCode->get($line['code'] ?? '') : null;

            if ($voucher && $voucher->min_order_amount !== null && $newTotal < (float) $voucher->min_order_amount) {
                $this->vouchers->release($voucher, $order);

                continue;
            }

            if (! empty($line['percent'])) {
                [$oldBase, $newBase] = ($voucher && ! $voucher->applicable_to_combos)
                    ? [$oldRegular, $newRegular]
                    : [$oldTotal, $newTotal];
                $line['amount'] = $oldBase > 0 ? (int) round((int) $line['amount'] * $newBase / $oldBase) : 0;
                if ($line['amount'] <= 0) {
                    if ($voucher) {
                        $this->vouchers->release($voucher, $order);
                    }

                    continue;
                }
            }
            $lines[] = $line;
        }

        $preCap = (int) array_sum(array_column($lines, 'amount'));
        $clamped = max(0, min($preCap, $cap, $newTotal));
        if ($clamped !== $preCap) {
            // Dòng điều chỉnh ÂM để sum(breakdown) === discount_total (bopcamping-3ag).
            $lines[] = ['source' => 'cap', 'amount' => $clamped - $preCap, 'percent' => true];
        }

        return [$clamped, $lines ?: null];
    }

    /**
     * Gộp các dòng cùng id (client gửi trùng) → [id => tổng SL]; bỏ dòng SL ≤ 0.
     *
     * @param  array<int,array<string,int>>  $lines
     * @return array<int,int>
     */
    private function sumBy(array $lines, string $key): array
    {
        $out = [];
        foreach ($lines as $line) {
            $id = (int) $line[$key];
            $out[$id] = ($out[$id] ?? 0) + max(0, (int) $line['quantity']);
        }

        return array_filter($out, fn (int $q) => $q > 0);
    }

    /**
     * Dòng trải nghiệm → [product_id => {qty, price, deposit}]; trùng SP thì cộng SL, giá/cọc
     * lấy dòng sau. Bỏ dòng SL ≤ 0.
     *
     * @param  array<int,array<string,int>>  $lines
     * @return array<int,array{qty:int,price:int,deposit:int}>
     */
    private function trialsBy(array $lines): array
    {
        $out = [];
        foreach ($lines as $line) {
            $id = (int) $line['product_id'];
            $out[$id] = [
                'qty' => ($out[$id]['qty'] ?? 0) + max(0, (int) $line['quantity']),
                'price' => max(0, (int) ($line['price'] ?? 0)),
                'deposit' => max(0, (int) ($line['deposit'] ?? 0)),
            ];
        }

        return array_filter($out, fn (array $t) => $t['qty'] > 0);
    }
}
