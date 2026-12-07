# Architecture Blueprint — Quản lý linh hoạt danh sách chờ

**MedBook · Activity 2 · Bước 4 · Option B đã được nhóm chọn**

Nguồn: [Architecture Decision](ArchitectureDecision.md), [Impact Analysis](ImpactAnalysis.md), [Business Rules](../day1/BusinessRules.md), [User Stories](../day1/UserStories.md), [Acceptance Criteria](../day1/AcceptanceCriteria.md), [Prioritized Backlog](../day1/PrioritizedBacklog.md), [Requirement Review](../day1/RequirementReview.md), [dữ liệu hiện trạng](../../context/boi-canh-chung/04-du-lieu.md), [API hiện trạng](../../context/boi-canh-chung/05-api.md), [thành phần và luồng hiện trạng](../../context/boi-canh-chung/06-thanh-phan-va-luong.md), [khoảng trống hiện trạng](../../context/boi-canh-chung/08-khoang-trong.md).

**Quy ước.** Đây là blueprint kỹ thuật cho Option B: sự kiện bền vững trong PostgreSQL và scheduler chạy trong cùng ứng dụng Express. Tên component, bảng, cột và endpoint *mới* là tên thiết kế dự kiến, chưa phải Business Rule hay API contract được Human duyệt. Các điểm nghiệp vụ chưa được phê duyệt ghi **Cần xác nhận**; không suy ra quy tắc từ một lựa chọn lưu trữ. `HT-BR-22..25` trong [Business Rules](../day1/BusinessRules.md) được ưu tiên hơn các `[Open Question]` cũ tương ứng trong [Acceptance Criteria](../day1/AcceptanceCriteria.md). Doctor vẫn chỉ là dữ liệu, không thêm vai trò đăng nhập.

## 1. Structural View

Luồng phụ thuộc chính: `Patient/Staff UI → Express routes → services → repositories → PostgreSQL`; scheduler nội bộ gọi cùng service/repository nghiệp vụ, **không** gọi ngược API HTTP. Request hủy/mở slot ghi `SlotAvailable` cùng transaction với thay đổi gốc; dispatcher đọc sự kiện sau commit. Notification được tách khỏi transaction nghiệp vụ để tránh gửi một offer chưa commit (`WL-Y-01/06/07`, `HT-BR-18/24/25`).

