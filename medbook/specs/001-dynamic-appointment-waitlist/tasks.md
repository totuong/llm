# Tasks: Dynamic Appointment Rescheduling & Waiting List Management

**Nguồn:** [spec.md](./spec.md), [plan.md](./plan.md), [data-model.md](./data-model.md), [contracts](./contracts/feature-interfaces.md), [Architecture Blueprint](../../bai-nop/day2/04-architecture-blueprint.md), [Day 03 task plan](../../bai-nop/day3/activity1-development/task-plan.md). **Trạng thái:** task breakdown có điều kiện; không phải phê duyệt triển khai. BR-01–24 chưa `CONFIRMED`, AC-US chưa có. AC-HT chỉ áp cho hành vi hiện trạng.

**Format:** Mỗi dòng checklist có ID, story (khi áp dụng) và file/thành phần dự kiến. `[P]` chỉ dùng khi khác file và không phụ thuộc task chưa xong. `BLOCKED` trong mô tả nghĩa là không được thực hiện trước khi có quyết định Human ghi nguồn/ngày và AC-US liên quan. Task không gắn `BLOCKED` vẫn cần precondition ghi dưới đây. Không task feature nào được gọi độc lập ở thời điểm hiện tại.

## Phase 1 — Baseline và gate

**Mục tiêu:** bảo vệ hành vi cũ và xác lập điều kiện trước task feature. **Workshop 35 phút:** T001 (liên kết D03-02) là lựa chọn duy nhất đã được Human chọn; độc lập với BR feature, nhưng cần DB test tách biệt có thể reset.

- [ ] T001 Bổ sung integration test HT-API-13 cho hai Patient: mỗi người chỉ nhận appointment của mình và giữ JSON `{data: [...]}` trong `tests/api.test.js` (D03-02; HT-US-05; HT-AC-05.1 phần API; HT-BR-03/11; precondition DB test riêng và fixture seed).
- [ ] T002 Bổ sung ma trận kiểm chứng request/response/error cho HT-API-01–16, tập trung các endpoint chưa có test, trong `tests/api.test.js` hoặc test file phù hợp dưới `tests/` (D03-01; HT-BR-01–16; phụ thuộc DB test riêng; có thể làm sau T001, không thay contract).
- [ ] T003 BLOCKED: ghi quyết định scope release, US-05 Must/Should, BR-01–24 áp dụng, owner/ngày/nguồn và AC-US có Given–When–Then vào tài liệu Day 2 và `spec.md`/`contracts/feature-interfaces.md` theo Human review (R-01/R-02/R-03; không phải coding; phụ thuộc Human, không tự điền).

**Checkpoint:** T001/T002 không chứng minh feature mới sẵn sàng. T003 phải được giải quyết trước T004–T034; nếu quyết định làm đổi thiết kế B, cập nhật plan/contracts/tasks trước coding.

## Phase 2 — Foundation chung cho feature (BLOCKED bởi T003)

- [ ] T004 BLOCKED: xác nhận field/constraint/status và migration cho `Waiting Request`, `Offer`, `Coordination Work` trong `src/db/migrate.js` theo `data-model.md` sau khi BR-02/05/08–10/18–22 được duyệt (US-01/09/11; AC-US: chưa có; phụ thuộc T003; không tự đặt unique offer hay timeout).
- [ ] T005 BLOCKED: kiểm đường `seed`/startup không ghi đè state feature và việc còn dở trong `src/db/seed.js`, `server.js` (US-09/10; BR-20/22; HT-GAP-01/02; phụ thuộc T004 và AC restart).
- [ ] T006 BLOCKED: tạo repository state/claim có SQL tham số và chuyển trạng thái có điều kiện trong `src/repositories/` (US-06/09/11; BR-09/20/22; phụ thuộc T004 và state đã duyệt; tên file cụ thể quyết định khi chia module).
- [ ] T007 BLOCKED: tạo test hạ tầng feature với DB test tách biệt, không reset DB cần giữ, trong `tests/` (US-01/03/06/07/09/11; AC-US: chưa có; phụ thuộc T003/T004; giữ 14 test cũ).

## Phase 3 — US-01: ghi nhận nhu cầu chờ (Must có điều kiện)

**Mục tiêu:** Patient ghi/xem nhu cầu của chính mình. **Kiểm chứng độc lập sau gate:** AC-US-01 cần xác nhận trường hợp hợp lệ, thiếu dữ liệu, quyền owner và lifecycle.

