import MediaThumb from '@/Components/site/MediaThumb';
import SiteLayout from '@/Layouts/SiteLayout';
import type { PageProps } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ReactNode, useMemo, useRef, useState } from 'react';

/** Món thuê LẺ (món nằm trong combo không hỏi riêng — xem ReviewInviteController::show). */
type ItemRow = { order_item_id: number; name: string };
/** Một LƯỢT combo trong đơn (bopcamping-vxwx) — `key` là combo_group_uuid. */
type ComboRow = {
    key: string;
    combo_id: number;
    name: string;
    items: string[];
};
type Props = PageProps<{
    found: boolean;
    token?: string;
    submitted?: boolean;
    customer_name?: string;
    code?: string;
    items?: ItemRow[];
    combos?: ComboRow[];
}>;

// Dòng đánh giá 1 sản phẩm trong form (kèm ảnh/video).
type ItemForm = {
    order_item_id: number;
    rating: number;
    content: string;
    media: File[];
};

// Dòng đánh giá 1 lượt combo — cùng hình dáng, chỉ khác khoá định danh.
type ComboForm = {
    key: string;
    rating: number;
    content: string;
    media: File[];
};

function Stars({
    value,
    onPick,
    size = 26,
}: {
    value: number;
    onPick: (n: number) => void;
    size?: number;
}) {
    const [hover, setHover] = useState(0);
    return (
        <div
            className="flex"
            style={{ gap: 3 }}
            onMouseLeave={() => setHover(0)}
        >
            {[1, 2, 3, 4, 5].map((n) => (
                <span
                    key={n}
                    role="button"
                    aria-label={`${n} sao`}
                    onMouseEnter={() => setHover(n)}
                    onClick={() => onPick(n)}
                    style={{
                        fontSize: size,
                        lineHeight: 1,
                        cursor: 'pointer',
                        color:
                            (hover || value) >= n
                                ? 'rgb(var(--c-campfire))'
                                : '#d8dcc8',
                    }}
                >
                    ★
                </span>
            ))}
        </div>
    );
}

