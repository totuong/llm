# Tasks: Quản lý Linh hoạt Danh sách Chờ (Waiting List)

**Input**: Design documents from `specs/001-waiting-list/`  
**Prerequisites**: [plan.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/plan.md) (required), [spec.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/spec.md) (required), [research.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/research.md), [data-model.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/data-model.md), [contracts/waiting-list-api.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/contracts/waiting-list-api.md), [quickstart.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/quickstart.md)  
**Governance**: [constitution.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/.specify/memory/constitution.md) (v1.0.0) & `WB-1.pdf` (Activity 1 — Chống đứt gãy thông tin / Context Drift xuyên suốt SDLC)

**Tests**: BẮT BUỘC có task kiểm thử viết trước (TDD) trỏ về từng Acceptance Criteria (`USx-ACy`), bao gồm các ca kiểm thử đồng thời (concurrency tests) theo Hiến chương Nguyên tắc VIII, chạy bằng `node --test tests/*.test.js`.

**Organization**: Các task được chia theo từng User Story (`US1`–`US5`) để mỗi story có thể triển khai và kiểm thử độc lập, tuân thủ trình tự kỹ thuật:
`Migration + Repository → Offer Engine (matching, tạo offer) → Hook sau commit ở hủy lịch / mở lại slot → Accept/Decline + xử lý conflict → Sweeper timeout → API waiting-list/my-waiting-list → Giao diện người dùng`.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with exact file path`

- **[P]**: Có thể chạy song song (khác file, không phụ thuộc vào task chưa hoàn thành)
- **[Story]**: Nhãn User Story tương ứng (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`) — chỉ dùng trong các pha User Story
- **Truy vết chống Context Drift (Activity 1 - WB-1.pdf)**: Mỗi task gắn rõ đường dẫn file thực tế trong repo, mã `AC`, mã `FR`, tham chiếu `data-model.md` (`Entity.field`) hoặc `contracts/waiting-list-api.md` (`API-WL-xx`), và ràng buộc kiến trúc/cấu hình liên quan.

---

## Context Handoff Matrix (Activity 1 — WB-1.pdf: Chống Đứt Gãy Thông Tin SDLC)

Bảng chuyển giao ngữ cảnh bắt buộc phải duy trì xuyên suốt từ Đặc tả → Thiết kế → Lập trình → Kiểm thử (theo `WB-1.pdf` Activity 1):

| Chuyển giao Phase | 3+ Thông tin Trọng yếu Chuyển giao | Điểm Neo Tài liệu & Cách Ngăn Context Drift trong `tasks.md` |
| :--- | :--- | :--- |
| **Requirement → Design** | 1. Business Rules & Clarifications (`FR-001`..`FR-018`)<br/>2. Acceptance Criteria (`US1`–`US5`)<br/>3. Business Constraints (Hiến chương I–VIII) | Toàn bộ task trích dẫn trực tiếp `[AC: USx-ACy]` và `[FR-xxx]`; bảo toàn 16 API cũ và bảng `slots` (`available`/`booked`). |
| **Design → Development** | 1. Database Schema & Unique Indexes (`data-model.md`)<br/>2. API Contracts (`API-WL-01`..`08`)<br/>3. Component Responsibilities & Design Constraints (`Route → Service → Repository`, Service không gọi Service, Route hook sau commit) | Mỗi task code ghi rõ `Entity.field` từ `data-model.md`, endpoint từ `waiting-list-api.md`, và cấm Service gọi Service khác. |
| **Development → Testing** | 1. Acceptance Criteria Given-When-Then & Edge Cases<br/>2. Configuration (`OFFER_TTL_MINUTES=15`, `OFFER_SWEEPER_INTERVAL_MS`)<br/>3. Known Limitations (`HT-GAP-03` luật trùng giờ mới, `HT-GAP-23` múi giờ `Asia/Ho_Chi_Minh`, `HT-GAP-01` seed idempotent) & Exception Handling (lỗi tiếng Việt không lộ SQL) | Mỗi task test ánh xạ 1-1 tới từng `USx-ACy`, test lỗi tiếng Việt 400/403/404/409, và test đồng thời trên `tests/waitingList.test.js`. |

---

## Phase 1: Setup & Configuration Baseline

**Purpose**: Chuẩn bị cấu hình môi trường, xác nhận baseline 14 test cũ và lint sạch trước khi thay đổi codebase.

- [X] T001 Xác nhận cấu hình biến môi trường `OFFER_TTL_MINUTES=15` và `OFFER_SWEEPER_INTERVAL_MS=30000` (tắt auto-timer khi chạy test hoặc cung cấp `OFFER_SWEEPER_DISABLED`) trong `.env.example` và `.env` (không thêm runtime dependency ngoài `express` và `pg` theo Hiến chương II) `[FR-006, FR-010, WB-1 Configuration]`
- [X] T002 [P] Xác nhận baseline hệ thống hiện có qua `npm test && npm run lint` đảm bảo 14 test tích hợp cũ trong `tests/api.test.js` pass 100%, và cấu hình script `"test"` trong `package.json` chạy tuần tự (`node --test --test-concurrency=1 tests/*.test.js`) để `tests/api.test.js` (`TRUNCATE ... CASCADE` mỗi test) không chạy song song làm hỏng dữ liệu `tests/waitingList.test.js` (`HT-GAP-14`) `[SC-004, Hiến chương I, H1]`

---

## Phase 2: Foundational — Migration, Idempotent Seed & Repositories (Blocking Prerequisites)

**Purpose**: Xây dựng nền tảng dữ liệu PostgreSQL (`waiting_list_entries`, `appointment_offers`, partial unique indexes) và tầng truy xuất SQL thuần tham số hóa (`$1, $2...`) theo Hiến chương III, IV, V.

**⚠️ CRITICAL**: Mọi User Story đều phụ thuộc hoàn thành Phase 2. Không bắt đầu User Story khi migration và repositories chưa sẵn sàng.

