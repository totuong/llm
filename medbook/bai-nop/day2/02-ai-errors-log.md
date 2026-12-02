# Nhật ký Rà soát Lỗi & Sai lệch của Đặc tả AI (AI Errors Log)
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

> **Tài liệu:** `bai-nop/day2/02-ai-errors-log.md`  
> **Người thực hiện:** Requirement Reviewer  
> **Đối tượng rà soát:** `specs/001-waiting-list/spec.md`  
> **Tài liệu đối chiếu:** `context/boi-canh-chung/` (đặc biệt `02-quy-tac-nghiep-vu.md`, `08-khoang-trong.md`, `04-du-lieu.md`)  
> **Mục đích:** Ghi nhận bằng chứng thực tế về các điểm AI viết SAI, THIẾU hoặc HIỂU NHẦM so với hệ thống hiện hữu để làm bằng chứng đánh giá năng lực AI ở Day 4.

---

## 1. Đánh giá Cấu trúc User Stories & Tiêu chí Chấp nhận (AC)

### 1.1 Cấu trúc Role / Action / Benefit
- **User Story 1 (P1)**: *Tự động đề xuất slot trống* — **Thiếu chuẩn**. AI mô tả dưới dạng một đoạn văn chức năng của hệ thống (`System Flow`), chưa tách rõ format chuẩn `As a [Role], I want [Action], So that [Benefit]`. Cần định danh rõ Actor ở đây là ai (Hệ thống chạy thay cho Nhân viên điều phối).
- **User Story 2 (P1)**: *Bệnh nhân tiếp nhận và phản hồi* — **Đạt**. Có đầy đủ vai trò bệnh nhân, hành động (xem, chấp nhận, từ chối), và lợi ích (kịp thời khám bệnh, nhường cơ hội).
- **User Story 3 (P2)**: *Xử lý đề xuất quá hạn* — **Thiếu chuẩn**. Tương tự Story 1, AI viết theo góc nhìn tiến trình hệ thống (`System Sweeper`) thay vì đóng vai Quản lý phòng khám muốn tối ưu hóa tỷ lệ lấp đầy slot.
- **User Story 4 (P2)**: *Quản lý và tiếp nhận bệnh nhân vào danh sách chờ* — **Vi phạm nguyên tắc Single Persona**. AI ghép cả hành vi của `Staff` (tiếp nhận, gán ưu tiên) và `Patient` (tự xem, tự hủy yêu cầu chờ) vào chung một Story, gây khó khăn cho việc nghiệm thu độc lập.

### 1.2 Độ bao phủ Happy Path vs. Edge Cases
- **Happy Path**: Đã bao phủ các luồng chính: gửi đề xuất cho người ưu tiên cao nhất, bệnh nhân chấp nhận tạo lịch hẹn, bệnh nhân từ chối chuyển người tiếp theo, đề xuất hết hạn được quét tự động, nhân viên thêm người vào hàng chờ.
- **Edge Cases**:
  - Đã có kịch bản cho: hàng chờ rỗng, tất cả từ chối/hết hạn, ứng viên trùng lịch khám, tranh chấp race condition khi chấp nhận đúng lúc hết hạn.
  - **Còn thiếu**:
    - Chưa có Acceptance Scenario cụ thể cho trường hợp slot bị hủy có giờ khám quá gấp (< 30 phút lead time) thì hành vi ra sao trong Story 1.
    - Chưa có Acceptance Scenario cho việc ngăn chặn 1 bệnh nhân nhận cùng lúc 2 đề xuất pending cho 2 slot khác nhau.
    - Chưa có kịch bản xử lý khi nhân viên chủ động xóa/hủy slot trong khi đề xuất đang gửi cho bệnh nhân.

---

## 2. Bảng Chi tiết Lỗi, Sai lệch và Điểm Thiếu so với Hiện trạng

