{{-- Bảng kiểm thiết bị lúc giao (Phụ lục A) / lúc nhận lại (Phụ lục B) — bopcamping-45ga.
     Combo đã được tách thành từng món ở RentalContractService::handoverRows(). --}}
<table>
    <thead>
    <tr>
        <th style="width:6%">STT</th>
        <th style="width:22%">Tên thiết bị</th>
        <th style="width:24%">Phụ kiện</th>
        <th style="width:6%">SL</th>
        <th style="width:21%">{{ $statusHeader }}</th>
        <th>{{ $noteHeader }}</th>
    </tr>
    </thead>
    <tbody>
    @foreach ($rows as $i => $row)
        <tr>
            <td class="num">{{ $i + 1 }}</td>
            <td>{{ $row['name'] }}</td>
            <td>
                @if ($row['parts'] !== [])
                    {{-- Phụ lục B (checkParts): ô tích từng phụ kiện khi nhận lại; Phụ lục A: gạch đầu dòng. --}}
                    <ul class="parts{{ ($checkParts ?? false) ? ' check' : '' }}">
                        @foreach ($row['parts'] as $part)
                            <li>@if ($checkParts ?? false)☐ @endif{{ $part }}</li>
                        @endforeach
                    </ul>
                @endif
            </td>
            <td class="num">{{ $row['quantity'] }}</td>
            <td>
                <div class="box">☐ Mới</div>
                <div class="box">☐ Tốt</div>
                <div class="box">☐ Có vết cũ (ghi rõ)</div>
            </td>
            <td></td>
        </tr>
    @endforeach
    </tbody>
</table>
