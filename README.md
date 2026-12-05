# HW06 – API Testing · EShop

**Trương Nhật Đạt · 23120231 · Phân công số 5**

SUT `ttbhanh/eshop-sut` ở commit `85af3ba875c88283615e22cb108f13e2fccaf0e9`. Kiểm thử dựa trên `api_specification.md` và các yêu cầu FR, SEC trong `README.md` của SUT.

[Kho bài làm công khai](https://github.com/nhaajtdajt/eshop-hw06-api-testing)

| Pool | Phạm vi | Endpoint chính |
|---|---|---|
| A | FR-05/06 · Tìm kiếm và chi tiết sản phẩm | `GET /api/products?search=`, `GET /api/products/:id` |
| B | FR-07 · Giỏ hàng | `GET /api/cart`, `POST /api/cart` |
| C | FR-19 · Quản lý người dùng | `GET /api/admin/users`, `DELETE /api/admin/users/:id` |

## Kết quả chạy ban đầu với 105 ca AI

| Pool | AI tạo | Sinh viên tự bổ sung đã ghi nhận | Đã chạy | Pass | Fail | Sai lệch chức năng có bằng chứng |
|---|---:|---:|---:|---:|---:|---:|
| A | 35 | 0 | 35 | 27 | 8 | 1 |
| B | 35 | 0 | 35 | 15 | 20 | 2 |
| C | 35 | 0 | 35 | 29 | 6 | 0 |
| **Tổng** | **105** | **0** | **105** | **71** | **34** | **3** |

Phạm vi gồm 3 nhóm API theo đề, với 6 HTTP method/path được kiểm tra trực tiếp.

Newman chạy trên `http://localhost:3000` với Express và cơ sở dữ liệu SQLite riêng của đúng commit. Báo cáo ghi nhận 141/141 request có `X-Student-Id: 23120231` và 0 request khởi tạo bị lỗi. Ba sai lệch chức năng đã được đăng trên GitHub Issues. Các ca fail dựa trên giả định về mã lỗi vẫn cần người làm bài rà soát. [GitHub Issues](https://github.com/nhaajtdajt/eshop-hw06-api-testing/issues)

## Kết quả sau đối chiếu và bổ sung ca

| Pool | Ca AI | Ca bổ sung | Pass | Fail | Quan sát |
|---|---:|---:|---:|---:|---:|
| A | 35 | 5 | 36 | 4 | 0 |
| B | 35 | 5 | 18 | 11 | 11 |
| C | 35 | 5 | 40 | 0 | 0 |
| **Tổng** | **105** | **15** | **94** | **15** | **11** |

Bảng tổng hợp 120 ca lấy dữ liệu từ hai lượt Newman. Lượt đối chiếu thực thi 15 ca bổ sung và chạy lại 12 ca A/C với kỳ vọng mới, có 103/103 request mang MSSV. 11 ca B được ghi là quan sát từ lượt ban đầu vì API §4.2 thiếu hợp đồng phản hồi lỗi. Mười phiên bản ca bổ sung có chỉnh sửa cùng AI cần sinh viên xác nhận. B-ST-01 phát hiện checkout xong mà giỏ còn hàng và được ghi là bug thứ tư. [Báo cáo lượt đối chiếu](evidence/student-recheck/report.html) · [GitHub Issue #4](https://github.com/nhaajtdajt/eshop-hw06-api-testing/issues/4)

- [Báo cáo chính](docs/report.md)
- [Báo cáo HTML từ lượt chạy Newman](evidence/newman-full/report.html)
- [Ảnh Postman Console xác minh header MSSV](evidence/screenshots/Postman-Console-X-Student-Id.jpg)
- [Báo cáo bug](docs/bug-report.md)
- [Báo cáo CI/CD](docs/cicd.md)
- [Các mục sinh viên cần hoàn tất](docs/student-work.md)

## Chạy lại bằng Newman

Cần Git, Node.js 22 và EShop ở đúng commit. Mặc định `scripts/run.mjs` tìm repo ở `../eshop-sut`. Nếu để repo ở chỗ khác, truyền `--sut <đường-dẫn>`. Runner tạo SQLite mới trong `.runtime/` và dùng dữ liệu giả của bài.

```powershell
npm.cmd ci
node scripts/build.mjs
node scripts/run.mjs --engine newman --profile full
node scripts/run.mjs --engine newman --profile student-review
```

Kết quả được ghi vào `evidence/newman-full/`. Bộ kiểm tra đầy đủ có thể trả exit code 1 khi phát hiện sai lệch so với kỳ vọng. Mở `report.html` để xem ca nào fail. Dùng `--profile ci` để chạy các ca hồi quy đã chọn và `--negative-control` để kiểm tra pipeline bắt đúng một ca fail.

## Tự đánh giá

| Tiêu chí | Điểm tối đa | Sinh viên tự chấm |
|---|---:|---|
| API 1 · Pool A · Toàn bộ quy trình | 30 | Chờ sinh viên xác nhận phiên bản ca đã chỉnh |
| API 2 · Pool B · Toàn bộ quy trình | 30 | Chờ sinh viên xác nhận phiên bản ca đã chỉnh |
| API 3 · Pool C · Toàn bộ quy trình | 30 | Chờ sinh viên xác nhận phiên bản ca đã chỉnh |
| Thiết kế bộ sinh test | 10 | Đã kèm sơ đồ và pseudocode |
| **Tổng** | **100** | **Chưa xác nhận** |