- [X] T003 Cập nhật schema migration trong `src/db/migrate.js` để tạo bảng `waiting_list_entries` (`WaitingListEntry.id`, `WaitingListEntry.patient_id`, `WaitingListEntry.specialization_id`, `WaitingListEntry.doctor_id`, `WaitingListEntry.priority`, `WaitingListEntry.status`, `WaitingListEntry.created_at`, `WaitingListEntry.updated_at`) và các chỉ mục `idx_wle_matching`, `idx_wle_unique_active_patient_spec` theo `data-model.md`, đồng thời giữ nguyên cấu trúc bảng `slots` (`Slot.status` chỉ gồm `'available'`, `'booked'`) `[FR-001, FR-002, DataModel: WaitingListEntry.*, Slot.status]`
- [X] T004 Bổ sung bảng `appointment_offers` (`AppointmentOffer.id`, `AppointmentOffer.waiting_list_entry_id`, `AppointmentOffer.slot_id`, `AppointmentOffer.patient_id`, `AppointmentOffer.status`, `AppointmentOffer.expires_at`, `AppointmentOffer.created_at`, `AppointmentOffer.updated_at`) và 4 chỉ mục phòng thủ (`idx_offers_single_active_per_slot`, `idx_offers_single_active_per_patient`, `idx_offers_no_repeat_rejected_slot`, `idx_offers_expiry_sweep`) trong `src/db/migrate.js` theo `data-model.md` `[FR-006, FR-009, FR-013, FR-017, DataModel: AppointmentOffer.*]`
- [X] T005 Cập nhật dữ liệu mẫu idempotent trong `src/db/seed.js`: bổ sung `waiting_list_entries` và `appointment_offers` vào `resetData()` khi `options.reset=true`, đồng bộ `setval` sequence, và nạp mẫu chờ khám bằng `on conflict do nothing` để chạy lại nhiều lần không lỗi và KHÔNG ghi đè dữ liệu người dùng (`HT-GAP-01`, `HT-GAP-02`). **Ràng buộc bảo toàn C2**: tuyệt đối KHÔNG tạo `appointment_offers` trạng thái `'pending'` trên các slot mẫu hiện hữu (đặc biệt `slot_id = 1`, `slot_id = 2`) và không seed entry `'waiting'` vào chuyên khoa `Tim mạch` (id 1) để tránh làm sai lệch 14 test tích hợp cũ trong `tests/api.test.js`; KHÔNG kích hoạt Offer Engine khi seed (`FR-003`) `[FR-003, Hiến chương I & Ràng buộc Seed, C2]`
- [ ] T006 [P] Tạo `src/repositories/waitingListRepository.js` với các câu lệnh SQL thuần tham số hóa (`$1, $2...`): `createEntry`, `listForStaff` (sắp xếp tất định `urgent > high > normal`, `created_at ASC`, `id ASC`), `listByPatient`, `findByIdForUpdate`, `updateStatus`, `findMatchingCandidatesForSlot` (lọc `WaitingListEntry.status = 'waiting'`, cùng `specialization_id`, khớp `doctor_id` nếu khác null, loại trừ bệnh nhân đang có `AppointmentOffer.status = 'pending'` hoặc đã có `rejected`/`expired` trên `slot_id`, loại trừ bệnh nhân trùng lịch hẹn `Appointment.status IN ('booked', 'confirmed')` cùng ngày giao thoa `(start_time < slot.end_time AND end_time > slot.start_time)`) `[FR-001, FR-004, FR-005, FR-009, FR-013, DataModel: WaitingListEntry.*, Appointment.status]` — *Đã có `createEntry`, `listForStaff`, `findReferences`, `findMatchingCandidatesForSlot`, `updateStatus`; `listByPatient`, `findByIdForUpdate` làm cùng T035 (US5).*
- [ ] T007 [P] Tạo `src/repositories/offerRepository.js` với các câu lệnh SQL thuần tham số hóa (`$1, $2...`): `createOffer` (tính `expires_at` theo `OFFER_TTL_MINUTES`), `findByIdForUpdate`, `findActivePendingBySlotForUpdate`, `listByPatient` (join `slots`, `doctors`, `specializations`, sắp xếp mới nhất trước `created_at DESC, id DESC`, trả về đầy đủ dữ liệu cho `API-WL-05`), `updateStatus` (`accepted`/`rejected`/`expired`/`revoked` + `updated_at`), `revokePendingByWaitingEntryId`, `findExpiredPendingForUpdate` (dùng `FOR UPDATE SKIP LOCKED`) `[FR-006, FR-007, FR-008, FR-009, FR-010, FR-015, FR-017, DataModel: AppointmentOffer.*]` — *Đã có tất cả trừ `revokePendingByWaitingEntryId` (làm cùng T035, US5).*
- [X] T008 [P] Bổ sung hàm hỗ trợ kiểm tra slot giữ chỗ và tạo lịch hẹn an toàn vào `src/repositories/slotRepository.js` (truy vấn chi tiết slot kèm `specialization_id` và mốc thời gian chuẩn `Asia/Ho_Chi_Minh` phục vụ Lead time 30 phút) và `src/repositories/appointmentRepository.js` (kiểm tra offer `pending` còn hiệu lực trên slot khi đặt vãng lai, giữ nguyên hợp đồng 16 endpoint cũ) `[FR-006, FR-012, FR-014, DataModel: Slot.status, Appointment.type]`

**Checkpoint**: `npm run db:migrate && npm run db:seed` chạy lại nhiều lần không lỗi; các repository sử dụng 100% SQL thuần tham số hóa.

---

## Phase 3: User Story 1 (P1) — Offer Engine (Matching, Tạo Offer) & Hook sau Commit ở Hủy lịch / Mở lại Slot 🎯 MVP

**Goal**: Tự động xác định bệnh nhân phù hợp nhất trong danh sách chờ và tạo đề xuất giữ chỗ 15 phút ngay khi một slot trở nên khả dụng do hủy lịch hoặc nhân viên mở lại slot, bảo vệ slot khỏi đặt đè vãng lai.

**Independent Test**: Tạo bệnh nhân trong `waiting_list_entries`, hủy một lịch hẹn (`POST /api/appointments/:id/cancel`) hoặc mở lại slot (`PUT /api/slots/:id`), kiểm tra `appointment_offers` được tạo tự động cho ứng viên đúng thứ tự ưu tiên và yêu cầu đặt vãng lai vào slot đó bị từ chối với HTTP 409.

### Tests for User Story 1 (Viết trước khi implement) ⚠️

> **NOTE**: Viết toàn bộ ca kiểm thử vào `tests/waitingList.test.js` theo từng Acceptance Criteria và Edge Case của US1, đảm bảo FAIL trước khi cài đặt `offerService.js`.

