<?php

namespace App\Mail;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Email báo khách đơn đã được SỬA MÓN (thêm / đổi SL / bỏ món) — bopcamping-3oky. Gửi qua queue.
 * Gửi cả khi chính khách tự sửa: đó là biên nhận số tiền mới phải trả.
 */
class OrderItemsChangedMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    /** @param  array<int,string>  $changes  câu ngắn mô tả thay đổi ("+2 Lều 4P", "Bếp gas: 1 → 3") */
    public function __construct(
        public Order $order,
        public array $changes,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Đơn '.$this->order->code.' đã cập nhật món thuê — BỐP CAMPING');
    }

    public function content(): Content
    {
        return new Content(view: 'emails.order_items_changed', with: [
            'order' => $this->order->loadMissing('items.product'),
            'changes' => $this->changes,
        ]);
    }
}
