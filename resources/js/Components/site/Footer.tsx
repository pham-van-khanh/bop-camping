import Logo from '@/Components/Logo';
import { emit, EVENTS } from '@/lib/bus';
import type { PageProps } from '@/types';
import { Link, usePage } from '@inertiajs/react';

/**
 * Icon mạng xã hội — dùng logo gốc (PNG) thay vì vẽ lại bằng SVG một màu, để đúng
 * nhận diện thương hiệu. Ba logo khác hình nhau (Facebook tròn, TikTok là glyph rời,
 * Zalo bo góc có đuôi) nên bọc chung một ô trắng bo góc cho đều hàng.
 *
 * Khối này từng bị xoá nhầm ở commit e2c14f2 khiến điền Facebook/TikTok trong admin
 * không hiện gì — dựng lại ở bopcamping-h0hh.
 */
const SOCIAL_ICON = {
    facebook: '/images/communication.png',
    tiktok: '/images/tik-tok.png',
    zalo: '/images/zalo-icon.png',
} as const;

export default function Footer() {
    const { site, analytics } = usePage<PageProps>().props;
    const hotlines = [site?.hotline_primary, site?.hotline_secondary].filter(
        Boolean,
    ) as string[];

    // Chỉ hiện icon đã cấu hình. Zalo ở đây là OA (kênh chính thức) — còn liên hệ
    // theo SỐ nằm ở cột "Liên hệ Zalo" bên dưới, hai thứ khác nhau.
    const socials = [
        {
            kind: 'facebook' as const,
            url: site?.facebook_url,
            label: 'Facebook',
        },
        { kind: 'tiktok' as const, url: site?.tiktok_url, label: 'TikTok' },
        { kind: 'zalo' as const, url: site?.zalo_oa, label: 'Zalo OA' },
    ].filter((s) => !!s.url);

    return (
        <footer
            data-track-placement="footer"
            className="mt-5 border-t border-edge"
            style={{ background: 'var(--footer-bg)' }}
        >
            <div
                className="mx-auto grid max-w-wrap gap-7 px-gutter pb-[30px] pt-10"
                style={{
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                }}
            >
                <div>
                    <div className="mb-3 flex items-center gap-2.5">
                        <Logo size={120} loading="lazy" />
                        <span className="text-base font-extrabold text-pine">
                            BỐP CAMPING
                        </span>
                    </div>
                    <p className="m-0 mb-4 max-w-[240px] text-[13.5px] leading-[1.6] text-muted">
                        Cho thuê thiết bị cắm trại theo ngày. Giao nhận tận nơi,
                        cọc linh hoạt, trả tiền khi nhận.
                    </p>
                    {socials.length > 0 && (
                        <div className="flex gap-2.5">
                            {socials.map((s) => (
                                <a
                                    key={s.kind}
                                    href={s.url as string}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label={s.label}
                                    title={s.label}
                                    className="grid h-9 w-9 place-items-center rounded-[10px] border border-line bg-white transition hover:border-grass"
                                >
                                    <img
                                        src={SOCIAL_ICON[s.kind]}
                                        alt=""
                                        width={20}
                                        height={20}
                                        loading="lazy"
                                        className="h-5 w-5 object-contain"
                                    />
                                </a>
                            ))}
                        </div>
                    )}
                </div>

                <div>
                    <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.05em] text-muted2">
                        Thuê đồ
                    </div>
                    <div className="flex flex-col gap-[9px] text-[14px] text-moss">
                        <Link href="/thiet-bi" className="hover:text-grass">
                            Tất cả thiết bị
                        </Link>
                        <Link href="/combos" className="hover:text-grass">
                            Combo tiết kiệm
                        </Link>
                        <Link href="/cam-nang" className="hover:text-grass">
                            Cẩm nang cắm trại
                        </Link>
                        {(site?.addresses ?? []).map((a) => (
                            <Link
                                key={a.slug}
                                href={`/thue-do-cam-trai/${a.slug}`}
                                className="hover:text-grass"
                            >
                                Thuê đồ cắm trại {a.name}
                            </Link>
                        ))}
                        <Link
                            href="/diem-cam-trai"
                            className="hover:text-grass"
                        >
                            Điểm cắm trại
                        </Link>
                        <Link href="/gioi-thieu" className="hover:text-grass">
                            Giới thiệu
                        </Link>
                        <Link href="/tra-cuu" className="hover:text-grass">
                            Tra cứu đơn
                        </Link>
                        <Link href="/#faq" className="hover:text-grass">
                            Câu hỏi thường gặp
                        </Link>
                    </div>
                </div>

                <div>
                    <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.05em] text-muted2">
                        Chính sách
                    </div>
                    <div className="flex flex-col gap-[9px] text-[14px] text-moss">
                        <Link
                            href="/chinh-sach-bao-mat"
                            className="hover:text-grass"
                        >
                            Chính sách bảo mật
                        </Link>
                        <Link
                            href="/dieu-khoan-su-dung"
                            className="hover:text-grass"
                        >
                            Điều khoản sử dụng
                        </Link>
                        <Link
                            href="/chinh-sach-thanh-toan"
                            className="hover:text-grass"
                        >
                            Chính sách thanh toán
                        </Link>
                        <Link
                            href="/chinh-sach-giao-nhan"
                            className="hover:text-grass"
                        >
                            Chính sách giao nhận
                        </Link>
                        <Link
                            href="/chinh-sach-doi-tra"
                            className="hover:text-grass"
                        >
                            Chính sách hủy / đổi / trả
                        </Link>
                        <button
                            type="button"
                            onClick={() => emit(EVENTS.openFeedback)}
                            className="text-left hover:text-grass"
                        >
                            Góp ý cho shop
                        </button>
                        {/* Mở lại banner cookie để đổi ý (bopcamping-vqwr). Không dùng
                            công cụ phân tích nào thì không có gì để chỉnh. */}
                        {analytics && (
                            <button
                                type="button"
                                onClick={() => emit(EVENTS.openCookieSettings)}
                                className="text-left hover:text-grass"
                            >
                                Cài đặt cookie
                            </button>
                        )}
                    </div>
                </div>

                <div>
                    <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.05em] text-muted2">
                        Liên hệ Zalo
                    </div>
                    <div className="flex flex-col gap-[9px] text-[14px] text-moss">
                        {/* OA đứng đầu cột (bopcamping-ygsu): nút nổi đã chuyển sang Zalo
                            theo số, nên đây là chỗ khách thấy OA bằng chữ. */}
                        {site?.zalo_oa && (
                            <a
                                href={site.zalo_oa}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:text-grass"
                            >
                                Zalo OA BỐP CAMPING
                            </a>
                        )}
                        {[site?.zalo_1, site?.zalo_2]
                            .filter((z) => z?.url)
                            .map((z, i) => (
                                <a
                                    key={i}
                                    href={z!.url as string}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="hover:text-grass"
                                >
                                    {z!.label || 'Zalo'}
                                    {z!.phone ? ` · ${z!.phone}` : ''}
                                </a>
                            ))}
                    </div>
                </div>

                <div>
                    <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.05em] text-muted2">
                        Liên hệ
                    </div>
                    {hotlines.map((h) => (
                        <a
                            key={h}
                            href={`tel:${h.replace(/\s/g, '')}`}
                            className="mb-1.5 block font-mono text-[15px] font-bold text-grass hover:text-pine"
                        >
                            {h}
                        </a>
                    ))}
                    <div className="mt-1.5 text-[13.5px] leading-[1.6] text-moss">
                        {site?.working_hours && (
                            <>
                                {site.working_hours}
                                <br />
                            </>
                        )}
                        {(site?.addresses ?? []).map((a) => (
                            <span key={a.name} className="block">
                                {a.name}
                                {(a.address ?? a.area)
                                    ? ` – ${a.address ?? a.area}`
                                    : ''}
                            </span>
                        ))}
                    </div>
                </div>
            </div>
            <div className="mx-auto max-w-wrap border-t border-[#eef0e6] px-gutter pb-[30px] pt-3.5 font-mono text-[12px] text-muted2">
                © 2026 BỐP CAMPING · Thuê đồ, đi liền.
            </div>
        </footer>
    );
}
