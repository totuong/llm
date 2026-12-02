# Requirements Quality Checklist: Offer Engine & Waiting List
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

**Purpose**: "Unit Tests for Requirements" — Kiểm định chất lượng, độ đầy đủ, tính rõ ràng, nhất quán và khả năng đo lường của các yêu cầu đặc tả cho Waiting List & Offer Engine trước khi triển khai code.  
**Created**: 2026-11-25  
**Reviewed**: 2026-12-02  
**Feature**: [spec.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/spec.md) | [plan.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/plan.md) | [data-model.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/data-model.md)  

**Review Ownership**: Đây là tài liệu kiểm định chất lượng yêu cầu do Reviewer sở hữu. Chỉ đánh dấu `[x]` khi Reviewer xác nhận tiêu chí chất lượng đặc tả đã được thỏa mãn.  
**Marker Semantics**: `[x]` biểu thị tiêu chí chất lượng yêu cầu (độ rõ ràng, đầy đủ, nhất quán) đã đạt. KHÔNG biểu thị việc code/hiện thực đã hoàn thành.

---

## 1. Luật Chọn Ứng viên & Xếp hạng Ưu tiên (Candidate Matching & Tie-Breaking)

- [x] **CHK001**: Thuật toán sắp xếp ứng viên có được định nghĩa mang tính tất định (deterministic) với thứ tự ưu tiên đa tầng rõ ràng (`priority DESC` → `created_at ASC` → `id ASC`), loại bỏ hoàn toàn tính ngẫu nhiên không? [Clarity - Spec §Clarifications, §FR-004] *(Đạt — Bằng chứng: `spec.md` §Clarifications L17, §FR-004 L161; `data-model.md` §2.1 `idx_wle_matching`)*
- [x] **CHK002**: Thang đo mức ưu tiên y tế (`urgent` > `high` > `normal`) có được xác định rõ thẩm quyền gán (chỉ do `staff`) và có giá trị mặc định (`normal`) khi bỏ trống không? [Completeness - Spec §FR-002, Contracts §API-WL-01] *(Đạt — Bằng chứng: `spec.md` §Clarifications L16, §FR-002 L159; `contracts/waiting-list-api.md` `API-WL-01`)*
- [x] **CHK003**: Tiêu chí so khớp chuyên khoa và bác sĩ chỉ định có được đặc tả đầy đủ cho cả 2 trường hợp: bệnh nhân chỉ định bác sĩ cụ thể vs. bệnh nhân chấp nhận bất kỳ bác sĩ nào trong khoa không? [Coverage - Spec §FR-004] *(Đạt — Bằng chứng: `spec.md` §Clarifications L18, §FR-004 L161; `data-model.md` §2.1 `doctor_id` nullable)*
- [x] **CHK004**: Quy tắc phát hiện và xử lý xung đột lịch khám (bệnh nhân trùng khung giờ khám khác) có được định nghĩa cụ thể về mặt logic kiểm tra và khẳng định rõ là luật mới độc lập (HT-GAP-03) không? [Consistency - Spec §FR-005, §Assumptions] *(Đạt — Bằng chứng: `spec.md` §FR-005 L162 công thức `start_time < slot.end_time AND end_time > slot.start_time` & ghi chú `HT-GAP-03`, §Assumptions L198)*
- [x] **CHK005**: Ràng buộc Lead time tối thiểu 30 phút trước khi slot bắt đầu có được định lượng chính xác và có Acceptance Scenario tương ứng chứng minh hành vi bỏ qua không? [Measurability - Spec §FR-012, US1 Scenario 4] *(Đạt — Bằng chứng: `spec.md` §FR-012 L169 & US1 Scenario 4 L50-52)*
- [x] **CHK006**: Ràng buộc "mỗi bệnh nhân chỉ nhận tối đa 1 đề xuất pending tại một thời điểm" có được đặc tả cụ thể về hành vi bỏ qua ứng viên đang giữ offer để xét người kế tiếp không? [Completeness - Spec §FR-013, US1 Scenario 5] *(Đạt — Bằng chứng: `spec.md` §FR-013 L170, US1 Scenario 5 L54-56; `data-model.md` §2.2 `idx_offers_single_active_per_patient`)*

