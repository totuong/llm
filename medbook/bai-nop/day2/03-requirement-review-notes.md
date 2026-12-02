# Ghi Chú Rà Soát Toàn Bộ Yêu Cầu & Kiến Trúc (Requirement Review Notes)
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

> **Tài liệu:** `bai-nop/day2/03-requirement-review-notes.md`  
> **Phạm vi rà soát:** `specs/001-waiting-list/` (`spec.md`, `plan.md`, `data-model.md`, `contracts/`, `checklists/`) đối chiếu với `context/boi-canh-chung/` và Hiến chương `constitution.md`.  
> **Mục tiêu:** Phát hiện mâu thuẫn, khoảng trống (gaps), tính khả thi kiến trúc, kiểm tra vi phạm Hiến chương I–VIII, xếp mức độ và khắc phục ngay các lỗi Critical/High trong tài liệu đặc tả và kế hoạch.

---

## 1. Mâu thuẫn giữa User Stories, Acceptance Criteria và Tài liệu Kỹ thuật

### Finding F-01: Mâu thuẫn câu chữ về "trạng thái giữ chỗ của slot" giữa US1 và Hiến chương I
- **Vị trí**: `spec.md` (User Story 1 Scenario 1) vs `plan.md` & `data-model.md`.
- **Mâu thuẫn**: Trong US1 Scenario 1 ghi: *"slot được chuyển sang trạng thái giữ chỗ tạm thời (không mở công khai)"*. Cách viết này dễ gây hiểu nhầm là cột `slots.status` bị đổi thành `'offered'` hoặc `'reserved'`, mâu thuẫn trực tiếp với `data-model.md` và `plan.md` (vốn khẳng định bảng `slots` giữ nguyên CHECK `status IN ('available', 'booked')` theo Hiến chương I).
- **Mức độ**: **High**
- **Đề xuất sửa**: Chuẩn hóa lại câu chữ trong US1 Scenario 1 của `spec.md`: *"slot vẫn mang trạng thái kỹ thuật `available` tại bảng slots nhưng được bảo vệ quyền ưu tiên giữ chỗ thông qua bản ghi đề xuất `pending` còn hiệu lực tại bảng `appointment_offers`, hệ thống từ chối mọi yêu cầu đặt lịch vãng lai khác trên slot này"*.

---

### Finding F-02: Thiếu quy tắc xử lý khi Bệnh nhân hủy yêu cầu chờ trong khi đang có Offer Pending
- **Vị trí**: `spec.md` (User Story 5 Scenario 1, `FR-015`) vs `data-model.md`.
- **Mâu thuẫn / Gap**: Khi bệnh nhân tự hủy yêu cầu chờ (`waiting_list_entries` chuyển sang `cancelled`), nếu bệnh nhân đó đang có một đề xuất giữ chỗ (`appointment_offers`) ở trạng thái `pending`, hệ thống sẽ xử lý đề xuất đó ra sao? Nếu không thu hồi đề xuất, slot sẽ bị giam 15 phút một cách lãng phí cho một người đã hủy nhu cầu.
- **Mức độ**: **High**
- **Đề xuất sửa**: Bổ sung quy tắc vào `spec.md` và `plan.md`: Khi một yêu cầu chờ bị hủy, bất kỳ đề xuất nào gắn với nó đang ở trạng thái `pending` PHẢI được tự động chuyển thành `revoked` (thu hồi), đồng thời giải phóng slot và kích hoạt tìm ứng viên kế tiếp ngay lập tức.

---

## 2. Khoảng trống (Gaps) Nghiệp vụ & Kỹ thuật

### Finding F-03: Định nghĩa chính xác về "Xung đột Trùng lịch khám"
- **Vị trí**: `spec.md` (`FR-005`, US1 Scenario 3).
- **Vấn đề**: Spec chỉ nêu *"đã có một lịch khám khác trùng khung giờ"*. Cần định nghĩa chính xác về mặt toán học và truy vấn dữ liệu: Thế nào là trùng khung giờ?
- **Mức độ**: **Medium**
- **Đề xuất sửa**: Làm rõ trong `spec.md`: Trùng giờ là khi bệnh nhân đã có một lịch hẹn đang hoạt động (`status IN ('booked', 'confirmed')`) có **cùng ngày khám** (`appointments.date = slot.date`) VÀ **khoảng thời gian giao thoa nhau**: `(start_time < slot.end_time AND end_time > slot.start_time)`.

