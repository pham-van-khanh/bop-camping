<?php

namespace App\Services;

use App\Models\Post;
use App\Models\ServiceLocation;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Str;

/**
 * "Bài liên quan" ở cuối bài Cẩm nang: bài nói về cùng loại đồ hoặc cùng nơi đứng trước.
 *
 * Trước đây luôn lấy 3 bài mới nhất nên mọi bài cùng dẫn về đúng 3–4 bài, bài cũ không được
 * link nào. Bằng điểm thì lấy bài đăng GẦN ngày với bài đang đọc, để link rải đều cả kho bài.
 */
class RelatedPosts
{
    private const LIMIT = 3;

    /** @return Collection<int, Post> */
    public function for(Post $post): Collection
    {
        // Chấm điểm trên cột nhẹ (không kéo nội dung bài), rồi mới nạp đủ 3 bài được chọn.
        $candidates = Post::published()->whereKeyNot($post->id)
            ->with(['products:id,category_id', 'combos:id'])
            ->get(['id', 'title', 'published_at']);
        $places = ServiceLocation::open()->get()
            ->flatMap(fn (ServiceLocation $l) => [$l->name, ...$l->seoPlaceParts()])->unique();

        $ids = $candidates
            ->sortBy([
                fn (Post $a, Post $b) => $this->score($post, $b, $places->all()) <=> $this->score($post, $a, $places->all()),
                fn (Post $a, Post $b) => $this->distance($post, $a) <=> $this->distance($post, $b),
            ])
            ->take(self::LIMIT)->pluck('id');

        return Post::whereKey($ids)->get()->sortBy(fn (Post $p) => $ids->search($p->id))->values();
    }

    /** @param  list<string>  $places */
    private function score(Post $post, Post $other, array $places): float
    {
        $mine = $post->products->pluck('category_id')->unique();
        $theirs = $other->products->pluck('category_id')->unique();
        $all = $mine->merge($theirs)->unique()->count();

        // Tỷ lệ trùng chứ không đếm số trùng: bài gắn đủ mọi loại đồ không được thắng mọi nơi.
        $score = $all > 0 ? 2 * $mine->intersect($theirs)->count() / $all : 0;
        $score += $post->combos->pluck('id')->intersect($other->combos->pluck('id'))->isNotEmpty() ? 1 : 0;

        foreach ($places as $place) {
            if (Str::contains($post->title, $place) && Str::contains($other->title, $place)) {
                return $score + 1;
            }
        }

        return $score;
    }

    private function distance(Post $a, Post $b): float
    {
        return abs($a->published_at->getTimestamp() - $b->published_at->getTimestamp());
    }
}
