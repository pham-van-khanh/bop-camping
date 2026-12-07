<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Giao diện theo mùa (bopcamping-md6g, docs/seasonal-theme/SPEC.md §5.2) — cấu hình
 * admin "Thiết kế" lưu thành MỘT cột JSON trên dòng cài đặt shop. Null = chưa lưu lần
 * nào → SeasonThemeService dùng giá trị mặc định.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('site_settings', function (Blueprint $table) {
            $table->json('theme')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('site_settings', function (Blueprint $table) {
            $table->dropColumn('theme');
        });
    }
};