- [X] T009 [P] [US1] Viết test tích hợp cho **US1-AC1** trong `tests/waitingList.test.js`: hủy lịch hẹn ở slot có danh sách chờ (`high` vs `normal`, cùng mức `high` thì FIFO `created_at ASC` → `id ASC`), xác minh tạo 1 `pending` offer cho đúng ứng viên ưu tiên cao nhất, `slots.status` vẫn là `'available'`, và bệnh nhân vãng lai gọi `POST /api/appointments` vào slot đó bị chặn 409 tiếng Việt `[AC: US1-AC1]`
- [X] T010 [P] [US1] Viết test tích hợp cho **US1-AC2** và **US1-AC4** trong `tests/waitingList.test.js`: (a) danh sách chờ rỗng hoặc sai bác sĩ chỉ định → không tạo offer, slot vẫn `'available'` đặt bình thường; (b) slot bị hủy có giờ bắt đầu < 30 phút (chuẩn hóa UTC+7 `Asia/Ho_Chi_Minh`) → bỏ qua tạo offer, slot vẫn `'available'`; (c) tạo slot mới (`POST /api/slots`) và chạy seed KHÔNG kích hoạt Offer Engine `[AC: US1-AC2, US1-AC4, FR-003, FR-012, FR-014]`
- [X] T011 [P] [US1] Viết test tích hợp cho **US1-AC3** và **US1-AC5** trong `tests/waitingList.test.js`: (a) ứng viên đầu hàng chờ có lịch hẹn khác giao thoa khung giờ → tự động bỏ qua, giữ nguyên trạng thái `waiting` và gửi offer cho người kế tiếp; (b) ứng viên đầu đang giữ 1 `pending` offer khác → bị bỏ qua; (c) **Concurrency test**: hủy đồng thời 2 slot trống cùng lúc (`Promise.all`) xác minh ứng viên ưu tiên cao nhất chỉ nhận tối đa 1 `pending` offer (bảo vệ bởi `idx_offers_single_active_per_patient`), slot thứ 2 chuyển cho ứng viên kế tiếp `[AC: US1-AC3, US1-AC5, FR-005, FR-013]`

### Implementation for User Story 1 (Offer Engine → Hook sau Commit)

- [X] T012 [US1] Tạo `src/services/offerService.js` cài đặt thuật toán Offer Engine cốt lõi `processSlotAvailable(slotId)`: chạy trong transaction độc lập với khóa dòng slot (`FOR UPDATE`), kiểm tra slot hợp lệ & Lead time ≥ 30 phút theo múi giờ `Asia/Ho_Chi_Minh` (`HT-GAP-23`), kiểm tra chưa có `pending` offer active trên slot, gọi `waitingListRepository.findMatchingCandidatesForSlot`, xử lý bắt lỗi vi phạm unique index (`23505` trên `idx_offers_single_active_per_patient`/`idx_offers_single_active_per_slot`) để thử ứng viên kế tiếp, tạo `AppointmentOffer` (`status='pending'`, `expires_at` = `OFFER_TTL_MINUTES`), và ghi log chuẩn mực không làm lộ SQL `[AC: US1-AC1..AC5, FR-004, FR-005, FR-006, FR-012, FR-013, FR-014, FR-017, WB-1 Logging/Exception Handling]`
- [X] T013 [US1] Cập nhật rào chắn đặt lịch vãng lai trong `src/services/appointmentService.js` (`bookAppointment`): trong transaction đang khóa dòng slot (`FOR UPDATE`), kiểm tra nếu slot đang có `pending` offer còn hiệu lực thì ném `httpError(409, "Khung giờ đang được giữ chỗ cho danh sách chờ")` (giữ nguyên toàn bộ luồng đặt lịch bình thường khi không có offer) `[AC: US1-AC1, DataModel §3, Hiến chương I & V]`
- [X] T014 [US1] Bổ sung **hook SAU COMMIT và NGOÀI TRANSACTION tại tầng Route** trong `src/routes/appointments.routes.js` (`POST /api/appointments/:id/cancel`) để gọi `offerService.processSlotAvailable(cancelled.slotId)` trong khối `try/catch` riêng (lỗi Offer Engine chỉ log cảnh báo, không làm hỏng response hủy lịch của user; giữ Service không gọi Service theo Hiến chương III) `[AC: US1-AC1, FR-003, Hiến chương III]`
- [X] T015 [US1] Cập nhật `src/services/slotService.js` (`updateSlot`) để trả kèm `previousStatus` trước khi cập nhật, và bổ sung **hook SAU COMMIT tại tầng Route** trong `src/routes/doctors.routes.js` (`PUT /api/slots/:id`): chỉ gọi `offerService.processSlotAvailable(updated.id)` trong `try/catch` riêng khi slot thực sự chuyển từ `previousStatus === 'booked'` sang `updated.status === 'available'` (không trigger khi chỉ sửa giờ slot vốn đã `'available'`, và không hook vào `POST /api/slots` tạo slot mới theo `FR-003`) `[AC: US1-AC1, AC: US1-AC2, FR-003, Hiến chương III, H4]`
- [X] T016 [P] [US1] Viết test tích hợp trong `tests/waitingList.test.js` cho Edge Case **Slot bị nhân viên khóa/chỉnh sửa giờ trong lúc đang có `pending` offer**: khi staff gọi `PUT /api/slots/:id` đổi trạng thái sang `'booked'` hoặc thay đổi `date`/`startTime`/`endTime`, offer đang `'pending'` trên slot đó tự động chuyển thành `'revoked'` `[Edge Case Slot Locked/Modified, DataModel: AppointmentOffer.status, H2]`
- [X] T017 [US1] Bổ sung hàm `revokePendingOffersForSlot(slotId)` trong `src/services/offerService.js` (dùng transaction + khóa dòng `FOR UPDATE` cập nhật offer `'pending'` của `slotId` thành `'revoked'`) và gọi điều phối từ `src/routes/doctors.routes.js` (`PUT /api/slots/:id`) khi staff khóa slot (`status === 'booked'`) hoặc sửa `startTime`/`endTime` của slot `[Edge Case Slot Locked/Modified, DataModel: AppointmentOffer.status, Hiến chương III & V, H2]`

**Checkpoint**: Chạy `npm test` — 14 test cũ trong `tests/api.test.js` và toàn bộ test US1 trong `tests/waitingList.test.js` đều xanh.

---

## Phase 4: User Story 2 (P1) — Accept / Decline + Xử lý Conflict & API `/api/my-offers`

**Goal**: Bệnh nhân xem được các đề xuất dành cho mình (`GET /api/my-offers`), bấm Chấp nhận (tạo lịch hẹn, khóa slot `booked`, hoàn tất chờ) hoặc Từ chối (chuyển tiếp ứng viên kế tiếp), có kiểm soát quyền sở hữu ở Service và chống double-accept đồng thời.

**Independent Test**: Bệnh nhân đăng nhập, gọi `GET /api/my-offers` thấy đề xuất `pending`, gọi `POST /api/my-offers/:id/accept` thành công tạo lịch hẹn và slot chuyển `booked`; hoặc gọi `POST /api/my-offers/:id/decline` thì ứng viên kế tiếp nhận được offer; gọi accept trùng lặp hoặc bởi bệnh nhân khác trả về 409 / 403 tiếng Việt.

