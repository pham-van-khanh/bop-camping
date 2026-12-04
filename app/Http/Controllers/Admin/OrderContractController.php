<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\RentalContractService;
use Illuminate\Http\Response;

/**
 * In HỢP ĐỒNG THUÊ THIẾT BỊ cho 1 đơn (bopcamping-45ga).
 *
 * Trang HTML khổ A4 độc lập (Blade, không qua Inertia/layout admin) để admin bấm In →
 * "Lưu thành PDF" ngay trên trình duyệt — không cần thư viện PDF, tiếng Việt hiển thị đúng.
 */
class OrderContractController extends Controller
{
    public function show(Order $order, RentalContractService $contracts): Response
    {
        // Đơn cha chỉ là vỏ gom, không có món — mỗi đợt (đơn con) in 1 hợp đồng riêng.
        abort_if($order->is_parent, 404);

        return response()
            ->view('contracts.rental', ['c' => $contracts->build($order)])
            // Có tên/SĐT/địa chỉ khách — không để proxy/trình duyệt lưu cache dùng chung.
            ->header('Cache-Control', 'no-store, private');
    }
}
