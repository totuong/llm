# MedBook — AI-Ready Specification Package cho Waiting List MVP

## 1. Context & Scope

Quyền Staff xem và cập nhật mức ưu tiên được mô tả trong [đặc tả quản lý mức ưu tiên bệnh nhân](./staff-patient-priority.md).

MedBook là ứng dụng demo Node.js/Express, PostgreSQL và giao diện JavaScript thuần. Sáu bảng hiện có là `patients`, `users`, `specializations`, `doctors`, `slots` và `appointments`. Bệnh nhân tìm bác sĩ, xem slot trống, đặt lịch và hủy lịch của mình. Nhân viên xem, xác nhận, hủy lịch và quản lý slot. Khi một lịch bị hủy, slot trở lại `available`. Việc tìm và liên hệ người đang chờ hiện diễn ra thủ công. Code hiện tại chưa có danh sách chờ, Notification Service, dữ liệu ưu tiên y tế hay API đổi lịch hẹn. Sửa giờ của một slot bằng `PUT /api/slots/:id` là thao tác quản lý slot của Staff.

| Phân loại | Ranh giới MVP |
| --- | --- |
| **In-Scope** | Patient ghi danh theo chuyên khoa, có thể chỉ định bác sĩ. Khi có sự kiện giải phóng slot, hệ thống kiểm tra chồng lịch, xếp hạng ứng viên và phát offer in-app kèm hạn. Patient chấp nhận hoặc từ chối. Scheduler hết hạn và chuyển lượt. Staff thu hồi offer hoặc gán slot thủ công kèm lý do. Giao diện MedBook hỗ trợ các thao tác này. |
| **Out-of-Scope** | Đổi lịch hẹn hiện hữu qua một API riêng, kích hoạt khi tạo slot mới hoặc đăng ký mục chờ, thông báo SMS/email/push hoặc thông báo kết quả hết hạn/xác nhận/lấp slot, tạm dừng và tiếp tục điều phối theo slot, CRUD danh sách chờ, dashboards/lịch sử audit, phân loại ưu tiên y tế thật, bảo đảm phục vụ production với dữ liệu thật và tách worker thành dịch vụ riêng. Mục 8 quy định biên mở rộng. |
| **Constraint** | Hai vai trò đăng nhập là `patient` và `staff`. Bác sĩ là dữ liệu trong `doctors`. Scheduler là tiến trình nội bộ, không có tài khoản. Lịch hẹn giữ ba trạng thái `booked`, `confirmed`, `cancelled`. Slot giữ hai trạng thái `available`, `booked`. Một slot có tối đa một lịch `booked`/`confirmed`. Giữ hợp đồng API hiện có cho payload hợp lệ, với các điều kiện hold và xung đột ghi rõ tại mục 5. |
| **Kiến trúc** | Option B đã được nhóm chọn. Express giữ phân lớp route → service → repository và SQL tham số hóa qua `pg`. PostgreSQL lưu công việc và deadline. Scheduler chạy cùng ứng dụng với các dependency hiện có. |

Các luật nghiệp vụ đã duyệt dùng quyết định mới nhất của Day 1. Các mặc định MVP được chốt trong bản đặc tả kỹ thuật này gồm nguồn ưu tiên từ dữ liệu demo, vòng đời mục chờ, phá hòa, biên 15 phút, cách phát in-app và kết quả can thiệp. Các mặc định này áp dụng cho bản demo và chưa có phê duyệt riêng của chủ sở hữu nghiệp vụ.

Nguồn đối chiếu Day 1 gồm [BusinessProblem](../../bai-nop/day1/BusinessProblem.md), [BusinessRules](../../bai-nop/day1/BusinessRules.md), [ClarificationLog](../../bai-nop/day1/ClarificationLog.md), [UserStories](../../bai-nop/day1/UserStories.md), [AcceptanceCriteria](../../bai-nop/day1/AcceptanceCriteria.md) và [PrioritizedBacklog](../../bai-nop/day1/PrioritizedBacklog.md).

Nguồn đối chiếu Day 2 và hiện trạng gồm [ArchitectureDecision](../../bai-nop/day2/ArchitectureDecision.md), [ArchitectureBlueprint](../../bai-nop/day2/ArchitectureBlueprint.md), [SecurityReliabilityReview](../../bai-nop/day2/SecurityReliabilityReview.md), [server.js](../../server.js), [migration hiện có](../../src/db/migrate.js) và [kiểm thử API hiện có](../../tests/api.test.js).

## 2. Frozen Business Rules (`BR-01` → `BR-08`)

| ID | Quy tắc MVP | Chủ thể và truy vết |
| --- | --- | --- |
| **BR-01** | Patient tự ghi danh bằng hồ sơ `req.user.patientId`. Bắt buộc `specialization_id`, tùy chọn `doctor_id` thuộc chuyên khoa đó. Chỉ có một mục `active` cho một bộ Patient/chuyên khoa/bác sĩ, kể cả khi bác sĩ là `null`. Trùng bộ trả `409`. Tạo mục ở `active`. Chỉ mục gắn với offer được chấp nhận chuyển `fulfilled`. Từ chối, hết hạn, thu hồi, đặt trực tiếp và gán thủ công giữ nguyên mục chờ. | Patient và Waiting List Service · `WL-P-01`, `RR-M-001/009`. Vòng đời MVP. |
| **BR-02** | Chỉ xét mục `active` có đúng chuyên khoa. Nếu chỉ định bác sĩ, `doctor_id` phải khớp slot. Mục chỉ chọn chuyên khoa có thể khớp mọi bác sĩ trong chuyên khoa đó. Xếp theo `patients.waitlist_priority DESC` (3 Khẩn cấp, 2 Ưu tiên, 1 Thường), rồi khớp bác sĩ cụ thể trước mục chỉ chuyên khoa, rồi `waiting_list_entries.created_at ASC, id ASC`. Đọc mức ưu tiên hiện thời do dữ liệu demo quản lý phía server. Hồ sơ thiếu mức ưu tiên bị loại khi xếp hạng và không ghi danh được qua API. | Dispatcher · `HT-BR-17`, `IG-01`. Nguồn dữ liệu và phá hòa MVP. |
| **BR-03** | Chỉ hủy lịch `booked`/`confirmed` làm slot khả dụng hoặc Staff mở slot đã chặn từ `booked` sang `available` kích hoạt `SlotAvailable`. Ghi sự kiện cùng transaction. Scheduler xét các công việc nhìn thấy tại thời điểm chọn, tuần tự theo `slots.date, slots.start_time, slots.id` tăng dần. Slot đủ điều kiện cấp offer khi giờ bắt đầu còn ít nhất 15 phút, và `start_time < end_time`. Ngày giờ khám dùng `Asia/Ho_Chi_Minh`. Mốc tuyệt đối dùng `timestamptz`. | Appointment/Slot Service và Scheduler · `HT-BR-19/25`, `IG-03`. Phá hòa, ngưỡng và múi giờ MVP. |
| **BR-04** | Chỉ cấp offer khi Patient chưa có offer `pending` và chưa có lịch `booked`/`confirmed` giao với slot. Hai khoảng cùng `date` giao nhau khi `existing.start_time < target.end_time AND target.start_time < existing.end_time`. Hai lịch liền kề hợp lệ. Kiểm tra lại dưới khóa khi cấp, khi `Accepted` và khi Staff gán thủ công. Mỗi vòng giải phóng slot chỉ được mời một lần cho mỗi Patient, kể cả có nhiều mục khớp. Đặt trực tiếp và sửa giờ slot tuân thủ kiểm tra tại mục 5 khi có lịch từ offer hoặc gán thủ công. | Dispatcher, Offer/Appointment/Slot Service · `HT-BR-19/24`, `WL-P-07`, `RR-C-008`. |
| **BR-05** | Tạo offer `pending` và phát in-app là cùng một commit. Bản ghi offer chính là thông báo có thể đọc sau commit. `created_at` lấy theo đồng hồ PostgreSQL lúc ghi offer sau khi đã lấy khóa. `expires_at = created_at + 15 phút`. Chỉ nhận `Accepted` hoặc `Declined` đúng chữ hoa/thường, khi phép chuyển trạng thái dưới khóa thấy giờ DB **nhỏ hơn** `expires_at`. Tại hoặc sau hạn, API trả `409 OFFER_EXPIRED` kể cả trước khi sweep. Scheduler chuyển `pending → Expired` một lần. Thời điểm Patient mở giao diện không dời hạn. | Offer/Notification Service và Scheduler · `HT-BR-18/20`, `IG-02/04`. Mốc phát hành và biên hạn MVP. |
| **BR-06** | Cấp offer, tạo hold hiệu lực và đặt `slots.status = 'booked'` trong cùng transaction. Slot có hold bị loại khỏi danh sách slot khả dụng và không thể đặt trực tiếp. `Declined`, `Expired` hoặc xung đột lịch lúc nhận offer giữ hold để xét lượt tiếp. Hết ứng viên đủ điều kiện thì đóng hold và trả slot về `available`. Nếu slot đã bị chiếm/mất hiệu lực tại bước kiểm tra, đóng hold liên quan, kết thúc offer còn chờ thành `Conflicted` và giữ nguyên trạng thái do thao tác thắng thiết lập. | Dispatcher, Offer/Slot Service · `HT-BR-23/24`, `AC-P05-05`, `AC-Y07-05`. |
| **BR-07** | `Accepted` hợp lệ tạo một appointment `booked` loại `in_person`, gắn `appointment_id` vào offer, hoàn tất mục chờ và đóng hold trong cùng commit. Slot vẫn `booked`. Chỉ Staff xác nhận lịch qua API hiện có. Theo nguyên tắc **first-commit-wins**, phép chuyển hợp lệ chỉ có hiệu lực khi commit thành công dưới khóa. Request cạnh tranh đọc lại trạng thái và trả `409` nếu điều kiện đã đổi. Tác vụ nền bỏ qua phép chuyển đã hoàn tất. | Offer/Appointment Service · `HT-BR-07/10/22/24`. |
| **BR-08** | Khi Staff thu hồi offer `pending` còn hạn, hệ thống chuyển offer sang `Revoked`, đóng hold và mở slot cho đặt trực tiếp, kết thúc vòng hiện tại. Staff có thể gán slot `available` cho bất kỳ Patient hợp lệ, hoặc ghi đè một offer đang giữ slot bằng đúng `offer_id` còn hạn. Gán thành công tạo lịch `booked`/`in_person`. Nếu ghi đè thì offer thành `Revoked` và hold đóng trong cùng commit. Slot Staff chặn, slot đã có lịch hoặc hold đang giữa hai lượt trả `409`. Cả hai thao tác lưu Staff, slot, offer nếu có, Patient, lý do và thời gian. Lý do là chuỗi dài 1–500 ký tự Unicode sau khi trim. | Staff và Offer Service · `HT-BR-21/24`, `IG-05`, `WL-S-02/04`, `WL-Y-11`. |

