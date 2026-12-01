import { money } from '@/lib/format';
import { Link, router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';

/**
 * Sửa món của 1 đơn đã đặt (bopcamping-3oky) — dùng chung trang admin và trang khách.
 *
 * Giữ SL cuối của từng sản phẩm/combo rồi gửi cả trạng thái lên server (SL 0 = bỏ).
 * Tiền hiện ở đây là TẠM TÍNH: món cũ theo giá đã chốt, món mới theo giá hiện tại — server
 * (OrderItemsEditor) tính lại chính xác, kiểm tồn kho và giảm giá khi lưu.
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

export type OrderItemsEditorProps = {
    order: EditableOrder;
    products: EditableProduct[];
    combos: EditableCombo[];
    back_url: string;
    submit_url: string;
};

type Row = (EditableProduct | EditableCombo) & { key: string; kind: 'p' | 'c' };

const pill =
    'flex h-8 w-8 items-center justify-center rounded-full border border-cardBorder text-[16px] font-bold text-pine transition hover:border-grass hover:text-grass disabled:cursor-not-allowed disabled:opacity-35';

export default function OrderItemsEditor({
    order,
    products,
    combos,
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
    const [tab, setTab] = useState<'p' | 'c'>('p');
    const [saving, setSaving] = useState(false);

    const set = (r: Row, n: number) =>
        setQty((q) => ({ ...q, [r.key]: Math.max(0, Math.min(n, r.max)) }));

    const inOrder = rows.filter((r) => (qty[r.key] ?? 0) > 0 || r.in_order > 0);
    const changed = rows.some((r) => (qty[r.key] ?? 0) !== r.in_order);
    const empty = rows.every((r) => (qty[r.key] ?? 0) === 0);

    // Tạm tính = hiện tại + chênh lệch (món cũ giữ đúng con số đã lưu).
    const delta = (field: 'unit_total' | 'deposit') =>
        rows.reduce(
            (s, r) => s + ((qty[r.key] ?? 0) - r.in_order) * r[field],
            0,
        );
    const newTotal = order.total_price + delta('unit_total');
    const newDeposit = order.deposit_total + delta('deposit');

    const needle = query.trim().toLowerCase();
    const candidates = rows.filter(
        (r) =>
            r.kind === tab &&
            (qty[r.key] ?? 0) === 0 &&
            r.in_order === 0 &&
            r.active &&
            (needle === '' || r.name.toLowerCase().includes(needle)),
    );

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

            {/* Thêm món */}
            <section className="rounded-card border border-cardBorder bg-white p-5">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                    <h2 className="mr-auto text-[15px] font-bold text-pine">
                        Thêm món
                    </h2>
                    {(['p', 'c'] as const).map((k) => (
                        <button
                            key={k}
                            type="button"
                            onClick={() => setTab(k)}
                            aria-pressed={tab === k}
                            className={`rounded-pill px-3 py-1 text-[12.5px] font-semibold ${tab === k ? 'bg-grass text-white' : 'border border-cardBorder text-pine'}`}
                        >
                            {k === 'p' ? 'Sản phẩm' : 'Combo'}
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
                {candidates.length === 0 ? (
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
