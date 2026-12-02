<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Hợp đồng thuê (bopcamping-45ga) — chủ shop gửi thông tin Bên A ngày 02/12/2026:
 *
 *  1. Thêm DANH XƯNG người đại diện ("Ông"/"Bà") để in đúng mẫu "(đại diện: Ông …)" và
 *     "Bên A (Ông …)", còn dòng chữ ký chỉ in họ tên.
 *  2. Điền sẵn thông tin Bên A vào dòng cài đặt shop — CHỈ ô còn trống, không ghi đè thứ
 *     admin đã nhập ở "Cài đặt shop". Chưa có dòng cài đặt (DB mới/test) thì bỏ qua.
 */
return new class extends Migration
{
    private const LESSOR = [
        'contract_business_name' => 'BỐP CAMPING',
        'contract_representative_title' => 'Ông',
        'contract_representative' => 'Phạm Văn Khánh',
        'contract_business_code' => '040202015437',
        'contract_address' => 'Khối Phong Vinh, phường Vinh Lộc, Nghệ An',
        'contract_phone' => '0976544370',
        'contract_email' => 'kpham2874@gmail.com',
    ];

    public function up(): void
    {
        Schema::table('site_settings', function (Blueprint $table) {
            $table->string('contract_representative_title', 10)->nullable();
        });

        $this->fillLessor();
    }

    /** Điền ô Bên A còn trống — tách riêng để test được mà không phải chạy lại DDL. */
    public function fillLessor(): void
    {
        $row = DB::table('site_settings')->orderBy('id')->first();
        if ($row === null) {
            return;
        }

        $fill = array_filter(
            self::LESSOR,
            fn (string $value, string $column) => blank($row->{$column} ?? null),
            ARRAY_FILTER_USE_BOTH,
        );

        if ($fill !== []) {
            DB::table('site_settings')->where('id', $row->id)->update($fill);
        }
    }

    public function down(): void
    {
        // Không xoá dữ liệu đã điền: không phân biệt được ô nào do migration điền, ô nào admin nhập.
        Schema::table('site_settings', function (Blueprint $table) {
            $table->dropColumn('contract_representative_title');
        });
    }
};