## 3. User Stories & Acceptance Criteria (`US-01` → `US-07`)

| ID | Must Have | Rules | Truy vết backlog Day 1 |
| --- | --- | --- | --- |
| **US-01** | Là Patient, tôi muốn ghi danh theo chuyên khoa hoặc bác sĩ để được xét khi có slot. | BR-01, BR-02 | `WL-P-01` |
| **US-02** | Là hệ thống điều phối, tôi muốn nhận đúng sự kiện và chọn ứng viên theo thứ tự xác định để lấp slot vừa trống. | BR-02, BR-03, BR-04, BR-06 | `WL-P-07`, `WL-Y-01..05` |
| **US-03** | Là Patient, tôi muốn thấy offer của mình cùng giờ khám và hạn phản hồi. | BR-04, BR-05, BR-06 | `WL-P-04`, `WL-Y-06` |
| **US-04** | Là Patient, tôi muốn chấp nhận hoặc từ chối offer còn hạn để đặt lịch hoặc nhường lượt. | BR-04, BR-05, BR-06, BR-07 | `WL-P-05`, `WL-Y-10` |
| **US-05** | Là hệ thống điều phối, tôi muốn tự hết hạn và tiếp tục chuyển lượt sau restart. | BR-03, BR-05, BR-06, BR-07 | `WL-Y-07/08` |
| **US-06** | Là Staff, tôi muốn thu hồi offer còn hạn kèm lý do để mở lại slot cho xử lý trực tiếp. | BR-06, BR-07, BR-08 | `WL-S-02`, `WL-Y-11` |
| **US-07** | Là Staff, tôi muốn gán slot thủ công cho Patient kèm lý do để xử lý ngoại lệ. | BR-04, BR-07, BR-08 | `WL-S-04`, `WL-Y-11` |

| AC | Tình huống | Given | When | Then |
| --- | --- | --- | --- | --- |
| AC-01 | Happy Path · US-01 | Patient có mức ưu tiên đã cấp và chuyên khoa tồn tại. | Patient POST mục chờ hợp lệ. | HTTP 201. Lưu đúng owner, tiêu chí, `created_at` và `status=active`. |
| AC-02 | Happy Path · US-02/03 | Hai slot có công việc đã commit cùng thời điểm. Có mục khớp, kể cả trường hợp hòa về ưu tiên và thời điểm ghi danh. | Hủy lịch hoặc Staff mở slot bị chặn rồi scheduler quét. | Chọn slot theo BR-03 và đúng người theo BR-02. Có một offer `pending`/slot và tối đa một offer `pending`/Patient. Owner đọc được offer và hạn chính xác. Slot đang giữ vắng khỏi danh sách trống. |
| AC-03 | Happy Path · US-04 | Offer thuộc Patient, còn hạn, slot được giữ và không có lịch trùng. | Patient gửi `Accepted`. | HTTP 200. Đúng một lịch `booked`/`in_person`, offer `Accepted`, mục `fulfilled`, hold đóng, slot vẫn `booked`. Staff xác nhận được qua API cũ. |
| AC-04 | Alternative · US-04/05 | Có offer còn hạn và có ứng viên kế tiếp hợp lệ. | Owner gửi `Declined`. | HTTP 200. Offer `Declined`, `appointment=null`. Hold vẫn hiệu lực giữa hai lượt. Ứng viên tiếp theo nhận offer mới có đủ 15 phút. |
| AC-05 | Exception · US-01/04 | Client gửi ID/body sai, bác sĩ khác chuyên khoa, không có mức ưu tiên, mục chờ trùng, offer không tồn tại, Patient khác chủ hoặc Staff gọi API Patient. | Gửi yêu cầu tương ứng. | Lần lượt trả 400, 400, 409, 409, 404, 403, 403 theo mục 5. Các yêu cầu này không đổi trạng thái nghiệp vụ. |
| AC-06 | Exception · US-02/03/05 | Tiến trình lỗi trước khi commit cấp offer, hoặc tác vụ nền được gọi lại sau khi đã commit. | Restart scheduler và quét lại. | Lần rollback không để lại offer/hold mới. Công việc gốc còn để thử lại. Lần đã commit không nhân bản offer/thông báo và không dời hạn. |
| AC-07 | Timeout · US-03/04/05 | Offer đang `pending` trong DB, worker chưa quét. Giờ DB đúng hoặc sau `expires_at`. | Patient thử phản hồi rồi worker chạy hoặc khởi động lại. | HTTP 409 `OFFER_EXPIRED` ngay. GET offer hiện hành trả `null`. Worker ghi `Expired` đúng một lần, chuyển lượt hoặc giải phóng hold nếu hết ứng viên. Không tạo lịch từ phản hồi muộn. |
| AC-08 | Conflict · US-02/04 | Ứng viên đã có lịch chồng, có offer `pending` ở slot khác, hoặc đặt trực tiếp thắng trước khi worker giữ slot. | Scheduler xét ứng viên/slot. | Loại ứng viên không hợp lệ và xét tiếp, hoặc kết thúc công việc của slot đã mất. Không tạo offer vi phạm. Lịch giáp ranh không bị loại. |
| AC-09 | Conflict · US-04/05 | Sau khi offer được phát, Patient đặt một lịch trùng. Hoặc có hai phản hồi trên cùng offer. Hoặc timeout/Staff tranh chấp với `Accepted`. | Các thao tác chạy đồng thời hoặc API đọc lại sau khi đối thủ commit. | Nếu lịch trùng thắng, trả 409 `SCHEDULE_CONFLICT`, offer `Conflicted` và chuyển lượt. Nếu offer hết hạn, bị thu hồi hoặc trạng thái đã đổi, trả 409 tương ứng. Nếu `Accepted` thắng, bên đến sau không ghi đè. Tối đa một lịch hoạt động cho slot. |
| AC-10 | Happy Path/Exception · US-06 | Staff có offer còn hạn. Các biến thể không có lý do, sai role hoặc offer đã kết thúc. | Gọi revoke. | Hợp lệ trả 200, offer `Revoked`, có một bản ghi can thiệp, slot `available` và không phát offer kế tiếp của vòng đó. Các biến thể lỗi trả 400, 403 hoặc 409. |
| AC-11 | Happy Path/Conflict · US-07 | Slot trống, hoặc có hold với offer hiện hành còn hạn. Chọn một Patient tồn tại. | Staff gán hợp lệ, hoặc thử với `offer_id` cũ, Patient trùng lịch hoặc slot đã có lịch. | Hợp lệ trả 201 với lịch `booked`, có một bản ghi can thiệp và thu hồi offer đã ghi đè nếu có. Các biến thể lỗi trả 409 và giữ nguyên offer/hold. |
| AC-12 | Alternative · US-02/05 | Không còn ứng viên đủ điều kiện, kể cả mọi người đã được mời trong vòng này hoặc giờ khám còn dưới 15 phút. | Worker xử lý công việc mới hoặc chuyển lượt. | Đánh dấu sự kiện đã xử lý. Nếu có hold thì đóng và mở slot khi slot chưa bị chiếm. Không tự phát vòng điều phối mới. |
| AC-13 | Conflict · US-02/04/07 | Một lịch từ offer/gán thủ công và một lịch đặt trực tiếp chồng giờ cùng Patient. Hoặc Staff định sửa giờ làm hai lịch giao nhau. | Hai đường ghi chạy cạnh tranh hoặc Staff sửa giờ sau đó. | Đường ghi hợp lệ commit trước thắng. Đường còn lại không tạo giao lịch qua tính năng mới và trả 409. Hai lịch legacy đặt trực tiếp giữ hành vi cũ. |
| AC-14 | Exception · US-02/05 | Rollback transaction hủy/mở slot, tạo slot mới, cập nhật `available → available` hoặc replay sự kiện đã xử lý. | Worker quét công việc. | Không phát offer từ các thao tác này. Chạy hai instance vẫn chỉ xử lý một phép chuyển cho cùng công việc. |

