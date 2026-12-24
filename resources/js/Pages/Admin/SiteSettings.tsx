import AdminLayout from '@/Layouts/AdminLayout';
import type { PageProps } from '@/types';
import { Head, useForm, usePage } from '@inertiajs/react';
import { ReactNode, useEffect, useState } from 'react';

type Settings = {
    hotline_primary: string | null;
    hotline_secondary: string | null;
    zalo1_label: string | null;
    zalo1_phone: string | null;
    zalo1_url: string | null;
    zalo2_label: string | null;
    zalo2_phone: string | null;
    zalo2_url: string | null;
    facebook_url: string | null;
    tiktok_url: string | null;
    working_hours: string | null;
    pickup_hour: number;
    return_hour: number;
    morning_end_hour: number;
    afternoon_start_hour: number;
    ga_measurement_id: string | null;
    google_site_verification: string | null;
    meta_pixel_id: string | null;
    tiktok_pixel_id: string | null;
    contract_business_name: string | null;
    contract_representative: string | null;
    contract_representative_title: 'Ông' | 'Bà' | null;
    contract_business_code: string | null;
    contract_address: string | null;
    contract_phone: string | null;
    contract_email: string | null;
};

type Props = PageProps<{
    settings: Settings;
    locations: { name: string; area: string | null }[];
}>;

const inputCls =
    'w-full rounded-[10px] border border-cardBorder px-3.5 py-2.5 text-[13.5px] outline-none transition focus:border-grass';

