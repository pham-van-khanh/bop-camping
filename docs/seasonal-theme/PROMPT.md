# Câu lệnh dán vào Claude Code

Copy nguyên khối dưới đây vào Claude Code (chạy trong thư mục repo website Bốp Camping):

```
Đọc kỹ docs/seasonal-theme/SPEC.md và mở bản demo docs/seasonal-theme/design/index.html (cùng design/js/scenes.js). Đây là thiết kế đã được duyệt cho tính năng "giao diện theo mùa" và trang admin "Thiết kế" có chọn font cho từng mùa.

Yêu cầu:
1. Làm Phase 1 trong mục 8 của SPEC: khảo sát code hiện có (resources/js/seasons/, layout trang chủ, cơ chế settings, khu admin), rồi viết kế hoạch: các file sẽ tạo/sửa, migration, rủi ro. Dừng lại chờ tôi duyệt, chưa sửa code.
2. Sau khi tôi duyệt, làm lần lượt từng phase. Mỗi phase một commit trên nhánh feature/seasonal-theme, báo lại những gì đã làm và cách tôi kiểm tra.
3. Giao diện phía khách phải khớp bản demo (màu, font, cảnh, bố cục banner). Khi SPEC và demo khác nhau thì theo demo; chỗ nào chưa rõ thì hỏi tôi, không tự đoán.
4. Tuyệt đối không thay đổi luồng đặt thuê, lịch, tồn kho, giỏ hàng, COD, route/API công khai.
5. Cuối cùng chạy test hiện có và đi hết checklist mục 7 của SPEC.
```

## Mẹo khi làm việc với Claude Code

- Bật **Plan mode** (Shift+Tab) ở bước đầu để Claude Code chỉ lập kế hoạch, chưa sửa file.
- Thêm một dòng vào file `CLAUDE.md` ở gốc repo để lần sau Claude Code luôn nhớ:
  `Giao diện theo mùa: thiết kế chuẩn ở docs/seasonal-theme/ (SPEC.md + design/). Mọi thay đổi theme phải khớp bản demo.`
- Sau mỗi phase, mở trang chủ, đổi qua 4 mùa và so với bản demo. Thấy lệch ở đâu thì chụp màn hình gửi Claude Code kèm câu "chỗ này lệch so với design/index.html".
- Muốn đổi font hay màu sau này: sửa bản demo hoặc bảng trong SPEC trước, rồi bảo Claude Code "cập nhật theo SPEC mới".