## 4. Data Model

Chạy khối SQL sau khi migration hiện có đã tạo sáu bảng và chỉ mục `one_active_appointment_per_slot`. Đặt khối trong `src/db/migrate.js` sau schema hiện có, dùng PostgreSQL 16 theo `docker-compose.yml`. Các ID dùng `integer` để khớp với `serial` hiện có và để `pg` trả số JSON.

```sql
BEGIN;

ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS waitlist_priority smallint
  CONSTRAINT patients_waitlist_priority_check CHECK (waitlist_priority BETWEEN 1 AND 3);

CREATE UNIQUE INDEX IF NOT EXISTS doctors_id_specialization_key
  ON doctors (id, specialization_id);
CREATE UNIQUE INDEX IF NOT EXISTS appointments_id_slot_patient_key
  ON appointments (id, slot_id, patient_id);
CREATE INDEX IF NOT EXISTS appointments_active_patient_slot_idx
  ON appointments (patient_id, slot_id) WHERE status IN ('booked', 'confirmed');

CREATE TABLE IF NOT EXISTS waiting_list_entries (
  id serial PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients(id),
  specialization_id integer NOT NULL REFERENCES specializations(id),
  doctor_id integer,
  status varchar(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'fulfilled')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT waiting_list_entry_id_patient_key UNIQUE (id, patient_id),
  CONSTRAINT waiting_list_doctor_specialization_fk FOREIGN KEY (doctor_id, specialization_id)
    REFERENCES doctors(id, specialization_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS waiting_list_active_criteria_uidx
  ON waiting_list_entries (patient_id, specialization_id, doctor_id)
  NULLS NOT DISTINCT WHERE status = 'active';
CREATE INDEX IF NOT EXISTS waiting_list_active_matching_idx
  ON waiting_list_entries (specialization_id, doctor_id, created_at, id)
  INCLUDE (patient_id) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS slot_availability_events (
  id serial PRIMARY KEY,
  slot_id integer NOT NULL REFERENCES slots(id),
  source_type varchar(24) NOT NULL CHECK (source_type IN ('appointment_cancelled', 'staff_reopened')),
  source_appointment_id integer REFERENCES appointments(id),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  processed_at timestamptz,
  CONSTRAINT slot_availability_event_id_slot_key UNIQUE (id, slot_id),
  CONSTRAINT slot_availability_event_source_check CHECK (
    (source_type = 'appointment_cancelled' AND source_appointment_id IS NOT NULL)
    OR (source_type = 'staff_reopened' AND source_appointment_id IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS slot_availability_open_event_uidx
  ON slot_availability_events (slot_id) WHERE processed_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS slot_availability_cancel_source_uidx
  ON slot_availability_events (source_appointment_id) WHERE source_appointment_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS slot_dispatch_holds (
  id serial PRIMARY KEY,
  slot_id integer NOT NULL REFERENCES slots(id),
  availability_event_id integer NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ended_at timestamptz,
  CONSTRAINT slot_dispatch_hold_id_slot_key UNIQUE (id, slot_id),
  CONSTRAINT slot_dispatch_hold_event_fk FOREIGN KEY (availability_event_id, slot_id)
    REFERENCES slot_availability_events(id, slot_id),
  CHECK (ended_at IS NULL OR ended_at >= created_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS slot_dispatch_active_hold_uidx
  ON slot_dispatch_holds (slot_id) WHERE ended_at IS NULL;

CREATE TABLE IF NOT EXISTS slot_offers (
  id serial PRIMARY KEY,
  hold_id integer NOT NULL,
  slot_id integer NOT NULL REFERENCES slots(id),
  waiting_list_entry_id integer NOT NULL,
  patient_id integer NOT NULL REFERENCES patients(id),
  appointment_id integer UNIQUE,
  status varchar(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'Accepted', 'Declined', 'Expired', 'Revoked', 'Conflicted')),
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  responded_at timestamptz,
  resolved_at timestamptz,
  CONSTRAINT slot_offer_id_slot_key UNIQUE (id, slot_id),
  CONSTRAINT slot_offer_one_patient_per_hold_key UNIQUE (hold_id, patient_id),
  CONSTRAINT slot_offer_hold_fk FOREIGN KEY (hold_id, slot_id)
    REFERENCES slot_dispatch_holds(id, slot_id),
  CONSTRAINT slot_offer_entry_patient_fk FOREIGN KEY (waiting_list_entry_id, patient_id)
    REFERENCES waiting_list_entries(id, patient_id),
  CONSTRAINT slot_offer_appointment_fk FOREIGN KEY (appointment_id, slot_id, patient_id)
    REFERENCES appointments(id, slot_id, patient_id),
  CONSTRAINT slot_offer_deadline_check CHECK (expires_at = created_at + interval '15 minutes'),
  CONSTRAINT slot_offer_resolved_check CHECK (
    (status = 'pending' AND resolved_at IS NULL)
    OR (status <> 'pending' AND resolved_at IS NOT NULL AND resolved_at >= created_at)
  ),
  CONSTRAINT slot_offer_responded_check CHECK (
    (status IN ('Accepted', 'Declined') AND responded_at IS NOT NULL
      AND responded_at = resolved_at AND responded_at < expires_at)
    OR (status NOT IN ('Accepted', 'Declined') AND responded_at IS NULL)
  ),
  CONSTRAINT slot_offer_expiry_check CHECK (status <> 'Expired' OR resolved_at >= expires_at),
  CONSTRAINT slot_offer_accepted_check CHECK ((status = 'Accepted') = (appointment_id IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS slot_offers_pending_slot_uidx
  ON slot_offers (slot_id) WHERE status = 'pending';
CREATE UNIQUE INDEX IF NOT EXISTS slot_offers_pending_patient_uidx
  ON slot_offers (patient_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS slot_offers_due_idx
  ON slot_offers (expires_at, id) INCLUDE (slot_id, hold_id) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS waitlist_staff_interventions (
  id serial PRIMARY KEY,
  staff_user_id integer NOT NULL REFERENCES users(id),
  slot_id integer NOT NULL REFERENCES slots(id),
  offer_id integer UNIQUE,
  patient_id integer NOT NULL REFERENCES patients(id),
  appointment_id integer UNIQUE,
  action varchar(16) NOT NULL CHECK (action IN ('revoke', 'assign')),
  reason varchar(500) NOT NULL CHECK (reason ~ '[^[:space:]]'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT waitlist_intervention_offer_fk FOREIGN KEY (offer_id, slot_id)
    REFERENCES slot_offers(id, slot_id),
  CONSTRAINT waitlist_intervention_appointment_fk FOREIGN KEY (appointment_id, slot_id, patient_id)
    REFERENCES appointments(id, slot_id, patient_id),
  CONSTRAINT waitlist_intervention_action_check CHECK (
    (action = 'revoke' AND offer_id IS NOT NULL AND appointment_id IS NULL)
    OR (action = 'assign' AND appointment_id IS NOT NULL)
  )
);

COMMIT;
```

