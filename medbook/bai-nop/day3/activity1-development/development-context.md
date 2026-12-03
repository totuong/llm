# Development Context — D03-02

**Task được Human chọn:** D03-02 (xác nhận trong hội thoại). Nguồn task: [task-plan.md](./task-plan.md). Tài liệu này chỉ cung cấp bối cảnh cho kiểm chứng quyền xem appointment của Patient qua HT-API-13; không triển khai code hay mở rộng feature.

## 1. Objective và phạm vi

| Mục | Liên hệ D03-02 và cách dự kiến dùng |
| --- | --- |
| Mục tiêu | Bổ sung bằng chứng test rằng Patient A gọi `GET /api/my-appointments` chỉ nhận appointment của mình, không thấy appointment của Patient B, và giữ response hiện hữu. Đây là task kiểm chứng hành vi cũ, không phải API mới. |
| Phạm vi | API integration test cho HT-API-13 và dữ liệu hai Patient trong test DB. Không sửa nghiệp vụ, schema, UI hay response/error hiện hữu. |
| Giới hạn AC | HT-AC-05.1 bao gồm cả giao diện và nhãn trạng thái; D03-02 chỉ kiểm phần API về owner và dữ liệu trả về. Không tuyên bố đã phủ toàn bộ HT-AC-05.1 bằng một test API. |

## 2. US, AC, BR và nguồn

| ID | Nguồn | Liên hệ D03-02 |
| --- | --- | --- |
| HT-US-05 | [context 03](../../../context/boi-canh-chung/03-user-story-va-tieu-chi.md) | Patient xem lịch và trạng thái của mình. Task chỉ kiểm đường API hỗ trợ story. |
| HT-AC-05.1 | [context 03](../../../context/boi-canh-chung/03-user-story-va-tieu-chi.md) | Lịch của Patient được hiển thị mới nhất trước, có bác sĩ/chuyên khoa/phòng/hình thức/trạng thái; phần owner và dữ liệu API là chứng cứ thành phần. |
| HT-BR-03/11 | [context 02](../../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md) | Patient chỉ xem lịch của mình; Staff có quyền xem mọi lịch qua API khác. D03-02 giữ ranh giới này. |
| HT-API-13 | [context 05](../../../context/boi-canh-chung/05-api.md) | `GET /api/my-appointments`, chỉ Patient, sắp ngày/giờ giảm dần. Test kiểm contract hiện hành, không tạo contract mới. |
| US/BR/AC feature mới | [spec](../../../specs/001-dynamic-appointment-waitlist/spec.md), [contracts](../../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) | **Không áp dụng** cho D03-02. BR-01–24 và AC-US đang mở; không dùng chúng để định nghĩa expected result của API cũ. |

## 3. Luồng hiện trạng cần giữ

1. Request `GET /api/my-appointments` đi qua `demoAuth`, rồi `requireRole("patient")` trong [appointments.routes.js](../../../src/routes/appointments.routes.js). `demoAuth` đọc `X-Demo-User-Id` và đặt `req.user`; role khác bị từ chối.
2. Route chuyển **`req.user.patientId`**, không lấy patient ID từ query/body, tới `listMyAppointments` trong [appointmentService.js](../../../src/services/appointmentService.js).
3. `listByPatient` trong [appointmentRepository.js](../../../src/repositories/appointmentRepository.js) lọc `a.patient_id = $1`, dùng SQL tham số và trả danh sách theo `s.date desc, s.start_time desc`.
4. Route trả JSON `{ data: [...] }`. Việc xác định owner hiện dựa trên Patient ID từ demo auth; task test nên quan sát dữ liệu trả về, không suy ra auth production an toàn.

## 4. Module, UI, API, utility và cách dùng

| Thành phần hiện có | Dùng cho D03-02 / thay đổi dự kiến |
| --- | --- |
| [tests/api.test.js](../../../tests/api.test.js) | Nơi có harness `node:test`, `assert`, `request`, `headers`, server thử nghiệm và reset dữ liệu. D03-02 chỉ dự kiến bổ sung test vào vùng này; chưa có test HT-API-13 theo [context 09](../../../context/boi-canh-chung/09-truy-vet.md). |
| [appointments.routes.js](../../../src/routes/appointments.routes.js) | Đọc để xác nhận middleware, source của patientId và response. Không dự kiến sửa. |
| [appointmentService.js](../../../src/services/appointmentService.js) | Đọc để xác nhận đường gọi `listMyAppointments`; không dự kiến sửa. |
| [appointmentRepository.js](../../../src/repositories/appointmentRepository.js) | Đọc để xác nhận filter owner, các field DTO và thứ tự; không dự kiến sửa. |
| [demoAuth.js](../../../src/middleware/demoAuth.js), [requireRole.js](../../../src/middleware/requireRole.js) | Đọc để hiểu danh tính và role test; không thay auth/permission. |
| [seed.js](../../../src/db/seed.js) | Fixture sẵn có: user 1 → Patient 1/appointment 1; user 3 → Patient 2/appointment 2. Reset test có thể xóa bảng; chỉ sử dụng trên DB test tách biệt. |
| [pool.js](../../../src/db/pool.js), [server.js](../../../server.js), [package.json](../../../package.json) | Xác nhận `DATABASE_URL`, startup `migrateAndSeed({reset:true})`, script test. Không đổi cấu hình trong task này. |
| [public/](../../../public/) | UI “Lịch của tôi” là consumer của HT-API-13 nhưng nằm ngoài phạm vi D03-02; test API không chứng minh nhãn/trình bày UI của HT-AC-05.1. |

