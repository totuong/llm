# Development Context — T007 Core Matching & Offer Creation

> **Bản chụp trước triển khai T007.** Các ghi chú về đặc tả chưa có, file dự kiến và quyết định còn mở phản ánh thời điểm lập kế hoạch. Xem [đặc tả hiện hành](../../../doc/specs/waitlist-feature.md), [coding log](coding-log.md) và [báo cáo review](review-report.md) để đối chiếu trạng thái mới nhất.

Tài liệu này chắt lọc ngữ cảnh cho **T007** trong [task-plan.md](task-plan.md): nhận tín hiệu slot khả dụng, xếp hạng ứng viên, kiểm tra lại điều kiện và tạo một offer `pending` kèm việc giữ slot. **Chưa sinh mã nguồn.** Nguồn đối chiếu hiện có: [Architecture Blueprint](../../day2/ArchitectureBlueprint.md), [Requirement Traceability](../../day2/RequirementTraceability.md), [Business Rules](../../day1/BusinessRules.md), [User Stories](../../day1/UserStories.md), [Acceptance Criteria](../../day1/AcceptanceCriteria.md), [Requirement Review](../../day1/RequirementReview.md). `doc/specs/waitlist-feature.md` **không tồn tại trong workspace hiện tại**; các mã `US-xx`, `BR-01..BR-08`, DDL/DTO/API frozen và mapping mục 6 vì vậy **Cần xác nhận**, không được suy diễn từ tài liệu Day 1/Day 2.

## 1. User Story (`US-xx`) & Acceptance Criteria trực tiếp

**Mã `US-xx` theo frozen spec: Cần xác nhận.** Mã tương ứng có căn cứ trong [User Stories](../../day1/UserStories.md): `WL-Y-02` xếp hạng, `WL-Y-03` xử lý slot tuần tự, `WL-Y-04` tối đa một offer `pending`/Patient, `WL-Y-05` loại lịch trùng, `WL-Y-06` tạo/gửi offer; `WL-P-07` không nhận offer trùng lịch. `WL-Y-01` là đầu vào event từ T005. `WL-P-05`, `WL-Y-07/08/10` thuộc T008/T009, chỉ là ranh giới tích hợp của T007.

| AC hiện có | Given | When | Then | Giới hạn T007 |
| --- | --- | --- | --- | --- |
| `AC-Y06-01` | Có slot vừa trống, Patient phù hợp, không có appointment hoạt động trùng giờ và không có offer `pending` khác. | Dispatcher xử lý slot theo giờ khám gần nhất, xếp hạng theo ưu tiên y tế, bác sĩ/chuyên khoa và `created_at`. | Tạo offer `pending`, giữ slot; thông báo Patient kèm hạn 15 phút thuộc ranh giới T010. | T007 chịu trách nhiệm chọn/giữ/tạo offer; giao hàng notification do T010. |
| `AC-Y06-05` | Slot không còn khả dụng hoặc ứng viên đã có lịch `booked`/`confirmed` trùng giờ hoặc offer `pending` khác. | T007 kiểm tra lại trước khi tạo offer. | Không gửi/tạo thêm offer `pending` cho ứng viên không hợp lệ. | Cách tiếp tục khi slot mất khả dụng sau gửi **Cần xác nhận**, ngoài nhánh tạo ban đầu. |
| `AC-Y06-03` | Slot/offer không ở trạng thái cho phép xử lý hoặc dữ liệu không hợp lệ. | Dispatcher nhận công việc tạo offer. | Từ chối thao tác; không tạo kết quả điều phối mới. | Mã lỗi, trạng thái cuối và hợp đồng phản hồi **Cần xác nhận**. |

AC `AC-Y06-02/04` và `AC-Y07-*` dùng để kiểm tra bàn giao Decline/timeout cho T008/T009, **không** là phần xử lý của T007. Các AC mã `US-xx`/Given–When–Then từ frozen spec chỉ có thể chốt sau khi file được cung cấp.

## 2. Frozen Business Rules (`BR-01 → BR-08`) và NFRs áp dụng

**Không thể xác nhận nội dung hoặc ánh xạ `BR-01..BR-08`** vì frozen spec vắng mặt. Những rule đã được Human duyệt ở [Business Rules](../../day1/BusinessRules.md) và trực tiếp chi phối T007 là:

| Rule có căn cứ | Nội dung trực tiếp cho T007 | Frozen `BR-xx` |
| --- | --- | --- |
| `HT-BR-17` | Xếp ứng viên theo ưu tiên y tế Khẩn cấp > Ưu tiên > Thường; phù hợp bác sĩ/chuyên khoa; `created_at` sớm nhất. | **Cần xác nhận** |
| `HT-BR-19` | Xử lý slot tuần tự theo giờ khám gần nhất; một offer `pending`/Patient; loại lịch `booked`/`confirmed` trùng giờ. | **Cần xác nhận** |
| `HT-BR-18` | Offer được tạo và gửi có hạn 15 phút; T007 phải bàn giao dữ liệu deadline/gửi cho T009/T010. | **Cần xác nhận** |
| `HT-BR-23` | Slot tạm khóa khi offer `pending`; không cho Patient khác đặt trực tiếp. | **Cần xác nhận** |
| `HT-BR-24` | Cạnh tranh cùng offer/slot theo first-commit-wins; bên đến sau bị từ chối. | **Cần xác nhận** |
| `HT-BR-25` | T007 chỉ nhận trigger từ appointment bị hủy giải phóng slot hoặc Staff mở lại slot. | **Cần xác nhận** |

NFR trực tiếp: transaction/lock để tránh hai offer `pending` cho cùng Patient/slot (`RR-N-016/017` đã chốt nguyên tắc), idempotency khi event được giao lại hoặc app restart (`RR-N-019`), giới hạn dữ liệu y tế trong event/log (`RR-N-020`). Tần suất xử lý, SLA, cách gửi notification thất bại, múi giờ và tie-break slot cùng giờ **Cần xác nhận** (`RR-N-018/022`, `RR-E-011`, `RR-A-023`, `RR-M-024`). Không tự lấy các NFR này làm rule nghiệp vụ mới.

## 3. Module / UI component liên quan

T007 là backend service; **không có UI component cần sửa trực tiếp**. Giao diện Patient nhận offer là T012; UI Staff là T013. Module trực tiếp: dispatcher/ranking service, WaitingList/Offer/Event repository, slot/appointment repository và PostgreSQL. Notification service (T010) là consumer sau khi offer được ghi; scheduler (T009) xử lý deadline về sau. Các module này là tên từ [Architecture Blueprint](../../day2/ArchitectureBlueprint.md), không phải mapping mục 6 của frozen spec.

## 4. Service, API hoặc utility hiện có cần Reuse / Extend

| Thành phần hiện có | Cách T007 dùng hoặc cần phối hợp |
| --- | --- |
| `db/pool.getClient()` | Dùng transaction `begin`/`commit`/`rollback` và giải phóng client theo mẫu service hiện có. |
| `slotRepository.findForUpdate(client, slotId)` | Khóa slot và đọc `status` trước khi giữ; phải kiểm tra lại trạng thái ngay trong transaction. |
| `slotRepository.updateStatus(client, slotId, status)` | Đổi slot sang `booked` khi giữ cho offer, nếu frozen data model xác nhận cách biểu diễn này. |
| `appointmentRepository.countActiveBySlot` và truy vấn appointment hiện có | Chỉ đủ kiểm tra có lịch hoạt động **trên cùng slot**; cần truy vấn mới cho lịch **cùng Patient trùng thời gian**. Không dùng `countActiveBySlot` để thay quy tắc `HT-BR-19`. |
| `doctorRepository`, `slotRepository` | Lấy doctor/specialization và giờ slot cho xếp hạng; truy vấn mới ở repository phải dùng SQL tham số. |
| `httpError`, `required`, `toInt` | Quy ước lỗi/chuẩn hóa có sẵn; `toInt` hiện dùng `parseInt` nên chấp nhận chuỗi hậu tố, cần lưu ý với input từ event/API. |

T007 **không** cần route HTTP mới; đầu vào dự kiến là event `SlotAvailable` từ T005, hợp đồng event chính thức **Cần xác nhận mục 5**. Các API hủy hiện có `POST /api/appointments/:id/cancel` và Staff mở slot `PUT /api/slots/:id` giữ path/response và chỉ là producer của event. `POST /api/appointments` là đường đặt trực tiếp được T006 bảo vệ trước khi T007 tạo hold.

## 5. Data entity, DDL SQL, DTO và State Machine bị ảnh hưởng