export default function ReviewInvite() {
    const {
        found,
        token,
        submitted,
        customer_name,
        code,
        items,
        combos,
        flash,
    } = usePage<Props>().props;
    const [done, setDone] = useState(false);

    const { data, setData, post, processing, errors, transform } = useForm<{
        system_rating: number;
        system_content: string;
        items: ItemForm[];
        combos: ComboForm[];
    }>({
        system_rating: 0,
        system_content: '',
        items: (items ?? []).map((i) => ({
            order_item_id: i.order_item_id,
            rating: 0,
            content: '',
            media: [],
        })),
        combos: (combos ?? []).map((c) => ({
            key: c.key,
            rating: 0,
            content: '',
            media: [],
        })),
    });

    const setItem = (idx: number, patch: Partial<ItemForm>) =>
        setData(
            'items',
            data.items.map((it, j) => (j === idx ? { ...it, ...patch } : it)),
        );

    const setCombo = (idx: number, patch: Partial<ComboForm>) =>
        setData(
            'combos',
            data.combos.map((c, j) => (j === idx ? { ...c, ...patch } : c)),
        );

    const submit = () => {
        // Backend chỉ nhận sao 1–5: bỏ system_rating khi 0, chỉ gửi item ĐÃ chấm sao
        // (item chưa chấm không tạo review → khỏi vướng rule min:1).
        transform((d) => ({
            system_rating: d.system_rating > 0 ? d.system_rating : null,
            system_content: d.system_content,
            items: d.items.filter((i) => i.rating > 0),
            combos: d.combos.filter((c) => c.rating > 0),
        }));
        post(route('review.invite.store', token), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setDone(true),
        });
    };

    const hasRating =
        data.system_rating > 0 ||
        data.items.some((i) => i.rating > 0) ||
        data.combos.some((c) => c.rating > 0);
    const mediaError = Object.keys(errors).some((k) => k.includes('.media'));

    return (
        <>
            <Head title="Đánh giá chuyến đi" />
            <main className="mx-auto max-w-[640px] px-5 pb-16 pt-8">
                {!found ? (
                    <Card>
                        <h1 className="text-[20px] font-extrabold text-ink">
                            Không tìm thấy lời mời đánh giá
                        </h1>
                        <p className="mt-2 text-[14px] text-moss">
                            Link có thể đã hết hạn hoặc không đúng. Bạn có thể
                            đánh giá trực tiếp ở trang sản phẩm sau khi đăng
                            nhập.
                        </p>
                        <Link
                            href="/thiet-bi"
                            className="mt-4 inline-grid h-11 place-items-center rounded-control bg-grass px-6 font-bold text-white"
                        >
                            Xem thiết bị
                        </Link>
                    </Card>
                ) : submitted || done ? (
                    <Card>
                        <div className="text-[40px]">🎉</div>
                        <h1 className="mt-2 text-[20px] font-extrabold text-ink">
                            Cảm ơn bạn đã đánh giá!
                        </h1>
                        <p className="mt-2 text-[14px] text-moss">
                            {flash.success ||
                                'Cảm ơn bạn đã dành thời gian chia sẻ. Hẹn gặp lại chuyến sau!'}
                        </p>
                        <Link
                            href="/"
                            className="mt-4 inline-grid h-11 place-items-center rounded-control bg-grass px-6 font-bold text-white"
                        >
                            Về trang chủ
                        </Link>
                    </Card>
                ) : (
                    <>
                        <h1 className="text-[26px] font-extrabold tracking-tight text-ink">
                            Đánh giá chuyến đi
                        </h1>
                        <p className="mt-1 text-[14px] text-moss">
                            Chào {customer_name}, đơn{' '}
                            <span className="font-mono font-bold text-grass">
                                {code}
                            </span>{' '}
                            đã hoàn tất. Chia sẻ cảm nhận giúp tụi mình nhé!
                        </p>

                        {/* Tổng thể shop */}
                        <Card className="mt-5">
                            <div className="mb-1 font-mono text-[12px] uppercase tracking-[0.1em] text-campfire">
                                Trải nghiệm tổng thể
                            </div>
                            <div className="mb-3 flex items-center justify-between">
                                <h2 className="text-[16px] font-bold text-ink">
                                    Dịch vụ & giao nhận của shop
                                </h2>
                                <Stars
                                    value={data.system_rating}
                                    onPick={(n) => setData('system_rating', n)}
                                />
                            </div>
                            <textarea
                                value={data.system_content}
                                onChange={(e) =>
                                    setData('system_content', e.target.value)
                                }
                                placeholder="Giao nhận, tư vấn, tình trạng đồ... thế nào?"
                                rows={2}
                                className="w-full rounded-[11px] border border-cardBorder bg-white px-3.5 py-2.5 text-[14px] outline-none focus:border-grass"
                            />
                        </Card>

                        {/* Từng lượt combo — MỘT mục chấm cho cả bộ (bopcamping-vxwx).
                            Không hỏi thêm từng món bên trong: khách thuê trọn bộ thì nhớ
                            cái bộ, form dài gấp mấy lần chỉ làm người ta bỏ ngang. */}
                        {(combos ?? []).length > 0 && (
                            <div className="mb-1 mt-5 font-mono text-[12px] uppercase tracking-[0.1em] text-campfire">
                                Combo đã thuê
                            </div>
                        )}
                        {(combos ?? []).map((c, idx) => (
                            <ItemCard
                                key={c.key}
                                name={c.name}
                                subtitle={`Gồm: ${c.items.join(' · ')}`}
                                value={data.combos[idx]}
                                onChange={(patch) => setCombo(idx, patch)}
                                placeholder="Trọn bộ có đủ đồ không? Các món hợp nhau chứ?"
                            />
                        ))}

                        {/* Món thuê lẻ (server đã lọc bỏ món nằm trong combo) */}
                        {(items ?? []).map((it, idx) => (
                            <ItemCard
                                key={it.order_item_id}
                                name={it.name}
                                value={data.items[idx]}
                                onChange={(patch) => setItem(idx, patch)}
                            />
                        ))}

                        {(errors as Record<string, string>).review && (
                            <p className="mt-3 text-[13px] text-red-500">
                                {(errors as Record<string, string>).review}
                            </p>
                        )}
                        {mediaError && (
                            <p className="mt-3 text-[13px] text-red-500">
                                Có tệp không hợp lệ (chỉ nhận ảnh/video, mỗi tệp
                                ≤30MB, tối đa 4/sản phẩm).
                            </p>
                        )}

                        <button
                            onClick={submit}
                            disabled={processing || !hasRating}
                            className="mt-5 h-12 w-full rounded-control text-[16px] font-bold text-white transition disabled:cursor-not-allowed"
                            style={{
                                background:
                                    !processing && hasRating
                                        ? 'rgb(var(--c-grass))'
                                        : 'rgb(var(--c-line2))',
                            }}
                        >
                            {processing ? 'Đang gửi…' : 'Gửi đánh giá'}
                        </button>
                        <p className="mt-2 text-center font-mono text-[12px] text-moss">
                            Chỉ cần chấm sao mục bạn muốn đánh giá. Thêm
                            ảnh/video để đánh giá sinh động hơn.
                        </p>
                    </>
                )}
            </main>
        </>
    );
}