### Tests for User Story 2 (Viết trước khi implement) ⚠️

- [X] T018 [P] [US2] Viết test tích hợp cho **US2-AC1** và `API-WL-05`/`API-WL-06` trong `tests/waitingList.test.js`: bệnh nhân lấy danh sách qua `GET /api/my-offers` (sắp xếp mới nhất trước `created_at DESC, id DESC`, đầy đủ thông tin bác sĩ, chuyên khoa, phòng, ngày giờ, `expiresAt`), gọi `POST /api/my-offers/:id/accept` với `type: "online"` → HTTP 200, `AppointmentOffer.status = 'accepted'`, tạo `Appointment` mới (`status = 'booked'`, `type = 'online'`), `Slot.status = 'booked'`, `WaitingListEntry.status = 'booked'` `[AC: US2-AC1, Contracts: API-WL-05, API-WL-06]`
- [X] T019 [P] [US2] Viết test tích hợp cho **US2-AC2** và `API-WL-07` trong `tests/waitingList.test.js`: bệnh nhân gọi `POST /api/my-offers/:id/decline` → HTTP 200, `AppointmentOffer.status = 'rejected'`, `WaitingListEntry.status` vẫn là `'waiting'` (để nhận slot khác), hệ thống tự động tạo offer mới cho ứng viên kế tiếp trong hàng chờ, và bệnh nhân vừa từ chối không bao giờ nhận lại chính slot đó `[AC: US2-AC2, FR-009, Contracts: API-WL-07]`
- [X] T020 [P] [US2] Viết test tích hợp cho **US2-AC3**, kiểm tra quyền sở hữu (`FR-015`), validate đầu vào và **Concurrency test** trong `tests/waitingList.test.js`: (a) bệnh nhân khác gọi accept/decline offer của người khác → HTTP 403 `"Không đủ quyền"`; (b) gửi `type` không hợp lệ (ngoài `'in_person'`/`'online'`) → HTTP 400 `"Hình thức khám không hợp lệ"`; (c) accept khi offer đã `expired`/`accepted`, hoặc slot đã `booked`, hoặc bệnh nhân đã có lịch khác trùng giờ → HTTP 409 tiếng Việt; (d) **Concurrency test**: gửi 2 request `POST /api/my-offers/:id/accept` đồng thời (`Promise.all`) → đúng 1 request thành công 200, 1 request bị từ chối 409, chỉ tồn tại duy nhất 1 appointment trên slot `[AC: US2-AC3, FR-008, FR-015, FR-017, FR-018, SC-002, H5]`

### Implementation for User Story 2 (Accept / Decline + Conflict + API `/api/my-offers`)

- [X] T021 [US2] Cài đặt `listMyOffers(patientId, status)` trong `src/services/offerService.js` trả về danh sách đề xuất của đúng `patientId` sắp xếp mới nhất trước (`created_at DESC, id DESC`; không lưu trạng thái đã đọc/chưa đọc, kiểm tra quyền sở hữu ở tầng Service, mặc định lọc `status = 'pending'`) `[AC: US2-AC1, FR-007, FR-015, Contracts: API-WL-05]`
- [X] T022 [US2] Cài đặt `acceptOffer({ offerId, patientId, type })` trong `src/services/offerService.js`: validate `type` (mặc định `'in_person'` nếu bỏ trống, nếu có giá trị khác `'in_person'`/`'online'` thì ném `400 "Hình thức khám không hợp lệ"` thay vì đổi âm thầm như `HT-GAP-09`), mở transaction, khóa dòng `offer` (`FOR UPDATE`) và `slot` (`FOR UPDATE`), kiểm tra tồn tại (404), kiểm tra `offer.patient_id === patientId` (403 `"Không đủ quyền"`), kiểm tra `offer.status === 'pending'` (409 `"Đề xuất đã được xử lý hoặc bị từ chối"`), kiểm tra `expires_at >= NOW()` (409 `"Đề xuất đã hết hạn phản hồi"`), kiểm tra `slot.status === 'available'` (409) và chưa có lịch trùng giờ (409 `"Bạn đã có lịch hẹn khác trùng khung giờ này"`), cập nhật `AppointmentOffer.status = 'accepted'`, `Slot.status = 'booked'`, `WaitingListEntry.status = 'booked'`, tạo `Appointment` mới (`in_person`/`online`), commit transaction `[AC: US2-AC1, AC: US2-AC3, FR-008, FR-015, FR-017, FR-018, DataModel: AppointmentOffer.status, Slot.status, WaitingListEntry.status, H5]`
- [X] T023 [US2] Cài đặt `declineOffer({ offerId, patientId })` trong `src/services/offerService.js`: mở transaction, khóa dòng `offer` (`FOR UPDATE`), kiểm tra tồn tại (404), kiểm tra `offer.patient_id === patientId` (403 `"Không đủ quyền"`), kiểm tra `offer.status === 'pending'` (409 `"Chỉ có thể từ chối đề xuất đang chờ phản hồi"`), cập nhật `AppointmentOffer.status = 'rejected'` (giữ `WaitingListEntry.status = 'waiting'`), commit transaction, sau commit gọi `processSlotAvailable(offer.slot_id)` để chuyển tiếp ứng viên kế tiếp `[AC: US2-AC2, FR-009, FR-015, FR-017, DataModel: AppointmentOffer.status]`
- [X] T024 [US2] Tạo `src/routes/offers.routes.js` cho các endpoint `GET /api/my-offers`, `POST /api/my-offers/:id/accept`, `POST /api/my-offers/:id/decline` (áp dụng `demoAuth`, `requireRole("patient")`, gọi xuống `offerService`, bọc lỗi tiếng Việt không lộ SQL/stack trace theo `FR-018`) và mount route vào `server.js` `[AC: US2-AC1..AC3, FR-007, FR-018, Contracts: API-WL-05..07]`

**Checkpoint**: Chạy `npm test` — toàn bộ test US1 + US2 (bao gồm concurrency test double accept) và 14 test cũ pass 100%.

---

## Phase 5: User Story 3 (P2) — Sweeper Timeout & Xử lý Race Condition Hết hạn

**Goal**: Tự động thu hồi các đề xuất quá hạn phản hồi `OFFER_TTL_MINUTES` (15 phút), chuyển tiếp cơ hội cho bệnh nhân kế tiếp hoặc trả slot về `available` công khai khi hàng chờ cạn; xử lý an toàn cuộc đua giữa bệnh nhân accept và sweeper timeout.

**Independent Test**: Tạo offer có `expires_at` trong quá khứ, gọi `POST /api/internal/offers/sweep` (hoặc `runSweeperOnce()`), xác minh offer cũ thành `expired`, offer mới được tạo cho người tiếp theo (hoặc slot về `available` nếu hết hàng chờ).

