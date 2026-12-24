import { Link } from '@inertiajs/react';

export type RentalCategoryLink = { name: string; url: string };

/**
 * Khối "Thuê theo danh mục" ở trang chủ (bopcamping-kffr.1): câu giới thiệu có từ khoá thuê
 * lều / thuê đồ camping + nơi phục vụ (lấy từ cơ sở đang mở), rồi link tới từng danh mục còn
 * hàng. URL do server dựng (Category::publicUrl) — FE không tự ghép.
 */
export default function HomeCategoryLinks({
    categories,
    servedAreas,
}: {
    categories: RentalCategoryLink[];
    servedAreas: string;
}) {
    if (categories.length === 0) return null;

    return (
        <section
            aria-labelledby="home-categories-title"
            className="mx-auto max-w-wrap px-gutter pb-2 pt-10"
        >
            <div className="mb-2 font-mono text-[12px] tracking-[0.1em] text-campfire">
                CHỌN THEO NHU CẦU
            </div>
            <h2
                id="home-categories-title"
                className="mb-3 font-extrabold tracking-tight text-ink"
                style={{ fontSize: 'var(--h2-size, clamp(24px,3vw,32px))' }}
            >
                Thuê theo danh mục
            </h2>
            <p
                className="mb-5 max-w-[760px] text-body"
                style={{
                    fontSize: 'clamp(15px,1.5vw,17px)',
                    lineHeight: 1.65,
                }}
            >
                Cần thuê lều hay thuê đồ camping theo ngày
                {servedAreas ? ` tại ${servedAreas}` : ''}? Chọn đúng nhóm đồ
                bạn cần, xem còn hàng theo ngày rồi nhận tận nơi, trả tiền khi
                nhận.
            </p>
            <ul className="flex flex-wrap gap-2.5">
                {categories.map((c) => (
                    <li key={c.url}>
                        <Link
                            href={c.url}
                            className="inline-block rounded-pill border border-cardBorder bg-card px-4 py-2 text-[14px] font-bold text-grass transition hover:-translate-y-0.5 hover:text-pine hover:shadow-cardhover"
                        >
                            Thuê {c.name}
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