- **Mục chờ và ưu tiên.** FK ghép bảo đảm bác sĩ thuộc chuyên khoa đăng ký. `doctor_id = NULL` mô tả đăng ký theo chuyên khoa. Mức ưu tiên ở `patients.waitlist_priority`, tách khỏi dữ liệu Patient nhập. Seed mới gán mức 1, 2, 3, 1, 2 lần lượt cho Patient fixture 1–5. Migration giữ `NULL` cho hồ sơ cũ chưa cấp mức. Với bản demo nâng cấp, vận hành cấp mức cho từng Patient fixture đã nhận diện, ví dụ `UPDATE patients SET waitlist_priority = 2 WHERE id = 2 AND waitlist_priority IS NULL`.
- **Nguồn công việc.** `slot_availability_events.processed_at IS NULL` là công việc cấp offer đầu tiên. Một hold hiệu lực (`ended_at IS NULL`) chưa có offer `pending` là công việc chuyển lượt bền vững. Một hold có offer `pending` đến hạn là công việc timeout. Khi scheduler kết thúc lượt bằng `Expired`, chính trạng thái mới làm lượt tiếp xuất hiện trong truy vấn. Cấu trúc này phục hồi được sau restart mà không cần bảng công việc chuyển lượt riêng.
- **Trạng thái và dữ liệu lịch sử.** Mỗi hold thuộc đúng một vòng khởi phát bởi sự kiện. Offer giữ lịch sử theo hold. DB ngăn mời lại cùng Patient trong cùng vòng, hai offer `pending` cùng Patient/slot, và hai hold hiệu lực cùng slot. `responded_at` ghi phản hồi được chấp nhận của Patient, `resolved_at` ghi mọi kết thúc offer. Hủy lịch đã tạo từ offer hoặc gán thủ công vẫn giữ tham chiếu lịch sử và bắt đầu một vòng mới nếu giải phóng slot.
- **Liên kết qua bảng.** Mỗi offer `pending` phải có hold hiệu lực. Hold hiệu lực giữ slot `booked` và chỉ tồn tại khi slot chưa có lịch hoạt động. Hold có thể tồn tại giữa hai lượt offer. Các invariant này, vai trò thực của Staff, quan hệ giữa nguồn hủy và slot, cùng quy tắc chồng giờ theo Patient do service kiểm tra trong transaction mục 6. Giữ unique index lịch hiện hành để DB chặn hai lịch cùng slot. Các FK mặc định bảo toàn lịch sử khi xóa dữ liệu. Reset fixture dùng cơ chế truncate của môi trường test.

## 5. API Contract

Tất cả endpoint trong bảng yêu cầu `X-Demo-User-Id`. Dùng `Content-Type: application/json` cho request có body. Thiếu header, ID demo không hợp lệ hoặc không tìm thấy tài khoản trả 401. Role sai trả 403. API mới trả `{"data": ...}` khi thành công và `{"error":"...", "code":"..."}` khi lỗi. API mở rộng giữ `{"data": ...}` và `{"error":"..."}`. Các ID trong body API mới là số nguyên dương trong phạm vi PostgreSQL `integer`, ID trên path là chuỗi toàn chữ số có cùng phạm vi. Body API mới chỉ nhận các trường nêu bên dưới.

| Method | Path | Role | Request Body/Params | Response 200/201 | Error Codes 400/403/404/409 |
| --- | --- | --- | --- | --- | --- |
| POST · Mới | `/api/waiting-list` | `patient` | `{specialization_id, doctor_id?}`. `doctor_id` bỏ qua hoặc `null` nếu chỉ chọn chuyên khoa. | 201 · `data: WaitingListEntry` | 400 `INVALID_INPUT`/`DOCTOR_SPECIALIZATION_MISMATCH`, 403 `FORBIDDEN`, 404 `SPECIALIZATION_NOT_FOUND`/`DOCTOR_NOT_FOUND`, 409 `ENTRY_EXISTS`/`PRIORITY_UNSET` |
| GET · Mới | `/api/offers/pending` | `patient` | Không có body hoặc query bắt buộc. | 200 · `data: PatientOffer` hoặc `null`. Chỉ trả offer thuộc Patient còn hạn và đang có hold hiệu lực. | 403 `FORBIDDEN` |
| POST · Mới | `/api/offers/:id/respond` | `patient` owner | `:id = slot_offers.id`. `{decision: "Accepted" \| "Declined"}`. | 200 · `data: {offer: Offer, appointment: Appointment \| null}`. `Declined` luôn có `appointment: null`. | 400 `INVALID_INPUT`, 403 `FORBIDDEN`/`OFFER_NOT_OWNED`, 404 `OFFER_NOT_FOUND`, 409 `OFFER_EXPIRED`/`OFFER_NOT_PENDING`/`SCHEDULE_CONFLICT`/`SLOT_UNAVAILABLE` |
| GET · Mới | `/api/staff/slots/:id/offer` | `staff` | `:id = slots.id`. | 200 · `data: StaffOffer` cho offer thuộc hold hiệu lực, còn hạn, hoặc `null`. | 400 `INVALID_INPUT`, 403 `FORBIDDEN`, 404 `SLOT_NOT_FOUND` |
| POST · Mới | `/api/staff/offers/:id/revoke` | `staff` | `:id = slot_offers.id`. `{reason}`. | 200 · `data: {offer: Offer, intervention_id}`. `offer.status = "Revoked"`. | 400 `INVALID_INPUT`, 403 `FORBIDDEN`, 404 `OFFER_NOT_FOUND`, 409 `OFFER_EXPIRED`/`OFFER_NOT_PENDING`/`SLOT_UNAVAILABLE` |
| POST · Mới | `/api/staff/slots/:id/assign` | `staff` | `:id = slots.id`. `{patient_id, reason, offer_id?}`. Bỏ qua `offer_id` khi gán slot trống. Bắt buộc là ID offer hiện hành nếu ghi đè hold. | 201 · `data: {appointment: Appointment, intervention_id, revoked_offer_id}`. `revoked_offer_id` là `null` khi gán slot trống. | 400 `INVALID_INPUT`, 403 `FORBIDDEN`, 404 `SLOT_NOT_FOUND`/`PATIENT_NOT_FOUND`, 409 `SLOT_UNAVAILABLE`/`STALE_OFFER`/`OFFER_EXPIRED`/`SCHEDULE_CONFLICT` |
| POST · Mở rộng | `/api/appointments` | `patient` | `{slotId, type?}`. `slotId` số nguyên dương hoặc chuỗi số; `type` là `online` hoặc mặc định `in_person` theo API cũ. | 201 · `data: LegacyAppointment` | 400 thiếu/sai `slotId`, 403 sai role, 404 không có slot, 409 slot đã được đặt/chặn/giữ hoặc lịch chồng với lịch hoạt động từ offer/gán thủ công |
| POST · Mở rộng | `/api/appointments/:id/cancel` | `patient` owner, `staff` | `:id = appointments.id`. Body bỏ trống hoặc `{}`. | 200 · `data: LegacyAppointment` với `status=cancelled`. Ghi sự kiện giải phóng slot cùng transaction. | 400 ID sai định dạng, 403 Patient không sở hữu, 404 không có lịch, 409 lịch đã bị hủy |
| POST · Mở rộng khóa | `/api/appointments/:id/confirm` | `staff` | `:id = appointments.id`. Body bỏ trống hoặc `{}`. | 200 · `data: LegacyAppointment` với `status=confirmed`. | 403 sai role, 409 lịch không tồn tại hoặc không ở `booked`, gồm ID không dùng được theo hợp đồng cũ |
| PUT · Mở rộng | `/api/slots/:id` | `staff` | `:id = slots.id` là ID đích; `{startTime?, endTime?, status?}`. Giờ `HH:mm` hoặc `HH:mm:ss`, `status` là `available`/`booked`. | 200 · `data: LegacySlot`. Chỉ khi mở slot Staff chặn thật sự mới ghi sự kiện. | 400 ID/giờ/trạng thái sai hoặc body chứa `id`, 403 sai role, 404 không có slot, 409 hold hiệu lực, mở slot có lịch hoạt động hoặc sửa giờ tạo xung đột có liên quan lịch từ offer/gán thủ công |
| GET · Mở rộng | `/api/slots/available` | `patient`, `staff` | Không có tham số bắt buộc. | 200 · `data: LegacySlot[]`. Loại slot có hold. | — |
| GET · Mở rộng | `/api/doctors/:id/slots?date=YYYY-MM-DD` | `patient`, `staff` | `:id = doctors.id`. `date` tùy chọn. | 200 · `data: LegacySlot[]`. Loại slot có hold. Bác sĩ hợp lệ về định dạng nhưng vắng mặt trả danh sách rỗng. | 400 ID hoặc ngày sai định dạng/giá trị |

