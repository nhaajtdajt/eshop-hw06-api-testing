# HW06 – Báo cáo kiểm thử API EShop

**Trương Nhật Đạt · 23120231 · Phân công số 5**

## 1. Phạm vi và nguồn yêu cầu

Kiểm thử backend `ttbhanh/eshop-sut` ở commit `85af3ba875c88283615e22cb108f13e2fccaf0e9`. Đối chiếu HTTP method, đường dẫn và payload với `api_specification.md`. Đối chiếu hành vi với FR-05, FR-06, FR-07, FR-19 và SEC liên quan trong `README.md` của EShop. Dùng SQLite mới ở mỗi lượt chạy, chỉ có dữ liệu seed và tài khoản giả do bộ test tạo.

- **A · FR-05/06.** Danh sách và tìm kiếm theo tên qua `GET /api/products`. Chi tiết qua `GET /api/products/:id`. Phân hoạch gồm từ khóa trống, một ký tự, không khớp, khớp nhiều, Unicode và các lớp ID. So sánh kiểu giá giữa hai endpoint và kiểm tra kết quả tìm kiếm sau khi tạo, đổi tên và xóa một sản phẩm fixture.
- **B · FR-07.** Đọc và thêm qua `GET /api/cart` và `POST /api/cart`. Phân hoạch theo ID, tên, giá, số lượng và body. Kiểm tra giỏ trống, thêm lần đầu, thêm trùng, hai sản phẩm khác nhau và hai giỏ thuộc hai tài khoản giả.
- **C · FR-19.** Danh sách và xóa qua `GET /api/admin/users` và `DELETE /api/admin/users/:id`. Phân hoạch gồm ID có thật, vắng, sai định dạng và ID đã xóa. Sau xóa, kiểm tra tài khoản mục tiêu biến mất, tài khoản khác còn nguyên và mục tiêu không đăng nhập lại được.

`POST /api/register`, `POST /api/login` và các thao tác quản lý sản phẩm cung cấp fixture hoặc kiểm tra hậu điều kiện. Chúng chỉ được dùng để hỗ trợ oracle của sáu endpoint chính.

## 2. Sinh, rà soát và bổ sung test

Quy trình tạo bản nháp bằng AI đi từ xác định hợp đồng đến chia lớp đầu vào, xác lập trạng thái trước/sau, chọn phép kiểm tra truy cập phù hợp, và gắn assertion hợp đồng phản hồi. Mỗi ca có mã ổn định A-01 đến C-35. Sau khi chạy, đối chiếu ca fail với FR và tách phần chưa được đặc tả khỏi sai lệch có thể xác nhận.

Bản AI Audit và Excel để riêng đánh giá đề xuất của AI với phán quyết của sinh viên. Các ví dụ cần rà soát gồm A-11 (tìm kiếm rỗng), B-04 (hậu điều kiện gộp dòng), C-13 (ẩn trường mật khẩu) và C-27 (mã lỗi khi ID không tồn tại). Sinh viên cần rà soát 105 ca, ghi lý do và chỉnh sửa, rồi tự đề xuất ít nhất 5 ca mỗi Pool.

### Quy tắc xác định kết quả mong đợi

- Ví dụ của API mô tả giá dưới dạng số. So sánh cùng một sản phẩm trong list và detail để kiểm tra tính nhất quán, không phụ thuộc chỉ vào một schema suy luận.
- FR-06 nêu số lượng là số nguyên dương và tối thiểu 1. FR-07 yêu cầu gộp các dòng của cùng một sản phẩm. Kiểm tra trạng thái sau POST bằng GET.
- FR-19 yêu cầu không lộ mật khẩu. Schema đầy đủ của danh sách người dùng chỉ là hợp đồng đã quan sát ở bản ghim, nên trường bắt buộc theo FR được kiểm tra riêng.
- Đặc tả chưa có bảng error code cho ID sản phẩm hoặc xóa người dùng. Các khẳng định mong đợi 4xx ở A-24–29 và C-27–32 là giả định cần duyệt. HTTP 200 ở nhóm đó được lưu như quan sát.
- Lớp input ngoài yêu cầu số lượng, như tên, giá và ID trong body cart, dùng kỳ vọng validation đề xuất. Khoanh vùng những lỗi này để tránh đếm trùng hoặc suy ra lỗi bảo mật từ riêng mã HTTP.