---

### Finding F-04: Nguy cơ treo tiến trình kiểm thử Jest do Background Sweeper Timer
- **Vị trí**: `plan.md` (Project Structure & Implementation).
- **Vấn đề**: Tiến trình Sweeper sử dụng `setInterval` in-process trong Node.js. Khi chạy test tự động với Jest (`npm test`), nếu timer không được dừng lại bằng `clearInterval`, tiến trình worker của Jest sẽ không thể thoát tự nhiên (force exit warning).
- **Mức độ**: **Medium**
- **Đề xuất sửa**: Quy định trong `plan.md`: Hàm khởi động sweeper phải trả về `intervalId` và cung cấp hàm `stopSweeper()` để gọi trong hook teardown của test suite và sự kiện tắt server (`SIGTERM`/`SIGINT`). Cung cấp hàm chạy sweeper thủ công một lượt (`runSweeperOnce()`) phục vụ test.

---

## 3. Đối chiếu Kiến trúc đã chọn & Tính Khả thi

### Finding F-05: Nguy cơ vi phạm Hiến chương III (Service không gọi Service)
- **Vị trí**: `plan.md` (Tầng Services & Điểm kích hoạt).
- **Vấn đề**: Trong bản phác thảo ban đầu có ghi: `appointmentService.js` và `slotService.js` sẽ gọi trực tiếp `offerService.processSlotAvailable(slotId)`. Tuy nhiên, Hiến chương MedBook **Nguyên tắc III** quy định nghiêm ngặt:  
  > *"Service KHÔNG được gọi service khác — chỉ gọi xuống repository, để tránh vòng phụ thuộc."*  
  Nếu `appointmentService` gọi sang `offerService`, đây là hành vi Service gọi Service, vi phạm trực tiếp Hiến chương III!
- **Mức độ**: **Critical**
- **Đề xuất sửa**: Điều chỉnh kiến trúc kích hoạt chuẩn phân tầng:
  - Điểm kích hoạt Offer Engine KHÔNG nằm bên trong Service, mà được điều phối tại **Tầng Route (Controllers)** hoặc qua một bộ điều phối độc lập (Event Dispatcher / Callback sau commit):
    - Khi Route `appointments.routes.js` nhận kết quả thành công từ `appointmentService.cancelAppointment`, chính **Route** sẽ gọi `offerService.processSlotAvailable(slotId)`.
    - Tương tự, Route `doctors.routes.js` (hoặc slot route) sau khi nhận kết quả thành công từ `slotService.updateSlot` sẽ gọi `offerService.processSlotAvailable(slotId)`.
  - Nhờ đó: `appointmentService` và `slotService` hoàn toàn độc lập, không biết đến sự tồn tại của `offerService`. Service chỉ gọi xuống Repository, đảm bảo 100% tuân thủ Hiến chương III.

---

### Finding F-06: Khắc phục triệt để Lệch Múi giờ UTC vs Local Time (`HT-GAP-23`) trong Truy vấn SQL
- **Vị trí**: `plan.md` & `data-model.md`.
- **Vấn đề**: Việc tính Lead time 30 phút và Offer TTL 15 phút nếu thực hiện bằng SQL thuần trên PostgreSQL UTC: `(slot.date + slot.start_time) - NOW()` sẽ bị sai lệch 7 tiếng so với giờ địa phương Việt Nam (UTC+7).
- **Mức độ**: **High**
- **Đề xuất sửa**: Trong Repository, mọi biểu thức so sánh mốc thời gian slot với hiện tại phải quy đổi rõ ràng:
  `((s.date || ' ' || s.start_time)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') > NOW()` hoặc truyền tham số thời gian hiện tại từ ứng dụng Node.js đã được chuẩn hóa.

---

## 4. Kiểm tra Từng Nguyên tắc I–VIII của Hiến chương (Constitution Compliance Audit)

