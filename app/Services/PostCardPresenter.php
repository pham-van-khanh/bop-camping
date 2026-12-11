<?php

namespace App\Services;

use App\Models\Post;

/**
 * Dữ liệu thẻ bài Cẩm nang (PostCard) — single source cho trang /cam-nang, "bài liên quan"
 * và khối "Cẩm nang" ở trang khu vực. Khớp resources/js/types/post.ts::PostCardData.
 */
class PostCardPresenter
{
    public function __construct(private SeoService $seo) {}

    /**
     * Ảnh qua MediaVariantService (srcset). Truyền $cover khi đã tính sẵn payload.
     *
     * @param  array{url: string, srcset: string|null, width?: int|null}|null  $cover
     */
    public function card(Post $p, ?array $cover = null): array
    {
        $cover ??= $p->cover_path ? MediaVariantService::payload($p->cover_path) : null;

        return [
            'id' => $p->id,
            'title' => $p->title,
            'slug' => $p->slug,
            'excerpt' => $p->excerpt ?: $this->seo->plainText($p->content, 160),
            'cover' => $cover ? ['url' => $cover['url'], 'srcset' => $cover['srcset']] : null,
            'published_at' => $p->published_at?->toIso8601String(),
            'published_label' => $p->published_at?->format('d/m/Y'),
            'reading_minutes' => $p->readingMinutes(),
            'author' => $p->author_name ?: SeoService::BRAND,
        ];
    }
}