| STT | Mã Lỗi | Loại | Vấn đề trong Spec (`spec.md`) | Đối chiếu Hiện trạng (`boi-canh-chung`) & Vì sao sai | Mức độ | Đã sửa chưa |
| :---: | :---: | :---: | --- | --- | :---: | :---: |
| 1 | **ERR-01** | **Sai lệch nhận thức** | AI coi việc "kiểm tra bệnh nhân không bị trùng lịch khám" là một quy tắc kế thừa sẵn có từ hệ thống cũ (`FR-005`, US1 Scenario 3). | **HT-GAP-03**: Hệ thống MedBook hiện tại **hoàn toàn không có luật hay ràng buộc chống đặt trùng giờ** (đặt được 2 lịch cùng khung giờ ở 2 bác sĩ khác nhau). Đây là **LUẬT HOÀN TOÀN MỚI** riêng cho Offer Engine, không được giả định là có sẵn logic/hàm cũ để tái sử dụng. | **Cao** (High) | **Đã sửa (Accepted)** |
| 2 | **ERR-02** | **Thiếu sót kỹ thuật** | Quy định thời hạn `OFFER_TTL_MINUTES=15` và Lead time 30 phút (`FR-006`, `FR-012`), nhưng không đề cập đến chuẩn múi giờ khi so khớp thời gian. | **HT-GAP-23**: PostgreSQL và server Node chạy múi giờ **UTC**, trong khi `slots.date` và `start_time` là giờ địa phương (Việt Nam UTC+7) không kèm múi giờ. Nếu so sánh trực tiếp `date + start_time - now()` mà không xử lý múi giờ sẽ bị lệch 7 tiếng, khiến mọi slot trong ngày bị coi là quá hạn! | **Cao** (High) | **Đã sửa (Accepted)** |
| 3 | **ERR-03** | **Rủi ro kiến trúc** | Spec đề cập đến việc "chuyển slot sang trạng thái giữ chỗ tạm thời" (`US1 Scenario 1`, `FR-006`). | **HT-ENT-05 & HT-BR-05**: Bảng `slots` hiện tại chỉ có ràng buộc CHECK `status in ('available', 'booked')`. Nếu AI tự tiện đổi `slots.status = 'offered'`, 16 endpoint cũ và 14 test tích hợp (vốn chỉ hiểu 2 trạng thái) sẽ gãy ngay lập tức, vi phạm Nguyên tắc I của Constitution. Việc giữ chỗ phải quản lý qua bảng `offers` hoặc phải có giải pháp tương thích ngược. | **Cao** (High) | **Đã sửa (Accepted)** |
| 4 | **ERR-04** | **Lỗi thiết kế Spec** | User Story 4 ghép 2 Persona (`Staff` và `Patient`) vào chung một câu chuyện người dùng. | Chuẩn Agile/Spec-Kit yêu cầu mỗi User Story phải phục vụ một Persona duy nhất để có thể phân rã task và kiểm thử độc lập. Nhân viên tiếp nhận là nghiệp vụ quản trị, bệnh nhân tự hủy yêu cầu là self-service của bệnh nhân. | **Trung bình** (Medium) | **Đã sửa (Accepted)** |
| 5 | **ERR-05** | **Thiếu chuẩn hình thức** | User Story 1 và User Story 3 viết theo văn phong mô tả tiến trình hệ thống, thiếu cấu trúc `As a... I want... So that...`. | Khó xác định rõ giá trị người dùng cuối nhận được và khó nghiệm thu theo góc độ tác nhân kinh doanh. | **Thấp** (Low) | **Đã sửa (Accepted)** |
| 6 | **ERR-06** | **Thiếu quy tắc nghiệp vụ** | Spec chưa quy định quyền hạn của `Staff` đối với các đề xuất (Offers) của bệnh nhân (`FR-007`, `FR-013`). | **HT-BR-03 & HT-GAP-12**: Hiện tại Staff có quyền hủy lịch của bất kỳ ai. Vậy với Offer, Staff có quyền bấm "Từ chối" hoặc "Chấp nhận" hộ bệnh nhân (khi bệnh nhân gọi điện lên quầy) không? Spec đang mặc định chỉ có Patient tự thao tác. | **Trung bình** (Medium) | **Đã sửa (Accepted)** |
| 7 | **ERR-07** | **Thiếu tiêu chí chấp nhận** | `FR-012` quy định Lead time 30 phút, nhưng trong User Story 1 không có Acceptance Criteria (AC) nào kiểm thử kịch bản này. | Theo Nguyên tắc VIII của Constitution (Kiểm thử suy từ AC): Mọi Functional Requirement phải được kiểm chứng bằng ít nhất 1 kịch bản AC rõ ràng. | **Trung bình** (Medium) | **Đã sửa (Accepted)** |
| 8 | **ERR-08** | **Thiếu ràng buộc đồng thời** | Phần Edge Cases có ghi *"một bệnh nhân không được nhận nhiều hơn 1 đề xuất pending"*, nhưng không có trong Functional Requirements và không có AC Given-When-Then. | Nếu 2 slot trống xuất hiện cùng lúc, thuật toán có thể gửi 2 offer cho cùng một bệnh nhân ưu tiên cao nhất, dẫn đến việc bệnh nhân chiếm giữ cả 2 slot và gây nghẽn hàng chờ cho người khác. | **Trung bình** (Medium) | **Đã sửa (Accepted)** |
| 9 | **ERR-09** | **Nhầm lẫn vai trò (Ghost Actor)** | Yêu cầu thô ban đầu có nhắc đến việc "thông báo cho bác sĩ". Spec đã lược bỏ nhưng chưa nêu rõ lý do trong Assumptions. | **HT-GAP-21**: Bác sĩ trong MedBook không có tài khoản đăng nhập (`users` chỉ có role patient/staff, không liên kết doctors). Spec cần khẳng định rõ trong Assumptions là Bác sĩ không tham gia vào luồng tương tác này. | **Thấp** (Low) | **Đã sửa (Accepted)** |