---

## 2. Vòng đời Offer & Máy Trạng thái (Offer Lifecycle & State Machine)

- [x] **CHK007**: Tất cả các trạng thái của thực thể độc lập `AppointmentOffer` (`pending`, `accepted`, `rejected`, `expired`, `revoked`) có được mô tả đầy đủ với điều kiện chuyển trạng thái rõ ràng không? [Completeness - Data Model §4.2] *(Đạt — Bằng chứng: `data-model.md` §2.2 & §4.2 L152-167; `spec.md` §FR-006, §FR-008..010, §FR-015)*
- [x] **CHK008**: Thời hạn phản hồi đề xuất (TTL) có được lượng hóa bằng tham số cấu hình cụ thể (`OFFER_TTL_MINUTES=15`) thay vì gắn cứng (hard-code) giá trị vào logic không? [Clarity - Spec §Clarifications, §FR-006] *(Đạt — Bằng chứng: `spec.md` §Clarifications L15, §FR-006 L163, §Assumptions L199)*
- [x] **CHK009**: Quy tắc xử lý khi bệnh nhân chủ động từ chối đề xuất (chuyển người tiếp theo, giữ nguyên yêu cầu `waiting`, tuyệt đối không đề xuất lại cùng slot) có được mô tả nhất quán giữa Spec và Data Model không? [Consistency - Spec §FR-009, Data Model §2.2] *(Đạt — Bằng chứng: `spec.md` §FR-009 L166, US2 Scenario 2 L74-76; `data-model.md` §2.2 `idx_offers_no_repeat_rejected_slot`)*
- [x] **CHK010**: Tiến trình Sweeper quét đề xuất quá hạn có được đặc tả rõ ràng về cơ chế chạy nền (in-process `setInterval`), phạm vi quét và hành vi giải phóng slot không? [Completeness - Spec §FR-010, Plan §Summary] *(Đạt — Đã chốt theo Human Session 2026-12-02: không cam kết SLA cứng cho polling, sweeper xử lý hết hạn trong tối đa 60 giây (`OFFER_SWEEPER_INTERVAL_MS` ≤ 60000, mặc định 30000ms) tại `spec.md` §Clarifications & §FR-010)*
- [x] **CHK011**: Kịch bản danh sách chờ rỗng hoặc toàn bộ ứng viên đều từ chối/hết hạn có được xác định rõ là trả slot về trạng thái `available` cho người dùng vãng lai đặt lịch không? [Coverage - Spec §FR-011, US3 Scenario 2] *(Đạt — Bằng chứng: `spec.md` US1 Scenario 2 L42-44, US3 Scenario 2 L98-100, §FR-011 L168)*

---

## 3. Xử lý Tranh chấp Đồng thời & Phòng thủ Dữ liệu (Concurrency & Data Defense)

