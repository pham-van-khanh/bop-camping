import PostCard from '@/Components/site/PostCard';
import type { PostCardData } from '@/types/post';
import { Link } from '@inertiajs/react';

/**
 * Khối "Cẩm nang" ở trang chủ: 3 bài đã đăng mới nhất (server đã lọc published) — cho
 * Google và khách đường đi tới từng bài (bopcamping-kffr.1). Ẩn khi chưa có bài nào.
 */
export default function HomeGuides({ posts }: { posts: PostCardData[] }) {
    if (posts.length === 0) return null;

    return (
        <section
            aria-labelledby="home-guides-title"
            className="mx-auto max-w-wrap px-gutter pb-2.5 pt-12"
        >
            <div className="mb-[22px] flex items-end justify-between gap-4">
                <div>
                    <div className="mb-2 font-mono text-[12px] tracking-[0.1em] text-campfire">
                        KINH NGHIỆM CẮM TRẠI
                    </div>
                    <h2
                        id="home-guides-title"
                        className="font-extrabold tracking-tight text-ink"
                        style={{
                            fontSize: 'var(--h2-size, clamp(24px,3vw,32px))',
                        }}
                    >
                        Cẩm nang cắm trại
                    </h2>
                </div>
                <Link
                    href="/cam-nang"
                    className="shrink-0 whitespace-nowrap font-bold text-grass hover:text-pine outdoor:text-[14px] sm:outdoor:text-[15px]"
                >
                    Xem tất cả →
                </Link>
            </div>
            <div
                className="grid gap-[18px]"
                style={{
                    gridTemplateColumns:
                        'repeat(auto-fill, minmax(290px, 1fr))',
                }}
            >
                {posts.map((p) => (
                    <PostCard key={p.id} post={p} headingLevel="h3" />
                ))}
            </div>
        </section>
    );
}
