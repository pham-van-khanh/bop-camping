import ProductCard from '@/Components/site/ProductCard';
import RentalRangeBar from '@/Components/site/RentalRangeBar';
import SiteLayout from '@/Layouts/SiteLayout';
import type { ProductResource } from '@/types/product';
import { router } from '@inertiajs/react';
import { MouseEvent, ReactNode, useEffect, useRef, useState } from 'react';

type Sort = 'pop' | 'low' | 'high';

interface Props {
    products: ProductResource[];
    categories: { id: number; name: string; slug: string }[];
    /** Chỉ có khi đang lọc theo danh mục (?cat=) — h1 + giới thiệu riêng cho SEO. */
    category?: { name: string; heading: string; intro: string } | null;
    service_locations: { name: string; slug: string }[];
    filters: {
        cat: string;
        q: string;
        sort: string;
        vi_tri: string;
        start: string;
        end: string;
    };
    // null khi khách chưa chọn khoảng ngày (bopcamping-3kn9).
    range_summary: { days: number; unavailable_count: number } | null;
}

const chipBtn = (active: boolean) =>
    `flex-none whitespace-nowrap rounded-pill border px-3.5 py-2 text-[13.5px] font-semibold transition ${
        active
            ? 'border-grass bg-grass text-white'
            : 'border-[#d6ddc4] bg-card text-pine hover:border-grass'
    }`;

/**
 * Hàng chip: điện thoại = MỘT hàng vuốt ngang, tràn sát mép màn hình (bopcamping-dmuh —
 * trước đây 8 chip danh mục xuống 4 dòng, cùng các bộ lọc khác chiếm hết màn hình đầu,
 * khách không thấy sản phẩm nào). Từ `sm` trở lên xuống dòng như cũ.
 */
const chipRow =
    '-mx-5 flex flex-nowrap items-center gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0';

/**
 * Địa chỉ CANONICAL của một danh mục — sạch query, khớp đúng thứ sitemap khai và đúng
 * thứ server tự trỏ canonical về (xem ProductController::canonicalFor). Chip phải trỏ
 * vào bản này, không phải bản đầy đủ bộ lọc, để liên kết nội bộ dồn về URL được index.
 */
const chipHref = (slug: string) =>
    slug ? `/thiet-bi?cat=${slug}` : '/thiet-bi';

