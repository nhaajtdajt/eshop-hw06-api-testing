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

| Pool | Phân hoạch và biên | Trạng thái | Kiểm tra truy cập | Schema |
|---|---:|---:|---:|---:|
| A | 23 | 2 | 2 | 8 |
| B | 19 | 8 | 5 | 3 |
| C | 10 | 9 | 5 | 11 |

Trong sheet **AI Review**, cột Newman ghi kết quả thực thi và cột Ghi chú đối chiếu đánh dấu 23 ca fail cần chốt oracle. Hai cột này cung cấp bằng chứng để sinh viên tự chọn verdict theo chất lượng ca kiểm thử.

### Quy tắc xác định kết quả mong đợi

- Ví dụ của API mô tả giá dưới dạng số. So sánh cùng một sản phẩm trong list và detail để kiểm tra tính nhất quán, không phụ thuộc chỉ vào một schema suy luận.
- FR-06 nêu số lượng là số nguyên dương và tối thiểu 1. FR-07 yêu cầu gộp các dòng của cùng một sản phẩm. Kiểm tra trạng thái sau POST bằng GET.
- FR-19 yêu cầu không lộ mật khẩu. Schema đầy đủ của danh sách người dùng chỉ là hợp đồng đã quan sát ở bản ghim, nên trường bắt buộc theo FR được kiểm tra riêng.
- Đặc tả chưa có bảng error code cho ID sản phẩm hoặc xóa người dùng. Các khẳng định mong đợi 4xx ở A-24–29 và C-27–32 là giả định cần duyệt. HTTP 200 ở nhóm đó được lưu như quan sát.
- Lớp input ngoài yêu cầu số lượng, như tên, giá và ID trong body cart, dùng kỳ vọng validation đề xuất. Khoanh vùng những lỗi này để tránh đếm trùng hoặc suy ra lỗi bảo mật từ riêng mã HTTP.

### Bao phủ bảo mật theo yêu cầu

`SEC-02` được kiểm tra ở cart và admin bằng yêu cầu vắng hoặc không hợp lệ về xác thực, dùng dữ liệu giả. `FR-19` có kiểm tra trường nhạy cảm trên danh sách được đọc bởi admin. Hai giỏ hàng dùng hai danh tính được đăng nhập hợp lệ và kiểm tra dữ liệu của từng tài khoản không bị trộn. `SEC-03` và quy tắc ngăn tự xóa tài khoản admin cần rà soát phòng thủ bổ sung. `SEC-04` về hiển thị an toàn thuộc giao diện. `SEC-05` về truy vấn tham số hóa thuộc rà soát triển khai. Các yêu cầu về lưu trữ mật khẩu, sửa vai trò ở hồ sơ và OTP thuộc tính năng khác.

## 3. Thực thi và kết quả

Newman 6.2.1 thực thi collection Postman qua TCP tại `http://localhost:3000` ngày 05/12/2026. Runner kiểm tra commit, tạo bản sao backend với SQLite riêng và chỉ mở server trên loopback. Lượt chạy dùng dữ liệu seed và tài khoản kiểm thử do collection tạo.

| Pool | Ca định nghĩa | Ca chạy | Pass | Fail |
|---|---:|---:|---:|---:|
| A | 35 | 35 | 27 | 8 |
| B | 35 | 35 | 15 | 20 |
| C | 35 | 35 | 29 | 6 |
| Tổng | 105 | 105 | 71 | 34 |

141/141 request trong collection có header sinh viên. Không có request fixture bị fail. `evidence/newman-full/results.json` giữ trạng thái HTTP và tên assertion. `evidence/newman-full/report.html` trình bày kết quả từng ca và các trường quan sát đã lọc. `requests.txt` ghi lại method, đường dẫn, status và header sinh viên. Ảnh `evidence/screenshots/Postman-Console-X-Student-Id.jpg` ghi lượt kiểm tra riêng bằng Postman Local với `GET /api/products`. Ảnh cho thấy dòng log của pre-request script, header đã gửi và HTTP 200.

## 4. Sai lệch có bằng chứng

- **HW06-01 · A-22, A-34.** Giá của cùng sản phẩm ID 2 là số ở danh sách và chuỗi ở chi tiết.
- **HW06-02 · B-04, B-35.** Thêm cùng sản phẩm tạo hai dòng. FR-07 yêu cầu giữ một dòng và cộng dồn số lượng.
- **HW06-03 · B-16–22.** Cart chấp nhận số lượng ngoài miền hợp lệ. B-16 xác minh giá trị 0 vẫn xuất hiện khi đọc giỏ.

Xem [báo cáo bug](bug-report.md) để đối chiếu từng sai lệch với kết quả Newman và ảnh chụp trang issue. 34 ca fail bao gồm cả ca có oracle cần xác nhận, nên tổng số sai lệch chức năng đã được xác minh là 3. [GitHub Issues](https://github.com/nhaajtdajt/eshop-hw06-api-testing/issues)

## 5. Postman, Newman và CI

Postman collection v2.1 chia thư mục theo Pool và theo ca. Biến môi trường chứa URL local, MSSV và dữ liệu giả. Biến collection chứa token hoặc ID fixture trong bộ nhớ trong lượt chạy. Pre-request script đặt header, test script kiểm tra HTTP, JSON, trạng thái và dữ liệu. Postman Local và Postman Console dùng để xác minh header của một request thật. Newman chạy collection ở chế độ đầy đủ và hồi quy. GitHub Actions cho kết quả 28/28 ở nhánh chuẩn và 27/28 ở nhánh đối chứng, khớp với kết quả chạy cục bộ. [Lượt chuẩn](https://github.com/nhaajtdajt/eshop-hw06-api-testing/actions/runs/47506166431) · [Lượt đối chứng](https://github.com/nhaajtdajt/eshop-hw06-api-testing/actions/runs/47506166677) · [Báo cáo CI/CD](cicd.md)

## Phụ lục AI

Khai báo dùng ChatGPT/Codex cho nghiên cứu đề, bản nháp test, mã sinh collection, mã runner, tổng hợp kết quả và soạn tài liệu. Xem [AI Audit](ai-audit-draft.md) và [AI Critique](ai-critique-draft.md). Excel có sheet để ghi phán quyết và phần ca do sinh viên tự thiết kế. Sơ đồ bộ sinh test cần được sinh viên tự vẽ dựa trên quyết định thiết kế của mình.