## 5. Entity, DTO và trạng thái

| Dữ liệu | Liên hệ D03-02 |
| --- | --- |
| `users.patient_id`, `patients.id` | Mapping danh tính demo → owner. Seed dùng user ID 1 và 3 cho hai Patient khác nhau; test cần phân biệt **user ID** với **patient ID** dù fixture hiện có cùng số. |
| `appointments.patient_id`, `slot_id`, `status`, `type` | `patient_id` là điều kiện lọc; test xác nhận không lộ appointment owner khác. Không thay entity hay trạng thái. |
| DTO của HT-API-13 | Repository trả `id`, `patientId`, `patientName`, `patientPhone`, `slotId`, `status`, `type`, `createdAt`, thông tin doctor/specialization/room/date/time. Response bọc trong `data`; không thêm field bắt buộc. |
| Trạng thái `booked`, `confirmed`, `cancelled` | Đã có theo [context 04](../../../context/boi-canh-chung/04-du-lieu.md). Seed cung cấp một lịch `booked` của Patient 1 và một lịch `confirmed` của Patient 2; D03-02 không định nghĩa trạng thái mới. |

## 6. Convention, constitution và constraint

- Backend CommonJS, Express 4, `pg`; test dùng `node:test` và `node:assert/strict` theo [package.json](../../../package.json) và [tests/api.test.js](../../../tests/api.test.js). D03-02 dự kiến theo cách viết test hiện hữu.
- Giữ request/response/error của 16 API cũ và không thêm dependency runtime theo [context 10](../../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md), [plan](../../../specs/001-dynamic-appointment-waitlist/plan.md) và [Blueprint](../../day2/04-architecture-blueprint.md). D03-02 chỉ kiểm chứng một contract cũ.
- [.specify constitution](../../../.specify/memory/constitution.md) vẫn là template chưa ratify; các constraint có nội dung nằm ở [context 10](../../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md). Không suy ra một quy tắc constitution chưa được điền.
- [contracts/feature-interfaces.md](../../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) chỉ mô tả API feature mới dự kiến; không áp vào HT-API-13.

## 7. Dependency và rủi ro kỹ thuật

| Mục | Liên hệ D03-02 |
| --- | --- |
| DB test riêng | `tests/api.test.js` gọi `migrateAndSeed({reset:true})` trước suite và mỗi test; [pool.js](../../../src/db/pool.js) mặc định trỏ DB phát triển nếu thiếu `DATABASE_URL`. **Precondition bắt buộc:** xác nhận `DATABASE_URL` trỏ DB test có thể reset, không chứa dữ liệu cần giữ. |
| Fixture hai Patient | Seed có dữ liệu phù hợp, nhưng test cần xác nhận fixture thực chạy trên DB test trước khi kết luận. Nếu thay fixture, chỉ dùng dữ liệu test; không đổi seed production vì D03-02. |
| Độ phủ | [context 09](../../../context/boi-canh-chung/09-truy-vet.md) ghi HT-API-13 chưa có test. Test mới bảo vệ quyền owner của endpoint này, không thay toàn bộ ma trận 16 API/14 test cũ. |
| Auth demo | Header `X-Demo-User-Id` có thể giả mạo theo [context 08](../../../context/boi-canh-chung/08-khoang-trong.md). Test owner trong cơ chế hiện hữu không chứng minh production authentication. |
| Timezone/HT-GAP-23 | DTO có ngày/giờ và sort; task không tính deadline hoặc so UTC với giờ địa phương. Nếu assertion về thứ tự phụ thuộc ngày/giờ fixture, kiểm dữ liệu seed thực thay vì tự suy timezone mới. |
| HT-GAP-03 | Patient overlap chưa được chặn; D03-02 không kiểm hoặc sửa quy tắc này. |

## 8. Assumptions và câu hỏi Human

- **Đã xác nhận trong hội thoại:** chọn D03-02. Ô người duyệt/ngày/phạm vi chốt trong [task-plan.md](./task-plan.md) vẫn chưa được điền; danh tính người duyệt và ngày phê duyệt chính thức: **[CẦN XÁC NHẬN]**.
- **[CẦN XÁC NHẬN]** `DATABASE_URL` nào là DB test tách biệt có thể bị reset. Không chạy suite khi chưa xác định được điều này.
- **[CẦN XÁC NHẬN]** Nếu test quan sát thấy response khác mô tả hiện trạng, Human muốn ghi finding hay mở task sửa riêng? D03-02 hiện chỉ được chọn để bổ sung kiểm chứng, không tự sửa contract/BR.
- **[CẦN XÁC NHẬN]** Phạm vi chốt có gồm assertion thứ tự/field DTO của HT-API-13 hay chỉ ownership? Mặc định bối cảnh này giữ phạm vi task-plan: owner và response hiện hữu, không claim phủ toàn bộ UI AC.