export default function AdminSiteSettings() {
    const { settings, locations, flash } = usePage<Props>().props;
    const [toast, setToast] = useState('');

    const { data, setData, put, processing, errors } = useForm<
        Record<string, string>
    >({
        hotline_primary: settings.hotline_primary ?? '',
        hotline_secondary: settings.hotline_secondary ?? '',
        zalo1_label: settings.zalo1_label ?? '',
        zalo1_phone: settings.zalo1_phone ?? '',
        zalo1_url: settings.zalo1_url ?? '',
        zalo2_label: settings.zalo2_label ?? '',
        zalo2_phone: settings.zalo2_phone ?? '',
        zalo2_url: settings.zalo2_url ?? '',
        facebook_url: settings.facebook_url ?? '',
        tiktok_url: settings.tiktok_url ?? '',
        working_hours: settings.working_hours ?? '',
        pickup_hour: String(settings.pickup_hour ?? 8),
        return_hour: String(settings.return_hour ?? 20),
        morning_end_hour: String(settings.morning_end_hour ?? 12),
        afternoon_start_hour: String(settings.afternoon_start_hour ?? 13),
        ga_measurement_id: settings.ga_measurement_id ?? '',
        google_site_verification: settings.google_site_verification ?? '',
        meta_pixel_id: settings.meta_pixel_id ?? '',
        tiktok_pixel_id: settings.tiktok_pixel_id ?? '',
        contract_business_name: settings.contract_business_name ?? '',
        contract_representative: settings.contract_representative ?? '',
        contract_representative_title:
            settings.contract_representative_title ?? '',
        contract_business_code: settings.contract_business_code ?? '',
        contract_address: settings.contract_address ?? '',
        contract_phone: settings.contract_phone ?? '',
        contract_email: settings.contract_email ?? '',
    });

    useEffect(() => {
        if (flash.success) {
            setToast(flash.success);
            const t = setTimeout(() => setToast(''), 2500);
            return () => clearTimeout(t);
        }
    }, [flash.success]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(route('admin.settings.update'), { preserveScroll: true });
    };

    const field = (
        key: keyof typeof data,
        label: string,
        placeholder = '',
        hint = '',
    ) => (
        <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-pine">
                {label}
            </label>
            <input
                value={data[key]}
                onChange={(e) => setData(key, e.target.value)}
                placeholder={placeholder}
                className={inputCls}
            />
            {hint && <p className="mt-1 text-[11px] text-[#a3ad92]">{hint}</p>}
            {errors[key] && (
                <p className="mt-1 text-[12px] text-[#b3493a]">{errors[key]}</p>
            )}
        </div>
    );

    return (
        <>
            <Head title="Admin · Cài đặt shop" />
            <div className="mx-auto max-w-[820px] p-4 sm:p-6">
                <h1 className="mb-1 text-[22px] font-extrabold text-ink">
                    Cài đặt shop
                </h1>
                <p className="mb-5 text-[14px] text-moss">
                    Thông tin liên hệ &amp; mạng xã hội hiển thị ở footer và dải
                    Zalo trang chủ.
                </p>

                {toast && (
                    <div className="mb-4 rounded-[10px] border border-grass/40 bg-[#eef2e3] px-4 py-2.5 text-[14px] font-semibold text-pine">
                        {toast}
                    </div>
                )}

                <form onSubmit={submit} className="space-y-6">
                    {/* Hotline */}
                    <section className="rounded-card border border-cardBorder bg-card p-5">
                        <h2 className="mb-3 text-[15px] font-bold text-pine">
                            Số điện thoại
                        </h2>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {field(
                                'hotline_primary',
                                'Hotline chính',
                                '0976544370',
                                'Khách bấm vào sẽ gọi trực tiếp',
                            )}
                            {field(
                                'hotline_secondary',
                                'Hotline phụ',
                                '0373655008',
                            )}
                            {field(
                                'working_hours',
                                'Giờ làm việc',
                                '8:00 – 21:00 hằng ngày',
                            )}
                        </div>
                    </section>

                    {/* Khung giờ giao/trả mặc định (adr_turnaround_buffer) */}
                    <section className="rounded-card border border-cardBorder bg-card p-5">
                        <h2 className="mb-1 text-[15px] font-bold text-pine">
                            Khung giờ giao/trả mặc định
                        </h2>
                        <p className="mb-3 text-[12.5px] text-moss">
                            Hiển thị kỳ vọng cho khách (VD: nhận từ 8h, trả
                            trước 20h). Ngoài khung giờ này khách liên hệ để sắp
                            xếp thêm. Không ảnh hưởng tính tồn kho.
                        </p>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-[13px] font-semibold text-pine">
                                    Giờ giao (0–23)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    max="23"
                                    value={data.pickup_hour}
                                    onChange={(e) =>
                                        setData('pickup_hour', e.target.value)
                                    }
                                    className={inputCls}
                                />
                                {errors.pickup_hour && (
                                    <p className="mt-1 text-[12px] text-[#b3493a]">
                                        {errors.pickup_hour}
                                    </p>
                                )}
                            </div>
                            <div>
                                <label className="mb-1.5 block text-[13px] font-semibold text-pine">
                                    Giờ trả (0–23)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    max="23"
                                    value={data.return_hour}
                                    onChange={(e) =>
                                        setData('return_hour', e.target.value)
                                    }
                                    className={inputCls}
                                />
                                {errors.return_hour && (
                                    <p className="mt-1 text-[12px] text-[#b3493a]">
                                        {errors.return_hour}
                                    </p>
                                )}
                            </div>
                            <div>
                                <label className="mb-1.5 block text-[13px] font-semibold text-pine">
                                    Giờ kết thúc buổi sáng (0–23)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    max="23"
                                    value={data.morning_end_hour}
                                    onChange={(e) =>
                                        setData(
                                            'morning_end_hour',
                                            e.target.value,
                                        )
                                    }
                                    className={inputCls}
                                />
                                <p className="mt-1 text-[11.5px] text-moss">
                                    Buổi sáng: giờ giao → giờ này (vd 8h–12h).
                                </p>
                                {errors.morning_end_hour && (
                                    <p className="mt-1 text-[12px] text-[#b3493a]">
                                        {errors.morning_end_hour}
                                    </p>
                                )}
                            </div>
                            <div>
                                <label className="mb-1.5 block text-[13px] font-semibold text-pine">
                                    Giờ bắt đầu buổi chiều (0–23)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    max="23"
                                    value={data.afternoon_start_hour}
                                    onChange={(e) =>
                                        setData(
                                            'afternoon_start_hour',
                                            e.target.value,
                                        )
                                    }
                                    className={inputCls}
                                />
                                <p className="mt-1 text-[11.5px] text-moss">
                                    Buổi chiều: giờ này → giờ trả (vd 13h–21h).
                                    Khoảng giữa để chuẩn bị/ship.
                                </p>
                                {errors.afternoon_start_hour && (
                                    <p className="mt-1 text-[12px] text-[#b3493a]">
                                        {errors.afternoon_start_hour}
                                    </p>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Zalo */}
                    <section className="rounded-card border border-cardBorder bg-card p-5">
                        <h2 className="mb-1 text-[15px] font-bold text-pine">
                            Tài khoản Zalo
                        </h2>
                        <p className="mb-3 text-[12.5px] text-moss">
                            Để trống ô "Link Zalo" thì nút Zalo trỏ về{' '}
                            <span className="font-mono">Zalo OA</span> chính
                            thức của shop. Số điện thoại vẫn hiện ở footer để
                            khách gọi, nhưng không còn dùng để tạo đường dẫn.
                        </p>
                        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                            {field(
                                'zalo1_label',
                                'Tên hiển thị #1',
                                'Tư vấn & đặt đồ',
                            )}
                            {field('zalo1_phone', 'SĐT Zalo #1', '0976544370')}
                            {field(
                                'zalo1_url',
                                'Link Zalo #1 (tuỳ chọn)',
                                'https://zalo.me/...',
                            )}
                        </div>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            {field(
                                'zalo2_label',
                                'Tên hiển thị #2',
                                'Hỗ trợ thêm',
                            )}
                            {field('zalo2_phone', 'SĐT Zalo #2', '0373655008')}
                            {field(
                                'zalo2_url',
                                'Link Zalo #2 (tuỳ chọn)',
                                'https://zalo.me/...',
                            )}
                        </div>
                    </section>

                    {/* Social */}
                    <section className="rounded-card border border-cardBorder bg-card p-5">
                        <h2 className="mb-1 text-[15px] font-bold text-pine">
                            Mạng xã hội
                        </h2>
                        <p className="mb-3 text-[12.5px] text-moss">
                            Để trống thì icon tương ứng sẽ ẩn ở footer.
                        </p>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {field(
                                'facebook_url',
                                'Facebook',
                                'https://facebook.com/...',
                            )}
                            {field(
                                'tiktok_url',
                                'TikTok',
                                'https://tiktok.com/@...',
                            )}
                        </div>
                    </section>

                    {/* SEO & theo dõi */}
                    <section className="rounded-card border border-cardBorder bg-card p-5">
                        <h2 className="mb-1 text-[15px] font-bold text-pine">
                            SEO &amp; theo dõi
                        </h2>
                        <p className="mb-3 text-[12.5px] text-moss">
                            Để trống thì không chèn mã nào. Lấy mã GA4 ở{' '}
                            <span className="font-semibold">
                                Google Analytics → Quản trị → Luồng dữ liệu
                            </span>
                            , mã xác minh ở{' '}
                            <span className="font-semibold">
                                Google Search Console
                            </span>{' '}
                            (phương thức thẻ HTML).
                        </p>
                        {/* bopcamping-vqwr: mọi công cụ chờ khách đồng ý cookie mới chạy. */}
                        <p className="mb-3 text-[12.5px] text-moss">
                            Có mã GA4, Meta Pixel hoặc TikTok Pixel thì trang
                            khách hiện banner xin phép cookie. Các công cụ này
                            chỉ chạy với khách bấm{' '}
                            <span className="font-semibold">Đồng ý</span>, nên
                            số liệu và tệp khách quảng cáo sẽ nhỏ hơn thực tế.
                            Bật thêm pixel quảng cáo thì khách đã đồng ý trước
                            đó được hỏi lại.
                        </p>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {field(
                                'ga_measurement_id',
                                'Mã đo lường GA4',
                                'G-XXXXXXXXXX',
                                'Dạng G-XXXXXXXX — bật Google Analytics 4',
                            )}
                            {field(
                                'google_site_verification',
                                'Mã xác minh Search Console',
                                'abcXyz123...',
                                'Chỉ dán phần content của thẻ meta verification',
                            )}
                            {field(
                                'meta_pixel_id',
                                'Meta Pixel ID (Facebook/Instagram)',
                                '123456789012345',
                                'Chỉ dãy số — lấy ở Meta Events Manager → Nguồn dữ liệu',
                            )}
                            {field(
                                'tiktok_pixel_id',
                                'TikTok Pixel ID',
                                'C4ABC123DEF456GHI789',
                                'Chữ và số — lấy ở TikTok Ads Manager → Tài sản → Sự kiện',
                            )}
                        </div>
                        <p className="mt-3 text-[12px] text-moss">
                            Mã chỉ chạy ở trang khách (không chạy ở trang
                            admin/shipper). Web tự gửi sự kiện xem thiết bị,
                            thêm vào giỏ, bắt đầu đặt, đặt đơn thành công và bấm
                            liên hệ — không gửi tên, SĐT hay email của khách.
                        </p>
                    </section>

                    {/* Bên A trên hợp đồng thuê (bopcamping-45ga) */}
                    <section className="rounded-card border border-cardBorder bg-card p-5">
                        <h2 className="mb-1 text-[15px] font-bold text-pine">
                            Thông tin trên hợp đồng thuê (Bên A)
                        </h2>
                        <p className="mb-3 text-[12.5px] text-moss">
                            In vào mục &quot;Bên cho thuê&quot; và chữ ký đại
                            diện khi bấm{' '}
                            <span className="font-semibold">In hợp đồng</span> ở
                            chi tiết đơn. Ô nào để trống sẽ in dòng chấm để viết
                            tay. Không hiện trên web cho khách.
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {field(
                                'contract_business_name',
                                'Tên hộ kinh doanh',
                                'VD: BỐP CAMPING',
                            )}
                            {/* Danh xưng in ở "(đại diện: Ông …)"; dòng chữ ký chỉ in họ tên. */}
                            <div>
                                <label
                                    htmlFor="contract_representative"
                                    className="mb-1.5 block text-[13px] font-semibold text-pine"
                                >
                                    Người đại diện (ký hợp đồng)
                                </label>
                                <div className="flex gap-2">
                                    <select
                                        aria-label="Danh xưng người đại diện"
                                        value={
                                            data.contract_representative_title
                                        }
                                        onChange={(e) =>
                                            setData(
                                                'contract_representative_title',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-[10px] border border-cardBorder px-2.5 py-2.5 text-[13.5px] outline-none transition focus:border-grass"
                                    >
                                        <option value="">—</option>
                                        <option value="Ông">Ông</option>
                                        <option value="Bà">Bà</option>
                                    </select>
                                    <input
                                        id="contract_representative"
                                        value={data.contract_representative}
                                        onChange={(e) =>
                                            setData(
                                                'contract_representative',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Họ và tên"
                                        className={inputCls}
                                    />
                                </div>
                                {(errors.contract_representative ||
                                    errors.contract_representative_title) && (
                                    <p className="mt-1 text-[12px] text-[#b3493a]">
                                        {errors.contract_representative ||
                                            errors.contract_representative_title}
                                    </p>
                                )}
                            </div>
                            {field(
                                'contract_business_code',
                                'Mã số hộ kinh doanh',
                            )}
                            {field('contract_phone', 'Điện thoại')}
                            {field(
                                'contract_address',
                                'Địa chỉ đăng ký kinh doanh',
                            )}
                            {field('contract_email', 'Email / Fanpage')}
                        </div>
                    </section>

                    {/* Địa chỉ (read-only, lấy từ Điểm cắm trại) */}
                    <section className="rounded-card border border-cardBorder bg-[#f8faf4] p-5">
                        <h2 className="mb-1 text-[15px] font-bold text-pine">
                            Địa chỉ hiển thị
                        </h2>
                        <p className="mb-3 text-[12.5px] text-moss">
                            Địa chỉ ở footer lấy từ các vị trí đang mở trong mục{' '}
                            <span className="font-semibold">Điểm cắm trại</span>{' '}
                            — sửa ở đó.
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {locations.length === 0 ? (
                                <span className="text-[13px] text-moss">
                                    Chưa có vị trí phục vụ nào đang mở.
                                </span>
                            ) : (
                                locations.map((l) => (
                                    <span
                                        key={l.name}
                                        className="rounded-pill border border-cardBorder bg-white px-3 py-1.5 text-[13px] font-semibold text-pine"
                                    >
                                        {l.name}
                                        {l.area ? ` – ${l.area}` : ''}
                                    </span>
                                ))
                            )}
                        </div>
                    </section>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-[10px] bg-grass px-6 py-2.5 text-[14px] font-bold text-white transition hover:bg-pine disabled:opacity-60"
                        >
                            {processing ? 'Đang lưu…' : 'Lưu thông tin'}
                        </button>
                    </div>
                </form>
            </div>
        </>
    );
}

AdminSiteSettings.layout = (page: ReactNode) => (
    <AdminLayout>{page}</AdminLayout>
);