| Component | Reuse / New / Extend | Responsibility | Requirement liên quan |
| --- | --- | --- | --- |
| `server.js`, Express, `db/pool`, error handler | **Reuse** | Phục vụ API JSON và dùng PostgreSQL pool hiện có; giữ response của endpoint cũ. Khởi động scheduler sau migrate/seed là phần mở rộng ở dòng scheduler. | `WL-Y-01/06/07`; `HT-BR-02/25` |
| `demoAuth`, `requireRole`, `GET /api/me` | **Reuse** | Xác định hai vai trò `patient` và `staff`; dùng cùng header demo. Kiểm quyền sở hữu offer/mục chờ tại service; ma trận quyền chi tiết **Cần xác nhận**. | `WL-P-01/05`, `WL-S-02/04`, `HT-BR-02/03/21`; `RR-M-009` |
| `doctorRepository`, `slotRepository`, `appointmentRepository` | **Reuse** | Truy xuất bác sĩ/chuyên khoa, slot, lịch; dùng lại `one_active_appointment_per_slot` cho kết quả `Accepted`. | `WL-Y-02/05/10`, `HT-BR-07/17/19/22` |
| `appointmentService.cancelAppointment` | **Extend** | Giữ logic hủy và response hiện tại; trong cùng transaction ghi sự kiện slot vừa được giải phóng. | `WL-Y-01`, `HT-BR-09/25`; `RR-A-005` |
| `slotService.updateSlot` | **Extend** | Với thao tác Staff mở lại slot, kiểm tra và ghi trạng thái trong transaction cùng sự kiện; đóng khe hở hiện trạng `HT-GAP-10`. Không phát sự kiện cho `POST /api/slots`. | `WL-Y-01`, `HT-BR-15/16/25` |
| `appointmentService.bookAppointment` và slot read APIs | **Extend** | Đặt trực tiếp phải từ chối slot đang được giữ cho vòng offer; danh sách slot khả dụng không hiển thị slot đang giữ. Giữ hành vi khác và hợp đồng API hiện có. | `WL-P-04`, `WL-Y-06`, `HT-BR-05/23/24`; `AC-Y06-05` |
| Patient/Staff views và `public/js/api.js` | **Extend** | Patient ghi danh, nhận và phản hồi offer; Staff thu hồi/gán thủ công kèm lý do. Tái sử dụng UI đăng nhập, trạng thái và cơ chế gọi API. Phạm vi màn hình xem/sửa mục chờ **Cần xác nhận**. | `WL-P-01/04/05`, `WL-S-02/04`, `WL-Y-11`, `HT-BR-20/21` |
| `migrate.js` và chiến lược seed | **Extend** | Bổ sung dữ liệu/ràng buộc cho mục chờ, offer và công việc; ngăn seed khởi động ghi đè slot/appointment đang liên quan đến offer. Không đổi dữ liệu mẫu người dùng thành quy tắc nghiệp vụ. | `WL-Y-04/06/07/10`, `HT-BR-18/19/22/24`; `HT-GAP-01/02` |
| WaitingList API/service/repository | **New** | Nhận yêu cầu ghi danh, lưu tiêu chí bác sĩ/chuyên khoa và `created_at`; kiểm tra quyền theo quyết định nghiệp vụ. Nguồn và thẩm quyền ưu tiên y tế **Cần xác nhận**. | `WL-P-01`, `WL-Y-02`, `HT-BR-17`; `RR-M-001/009`, `RR-A-007` |
| SlotAvailability event repository | **New** | Lưu sự kiện nguồn và slot ID trong cùng commit với hủy/mở slot; cung cấp công việc bền vững cho dispatcher, nhận diện xử lý lặp. | `WL-Y-01/03`, `HT-BR-19/25`; `RR-N-019` |
| Dispatcher/ranking service | **New** | Đọc sự kiện theo thứ tự slot gần giờ khám, chọn ứng viên theo `HT-BR-17`, kiểm tra lịch trùng và offer `pending`, rồi thử giữ slot/tạo offer. Không gửi offer nếu kiểm tra tại thời điểm ghi thất bại. | `WL-P-07`, `WL-Y-02/03/04/05/06`, `HT-BR-17/19/23/24`; `AC-Y06-01/05` |
| SlotOffer API/service/repository | **New** | Lưu vòng đời offer; nhận `Accepted`/`Declined`, kiểm tra deadline và quyền sở hữu; `Accepted` tạo appointment `booked`, `Declined` chuyển lượt. | `WL-P-04/05`, `WL-Y-08/10`, `HT-BR-18/22/24`; `AC-P05-01..05` |
| DB-backed scheduler/sweeper | **New** | Trong cùng ứng dụng, quét `expires_at`, chuyển offer quá hạn sang `Expired`, phát công việc xét tiếp; đọc lại sau restart. Không coi timer trong RAM là nguồn sự thật. | `WL-Y-07/08`, `HT-BR-18/23/24`; `AC-Y07-01/03/04`, `RR-N-019` |
| Staff intervention service/API | **New** | Thu hồi offer `pending` và gán thủ công slot với lý do bắt buộc; tham gia cùng ranh giới tranh chấp offer/slot. Tạm dừng slot là Should Have, chỉ thêm sau khi điều kiện bỏ tạm dừng được duyệt. | `WL-S-02/04`, `WL-Y-11`, `HT-BR-21/24`; `RR-N-021` |
| Notification service và in-app/SMS giả lập | **New** | Cung cấp offer cùng hạn cho Patient; sự kiện hết hạn/xác nhận và bên nhận bổ sung theo `HT-BR-20` nhưng mức ưu tiên triển khai theo backlog Human. Quy tắc retry, gửi trùng, nội dung riêng tư **Cần xác nhận**. | `WL-P-04/06`, `WL-Y-06/09`, `HT-BR-20`; `AC-Y06-01/04`, `RR-N-018/020` |

## 2. Interaction View

**Tiền điều kiện:** Có mục waiting list đủ điều kiện theo quy tắc được phê duyệt, hệ thống chỉ xét hai trigger `HT-BR-25`. Mục chờ có những trạng thái nào, ai được tạo/sửa/rút và dữ liệu bắt buộc: **Cần xác nhận** (`WL-P-01`, `RR-M-001/009`). Để tránh biến thiết kế thành rule mới, bảng dưới đây mô tả hành vi hệ thống khi dữ liệu đó đã hợp lệ, không tự chốt vòng đời mục chờ.

### Main Flow — slot trống → offer → `Accepted`