export default function Products({
    products,
    categories,
    category,
    service_locations,
    filters,
    range_summary,
}: Props) {
    const [search, setSearch] = useState(filters.q ?? '');

    const applyFilters = (
        patch: Partial<{
            cat: string;
            q: string;
            sort: string;
            'vi-tri': string;
        }>,
    ) => {
        router.get(
            '/thiet-bi',
            {
                cat: filters.cat,
                q: filters.q,
                sort: filters.sort,
                'vi-tri': filters.vi_tri,
                // Giữ khoảng ngày khi đổi bộ lọc khác — đổi danh mục không được làm mất ngày đã chọn.
                start: filters.start,
                end: filters.end,
                ...patch,
            },
            { preserveState: true, replace: true },
        );
    };

    /**
     * Chip danh mục là <a href> chứ không phải <button> (bopcamping-10x2): Googlebot có
     * chạy JS nhưng KHÔNG bấm nút, nên trước đây /thiet-bi?cat=... không nhận được một
     * internal link nào trên cả site — chỉ tồn tại trong sitemap.
     * Click trái thường vẫn đi đường Inertia để giữ khoảng ngày khách đang chọn; ctrl /
     * cmd / shift / chuột giữa thì thả cho trình duyệt mở tab mới như một link bình thường.
     */
    const chipClick = (slug: string) => (e: MouseEvent<HTMLAnchorElement>) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
            return;
        }
        e.preventDefault();
        applyFilters({ cat: slug });
    };

    const clearFilters = () => {
        setSearch('');
        applyFilters({ cat: '', q: '', sort: 'pop', 'vi-tri': '' });
    };

    const handleSearch = (value: string) => {
        setSearch(value);
        applyFilters({ q: value });
    };

    const isEmpty = products.length === 0;
    const sort = (filters.sort as Sort) || 'pop';
    const cat = filters.cat ?? '';
    const viTri = filters.vi_tri ?? '';

    // Điện thoại: hàng chip vuốt ngang nên chip đang chọn có thể nằm ngoài màn hình.
    // Cuộn đúng hàng đó (không dùng scrollIntoView, nó kéo cả trang).
    const categoryRow = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const row = categoryRow.current;
        const chip = row?.querySelector<HTMLElement>('[aria-current="page"]');
        if (row && chip) {
            row.scrollLeft =
                chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
        }
    }, [cat]);

    return (
        <>
            <main className="mx-auto max-w-[1400px] px-5 pb-10 pt-5 sm:pt-[34px]">
                <div className="mb-4 sm:mb-6">
                    <div className="mb-[7px] font-mono text-[12px] tracking-[0.1em] text-campfire">
                        KHO THIẾT BỊ
                    </div>
                    <h1
                        className="font-extrabold tracking-tight text-ink"
                        style={{ fontSize: 'clamp(26px,3.4vw,36px)' }}
                    >
                        {category?.heading ??
                            'Thuê thiết bị cắm trại theo ngày'}
                    </h1>
                    {category?.intro && (
                        <p className="mt-2 max-w-[760px] whitespace-pre-line text-[14.5px] leading-relaxed text-pine">
                            {category.intro}
                        </p>
                    )}
                </div>

                {/* Thanh khoảng ngày — nguồn chân lý là URL (?start=&end=), không giữ state riêng. */}
                <RentalRangeBar
                    start={filters.start ?? ''}
                    end={filters.end ?? ''}
                    viTri={viTri}
                    serviceLocations={service_locations}
                    targetPath="/thiet-bi"
                    preserveParams={{ cat, q: filters.q ?? '', sort }}
                    unavailableCount={range_summary?.unavailable_count ?? null}
                />

                {/* location filter — chỉ hiện khi có >1 vị trí phục vụ */}
                {service_locations.length > 1 && (
                    <div className={`mb-3 sm:mb-4 ${chipRow}`}>
                        <span className="mr-0.5 flex-none text-[13px] font-semibold text-moss">
                            Thuê tại:
                        </span>
                        <button
                            onClick={() => applyFilters({ 'vi-tri': '' })}
                            className={chipBtn(viTri === '')}
                        >
                            Tất cả
                        </button>
                        {service_locations.map((l) => (
                            <button
                                key={l.slug}
                                onClick={() =>
                                    applyFilters({ 'vi-tri': l.slug })
                                }
                                className={`inline-flex items-center gap-1 ${chipBtn(viTri === l.slug)}`}
                            >
                                <svg
                                    width="11"
                                    height="11"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    className="flex-none"
                                >
                                    <path
                                        d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"
                                        fill="currentColor"
                                        opacity=".85"
                                    />
                                    <circle
                                        cx="12"
                                        cy="10"
                                        r="2.3"
                                        fill={
                                            viTri === l.slug
                                                ? 'rgb(var(--c-grass))'
                                                : 'rgb(var(--c-card))'
                                        }
                                    />
                                </svg>
                                {l.name}
                            </button>
                        ))}
                    </div>
                )}

                {/* toolbar */}
                <div className="mb-3 flex items-center gap-2 sm:mb-[18px] sm:flex-wrap sm:gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control border border-cardBorder bg-card px-3.5 py-[11px] sm:min-w-[220px]">
                        <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                        >
                            <circle
                                cx="11"
                                cy="11"
                                r="7"
                                strokeWidth="1.8"
                                style={{ stroke: 'rgb(var(--c-muted))' }}
                            />
                            <path
                                d="m20 20-3.2-3.2"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                style={{ stroke: 'rgb(var(--c-muted))' }}
                            />
                        </svg>
                        <input
                            value={search}
                            onChange={(e) => handleSearch(e.target.value)}
                            placeholder="Tìm lều, tăng bạt, ghế..."
                            aria-label="Tìm thiết bị"
                            className="min-w-0 flex-1 border-none bg-transparent text-[15px] text-ink outline-none"
                        />
                    </div>
                    <select
                        value={sort}
                        onChange={(e) => applyFilters({ sort: e.target.value })}
                        aria-label="Sắp xếp"
                        className="h-11 w-[150px] flex-none cursor-pointer rounded-control border border-cardBorder bg-card pl-3 pr-8 text-[14px] font-semibold text-pine sm:w-auto sm:pl-3.5"
                    >
                        <option value="pop">Phổ biến nhất</option>
                        <option value="low">Giá: thấp đến cao</option>
                        <option value="high">Giá: cao đến thấp</option>
                    </select>
                </div>

                {/* category chips */}
                <div
                    ref={categoryRow}
                    className={`relative mb-4 sm:mb-[22px] ${chipRow}`}
                >
                    <a
                        href={chipHref('')}
                        onClick={chipClick('')}
                        className={chipBtn(cat === '')}
                    >
                        Tất cả
                    </a>
                    {categories.map((c) => (
                        <a
                            key={c.id}
                            href={chipHref(c.slug)}
                            onClick={chipClick(c.slug)}
                            aria-current={cat === c.slug ? 'page' : undefined}
                            className={chipBtn(cat === c.slug)}
                        >
                            {c.name}
                        </a>
                    ))}
                </div>

                {/* results */}
                <div className="mb-3.5 flex items-center justify-between">
                    <span className="font-mono text-[13px] text-moss">
                        {products.length} thiết bị
                        {range_summary && (
                            <>
                                {' '}
                                ·{' '}
                                {products.length -
                                    range_summary.unavailable_count}{' '}
                                còn rảnh
                            </>
                        )}
                    </span>
                </div>
                {isEmpty ? (
                    <div
                        className="rounded-[18px] border border-dashed px-6 py-[50px] text-center"
                        style={{
                            borderColor: 'rgb(var(--c-line))',
                            background: 'rgb(var(--c-card))',
                        }}
                    >
                        <div className="mb-2.5 text-[34px]">⛺</div>
                        <div className="mb-1.5 text-[18px] font-bold text-ink">
                            Chưa tìm thấy thiết bị phù hợp
                        </div>
                        <div className="mb-5 text-moss">
                            Thử từ khoá khác hoặc bỏ bớt bộ lọc.
                        </div>
                        <button
                            onClick={clearFilters}
                            className="h-[46px] rounded-control border border-line bg-white px-6 font-semibold text-pine"
                        >
                            Xoá bộ lọc
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 gap-[18px] md:grid-cols-3 lg:grid-cols-4">
                        {products.map((p, i) => (
                            <ProductCard
                                key={p.id}
                                p={p}
                                index={i}
                                // Hai hàng đầu trên điện thoại / một hàng trên máy tính.
                                eager={i < 4}
                                rental={{
                                    start: filters.start,
                                    end: filters.end,
                                    location: viTri,
                                }}
                            />
                        ))}
                    </div>
                )}
            </main>
        </>
    );
}

Products.layout = (page: ReactNode) => <SiteLayout>{page}</SiteLayout>;
