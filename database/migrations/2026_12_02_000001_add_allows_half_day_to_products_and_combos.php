<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * bopcamping-0gd4 — bật/tắt "thuê theo buổi" (sáng/chiều) cho TỪNG sản phẩm và combo.
 *
 * Tắt: trang chi tiết chỉ có ô chọn ngày như trước, không có lựa chọn ngày/buổi, và
 * checkout từ chối dòng sáng/chiều của món đó. Bật: luồng chọn ngày/buổi (bopcamping-ir2y).
 *
 * Default false = TẮT cho mọi món đang có — chủ shop chốt, bật món nào thì vào admin bật.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->boolean('allows_half_day')->default(false)->after('early_return_discount_pct');
        });
        Schema::table('combos', function (Blueprint $table) {
            $table->boolean('allows_half_day')->default(false)->after('early_return_discount_pct');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('allows_half_day');
        });
        Schema::table('combos', function (Blueprint $table) {
            $table->dropColumn('allows_half_day');
        });
    }
};