### Tests for User Story 3 (Viết trước khi implement) ⚠️

- [X] T025 [P] [US3] Viết test tích hợp cho **US3-AC1** và `API-WL-08` trong `tests/waitingList.test.js`: tạo offer `pending` quá hạn (`expires_at < NOW()`), gọi `POST /api/internal/offers/sweep` (với role `staff`, và test role `patient` bị chặn 403) → offer cũ chuyển thành `'expired'`, hệ thống tự động tạo offer mới cho ứng viên kế tiếp và trả về `{ sweptCount, reassignedCount, releasedSlotCount }` `[AC: US3-AC1, FR-010, Contracts: API-WL-08]`
- [X] T026 [P] [US3] Viết test tích hợp cho **US3-AC2** và **Concurrency test (Race Condition Accept vs Sweeper)** trong `tests/waitingList.test.js`: (a) ứng viên cuối cùng hết hạn hoặc từ chối → không còn offer `pending`, slot mở lại `'available'` cho bệnh nhân vãng lai đặt lịch thành công; (b) **Concurrency test**: chạy đồng thời `POST /api/my-offers/:id/accept` và `POST /api/internal/offers/sweep` trên cùng offer sắp/vừa hết hạn (`Promise.all`) → loại trừ lẫn nhau hoàn toàn nhờ `FOR UPDATE` (nếu accept thắng → tạo đúng 1 appointment và không có offer mới; nếu sweep thắng → accept trả 409 `"Đề xuất đã hết hạn phản hồi"` và offer chuyển sang ứng viên kế tiếp) `[AC: US3-AC2, Edge Case Race Condition, FR-011, FR-017, SC-002]`

### Implementation for User Story 3 (Sweeper Timeout)

- [X] T027 [US3] Cài đặt `runSweeperOnce()`, `startSweeper(intervalMs)`, `stopSweeper()` trong `src/services/offerService.js`: dùng transaction + khóa dòng `FOR UPDATE SKIP LOCKED` trên các offer `status = 'pending' AND expires_at < NOW()`, cập nhật thành `'expired'`, commit transaction, sau commit duyệt từng `slot_id` đã giải phóng gọi `processSlotAvailable(slotId)` để chuyển cho ứng viên kế tiếp hoặc trả slot về `'available'`, thống kê `{ sweptCount, reassignedCount, releasedSlotCount }` `[AC: US3-AC1, AC: US3-AC2, FR-010, FR-011, FR-017, F-04]`
- [X] T028 [US3] Bổ sung endpoint `POST /api/internal/offers/sweep` (`demoAuth`, `requireRole("staff")`) vào `src/routes/offers.routes.js` và tích hợp `startSweeper()` / `stopSweeper()` (graceful shutdown trên `SIGINT`/`SIGTERM`, bỏ qua auto-timer nếu `OFFER_SWEEPER_DISABLED=true` hoặc trong môi trường test) tại `server.js` `[AC: US3-AC1, Contracts: API-WL-08, F-04]`

**Checkpoint**: Chạy `npm test` — toàn bộ test US1 + US2 + US3 (bao gồm concurrency test accept vs sweeper) và 14 test cũ pass 100%, `node --test` thoát sạch không bị treo timer.

---

## Phase 6: User Story 4 (P2) — API Danh sách chờ cho Nhân viên (`/api/waiting-list`)

**Goal**: Cho phép nhân viên y tế tiếp nhận bệnh nhân vào danh sách chờ (`urgent`/`high`/`normal`) và xem danh sách bệnh nhân đang chờ theo thứ tự ưu tiên chuẩn xác.

**Independent Test**: Staff đăng nhập gọi `POST /api/waiting-list` và `GET /api/waiting-list?specializationId=...&status=waiting`, xác minh kiểm tra đầu vào tiếng Việt (400/404/409), phân quyền `staff` (403 với `patient`), và thứ tự sắp xếp `priority DESC, created_at ASC, id ASC`.

### Tests for User Story 4 (Viết trước khi implement) ⚠️

- [X] T029 [P] [US4] Viết test tích hợp cho **US4-AC1** và `API-WL-01` trong `tests/waitingList.test.js`: (a) `staff` thêm bệnh nhân vào danh sách chờ với `priority: "high"` (và trường hợp bỏ trống `priority` mặc định `"normal"`, bỏ trống `doctorId`) → HTTP 201 `status: "waiting"`; (b) `patient` gọi `POST /api/waiting-list` → 403 `"Không đủ quyền"`; (c) thiếu trường/sai priority/không tìm thấy bệnh nhân hoặc chuyên khoa hoặc bác sĩ/trùng yêu cầu `waiting` cùng chuyên khoa → trả 400/404/409 tiếng Việt không lộ SQL `[AC: US4-AC1, FR-001, FR-002, FR-018, Contracts: API-WL-01]`
- [X] T030 [P] [US4] Viết test tích hợp cho **US4-AC2** và `API-WL-02` trong `tests/waitingList.test.js`: thêm nhiều bệnh nhân với các mức `normal`, `urgent`, `high` ở các thời điểm khác nhau, `staff` gọi `GET /api/waiting-list?specializationId=1&status=waiting` → trả về đúng thứ tự `urgent` → `high` → `normal`, cùng mức thì `created_at` sớm hơn trước (`id` tăng dần) `[AC: US4-AC2, FR-004, Contracts: API-WL-02]`

### Implementation for User Story 4 (API `/api/waiting-list`)

- [X] T031 [US4] Cài đặt `addToWaitingList({ patientId, specializationId, doctorId, priority })` và `listWaitingListForStaff({ specializationId, status })` trong `src/services/offerService.js`: validate `patientId`, `specializationId`, enum `priority` (`urgent`, `high`, `normal` - mặc định `normal`), kiểm tra tồn tại patient/specialization/doctor (404 tiếng Việt), bắt lỗi vi phạm unique index `idx_wle_unique_active_patient_spec` (`23505`) trả 409 `"Bệnh nhân đã có yêu cầu chờ đang hoạt động cho chuyên khoa này"`, tuyệt đối không lộ lỗi SQL `[AC: US4-AC1, AC: US4-AC2, FR-001, FR-002, FR-018, DataModel: WaitingListEntry.*]`
- [X] T032 [US4] Tạo `src/routes/waitingList.routes.js` cho `POST /api/waiting-list` và `GET /api/waiting-list` (`demoAuth`, `requireRole("staff")`, gọi `offerService`) và mount vào `server.js` `[AC: US4-AC1, AC: US4-AC2, Contracts: API-WL-01, API-WL-02]`

