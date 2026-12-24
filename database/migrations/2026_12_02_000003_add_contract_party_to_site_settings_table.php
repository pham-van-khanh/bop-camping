<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Thông tin BÊN CHO THUÊ (Bên A) in lên hợp đồng thuê (bopcamping-45ga). Admin tự nhập ở
 * "Cài đặt shop" — cố ý không đặt giá trị mặc định trong code (tên, mã số hộ KD, địa chỉ
 * của chủ shop không nằm trong repo). Để trống thì hợp đồng in dòng chấm để viết tay.
 *
 * KHÔNG đưa các cột này vào prop 'site' dùng chung (HandleInertiaRequests::sharedSite) —
 * chỉ trang admin và hợp đồng cần.
 */
return new class extends Migration
{
    private const COLUMNS = [
        'contract_business_name',
        'contract_representative',
        'contract_business_code',
        'contract_address',
        'contract_phone',
        'contract_email',
    ];

    public function up(): void
    {
        Schema::table('site_settings', function (Blueprint $table) {
            $table->string('contract_business_name', 150)->nullable();
            $table->string('contract_representative', 100)->nullable();
            $table->string('contract_business_code', 50)->nullable();
            $table->string('contract_address', 255)->nullable();
            $table->string('contract_phone', 20)->nullable();
            $table->string('contract_email', 150)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('site_settings', function (Blueprint $table) {
            $table->dropColumn(self::COLUMNS);
        });
    }
};