### Bao phủ bảo mật theo yêu cầu

`SEC-02` được kiểm tra ở cart và admin bằng yêu cầu vắng hoặc không hợp lệ về xác thực, dùng dữ liệu giả. `FR-19` có kiểm tra trường nhạy cảm trên danh sách được đọc bởi admin. Hai giỏ hàng dùng hai danh tính được đăng nhập hợp lệ và kiểm tra dữ liệu của từng tài khoản không bị trộn. `SEC-03` và quy tắc ngăn tự xóa tài khoản admin cần rà soát phòng thủ bổ sung. `SEC-04` về hiển thị an toàn thuộc giao diện. `SEC-05` về truy vấn tham số hóa thuộc rà soát triển khai. Các yêu cầu về lưu trữ mật khẩu, sửa vai trò ở hồ sơ và OTP thuộc tính năng khác.

## 3. Thực thi và kết quả

Bộ chạy dự phòng đọc cùng các request và assertion đã xuất cho Postman. Node HTTP xử lý thông điệp qua luồng trong tiến trình và thực thi route Express, body parser, xác thực và SQLite của SUT. Môi trường sandbox trả `EACCES` cho kết nối TCP loopback, và npm không phân giải được registry để cài Newman. Bằng chứng hiện có là lượt chạy dự phòng. Bước Newman qua TCP cần thực hiện trên máy có quyền kết nối.

| Pool | Ca định nghĩa | Ca chạy | Pass | Fail |
|---|---:|---:|---:|---:|
| A | 35 | 35 | 27 | 8 |
| B | 35 | 35 | 15 | 20 |
| C | 35 | 35 | 29 | 6 |
| Tổng | 105 | 105 | 71 | 34 |

141/141 request trong collection có header sinh viên. Không có request fixture bị fail. `evidence/stream-full/results.json` giữ trạng thái HTTP và tên assertion. `evidence/stream-full/report.html` trình bày kết quả từng ca, cùng một số trường quan sát đã lọc. `requests.txt` ghi lại method, đường dẫn, status và header sinh viên.

## 4. Sai lệch có bằng chứng

- **HW06-01 · A-22, A-34.** Giá của cùng sản phẩm ID 2 là số ở danh sách và chuỗi ở chi tiết.
- **HW06-02 · B-04, B-35.** Thêm cùng sản phẩm tạo hai dòng. FR-07 yêu cầu giữ một dòng và cộng dồn số lượng.
- **HW06-03 · B-16–22.** Cart chấp nhận số lượng ngoài miền hợp lệ. B-16 xác minh giá trị 0 vẫn xuất hiện khi đọc giỏ.

Xem [báo cáo bug](bug-report.md) để đối chiếu số liệu, bằng chứng và mục cần đăng GitHub Issues.

## 5. Postman, Newman và CI

Postman collection v2.1 chia thư mục theo Pool và theo ca. Biến môi trường chứa URL local, MSSV và dữ liệu giả. Biến collection chứa token hoặc ID fixture trong bộ nhớ trong lượt chạy. Pre-request script đặt header, test script kiểm tra HTTP, JSON, trạng thái và dữ liệu. Collection có chế độ chạy toàn bộ và chế độ hồi quy. Chi tiết đối chiếu ở [báo cáo CI/CD](cicd.md).

## Phụ lục AI

Khai báo dùng ChatGPT/Codex cho nghiên cứu đề, bản nháp test, mã sinh collection, mã runner, tổng hợp kết quả và soạn tài liệu. Xem AI Audit và AI Critique riêng trong hồ sơ nộp. Excel có sheet để ghi phán quyết và phần ca do sinh viên tự thiết kế. Sơ đồ bộ sinh test cần được sinh viên tự vẽ dựa trên quyết định thiết kế của mình.