**Schema response.** Tất cả ID là số nguyên. Trường ký hiệu `| null` luôn có mặt trong response. `created_at`, `expires_at` và `resolved_at` ở API mới dùng ISO 8601 UTC. Trường request `decision` chọn phép chuyển trạng thái. Hai trường response `intervention_id` và `revoked_offer_id` lần lượt chiếu từ `waitlist_staff_interventions.id` và `waitlist_staff_interventions.offer_id`.

| Kiểu | Trường JSON và nguồn |
| --- | --- |
| `WaitingListEntry` | `id, patient_id, specialization_id, doctor_id \| null, status, created_at` từ `waiting_list_entries`. |
| `Offer` | `id, slot_id, waiting_list_entry_id, status, created_at, expires_at, resolved_at \| null` từ `slot_offers`. |
| `PatientOffer` | Các trường `Offer` và đối tượng `slot` gồm `id, doctor_id, date, start_time, end_time` từ `slots`, `doctor_name` từ `doctors.name`, `specialization_name` từ `specializations.name`. `date` là `YYYY-MM-DD`. Giờ là `HH:mm:ss` theo giờ khám BR-03. |
| `StaffOffer` | `id, slot_id, status, expires_at` từ `slot_offers`. Đủ định danh offer để Staff thu hồi hoặc ghi đè slot đang giữ. |
| `Appointment` | `id, patient_id, slot_id, status, type` từ `appointments`. |
| `LegacyAppointment` | `id, patientId, patientName, patientPhone, slotId, status, type, createdAt, doctorId, doctorName, specialization, room, date, startTime, endTime`. Giữ alias camelCase từ `appointmentRepository`, `createdAt` theo định dạng hiện có `YYYY-MM-DD HH:mm`. |
| `LegacySlot` | `id, doctorId, doctorName, title, room, specializationId, specialization, date, startTime, endTime, status`. Giữ alias camelCase từ `slotRepository`, ngày `YYYY-MM-DD`, giờ `HH:mm`. |

**Thứ tự và ngữ nghĩa lỗi.** Xác thực → role → kiểm định cú pháp → tồn tại tài nguyên → ownership → deadline/trạng thái/xung đột nghiệp vụ. Tài khoản `patient` có `patientId` rỗng trả 403 `FORBIDDEN` trên API mới. Thiếu danh mục `specializations`/`doctors` trả 404 trước khi kiểm tra khớp chuyên khoa. `OFFER_EXPIRED` dùng khi offer là `Expired` hoặc vẫn `pending` nhưng đã đến hạn; `OFFER_NOT_PENDING` dùng cho các trạng thái cuối khác. Accept còn hạn nhưng mất slot dùng `SLOT_UNAVAILABLE`. Accept còn hạn nhưng trùng lịch dùng `SCHEDULE_CONFLICT`. Hai nhánh này commit trạng thái `Conflicted` nếu offer vẫn `pending` trước khi trả 409. Khi hold và slot vẫn hợp lệ thì chuyển lượt. Một request sai quyền hoặc thua vì offer đã chuyển trạng thái không chạy lại tác dụng phụ.

- Với `assign`, `offer_id` là điều kiện so sánh với offer hiện hành. Có ID nhưng không khớp/offer đã kết thúc trả `STALE_OFFER`. Nếu ID khớp offer còn `pending` trong DB nhưng đã tới hạn thì trả `OFFER_EXPIRED`. Nếu slot đang giữ mà thiếu `offer_id`, hoặc slot bị chặn/có lịch/đã bắt đầu/giờ không hợp lệ, trả `SLOT_UNAVAILABLE`. Gán thủ công phải bắt đầu trước giờ khám, kể cả khi còn dưới 15 phút. Đây là thao tác đặt ngay.
- Với `POST /api/appointments`, lịch chồng bị từ chối khi lịch đang hoạt động giao nhau được tạo qua offer hoặc gán thủ công. Với `PUT /api/slots/:id`, khi sửa giờ của slot có lịch hoạt động, kiểm tra giao nhau nếu **một trong hai lịch** có nguồn đó. Nhận diện nguồn qua `slot_offers.appointment_id` hoặc `waitlist_staff_interventions.appointment_id` có `action='assign'`. Với cặp lịch legacy đặt trực tiếp, tiếp tục hành vi hiện tại. Giữ thông báo 409 `"Khung giờ đã được đặt"` cho đặt trực tiếp lúc slot không khả dụng, `"Không thể mở lại khung giờ đang có lịch hẹn"` cho mở slot đang có lịch. Dùng `"Khung giờ đang được giữ cho danh sách chờ"` khi Staff sửa slot có hold và `"Bệnh nhân có lịch khám trùng giờ"` khi xung đột lịch. Chỉ nhận giờ mới hợp lệ và trong cùng ngày khi sửa giờ.
- `GET /api/slots` tiếp tục trả danh sách quản lý cho Staff, kể cả slot `booked`. `GET /api/staff/slots/:id/offer` cung cấp offer để thao tác trên từng slot. Số slot trống ở `GET /api/doctors` đã dựa trên `slots.status`. Hold dùng `booked` nên bộ đếm tự loại slot đang giữ.

**Ví dụ payload.** Các block dưới đây là các request/response độc lập.

`POST /api/waiting-list` request và response 201

```json
{"specialization_id":1,"doctor_id":4}
```

```json
{"data":{"id":11,"patient_id":2,"specialization_id":1,"doctor_id":4,"status":"active","created_at":"2026-12-09T01:20:00.000Z"}}
```

`GET /api/offers/pending` response 200 và response khi không còn offer hiện hành

```json
{
  "data": {
    "id": 30,
    "slot_id": 42,
    "waiting_list_entry_id": 11,
    "status": "pending",
    "created_at": "2026-12-09T02:00:00.000Z",
    "expires_at": "2026-12-09T02:15:00.000Z",
    "resolved_at": null,
    "slot": {
      "id": 42,
      "doctor_id": 4,
      "date": "2026-12-09",
      "start_time": "10:00:00",
      "end_time": "10:30:00",
      "doctor_name": "BS. Hoàng Anh Tuấn",
      "specialization_name": "Tim mạch"
    }
  }
}
```

```json
{"data":null}
```

`POST /api/offers/30/respond` request `Accepted` và response 200

```json
{"decision":"Accepted"}
```

