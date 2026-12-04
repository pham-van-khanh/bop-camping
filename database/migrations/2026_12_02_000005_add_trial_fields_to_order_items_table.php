<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Thuê trải nghiệm (bopcamping-8v5k): admin thêm món vào đơn với giá + cọc tự đặt.
    // trial_price = giá CẢ ĐỢT cho 1 món (không nhân số ngày), trial_deposit = cọc 1 món.
    // subtotal của dòng = trial_price × quantity. Đơn cũ: is_trial = false, không đổi gì.
    public function up(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->boolean('is_trial')->default(false)->after('allocated_deposit');
            $table->unsignedInteger('trial_price')->nullable()->after('is_trial');
            $table->unsignedInteger('trial_deposit')->nullable()->after('trial_price');
        });
    }

    public function down(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropColumn(['is_trial', 'trial_price', 'trial_deposit']);
        });
    }
};
