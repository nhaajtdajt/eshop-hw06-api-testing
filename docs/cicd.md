# Báo cáo CI/CD · HW06

Workflow `.github/workflows/api-tests.yml` chạy trên Ubuntu và Node.js 22. Mỗi job checkout đúng commit của SUT, cài Newman, tạo SQLite riêng, chạy collection rồi lưu HTML, JSON đã lọc và log request thành artifact. Profile đầy đủ có thể được chạy qua `workflow_dispatch`. Trình chạy dùng pipeline exit code để báo lỗi assertion.

| Lượt | Thiết kế | Newman trên localhost | GitHub Actions |
|---|---|---|---|
| Baseline | 28 ca hồi quy thuộc đủ sáu endpoint chính | 28 pass, 0 fail | Chờ push và lấy URL |
| Negative control | Cùng 28 ca. Đổi đúng assertion mã HTTP của A-01 sang 299 ở commit kiểm chứng | 27 pass, A-01 fail | Chờ push và lấy URL |
| Full contract | 105 ca gồm các kiểm tra làm lộ sai lệch và các oracle cần duyệt | 71 pass, 34 fail | Có thể chạy theo yêu cầu |

Hai lượt đầu đã được chạy qua Newman tại `http://localhost:3000`. Xem [lượt baseline](../evidence/newman-ci/report.html) và [lượt có một ca fail](../evidence/newman-ci-negative/report.html). 39/39 request trong mỗi lượt có `X-Student-Id: 23120231`. Baseline trả exit code `0`. Negative control trả exit code `1` và chỉ A-01 fail do kỳ vọng HTTP 299. Hồ sơ nộp còn cần URL và ảnh của hai run trên GitHub Actions.

Chế độ baseline chọn ca hồi quy có oracle ổn định trên commit EShop được giao. Lượt full giữ các assertion hợp đồng để thể hiện lỗi của SUT. Commit negative control phục vụ kiểm tra pipeline và tách khỏi nhánh chính.

Commit mẫu trong Git bundle là `1e76e81` trên `ci-pass` và `b44ea13` trên `ci-fail`. Nhánh thứ hai chỉ thêm marker `.github/ci-negative-control` để workflow kiểm tra đúng một assertion fail.