| Step | Actor/Component | Action | API/Event | Input/Output & State Change |
| --- | --- | --- | --- | --- |
| M1 | Patient hoặc Staff → appointment route | Hủy appointment theo quyền hiện hành. | **Extend** `POST /api/appointments/:id/cancel` | Nhận appointment ID; vẫn trả appointment `cancelled`. `WL-Y-01`, `HT-BR-09/25`. |
| M2 | Appointment service + PostgreSQL | Trong transaction: khóa/kiểm tra appointment, chuyển `cancelled`, giải phóng slot, ghi sự kiện `SlotAvailable` với nguồn hủy; commit cùng nhau. | **New event** `SlotAvailable` | `appointments.status=cancelled`, `slots.status=available`, event chờ xử lý. Không phát event nếu rollback. `HT-BR-24/25`. |
| M3 | Dispatcher | Nhận sự kiện; sắp slot khả dụng tuần tự theo giờ khám gần nhất. Khi nhiều slot cùng giờ, thứ tự phụ **Cần xác nhận**. | **Consume** `SlotAvailable` | Chỉ chọn slot vẫn phù hợp sau khi đọc trạng thái hiện tại; sự kiện cũ không tự tạo offer. `WL-Y-03`, `HT-BR-19`, `RR-E-011`. |
| M4 | Ranking service | Xếp ứng viên: ưu tiên y tế, phù hợp bác sĩ/chuyên khoa, `created_at`; loại Patient có lịch `booked`/`confirmed` trùng giờ hoặc offer `pending` khác. | Internal `SelectCandidate` | Đầu ra: ứng viên tiếp theo hoặc không có; nguồn ưu tiên y tế **Cần xác nhận**. `WL-Y-02/04/05`, `HT-BR-17/19`, `AC-Y06-01/05`. |
| M5 | Offer service + PostgreSQL | Khóa và kiểm tra lại slot, Patient, offer và lịch liên quan; nếu hợp lệ thì giữ slot và tạo offer `pending`. Không thay đổi tập giá trị `slots.status`: đề xuất dùng `booked` và bản ghi giữ slot cho vòng điều phối, khác slot Staff chặn. | Internal `OfferPrepared` | `slots.status=booked`; bản ghi giữ slot đang hiệu lực; `slot_offers.status=pending` cho đúng một Patient/slot. Không tạo appointment ở bước này. Cách ghi thời điểm “tạo và gửi” khi kênh thông báo lỗi **Cần xác nhận**. `WL-Y-04/06`, `HT-BR-18/23/24`, `AC-Y06-01`. |
| M6 | Notification service → Patient | Gửi offer kèm thời hạn phản hồi bằng in-app/SMS giả lập theo quy tắc được chốt. | **New event** `OfferIssued`/notification | Lưu `expires_at` trong PostgreSQL theo mốc tạo và gửi; Patient nhận hạn 15 phút. Định nghĩa gửi thành công, retry và khả năng gửi trùng **Cần xác nhận**. `WL-P-04`, `WL-Y-06`, `HT-BR-18/20`, `AC-Y06-01`, `RR-N-018`. |
| M7 | Patient → Offer API | Gửi `Accepted` trước deadline và đối với offer của mình. | **New** `POST /api/offers/:id/respond` (tên dự kiến) | Input `Accepted`; yêu cầu sai quyền/trạng thái bị từ chối. `WL-P-05`, `HT-BR-18`, `AC-P05-01/03`. |
| M8 | Offer service + appointment repository | Trong cùng transaction, kiểm tra offer còn `pending`, deadline chưa qua, slot còn được giữ cho offer đó và Patient không có lịch trùng; cập nhật offer `Accepted`, tạo appointment `booked` cho Patient/slot và kết thúc hold. Bên commit trước thắng nếu timeout/Staff cùng thao tác. | Internal `OfferAccepted`; response API | `slot` vẫn `booked`, appointment mới `booked`, offer `Accepted`, hold hết hiệu lực; unique index hiện có ngăn hai lịch hoạt động/slot. Staff xác nhận về sau qua API hiện có. `WL-Y-10`, `HT-BR-07/22/24`, `AC-P05-01/05`. |

**Biến thể trigger Staff:** Khi Staff mở slot bị chặn bằng `PUT /api/slots/:id`, `slotService.updateSlot` phải kiểm tra/ghi trong transaction và tạo cùng `SlotAvailable` nếu chuyển hợp lệ sang `available`. Luồng tiếp tục từ M3; giữ response và quyền API cũ. `POST /api/slots` không phải trigger đã duyệt (`WL-Y-01`, `HT-BR-15/25`, `RR-A-005`).

### Alternative Flow — `Declined` và chuyển lượt

