# Báo cáo CI/CD · HW06

Workflow `.github/workflows/api-tests.yml` chạy trên Ubuntu và Node.js 22. Mỗi job checkout đúng commit của SUT, cài Newman, tạo SQLite riêng, chạy collection rồi lưu HTML, JSON đã lọc và log request thành artifact. Profile đầy đủ có thể được chạy qua `workflow_dispatch`. Trình chạy dùng pipeline exit code để báo lỗi assertion.

| Lượt | Thiết kế | Kết quả Newman | GitHub Actions |
|---|---|---|---|
| Baseline | 28 ca hồi quy thuộc đủ sáu endpoint chính | 28 pass, 0 fail | [Success · ci-pass](https://github.com/nhaajtdajt/eshop-hw06-api-testing/actions/runs/47506166431) |
| Negative control | Cùng 28 ca. Đổi đúng assertion mã HTTP của A-01 sang 299 | 27 pass, A-01 fail | [Failure · ci-fail](https://github.com/nhaajtdajt/eshop-hw06-api-testing/actions/runs/47506166677) |
| Full contract | 105 ca gồm các kiểm tra làm lộ sai lệch và các oracle cần duyệt | 71 pass, 34 fail | Lượt đầy đủ chạy cục bộ |

Hai lượt GitHub Actions chạy ngày 05/12/2026. Artifact Newman của mỗi lượt ghi 39/39 request có `X-Student-Id: 23120231`. Baseline trả exit code `0`. Negative control trả exit code `1` và chỉ A-01 fail do kỳ vọng HTTP 299. Hai lượt Newman cục bộ cho cùng kết quả.

Chế độ baseline chọn ca hồi quy có oracle ổn định trên commit EShop được giao. Lượt full giữ các assertion hợp đồng để thể hiện lỗi của SUT. Commit negative control phục vụ kiểm tra pipeline và tách khỏi nhánh chính.

Commit công khai là [87a2ec6 trên ci-pass](https://github.com/nhaajtdajt/eshop-hw06-api-testing/commit/87a2ec6c60a8c6741ffd3085b72143ef1aaff059) và [a49ea36 trên ci-fail](https://github.com/nhaajtdajt/eshop-hw06-api-testing/commit/a49ea3640cbd1b07c5d914e142157f0754237982). Nhánh thứ hai chỉ thêm marker `.github/ci-negative-control` để workflow thay đổi đúng một assertion. Hai commit tương ứng trong bundle cục bộ là `1e76e81` và `b44ea13`.

- [Ảnh trang Actions ci-pass](../evidence/github/actions-ci-pass.png) · [Báo cáo Newman của ci-pass](../evidence/github/newman-ci-pass/baseline/report.html)
- [Ảnh trang Actions ci-fail](../evidence/github/actions-ci-fail.png) · [Báo cáo Newman của ci-fail](../evidence/github/newman-ci-fail/baseline/report.html)