**Checkpoint**: Chạy `npm test` — toàn bộ API của US1–US4 hoạt động độc lập và pass 100%.

---

## Phase 7: User Story 5 (P3) — API Bệnh nhân Tự theo dõi & Hủy yêu cầu chờ (`/api/my-waiting-list`)

**Goal**: Cho phép bệnh nhân xem các yêu cầu chờ của chính mình và hủy yêu cầu chờ, đồng thời tự động thu hồi (`revoked`) offer `pending` đang gắn với yêu cầu đó (nếu có) và giải phóng slot cho người kế tiếp; bảo vệ quyền sở hữu nghiêm ngặt tại Service.

**Independent Test**: Bệnh nhân xem `GET /api/my-waiting-list`, hủy qua `DELETE /api/my-waiting-list/:id` trong cả 2 trạng thái (chưa có offer và đang có offer `pending`), và kiểm tra bệnh nhân A hủy yêu cầu của bệnh nhân B bị chặn 403.

### Tests for User Story 5 (Viết trước khi implement) ⚠️

- [ ] T033 [P] [US5] Viết test tích hợp cho **US5-AC1** và `API-WL-03`/`API-WL-04` trong `tests/waitingList.test.js`: bệnh nhân lấy danh sách qua `GET /api/my-waiting-list`, sau đó gọi `DELETE /api/my-waiting-list/:id` khi đang có một `pending` offer gắn với yêu cầu chờ đó → HTTP 200 `status: "cancelled"`, offer đang `pending` tự động chuyển thành `'revoked'`, hệ thống tự động tạo offer mới cho bệnh nhân kế tiếp trong hàng chờ (nếu còn) và không gửi offer cho yêu cầu đã hủy nữa; hủy lần 2 trả 409 `[AC: US5-AC1, FR-015, Contracts: API-WL-03, API-WL-04]`
- [ ] T034 [P] [US5] Viết test tích hợp cho **US5-AC2** trong `tests/waitingList.test.js`: bệnh nhân A cố tình gọi `DELETE /api/my-waiting-list/:id` cho bản ghi thuộc bệnh nhân B → tầng Service từ chối với HTTP 403 `"Không đủ quyền"` và bản ghi của B vẫn nguyên vẹn `[AC: US5-AC2, FR-015, Hiến chương Ràng buộc Ownership]`

### Implementation for User Story 5 (API `/api/my-waiting-list`)

- [ ] T035 [US5] Cài đặt `listMyWaitingList(patientId)` và `cancelMyWaitingListEntry({ entryId, patientId })` trong `src/services/offerService.js`: mở transaction, khóa dòng `waiting_list_entries` (`FOR UPDATE`), kiểm tra tồn tại (404 `"Không tìm thấy yêu cầu chờ"`), kiểm tra `entry.patient_id === patientId` tại tầng Service (403 `"Không đủ quyền"`), kiểm tra `entry.status === 'waiting'` (409 `"Yêu cầu chờ đã hoàn thành hoặc đã bị hủy"`), cập nhật `WaitingListEntry.status = 'cancelled'`, đồng thời thu hồi mọi `AppointmentOffer` đang `'pending'` gắn với `waiting_list_entry_id` thành `'revoked'`, commit transaction; nếu có slot vừa được giải phóng từ offer bị thu hồi thì gọi `processSlotAvailable(slotId)` sau commit `[AC: US5-AC1, AC: US5-AC2, FR-015, FR-017, FR-018, DataModel: WaitingListEntry.status, AppointmentOffer.status]`
- [ ] T036 [US5] Bổ sung endpoints `GET /api/my-waiting-list` và `DELETE /api/my-waiting-list/:id` (`demoAuth`, `requireRole("patient")`, gọi `offerService`) vào `src/routes/waitingList.routes.js` `[AC: US5-AC1, AC: US5-AC2, Contracts: API-WL-03, API-WL-04]`

**Checkpoint**: Toàn bộ Backend (Migration + Seed + Repositories + Offer Engine + Hooks + Sweeper + 8 API endpoints mới) hoàn chỉnh và pass 100% test tự động.

---

## Phase 8: Giao diện Người dùng (Frontend Vanilla HTML/CSS/JS ES Module)

**Goal**: Hoàn thiện trải nghiệm End-to-End trên giao diện web thuần (không framework, không build step): Bệnh nhân nhận thông báo đề xuất slot trống in-app và phản hồi trong tối đa 2 thao tác (`SC-003`), theo dõi/hủy yêu cầu chờ; Nhân viên tiếp nhận và quản lý danh sách chờ.

**Independent Test**: Mở `http://localhost:4300`, thực hiện kịch bản thủ công (Staff thêm bệnh nhân A mức `urgent` vào danh sách chờ → bệnh nhân B hủy slot → bệnh nhân A tự động thấy thẻ đề xuất trên màn hình, bấm Chấp nhận → lịch hẹn mới xuất hiện trong danh sách lịch của tôi).

- [X] T037 [P] Bổ sung các hàm gọi API vào `public/js/api.js`: `getWaitingList`, `addWaitingList`, `getMyWaitingList`, `cancelWaitingListEntry`, `getMyOffers`, `acceptOffer`, `declineOffer` (tái sử dụng helper `api()` và chuẩn header `X-Demo-User-Id`) `[FR-001, FR-007, FR-015, Contracts: API-WL-01..07]` — *Đợt 3: views gọi thẳng helper `api()` sẵn có (đúng khuôn mẫu hiện tại), không tách thêm hàm bọc.*
- [ ] T038 [US2] [US5] Cập nhật giao diện bệnh nhân tại `public/index.html`, `public/styles.css` và `public/js/views/patient.js`: (a) thiết lập polling `GET /api/my-offers` định kỳ (dừng timer khi logout/chuyển vai trò), hiển thị Banner/Thẻ đề xuất nổi bật kèm thông tin bác sĩ, chuyên khoa, phòng, ngày giờ, đếm ngược hạn phản hồi, nút **Chấp nhận** (`in_person`/`online`) và **Từ chối** đảm bảo tối đa 2 thao tác (`SC-003`); (b) bổ sung khu vực "Danh sách chờ của tôi" hiển thị `GET /api/my-waiting-list` kèm nút **Hủy yêu cầu chờ** gọi `DELETE /api/my-waiting-list/:id` `[AC: US2-AC1, AC: US2-AC2, AC: US5-AC1, SC-003]` — *Đợt 3: xong (a) thẻ đề xuất + polling 15s + đếm ngược + Chấp nhận/Từ chối; còn (b) "Danh sách chờ của tôi" — chờ API US5 (T033–T036).*
- [ ] T039 [US4] Cập nhật giao diện nhân viên tại `public/index.html`, `public/styles.css` và `public/js/views/staff.js`: bổ sung Tab/Khu vực "Danh sách chờ" gồm form tiếp nhận bệnh nhân mới (chọn bệnh nhân, chuyên khoa, bác sĩ tùy chọn, mức ưu tiên `urgent`/`high`/`normal` gọi `POST /api/waiting-list`) và bảng danh sách bệnh nhân đang chờ (lọc theo chuyên khoa/trạng thái, hiển thị đúng thứ tự ưu tiên từ `GET /api/waiting-list`) `[AC: US4-AC1, AC: US4-AC2]` — *Đợt 3: xong form tiếp nhận + bảng danh sách chờ theo thứ tự ưu tiên; chưa có bộ lọc chuyên khoa/trạng thái trên UI (API đã hỗ trợ).*