- [x] **CHK012**: Kịch bản tranh chấp đồng thời giữa bệnh nhân bấm Chấp nhận và tiến trình Sweeper quét Hết hạn tại cùng một thời điểm có được đặc tả thứ tự ưu tiên và cơ chế khóa dòng giải quyết không? [Coverage - Spec §Edge Cases, Blueprint §5.1] *(Đạt — Bằng chứng: `spec.md` §Edge Cases L151; `04-architecture-blueprint.md` §5.1 dùng `SELECT ... FOR UPDATE`)*
- [x] **CHK013**: Yêu cầu bắt buộc phải sử dụng Transaction cơ sở dữ liệu và khóa mức dòng (`SELECT ... FOR UPDATE`) có được quy định cho mọi thao tác đọc-ghi trạng thái slot và offer không? [Completeness - Constitution V, Spec §FR-017] *(Đạt — Bằng chứng: `spec.md` §FR-017 L174; `plan.md` §Constitution Check Nguyên tắc V L46)*
- [x] **CHK014**: Có định nghĩa đầy đủ 3 chỉ mục duy nhất từng phần (Partial Unique Indexes) làm lớp phòng thủ cuối cùng tại PostgreSQL để ngăn chặn double booking và duplicate offers không? [Completeness - Data Model §2.2] *(Đạt — Bằng chứng: `data-model.md` §2.2 `idx_offers_single_active_per_slot`, `idx_offers_single_active_per_patient`, `idx_offers_no_repeat_rejected_slot`)*
- [x] **CHK015**: Thao tác đặt lịch của bệnh nhân vãng lai có được ràng buộc kiểm tra tình trạng giữ chỗ của offer pending để ngăn chặn đặt đè vào slot đang gửi lời mời không? [Clarity - Data Model §3, Blueprint §5.3] *(Đạt — Bằng chứng: `spec.md` US1 Scenario 1 L40; `data-model.md` §3 L134; `plan.md` `appointmentService.js`)*
- [x] **CHK016**: Điểm kích hoạt Offer Engine có được quy định bắt buộc phải chạy SAU COMMIT và NGOÀI TRANSACTION của service gọi nó nhằm tránh deadlock và cách ly lỗi không? [Consistency - Plan §Summary, Research §1.2] *(Đạt — Bằng chứng: `plan.md` §Summary L11 & `routes/appointments.routes.js`, `doctors.routes.js`; `research.md` §1.2 & §4.2)*

---

## 4. Cơ chế Thông báo In-App & Giao tiếp (In-App Notification & Communication)

- [x] **CHK017**: Phương thức thông báo có được giới hạn nghiêm ngặt ở cơ chế In-App Polling (`GET /api/my-offers`), không sử dụng các dịch vụ ngoài (SMS/Email) để tuân thủ Hiến chương không thêm dependency không? [Consistency - Constitution II, Spec §FR-007] *(Đạt — Bằng chứng: `spec.md` §Clarifications L21, §FR-007 L164, §Assumptions L196; `plan.md` §Constitution Check Nguyên tắc II)*
- [x] **CHK018**: Cấu trúc dữ liệu trả về của endpoint polling `GET /api/my-offers` có chứa đầy đủ thông tin bác sĩ, chuyên khoa, phòng khám, ngày giờ và thời điểm hết hạn để người bệnh ra quyết định không? [Completeness - Contracts §API-WL-05] *(Đạt — Bằng chứng: `contracts/waiting-list-api.md` §API-WL-05 L156-170)*
- [x] **CHK019**: Hành vi phía giao diện người dùng (Frontend) khi phát hiện offer mới có được quy định hiển thị nổi bật kèm 2 nút bấm thao tác trực tiếp (Chấp nhận / Từ chối) không? [Clarity - Spec §US2, Blueprint §2.2] *(Đạt — Bằng chứng: `spec.md` §US2 L62 & §SC-003 L190; `plan.md` `public/js/views/patient.js` vừa bổ sung chi tiết hiển thị banner nổi bật đầu trang + ≤ 2 thao tác)*

---

## 5. Quyền Sở hữu Dữ liệu & Phân quyền (Data Ownership & Access Control)