```json
{
  "data": {
    "offer": {"id":30,"slot_id":42,"waiting_list_entry_id":11,"status":"Accepted","created_at":"2026-12-09T02:00:00.000Z","expires_at":"2026-12-09T02:15:00.000Z","resolved_at":"2026-12-09T02:10:00.000Z"},
    "appointment": {"id":95,"patient_id":2,"slot_id":42,"status":"booked","type":"in_person"}
  }
}
```

`POST /api/offers/30/respond` request `Declined`. Response 200 hoặc 409 nếu đã đến hạn

```json
{"decision":"Declined"}
```

```json
{"data":{"offer":{"id":30,"slot_id":42,"waiting_list_entry_id":11,"status":"Declined","created_at":"2026-12-09T02:00:00.000Z","expires_at":"2026-12-09T02:15:00.000Z","resolved_at":"2026-12-09T02:10:00.000Z"},"appointment":null}}
```

```json
{"error":"Đề xuất đã hết hạn","code":"OFFER_EXPIRED"}
```

`GET /api/staff/slots/42/offer` response 200

```json
{"data":{"id":30,"slot_id":42,"status":"pending","expires_at":"2026-12-09T02:15:00.000Z"}}
```

`POST /api/staff/offers/30/revoke` request và response 200

```json
{"reason":"Điều phối viên cần xử lý slot trực tiếp"}
```

```json
{"data":{"offer":{"id":30,"slot_id":42,"waiting_list_entry_id":11,"status":"Revoked","created_at":"2026-12-09T02:00:00.000Z","expires_at":"2026-12-09T02:15:00.000Z","resolved_at":"2026-12-09T02:10:00.000Z"},"intervention_id":9}}
```

`POST /api/staff/slots/42/assign` request và response 201 khi ghi đè offer còn hạn

```json
{"patient_id":3,"offer_id":30,"reason":"Gán slot theo yêu cầu điều phối"}
```

```json
{"data":{"appointment":{"id":96,"patient_id":3,"slot_id":42,"status":"booked","type":"in_person"},"intervention_id":10,"revoked_offer_id":30}}
```

Các API mở rộng giữ payload hiện hành, ví dụ request đặt trực tiếp `{"slotId":42,"type":"online"}`, mở lại `{"status":"available"}` và hủy/xác nhận `{}`. Ví dụ response 200 của API slot khả dụng

```json
{"data":[{"id":42,"doctorId":4,"doctorName":"BS. Hoàng Anh Tuấn","title":"Tư vấn Tim mạch","room":"A-204","specializationId":1,"specialization":"Tim mạch","date":"2026-12-09","startTime":"10:00","endTime":"10:30","status":"available"}]}
```

## 6. Component → File Mapping & Convention

Đường dẫn trong bảng tính từ thư mục `medbook/`. Các file đánh dấu **Tạo mới** là đích triển khai trong cấu trúc repo.

| Component | Đường dẫn | Hiện trạng và trách nhiệm |
| --- | --- | --- |
| Repository · Waiting List/Offer/Event/Audit | `src/repositories/waitlistRepository.js` | **Tạo mới.** Ghi/đọc `waiting_list_entries`, `slot_offers`, hold, sự kiện và audit. Tra cứu chuyên khoa và bác sĩ theo ID để kiểm tra tiêu chí ghi danh. Truy vấn thứ tự công việc, xếp hạng, khóa Patient bằng bảng `patients`, kiểm tra offer `pending` và ánh xạ DTO mới. |
| Repository · Slot | [`src/repositories/slotRepository.js`](../../src/repositories/slotRepository.js) | **Mở rộng.** `findForUpdate` trả thêm bác sĩ, ngày và giờ. Đọc/ghi nội giao dịch nhận cùng DB client, bảo vệ hold trong danh sách khả dụng và giữ alias DTO cũ. |
| Repository · Appointment | [`src/repositories/appointmentRepository.js`](../../src/repositories/appointmentRepository.js) | **Mở rộng.** Tái sử dụng `create` và `findDetailedById`, thêm truy vấn có client để tìm lịch hoạt động/chồng giờ và nguồn lịch, khóa lịch khi xác nhận/hủy. |
| Repository · Doctor | [`src/repositories/doctorRepository.js`](../../src/repositories/doctorRepository.js) | **Tái sử dụng.** Cung cấp danh mục chuyên khoa và bác sĩ qua API hiện có cho form ghi danh. Bộ đếm slot trống dùng trạng thái slot hiện có. |
| Service · Waiting List/Dispatcher | `src/services/waitlistService.js` | **Tạo mới.** Ghi danh, chọn ứng viên, kiểm tra điều kiện dưới khóa, tạo hold/cấp offer và đóng vòng khi hết người. |
| Service · Offer/Staff intervention | `src/services/offerService.js` | **Tạo mới.** Phản hồi, hết hạn, kiểm tra ownership, thu hồi/gán thủ công và kiểm tra lịch/slot. Dùng Appointment Repository trong cùng giao dịch với offer/hold/nội dung audit. |
| Service · Thông báo in-app | `src/services/notificationService.js` | **Tạo mới.** Tạo/phát thông báo bằng chính bản ghi offer `pending` trong transaction của dispatcher. Đọc offer hiện hành cho Patient theo owner và deadline. Sau commit, polling của trình duyệt đọc bản ghi qua API. |
| Service · Tích hợp đặt và hủy lịch | [`src/services/appointmentService.js`](../../src/services/appointmentService.js) | **Mở rộng.** `bookAppointment` chặn hold và kiểm tra xung đột phạm vi MVP. `cancelAppointment` ghi sự kiện giải phóng slot và đổi thứ tự khóa. `confirmAppointment` tuân thủ cùng thứ tự khóa, giữ quy tắc và response cũ. |
| Service · Quản lý slot | [`src/services/slotService.js`](../../src/services/slotService.js) | **Mở rộng.** `updateSlot` kiểm tra hold, kiểm tra lịch hoạt động/chồng giờ và ghi `staff_reopened` trong cùng transaction. `createSlot` giữ hành vi tạo slot `available`. |
| Controller/Route · Waiting List, Offer, Staff | `src/routes/waitlist.routes.js` | **Tạo mới.** Sáu endpoint mới tại mục 5, dùng Express Router theo cấu trúc repo. Kiểm định input, gọi service, serialize qua `res.json`, chuyển lỗi qua `next(error)`. |
| Controller/Route · API hiện có | [`src/routes/appointments.routes.js`](../../src/routes/appointments.routes.js), [`src/routes/doctors.routes.js`](../../src/routes/doctors.routes.js) | **Mở rộng.** Giữ path/role/response cũ theo mục 5. `PUT /slots/:id` lấy ID từ path và từ chối `id` trong body để tránh sửa nhầm slot. |
| Scheduler | `src/services/offerScheduler.js` | **Tạo mới.** Quét ngay khi khởi động, lặp mỗi 1 giây. Cung cấp một lượt xử lý gọi được trực tiếp trong test và cơ chế dừng lịch quét. |
| Migration/seed/DB | [`src/db/migrate.js`](../../src/db/migrate.js), [`src/db/seed.js`](../../src/db/seed.js), [`src/db/pool.js`](../../src/db/pool.js) | **Mở rộng** migration và seed, **tái sử dụng** `getClient()` của pool. Seed fixture chỉ khi sáu bảng nghiệp vụ ban đầu đều rỗng hoặc khi reset DB test có chủ đích. Tuần tự hóa migration và seed để hai instance khởi động an toàn. |
| Bootstrap/Auth/Error | [`server.js`](../../server.js), [`src/middleware/demoAuth.js`](../../src/middleware/demoAuth.js), [`src/middleware/requireRole.js`](../../src/middleware/requireRole.js), [`src/errors.js`](../../src/errors.js), [`src/utils/validate.js`](../../src/utils/validate.js) | **Tái sử dụng/mở rộng.** Mount router tại `/api` trước API 404. Khởi động scheduler trong `start()` sau khi DB sẵn sàng và migrate/seed xong, dừng khi shutdown. Import `app` trong test không tự chạy scheduler. Giữ middleware demo, bổ sung validation và hỗ trợ mã lỗi mới ở error handler. |
| UI · Patient/Staff | [`public/js/views/patient.js`](../../public/js/views/patient.js), [`public/js/views/staff.js`](../../public/js/views/staff.js), [`public/js/api.js`](../../public/js/api.js), [`public/js/main.js`](../../public/js/main.js), [`public/index.html`](../../public/index.html), [`public/styles.css`](../../public/styles.css) | **Mở rộng.** Patient ghi danh, tải offer khi vào màn hình, poll 5 giây khi màn hình hoạt động và phản hồi. Staff chọn slot trong màn hình quản lý hiện có, tra offer qua endpoint chi tiết, nhập ID Patient có sẵn khi gán và nhập lý do ở cả hai thao tác. Tải lại dữ liệu sau thao tác thành công hoặc 409. |
| Integration tests | [`tests/api.test.js`](../../tests/api.test.js) | **Mở rộng.** Theo `node:test` hiện có. Dùng DB test riêng vì fixture reset dữ liệu. Giữ test hồi quy API cũ và chạy AC/NFR của mục 3 và 7. |