| Entity / artifact | Hiện trạng có căn cứ | Phần T007 cần; frozen spec **Cần xác nhận** |
| --- | --- | --- |
| `patients`, `users` | `patients(id,name,phone)`; `users.patient_id`, role `patient`/`staff`. Không có mức ưu tiên y tế. | Patient ID cho candidate; nơi lưu/nguồn và quyền cập nhật mức ưu tiên y tế chưa được chốt (`RR-A-007`). |
| `specializations`, `doctors`, `slots` | Doctor thuộc specialization; `slots(id,doctor_id,date,start_time,end_time,status)` với `status ∈ {available,booked}`. | Match theo bác sĩ/chuyên khoa và thời gian; giữ slot cho offer theo model frozen, tránh nhầm với slot Staff chặn. |
| `appointments` | `patient_id`, `slot_id`, `status ∈ {booked,confirmed,cancelled}`; unique index `one_active_appointment_per_slot` trên `slot_id` khi `booked`/`confirmed`. | Truy vấn lịch hoạt động của **Patient** chồng khung giờ candidate; T007 không tạo appointment. |
| WaitingListEntry/SlotOffer/hold/event (tên từ blueprint) | Chưa tồn tại trong code. | Cần entry có `created_at`, tiêu chí match; offer `pending`, Patient/slot ID và deadline; hold cho slot; event ID để dedupe. **DDL SQL, tên bảng/cột, FK/index/constraint phải lấy từ mục 4 frozen spec**; không thể chép DDL giả. |
| DTO `SlotAvailable`/`OfferIssued` (tên từ blueprint) | Chưa có contract trong code. | T007 cần nhận slot ID + nguồn event, xuất offer ID/Patient ID/slot ID/deadline cho T010/T009; payload, tên event, mã trạng thái **Cần xác nhận mục 5**. |

**State Machine tối thiểu có căn cứ:** `slots.available → booked` khi giữ offer; offer chưa tồn tại → `pending` nếu ứng viên hợp lệ; không tạo appointment cho tới `Accepted` ở T008. Sau `Declined`/`Expired`, chuyển lượt và mở slot khi hết ứng viên là trách nhiệm T008/T009 theo `HT-BR-18/23`. Trạng thái WaitingListEntry và trạng thái sau Staff thu hồi **Cần xác nhận**. Vì frozen DDL không có, phần này **không** là DDL/DTO triển khai sẵn.

## 6. Đường dẫn file thật cần đọc/sửa

| Vai trò đối với T007 | Đường dẫn **đã tồn tại** trong repo | Đọc / sửa |
| --- | --- | --- |
| Transaction và kết nối | [`src/db/pool.js`](../../../src/db/pool.js) | Đọc |
| Schema hiện hành và tiền đề T002 | [`src/db/migrate.js`](../../../src/db/migrate.js) | Đọc; T007 không trực tiếp sửa nếu T002 hoàn tất |
| Mẫu transaction và trigger tiền đề T005 | [`src/services/appointmentService.js`](../../../src/services/appointmentService.js) | Đọc |
| Mở slot tiền đề T005 | [`src/services/slotService.js`](../../../src/services/slotService.js) | Đọc |
| SQL slot/doctor/appointment | [`src/repositories/slotRepository.js`](../../../src/repositories/slotRepository.js), [`src/repositories/doctorRepository.js`](../../../src/repositories/doctorRepository.js), [`src/repositories/appointmentRepository.js`](../../../src/repositories/appointmentRepository.js) | Đọc; sửa repository cần thiết khi mục 6 được xác nhận |
| Lỗi/validation | [`src/errors.js`](../../../src/errors.js), [`src/utils/validate.js`](../../../src/utils/validate.js) | Đọc |
| Kiểm thử luồng hiện có | [`tests/api.test.js`](../../../tests/api.test.js) | Đọc; test T007/T014 có thể thêm sau khi contract chốt |

**File dự kiến mới nhưng chưa phải “file thật”:** `src/services/waitlistService.js`, `src/repositories/waitlistRepository.js` trong [task-plan.md](task-plan.md). Chúng **chưa tồn tại** và không thể xác nhận “theo đúng mục 6” khi `doc/specs/waitlist-feature.md` vắng mặt. Không tạo/sửa file mới ở bước chắt lọc ngữ cảnh này.

## 7. Coding conventions & technical constraints

