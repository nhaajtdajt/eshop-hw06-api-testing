# Báo cáo sai lệch API · HW06

SUT `85af3ba875c88283615e22cb108f13e2fccaf0e9`, dữ liệu seed và tài khoản giả. Bằng chứng hiện tại nằm trong báo cáo HTML và JSON của lượt chạy luồng HTTP nội bộ. Link GitHub Issue và ảnh của trang Issue cần được bổ sung khi công khai repo.

## HW06-01 · Giá chi tiết sản phẩm có kiểu khác danh sách

**Pool A · FR-05/06 · Ca A-22 và A-34.**

1. Chạy collection với fixture mới. Mở ca A-34 và so sánh giá sản phẩm ID 2 trong list và detail.
2. Hai request GET trả HTTP 200. Oracle yêu cầu giá của cùng sản phẩm có cùng kiểu và giá trị.
3. Bản ghi A-22 cho thấy detail trả giá `"28000000"` kiểu string. A-34 xác nhận giá đó khác kiểu so với list, nơi giá là số `28000000`.

**Tác động.** Client dùng hợp đồng số có thể cần chuyển kiểu hoặc xử lý không đồng nhất khi đọc chi tiết và danh sách.

[Kết quả A-22](../evidence/stream-full/report.html#A-22) · [Kết quả A-34](../evidence/stream-full/report.html#A-34)

## HW06-02 · Thêm trùng tạo hai dòng trong giỏ

**Pool B · FR-07 · Ca B-04 và B-35.**

1. Dùng tài khoản fixture của collection. Thêm sản phẩm ID 1 với số lượng 1, rồi thêm chính sản phẩm đó với số lượng 2.
2. Đọc giỏ. FR-07 yêu cầu một dòng của ID 1 với số lượng 3.
3. POST và GET đều trả HTTP 200. JSON quan sát được là `[{"id":1,"quantity":1},{"id":1,"quantity":2}]`. B-35 gặp hai dòng tương tự ở tài khoản fixture khác.

**Tác động.** Trạng thái giỏ khác quy tắc nghiệp vụ. Số dòng và cách tính tổng theo từng dòng có thể khác kỳ vọng của client.

[Kết quả B-04](../evidence/stream-full/report.html#B-04) · [Kết quả B-35](../evidence/stream-full/report.html#B-35)

## HW06-03 · Giỏ chấp nhận số lượng dưới mức tối thiểu

**Pool B · FR-06/07 · Ca B-16–22.**

1. Bắt đầu với tài khoản fixture có giỏ trống. Chạy B-16, trong đó số lượng gửi là 0.
2. Oracle yêu cầu từ chối giá trị ngoài miền số nguyên dương và giữ giỏ trống.
3. POST trả HTTP 200. GET sau đó quan sát được `[{"id":1,"quantity":0}]`. B-17–22 ghi nhận các biến thể khác cũng được chấp nhận.

**Tác động.** Giỏ có thể lưu dòng ngoài miền số lượng được yêu cầu.

[Kết quả B-16](../evidence/stream-full/report.html#B-16)

## Quan sát cần thống nhất hợp đồng

- Detail sản phẩm trả HTTP 200 cho các ID không trỏ đến sản phẩm ở A-24–29. Xác nhận hợp đồng cho tài nguyên vắng trước khi chốt bug.
- Xóa tài khoản trả HTTP 200 ở C-27–32, kể cả ID sai miền hoặc không tồn tại. C-33 xác minh danh sách không đổi. Xác nhận quy tắc mã lỗi và idempotency trước khi chốt bug.
- Các ca B-23–33 khảo sát validation dự kiến cho trường ngoài `quantity`. API không mô tả đầy đủ các lỗi validation này.

## Rà soát phòng thủ Pool C

Đọc mã nguồn cho thấy các thao tác quản lý người dùng có bước xác thực, nhưng thiếu điều kiện kiểm tra vai trò admin theo SEC-03. Luồng xóa cũng thiếu điều kiện ngăn quản trị viên xóa tài khoản hiện hành theo FR-19. Hai phát hiện tĩnh được giữ riêng với số bug chức năng có bằng chứng chạy. Cách khắc phục là áp dụng kiểm tra quyền admin dùng chung và kiểm tra ID mục tiêu với danh tính đang xác thực trước khi xóa.
