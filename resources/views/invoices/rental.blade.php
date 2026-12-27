@php
    /** Phiếu thuê gửi khách — mẫu C. Mọi số tính sẵn ở InvoiceService, view chỉ in ra. */
    $m = fn (int $n): string => number_format($n, 0, ',', '.');
    $money = $v['money'];
@endphp
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>Phiếu thuê {{ $v['code'] }}</title>
    @vite('resources/js/invoice.ts')
    <style>
        :root { --bg:#efe7d8; --ink:#33291d; --mut:#8a7a64; --line:#e0d3bb; --brand:#7a5c3a; --dk:#5a4129; --soft:#f6efe0; --gold:#c9a15a; }
        * { box-sizing: border-box; }
        body { margin:0; background:var(--bg); color:var(--ink); font:15px/1.5 system-ui,"Segoe UI",Roboto,sans-serif; }
        .bar { display:flex; gap:8px; justify-content:center; padding:16px; flex-wrap:wrap; }
        .bar button, .bar a { border:0; background:var(--brand); color:#fff; padding:9px 16px; border-radius:999px; font:600 14px system-ui; cursor:pointer; text-decoration:none; }
        .bar a.alt { background:#fff; color:var(--brand); border:1px solid var(--line); }
        .bar button:disabled { opacity:.6; cursor:wait; }
        .wrap { display:flex; justify-content:center; padding:0 12px 40px; }
        @media (max-width:460px) { .wrap { justify-content:flex-start; overflow-x:auto; } }
        .card { width:420px; flex:none; background:#fffdf8; border-radius:22px; overflow:hidden; box-shadow:0 10px 30px rgba(70,45,10,.2); }
        .hero { position:relative; background:linear-gradient(160deg,var(--dk),var(--brand) 60%,#9a7549); color:#fff; padding:12px 18px 34px; text-align:center; overflow:hidden; }
        .hero svg { position:absolute; left:0; right:0; bottom:-1px; width:100%; height:28px; }
        .hero .lg { width:44px; height:44px; border-radius:50%; background:#fff; padding:3px; border:3px solid rgba(255,255,255,.35); box-sizing:content-box; }
        .hero .nm { font-weight:800; letter-spacing:2px; font-size:14px; margin-top:4px; }
        .hero .tg { font-size:10.5px; opacity:.85; letter-spacing:1px; }
        .hero .ph { display:inline-block; margin-top:6px; background:rgba(255,255,255,.16); border-radius:999px; padding:3px 12px; font-size:13px; font-weight:600; }
        .code { display:flex; justify-content:center; margin-top:-16px; position:relative; z-index:2; }
        .code span { background:#fff; border:2px solid var(--gold); color:var(--dk); border-radius:999px; padding:6px 18px; font-weight:800; letter-spacing:1px; }
        .body { padding:16px 22px 6px; }
        .cust { background:var(--soft); border-radius:14px; padding:14px 16px; margin-bottom:6px; }
        .cust .n { font-size:21px; font-weight:800; line-height:1.2; }
        .cust .l { margin-top:7px; font-size:14px; color:#54463a; }
        .dates { display:flex; align-items:center; gap:6px; margin:10px auto 2px; width:max-content; max-width:100%; }
        .dates .d { border:1px solid var(--line); border-radius:10px; padding:5px 15px; text-align:center; }
        .dates .d small { display:block; font-size:10.5px; line-height:1.3; letter-spacing:1px; text-transform:uppercase; color:var(--mut); }
        .dates .d b { font-size:14px; }
        .dates .ar { color:var(--gold); font-size:16px; }
        .grp { margin:14px 0 2px; display:flex; align-items:center; gap:8px; font-size:12px; text-transform:uppercase; letter-spacing:1px; color:var(--brand); font-weight:700; }
        .grp:after { content:""; flex:1; height:1px; background:var(--line); }
        .it { display:flex; justify-content:space-between; gap:12px; padding:9px 0; border-bottom:1px dashed var(--line); font-size:14.5px; }
        .it small { display:block; color:var(--mut); font-size:12.5px; }
        .it b { white-space:nowrap; font-variant-numeric:tabular-nums; }
        .sum { margin-top:10px; }
        .r { display:flex; justify-content:space-between; padding:4px 0; font-size:14.5px; font-variant-numeric:tabular-nums; }
        .r.t { border-top:2px solid var(--ink); margin-top:6px; padding-top:9px; font-size:16px; }
        .r.m { color:var(--mut); } .r.g { color:#4f6b3a; }
        .big { margin:14px 0 6px; background:linear-gradient(135deg,var(--dk),var(--brand)); color:#fff; border-radius:14px; padding:9px 14px; text-align:center; }
        .big small { display:block; opacity:.85; font-size:12px; } .big b { font-size:25px; letter-spacing:.5px; }
        .qr[hidden] { display:none; }
        .qr { margin:12px 0 6px; text-align:center; border:1px dashed var(--line); border-radius:14px; padding:12px; }
        .qr-t { font-size:12px; text-transform:uppercase; letter-spacing:1px; color:var(--brand); font-weight:700; margin-bottom:6px; }
        .qr img { width:200px; max-width:100%; border-radius:8px; }
        .qr-i { font-size:12.5px; color:#54463a; margin-top:6px; }
        .ft { padding:6px 22px 18px; text-align:center; font-size:12.5px; color:var(--mut); } .ft b { color:var(--brand); }
        @media print { body { background:#fff; } .bar { display:none; } .card { box-shadow:none; } @page { margin:10mm; } }
    </style>
</head>
<body>
    <div class="bar">
        <button type="button" id="download-png" data-code="{{ $v['code'] }}">Tải ảnh PNG</button>
        @if ($qr)
            <label class="alt" style="background:#fff;color:var(--brand);border:1px solid var(--line);padding:9px 16px;border-radius:999px;font:600 14px system-ui;cursor:pointer">
                <input type="checkbox" id="toggle-qr"> Kèm QR chuyển khoản
            </label>
        @endif
        <a href="#" class="alt" onclick="window.print();return false;">In / Lưu PDF</a>
    </div>
    <div class="wrap">
    <div class="card" id="invoice-card">
        <div class="hero">
            <img class="lg" src="{{ asset('images/logo-256.png') }}" alt="">
            <div class="nm">BOPCAMPING</div>
            <div class="tg">CHO THUÊ THIẾT BỊ CẮM TRẠI</div>
            <div class="ph">📞 {{ $v['phone'] }}</div>
            <svg viewBox="0 0 420 46" preserveAspectRatio="none"><path d="M0 46V30l55-24 45 22 60-26 70 30 55-20 70 24 65-18v28z" fill="#fffdf8"/><path d="M0 46V38l70-16 60 14 80-22 70 20 70-12 70 14v10z" fill="#f6efe0" opacity=".9"/></svg>
        </div>
        <div class="code"><span>{{ $v['code'] }}</span></div>
        <div class="body">
            <div class="cust">
                <div class="n">{{ $v['customer']['name'] }}</div>
                <div class="l">📞 {{ $v['customer']['phone'] }}</div>
                @if ($v['place'])
                    <div class="l">📍 <b>{{ $v['place_label'] }}:</b> {{ $v['place'] }}</div>
                @endif
            </div>
            <div class="dates">
                <div class="d"><small>Nhận</small><b>{{ $v['pickup'] }}</b></div>
                <div class="ar">➜</div>
                <div class="d"><small>Trả</small><b>{{ $v['return'] }}</b></div>
            </div>

            @foreach ($v['groups'] as $g)
                @if ($g['title'])<div class="grp">{{ $g['title'] }}</div>@endif
                @foreach ($g['rows'] as $row)
                    <div class="it">
                        <div>{{ $row['name'] }}<small>{{ $row['quantity'] }} × {{ $m($row['unit_price']) }} × {{ $g['days'] }} {{ $g['unit_label'] }}</small></div>
                        <b>{{ $m($row['line_total']) }}</b>
                    </div>
                @endforeach
            @endforeach

            <div class="sum">
                <div class="r"><span>Tiền thuê</span><span>{{ $m($money['gross']) }}</span></div>
                @foreach ($money['fee_lines'] as $fee)
                    <div class="r"><span>{{ $fee['name'] }}</span><span>{{ $m($fee['value']) }}</span></div>
                @endforeach
                @forelse ($money['discount_lines'] as $line)
                    <div class="r g"><span>{{ $line['label'] }}</span><span>-{{ $m($line['amount']) }}</span></div>
                @empty
                    <div class="r g"><span>Giảm giá</span><span>0</span></div>
                @endforelse
                <div class="r t"><b>Tổng tiền thuê</b><b>{{ $m($money['total']) }}</b></div>
                <div class="r m"><span>+ Đặt cọc (hoàn khi trả đồ)</span><span>{{ $m($money['deposit']) }}</span></div>
            </div>
            <div class="big"><small>Thanh toán khi nhận thiết bị</small><b>{{ $m($money['pay_on_receive']) }}đ</b></div>
            @if ($qr)
                <div class="qr" id="qr-block" hidden data-embedded="{{ str_starts_with($qr['src'], 'data:') ? '1' : '0' }}">
                    <div class="qr-t">Hoặc chuyển khoản trước</div>
                    <img src="{{ $qr['src'] }}" alt="QR chuyển khoản {{ $m($qr['amount']) }}đ" referrerpolicy="no-referrer">
                    <div class="qr-i">
                        @if ($qr['bank'] && $qr['account'])<div>{{ $qr['bank'] }} · {{ $qr['account'] }}@if ($qr['holder']) · {{ $qr['holder'] }}@endif</div>@endif
                        <div>Số tiền <b>{{ $m($qr['amount']) }}đ</b> · Nội dung <b>{{ $qr['content'] }}</b></div>
                    </div>
                </div>
            @endif
        </div>
        <div class="ft">Cọc hoàn lại khi trả đồ nguyên vẹn.<br>Cần hỗ trợ? Gọi/Zalo <b>{{ $v['phone'] }}</b> · Cảm ơn bạn 🏕️</div>
    </div>
    </div>
</body>
</html>
