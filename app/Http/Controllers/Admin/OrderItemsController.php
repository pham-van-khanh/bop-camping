<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateOrderItemsRequest;
use App\Mail\OrderItemsChangedMail;
use App\Models\Order;
use App\Services\OrderItemsEditor;
use App\Services\OrderItemsEditorPresenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * Admin sửa món của đơn chưa giao (bopcamping-3oky): thêm sản phẩm/combo, đổi SL, bỏ món,
 * và thêm/sửa món THUÊ TRẢI NGHIỆM với giá + cọc tự đặt (bopcamping-8v5k — chỉ admin).
 * Logic ở OrderItemsEditor; controller chỉ lo quyền (middleware admin), trang và mail.
 */
class OrderItemsController extends Controller
{
    public function __construct(
        private OrderItemsEditor $editor,
        private OrderItemsEditorPresenter $presenter,
    ) {}

    public function edit(Order $order): Response|RedirectResponse
    {
        if (! OrderItemsEditor::canEdit($order, OrderItemsEditor::ADMIN_EDITABLE)) {
            return redirect()->route('admin.orders.show', $order)
                ->withErrors(['items' => 'Chỉ sửa món được đơn chưa giao (chờ xác nhận / đã xác nhận), trên từng đợt nếu là đơn gộp.']);
        }

        return Inertia::render('Admin/Orders/EditItems', $this->presenter->props($order, forAdmin: true) + [
            'back_url' => route('admin.orders.show', $order),
            'submit_url' => route('admin.orders.items.update', $order),
        ]);
    }

    public function update(UpdateOrderItemsRequest $request, Order $order): RedirectResponse
    {
        [$items, $combos] = $request->lines();

        try {
            $changes = $this->editor->edit($order, $items, $combos, OrderItemsEditor::ADMIN_EDITABLE, $request->trialLines());
        } catch (RuntimeException $e) {
            return back()->withErrors(['items' => $e->getMessage()]);
        }

        if ($changes === []) {
            return back()->withErrors(['items' => 'Chưa có thay đổi nào.']);
        }

        if ($email = $order->notifiableEmail()) {
            Mail::to($email)->send(new OrderItemsChangedMail($order->fresh(), $changes));
        }

        return redirect()->route('admin.orders.show', $order)->with('success', "Đơn {$order->code}: đã sửa món");
    }
}