| Step | Actor/Component | Action | API/Event | Input/Output & State Change |
| --- | --- | --- | --- | --- |
| A1 | Patient → Offer API | Gửi `Declined` khi offer của mình còn `pending` và chưa quá hạn. | **New** `POST /api/offers/:id/respond` | Input `Declined`; phản hồi khác `Accepted`/`Declined` bị từ chối. `WL-P-05`, `HT-BR-18`, `AC-P05-02/03`. |
| A2 | Offer service | Chuyển `pending → Declined` có điều kiện; tạo tín hiệu xét ứng viên kế tiếp trong cùng transaction. Bản ghi giữ slot vẫn hiệu lực giữa hai offer nếu còn ứng viên. | **New event** `OfferTurnAdvanced` | Không tạo appointment. Timeout hoặc Staff đã commit trước thì thao tác đến sau bị từ chối. `WL-Y-07`, `HT-BR-18/23/24`, `AC-Y06-02`, `AC-Y07-02`. |
| A3 | Dispatcher | Kiểm tra lại tính đủ điều kiện của ứng viên tiếp theo, lặp M4–M6. Nếu hết ứng viên, kết thúc hold và trả slot `available` theo `HT-BR-23` trong cùng transaction. | **Consume** `OfferTurnAdvanced` | Offer kế tiếp `pending` hoặc `slots.status=available` và hold hết hiệu lực. Việc xác định “hết ứng viên” và kết quả vận hành khác **Cần xác nhận** (`RR-M-010`). `WL-Y-06/07`, `HT-BR-18/23`, `AC-Y07-02/05`. |

### Exception Flow — timeout, conflict và can thiệp

| Step | Actor/Component | Action | API/Event | Input/Output & State Change |
| --- | --- | --- | --- | --- |
| E1 | Scheduler/sweeper | Sau restart và theo chu kỳ, đọc offer `pending` có `expires_at` đã đến; chuyển có điều kiện sang `Expired` và ghi tín hiệu chuyển lượt. | Internal `OfferExpired` + `OfferTurnAdvanced` | Không hết hạn lại `Accepted`/`Declined`/`Expired` hoặc offer Staff đã thu hồi; sự kiện lặp không phát thêm offer. Tần suất quét/độ trễ hiển thị **Cần xác nhận**. `WL-Y-07/08`, `HT-BR-18/24`, `AC-Y07-01/03/04`, `RR-N-019`. |
| E2 | Patient/Offer service | `Accepted` đến sau `expires_at` nhưng trước lần sweep, hoặc sau offer đã `Expired`: từ chối ngay bằng thời điểm server và trạng thái mới nhất. | **New** `POST /api/offers/:id/respond` | Không tạo appointment; kết quả trạng thái phải nhất quán với timeout, mã lỗi/nội dung lỗi **Cần xác nhận**. `WL-Y-08`, `HT-BR-18/24`, `AC-P05-04`, `AC-Y07-04`. |
| E3 | Dispatcher | Slot không còn hợp lệ, Patient có lịch trùng hoặc offer `pending` khác ngay trước khi gửi: không phát offer cho ứng viên đó. | Internal conflict | Không tạo thêm offer `pending`; việc tiếp tục xét trong từng tình huống slot mất khả dụng **Cần xác nhận**. `WL-P-07`, `WL-Y-04/05`, `HT-BR-19/24`, `AC-Y06-05`, `AC-Y07-05`. |
| E4 | Patient/Offer service | `Accepted` khi offer còn `pending` nhưng slot/Patient đã thay đổi: từ chối hoàn tất nhận slot. | **New** `POST /api/offers/:id/respond` | Không tạo appointment; trạng thái cuối của offer, thông báo và có chuyển lượt không **Cần xác nhận**. `AC-P05-05`, `HT-BR-24`, `RR-E-014/015`. |
| E5 | Staff intervention service | Staff thu hồi offer `pending` hoặc gán thủ công slot, nhập lý do. Thao tác này tranh chấp với `Accepted`/timeout trên cùng offer/slot. | **New** Staff API; internal intervention event | Bên hợp lệ commit trước được ghi nhận; bên đến sau bị từ chối. Trạng thái offer sau thu hồi, quy tắc gán khi có offer và thông báo **Cần xác nhận**. `WL-S-02/04`, `WL-Y-11`, `HT-BR-21/24`, `RR-N-021`. |

### API & Event Catalogue

Tên API/event mới là **đề xuất**, input/output chi tiết, mã lỗi và phân quyền chưa chốt được đánh dấu tương ứng. Không thay đổi path hay response của API hiện có.

