import SelectInput from '@/Components/admin/SelectInput';
import AdminLayout from '@/Layouts/AdminLayout';
import {
    KEEP_COPY,
    SEASON_ORDER,
    SEASONS,
    THEME_ORDER,
    themeMeta,
    type SeasonId,
    type ThemeFont,
    type ThemeId,
} from '@/seasons';
import type { PageProps } from '@/types';
import { Head, useForm, usePage } from '@inertiajs/react';
import { ReactNode, useEffect, useState } from 'react';

/**
 * Admin "Thiết kế" — giao diện theo mùa (bopcamping-md6g, docs/seasonal-theme/SPEC.md §5.1).
 * 5 lựa chọn: Mặc định (giao diện gốc) + 4 mùa. Trang admin KHÔNG mang theme mùa — chỉ câu
 * xem trước font hiện bằng chính font đó (font tải riêng ở trang này).
 */

export type DesignSettings = {
    enabled: boolean;
    enabled_themes: ThemeId[];
    mode: 'auto' | 'fixed';
    fixed_theme: ThemeId;
    allow_guest_switch: boolean;
    show_floating_switcher: boolean;
    banner_text: 'keep' | 'season';
    banner_accent_text: string;
    font_mode: 'season' | 'keep';
    fonts: Record<SeasonId, string>;
    motion: { enabled: boolean; mobile: boolean };
    show_picks: boolean;
};

type FontOption = ThemeFont & { label: string };

type Props = PageProps<{
    settings: DesignSettings;
    fontOptions: Record<SeasonId, FontOption[]>;
    previewFontHref: string;
}>;

const SEASON_SHORT: Record<SeasonId, string> = {
    spring: 'Xuân',
    summer: 'Hè',
    autumn: 'Thu',
    winter: 'Đông',
};

const inputCls =
    'w-full rounded-[10px] border border-cardBorder bg-white px-3.5 py-2.5 text-[13.5px] outline-none transition focus:border-grass';