### Transaction, khóa và scheduler

1. Dùng CommonJS và query tham số hóa `$1, $2, …`. Service sở hữu transaction `BEGIN → COMMIT/ROLLBACK` qua `getClient()`, luôn `release()` ở `finally`. Truyền client xuống tất cả truy vấn của cùng transaction, gồm các lần kiểm tra trước khi ghi. Dùng `READ COMMITTED`, đọc lại dữ liệu sau khi lấy khóa và so số dòng bị đổi với số dòng dự kiến. Tạo DTO từ dữ liệu đọc trong giao dịch và chỉ trả HTTP thành công sau khi commit.
2. Thứ tự khóa chung bằng `SELECT ... FOR UPDATE` theo thứ tự **slot → các Patient liên quan theo ID tăng dần → hold → offer → appointment → waiting_list_entry → event**, bỏ qua nhóm không dùng. Khi đã khóa nhóm sau, không lấy thêm khóa ở nhóm trước. Với thao tác bắt đầu từ offer hoặc appointment ID, đọc tham chiếu `slot_id` trước để định tuyến, sau đó khóa slot, xác định Patient liên quan dưới khóa slot, khóa đúng thứ tự và đọc lại bản ghi. Gán ghi đè khóa cả Patient đích và owner của offer, theo thứ tự ID. Ghi danh khóa Patient trước khi kiểm tra mức ưu tiên/tạo entry. Luồng này không lấy khóa slot. Khóa Patient ổn định giúp mọi đường tạo/di chuyển khoảng thời gian cho cùng Patient kiểm tra lịch đã commit, kể cả khi hai slot khác nhau. Thay đổi giờ slot có lịch hoạt động phải khóa Patient của lịch đó.
3. Chọn ứng viên tốt nhất theo BR-02 sau khi khóa slot. Chỉ khóa một Patient trong mỗi lần cấp offer. Nếu ứng viên vừa mất điều kiện sau khi lấy khóa, rollback bước xử lý và xếp hạng lại trong transaction mới. Cấp offer và chuyển trạng thái lấy đúng một giá trị `clock_timestamp()` sau các kiểm tra và khóa, giữ nguyên độ chính xác trong SQL. Đổi giờ khám bằng `(slots.date + slots.start_time) AT TIME ZONE 'Asia/Ho_Chi_Minh'` để so với deadline khi cấp offer. Các phép chuyển do Patient và Staff thực hiện trên offer yêu cầu `status='pending' AND expires_at > thời_điểm_DB` ở câu update. Sweep dùng `expires_at <= thời_điểm_DB`. So sánh trong SQL quyết định tính hợp lệ và commit quyết định kết quả có hiệu lực. Dùng giờ trình duyệt để hiển thị thông tin cho Patient.
4. Ghi sự kiện `SlotAvailable` có `id, slot_id, source_type, source_appointment_id, occurred_at, processed_at`. Hủy hoặc mở khóa thật sự phải vô hiệu hóa sự kiện chưa xử lý cũ của slot, nếu có, bằng `processed_at`, rồi ghi sự kiện mới trong cùng transaction. Đặt trực tiếp, Staff chặn hoặc gán slot trống đánh dấu sự kiện chưa xử lý của slot cùng commit chiếm slot. Khi API tiếp tục đặt/mở/chặn slot, luôn đọc trạng thái và hold dưới khóa slot để phân biệt Staff chặn với giữ tạm. Trong khoảng sau khi hủy/mở slot và trước khi worker tạo hold, đặt trực tiếp có thể thắng.
5. Mỗi bước scheduler giữ một khóa PostgreSQL `pg_try_advisory_xact_lock(43701, 1)` trước khóa slot. Chọn công việc từ hợp của sự kiện chưa xử lý, hold hiệu lực chưa có offer `pending` và hold có offer `pending` đến hạn. Sắp theo BR-03, rồi kiểm tra lại công việc sau khi khóa slot. Nếu khóa sắp xếp của slot đổi trong lúc chờ hoặc công việc đã được giải quyết, chọn lại bằng transaction mới. Khóa advisory bảo đảm nhiều instance không chạy song song hai bước điều phối. Không dùng `SKIP LOCKED` để bỏ qua slot đang đứng trước. Sau một commit, tiếp tục lấy bước kế tiếp, tối đa 50 bước mỗi lượt quét và không để hai lượt quét chồng nhau trong một instance.
6. Với sự kiện mới, cùng transaction đánh dấu `processed_at` và ghi hold/offer đầu tiên nếu có ứng viên. Với `Declined`, `Expired` hoặc `Conflicted` do trùng lịch, lưu trạng thái cuối và giữ hold để lượt tiếp xuất hiện tự động trong query nếu slot còn hợp lệ. Khi sweep gặp cả deadline đã đến và slot mất hiệu lực, ghi `Expired`, đóng hold và giữ nguyên trạng thái slot. Sau khi quét không có ứng viên hợp lệ, đóng hold và trả `available` nếu slot vẫn đang được giữ cho vòng đó và không có lịch hoạt động. Sau `Accepted`, Staff thu hồi/gán, hoặc phát hiện slot đã mất, đóng hold trong cùng commit. Replay không hết hạn lần hai và không tạo thêm lịch/offer. Deadline nằm trong PostgreSQL để scheduler phục hồi sau restart.
7. Dùng `httpError(statusCode, message, code?)` và chuyển lỗi qua `next(error)`. Trên API mới, bổ sung `UNAUTHENTICATED` cho 401, `FORBIDDEN` cho middleware 403 và `INVALID_INPUT` cho JSON sai cú pháp. Với mọi đường ghi đã mở rộng, xử lý unique violation theo tên index/constraint đã biết và chỉ map sang 409 khi kết quả đọc lại đúng xung đột nghiệp vụ. Retry toàn transaction tối đa hai lần với `40P01`/`40001` và tính lại trạng thái/deadline. Tác vụ nền rollback khi lỗi DB và thử lại ở lượt quét sau. Lỗi 500 chỉ trả thông báo chung. Log gồm loại lỗi, mã SQLSTATE và ID kỹ thuật cần chẩn đoán, bỏ payload lỗi SQL, header, số điện thoại, lý do Staff và mức ưu tiên.
8. Dùng một DB client giữ khóa phiên `pg_advisory_lock(43701, 2)` trong suốt migrate rồi seed khi khởi động. Các lệnh CLI migrate/seed dùng cùng khóa khi chạy độc lập. Truyền client đang giữ khóa xuống từng bước và mở khóa trước khi trả về pool. Seed giữ nguyên lịch fixture đã hủy, giờ slot fixture và hold đang hiệu lực trên DB đã có dữ liệu. Reset fixture dành cho DB test tách biệt và xóa đồng bộ dữ liệu waitlist. Khi quay lại phiên bản cũ, ngừng nhận ghi và dừng scheduler trước. Trong một transaction bảo trì, kết thúc offer còn `pending` thành `Expired` nếu đã đến hạn hoặc `Conflicted` nếu còn hạn, đóng hold, trả slot giữ tạm chưa có lịch về `available` và đánh dấu các sự kiện còn mở đã xử lý. Giữ lịch đã commit và dữ liệu lịch sử khi đổi phiên bản.

## 7. Non-Functional Requirements (`NFR-01` → `NFR-08`)