| API / Event | New / Extend | Producer → Consumer | Payload / contract dự kiến | Requirement liên quan |
| --- | --- | --- | --- | --- |
| `POST /api/appointments/:id/cancel` | **Extend** | Patient/Staff → appointment service | Input/response cũ; transaction thêm `SlotAvailable` khi hủy thành công và giải phóng slot. | `WL-Y-01`, `HT-BR-09/25` |
| `PUT /api/slots/:id` | **Extend** | Staff → slot service | Input/response cũ; ghi event khi mở lại hợp lệ sang `available`. | `WL-Y-01`, `HT-BR-15/25` |
| `POST /api/appointments` và `GET /api/doctors/:id/slots`, `GET /api/slots/available` | **Extend** | Patient → appointment/slot service | Giữ contract; không đặt/hiển thị slot có offer `pending` đang giữ. | `WL-P-04`, `HT-BR-05/23`, `AC-Y06-05` |
| `POST /api/waiting-list` | **New, dự kiến** | Patient → WaitingList service | Tiêu chí bác sĩ/chuyên khoa và Patient từ auth; dữ liệu bắt buộc, quyền và response **Cần xác nhận**. | `WL-P-01`, `HT-BR-17`, `RR-M-001/009` |
| `POST /api/offers/:id/respond` | **New, dự kiến** | Patient → Offer service | `Accepted` hoặc `Declined`; xác thực sở hữu, deadline, trạng thái; schema/mã lỗi **Cần xác nhận**. | `WL-P-05`, `WL-Y-08/10`, `HT-BR-18/22/24`, `AC-P05-01..05` |
| `POST /api/staff/offers/:id/revoke` | **New, dự kiến** | Staff → intervention service | Offer ID + lý do bắt buộc; trạng thái sau thu hồi **Cần xác nhận**. | `WL-S-02`, `WL-Y-11`, `HT-BR-21/24` |
| `POST /api/staff/slots/:id/assign` | **New, dự kiến** | Staff → intervention service | Slot ID, Patient ID, lý do; quan hệ với offer `pending`/trùng lịch **Cần xác nhận**. | `WL-S-04`, `WL-Y-11`, `HT-BR-21/24` |
| `SlotAvailable` | **New, internal durable event** | cancel/open service → dispatcher | `event_id`, `slot_id`, nguồn `appointment_cancelled` hoặc `staff_reopened`, `occurred_at`, source reference; ghi cùng transaction. | `WL-Y-01/03`, `HT-BR-25` |
| `OfferIssued` | **New, internal event** | Offer service → notification | Offer ID, Patient ID, slot ID, deadline; mức dữ liệu trong thông báo **Cần xác nhận**. | `WL-P-04`, `WL-Y-06`, `HT-BR-18/20`, `AC-Y06-01` |
| `OfferTurnAdvanced` / `OfferExpired` | **New, internal durable signals** | Offer service/sweeper → dispatcher/notification | Offer ID, slot ID, lý do `Declined`/`Expired`; dedupe theo nguồn chuyển trạng thái. | `WL-Y-07/08`, `HT-BR-18/23/24`, `AC-Y07-01..05` |
| `OfferAccepted` | **New, internal event** | Offer service → notification/UI | Offer ID + appointment ID `booked`; không coi là `confirmed`. | `WL-Y-10`, `HT-BR-22`, `AC-P05-01` |

Thông báo hết hạn/xác nhận cho Patient và thông báo lấp slot cho Staff/Doctor nằm trong `HT-BR-20` nhưng story tương ứng `WL-P-06`, `WL-Y-09` là **Should Have** theo quyết định ưu tiên Human. Bảng không ngầm nâng chúng thành phần bắt buộc của luồng MVP.

## 3. Data & State View

### Data changes

Các kiểu/cột dưới đây là **đề xuất mức blueprint** để kiểm tra tính khả thi của Option B. Tên cột, yêu cầu lưu lịch sử và quyền đối với dữ liệu nhạy cảm cần được xác nhận trong thiết kế chi tiết.