- [ ] T008 [US-01] BLOCKED: viết contract/integration tests cho `POST /api/waiting-requests`, `GET /api/my-waiting-requests` trong `tests/` (FR-C01; BR-02/05/16/18/21; AC-US-01 chưa có; phụ thuộc T003/T004/T007).
- [ ] T009 [US-01] BLOCKED: triển khai repository Waiting Request, lọc theo owner và dữ liệu đã duyệt trong `src/repositories/` (FR-C01; BR-02/05/18/21; phụ thuộc T004/T008).
- [ ] T010 [US-01] BLOCKED: triển khai service validation/ownership/lifecycle Waiting Request trong `src/services/` (FR-C01; BR-02/05/16/18; phụ thuộc T009).
- [ ] T011 [US-01] BLOCKED: gắn hai API mới theo contract đã duyệt trong `src/routes/`, `server.js` (FR-C01; BR-02/16/18; phụ thuộc T010; không đổi API cũ).
- [ ] T012 [US-01] BLOCKED: thêm UI Patient ghi/xem nhu cầu trong `public/` theo trường/consent được duyệt (FR-C01; BR-02/16/18; phụ thuộc T011).

## Phase 4 — US-06: slot cần xét (Must có điều kiện; chọn vòng AC đầu)

**Mục tiêu:** trigger hợp lệ được ghi bền để xét điều phối. **Kiểm chứng độc lập sau gate:** AC-US-06 phân biệt slot `available` với slot đủ điều kiện và nêu nguồn hủy/tạo/mở.

- [ ] T013 [US-06] BLOCKED: viết tests trigger/eligibility và không đổi HT-API-10/11/16 trong `tests/` (FR-C02; BR-01/15/19/24; AC-US-06 chưa có; phụ thuộc T003/T007).
- [ ] T014 [US-06] BLOCKED: ghi Coordination Work bền từ trigger được duyệt qua `src/services/appointmentService.js`, `src/services/slotService.js`, repository liên quan; kiểm HT-GAP-10 (FR-C02; BR-01/15/19/22/24; phụ thuộc T005/T006/T013).
- [ ] T015 [US-06] BLOCKED: nếu Human duyệt staff review API, triển khai `POST /api/slots/{slotId}/coordination-review` trong `src/routes/`, `src/services/` (FR-C02; BR-01/16/24; phụ thuộc T014 và quyết định API-vs-trigger; nếu không duyệt, loại task này khỏi scope).

## Phase 5 — US-07: chọn candidate (Must có điều kiện; chọn vòng AC đầu)

**Mục tiêu:** áp policy y tế/vận hành đã duyệt, không tự xếp ưu tiên. **Kiểm chứng độc lập sau gate:** AC-US-07 có candidate, không candidate, đồng hạng, thiếu dữ liệu, xung đột patient.

- [ ] T016 [US-07] BLOCKED: viết tests policy matching/exception trong `tests/` (FR-C03; BR-03–08/14/18; AC-US-07 chưa có; phụ thuộc T003/T011/T014).
- [ ] T017 [US-07] BLOCKED: thêm truy vấn candidate từ Waiting Request/Slot/Doctor theo field được duyệt trong `src/repositories/` (FR-C03; BR-03–08/14/18; phụ thuộc T009/T014/T016).
- [ ] T018 [US-07] BLOCKED: triển khai policy chọn candidate và kết quả không chọn được trong `src/services/` (FR-C03; BR-03–08/14/18/22; phụ thuộc T017; HT-GAP-03 không là invariant hiện có).

## Phase 6 — US-11: phát hành offer (Must có điều kiện)

**Mục tiêu:** nối candidate với offer và việc đến hạn bền. **Kiểm chứng độc lập sau gate:** AC-US-11 xác định ai phát hành, khi nào patient được xem/nhận, outcome nếu thất bại.

- [ ] T019 [US-11] BLOCKED: viết tests phát hành/duplicate/failure theo contract được duyệt trong `tests/` (FR-C04; BR-09/10/16–18/20/22; AC-US-11 chưa có; phụ thuộc T003/T018).
- [ ] T020 [US-11] BLOCKED: ghi Offer và Coordination Work trong một transaction bằng `src/repositories/`, `src/services/` (FR-C04; BR-08–10/17/20/22; phụ thuộc T006/T018/T019; chưa tự chọn một offer mở/slot).

## Phase 7 — US-02: Patient xem offer (Must có điều kiện)

- [ ] T021 [US-02] BLOCKED: viết tests owner/privacy cho `GET /api/my-offers` trong `tests/` (FR-C04; BR-09/10/16–18; AC-US-02 chưa có; phụ thuộc T020).
- [ ] T022 [US-02] BLOCKED: triển khai read API owner và UI Patient xem offer trong `src/routes/`, `src/services/`, `src/repositories/`, `public/` (FR-C04; BR-09/10/16–18; phụ thuộc T021; không suy notification ngoài app).

## Phase 8 — US-03: accept offer (Must có điều kiện; chọn vòng AC đầu)

- [ ] T023 [US-03] BLOCKED: viết tests owner/accept, phản hồi lặp/muộn, slot đổi và race accept↔booking/timeout trong `tests/` (FR-C05; BR-09–11/14/15/19/20/23; AC-US-03 chưa có, AC-HT-01/02 giữ invariant; phụ thuộc T020/T022).
- [ ] T024 [US-03] BLOCKED: triển khai accept chuyển state có điều kiện và booking transaction **chỉ nếu BR-11 duyệt** trong `src/services/`, `src/repositories/`, `src/routes/` (FR-C05; BR-09–11/14/15/19/20/23; phụ thuộc T023; giữ HT-API-12/16).
- [ ] T025 [US-03] BLOCKED: thêm phản hồi accept trên UI Patient trong `public/` theo outcome được duyệt (FR-C05; BR-11/16/20; phụ thuộc T024).

