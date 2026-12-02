# Báo Cáo Tổng Kết Ngày 2 (Day 2 Summary)
## Phần A: Yêu Cầu & Thiết Kế Kỹ Thuật (Chưa Viết Code) — MedBook Waiting List

> **Tài liệu:** `bai-nop/day2/README.md`  
> **Dự án:** MedBook — Quản lý Linh hoạt Danh sách Chờ (Waiting List)  
> **Quy trình áp dụng:** Spec-Driven Development (Spec-Kit)  
> **Trạng thái:** Hoàn tất 100% Phần A (Bước 1 → Bước 12). Sẵn sàng đóng băng `day2-frozen`.

---

## 1. Bảng Kiểm Tra Cuối Ngày (Checklist 7 Mục Đề Day 2)

| STT | Hạng mục Sản phẩm Đầu ra | Trạng thái | Dẫn chứng Tài liệu & Vị trí Minh chứng |
| :---: | :--- | :---: | :--- |
| **1** | **Hiến chương Dự án (Constitution v1.0.0)**<br/>Xác lập 8 nguyên tắc bất biến I–VIII và các ràng buộc kỹ thuật cố định. | ✅ | [constitution.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/.specify/memory/constitution.md)<br/>- Đủ 8 nguyên tắc cốt lõi I–VIII (bảo toàn 16 API & 14 test cũ, không thêm dependency ngoài `express`/`pg`, phân lớp nghiêm ngặt, SQL tham số hóa, an toàn đồng thời bằng transaction + khóa dòng).<br/>- Không còn placeholder; không chứa tham chiếu WB-2. |
| **2** | **Phân tích Yêu cầu Thô & Câu hỏi Clarification**<br/>Soi thấu yêu cầu ban đầu, tìm điểm mơ hồ, điểm thiếu, edge cases và câu hỏi stakeholder. | ✅ | [01-clarification-questions.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/bai-nop/day2/01-clarification-questions.md)<br/>- 4 phần đầy đủ: điều mơ hồ, điều còn thiếu, edge cases.<br/>- 9 câu hỏi then chốt (CQ-01 → CQ-09) có lý do, người trả lời và phương án mặc định đề xuất. |
| **3** | **Đặc tả Tính năng Hoàn thiện (Feature Specification)**<br/>Đặc tả chi tiết User Stories, Acceptance Criteria Given-When-Then và giải quyết làm rõ. | ✅ | [spec.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/spec.md)<br/>- 5 User Stories độc lập (US1: P1, US2: P1, US3: P2, US4: P2, US5: P3) với AC Given-When-Then cho cả Happy Path và Edge Cases.<br/>- Mục `## Clarifications (Session 2026-11-25)` mã hóa 10 quyết định của Human.<br/>- 18 Functional Requirements (FR-001 → FR-018) đã loại bỏ hết marker mơ hồ. |
| **4** | **Nhật ký Rà soát Lỗi AI (AI Errors Log)**<br/>Bằng chứng kiểm tra độc lập chỉ ra các điểm AI viết sai hoặc thiếu so với hệ thống hiện hữu. | ✅ | [02-ai-errors-log.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/bai-nop/day2/02-ai-errors-log.md)<br/>- Phát hiện 9 lỗi/sai lệch quan trọng đối chiếu với `context/boi-canh-chung` (`HT-GAP-03`, `HT-GAP-23`, `HT-GAP-21`, `HT-ENT-05`).<br/>- Toàn bộ 9 mục đã được gắn nhãn `Đã sửa (Accepted)` và đưa vào spec/plan. |
| **5** | **Kế hoạch Kỹ thuật & Bộ Tài liệu Thiết kế (`/speckit-plan`)**<br/>So sánh phương án kiến trúc, mô hình dữ liệu, hợp đồng API và kiểm tra Hiến chương. | ✅ | [plan.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/plan.md)<br/>- [research.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/research.md): Ma trận trọng số chọn Phương án B (In-process + Sweeper, DB là nguồn sự thật); loại bỏ A và C; nêu rõ điều kiện chuyển sang C.<br/>- [data-model.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/data-model.md): ERD, máy trạng thái, bảo toàn bảng `slots`, thiết lập 3 partial unique indexes phòng thủ cuối.<br/>- [waiting-list-api.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/contracts/waiting-list-api.md): Hợp đồng 8 endpoint API mới.<br/>- [quickstart.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/quickstart.md): Hướng dẫn chạy migration, seed và kịch bản test cURL. |
| **6** | **Bản Thiết kế Kiến trúc Đóng gói (Architecture Blueprint)**<br/>Tài liệu kiến trúc tổng hợp trực quan phục vụ phát triển và kiểm thử. | ✅ | [04-architecture-blueprint.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/bai-nop/day2/04-architecture-blueprint.md)<br/>- Sơ đồ kiến trúc Mermaid phân tầng chi tiết.<br/>- Danh sách 6 component thêm mới và 8 component sửa đổi kèm đường dẫn file.<br/>- Phân tích chi tiết 4 rủi ro tranh chấp đồng thời và chiến lược giảm thiểu. |
| **7** | **Checklist Chất lượng Yêu cầu & Ghi chú Rà soát Toàn diện**<br/>Bộ unit test cho yêu cầu và ghi chú thẩm định tính khả thi, khắc phục triệt để lỗi. | ✅ | [offer-engine.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/checklists/offer-engine.md) & [03-requirement-review-notes.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/bai-nop/day2/03-requirement-review-notes.md)<br/>- Checklist 26 mục (CHK001–CHK026) kiểm tra chất lượng yêu cầu ở 6 nhóm trọng tâm.<br/>- Ghi chú rà soát phát hiện 6 lỗi (F-01 → F-06), trong đó đã khắc phục ngay lỗi Critical F-05 (Route điều phối kích hoạt Offer Engine để đảm bảo Service không gọi Service theo Hiến chương III). |

