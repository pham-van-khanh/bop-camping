<?php

namespace App\Support;

/**
 * URL trang danh mục trong cửa hàng — MỘT chỗ dựng để khi đổi dạng URL (?cat=<slug> sang
 * /thue-<slug>) chỉ sửa ở đây. Chưa dùng ở các chỗ cũ (sitemap, ProductController).
 */
class CatalogUrl
{
    /** Đường dẫn tương đối tới trang danh mục, kèm bộ lọc cơ sở nếu có. */
    public static function category(string $categorySlug, ?string $locationSlug = null): string
    {
        $query = ['cat' => $categorySlug];
        if ($locationSlug) {
            $query['vi-tri'] = $locationSlug;
        }

        return '/thiet-bi?'.http_build_query($query);
    }
}