- Codebase dùng Node.js CommonJS (`require`, `module.exports`), Express 4, `pg`, PostgreSQL; không ORM/TypeScript. SQL viết tham số `$1…`, tên cột trả về camelCase bằng alias, route nhận/trả JSON `{data}`/`{error}`. Giữ API hiện có tương thích ngược.
- Nghiệp vụ/giao dịch ở service, SQL ở repository; mẫu transaction hiện có là `getClient()` → `begin` → `commit` hoặc `rollback` → `release` trong `finally`. Không giữ transaction mở trong lúc gửi notification ngoài DB.
- Chỉ hai vai trò login `patient`/`staff`; doctor là dữ liệu. T007 chạy nội bộ qua event, không tự thêm role hoặc endpoint công khai.
- `slots.status` được lưu riêng khỏi appointment; slot `booked` có thể là Staff chặn không có lịch. Unique index appointment không bảo vệ offer/hold. Seed hiện chạy khi startup và có thể ghi đè dữ liệu mẫu; T003 phải xử lý trước khi test recovery.
- ESLint 8 với `eslint:recommended`, `no-unused-vars`, `no-undef`, dấu `;`; `npm run lint`, test Node `node --test` trên PostgreSQL thật. Test hiện có reset DB; không chạy `npm test` trên DB phát triển nếu chưa đặt `DATABASE_URL` test riêng.

## 8. Dependencies & technical risks

**Task dependency:** T001 (frozen spec/decision) → T002 (schema) → T004 (repository); T005 (trigger) và T006 (chặn đặt trực tiếp) phải sẵn sàng trước T007. T010 notification và T008/T009 Accept/Decline/timeout là consumer/tiếp nối sau T007, không được âm thầm nhập hết vào một commit không review.

| Rủi ro | Điểm kiểm soát trực tiếp cho T007 |
| --- | --- |
| Hai event hoặc hai slot cùng chọn một Patient | Kiểm tra trong transaction và ràng buộc DB tối đa một offer `pending`/Patient; retry event phải idempotent (`HT-BR-19/24`). |
| Đặt trực tiếp hoặc Staff đổi slot giữa lúc rank và giữ | Khóa/kiểm tra lại slot ngay trước ghi; kết quả rank không là reservation. Cùng thứ tự khóa với đường đặt/hủy/Staff để giảm deadlock. |
| Hai offer cho một slot | Ràng buộc DB trên offer/hold hiệu lực theo frozen model; unique index appointment hiện có **không đủ**. |
| Event được xử lý lại sau crash | Lưu event ID/dấu xử lý bền vững, tạo offer và đánh dấu kết quả trong ranh giới nhất quán; không dùng timer bộ nhớ làm nguồn sự thật. |
| Match lịch trùng sai | So sánh khoảng giờ của tất cả appointment `booked`/`confirmed` của Patient, không chỉ `slot_id`; múi giờ slot **Cần xác nhận**. |
| Deadline không khớp notification | `HT-BR-18` tính 15 phút từ tạo **và gửi**; không tự chọn bắt đầu đếm khi notification chưa giao thành công (`RR-N-018`). |

## 9. Assumptions / điểm cần Human xác nhận

1. **Cần xác nhận:** Vị trí/bản đúng của `doc/specs/waitlist-feature.md`, mã `US-xx`, nội dung `BR-01..BR-08`, NFR frozen, DDL SQL, DTO, API/event contract và Component → File Mapping mục 6. Không có căn cứ để gắn mã này cho `WL-*`/`HT-BR-*` theo suy đoán.
2. **Cần xác nhận:** Nguồn, người xác định và thời điểm hiệu lực của ưu tiên y tế; field nào T007 được phép đọc (`RR-A-007`).
3. **Cần xác nhận:** Cách phá hòa giữa slot cùng giờ; ngưỡng slot sát giờ khám; quy ước giờ/múi giờ (`RR-E-011`, `RR-A-006/023`, `RR-N-022`).
4. **Cần xác nhận:** Vòng đời/điều kiện đủ của WaitingListEntry và hành vi khi không còn ứng viên (`RR-M-001/010`); không tự tạo trạng thái mới.
5. **Cần xác nhận:** Notification được coi là “đã gửi” khi nào, khi gửi thất bại có tiếp tục giữ slot và đếm 15 phút không, chính sách retry/dedupe (`RR-N-018`).
6. **Cần xác nhận:** Phạm vi triển khai demo auth cho dữ liệu ưu tiên y tế thật và dữ liệu nào được mang trong event/log (`RR-M-009`, `RR-N-020`).
