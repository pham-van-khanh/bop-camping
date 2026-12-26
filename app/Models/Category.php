<?php

namespace App\Models;

use Database\Factories\CategoryFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    /** @use HasFactory<CategoryFactory> */
    use HasFactory;

    protected $fillable = ['name', 'slug', 'description', 'image'];

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    /**
     * URL công khai của trang danh mục — NƠI DUY NHẤT dựng link này (trang chủ, breadcrumb,
     * canonical, sitemap). Hiện là /thiet-bi?cat=<slug>; khi chuyển sang URL sạch /thue-<slug>
     * chỉ cần sửa ở đây.
     */
    public function publicUrl(?string $locationSlug = null): string
    {
        $query = ['cat' => $this->slug];
        if ($locationSlug) {
            $query['vi-tri'] = $locationSlug;
        }

        return url('/thiet-bi').'?'.http_build_query($query);
    }

    /** Danh mục lều — mặt hàng khách tìm nhiều nhất, có mục riêng ở trang khu vực. */
    public function scopeTents(Builder $query): Builder
    {
        return $query->where('slug', 'like', 'leu-%');
    }

    /** Danh mục có ít nhất một sản phẩm đang bán — danh mục rỗng là thin content, không link tới. */
    public function scopeWithActiveProducts(Builder $query): Builder
    {
        return $query->whereHas('products', fn ($q) => $q->active());
    }
}
