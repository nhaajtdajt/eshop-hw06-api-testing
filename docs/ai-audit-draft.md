# AI Audit Report · HW06

**Trương Nhật Đạt · 23120231 · 05/12/2026 · ChatGPT/Codex**

I use AI tools for the following tasks.

| Tương tác | Input | Output và chỗ kiểm tra |
|---|---|---|
| Đọc đề | Yêu cầu đọc kỹ đề HW06 trước khi nhận phân công | Tóm tắt phạm vi, hồ sơ nộp, yêu cầu review và thiết kế sơ đồ |
| Thiết kế ba nhóm test | Phân công số 5, đặc tả EShop và yêu cầu của đề | 105 ca, request và assertion trong `postman/cases.json` và workbook |
| Thực thi và đối chiếu | Cùng yêu cầu triển khai. Cấu hình backend đúng commit và dữ liệu giả | Collection, runner và kết quả thực thu trong `evidence/` |
| Soạn hồ sơ | Cùng yêu cầu triển khai và dùng mẫu của môn | Báo cáo, Excel, dự thảo AI Critique, AI-02 và AI-03 |
| Rà soát lần hai và chạy Newman | Yêu cầu kiểm tra ZIP, đối chiếu đề và thư mục template, hoàn tất phần còn thiếu | Kết quả Newman trên localhost, ảnh Postman Console và cập nhật báo cáo, Excel, biểu mẫu |
| Công khai và kiểm tra GitHub | Xác nhận công khai repo, chạy hai lượt Actions, đăng ba bug và bổ sung bằng chứng vào ZIP | Repo công khai, hai lượt Actions, ba GitHub Issues, ảnh chụp và artifact Newman |

Nhật ký riêng của hồ sơ giữ nguyên văn các prompt và đầu ra. Theo lịch sử chat ngày 05/12/2026 (UTC+7), yêu cầu đọc đề gửi lúc 16:16:45, yêu cầu theo phân công lúc 16:24:10, lượt rà soát bắt đầu lúc 16:38:28 và lượt công khai repo bắt đầu lúc 16:48:05. Các mục thiết kế, thực thi ban đầu và soạn hồ sơ nằm trong cùng một yêu cầu. Ba lượt Newman cục bộ bắt đầu lúc 16:39:31, 16:39:47 và 16:39:51, theo `results.json`.

## Đối chiếu đã gợi ý bởi AI

- **A-11 · INVALID.** Giả định truy vấn trống phải trả lỗi thiếu căn cứ. Đổi sang kiểm tra hành vi bỏ lọc như giả định tương thích.
- **A-24 · INCOMPLETE.** Đề mục detail thiếu mã lỗi chính xác. Ghi lớp kết quả 4xx là oracle đề xuất và giữ quan sát thực tế riêng.
- **B-04 · INCOMPLETE.** HTTP 200 chưa chứng minh giỏ gộp dòng. Bổ sung GET và so sánh số dòng, số lượng đã cộng.
- **C-13 · INVALID.** Cho phép trường mật khẩu nếu đã băm trái FR-19. Assertion sửa thành loại trừ trường chứa mật khẩu hoặc thông tin khôi phục.

Workbook sheet **AI Review** lưu 105 phán quyết của sinh viên cùng lý do và cách chỉnh. Tổng gồm 70 `VALID`, 33 `INCOMPLETE` và 2 `INVALID`. **Oracle Decisions** ghi cách xử lý 23 kỳ vọng còn thiếu căn cứ. **Student Extensions** ghi rõ nguồn của phiên bản đã chạy, trong đó 10 phiên bản chỉnh cùng AI chờ sinh viên xác nhận. Bằng chứng chạy được tạo bởi chương trình kiểm thử đi qua backend EShop và loại bỏ token, mật khẩu fixture.
