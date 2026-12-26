<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Đánh giá (KE_HOACH 8.2). category: 'product' (màn chi tiết SP) | 'combo' (chi tiết
 * combo) | 'system' (trang chủ). status: pending → approved/rejected — chỉ approved
 * hiển thị công khai.
 */
class Review extends Model
{
    /** Các giá trị `category` hợp lệ — nguồn duy nhất cho validate + lọc ở admin. */
    public const CATEGORIES = ['system', 'product', 'combo'];

    protected $fillable = [
        'order_item_id', 'product_id', 'combo_id', 'user_id', 'reviewer_name', 'rating',
        'content', 'category', 'status', 'admin_note', 'review_token', 'review_token_used_at',
    ];

    protected $casts = [
        'rating' => 'integer',
        'review_token_used_at' => 'datetime',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function combo(): BelongsTo
    {
        return $this->belongsTo(Combo::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function orderItem(): BelongsTo
    {
        return $this->belongsTo(OrderItem::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ReviewImage::class)->orderBy('sort_order');
    }

    /**
     * Tên hiện ra ngoài (trang khách + dữ liệu có cấu trúc). Tài khoản cũ có khi mang số điện
     * thoại hoặc email ở ô tên — thứ đó là thông tin liên hệ, không phải tên, nên không in ra.
     * Admin vẫn xem `reviewer_name` gốc để duyệt.
     */
    public function publicName(): string
    {
        $name = trim((string) $this->reviewer_name);
        $looksLikeContact = preg_match('/\d(?:[\s.\-()]*\d){7,}/', $name) === 1 || str_contains($name, '@');

        return $name === '' || $looksLikeContact ? 'Khách thuê' : $name;
    }

    public function scopeApproved(Builder $query): Builder
    {
        return $query->where('status', 'approved');
    }

    public function scopePending(Builder $query): Builder
    {
        return $query->where('status', 'pending');
    }
}