| Entity | Reuse / Extend / New | Các cột & Ràng buộc chính | Purpose | Requirement / Rule |
| --- | --- | --- | --- | --- |
| `users`, `patients`, `doctors`, `specializations` | **Reuse** | Giữ PK/FK hiện có và hai role `patient`/`staff`; `patients` chưa có mức ưu tiên y tế; Doctor không có login. | Nhận diện chủ thể, chuyên khoa, bác sĩ khi ghi danh/xếp hạng. Nơi lưu mức ưu tiên và người có quyền cập nhật **Cần xác nhận**. | `WL-P-01`, `WL-Y-02`, `HT-BR-03/17`, `RR-A-007` |
| `appointments` | **Reuse** | `patient_id`, `slot_id`, `status`, `type`; unique index hiện có trên `slot_id` khi `booked`/`confirmed`. | Giữ invariant một lịch hoạt động/slot; `Accepted` tạo bản ghi `booked`. | `WL-Y-05/10`, `HT-BR-07/19/22/24` |
| `slots` | **Extend** | Giữ `status ∈ {available, booked}` và `doctor_id`, ngày/giờ; đường ghi/đọc phải xét bản ghi giữ slot liên kết. Không thêm trạng thái slot thứ ba theo blueprint này. | Slot `booked` cho điều phối được phân biệt bằng bản ghi giữ slot đang hiệu lực; không nhầm với Staff chặn slot `booked` mà không có appointment. | `WL-Y-01/06`, `HT-BR-05/15/16/23/25` |
| `waiting_list_entries` (tên dự kiến) | **New** | Đề xuất `id`, `patient_id` FK, tiêu chí chuyên khoa/bác sĩ, `created_at`; trường ưu tiên y tế, trạng thái và ràng buộc số mục mỗi Patient **Cần xác nhận**. Không suy ra ưu tiên từ thứ tự row. | Đầu vào xếp hạng và truy vết thời điểm đăng ký. | `WL-P-01`, `WL-Y-02`, `HT-BR-17`, `RR-M-001/009`, `RR-A-007` |
| `slot_dispatch_holds` (tên dự kiến) | **New** | Đề xuất `slot_id` duy nhất khi hold còn hiệu lực, tham chiếu sự kiện khởi đầu và trạng thái hiệu lực. Hold được giải phóng khi `Accepted` tạo appointment hoặc khi hết ứng viên sau `Declined`/`Expired`; cách lưu lịch sử hold **Cần xác nhận**. | Phân biệt slot `booked` để điều phối với slot Staff chặn, và giữ slot liên tục giữa hai lượt offer. | `WL-Y-06/07/10`, `HT-BR-23/24`, `AC-Y07-01/05` |
| `slot_offers` (tên dự kiến) | **New** | Đề xuất `id`, `waiting_list_entry_id`, `patient_id`, `slot_id`, `status`, `created_at`, `expires_at`, `responded_at`; trạng thái đã chốt: `pending`, `Accepted`, `Declined`, `Expired`; trạng thái sau Staff thu hồi **Cần xác nhận**. Ràng buộc tối đa một `pending`/Patient và một `pending`/slot cần được bảo vệ ở DB; lựa chọn index/constraint chi tiết chờ mô hình cuối. | Lưu offer, hạn 15 phút, kết quả và quan hệ giữ slot. | `WL-P-04/05`, `WL-Y-04/06/07/08/10`, `HT-BR-18/19/22/23/24` |
| `slot_availability_events` (tên dự kiến) | **New** | Đề xuất `id`, `slot_id`, `source_type`, `source_id`, `occurred_at`, `processed_at`/trạng thái xử lý; định danh nguồn sự kiện để tránh tạo lặp khi retry. | Công việc bền vững được ghi cùng commit hủy/mở slot, đọc lại sau restart. | `WL-Y-01/03`, `HT-BR-19/25`, `RR-N-019` |
| Công việc chuyển lượt/thông báo (tên bảng **Cần xác nhận**) | **New** | Cần lưu tham chiếu offer, loại công việc, trạng thái xử lý và dấu dedupe nếu xử lý bất đồng bộ. Số lần retry/thời hạn giữ **Cần xác nhận**. | Không mất lượt xét tiếp hoặc thông báo sau crash ở ranh giới commit–gửi; không khẳng định gửi ngoài DB đúng một lần. | `WL-Y-06/07/09`, `HT-BR-18/20/24`, `RR-N-018/019` |
| Staff intervention reason/audit (vị trí lưu **Cần xác nhận**) | **New** | Tối thiểu liên kết Staff, offer/slot và lý do bắt buộc; phạm vi lịch sử, dữ liệu trước/sau, thời hạn lưu **Cần xác nhận**. | Thực thi và truy vết can thiệp. | `WL-S-02/04`, `WL-Y-11`, `HT-BR-21`, `RR-N-021` |

### State Transition

**Slot:** `available`/`booked` là hai giá trị **hiện có**. Cột “nguồn/điều kiện” mô tả quan hệ với bản ghi giữ slot và offer, không tạo trạng thái slot DB mới. Chuyển trạng thái phải kiểm tra appointment hoạt động và hold trong cùng ranh giới nhất quán (`HT-BR-07/23/24`).