**Checkpoint**: Giao diện Patient & Staff hoạt động mượt mà với ES module thuần, không cần bước build.

---

## Phase 9: Polish, Cross-Cutting Verification & Anti-Context-Drift Gate

**Purpose**: Kiểm chứng tổng thể quy trình End-to-End, đảm bảo không có sai sót về ràng buộc Hiến chương và yêu cầu chống Context Drift từ `WB-1.pdf`.

- [ ] T040 [P] Rà soát toàn bộ `src/routes/waitingList.routes.js`, `src/routes/offers.routes.js`, `src/services/offerService.js` để xác minh: (a) 100% thông báo lỗi trả về client bằng tiếng Việt ngắn gọn, không lộ tên bảng/cột/SQL/stack trace (`FR-018`); (b) Service tuyệt đối không gọi Service khác (Hiến chương III); (c) 100% câu lệnh SQL dùng tham số hóa `$1, $2...` (Hiến chương IV) `[FR-018, Hiến chương III & IV]`
- [ ] T041 [P] Kiểm tra an toàn khởi tạo lại và làm sạch cảnh báo: chạy lại `npm run db:migrate && npm run db:seed && npm run db:seed` (chạy 2 lần liên tiếp không lỗi, không ghi đè dữ liệu) và kiểm thử kịch bản thủ công trong `specs/001-waiting-list/quickstart.md` `[SC-001, SC-003, HT-GAP-01]`
- [ ] T042 Chạy toàn bộ bộ kiểm thử và kiểm tra lint cuối cùng `npm test && npm run lint` (tuần tự `--test-concurrency=1`): xác nhận 14 test cũ trong `tests/api.test.js` và toàn bộ test mới (bao gồm concurrency tests) trong `tests/waitingList.test.js` pass 100%, lint không lỗi, đóng gói sẵn sàng review `[SC-002, SC-004, Hiến chương I & VIII, H1]`

---

## Dependencies & Execution Order

### User Story Dependency Graph

```mermaid
flowchart LR
    Setup["Phase 1: Setup<br/>(T001–T002)"] --> Foundational["Phase 2: Migration + Seed + Repos<br/>(T003–T008)"]
    Foundational --> US1["Phase 3: US1 (P1) 🎯 MVP<br/>Offer Engine + Route Hooks<br/>(T009–T017)"]
    US1 --> US2["Phase 4: US2 (P1)<br/>Accept/Decline + /api/my-offers<br/>(T018–T024)"]
    US1 --> US3["Phase 5: US3 (P2)<br/>Sweeper Timeout + /sweep<br/>(T025–T028)"]
    Foundational --> US4["Phase 6: US4 (P2)<br/>Staff /api/waiting-list<br/>(T029–T032)"]
    US1 --> US5["Phase 7: US5 (P3)<br/>Patient /api/my-waiting-list<br/>(T033–T036)"]
    US2 --> UI["Phase 8: Frontend UI<br/>(T037–T039)"]
    US4 --> UI
    US5 --> UI
    US3 --> Polish["Phase 9: Polish & Gate<br/>(T040–T042)"]
    UI --> Polish
```

### Thứ tự Thực thi Bắt buộc (theo đúng lộ trình kỹ thuật)

1. **Migration + Repositories (Phase 2: T003–T008)**: Phải hoàn tất trước tiên vì toàn bộ service và test phụ thuộc vào 2 bảng mới và các hàm SQL tham số hóa.
2. **Offer Engine + Hook sau Commit (Phase 3 / US1: T009–T017)**: Xây dựng `offerService.processSlotAvailable`, `revokePendingOffersForSlot` và móc hook sau commit tại tầng Route (`appointments.routes.js`, `doctors.routes.js`). Đây là **MVP cốt lõi** có thể kiểm thử độc lập ngay.
3. **Accept / Decline + Conflict + API `/api/my-offers` (Phase 4 / US2: T018–T024)**: Hoàn thiện chu trình phản hồi và bảo vệ đồng thời.
4. **Sweeper Timeout (Phase 5 / US3: T025–T028)**: Hoàn thiện cơ chế quét quá hạn và xử lý race condition với accept.
5. **API Waiting List (Phase 6 / US4 & Phase 7 / US5: T029–T036)**: Cho phép staff nhập/xem hàng chờ và patient tự theo dõi/hủy (kèm thu hồi offer pending).
6. **Giao diện Người dùng (Phase 8: T037–T039)**: Tích hợp hoàn chỉnh trên Vanilla JS SPA.
7. **Kiểm chứng & Đóng gói (Phase 9: T040–T042)**: Kiểm tra lỗi tiếng Việt, seed idempotent, `npm test && npm run lint`.

---

## Parallel Execution Examples

- **Trong Phase 2 (Foundational)**: Sau khi xong `T003`–`T004` (Migration), có thể chạy song song:
  - `T006` (`src/repositories/waitingListRepository.js`)
  - `T007` (`src/repositories/offerRepository.js`)
  - `T008` (`src/repositories/slotRepository.js` & `appointmentRepository.js`)
- **Trong Phase 3 (US1 Tests)**: Trước khi code `offerService.js`, các nhóm test `T009`, `T010`, `T011` có thể viết song song (cùng nhắm tới các AC riêng biệt của US1 trong `tests/waitingList.test.js`).
- **Trong Phase 8 (Frontend UI)**: `T037` (`public/js/api.js`) mở đường cho `T038` (giao diện `views/patient.js`) và `T039` (giao diện `views/staff.js`) triển khai song song.

---

## Implementation Strategy

