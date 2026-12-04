# Kế hoạch — Sửa món trong đơn hàng (bopcamping-3oky)

**Yêu cầu (chủ shop, 01/12/2026):** sửa đơn đang chờ xác nhận — thêm sản phẩm vào đơn hiện có.
Đã chốt phạm vi:

| Câu hỏi | Chốt |
|---|---|
| Ai sửa | **Admin + khách** |
| Sửa gì | **Thêm món, đổi số lượng, bỏ món** |
| Combo | **Có** — thêm/bớt cả combo |
| Báo khách | **Có** — mail "đơn đã cập nhật" |

## Luật nghiệp vụ

1. **Khi nào được sửa**
   - Khách: chỉ đơn `pending` (chưa xác nhận), ngày nhận ≥ hôm nay, đơn thuộc tài khoản
     (cùng luật hiển thị "Đơn của tôi": `User::relatedOrders()`).
   - Admin: `pending` **và** `confirmed` (chưa giao) — cùng luật với đổi lịch (`changeDates`).
     Lý do: đơn admin tạo hộ vào thẳng `confirmed`, chặn ở `pending` thì admin không sửa nổi
     chính đơn mình tạo. Muốn siết lại chỉ cần đổi 1 hằng số.
   - Đơn CHA không sửa trực tiếp (không có món) — sửa trên từng đợt (đơn con), như đổi lịch.
   - Đơn phải còn ≥ 1 món. Bỏ hết = huỷ đơn, làm bằng nút huỷ.
2. **Ngày của món mới** = khoảng ngày của đơn. Đơn nửa ngày (`is_half_day`) → món mới
   hưởng ưu đãi trả sớm của chính sản phẩm/combo, y như lúc checkout.
3. **Giá**
   - Món cũ giữ **giá đã chốt lúc đặt** (`price_per_day` / `allocated_price` trong
     `order_items`) — đổi số lượng chỉ nhân lại, không lấy giá mới của sản phẩm.
   - Món/combo mới lấy giá hiện tại. Tính qua `RentalPricingService::priceLine` (nguồn chân lý,
     có bậc giảm dài ngày).
   - Combo: mỗi "suất" combo là một `combo_group_uuid`. Tăng SL = thêm suất mới (phân bổ qua
     `ComboPricingService`), giảm SL = bỏ suất mới nhất.
4. **Tồn kho** — `AvailabilityService::availableQuantity(..., location của đơn, excludeOrderId)`.
   Chỉ kiểm sản phẩm có nhu cầu **tăng** so với hiện tại (lẻ + combo bung gộp lại). Món
   không đổi thì không bị chặn kể cả khi kho vừa bị giảm. Combo mới phải còn bán + bán tại
   cơ sở của đơn.
5. **Cọc** = cọc cũ + chênh lệch: lẻ theo `products.deposit`, combo theo `allocated_deposit`
   của suất thêm/bỏ.
6. **Giảm giá** (đơn thường; đơn con thì tính lại ở CHA):
   - Dòng `percent` scale theo tổng mới; voucher không áp combo thì scale theo phần không-combo.
   - Dòng tiền cố định (voucher tiền, admin) giữ nguyên.
   - Voucher có `min_order_amount` mà tổng mới tụt dưới mức → **bỏ voucher và trả lại cho
     khách** (chống "đặt to lấy voucher rồi bớt món").
   - Áp lại trần `% giá trị đơn` (dòng `cap`), không vượt tổng, không âm.
   - Đơn con: gọi tính lại cha (logic `recomputeParentAfterChildChange` hiện có — tách ra
     service dùng chung).
7. **Đồng thời** — khoá đơn (`lockForUpdate`) và kiểm lại trạng thái trong transaction:
   admin vừa bấm xác nhận thì khách không sửa lọt được.
8. **Thông báo** — mail `OrderItemsChangedMail` cho khách (mọi lần sửa). Khách tự sửa → báo
   Telegram cho shop.

## Thiết kế