## Phase 9 — US-04: decline offer (Must có điều kiện)

- [ ] T026 [US-04] BLOCKED: viết tests decline/owner/lặp/muộn và hậu quả waitlist trong `tests/` (FR-C05; BR-09/10/12/16/20; AC-US-04 chưa có; phụ thuộc T020/T022).
- [ ] T027 [US-04] BLOCKED: triển khai decline trong `src/services/`, `src/repositories/`, `src/routes/` và UI Patient `public/` (FR-C05; BR-09/10/12/16/20; phụ thuộc T026; không tự quyết patient còn ở waitlist).

## Phase 10 — US-09: timeout (Must có điều kiện)

- [ ] T028 [US-09] BLOCKED: viết tests deadline/timezone, quét không cần request, restart và accept↔timeout trong `tests/` (FR-C06; BR-10/13/19/20/22; AC-US-09 chưa có; phụ thuộc T020 và chuẩn giờ nghiệp vụ được duyệt; HT-GAP-23).
- [ ] T029 [US-09] BLOCKED: triển khai scanner trong app process với claim/state PostgreSQL bền trong `server.js`, `src/services/`, `src/repositories/` (FR-C06; BR-10/13/19/20/22; phụ thuộc T005/T006/T028; không hứa đúng hạn khi app tắt).

## Phase 11 — US-10: điều phối tiếp (Must có điều kiện)

- [ ] T030 [US-10] BLOCKED: viết tests tiếp tục sau decline/timeout, hết candidate và retry trong `tests/` (FR-C06; BR-07–09/12/13/15/20/22; AC-US-10 chưa có; phụ thuộc T018/T027/T029).
- [ ] T031 [US-10] BLOCKED: triển khai xét candidate tiếp và kết quả dừng/can thiệp theo policy trong `src/services/`, `src/repositories/` (FR-C06; BR-07–09/12/13/15/20/22; phụ thuộc T030).

## Phase 12 — US-05/08: Staff theo dõi (Should trong spec; US-05 priority còn lệch backlog)

- [ ] T032 [US-05] BLOCKED: triển khai staff view Waiting Request cùng tests quyền/privacy trong `src/routes/`, `src/services/`, `src/repositories/`, `public/`, `tests/` (FR-C07; BR-02/16/18/21; AC-US-05 chưa có; phụ thuộc T011 và quyết định priority US-05).
- [ ] T033 [US-08] BLOCKED: triển khai staff view Offer và ngoại lệ cùng tests quyền/privacy trong `src/routes/`, `src/services/`, `src/repositories/`, `public/`, `tests/` (FR-C07; BR-09/10/16/18/21; AC-US-08 chưa có; phụ thuộc T020/T029).

## Phase 13 — Polish và cross-cutting

- [ ] T034 BLOCKED: kiểm đủ race, restart, privacy, 16 API cũ/14 test cũ và chạy lint/test trên DB thử nghiệm theo `tests/`, `specs/001-dynamic-appointment-waitlist/quickstart.md` (FR-C01–07; AC-US cần duyệt; AC-HT-01/02/03; phụ thuộc các story thuộc release và T001/T002).

## Dependency và workshop

`T003 → T004–T034` là gate quyết định, không phải việc AI có thể tự hoàn tất. Chuỗi tối thiểu có điều kiện: `T004/T006/T007 → US-01 (T008–T012) + US-06 (T013–T015 nếu duyệt) → US-07 (T016–T018) → US-11 (T019–T020) → US-02 (T021–T022) → US-03/04/09 → US-10 → T034`. US-05/08 theo quyền và priority sau khi state nguồn có thật. Task US-07/11/02/03/04/09/10 **không độc lập** vì cần dữ liệu và outcome upstream. Không gắn `[P]` cho task feature khi policy/state và file cụ thể còn mở.

**Workshop đã chọn:** T001 ↔ D03-02. Phù hợp 35 phút chỉ nếu có `DATABASE_URL` trỏ DB test riêng có thể reset, fixture hai Patient và baseline test chạy được. Task này kiểm hành vi cũ, không phê duyệt BR/AC feature. Không chọn thêm task workshop thứ hai.

## Kiểm tra trước khi tick `[X]`

Chỉ tick task khi đúng phạm vi và dependency của nó đã hoàn tất, có test/evidence tương ứng. Riêng T001 chỉ tick sau khi test owner HT-API-13 chạy trên DB test an toàn và pass. Không tick T003 bằng quyết định ngầm, không tick các task `BLOCKED` chỉ vì đã viết outline.
