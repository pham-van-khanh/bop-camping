<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Trang khu vực /thue-do-cam-trai/{slug} (bopcamping-kffr.2):
 *  - `seo_place`: tên địa danh người dùng tìm ("Vinh, Nghệ An") cho title/h1/mục lều. Trống =
 *    dùng `name`. Tách khỏi `name` vì `name` còn hiện ở nhiều chỗ khác (chip, checkout...).
 *  - `faqs`: mảng [{question, answer}] riêng của khu vực, cùng kiểu lưu với products.faqs.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_locations', function (Blueprint $t) {
            $t->string('seo_place', 100)->nullable();
            $t->json('faqs')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('service_locations', function (Blueprint $t) {
            $t->dropColumn(['seo_place', 'faqs']);
        });
    }
};