| Entity | From → To | Trigger / actor | Điều kiện và tác động | Requirement / Rule |
| --- | --- | --- | --- | --- |
| Slot | `booked → available` | Hủy appointment bởi Patient/Staff | Appointment `booked`/`confirmed` chuyển `cancelled`, slot giải phóng, ghi `SlotAvailable`. | `WL-Y-01`, `HT-BR-09/25` |
| Slot | `booked → available` | Staff mở lại slot bị chặn | Chỉ khi không có appointment hoạt động; ghi `SlotAvailable`. Phải phân biệt với slot đang giữ offer. | `WL-Y-01`, `HT-BR-15/23/25` |
| Slot | `available → booked` (giữ cho offer) | Dispatcher | Có ứng viên hợp lệ, không còn appointment hoạt động/offer `pending` khác; tạo offer `pending` cùng giao dịch. | `WL-Y-06`, `HT-BR-19/23/24`, `AC-Y06-01/05` |
| Slot | `booked → booked` | Patient `Accepted` | Xóa ý nghĩa giữ tạm bằng cách offer thành `Accepted` và tạo appointment `booked`; slot vẫn `booked`. | `WL-Y-10`, `HT-BR-22/23`, `AC-P05-01` |
| Slot | `booked → booked` | `Declined`/`Expired` còn ứng viên tiếp theo | Bản ghi hold vẫn hiệu lực cho lượt xét tiếp, không mở đặt trực tiếp giữa hai offer. | `WL-Y-07`, `HT-BR-18/23` |
| Slot | `booked → available` | `Declined`/`Expired` và hết ứng viên | Không còn offer `pending`/appointment hoạt động; mở lại theo `HT-BR-23`. | `WL-Y-07`, `HT-BR-23`, `AC-Y07-05` |
| Slot | `available → booked` | Patient đặt trực tiếp hoặc Staff chặn giờ | Giữ hành vi hiện có; nếu slot đang có hold hiệu lực thì không được đặt trực tiếp. | `HT-BR-05/16/23/24` |

**WaitingListEntry:** tài liệu đã duyệt chưa chốt tập trạng thái và vòng đời (`RR-M-001/009`). Bảng này ghi các **sự kiện nghiệp vụ cần biểu diễn**, không tự đặt tên trạng thái mới.

| Entity | From → To | Trigger / actor | Điều kiện và tác động | Requirement / Rule |
| --- | --- | --- | --- | --- |
| WaitingListEntry | Chưa tồn tại → trạng thái ban đầu **Cần xác nhận** | Patient ghi danh | Lưu Patient, tiêu chí phù hợp và `created_at`; quyền, dữ liệu bắt buộc và trạng thái ban đầu **Cần xác nhận**. | `WL-P-01`, `WL-Y-02`, `HT-BR-17`, `RR-M-001/009` |
| WaitingListEntry | Trạng thái đủ điều kiện **Cần xác nhận** → sau khi nhận offer **Cần xác nhận** | Dispatcher phát offer | Có thể cần đánh dấu mục đã được xét; tác động đến khả năng nhận offer sau `Declined`/`Expired` **Cần xác nhận**. Không tự chốt một mục có thể nhận lại bao nhiêu lần. | `WL-Y-02/06/07`, `HT-BR-17/18`, `RR-M-001` |
| WaitingListEntry | Trạng thái bất kỳ → sau `Accepted`/rút tên/hủy hồ sơ **Cần xác nhận** | Patient/System | Quy tắc rút tên và thay đổi mục sau nhận lịch chưa được duyệt; không tự tạo chuyển trạng thái. | `WL-P-03` (Should Have), `WL-Y-10`, `RR-E-015`, `RR-M-001` |

**SlotOffer:** `Accepted`, `Declined`, `Expired` là các trạng thái/kết quả đã nêu trong Business Rules. Thao tác Staff thu hồi có quyền đã duyệt nhưng **tên trạng thái đích chưa được duyệt**.

| Entity | From → To | Trigger / actor | Điều kiện và tác động | Requirement / Rule |
| --- | --- | --- | --- | --- |
| SlotOffer | Chưa tồn tại → `pending` | Dispatcher tạo/gửi offer | Giữ slot, lưu mốc `expires_at` tương ứng 15 phút từ tạo và gửi; nghĩa của “gửi” khi thông báo lỗi **Cần xác nhận**. | `WL-P-04`, `WL-Y-06`, `HT-BR-18/20/23`, `AC-Y06-01` |
| SlotOffer | `pending → Accepted` | Patient phản hồi | Offer thuộc Patient, trước deadline, không xung đột; tạo appointment `booked` cùng transaction. | `WL-P-05`, `WL-Y-10`, `HT-BR-18/22/24`, `AC-P05-01/05` |
| SlotOffer | `pending → Declined` | Patient phản hồi | Trước deadline; ghi công việc chuyển lượt. | `WL-P-05`, `WL-Y-07`, `HT-BR-18/23/24`, `AC-P05-02` |
| SlotOffer | `pending → Expired` | Scheduler/sweeper | Deadline đến và chưa có phản hồi hợp lệ; ghi công việc chuyển lượt; quá hạn từ chối `Accepted` dù sweep chưa chạy. | `WL-Y-07/08`, `HT-BR-18/24`, `AC-Y07-01/03/04` |
| SlotOffer | `pending → trạng thái thu hồi Cần xác nhận` | Staff can thiệp có lý do | Chỉ xử lý nếu chưa có thao tác hợp lệ khác commit; trạng thái slot/chuyển lượt/thông báo sau thu hồi **Cần xác nhận**. | `WL-S-02`, `WL-Y-11`, `HT-BR-21/24`, `RR-N-021` |
| SlotOffer | `Accepted`/`Declined`/`Expired` → không đổi do phản hồi/timeout lặp | Patient hoặc scheduler | Không áp dụng lại kết quả; phản hồi đến sau bị từ chối, cách mã hóa lỗi **Cần xác nhận**. | `WL-Y-08`, `HT-BR-18/24`, `AC-P05-03/04`, `AC-Y07-03` |