/**
 * Thẻ đánh giá một mục: sao + nhận xét + ảnh/video (tối đa 4).
 *
 * Dùng chung cho sản phẩm lẻ và cho combo — hai bên khác nhau đúng phần chữ (tên, dòng
 * liệt kê món, gợi ý trong ô nhập), còn thao tác thì giống hệt.
 */
function ItemCard({
    name,
    subtitle,
    value,
    onChange,
    placeholder = 'Đồ này dùng thế nào?',
}: {
    name: string;
    subtitle?: string;
    value?: ItemForm | ComboForm;
    onChange: (patch: Partial<ItemForm & ComboForm>) => void;
    placeholder?: string;
}) {
    const fileRef = useRef<HTMLInputElement>(null);
    const media = value?.media ?? [];

    const previews = useMemo(
        () =>
            media.map((f) => ({
                url: URL.createObjectURL(f),
                type: f.type.startsWith('video/')
                    ? ('video' as const)
                    : ('image' as const),
            })),
        [media],
    );

    const addFiles = (files: FileList | null) => {
        if (!files) return;
        onChange({ media: [...media, ...Array.from(files)].slice(0, 4) });
        if (fileRef.current) fileRef.current.value = '';
    };
    const removeAt = (i: number) =>
        onChange({ media: media.filter((_, j) => j !== i) });

    return (
        <Card className="mt-3">
            <div className="mb-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-[15px] font-bold text-ink">{name}</h2>
                    {subtitle && (
                        <p className="mt-0.5 text-[12.5px] leading-[1.5] text-moss">
                            {subtitle}
                        </p>
                    )}
                </div>
                <Stars
                    value={value?.rating ?? 0}
                    onPick={(n) => onChange({ rating: n })}
                />
            </div>
            <textarea
                value={value?.content ?? ''}
                onChange={(e) => onChange({ content: e.target.value })}
                placeholder={placeholder}
                rows={2}
                className="w-full rounded-[11px] border border-cardBorder bg-white px-3.5 py-2.5 text-[14px] outline-none focus:border-grass"
            />

            {/* Ảnh/video */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                {previews.map((p, i) => (
                    <div
                        key={i}
                        className="relative"
                        style={{ width: 56, height: 56 }}
                    >
                        <MediaThumb
                            m={p}
                            size={56}
                            label={`Ảnh vừa chọn ${i + 1}`}
                        />
                        <button
                            type="button"
                            onClick={() => removeAt(i)}
                            aria-label="Xoá"
                            className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-pine text-[12px] text-white"
                        >
                            ×
                        </button>
                    </div>
                ))}
                {media.length < 4 && (
                    <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="grid place-items-center rounded-[11px] text-grass"
                        style={{
                            width: 56,
                            height: 56,
                            border: '1.5px dashed #b9c79a',
                        }}
                    >
                        <span className="text-[18px] leading-none">＋</span>
                        <span className="font-mono text-[10px]">Ảnh/video</span>
                    </button>
                )}
                <span className="font-mono text-[12px] text-moss">
                    {media.length}/4
                </span>
                <input
                    ref={fileRef}
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    hidden
                    onChange={(e) => addFiles(e.target.files)}
                />
            </div>
        </Card>
    );
}

function Card({
    children,
    className = '',
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={`rounded-card border border-cardBorder bg-card p-5 ${className}`}
        >
            {children}
        </div>
    );
}

ReviewInvite.layout = (page: ReactNode) => <SiteLayout>{page}</SiteLayout>;