export default function AdminDesign() {
    const { settings, fontOptions, previewFontHref } = usePage<Props>().props;
    const [toast, setToast] = useState('');
    const { data, setData, put, processing, errors, isDirty, setDefaults } =
        useForm<DesignSettings>({
            ...settings,
            // Cấu hình cũ/sửa tay có thể để giao diện cố định là một giao diện đang tắt (server
            // khi đó quay về tự động). Ô chọn chỉ liệt kê giao diện đang bật nên trình duyệt
            // hiện ô đầu tiên — cho dữ liệu form khớp với cái admin nhìn thấy, kẻo bấm Lưu
            // lại bị báo lỗi "giao diện cố định" mà không hiểu vì sao.
            fixed_theme: settings.enabled_themes.includes(settings.fixed_theme)
                ? settings.fixed_theme
                : settings.enabled_themes[0],
        });
    const err = errors as Record<string, string | undefined>;

    // Hiện thông báo sau MỖI lần lưu (lưu lần 2 cùng câu flash thì effect theo flash sẽ
    // không chạy lại), tự ẩn sau 2,5 giây.
    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(''), 2500);
        return () => clearTimeout(t);
    }, [toast]);

    const toggleTheme = (id: ThemeId, on: boolean) => {
        const next = THEME_ORDER.filter((t) =>
            t === id ? on : data.enabled_themes.includes(t),
        );
        if (next.length === 0) return; // ô cuối cùng bị khoá, chặn thêm ở đây
        // Giao diện cố định vừa bị tắt → chuyển sang giao diện được bật đầu tiên, để form
        // không bao giờ ở trạng thái server sẽ từ chối.
        const fixed = next.includes(data.fixed_theme)
            ? data.fixed_theme
            : next[0];
        setData((d) => ({ ...d, enabled_themes: next, fixed_theme: fixed }));
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        setToast('');
        put(route('admin.design.update'), {
            preserveScroll: true,
            onSuccess: (page) => {
                setDefaults(); // giá trị vừa lưu thành mốc "chưa đổi" mới
                setToast(page.props.flash?.success ?? 'Đã lưu giao diện.');
            },
        });
    };

    const accentText = (season: SeasonId) =>
        data.banner_text === 'season'
            ? SEASONS[season].hero
            : {
                  titleLead: KEEP_COPY.titleLead,
                  titleAccent: data.banner_accent_text,
              };

    const off = !data.enabled;

    return (
        <>
            <Head title="Admin · Thiết kế">
                <link rel="stylesheet" href={previewFontHref} />
            </Head>
            <div className="mx-auto max-w-[860px] p-4 sm:p-6">
                <h1 className="mb-1 text-[22px] font-extrabold text-ink">
                    Thiết kế
                </h1>
                <p className="mb-5 text-[14px] text-moss">
                    Giao diện theo mùa cho trang khách: màu, banner, font tiêu
                    đề. Trang quản trị không đổi giao diện.
                </p>

                {toast && (
                    <div
                        role="status"
                        className="mb-4 rounded-[10px] border border-grass/40 bg-soft px-4 py-2.5 text-[14px] font-semibold text-pine"
                    >
                        {toast}
                    </div>
                )}

                <form onSubmit={submit} className="space-y-6">
                    <Section title="Giao diện theo mùa">
                        <Toggle
                            label="Bật giao diện theo mùa"
                            hint="Tắt thì cả site dùng giao diện Mặc định (như hiện tại), không hiện dải chọn và nút nổi."
                            checked={data.enabled}
                            onChange={(v) => setData('enabled', v)}
                        />

                        <div className={off ? 'opacity-55' : ''}>
                            <Label>Giao diện được bật</Label>
                            <div className="flex flex-wrap gap-2">
                                {THEME_ORDER.map((id) => {
                                    const meta = themeMeta(id);
                                    const checked =
                                        data.enabled_themes.includes(id);
                                    const last =
                                        checked &&
                                        data.enabled_themes.length === 1;
                                    return (
                                        <label
                                            key={id}
                                            title={
                                                last
                                                    ? 'Phải bật ít nhất một giao diện'
                                                    : undefined
                                            }
                                            className={`flex items-center gap-2 rounded-pill border px-3.5 py-2 text-[14px] font-semibold transition ${checked ? 'border-grass bg-soft text-pine' : 'border-cardBorder bg-white text-moss'} ${last ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                disabled={last}
                                                onChange={(e) =>
                                                    toggleTheme(
                                                        id,
                                                        e.target.checked,
                                                    )
                                                }
                                                className="h-4 w-4 accent-grass"
                                            />
                                            <span
                                                aria-hidden
                                                className="h-3.5 w-3.5 rounded-full border border-black/10"
                                                style={{
                                                    background: meta.preview,
                                                }}
                                            />
                                            {meta.name}
                                        </label>
                                    );
                                })}
                            </div>
                            <Hint>
                                Ít nhất một giao diện; ô cuối cùng bị khoá. Dải
                                chọn của khách chỉ hiện các giao diện được bật.
                            </Hint>
                            <FieldError msg={err.enabled_themes} />
                        </div>

                        <div className={off ? 'opacity-55' : ''}>
                            <Label>Chọn giao diện</Label>
                            <Radio
                                name="mode"
                                checked={data.mode === 'auto'}
                                onChange={() => setData('mode', 'auto')}
                                label="Tự động theo tháng"
                                hint="Xuân tháng 2–4 · Hè 5–7 · Thu 8–10 · Đông 11–1 (giờ Việt Nam). Mùa của tháng bị tắt thì dùng mùa được bật đầu tiên."
                            />
                            <div className="flex flex-wrap items-center gap-3">
                                <Radio
                                    name="mode"
                                    checked={data.mode === 'fixed'}
                                    onChange={() => setData('mode', 'fixed')}
                                    label="Cố định:"
                                />
                                <SelectInput
                                    className="w-[220px]"
                                    ariaLabel="Giao diện cố định"
                                    value={data.fixed_theme}
                                    onChange={(v) =>
                                        setData((d) => ({
                                            ...d,
                                            mode: 'fixed',
                                            fixed_theme: v as ThemeId,
                                        }))
                                    }
                                    options={data.enabled_themes.map((id) => ({
                                        value: id,
                                        label: themeMeta(id).name,
                                    }))}
                                />
                            </div>
                            <FieldError msg={err.fixed_theme ?? err.mode} />
                        </div>

                        <div className={off ? 'opacity-55' : ''}>
                            <Toggle
                                label="Cho khách tự đổi giao diện trên site"
                                hint="Hiện dải chọn ở đáy banner trang chủ. Lựa chọn của khách lưu trên máy họ."
                                checked={data.allow_guest_switch}
                                onChange={(v) =>
                                    setData('allow_guest_switch', v)
                                }
                            />
                            <Toggle
                                label="Hiện nút đổi giao diện nổi trên mọi trang"
                                hint="Nút tròn góc trái-dưới, có ở mọi trang khách. Cần bật “Cho khách tự đổi”."
                                checked={data.show_floating_switcher}
                                disabled={!data.allow_guest_switch}
                                onChange={(v) =>
                                    setData('show_floating_switcher', v)
                                }
                            />
                        </div>
                    </Section>

                    <Section title="Chữ banner">
                        <div>
                            <Radio
                                name="banner_text"
                                checked={data.banner_text === 'keep'}
                                onChange={() => setData('banner_text', 'keep')}
                                label="Giữ nguyên chữ hiện có"
                                hint="Mọi giao diện dùng chữ gốc của site; chỉ màu, font, cảnh đổi theo mùa."
                            />
                            <Radio
                                name="banner_text"
                                checked={data.banner_text === 'season'}
                                onChange={() =>
                                    setData('banner_text', 'season')
                                }
                                label="Theo mùa"
                                hint="Mỗi mùa một câu tiêu đề và lời giới thiệu riêng. Giao diện Mặc định vẫn giữ chữ gốc."
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="banner_accent_text"
                                className="mb-1.5 block text-[13px] font-semibold text-pine"
                            >
                                Phần chữ nhấn của tiêu đề
                            </label>
                            <div className="flex items-baseline gap-2">
                                <span className="whitespace-nowrap text-[14px] text-moss">
                                    {KEEP_COPY.titleLead}
                                </span>
                                <input
                                    id="banner_accent_text"
                                    value={data.banner_accent_text}
                                    maxLength={60}
                                    onChange={(e) =>
                                        setData(
                                            'banner_accent_text',
                                            e.target.value,
                                        )
                                    }
                                    className={inputCls}
                                />
                            </div>
                            <Hint>
                                Dòng chữ màu nổi bật của tiêu đề (tối đa 60 ký
                                tự). Dùng cho giao diện Mặc định và khi “Giữ
                                nguyên chữ”.
                            </Hint>
                            <FieldError msg={err.banner_accent_text} />
                        </div>
                    </Section>

                    <Section title="Font tiêu đề">
                        <div className="flex flex-wrap gap-x-6">
                            <Radio
                                name="font_mode"
                                checked={data.font_mode === 'season'}
                                onChange={() => setData('font_mode', 'season')}
                                label="Theo mùa"
                            />
                            <Radio
                                name="font_mode"
                                checked={data.font_mode === 'keep'}
                                onChange={() => setData('font_mode', 'keep')}
                                label="Giữ nguyên Be Vietnam Pro"
                            />
                        </div>
                        <div
                            className={`space-y-3 ${data.font_mode === 'keep' ? 'opacity-55' : ''}`}
                        >
                            {SEASON_ORDER.map((season) => {
                                const options = fontOptions[season] ?? [];
                                const font =
                                    options.find(
                                        (f) => f.key === data.fonts[season],
                                    ) ?? options[0];
                                const copy = accentText(season);
                                return (
                                    <div
                                        key={season}
                                        className="grid items-center gap-2 rounded-[12px] border border-cardBorder bg-white p-3 sm:grid-cols-[64px_240px_minmax(0,1fr)]"
                                    >
                                        <span className="text-[14px] font-bold text-pine">
                                            {SEASON_SHORT[season]}
                                        </span>
                                        <SelectInput
                                            ariaLabel={`Font mùa ${SEASON_SHORT[season]}`}
                                            value={data.fonts[season]}
                                            onChange={(v) =>
                                                setData('fonts', {
                                                    ...data.fonts,
                                                    [season]: v,
                                                })
                                            }
                                            options={options.map((f) => ({
                                                value: f.key,
                                                label: f.label,
                                            }))}
                                        />
                                        {font && (
                                            <p
                                                data-testid={`font-preview-${season}`}
                                                className="min-w-0 text-[20px] leading-tight text-ink"
                                                style={{
                                                    fontFamily: font.display,
                                                    fontWeight: 800,
                                                }}
                                            >
                                                {copy.titleLead}{' '}
                                                <span
                                                    style={{
                                                        fontFamily: font.accent,
                                                        fontStyle:
                                                            font.accent_style,
                                                        fontWeight:
                                                            font.accent_weight,
                                                        color: SEASONS[season]
                                                            .palette.grass,
                                                    }}
                                                >
                                                    {copy.titleAccent}
                                                </span>
                                            </p>
                                        )}
                                        <div className="sm:col-span-3">
                                            <FieldError
                                                msg={err[`fonts.${season}`]}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </Section>

                    <Section title="Hiệu ứng & nội dung">
                        <Toggle
                            label="Hiệu ứng chuyển động"
                            hint="Cảnh banner chuyển động và hạt rơi (hoa, lá, tuyết). Khách bật “giảm chuyển động” trên máy thì luôn tắt."
                            checked={data.motion.enabled}
                            onChange={(v) =>
                                setData('motion', {
                                    ...data.motion,
                                    enabled: v,
                                })
                            }
                        />
                        <Toggle
                            label="Hiệu ứng trên điện thoại"
                            hint="Tắt để trang nhẹ hơn trên máy yếu."
                            checked={data.motion.mobile}
                            disabled={!data.motion.enabled}
                            onChange={(v) =>
                                setData('motion', { ...data.motion, mobile: v })
                            }
                        />
                        <Toggle
                            label="Hiện khối “Gợi ý mùa này” ở trang chủ"
                            hint="Chỉ có ở 4 mùa; giao diện Mặc định không có khối này."
                            checked={data.show_picks}
                            onChange={(v) => setData('show_picks', v)}
                        />
                    </Section>

                    <div className="flex flex-col gap-4 rounded-card border border-cardBorder bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <div className="mb-2 text-[13px] font-semibold text-pine">
                                Xem trước (mở tab mới, không lưu)
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {THEME_ORDER.map((id) => (
                                    <a
                                        key={id}
                                        href={`/?preview_season=${id}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="rounded-pill border border-cardBorder bg-white px-3 py-1.5 text-[13px] font-semibold text-pine transition hover:border-grass"
                                    >
                                        {themeMeta(id).short}
                                    </a>
                                ))}
                            </div>
                            <Hint>
                                Xem trước dùng font và chữ banner đã lưu
                                {isDirty ? ' — đang có thay đổi chưa lưu' : ''}.
                            </Hint>
                        </div>
                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-[10px] bg-grass px-6 py-2.5 text-[14px] font-bold text-white transition hover:bg-pine disabled:opacity-60"
                        >
                            {processing ? 'Đang lưu…' : 'Lưu'}
                        </button>
                    </div>
                </form>
            </div>
        </>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-4 rounded-card border border-cardBorder bg-card p-5">
            <h2 className="text-[15px] font-bold text-pine">{title}</h2>
            {children}
        </section>
    );
}

function Label({ children }: { children: ReactNode }) {
    return (
        <div className="mb-2 text-[13px] font-semibold text-pine">
            {children}
        </div>
    );
}

function Hint({ children }: { children: ReactNode }) {
    return <p className="mt-1 text-[12px] text-moss">{children}</p>;
}

function FieldError({ msg }: { msg?: string }) {
    return msg ? (
        <p role="alert" className="mt-1 text-[12px] text-[#b3493a]">
            {msg}
        </p>
    ) : null;
}

function Toggle({
    label,
    hint,
    checked,
    disabled = false,
    onChange,
}: {
    label: string;
    hint?: string;
    checked: boolean;
    disabled?: boolean;
    onChange: (v: boolean) => void;
}) {
    return (
        <label
            className={`flex items-start gap-2.5 py-1.5 ${disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'}`}
        >
            <input
                type="checkbox"
                role="switch"
                checked={checked}
                disabled={disabled}
                onChange={(e) => onChange(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-grass"
            />
            <span>
                <span className="block text-[14px] font-semibold text-ink">
                    {label}
                </span>
                {hint && (
                    <span className="block text-[12px] text-moss">{hint}</span>
                )}
            </span>
        </label>
    );
}

function Radio({
    name,
    label,
    hint,
    checked,
    onChange,
}: {
    name: string;
    label: string;
    hint?: string;
    checked: boolean;
    onChange: () => void;
}) {
    return (
        <label className="flex cursor-pointer items-start gap-2.5 py-1.5">
            <input
                type="radio"
                name={name}
                checked={checked}
                onChange={onChange}
                className="mt-0.5 h-4 w-4 accent-grass"
            />
            <span>
                <span className="block text-[14px] font-semibold text-ink">
                    {label}
                </span>
                {hint && (
                    <span className="block text-[12px] text-moss">{hint}</span>
                )}
            </span>
        </label>
    );
}

AdminDesign.layout = (page: ReactNode) => <AdminLayout>{page}</AdminLayout>;