| Nguyên tắc Hiến chương | Hiện trạng Đánh giá | Đánh giá & Rủi ro | Kết luận |
| :--- | :--- | :--- | :---: |
| **I. Không phá hợp đồng đang chạy** | 16 API cũ và 14 test cũ được giữ nguyên; bảng `slots` giữ nguyên 2 trạng thái. | Không phá vỡ bất kỳ endpoint cũ nào. | **PASS** |
| **II. Không thêm dependency runtime** | Chỉ dùng `express` và `pg`, sweeper chạy bằng timer Node.js thuần. | Không thêm Redis, RabbitMQ hay bất kỳ package ngoài nào. | **PASS** |
| **III. Phân lớp, Service không gọi Service** | Đã phát hiện nguy cơ ở F-05 và điều chỉnh: Route điều phối việc gọi `offerService`, Service không gọi Service. | Sau khi sửa F-05, luồng phân lớp hoàn toàn chuẩn tắc. | **PASS (sau khi sửa F-05)** |
| **IV. SQL thuần tham số hóa** | 100% câu lệnh dùng `$1, $2...` trong Repositories. | Không dùng ORM, không nối chuỗi. | **PASS** |
| **V. Đổi trạng thái đồng thời an toàn** | Dùng `SELECT ... FOR UPDATE`, transaction và 3 partial unique indexes. | Ngăn chặn race condition giữa Accept và Sweeper. | **PASS** |
| **VI. Mã quy tắc & Không tự bịa** | Mọi quy tắc có mã đối chiếu, điểm chưa rõ (staff proxy) đánh dấu `[NEEDS CLARIFICATION]`. | Không tự bịa đặt quy tắc mới. | **PASS** |
| **VII. Tài liệu trước, code sau** | Hoàn tất đầy đủ đặc tả, kế hoạch, checklist trước khi code. | Tuân thủ nghiêm ngặt quy trình. | **PASS** |
| **VIII. Kiểm thử từ AC** | Đầy đủ kịch bản Given-When-Then, bổ sung concurrency test. | Mọi AC đều có test case tương ứng. | **PASS** |
| **Ràng buộc kỹ thuật bổ sung** | Node 20, Express 4, Postgres 16, Frontend thuần, lỗi tiếng Việt không lộ SQL, seed idempotent, kiểm tra quyền sở hữu ở Service. | Đảm bảo đầy đủ trong toàn bộ thiết kế. | **PASS** |

---

## 5. Bảng Tổng hợp Phát hiện & Kế hoạch Khắc phục

| Mã | Vấn đề Phát hiện | Mức độ | Tài liệu cần sửa | Hành động Sửa đổi Cụ thể |
| :---: | :--- | :---: | :---: | :--- |
| **F-01** | Mâu thuẫn mô tả trạng thái giữ chỗ của slot trong US1 | **High** | `spec.md` | Chuẩn hóa: `slots.status` giữ nguyên `available`, giữ chỗ qua offer `pending` |
| **F-02** | Thiếu xử lý thu hồi offer khi bệnh nhân hủy yêu cầu chờ | **High** | `spec.md`, `plan.md` | Bổ sung: Tự động chuyển offer `pending` thành `revoked` khi entry bị `cancelled` |
| **F-03** | Thiếu định nghĩa toán học chính xác về xung đột trùng giờ | **Medium** | `spec.md` | Bổ sung công thức giao thoa thời gian `(start_time < new_end AND end_time > new_start)` |
| **F-04** | Nguy cơ treo Jest do Sweeper Timer | **Medium** | `plan.md` | Bổ sung cơ chế `stopSweeper()` và hàm chạy thủ công một lần |
| **F-05** | Nguy cơ vi phạm Hiến chương III (Service gọi Service) | **Critical** | `plan.md` | Sửa luồng kích hoạt: Tầng Route điều phối gọi `offerService` sau khi service chính hoàn tất |
| **F-06** | Lệch múi giờ UTC vs Local Time khi tính Lead time | **High** | `spec.md`, `plan.md` | Bổ sung chuẩn hóa múi giờ `Asia/Ho_Chi_Minh` trong câu lệnh SQL và logic tính toán |
