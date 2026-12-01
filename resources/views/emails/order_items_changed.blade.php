@php
    $mono = "'SFMono-Regular',ui-monospace,Menlo,Consolas,monospace";
@endphp
<x-mail.brand variant="green" :preheader="'Đơn '.$order->code.' đã cập nhật món thuê.'">
    <div style="font-family:{{ $mono }};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#c06a2a;">Đơn #{{ $order->code }}</div>
    <h1 style="font-size:21px;line-height:1.3;margin:8px 0 6px;color:#2e2a20;">Món thuê trong đơn đã được cập nhật</h1>
    <p style="font-size:14.5px;line-height:1.65;margin:0;color:#5a5445;">
        Chào {{ $order->customer_name }}, đơn thuê của bạn vừa được sửa món. Danh sách và số tiền mới như bên dưới — nếu có gì chưa đúng, liên hệ tụi mình ngay nhé.
    </p>

    {{-- Thay đổi lần này --}}
    <div style="margin:16px 0 4px;background:#f6efd8;border-radius:14px;padding:14px 18px;">
        <div style="font-family:{{ $mono }};font-size:10.5px;letter-spacing:1.5px;text-transform:uppercase;color:#a5843f;">Thay đổi</div>
        @foreach ($changes as $change)
            <div style="font-size:13.5px;color:#2e2a20;margin-top:4px;">• {{ $change }}</div>
        @endforeach
    </div>

    <x-mail.order-facts :order="$order" />

    <div style="margin:10px 0 4px;">
        <x-mail.item-list :order="$order" />
    </div>

    <div style="margin:22px 0 12px;">
        <x-mail.button :href="route('lookup')">Xem chi tiết đơn</x-mail.button>
    </div>
</x-mail.brand>
