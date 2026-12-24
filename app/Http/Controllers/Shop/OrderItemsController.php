<?php

namespace App\Http\Controllers\Shop;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateOrderItemsRequest;
use App\Mail\OrderItemsChangedMail;
use App\Models\Order;
use App\Services\OrderItemsEditor;
use App\Services\OrderItemsEditorPresenter;
use App\Services\TelegramNotifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * Khách tự sửa món đơn của mình khi shop CHƯA xác nhận (bopcamping-3oky).
 *
 * Quyền: đơn phải nằm trong "Đơn của tôi" (User::relatedOrders — cùng luật hiển thị trang tài
 * khoản), trạng thái pending, ngày nhận chưa qua. Trạng thái kiểm lại dưới khoá trong
 * OrderItemsEditor — admin xác nhận giữa chừng thì lần lưu bị từ chối.
 */
class OrderItemsController extends Controller
{
    public function __construct(
        private OrderItemsEditor $editor,
        private OrderItemsEditorPresenter $presenter,
    ) {}

    public function edit(Request $request, Order $order): Response|RedirectResponse
    {
        $this->authorizeOwner($request, $order);

        if (! OrderItemsEditor::customerCanEdit($order)) {
            return redirect()->route('account')
                ->withErrors(['items' => 'Đơn '.$order->code.' đã được shop xác nhận — muốn đổi món, bạn liên hệ shop giúp nhé.']);
        }

        return Inertia::render('AccountOrderEdit', $this->presenter->props($order) + [
            'back_url' => route('account'),
            'submit_url' => route('account.orders.items.update', $order),
        ]);
    }

    public function update(UpdateOrderItemsRequest $request, Order $order): RedirectResponse
    {
        $this->authorizeOwner($request, $order);

        if (! OrderItemsEditor::customerCanEdit($order)) {
            return back()->withErrors(['items' => 'Đơn đã được shop xác nhận — không sửa món được nữa.']);
        }

        [$items, $combos] = $request->lines();

        try {
            $changes = $this->editor->edit($order, $items, $combos, OrderItemsEditor::CUSTOMER_EDITABLE);
        } catch (RuntimeException $e) {
            return back()->withErrors(['items' => $e->getMessage()]);
        }

        if ($changes === []) {
            return back()->withErrors(['items' => 'Chưa có thay đổi nào.']);
        }

        $order->refresh();
        if ($email = $order->notifiableEmail()) {
            Mail::to($email)->send(new OrderItemsChangedMail($order, $changes));
        }
        // Đơn chưa xác nhận vừa đổi món → shop cần biết trước khi gọi xác nhận.
        app(TelegramNotifier::class)->send(
            '✏️ <b>Khách sửa đơn '.e($order->code).'</b>'."\n"
            .e($order->customer_name).' · '.e($order->customer_phone)."\n"
            .implode("\n", array_map(fn ($c) => '• '.e($c), $changes))
        );

        return redirect()->route('account')->with('success', "Đã cập nhật món cho đơn {$order->code}.");
    }

    private function authorizeOwner(Request $request, Order $order): void
    {
        $user = $request->user();
        abort_unless($user && $user->relatedOrders()->whereKey($order->id)->exists(), 403);
    }
}
