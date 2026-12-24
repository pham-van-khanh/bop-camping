@php
    /** Hợp đồng thuê thiết bị (bopcamping-45ga). Mọi số liệu tính sẵn ở RentalContractService. */
    $m = fn (int $n): string => number_format($n, 0, ',', '.');
    $lessor = $c['lessor'];
    $customer = $c['customer'];
    $money = $c['money'];
    $dots = '..............................';
    $partyA = $lessor['business_name'] ?: 'Bên A';
    // "Ông Phạm Văn Khánh" ở dòng đại diện / Phụ lục A; dòng chữ ký chỉ in họ tên.
    $repWithTitle = $lessor['representative']
        ? trim(($lessor['representative_title'] ?? '').' '.$lessor['representative'])
        : null;
    $nameDots = '.......................................................';
@endphp
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>Hợp đồng {{ $c['number'] }}</title>
    <style>
        @page {
            size: A4;
            margin: 18mm 18mm 20mm 20mm;
            /* Khai báo ĐỦ các ô lề (để trống) thì Chrome không chèn header/footer mặc định
               (ngày giờ, tiêu đề trang, URL) dù hộp thoại in đang bật "Đầu trang và chân
               trang" — đã thử trên Chrome 149. Chỉ giữ số trang ở giữa chân trang. */
            @top-left { content: ""; }
            @top-center { content: ""; }
            @top-right { content: ""; }
            @bottom-left { content: ""; }
            @bottom-right { content: ""; }
            @bottom-center {
                content: "Trang " counter(page) "/" counter(pages);
                font: 10pt "Times New Roman", Times, serif;
            }
        }
        * { box-sizing: border-box; }
        html { background: #e9e6dd; }
        body {
            margin: 0;
            font-family: "Times New Roman", Times, serif;
            font-size: 13pt;
            line-height: 1.45;
            color: #000;
        }
        .sheet {
            width: 210mm;
            min-height: 297mm;
            margin: 16px auto;
            padding: 18mm 18mm 20mm 20mm;
            background: #fff;
            box-shadow: 0 2px 10px rgba(0, 0, 0, .12);
        }
        .center { text-align: center; }
        .bold { font-weight: bold; }
        .italic { font-style: italic; }
        h1 { font-size: 15pt; margin: 18px 0 6px; text-align: center; }
        h2 { font-size: 13pt; margin: 16px 0 6px; }
        p { margin: 4px 0; text-align: justify; }
        .lead { margin: 0; }
        /* Viền TÁCH (separate): toàn bộ nét viền nằm trong khung bảng, không lấn ra ngoài
           như collapse. Viền trên đặt ở th để dòng tiêu đề lặp lại ở trang sau vẫn có viền
           trên. Chống mất viền phải khi in: xem .sheet trong @media print. */
        table { width: 100%; border-collapse: separate; border-spacing: 0; border-left: 1px solid #000; margin: 8px 0; page-break-inside: auto; }
        tr { page-break-inside: avoid; }
        th, td { border: 0; border-right: 1px solid #000; border-bottom: 1px solid #000; padding: 5px 6px; vertical-align: top; font-size: 12pt; }
        th { background: #dde4f1; text-align: center; border-top: 1px solid #000; }
        td.num { text-align: center; white-space: nowrap; }
        td.money { text-align: right; white-space: nowrap; }
        ul.parts { margin: 0; padding-left: 14px; }
        ul.parts li { list-style: "- "; }
        /* Phụ lục B: mỗi phụ kiện 1 ô tích để kiểm lúc nhận lại. */
        ul.parts.check { padding-left: 0; }
        ul.parts.check li { list-style: none; }
        .muted { color: #444; font-size: 11pt; }
        .box { white-space: nowrap; }
        .sign { display: flex; justify-content: space-around; margin-top: 16px; text-align: center; page-break-inside: avoid; }
        .sign > div { width: 45%; }
        .sign .name { margin-top: 58px; font-weight: bold; }
        .page-break { page-break-before: always; break-before: page; }
        ul.bullets { margin: 2px 0 6px; padding-left: 28px; }

        /* Thanh công cụ — chỉ trên màn hình */
        .toolbar {
            position: sticky; top: 0; z-index: 10;
            display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: center;
            padding: 10px 16px; background: #2f3d2a; color: #fff;
            font: 14px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
        }
        .toolbar a { color: #e8efd8; }
        .toolbar button {
            border: 0; border-radius: 8px; padding: 8px 18px; cursor: pointer;
            background: #7fa35b; color: #fff; font: 600 14px system-ui, sans-serif;
        }
        .warn {
            max-width: 210mm; margin: 12px auto 0; padding: 10px 14px;
            border: 1px solid #e6c9a8; border-radius: 8px; background: #fdf6ec; color: #6b4a1f;
            font: 13.5px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
        }
        .warn ul { margin: 4px 0 0; padding-left: 18px; }
        .warn a { color: #8a4b12; font-weight: 600; }

        @media screen {
            /* Trên màn hình đánh dấu chỗ sang trang để admin thấy phụ lục là trang riêng. */
            .page-break { margin: 36px 0 28px; border-top: 2px dashed #c9c3b3; }
        }
        @media print {
            html { background: #fff; }
            .toolbar, .warn { display: none !important; }
            /* Chừa 2px mép phải: Chrome/Edge làm tròn bề rộng vùng in (A4 − lề = 650,08px)
               rồi cắt đúng mép đó, nên viền phải của bảng rộng 100% chỉ còn ~1/7 nét —
               "mất viền phải" khi lưu PDF (đo ở 600dpi, 02/12/2026). */
            .sheet { width: auto; min-height: 0; margin: 0; padding: 0 2px 0 0; box-shadow: none; }
        }
        @media screen and (max-width: 820px) {
            .sheet { width: auto; min-height: 0; margin: 0; padding: 16px; box-shadow: none; }
            .warn { margin: 12px 16px 0; }
        }
    </style>
</head>
<body>

<div class="toolbar">
    <a href="{{ route('admin.orders.show', $c['order_id']) }}">← Quay lại đơn {{ $c['code'] }}</a>
    <button type="button" onclick="window.print()">In / Lưu PDF</button>
    <span style="opacity:.8">Mẹo: chọn “Lưu dưới dạng PDF” ở hộp thoại in để lưu file (nên dùng Chrome hoặc Edge).</span>
</div>

@if ($c['missing']['lessor'] !== [] || $c['missing']['products'] !== [])
    <div class="warn">
        <strong>Hợp đồng còn thiếu thông tin</strong> (chỗ thiếu sẽ in dòng chấm để viết tay):
        <ul>
            @if ($c['missing']['lessor'] !== [])
                <li>Bên A chưa có: {{ implode(', ', $c['missing']['lessor']) }} — nhập ở <a href="{{ route('admin.settings') }}" target="_blank">Cài đặt shop</a>.</li>
            @endif
            @foreach ($c['missing']['products'] as $p)
                <li>
                    <a href="{{ route('admin.products.edit', $p['id']) }}" target="_blank">{{ $p['name'] }}</a> chưa có thành phần bàn giao (cột “Phụ kiện” ở phụ lục sẽ để trống).
                </li>
            @endforeach
        </ul>
    </div>
@endif

{{-- ===================== HỢP ĐỒNG ===================== --}}
<div class="sheet">
    <div class="center bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
    <div class="center bold">Độc lập – Tự do – Hạnh phúc</div>
    <div class="center">-----------o0o-----------</div>

    <h1>HỢP ĐỒNG THUÊ THIẾT BỊ CAMPING</h1>
    <div class="center">Số: {{ $c['number'] }}</div>

    <p style="margin-top:14px">Căn cứ Bộ luật Dân sự số 91/2015/QH13 (Điều 472 đến Điều 482 về Hợp đồng thuê tài sản); Luật Bảo vệ quyền lợi người tiêu dùng số 19/2023/QH15; và sự thỏa thuận giữa hai Bên.</p>
    <p>Hôm nay, ngày ...... tháng ...... năm {{ $c['year'] }}, tại {{ $c['place'] ?? $dots }}, chúng tôi gồm:</p>

    <h2>BÊN CHO THUÊ (BÊN A)</h2>
    <p class="lead">- Hộ kinh doanh: {{ $lessor['business_name'] ?? $dots }}@if ($repWithTitle) (đại diện: {{ $repWithTitle }})@endif</p>
    <p class="lead">- Mã số hộ kinh doanh: {{ $lessor['business_code'] ?? $dots }}</p>
    <p class="lead">- Địa chỉ: {{ $lessor['address'] ?? $dots }}</p>
    <p class="lead">- Điện thoại: {{ $lessor['phone'] ?? $dots }}@if ($lessor['email']) &nbsp; Email/Fanpage: {{ $lessor['email'] }}@endif</p>

    <h2>BÊN THUÊ (BÊN B)</h2>
    <p class="lead">- Họ và tên: ........................................................................................</p>
    <p class="lead">- CCCD số: .......................... Ngày cấp: ...../...../....... Nơi cấp: ..........................</p>
    <p class="lead italic">&nbsp;(Bên A ghi nhận thông tin để đối chiếu, không giữ bản gốc CCCD của Bên B)</p>
    <p class="lead">- Địa chỉ liên hệ: {{ $customer['address'] ?: '.................................................................................' }}</p>
    <p class="lead">- Điện thoại: {{ $customer['phone'] }}</p>

    <p style="margin-top:10px">Hai Bên thống nhất ký kết Hợp đồng thuê thiết bị camping với các nội dung sau:</p>

    <h2>ĐIỀU 1. ĐỐI TƯỢNG THUÊ</h2>
    <p>Bên A đồng ý cho Bên B thuê các thiết bị camping với danh mục, số lượng và tình trạng như sau (chi tiết tình trạng cụ thể của từng thiết bị được ghi nhận tại Biên bản bàn giao – Phụ lục A):</p>
    <table>
        <thead>
        <tr>
            <th style="width:7%">STT</th>
            <th style="width:30%">Tên thiết bị/ Combo</th>
            <th style="width:10%">Số lượng</th>
            <th style="width:17%">Đơn giá thuê/{{ $c['unit_label'] }} (VNĐ)</th>
            <th>Giá trị bồi thường nếu mất/hỏng (VNĐ)</th>
        </tr>
        </thead>
        <tbody>
        @foreach ($c['rows'] as $i => $row)
            <tr>
                <td class="num">{{ $i + 1 }}</td>
                <td>{{ $row['name'] }}@if ($row['is_combo'])<br><span class="muted">(combo, chi tiết từng món tại Phụ lục A)</span>@endif</td>
                <td class="num">{{ $row['quantity'] }}</td>
                <td class="money">{{ $m($row['unit_price']) }}</td>
                {{-- Giữ nguyên câu chữ của mẫu — chủ shop chưa chốt giá trị từng SP (02/12/2026). --}}
                <td>Căn cứ vào mức độ hư hỏng của sản phẩm/ người thuê sẽ chịu bồi thường 15-90% giá trị thiết bị</td>
            </tr>
        @endforeach
        </tbody>
    </table>

    <h2>ĐIỀU 2. THỜI HẠN THUÊ</h2>
    <p>2.1. Thời gian nhận thiết bị: {{ $c['pickup']['time'] ? 'lúc '.$c['pickup']['time'] : '...... giờ' }} ngày {{ $c['pickup']['date'] }}, tại: {{ $c['place'] ?? $dots }}</p>
    <p>2.2. Thời gian trả thiết bị: {{ $c['return']['time'] ? 'lúc '.$c['return']['time'] : '...... giờ' }} ngày {{ $c['return']['date'] }}, tại: {{ $c['place'] ?? $dots }}</p>
    @if ($c['is_half_day'])
        <p>2.3. Thời gian thuê: 01 buổi{{ $c['session_label'] ? ' ('.$c['session_label'].')' : '' }}.</p>
    @else
        <p>2.3. Tổng số ngày thuê: {{ $c['days'] }} ngày.</p>
    @endif

    <h2>ĐIỀU 3. GIÁ THUÊ VÀ THANH TOÁN</h2>
    <p>3.1. Tiền thuê thiết bị</p>
    <ul class="bullets">
        <li>Tổng tiền thuê theo bảng thiết bị: {{ $m($money['gross']) }} VNĐ{{ $c['is_half_day'] ? '' : ' (đơn giá × số lượng × '.$c['days'].' ngày)' }}</li>
        <li>Mức giảm giá: {{ $m($money['discount']) }} VNĐ</li>
        <li>Tiền thuê sau giảm giá: {{ $m($money['after_discount']) }} VNĐ</li>
    </ul>
    <p>3.2. Chi phí giao nhận{{ count($money['fee_lines']) > 0 ? ' và phụ phí' : '' }}</p>
    <ul class="bullets">
        @forelse ($money['fee_lines'] as $fee)
            <li>{{ $fee['name'] }}: {{ $m($fee['value']) }} VNĐ</li>
        @empty
            <li>Chi phí giao nhận: 0 VNĐ</li>
        @endforelse
    </ul>
    <p>3.3. Tổng số tiền thanh toán</p>
    <p>Bên thuê thanh toán cho {{ $partyA }} tổng số tiền: <strong>{{ $m($money['total']) }} VNĐ</strong>.<br>
        Bằng chữ: <em>{{ $money['total_words'] }}</em>.</p>
    <p>3.4. Tiền đặt cọc: <strong>{{ $m($money['deposit']) }} VNĐ</strong>, thanh toán bằng tiền mặt/chuyển khoản khi nhận thiết bị. Tiền đặt cọc được hoàn trả cho Bên B ngay sau 24h và khi Bên A kiểm tra thiết bị trả về đủ số lượng, không hư hỏng bất thường (trừ hao mòn tự nhiên do sử dụng đúng cách).</p>
    <p>3.5. Trường hợp có phát sinh phí phạt trễ hạn, bồi thường hư hỏng/mất mát theo Điều 6, Bên A được quyền khấu trừ trực tiếp vào tiền đặt cọc; nếu tiền đặt cọc không đủ, Bên B có trách nhiệm thanh toán bổ sung phần còn thiếu trong vòng 03 (ba) ngày.</p>

    <h2>ĐIỀU 4. TRÁCH NHIỆM CỦA BÊN THUÊ (BÊN B)</h2>
    <p>a) Kiểm tra tình trạng thiết bị cùng Bên A khi nhận, ký xác nhận vào Biên bản bàn giao (Phụ lục A); nếu không có ý kiến, coi như thiết bị đã nhận đủ và đúng như mô tả;</p>
    <p>b) Sử dụng thiết bị đúng mục đích, đúng công năng, bảo quản cẩn thận trong suốt thời gian thuê;</p>
    <p>c) Không cho thuê lại, chuyển nhượng, cầm cố thiết bị cho bất kỳ bên thứ ba nào dưới mọi hình thức;</p>
    <p>d) Chịu trách nhiệm bồi thường theo Điều 6 nếu thiết bị bị hư hỏng, mất mát trong thời gian thuê, trừ trường hợp do lỗi kỹ thuật của thiết bị (lỗi có từ trước, không do Bên B gây ra);</p>
    <p>e) Trả thiết bị đúng thời hạn, đúng địa điểm quy định tại Điều 2.</p>

    <h2>ĐIỀU 5. TRÁCH NHIỆM CỦA BÊN CHO THUÊ (BÊN A)</h2>
    <p>a) Bàn giao thiết bị đúng số lượng, chất lượng, hoạt động bình thường như đã thỏa thuận;</p>
    <p>b) Hướng dẫn Bên B cách sử dụng cơ bản, an toàn đối với các thiết bị có yêu cầu kỹ thuật (bếp gas, đèn, v.v.);</p>
    <p>c) Trường hợp thiết bị phát sinh lỗi kỹ thuật không do lỗi của Bên B trong thời gian thuê, Bên A có trách nhiệm hỗ trợ đổi/sửa thiết bị hoặc hoàn lại phần tiền thuê tương ứng với thời gian không sử dụng được;</p>
    <p>d) Hoàn trả tiền đặt cọc cho Bên B theo đúng quy định tại Khoản 3.4.</p>

    <h2>ĐIỀU 6. XỬ LÝ TRẢ TRỄ, HƯ HỎNG, MẤT MÁT THIẾT BỊ</h2>
    <p>6.1. Trả trễ hạn: Bên B phải thanh toán phí phạt trễ hạn bằng 10% đơn giá thuê/ngày của thiết bị tương ứng, tính cho mỗi ngày trễ hạn, kể từ thời điểm quy định tại Khoản 2.2.</p>
    <p>6.2. Hư hỏng thiết bị: nếu thiết bị bị hư hỏng do lỗi sử dụng của Bên B, Bên B có trách nhiệm chi trả chi phí sửa chữa thực tế; nếu không thể sửa chữa, Bên B bồi thường theo giá trị quy định tại bảng Điều 1.</p>
    <p>6.3. Mất thiết bị: nếu thiết bị bị mất trong thời gian thuê, Bên B bồi thường 100% giá trị thiết bị theo bảng giá quy định tại Điều 1.</p>
    <p>6.4. Hao mòn tự nhiên do sử dụng đúng cách, đúng công năng không bị coi là hư hỏng và không bị tính phí bồi thường.</p>

    <h2>ĐIỀU 7. CHẤM DỨT HỢP ĐỒNG TRƯỚC HẠN</h2>
    <p>7.1. Bên B có thể trả thiết bị và chấm dứt Hợp đồng trước thời hạn thuê đã thỏa thuận; trong trường hợp này, Bên B không được hoàn lại phần tiền thuê tương ứng với thời gian chưa sử dụng, trừ khi Hai Bên có thỏa thuận khác.</p>
    <p>7.2. Bên A có quyền chấm dứt Hợp đồng và yêu cầu Bên B hoàn trả thiết bị ngay nếu phát hiện Bên B vi phạm nghiêm trọng nghĩa vụ tại Điều 4 (ví dụ: cho thuê lại thiết bị cho bên thứ ba).</p>

    <h2>ĐIỀU 8. BẢO MẬT THÔNG TIN KHÁCH HÀNG</h2>
    <p>Bên A cam kết chỉ sử dụng thông tin cá nhân của Bên B (họ tên, số CCCD, số điện thoại, địa chỉ) để phục vụ việc đối chiếu, thực hiện Hợp đồng này, không chia sẻ cho bên thứ ba vì mục đích khác, phù hợp với quy định của Luật Bảo vệ quyền lợi người tiêu dùng và pháp luật về bảo vệ dữ liệu cá nhân hiện hành.</p>

    <h2>ĐIỀU 9. GIẢI QUYẾT TRANH CHẤP</h2>
    <p>Mọi tranh chấp phát sinh trước hết do Hai Bên thương lượng, hòa giải. Trường hợp không giải quyết được, tranh chấp được đưa ra Tòa án nhân dân có thẩm quyền giải quyết theo pháp luật Việt Nam.</p>

    <h2>ĐIỀU 10. HIỆU LỰC HỢP ĐỒNG</h2>
    <p>Hợp đồng có hiệu lực từ thời điểm Hai Bên ký xác nhận (hoặc xác nhận điện tử qua tin nhắn/ứng dụng, nếu Hai Bên đồng ý hình thức này), lập thành 02 bản có giá trị pháp lý như nhau, mỗi Bên giữ 01 bản. Biên bản bàn giao (Phụ lục A) và Biên bản nhận lại thiết bị (Phụ lục B) là bộ phận không tách rời của Hợp đồng này.</p>

    @include('contracts.partials.signatures', ['representative' => $lessor['representative']])

    {{-- ===================== PHỤ LỤC A ===================== --}}
    <div class="page-break"></div>
    <div class="center bold">PHỤ LỤC A</div>
    <div class="center bold">BIÊN BẢN BÀN GIAO THIẾT BỊ</div>
    <div class="center italic">(Đính kèm Hợp đồng số {{ $c['number'] }})</div>

    <p style="margin-top:14px">Hôm nay, ngày ...... tháng ...... năm {{ $c['year'] }}, tại {{ $c['place'] ?? $dots }}</p>
    <p>Bên A ({{ $lessor['representative_title'] && $lessor['representative'] ? $repWithTitle : 'Ông/Bà '.($lessor['representative'] ?? $nameDots) }}) và</p>
    <p>Bên B (Ông/Bà {{ $nameDots }}) cùng kiểm tra và xác nhận tình trạng thiết bị bàn giao như sau:</p>

    @include('contracts.partials.handover-table', ['rows' => $c['handover'], 'statusHeader' => 'Tình trạng lúc giao', 'noteHeader' => 'Ghi chú / ảnh chụp kèm'])

    <p>Bên B xác nhận đã kiểm tra, nhận đủ số lượng và tình trạng thiết bị như trên, đồng thời đã nhận hướng dẫn sử dụng cơ bản từ Bên A. Biên bản này là căn cứ đối chiếu khi Bên B trả lại thiết bị (Phụ lục B).</p>

    @include('contracts.partials.signatures', ['representative' => $lessor['representative']])

    {{-- ===================== PHỤ LỤC B ===================== --}}
    <div class="page-break"></div>
    <div class="center bold">PHỤ LỤC B</div>
    <div class="center bold">BIÊN BẢN NHẬN LẠI THIẾT BỊ</div>
    <div class="center italic">(Lập khi khách trả thiết bị – đính kèm Hợp đồng số {{ $c['number'] }})</div>

    <p style="margin-top:14px">Hôm nay, ngày ...... tháng ...... năm {{ $c['year'] }}, tại {{ $c['place'] ?? $dots }}</p>
    <p>Bên A và Bên B cùng kiểm tra tình trạng thiết bị khi nhận lại như sau:</p>

    @include('contracts.partials.handover-table', ['rows' => $c['handover'], 'statusHeader' => 'Tình trạng lúc nhận lại', 'noteHeader' => 'Hư hỏng/thiếu (nếu có)', 'checkParts' => true])

    <table style="margin-top:12px">
        <thead>
        <tr><th style="text-align:left">Nội dung</th><th style="width:38%">Số tiền (VNĐ)</th></tr>
        </thead>
        <tbody>
        <tr><td>Tiền đặt cọc đã thu</td><td class="money">{{ $m($money['deposit_collected']) }}</td></tr>
        <tr><td>Phí phạt trả trễ (nếu có)</td><td>....................................</td></tr>
        <tr><td>Bồi thường hư hỏng/mất (nếu có)</td><td>....................................</td></tr>
        <tr><td>Số tiền hoàn lại cho Bên B / Bên B thanh toán bổ sung</td><td>....................................</td></tr>
        </tbody>
    </table>

    <p>Hai Bên xác nhận đã kiểm tra, thống nhất số liệu trên và không còn khiếu nại gì thêm liên quan đến lượt thuê này.</p>

    @include('contracts.partials.signatures', ['representative' => $lessor['representative']])
</div>

</body>
</html>
