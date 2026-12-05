# Báo cáo CI/CD · HW06

Workflow `.github/workflows/api-tests.yml` chạy trên Ubuntu và Node.js 22. Mỗi job checkout đúng commit của SUT, cài Newman, tạo SQLite riêng, chạy collection rồi lưu HTML, JSON đã lọc và log request thành artifact. Profile đầy đủ có thể được chạy qua `workflow_dispatch`. Trình chạy dùng pipeline exit code để báo lỗi assertion.

| Lượt | Thiết kế | Kiểm chứng nội bộ | GitHub Actions |
|---|---|---|---|
| Baseline | 28 ca hồi quy thuộc đủ sáu endpoint chính | 28 pass, 0 fail | Chờ push và lấy URL |
| Negative control | Cùng 28 ca. Đổi đúng assertion mã HTTP của A-01 sang 299 ở commit kiểm chứng | 27 pass, A-01 fail | Chờ push và lấy URL |
| Full contract | 105 ca gồm các kiểm tra làm lộ sai lệch và các oracle cần duyệt | 71 pass, 34 fail | Chờ chạy Newman |

Hai lượt đầu đã được chạy qua luồng HTTP nội bộ. Xem `evidence/stream-ci/` và `evidence/stream-ci-negative/`. Header được thêm bằng collection pre-request script cho mọi request. Bản ZIP nộp cần URL của hai run và ảnh chụp màn hình GitHub Actions. Chụp mỗi run tại trang Summary để thấy tên workflow, kết luận, commit và job.

Chế độ baseline chọn ca hồi quy có oracle ổn định trên commit EShop được giao. Lượt full giữ các assertion hợp đồng để thể hiện lỗi của SUT. Commit negative control phục vụ kiểm tra pipeline và tách khỏi nhánh chính.