- **MVP First (Increment 1 — Đợt 1)**: Hoàn thành Phase 1 → Phase 2 → Phase 3 (`US1`) để chứng minh nền dữ liệu, luật chọn ứng viên tất định, và hook sau commit hoạt động đúng, không phá 14 test cũ.
- **Core Transaction & Concurrency (Increment 2 — Đợt 2)**: Hoàn thành Phase 4 (`US2`) & Phase 5 (`US3`) để giải quyết toàn bộ vòng đời offer và kiểm chứng các ca tranh chấp đồng thời (`Promise.all` accept vs accept, accept vs sweeper, 2 slot trống cùng lúc).
- **Full API & UI Delivery (Increment 3 — Đợt 3)**: Hoàn thành Phase 6 (`US4`), Phase 7 (`US5`), Phase 8 (Frontend UI) và Phase 9 (Verification Gate).

---

## Summary & Coverage Validation

- **Tổng số task**: 42 tasks (`T001`–`T042`)
  - Phase 1 (Setup): 2 tasks (`T001`–`T002`)
  - Phase 2 (Foundational): 6 tasks (`T003`–`T008`)
  - Phase 3 (`US1` - P1 🎯 MVP): 9 tasks (`T009`–`T017` — gồm 4 task test cho `US1-AC1..AC5`, Edge Case thu hồi offer khi staff khóa/sửa slot, + test đồng thời 2 slot)
  - Phase 4 (`US2` - P1): 7 tasks (`T018`–`T024` — gồm 3 task test cho `US2-AC1..AC3` + test đồng thời double-accept & quyền sở hữu)
  - Phase 5 (`US3` - P2): 4 tasks (`T025`–`T028` — gồm 2 task test cho `US3-AC1..AC2` + test đồng thời accept vs sweeper)
  - Phase 6 (`US4` - P2): 4 tasks (`T029`–`T032` — gồm 2 task test cho `US4-AC1..AC2`)
  - Phase 7 (`US5` - P3): 4 tasks (`T033`–`T036` — gồm 2 task test cho `US5-AC1..AC2` + test quyền sở hữu 403)
  - Phase 8 (Frontend UI): 3 tasks (`T037`–`T039`)
  - Phase 9 (Polish & Gate): 3 tasks (`T040`–`T042`)
- **Ghi chú phạm vi (`FR-016`)**: Mục `FR-016` (quyền staff thao tác accept/decline thay mặt bệnh nhân) được đánh dấu `[CẦN XÁC NHẬN — NGOÀI PHẠM VI V1]` trong `spec.md` do chưa chốt ở `Clarifications`, không tự ý thêm rule hay task implement trong đợt này.
- **Kiểm tra độ phủ `data-model.md`**: Toàn bộ 16 trường có ràng buộc của `WaitingListEntry` (`id`, `patient_id`, `specialization_id`, `doctor_id`, `priority`, `status`, `created_at`, `updated_at`) và `AppointmentOffer` (`id`, `waiting_list_entry_id`, `slot_id`, `patient_id`, `status`, `expires_at`, `created_at`, `updated_at`) cùng `Slot.status`, `Appointment.status`, `Appointment.type` đều được trích dẫn rõ ràng trong `T003`, `T004`, `T006`, `T007`, `T008`, `T022`, `T023`, `T031`, `T035`.
- **Kiểm tra định dạng**: 100% task tuân thủ `- [ ] Txxx [P?] [USx?] Mô tả kèm đường dẫn file và AC/FR tương ứng`.

---

## Phase 10: Convergence

- [ ] T043 CRITICAL: Stop leaking PostgreSQL error text in 5xx responses — make the error handler in `server.js` (lines 44-46) return `"Lỗi máy chủ"` for status >= 500 and log the original error, and add a test that `POST /api/my-offers/99999999999/accept` and `POST /api/waiting-list` with an out-of-range id return no SQL text, per Constitution Technical Constraints & FR-018 (contradicts)
- [ ] T044 CRITICAL: Make the waiting-entry transition in `acceptOffer` conditional (`... WHERE id = $1 AND status = 'waiting'`, check `rowCount`, 409 if 0) in `src/repositories/waitingListRepository.js` / `src/services/offerService.js`, with a concurrency test once T035 lands, per Constitution V (contradicts)
- [ ] T045 CRITICAL: Move the reopen guard of `slotService.updateSlot` (`countActiveBySlot` read, then a separate update) into one transaction that locks the slot row `FOR UPDATE` before reading and writing, keeping the 14 legacy tests' responses unchanged, per Constitution V (contradicts)
- [ ] T046 CRITICAL: Move the "reopen → run engine / lock or retime → revoke offers" decision out of `src/routes/doctors.routes.js` (lines 69-80) by having `slotService.updateSlot` return an explicit `transition` value that the route only dispatches on, per Constitution III (contradicts)
- [ ] T047 CRITICAL: Give FR-004 (candidate ordering) and FR-005 (schedule overlap) a single SQL implementation each, shared by `src/repositories/waitingListRepository.js` (lines 22, 71-82) and `src/repositories/appointmentRepository.js` (lines 93-108), per Constitution VI (contradicts)
- [ ] T048 Ensure a freed slot is still offered when the post-commit hook fails or the process stops after commit (today only `console.warn`, and the sweeper scans only `pending` offers): first update plan/spec with a reconciliation step (Constitution VII), then have the sweeper re-check future `available` slots that have matching waiting entries but no pending offer, per FR-003, FR-011 & SC-001 (partial)
- [ ] T049 Validate `OFFER_SWEEPER_INTERVAL_MS` (clamp to 1000–60000) and `OFFER_TTL_MINUTES` (>= 1, fall back to defaults) in `server.js` (line 63) and `src/services/offerService.js` (line 9), so a negative value cannot spin the sweeper every ~1 ms, per FR-010 & T028 (partial)
- [ ] T050 Count `releasedSlotCount` only when the engine found no candidate, not when the slot is no longer available (reproduced: walk-in booked during the expired-but-unswept window → reported as released), in `src/services/offerService.js` (lines 175-181), per US3/AC2 & Contracts API-WL-08 (partial)
- [ ] T051 Verify the `server.js` start path (lines 54-80): sweeper started from env, skipped when `OFFER_SWEEPER_DISABLED=true`, stopped cleanly on `SIGINT`/`SIGTERM` (currently 0% covered), per T028 (partial)
- [ ] T052 Measure the plan performance goals (API < 100 ms, offer < 2 s) on a realistic data volume, and add the missing index `appointments (patient_id) WHERE status IN ('booked','confirmed')` plus batching (`LIMIT`) of `findMatchingCandidatesForSlot` if needed, per plan: Performance Goals & SC-001 (partial)
- [ ] T053 Consolidate or justify `tests/waitlist.test.js` (AC-traced suite added for the day-3 submission), which overlaps about 70% with `tests/waitingList.test.js` named in this plan, keeping every `AC-x.y` reference, per plan: Project Structure (unrequested)
