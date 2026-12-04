<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\InvoiceService;
use Illuminate\Http\Response;

/**
 * PHIẾU THUÊ gửi khách (mẫu C): trang Blade độc lập, admin bấm "Tải ảnh PNG" rồi gửi Zalo,
 * hoặc In → Lưu PDF. Đơn gộp (cha) ra MỘT phiếu cho cả cụm.
 */
class OrderInvoiceController extends Controller
{
    public function show(Order $order, InvoiceService $invoices): Response
    {
        // Đơn con nằm trong 1 cụm: phiếu in ở đơn cha để khách nhận đúng MỘT phiếu.
        abort_if($order->parent_id !== null, 404);

        return response()
            ->view('invoices.rental', ['v' => $invoices->build($order), 'qr' => $invoices->qr($order)])
            ->header('Cache-Control', 'no-store, private');
    }
}
