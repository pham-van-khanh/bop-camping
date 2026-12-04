import { money } from '@/lib/format';
import { Link, router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';

/**
 * Sửa món của 1 đơn đã đặt (bopcamping-3oky) — dùng chung trang admin và trang khách.
 *
 * Giữ SL cuối của từng sản phẩm/combo rồi gửi cả trạng thái lên server (SL 0 = bỏ).
 * Tiền hiện ở đây là TẠM TÍNH: món cũ theo giá đã chốt, món mới theo giá hiện tại — server
 * (OrderItemsEditor) tính lại chính xác, kiểm tồn kho và giảm giá khi lưu.
 *
 * Thuê trải nghiệm (bopcamping-8v5k): admin thêm SP bất kỳ (kể cả đang ẩn) với giá CẢ ĐỢT
 * cho 1 món (mặc định 0đ) + cọc 1 món (mặc định = cọc SP). Khách chỉ xem mục này.
 */

export type EditableOrder = {
    id: number;
    code: string;
    status: string;
    start_date: string;
    end_date: string;
    days: number;
    location: string | null;
    total_price: number;
    deposit_total: number;
    discount_total: number;
    is_child: boolean;
};

export type EditableProduct = {
    id: number;
    name: string;
    category: string | null;
    /** Giá 1 đơn vị cho cả khoảng ngày của đơn (đã trừ % giảm theo số ngày). */
    unit_total: number;
    deposit: number;
    in_order: number;
    /** SL tối đa có thể giữ trong đơn (còn trống + phần đơn đang giữ). */
    max: number;
    active: boolean;
};

export type EditableCombo = Omit<EditableProduct, 'category'> & {
    contents: string;
};

/** Món thuê trải nghiệm đang có trong đơn — giá/cọc tính cho 1 món, cả đợt. */
export type TrialLine = {
    product_id: number;
    name: string;
    quantity: number;
    price: number;
    deposit: number;
};

/** SP admin chọn được để cho thuê trải nghiệm (kể cả đang ẩn trên web). */
export type TrialProduct = {
    id: number;
    name: string;
    category: string | null;
    /** Cọc mặc định = cọc của SP. */
    deposit: number;
    max: number;
    active: boolean;
};

export type OrderItemsEditorProps = {
    order: EditableOrder;
    products: EditableProduct[];
    combos: EditableCombo[];
    trials: TrialLine[];
    trial_products: TrialProduct[];
    can_edit_trials: boolean;
    back_url: string;
    submit_url: string;
};

type Row = (EditableProduct | EditableCombo) & { key: string; kind: 'p' | 'c' };

type TrialRow = {
    product_id: number;
    name: string;
    qty: number;
    price: number;
    deposit: number;
};

type Tab = 'p' | 'c' | 't';

const TAB_LABEL: Record<Tab, string> = {
    p: 'Sản phẩm',
    c: 'Combo',
    t: 'Trải nghiệm',
};

/** Ô tiền: rỗng / chữ → 0, không âm, làm tròn đồng. */
const toMoney = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

const pill =
    'flex h-8 w-8 items-center justify-center rounded-full border border-cardBorder text-[16px] font-bold text-pine transition hover:border-grass hover:text-grass disabled:cursor-not-allowed disabled:opacity-35';

export default function OrderItemsEditor({
    order,
    products,
    combos,
    trials,
    trial_products,
    can_edit_trials,
    back_url,
    submit_url,
}: OrderItemsEditorProps) {
    const errors = usePage().props.errors as Record<string, string>;

    const rows: Row[] = useMemo(
        () => [
            ...products.map((p) => ({
                ...p,
                key: `p${p.id}`,
                kind: 'p' as const,
            })),
            ...combos.map((c) => ({
                ...c,
                key: `c${c.id}`,
                kind: 'c' as const,
            })),
        ],
        [products, combos],
    );

    const [qty, setQty] = useState<Record<string, number>>(() =>
        Object.fromEntries(rows.map((r) => [r.key, r.in_order])),
    );
    const [query, setQuery] = useState('');
    const [tab, setTab] = useState<Tab>('p');
    const [saving, setSaving] = useState(false);

    const [trialRows, setTrialRows] = useState<TrialRow[]>(() =>
        trials.map((t) => ({
            product_id: t.product_id,
            name: t.name,
            qty: t.quantity,
            price: t.price,
            deposit: t.deposit,
        })),
    );
    const initialTrial = useMemo(
        () => new Map(trials.map((t) => [t.product_id, t])),
        [trials],
    );
    const trialMax = useMemo(
        () => new Map(trial_products.map((p) => [p.id, p.max])),
        [trial_products],
    );

    const set = (r: Row, n: number) =>
        setQty((q) => ({ ...q, [r.key]: Math.max(0, Math.min(n, r.max)) }));

    const patchTrial = (id: number, patch: Partial<TrialRow>) =>
        setTrialRows((rs) =>
            rs.map((r) => (r.product_id === id ? { ...r, ...patch } : r)),
        );
    const addTrial = (p: TrialProduct) =>
        setTrialRows((rs) =>
            rs.some((r) => r.product_id === p.id)
                ? rs.map((r) => (r.product_id === p.id ? { ...r, qty: 1 } : r))
                : [
                      ...rs,
                      {
                          product_id: p.id,
                          name: p.name,
                          qty: 1,
                          price: 0,
                          deposit: p.deposit,
                      },
                  ],
        );

    const inOrder = rows.filter((r) => (qty[r.key] ?? 0) > 0 || r.in_order > 0);
    // Dòng mới thêm rồi bỏ thì biến mất; dòng đã có thì còn để "Hoàn tác".
    const trialShown = trialRows.filter(
        (r) => r.qty > 0 || initialTrial.has(r.product_id),
    );
    const trialChanged = trialRows.some((r) => {
        const was = initialTrial.get(r.product_id);
        return was
            ? r.qty !== was.quantity ||
                  r.price !== was.price ||
                  r.deposit !== was.deposit
            : r.qty > 0;
    });
    const changed =
        rows.some((r) => (qty[r.key] ?? 0) !== r.in_order) || trialChanged;
    // Đơn phải còn ít nhất 1 món THƯỜNG — món trải nghiệm không đứng một mình.
    const empty = rows.every((r) => (qty[r.key] ?? 0) === 0);

    // Tạm tính = hiện tại + chênh lệch (món cũ giữ đúng con số đã lưu).
    const delta = (field: 'unit_total' | 'deposit') =>
        rows.reduce(
            (s, r) => s + ((qty[r.key] ?? 0) - r.in_order) * r[field],
            0,
        );
    const trialSum = (field: 'price' | 'deposit') =>
        trialRows.reduce((s, r) => s + r.qty * r[field], 0) -
        trials.reduce((s, t) => s + t.quantity * t[field], 0);
    const newTotal =
        order.total_price + delta('unit_total') + trialSum('price');
    const newDeposit =
        order.deposit_total + delta('deposit') + trialSum('deposit');

    const needle = query.trim().toLowerCase();
    const matches = (name: string) =>
        needle === '' || name.toLowerCase().includes(needle);
    const candidates = rows.filter(
        (r) =>
            r.kind === tab &&
            (qty[r.key] ?? 0) === 0 &&
            r.in_order === 0 &&
            r.active &&
            matches(r.name),
    );
    const trialCandidates =
        tab === 't'
            ? trial_products.filter(
                  (p) =>
                      !trialRows.some(
                          (r) => r.product_id === p.id && r.qty > 0,
                      ) && matches(p.name),
              )
            : [];
    const tabs: Tab[] = can_edit_trials ? ['p', 'c', 't'] : ['p', 'c'];

    const submit = () => {
        const pick = (kind: 'p' | 'c') =>
            rows
                .filter(
                    (r) =>
                        r.kind === kind &&
                        ((qty[r.key] ?? 0) > 0 || r.in_order > 0),
                )
                .map((r) => ({ id: r.id, quantity: qty[r.key] ?? 0 }));
        router.put(
            submit_url,
            {
                items: pick('p').map((l) => ({
                    product_id: l.id,
                    quantity: l.quantity,
                })),
                combos: pick('c').map((l) => ({
                    combo_id: l.id,
                    quantity: l.quantity,
                })),
                // Chỉ admin gửi; khách không gửi → server giữ nguyên món trải nghiệm.
                ...(can_edit_trials && {
                    trials: trialShown.map((r) => ({
                        product_id: r.product_id,
                        quantity: r.qty,
                        price: r.price,
                        deposit: r.deposit,
                    })),
                }),
            },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
            },
        );
    };

    return (
        <div className="space-y-4">
            <div className="rounded-card border border-cardBorder bg-white p-5">
                <h1 className="text-[20px] font-extrabold text-pine">
                    Sửa món — đơn{' '}
                    <span className="font-mono">{order.code}</span>
                </h1>
                <p className="mt-1 text-[13px] text-moss">
                    {order.start_date} → {order.end_date} ({order.days} ngày)
                    {order.location && <> · {order.location}</>}
                </p>
                <p className="mt-2 text-[12.5px] text-moss">
                    Món đã có giữ nguyên giá lúc đặt; món thêm mới tính theo giá
                    hiện tại, cùng ngày thuê với đơn.
                    {can_edit_trials && (
                        <>
                            {' '}
                            Món thuê trải nghiệm: tự đặt giá cả đợt (mặc định
                            0đ) và cọc, không áp voucher.
                        </>
                    )}
                </p>
            </div>

            {errors.items && (
                <div
                    role="alert"
                    className="rounded-control border border-[#e8c3b0] bg-[#fbeee6] px-4 py-3 text-[13.5px] font-semibold text-[#9a4a1f]"
                >
                    {errors.items}
                </div>
            )}

            {/* Món trong đơn */}
            <section className="rounded-card border border-cardBorder bg-white p-5">
                <h2 className="mb-3 text-[15px] font-bold text-pine">
                    Món trong đơn
                </h2>
                <ul className="divide-y divide-cardBorder">
                    {inOrder.map((r) => {
                        const n = qty[r.key] ?? 0;
                        return (
                            <li
                                key={r.key}
                                className="flex flex-wrap items-center gap-3 py-3"
                            >
                                <div className="min-w-0 flex-1">
                                    <div
                                        className={`text-[14px] font-semibold ${n === 0 ? 'text-[#a3ab92] line-through' : 'text-pine'}`}
                                    >
                                        {r.kind === 'c' && (
                                            <span className="mr-1.5 rounded-pill bg-[#eef2e3] px-2 py-0.5 text-[10.5px] font-bold text-grass">
                                                COMBO
                                            </span>
                                        )}
                                        {r.name}
                                    </div>
                                    <div className="text-[12px] text-moss">
                                        {money(r.unit_total)} / {order.days}{' '}
                                        ngày
                                        {r.in_order > 0 && n !== r.in_order && (
                                            <> · trước: ×{r.in_order}</>
                                        )}
                                        {r.in_order === 0 && <> · mới thêm</>}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        aria-label={`Bớt ${r.name}`}
                                        className={pill}
                                        disabled={n === 0}
                                        onClick={() => set(r, n - 1)}
                                    >
                                        −
                                    </button>
                                    <span
                                        className="w-7 text-center font-mono text-[14px] font-bold text-pine"
                                        aria-label={`Số lượng ${r.name}`}
                                    >
                                        {n}
                                    </span>
                                    <button
                                        type="button"
                                        aria-label={`Thêm ${r.name}`}
                                        className={pill}
                                        disabled={n >= r.max}
                                        onClick={() => set(r, n + 1)}
                                    >
                                        +
                                    </button>
                                </div>
                                <div className="w-[96px] text-right font-mono text-[13.5px] font-bold text-pine">
                                    {money(r.unit_total * n)}
                                </div>
                                {n > 0 ? (
                                    <button
                                        type="button"
                                        onClick={() => set(r, 0)}
                                        className="text-[12.5px] font-semibold text-[#b0623a] hover:underline"
                                    >
                                        Bỏ
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => set(r, r.in_order || 1)}
                                        className="text-[12.5px] font-semibold text-grass hover:underline"
                                    >
                                        Hoàn tác
                                    </button>
                                )}
                                {n >= r.max && n > 0 && (
                                    <div className="w-full text-[11.5px] text-[#9a4a1f]">
                                        Đã hết hàng để thêm cho ngày này.
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </section>

            {(can_edit_trials || trialShown.length > 0) && (
                <TrialSection
                    rows={trialShown}
                    initial={initialTrial}
                    maxOf={(id) => trialMax.get(id)}
                    editable={can_edit_trials}
                    onPatch={patchTrial}
                />
            )}

            {/* Thêm món */}
            <section className="rounded-card border border-cardBorder bg-white p-5">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                    <h2 className="mr-auto text-[15px] font-bold text-pine">
                        Thêm món
                    </h2>
                    {tabs.map((k) => (
                        <button
                            key={k}
                            type="button"
                            onClick={() => setTab(k)}
                            aria-pressed={tab === k}
                            className={`rounded-pill px-3 py-1 text-[12.5px] font-semibold ${tab === k ? 'bg-grass text-white' : 'border border-cardBorder text-pine'}`}
                        >
                            {TAB_LABEL[k]}
                        </button>
                    ))}
                </div>
                <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm theo tên…"
                    aria-label="Tìm món để thêm"
                    className="mb-3 w-full rounded-control border-cardBorder text-[14px] focus:border-grass focus:ring-grass"
                />
                {tab === 't' ? (
                    <TrialCandidates items={trialCandidates} onAdd={addTrial} />
                ) : candidates.length === 0 ? (
                    <p className="text-[13px] text-moss">
                        Không còn món nào để thêm.
                    </p>
                ) : (
                    <ul className="max-h-[420px] divide-y divide-cardBorder overflow-y-auto">
                        {candidates.map((r) => (
                            <li
                                key={r.key}
                                className="flex items-center gap-3 py-2.5"
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="text-[14px] font-semibold text-pine">
                                        {r.name}
                                    </div>
                                    <div className="truncate text-[12px] text-moss">
                                        {'category' in r && r.category
                                            ? `${r.category} · `
                                            : ''}
                                        {'contents' in r
                                            ? `${r.contents} · `
                                            : ''}
                                        {money(r.unit_total)} / {order.days}{' '}
                                        ngày ·{' '}
                                        {r.max > 0
                                            ? `còn ${r.max}`
                                            : 'hết hàng'}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    disabled={r.max === 0}
                                    onClick={() => set(r, 1)}
                                    className="h-9 rounded-control bg-grass px-3 text-[12.5px] font-bold text-white transition hover:bg-pine disabled:cursor-not-allowed disabled:bg-[#c9cfbb]"
                                >
                                    + Thêm
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {/* Tổng tạm tính + lưu */}
            <div className="sticky bottom-3 rounded-card border border-cardBorder bg-card p-4 shadow-toast">
                <div className="flex flex-wrap items-end gap-x-6 gap-y-2 text-[13px]">
                    <div>
                        <div className="text-moss">Tiền thuê (tạm tính)</div>
                        <div className="font-mono text-[15px] font-bold text-pine">
                            {newTotal !== order.total_price && (
                                <span className="mr-1.5 text-[12.5px] font-normal text-[#a3ab92] line-through">
                                    {money(order.total_price)}
                                </span>
                            )}
                            {money(newTotal)}
                        </div>
                    </div>
                    <div>
                        <div className="text-moss">Tiền cọc</div>
                        <div className="font-mono text-[15px] font-bold text-campfire">
                            {money(Math.max(0, newDeposit))}
                        </div>
                    </div>
                    <div className="ml-auto flex gap-2">
                        <Link
                            href={back_url}
                            className="inline-flex h-10 items-center rounded-control border border-cardBorder bg-white px-4 text-[13px] font-semibold text-pine"
                        >
                            Huỷ
                        </Link>
                        <button
                            type="button"
                            onClick={submit}
                            disabled={!changed || empty || saving}
                            className="h-10 rounded-control bg-grass px-5 text-[13px] font-bold text-white transition hover:bg-pine disabled:cursor-not-allowed disabled:bg-[#c9cfbb]"
                        >
                            {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
                        </button>
                    </div>
                </div>
                {(order.discount_total > 0 || order.is_child) && (
                    <p className="mt-2 text-[12px] text-moss">
                        Giảm giá/voucher sẽ được tính lại theo tổng mới khi lưu.
                    </p>
                )}
                {empty && (
                    <p className="mt-2 text-[12px] text-[#9a4a1f]">
                        Đơn phải còn ít nhất 1 món — muốn bỏ hết thì huỷ đơn.
                    </p>
                )}
            </div>
        </div>
    );
}

function TrialSection({
    rows,
    initial,
    maxOf,
    editable,
    onPatch,
}: {
    rows: TrialRow[];
    initial: Map<number, TrialLine>;
    maxOf: (id: number) => number | undefined;
    editable: boolean;
    onPatch: (id: number, patch: Partial<TrialRow>) => void;
}) {
    return (
        <section
            aria-labelledby="trial-heading"
            className="rounded-card border border-[#e6dcc0] bg-[#fbf8ef] p-5"
        >
            <h2 id="trial-heading" className="text-[15px] font-bold text-pine">
                Thuê trải nghiệm
            </h2>
            <p className="mb-3 mt-0.5 text-[12px] text-moss">
                {editable
                    ? 'Giá tính cho cả đợt thuê (không nhân số ngày), không áp voucher. Thêm món ở tab “Trải nghiệm” bên dưới.'
                    : 'Món shop cho bạn thuê trải nghiệm — muốn đổi, bạn liên hệ shop giúp nhé.'}
            </p>
            {rows.length === 0 ? (
                <p className="text-[13px] text-moss">
                    Chưa có món trải nghiệm.
                </p>
            ) : (
                <ul className="divide-y divide-[#ece4cc]">
                    {rows.map((r) => {
                        const was = initial.get(r.product_id);
                        // SP không còn trong danh mục (đã xoá/khác cửa hàng): chỉ cho giữ/bớt.
                        const max = Math.max(
                            maxOf(r.product_id) ?? 0,
                            was?.quantity ?? 0,
                        );
                        const gone = r.qty === 0;
                        return (
                            <li
                                key={r.product_id}
                                className="flex flex-wrap items-center gap-3 py-3"
                            >
                                <div className="min-w-0 flex-1">
                                    <div
                                        className={`text-[14px] font-semibold ${gone ? 'text-[#a3ab92] line-through' : 'text-pine'}`}
                                    >
                                        {r.name}
                                    </div>
                                    <div className="text-[12px] text-moss">
                                        {money(r.price)} / món cả đợt · cọc{' '}
                                        {money(r.deposit)} / món
                                        {!was && <> · mới thêm</>}
                                    </div>
                                </div>
                                {editable ? (
                                    <>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                aria-label={`Bớt ${r.name} (trải nghiệm)`}
                                                className={pill}
                                                disabled={r.qty === 0}
                                                onClick={() =>
                                                    onPatch(r.product_id, {
                                                        qty: r.qty - 1,
                                                    })
                                                }
                                            >
                                                −
                                            </button>
                                            <span
                                                className="w-7 text-center font-mono text-[14px] font-bold text-pine"
                                                aria-label={`Số lượng ${r.name} (trải nghiệm)`}
                                            >
                                                {r.qty}
                                            </span>
                                            <button
                                                type="button"
                                                aria-label={`Thêm ${r.name} (trải nghiệm)`}
                                                className={pill}
                                                disabled={r.qty >= max}
                                                onClick={() =>
                                                    onPatch(r.product_id, {
                                                        qty: r.qty + 1,
                                                    })
                                                }
                                            >
                                                +
                                            </button>
                                        </div>
                                        <div className="w-[96px] text-right font-mono text-[13.5px] font-bold text-pine">
                                            {money(r.price * r.qty)}
                                        </div>
                                        {gone ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onPatch(r.product_id, {
                                                        qty: was?.quantity || 1,
                                                    })
                                                }
                                                className="text-[12.5px] font-semibold text-grass hover:underline"
                                            >
                                                Hoàn tác
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onPatch(r.product_id, {
                                                        qty: 0,
                                                    })
                                                }
                                                className="text-[12.5px] font-semibold text-[#b0623a] hover:underline"
                                            >
                                                Bỏ
                                            </button>
                                        )}
                                        {!gone && (
                                            <div className="flex w-full flex-wrap gap-3">
                                                <MoneyField
                                                    label="Giá cả đợt / 1 món"
                                                    aria={`Giá trải nghiệm ${r.name}`}
                                                    value={r.price}
                                                    onChange={(v) =>
                                                        onPatch(r.product_id, {
                                                            price: v,
                                                        })
                                                    }
                                                />
                                                <MoneyField
                                                    label="Cọc / 1 món"
                                                    aria={`Cọc trải nghiệm ${r.name}`}
                                                    value={r.deposit}
                                                    onChange={(v) =>
                                                        onPatch(r.product_id, {
                                                            deposit: v,
                                                        })
                                                    }
                                                />
                                            </div>
                                        )}
                                        {!gone && r.qty >= max && (
                                            <div className="w-full text-[11.5px] text-[#9a4a1f]">
                                                Đã hết hàng để thêm cho ngày
                                                này.
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <div className="text-right">
                                        <div className="font-mono text-[13px] text-moss">
                                            ×{r.qty}
                                        </div>
                                        <div className="font-mono text-[13.5px] font-bold text-pine">
                                            {money(r.price * r.qty)}
                                        </div>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

function MoneyField({
    label,
    aria,
    value,
    onChange,
}: {
    label: string;
    aria: string;
    value: number;
    onChange: (v: number) => void;
}) {
    return (
        <label className="flex min-w-[150px] flex-1 flex-col gap-1 text-[11.5px] font-semibold text-moss">
            {label}
            <span className="relative">
                <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1000}
                    value={value}
                    aria-label={aria}
                    onChange={(e) => onChange(toMoney(e.target.value))}
                    className="h-9 w-full rounded-control border-cardBorder pr-7 font-mono text-[13.5px] text-pine [appearance:textfield] focus:border-grass focus:ring-grass [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] text-moss">
                    đ
                </span>
            </span>
        </label>
    );
}

function TrialCandidates({
    items,
    onAdd,
}: {
    items: TrialProduct[];
    onAdd: (p: TrialProduct) => void;
}) {
    if (items.length === 0) {
        return (
            <p className="text-[13px] text-moss">Không còn món nào để thêm.</p>
        );
    }
    return (
        <ul className="max-h-[420px] divide-y divide-cardBorder overflow-y-auto">
            {items.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-semibold text-pine">
                            {p.name}
                            {!p.active && (
                                <span className="ml-1.5 rounded-pill bg-[#efe9da] px-2 py-0.5 text-[10.5px] font-bold text-[#7a6a3f]">
                                    ĐANG ẨN
                                </span>
                            )}
                        </div>
                        <div className="truncate text-[12px] text-moss">
                            {p.category ? `${p.category} · ` : ''}
                            cọc {money(p.deposit)} ·{' '}
                            {p.max > 0 ? `còn ${p.max}` : 'hết hàng'}
                        </div>
                    </div>
                    <button
                        type="button"
                        disabled={p.max === 0}
                        onClick={() => onAdd(p)}
                        className="h-9 rounded-control bg-grass px-3 text-[12.5px] font-bold text-white transition hover:bg-pine disabled:cursor-not-allowed disabled:bg-[#c9cfbb]"
                    >
                        + Trải nghiệm
                    </button>
                </li>
            ))}
        </ul>
    );
}
