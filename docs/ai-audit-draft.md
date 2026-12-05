# AI Audit Report · HW06

**Trương Nhật Đạt · 23120231 · 05/12/2026 · ChatGPT/Codex**

I use AI tools for the following tasks.

| Tương tác | Input | Output và chỗ kiểm tra |
|---|---|---|
| Đọc đề | Yêu cầu đọc kỹ đề HW06 trước khi nhận phân công | Tóm tắt phạm vi, hồ sơ nộp, yêu cầu review và thiết kế sơ đồ |
| Thiết kế ba nhóm test | Phân công số 5, đặc tả EShop và yêu cầu của đề | 105 ca, request và assertion trong `postman/cases.json` và workbook |
| Thực thi và đối chiếu | Cùng yêu cầu triển khai. Cấu hình backend đúng commit và dữ liệu giả | Collection, runner và kết quả thực thu trong `evidence/` |
| Soạn hồ sơ | Cùng yêu cầu triển khai và dùng mẫu của môn | Báo cáo, Excel, dự thảo AI Critique, AI-02 và AI-03 |
| Rà soát lần hai và chạy Newman | Yêu cầu kiểm tra ZIP, đối chiếu đề và thư mục template, hoàn tất phần còn thiếu | Kết quả Newman trên localhost, ảnh quan sát phản hồi và cập nhật báo cáo, Excel, biểu mẫu |

Các đầu vào được ghi trong log riêng của hồ sơ. Các dòng thiết kế, thực thi và soạn hồ sơ là công việc tách ra trong cùng một yêu cầu. Giờ chính xác của từng tin nhắn cần đối chiếu với lịch sử chat. Ba lượt Newman ngày 05/12/2026 bắt đầu lúc 16:39:31, 16:39:47 và 16:39:51 (UTC+7), theo `results.json` của từng lượt.

## Đối chiếu đã gợi ý bởi AI

- **A-11 · INVALID.** Giả định truy vấn trống phải trả lỗi thiếu căn cứ. Đổi sang kiểm tra hành vi bỏ lọc như giả định tương thích.
- **A-24 · INCOMPLETE.** Đề mục detail thiếu mã lỗi chính xác. Ghi lớp kết quả 4xx là oracle đề xuất và giữ quan sát thực tế riêng.
- **B-04 · INCOMPLETE.** HTTP 200 chưa chứng minh giỏ gộp dòng. Bổ sung GET và so sánh số dòng, số lượng đã cộng.
- **C-13 · INVALID.** Cho phép trường mật khẩu nếu đã băm trái FR-19. Assertion sửa thành loại trừ trường chứa mật khẩu hoặc thông tin khôi phục.

Workbook sheet **AI Review** giữ một dòng mỗi ca với cột phán quyết của AI, lý do, cách chỉnh và cột riêng cho sinh viên. Cột sinh viên đang để trống. Bằng chứng chạy được tạo bởi chương trình kiểm thử đi qua backend EShop. Dữ liệu trong báo cáo loại bỏ token và mật khẩu của fixture.
