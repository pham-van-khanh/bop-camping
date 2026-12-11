<?php

namespace App\Models;

use App\Models\Concerns\HasAutoSlug;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class ServiceLocation extends Model
{
    /*
     * `slug` là cột thật (bopcamping-y05c), dùng cho CẢ HAI: khoá lọc ?vi-tri= và URL trang
     * khu vực /thue-do-cam-trai/{slug}. Trước đây là accessor Str::slug(name); migration đã
     * backfill đúng công thức đó nên link ?vi-tri= cũ vẫn chạy.
     */
    use HasAutoSlug;

    protected $fillable = ['name', 'slug', 'area', 'address', 'map_url', 'intro', 'seo_place', 'faqs', 'status', 'sort_order'];

    protected $casts = ['faqs' => 'array'];

    /** Điểm cắm trại gần vị trí phục vụ này. */
    public function campingSpots(): HasMany
    {
        return $this->hasMany(CampingSpot::class, 'nearest_service_location_id');
    }

    /** Sản phẩm cho thuê tại vị trí này. */
    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'product_service_location');
    }

    /** Sắp theo thứ tự hiển thị. */
    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('sort_order')->orderBy('id');
    }

    /** Chỉ vị trí đang mở. */
    public function scopeOpen(Builder $query): Builder
    {
        return $query->where('status', 'open');
    }

    /** Địa danh dùng cho title/h1/mục lều ("Vinh, Nghệ An"); chưa nhập thì dùng tên. */
    public function seoPlace(): string
    {
        return filled($this->seo_place) ? trim($this->seo_place) : $this->name;
    }

    /**
     * Các mảnh của địa danh ("Vinh", "Nghệ An") — dùng tìm bài Cẩm nang nhắc tới nơi này
     * và dựng slug phụ.
     *
     * @return list<string>
     */
    public function seoPlaceParts(): array
    {
        return collect(explode(',', $this->seoPlace()))
            ->map(fn (string $p) => trim($p))->filter()->unique()->values()->all();
    }

    /**
     * Slug phụ suy từ mảnh ĐẦU của địa danh ("Vinh, Nghệ An" -> "vinh"): truy vấn "thuê đồ
     * cắm trại Vinh" có thể trỏ /thue-do-cam-trai/vinh dù slug thật là nghe-an. Trùng slug
     * thật thì không cần (route đã khớp trước).
     */
    public function aliasSlug(): string
    {
        return Str::slug($this->seoPlaceParts()[0] ?? $this->name);
    }
}