---

## 2. Danh Sách Câu Hỏi Mở Còn Lại (Unresolved Open Questions)

Theo đúng nguyên tắc quản trị và hướng dẫn bài học, các điểm dưới đây là những câu hỏi mở về mặt chính sách vận hành hoặc yêu cầu mở rộng ngoài phạm vi đã chốt với Stakeholder. **Hệ thống ghi nhận và giữ nguyên trạng để xin ý kiến quyết định của Human ở Bước 17, KHÔNG tự ý trả lời hoặc bịa quy tắc:**

### Câu hỏi Mở 1 (Về Quyền hạn Thao tác của Nhân viên - `FR-016`)
> **Câu hỏi:** Liệu Nhân viên y tế (Staff) có được phép thực hiện thao tác "Chấp nhận" hoặc "Từ chối" đề xuất thay mặt cho bệnh nhân (ví dụ: trường hợp bệnh nhân cao tuổi không dùng smartphone và gọi điện thoại trực tiếp đến phòng khám nhờ xác nhận) hay không?
- **Ngữ cảnh:** Hiện tại `spec.md` và `contracts/` chỉ cho phép `patient` thao tác trên đề xuất của chính mình qua in-app polling (`POST /api/my-offers/:id/accept`). Trong khi đó, nhân viên y tế hiện có quyền hủy lịch hẹn của bất kỳ ai (`HT-BR-03`).
- **Tác động nếu có:** Cần bổ sung endpoint `POST /api/staff/offers/:id/accept` và `POST /api/staff/offers/:id/decline` kèm cơ chế ghi nhận người thao tác (audit log).

---

### Câu hỏi Mở 2 (Về Giới hạn Số lần Từ chối Liên tiếp)
> **Câu hỏi:** Một bệnh nhân có bị giới hạn số lần chủ động từ chối đề xuất (ví dụ: từ chối 3 lần liên tiếp) hay không, và nếu vượt quá giới hạn thì hệ thống có tự động hủy hoặc tạm ngưng (`paused`) yêu cầu chờ của họ không?
- **Ngữ cảnh:** Hiện tại theo quyết định Clarifications, bệnh nhân từ chối sẽ tiếp tục được giữ ở trạng thái `waiting` cho các slot khác và chỉ không nhận lại đúng slot vừa từ chối.
- **Tác động nếu có:** Nếu không có ngưỡng trần, một bệnh nhân có thể từ chối vô hạn lần mà vẫn chiếm quyền ưu tiên cao trong danh sách chờ của chuyên khoa.

---

### Câu hỏi Mở 3 (Về Tiêu chí Phá vỡ Hòa điểm Khi Trùng Giờ Đăng ký)
> **Câu hỏi:** Khi có 2 bệnh nhân cùng chuyên khoa, cùng mức ưu tiên y tế và thời gian ghi nhận vào danh sách chờ trùng nhau tới từng giây, việc sử dụng `id ASC` làm tiêu chí phá vỡ hòa điểm (tie-breaking) cuối cùng đã đủ công bằng y tế chưa, hay cần ưu tiên thêm các tiêu chí xã hội (ví dụ: người già trên 70 tuổi, trẻ em dưới 6 tuổi)?
- **Ngữ cảnh:** Hiện trạng bảng `patients` của MedBook (`HT-ENT-01`) chỉ lưu `name` và `phone`, không có ngày sinh hay dữ liệu y tế mở rộng.
- **Tác động nếu có:** Đòi hỏi thay đổi cấu trúc bảng `patients` hiện hữu, điều này có thể chạm vào ranh giới bảo toàn của Hiến chương I.

---

### Câu hỏi Mở 4 (Về Cấu hình Chu kỳ Sweeper trong Môi trường Kiểm thử Tự động)
> **Câu hỏi:** Chu kỳ quét của tiến trình Sweeper (`OFFER_SWEEPER_INTERVAL_MS`) nên được thiết lập mặc định là bao nhiêu giây trong môi trường Production (đề xuất: 30s) và môi trường Test (đề xuất: tắt timer tự động, chỉ kích hoạt thủ công qua API `POST /api/internal/offers/sweep` để tránh race condition giữa các ca test)?
- **Ngữ cảnh:** Chạy timer song song với suite kiểm thử Jest có thể gây ra hiện tượng deadlock không mong muốn trên PostgreSQL dùng chung (`HT-GAP-14`).

---

## 3. Lệnh Đóng Băng Ngày 2 (Git Freeze Command)

Sau khi hoàn tất kiểm tra tài liệu này, thực hiện lệnh git để lưu trữ toàn bộ thành quả của Ngày 2:

```bash
git add -A
git commit -m "docs: complete Day 2 requirements and architecture blueprint"
git tag day2-frozen
```
