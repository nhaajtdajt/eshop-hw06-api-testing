# Báo cáo sai lệch API · HW06

SUT `85af3ba875c88283615e22cb108f13e2fccaf0e9`, dữ liệu seed và tài khoản giả. Bốn sai lệch đã được kiểm chứng bằng Newman tại `http://localhost:3000`. Mỗi GitHub Issue nhúng ảnh phản hồi và có ảnh trang issue trong hồ sơ.

## HW06-01 · Giá chi tiết sản phẩm có kiểu khác danh sách

**Pool A · FR-05/06 · Ca A-22 và A-34.**

Chạy A-34 trên fixture mới và so sánh giá sản phẩm ID 2. Hai request GET trả HTTP 200. List trả `28000000` dạng số, detail trả `"28000000"` dạng chuỗi. A-22 xác nhận giá trong detail. Kỳ vọng giá của cùng sản phẩm có cùng kiểu và giá trị.

**Tác động.** Client dùng hợp đồng số có thể cần chuyển kiểu hoặc xử lý không đồng nhất khi đọc chi tiết và danh sách.

[GitHub Issue #1](https://github.com/nhaajtdajt/eshop-hw06-api-testing/issues/1) · [Ảnh trang issue](../evidence/github/issue-HW06-01.png) · [Kết quả A-34](../evidence/newman-full/report.html#A-34)

## HW06-02 · Thêm trùng tạo hai dòng trong giỏ

**Pool B · FR-07 · Ca B-04 và B-35.**

Thêm sản phẩm ID 1 với số lượng 1 rồi thêm tiếp số lượng 2. Đọc lại giỏ. FR-07 yêu cầu một dòng số lượng 3. POST và GET đều trả HTTP 200. Giỏ chứa hai dòng `[{"id":1,"quantity":1},{"id":1,"quantity":2}]`. B-35 tái hiện trên tài khoản fixture khác.

**Tác động.** Trạng thái giỏ khác quy tắc nghiệp vụ. Số dòng và cách tính tổng theo từng dòng có thể khác kỳ vọng của client.

[GitHub Issue #2](https://github.com/nhaajtdajt/eshop-hw06-api-testing/issues/2) · [Ảnh trang issue](../evidence/github/issue-HW06-02.png) · [Kết quả B-04](../evidence/newman-full/report.html#B-04)

## HW06-03 · Giỏ chấp nhận số lượng dưới mức tối thiểu

**Pool B · FR-06/07 · Ca B-16–22.**

Chạy B-16 với giỏ trống và số lượng 0. Kỳ vọng API từ chối và giữ giỏ trống. POST trả HTTP 200. GET sau đó trả `[{"id":1,"quantity":0}]`. B-17–22 ghi nhận các biến thể khác cũng được chấp nhận.

**Tác động.** Giỏ có thể lưu dòng ngoài miền số lượng được yêu cầu.

[GitHub Issue #3](https://github.com/nhaajtdajt/eshop-hw06-api-testing/issues/3) · [Ảnh trang issue](../evidence/github/issue-HW06-03.png) · [Kết quả B-16](../evidence/newman-full/report.html#B-16)

## HW06-04 · Giỏ vẫn còn hàng sau checkout thành công

**Pool B · FR-08 · Ca B-ST-01.** Với một giỏ của tài khoản fixture có một món, checkout trả HTTP 200 và có ID đơn. Lượt `GET /api/cart` tiếp theo vẫn trả sản phẩm ID 1, số lượng 1. FR-08 yêu cầu giỏ được xóa sau thanh toán thành công.

[GitHub Issue #4](https://github.com/nhaajtdajt/eshop-hw06-api-testing/issues/4) · [Ảnh trang issue](../evidence/github/issue-HW06-04.png) · [Kết quả B-ST-01](../evidence/student-recheck/report.html#B-ST-01)

## Quan sát về hợp đồng phản hồi lỗi

- Detail sản phẩm trả HTTP 200 cho các ID không trỏ đến sản phẩm ở A-24–29. Xác nhận hợp đồng cho tài nguyên vắng trước khi chốt bug.
- Xóa tài khoản trả HTTP 200 ở C-27–32, kể cả ID sai miền hoặc không tồn tại. C-33 xác minh danh sách không đổi. Xác nhận quy tắc mã lỗi và idempotency trước khi chốt bug.
- Các ca B-23–33 khảo sát validation dự kiến cho trường ngoài `quantity`. API không mô tả đầy đủ các lỗi validation này.

## Rà soát phòng thủ Pool C

Rà soát mã nguồn Pool C phát hiện hai kiểm tra cần bổ sung: quyền admin theo SEC-03 và ngăn tự xóa tài khoản hiện hành theo FR-19. Số bug chức năng trong bảng tổng hợp chỉ tính các sai lệch có bằng chứng chạy.