- `app/Services/OrderItemsEditor.php` — **một chỗ duy nhất** sửa món. Nhận trạng thái CUỐI
  mong muốn (`[{product_id, quantity}]`, `[{combo_id, quantity}]`), so với hiện tại → thêm/sửa/xoá
  `order_items`, kiểm tồn, tính lại tổng/cọc/giảm giá. Lỗi nghiệp vụ ném `RuntimeException`
  có câu hiển thị được.
- `app/Services/ParentOrderTotals.php` — tách `recomputeParentAfterChildChange` khỏi
  `Admin\OrderController` để admin lẫn khách dùng chung.
- Admin: `GET /admin/orders/{order}/mon` (trang sửa) · `PUT /admin/orders/{order}/mon`.
- Khách: `GET /tai-khoan/don/{order}/sua` · `PUT /tai-khoan/don/{order}/mon`.
- React: component dùng chung `Components/order/OrderItemsEditor.tsx` (danh sách món + nút
  ± / bỏ + ô tìm thêm sản phẩm/combo, xem trước tổng tiền), trang `Admin/Orders/EditItems.tsx`
  và `AccountOrderEdit.tsx`; nút "Sửa món" trên trang đơn admin và thẻ đơn trong tài khoản.

## Test

Feature (PHPUnit): thêm lẻ · đổi SL · bỏ món · thêm/bớt combo · chặn hết hàng · không tự chặn
mình · chặn đơn đã xác nhận (khách) / đã giao (admin) · không cho bỏ hết · giữ giá cũ · scale
voucher % + bỏ voucher dưới min_order · đơn con tính lại cha · khách sửa đơn người khác → 403 ·
gửi mail.

## Bổ sung — Thuê trải nghiệm (bopcamping-8v5k, 02/12/2026)

Chủ shop muốn cho khách thuê thử một số món, giá tự đặt (mặc định 0đ). Đã chốt:

| Câu hỏi | Chốt |
|---|---|
| Ai thêm / sửa giá | **Chỉ admin**, ở trang Sửa món (tab "Trải nghiệm"). Khách chỉ xem. |
| Giá nhập là gì | **Giá cả đợt cho 1 món** — không nhân số ngày. Đổi lịch đơn: giá giữ nguyên. |
| Cọc | **Admin tự nhập**, mặc định = cọc của sản phẩm. |
| Chọn SP nào | **Mọi SP, kể cả đang ẩn trên web** (vẫn phải phục vụ ở cửa hàng của đơn). |

Luật:

- Lưu là dòng `order_items` riêng: `is_trial = true`, `trial_price` (giá cả đợt / 1 món),
  `trial_deposit` (cọc / 1 món), `subtotal = trial_price × quantity`, `price_per_day = 0`.
  Cùng SP có thể vừa là món thường vừa là món trải nghiệm — hai dòng tách biệt.
- **Tồn kho tính chung** với món thường theo SP (AvailabilityService đếm mọi dòng).
- **Không áp voucher**: nền giảm giá (scale %, `min_order_amount`, trần %) chỉ tính phần
  không phải trải nghiệm — ở cả sửa món lẫn đổi lịch.
- Đơn phải còn ít nhất 1 món **thường** — không để đơn chỉ còn món trải nghiệm.
- Khách tự sửa đơn: dòng trải nghiệm giữ nguyên; trường `trials` khách gửi lên bị bỏ qua.
- "Đặt lại" (khách) bỏ qua món trải nghiệm.
- Hiển thị nhãn "Trải nghiệm" ở: trang đơn admin (khối riêng), tài khoản khách, tra cứu đơn,
  mail (giá "/món cả đợt"), hợp đồng (dòng "… (thuê trải nghiệm)", đơn giá/ngày = giá cả đợt ÷
  số ngày), lịch giao/tin nhắn shipper.

Hạn chế đã biết: đơn con của đơn gộp — `ParentOrderTotals` scale voucher % của cha theo tổng
thuê các con, nên giá trải nghiệm > 0 trên đơn con vẫn làm phần giảm của cha nhích theo.
Hiếm (đơn gộp + món trải nghiệm có giá), ghi vào bopcamping-ovv7.

Test: `tests/Feature/OrderTrialItemsTest.php` (10 test) + `tests/js/OrderItemsEditor.test.tsx`.