Các ngưỡng dưới đây là tiêu chí nghiệm thu kỹ thuật MVP. Mốc tải cho NFR-01–04 là PostgreSQL 16 và tối đa hai instance Express, tổng tối thiểu 4 vCPU/8 GB RAM, cùng mạng nội bộ, fixture 50.000 mục `active` (tối đa 5.000/chuyên khoa), 10.000 slot sắp tới, 100.000 lịch hẹn và 20 HTTP request đồng thời. Đo sau khi warm-up, dùng ít nhất 200 mẫu cho mỗi phép đo p95, với tối đa 20 bước điều phối đến hạn trong một đợt. Đo DB bằng elapsed time của query, đo HTTP ở máy chạy test, đo nghiệp vụ bằng timestamp DB.

| ID | Tiêu chí đo được | Cách kiểm chứng |
| --- | --- | --- |
| **NFR-01** | p95 truy vấn chọn ứng viên ≤ 150 ms. p95 truy vấn lấy công việc chờ/hết hạn ≤ 100 ms. | Chạy fixture có ứng viên hợp lệ, hết ứng viên và nhiều offer lịch sử. Kiểm tra `EXPLAIN (ANALYZE, BUFFERS)` cho hai truy vấn. |
| **NFR-02** | p95 HTTP ≤ 300 ms cho ghi danh, đọc/phản hồi offer, thu hồi và gán thủ công. | Đo từng endpoint dưới tải quy định. Tính cả giao dịch và serialize JSON. |
| **NFR-03** | p95 từ lúc commit giải phóng slot hoặc commit từ chối offer đến khi offer kế tiếp đọc được qua API ≤ 3 giây nếu có ứng viên hợp lệ. Poll UI mỗi 5 giây khi đang ở màn hình Patient. | Đo từ thời điểm DB xác nhận commit đến response GET đầu tiên chứa offer kế tiếp dưới danh tính owner. Kiểm tra nhịp polling trên giao diện mở sẵn. |
| **NFR-04** | p95 từ deadline đến khi ghi `Expired` và hoàn tất bước chuyển lượt/giải phóng ≤ 3 giây khi worker đang chạy. Tỷ lệ nhận phản hồi tại/sau deadline là 0%. | Tạo offer có `created_at` và `expires_at` phù hợp để tái hiện trước/đúng/sau biên. Kiểm thử API lúc tắt sweep và quét thực khi bật lại. |
| **NFR-05** | Trong tối thiểu 100 lần lặp mỗi kịch bản race, 0 slot có hơn một lịch hoạt động, 0 slot có hơn một hold hiệu lực, 0 slot/Patient có hơn một offer `pending`, 0 lịch chồng do đường ghi được BR-04 bảo vệ. | Chạy Accept–Accept, Accept–timeout, Accept–revoke, Accept–assign, đặt trực tiếp–tạo offer, cùng Patient trên hai slot và sửa giờ–đặt lịch. Kiểm tra HTTP và dữ liệu sau commit. |
| **NFR-06** | Bắt đầu đọc công việc trong ≤ 1 giây sau khi migrate/seed và DB sẵn sàng. Với 20 công việc chờ, khôi phục hết trong ≤ 10 giây, với 0 công việc đã commit bị mất và 0 offer/lịch nhân bản. | Dừng app trước commit cấp offer, ngay sau commit, giữa hai lượt và khi có offer còn hạn. Khởi động lại, kể cả hai instance, kiểm tra event/hold/offer, deadline và fixture. |
| **NFR-07** | 100% request hợp lệ về cú pháp từ role sai hoặc truy cập offer của Patient khác trả 403, 0 bản ghi bị đổi và 0 dữ liệu nhạy cảm ngoài DTO mục 5. Thiếu danh tính trả 401. | Kiểm thử ma trận owner/Patient khác/Staff/thiếu header trên các route tương ứng. Dùng tài khoản và dữ liệu demo. Header hiện tại chỉ xác định danh tính demo. |
| **NFR-08** | 100% lần thu hồi/gán thành công có đúng một audit record cùng commit với thay đổi, 0 record khi rollback. Log e2e chứa 0 số điện thoại, mật khẩu demo, mức ưu tiên hoặc nội dung `reason`. | Kiểm tra dòng audit theo `staff_user_id, slot_id, offer_id, patient_id, appointment_id, action, reason, created_at`. Mô phỏng lỗi trước commit, retry và kiểm tra log. |

## 8. Open Questions (`OQ-01` → `OQ-06`)

Các câu hỏi sau dành cho release kế tiếp hoặc triển khai ngoài môi trường demo. MVP dùng quyết định tại mục 1–7.

| ID | Câu hỏi mở rộng | Biên triển khai hiện tại |
| --- | --- | --- |
| **OQ-01** | Medical Governance lấy ưu tiên y tế thật từ đâu, ai cập nhật, ưu tiên có hiệu lực trong bao lâu và cần truy vết thay đổi thế nào? | Mức ưu tiên cấp từ dữ liệu demo, API chỉ đọc để xếp hạng. |
| **OQ-02** | Khi thêm SMS/email/push và thông báo hết hạn, xác nhận hoặc lấp slot cho Patient/Staff/Doctor, chính sách kênh, dedupe, retry và xử lý lỗi giao tin là gì? | Chỉ offer ban đầu in-app, do bản ghi offer cung cấp. |
| **OQ-03** | Patient được xem/sửa/rút mục chờ khi nào? Staff được quản lý mục chờ và tạm dừng/tiếp tục điều phối slot theo chính sách nào? | Patient ghi danh. Staff có thao tác thu hồi/gán và tra một offer theo slot. |
| **OQ-04** | Nếu hỗ trợ đổi lịch thực sự, phòng khám muốn hủy/giữ lịch cũ, thay đổi lịch mới và áp dụng kiểm tra giao nhau trên toàn bộ luồng legacy thế nào? | Waiting list tạo một lịch mới. Kiểm tra giao nhau áp dụng theo BR-04 và mục 5. |
| **OQ-05** | Có cần trigger khi tạo slot mới, khi có người mới ghi danh, cấu hình hạn phản hồi theo chuyên khoa hoặc tối ưu cho nhiều cơ sở/múi giờ không? | Hai trigger đã chốt, 15 phút cố định, một múi giờ nghiệp vụ. |
| **OQ-06** | Hệ thống dùng cơ chế xác thực nào với dữ liệu thật? Đơn vị nào duyệt quyền riêng tư, retention audit, bảng giám sát và quy mô worker độc lập? | Demo auth, dữ liệu mẫu, audit tối thiểu trong PostgreSQL và worker nội bộ. |

## 9. Handoff Checklist

Checklist xác nhận độ đầy đủ của đặc tả để bàn giao coding. AC và NFR là tiêu chí nghiệm thu implementation.

- [x] **01.** Đã đối chiếu tài liệu Day 1/Day 2 với sáu bảng và các route/service/repository đang có.
- [x] **02.** Phạm vi, hai role, giới hạn demo và các chức năng hoãn sang release sau được mô tả rõ.
- [x] **03.** Có đủ BR-01–08, nguồn truy vết, thứ tự xếp hạng và phá hòa xác định.
- [x] **04.** Có đủ US-01–07, liên kết với Must Have của backlog và AC Given–When–Then cho năm tình huống.
- [x] **05.** Vòng đời entry, offer, slot và hold có trạng thái cuối, deadline và kết quả chuyển lượt xác định.
- [x] **06.** DDL có thứ tự migration, FK, CHECK, unique index và index phục vụ truy vấn.
- [x] **07.** API có path, role, payload, response, mã lỗi và mẫu JSON cho các luồng chính.
- [x] **08.** Tên trường, enum và ID khớp DDL/JSON. Alias API cũ và các trường dẫn xuất được định nghĩa rõ.
- [x] **09.** Mapping dùng đúng đường dẫn repo, phân biệt phần tái sử dụng, mở rộng và file sẽ tạo.
- [x] **10.** Đã xác định thứ tự khóa, first-commit-wins, sở hữu offer, audit, retry và phục hồi sau restart.
- [x] **11.** Có NFR-01–08 với ngưỡng đo, bộ tải và cách kiểm chứng.
- [x] **12.** OQ-01–06 có biên triển khai rõ ràng để giữ phạm vi MVP.
