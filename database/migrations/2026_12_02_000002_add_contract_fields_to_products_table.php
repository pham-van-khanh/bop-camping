<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Hợp đồng thuê (bopcamping-45ga) — THÀNH PHẦN BÀN GIAO của từng SP, mỗi dòng 1 món
 * (vd "1 túi", "10 đinh ghim"), in vào Phụ lục A/B để kiểm lúc giao/nhận.
 *
 * KHÔNG nhầm với bảng product_accessories (đó là "thường thuê cùng" — SP này gợi ý SP kia).
 * Cột giá trị bồi thường cố ý CHƯA có: chủ shop chưa chốt giá trị từng SP (02/12/2026),
 * hợp đồng in nguyên câu chữ "15-90% giá trị thiết bị" của mẫu.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->text('handover_parts')->nullable()->after('deposit');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('handover_parts');
        });
    }
};