### Concurrency, idempotency và recovery sau restart

| Cơ chế thiết kế | Áp dụng / bằng chứng cần kiểm tra | Requirement / Rule |
| --- | --- | --- |
| Transaction nguồn sự kiện | Hủy appointment hoặc Staff mở slot và ghi `SlotAvailable` trong **một commit**; rollback không để lại event. Điều chỉnh `slotService.updateSlot` để kiểm tra và ghi cùng transaction, khắc phục `HT-GAP-10`. | `WL-Y-01`, `HT-BR-24/25`, `RR-N-019` |
| Khóa và thứ tự thao tác | Dùng row-level lock `SELECT ... FOR UPDATE` hoặc cập nhật có điều kiện cho slot/offer. Đường đặt lịch hiện khóa slot trước; đường hủy hiện khóa appointment trước rồi cập nhật slot. Khi bổ sung khóa phải xác định thứ tự chung và kiểm thử deadlock, không khẳng định đã an toàn chỉ nhờ lock. | `WL-Y-04/06/10`, `HT-BR-07/19/22/23/24`, `RR-N-016/017` |
| Ràng buộc DB và kiểm tra lại | Unique index appointment hiện có giữ một lịch hoạt động/slot; cần bảo vệ riêng tối đa một offer `pending`/Patient, một offer `pending`/slot và một hold hiệu lực/slot. Trước phát offer và trước `Accepted`, kiểm tra lại lịch trùng và trạng thái slot trong transaction; không coi kết quả xếp hạng cũ là kết quả cuối. | `WL-P-07`, `WL-Y-04/05/06/10`, `HT-BR-07/19/24`, `AC-Y06-05`, `AC-P05-05` |
| First-commit-wins | `Accepted`, `Declined`, timeout, Staff thu hồi/gán thủ công chỉ chuyển trạng thái nếu offer/slot còn điều kiện hợp lệ. Một commit thành công; bên còn lại đọc trạng thái mới và bị từ chối rõ ràng. Giao dịch tạo appointment phải gắn với chuyển offer `Accepted`; không gửi kết quả thành công trước commit. | `WL-P-05`, `WL-S-02/04`, `WL-Y-07/08/10/11`, `HT-BR-22/24`, `AC-P05-03/05`, `AC-Y07-03` |
| Deadline theo DB | Lưu `expires_at` bền vững; API phản hồi so với đồng hồ server/DB ngay cả khi sweeper chưa cập nhật `Expired`. Sweep theo chu kỳ quét offer đến hạn, có điều kiện để không hết hạn hai lần. Quy ước đồng hồ/múi giờ và ngữ nghĩa ở đúng mốc deadline **Cần xác nhận**. | `WL-Y-07/08`, `HT-BR-18/24`, `AC-P05-04`, `AC-Y07-04`, `RR-N-022` |
| Công việc lặp và gửi thông báo | Event/công việc có định danh nguồn và dấu xử lý để retry sau crash không tạo offer/appointment thứ hai. Gửi SMS/in-app xảy ra ngoài transaction PostgreSQL nên không thể suy ra exactly-once delivery; dedupe, retry và trạng thái giao hàng **Cần xác nhận**. | `WL-Y-01/06/07/09`, `HT-BR-20/24/25`, `RR-N-018/019` |
| Recovery khi khởi động | Sau migrate, kiểm tra dữ liệu seed để không ghi đè slot/appointment liên quan; scheduler đọc lại sự kiện chưa xử lý và offer `pending` quá hạn từ DB rồi tiếp tục. Nếu nhiều app instance cùng chạy, cần cơ chế chỉ một luồng chọn slot theo thứ tự toàn cục; cách triển khai/mức tải **Cần xác nhận**. | `WL-Y-03/07`, `HT-BR-18/19/25`, `RR-N-019`, `HT-GAP-01/02` |

**Giới hạn cần giữ khi triển khai:** API mới, tập trạng thái WaitingListEntry, trạng thái thu hồi offer, nguồn ưu tiên y tế, cách tính slot sát giờ khám, thứ tự khi nhiều slot cùng giờ, nội dung/quyền thông báo và yêu cầu audit chưa được Human chốt. Các phần này được đánh dấu **Cần xác nhận** trong [Requirement Review](../day1/RequirementReview.md); blueprint không thay thế quyết định nghiệp vụ.