---

## 3. Kết luận của Requirement Reviewer

### 3.1 Điểm mạnh của bản Spec AI đã sinh
- Bám sát yêu cầu nghiệp vụ cốt lõi: Đã có đủ các User Stories, cơ chế ưu tiên y tế 3 mức, thuật toán sắp xếp tất định (không random), và xử lý phản hồi trong 15 phút.
- Đã giải quyết triệt để 10 câu hỏi clarify mà không còn để lại placeholder mơ hồ nào.
- Đã có nhận thức ban đầu về xử lý đồng thời, khóa dòng và transaction theo Constitution.

### 3.2 Tình trạng khắc phục ở Bước 7
1. **Làm rõ ranh giới giữa hệ thống cũ và luật mới**: Đã bổ sung tuyên bố rõ ràng quy tắc chống trùng giờ là logic mới độc lập của Waiting List, không dựa vào hạ tầng hiện có (`HT-GAP-03`).
2. **Xử lý rủi ro Múi giờ (`HT-GAP-23`)**: Đã chuẩn hóa quy ước múi giờ (quy đổi thống nhất theo múi giờ địa phương UTC+7 của phòng khám) trong Assumptions và yêu cầu chức năng.
3. **Bảo toàn trạng thái `slots.status`**: Đã làm rõ bảng `slots` giữ nguyên 2 trạng thái (`available`, `booked`), việc giữ chỗ tạm thời do bảng `offers` đảm trách để bảo toàn hợp đồng API cũ.
4. **Chuẩn hóa User Stories**: Đã chuẩn hóa toàn bộ User Stories theo mẫu `As a... I want... So that...` và tách riêng Story 4 (Staff) và Story 5 (Patient).
5. **Bổ sung các AC còn thiếu**: Đã bổ sung AC cho Lead time < 30 phút và AC ngăn chặn 1 bệnh nhân nhận cùng lúc 2 offer pending.
6. **Xác định ranh giới quyền hạn Staff**: Đánh dấu `[NEEDS CLARIFICATION]` đối với tính năng nhân viên thao tác offer hộ bệnh nhân do chưa có quyết định từ stakeholder.