- [x] **CHK020**: Yêu cầu kiểm tra quyền sở hữu dữ liệu (Bệnh nhân chỉ được xem và thao tác trên offer và yêu cầu chờ của chính mình) có được đặt bắt buộc tại tầng Service thay vì dựa vào header HTTP không? [Completeness - Constitution Ràng buộc bổ sung, Spec §FR-015] *(Đạt — Bằng chứng: `spec.md` §FR-015 L172, US5 Scenario 2 L138-140; `plan.md` §Constraints L30)*
- [x] **CHK021**: Trường hợp bệnh nhân A cố tình truy cập hoặc hủy yêu cầu chờ/offer của bệnh nhân B có được quy định trả về mã lỗi HTTP 403 ("Không đủ quyền") nhất quán không? [Consistency - Contracts §API-WL-04, §API-WL-06, Spec §US5 Scenario 2] *(Đạt — Bằng chứng: `spec.md` US5 Scenario 2 L140; `contracts/waiting-list-api.md` §API-WL-04, §API-WL-06, §API-WL-07)*
- [x] **CHK022**: Ranh giới phân quyền theo vai trò (`staff` tiếp nhận và xem toàn bộ hàng chờ, `patient` chỉ thao tác cá nhân) có được định nghĩa độc lập trên từng endpoint API không? [Clarity - Contracts §API-WL-01 to 08] *(Đạt — Bằng chứng: `contracts/waiting-list-api.md` Bảng danh sách endpoint mới L16-25)*
- [x] **CHK023**: Vấn đề quyền hạn của Staff có được phép thao tác chấp nhận/từ chối đề xuất thay mặt bệnh nhân qua điện thoại hay không có được gắn nhãn `[NEEDS CLARIFICATION]` minh bạch không? [Completeness - Spec §FR-016] *(Đạt — Đã chốt theo Human Session 2026-12-02: chọn phương án đơn giản nhất, giữ ngoài phạm vi V1 tại `spec.md` §Clarifications & §FR-016, không thêm business rule mới)*

---

## 6. Múi giờ, Chuẩn hóa Lỗi & Tính Khả kiểm (Timezone, Error Handling & Testability)

- [x] **CHK024**: Quy tắc tính toán khoảng cách thời gian (Lead time 30 phút và Offer TTL 15 phút) có được quy định rõ về việc chuẩn hóa theo múi giờ địa phương UTC+7 để khắc phục chênh lệch múi giờ với PostgreSQL UTC (HT-GAP-23) không? [Clarity - Spec §FR-014, Plan §Technical Context] *(Đạt — Bằng chứng: `spec.md` §FR-014 L171, §Assumptions L201; đã làm rõ thêm trong `plan.md` §Constraints L32 về `TIMESTAMPTZ` vs `AT TIME ZONE 'Asia/Ho_Chi_Minh'`)*
- [x] **CHK025**: Tất cả thông báo lỗi trả về cho client có bắt buộc sử dụng tiếng Việt súc tích, tuyệt đối không làm lộ câu lệnh SQL, cấu trúc bảng hay database stack trace không? [Completeness - Constitution Ràng buộc bổ sung, Spec §FR-018] *(Đạt — Bằng chứng: `spec.md` §FR-018 L175; `plan.md` §Constraints L31; `contracts/waiting-list-api.md` L10)*
- [x] **CHK026**: Có tồn tại kịch bản kiểm thử độc lập (Independent Test) và Acceptance Criteria Given-When-Then cho toàn bộ 5 User Stories không? [Measurability - Spec §User Scenarios & Testing] *(Đạt — Bằng chứng: `spec.md` US1–US5 L28-141)*

---

## Notes

- Kết quả rà soát cuối cùng ngày 2026-12-02: **26/26 mục ĐẠT (`[x]`)** kèm bằng chứng cụ thể sau khi Human chốt các quyết định tại `spec.md` §Clarifications (Session 2026-12-02).
- Đã bổ sung làm rõ nhỏ vào `plan.md` (chi tiết `TIMESTAMPTZ` + `AT TIME ZONE 'Asia/Ho_Chi_Minh'` cho `CHK024`, chi tiết hiển thị banner offer cho `CHK019`) và `tasks.md` (`T007`, `T021` sắp xếp `GET /api/my-offers` mới nhất trước).
- Cổng kiểm tra checklist đã thông qua 100%, sẵn sàng chạy `/speckit-implement`.
