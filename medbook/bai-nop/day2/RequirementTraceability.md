# Requirement Traceability — Architecture Blueprint Option B

**MedBook · Activity 2 · Bước 5 · Design coverage review**

Nguồn: [Architecture Blueprint](ArchitectureBlueprint.md), [Business Rules](../day1/BusinessRules.md), [User Stories](../day1/UserStories.md), [Acceptance Criteria](../day1/AcceptanceCriteria.md), [Prioritized Backlog](../day1/PrioritizedBacklog.md), [Requirement Review](../day1/RequirementReview.md), [Security & Reliability Review](SecurityReliabilityReview.md).

**Cách đọc trạng thái:** `Có` = blueprint xác định component và hành vi thiết kế đủ để truy vết; **không** có nghĩa đã triển khai/kiểm thử. `Một phần` = có component nhưng điều kiện nghiệp vụ hoặc xử lý lỗi còn **Cần xác nhận**. `Chưa có` = blueprint chưa có đường xử lý tương ứng. Các Business Rule `HT-BR-01..16` là baseline hiện trạng: `Có` có thể chỉ nghĩa là **Reuse, giữ nguyên**, không phải component waiting list mới.

**Sai lệch số lượng:** Yêu cầu nêu “15 User Stories Must Have”, nhưng cột **Human quyết định** trong [Prioritized Backlog](../day1/PrioritizedBacklog.md) có **16**: `WL-P-01/04/05/07` (4), `WL-S-02/04` (2), `WL-Y-01..08/10/11` (10). Ma trận liệt kê đủ 16 để không bỏ sót. `WL-P-06` và `WL-Y-09` đã được hạ xuống Should Have; `WL-S-03` cũng là Should Have.

## Requirement Traceability Matrix — User Stories Must Have

| Requirement (US/AC/BR) | Component thiết kế | Status (Có / Một phần / Chưa có) | Notes |
| --- | --- | --- | --- |
| `WL-P-01` — Patient ghi danh | WaitingList API/service/repository, `waiting_list_entries`, Patient UI, auth | **Một phần** | Có luồng/điểm lưu dự kiến; dữ liệu bắt buộc, quyền và trạng thái mục chờ **Cần xác nhận** (`RR-M-001/009`). |
| `WL-P-04` — nhận offer và hạn | Offer service, notification, Patient UI, `slot_offers.expires_at` | **Một phần** | `AC-Y06-01`, `HT-BR-18/20`; chưa chốt gửi thất bại có bắt đầu 15 phút hay không (`RR-N-018`). |
| `WL-P-05` — `Accepted`/`Declined` | Offer API/service, appointment repository, dispatcher | **Có** | Main M7–M8, Alternative A1–A3; `AC-P05-01/02/03`, `HT-BR-18/22/24`. Mã lỗi cụ thể **Cần xác nhận**. |
| `WL-P-07` — không nhận offer trùng lịch | Ranking service, appointment/slot repositories | **Một phần** | M4/M8/E3 kiểm tra lịch hoạt động; thời điểm/định nghĩa xung đột và phạm vi đặt trực tiếp còn mở (`AC-Y06-05`, `HT-BR-19`, `RR-C-008`). |
| `WL-S-02` — thu hồi offer `pending` | Staff intervention API/service, Staff UI, offer/hold | **Một phần** | E5 và API dự kiến; trạng thái sau thu hồi, hold/chuyển lượt và thông báo **Cần xác nhận** (`HT-BR-21/24`, `RR-N-021`). |
| `WL-S-04` — gán thủ công slot | Staff intervention API/service, Staff UI, appointment/slot repositories | **Một phần** | E5 và API dự kiến; tác động lên offer `pending`, lịch trùng và trạng thái appointment **Cần xác nhận** (`HT-BR-21/24`, `RR-N-021`). |
| `WL-Y-01` — phát hiện slot trống | Extend cancel/open services, `SlotAvailable` event repository | **Có** | M1–M3 và biến thể Staff; chỉ hủy appointment hoặc Staff mở lại slot, theo `HT-BR-25`. |
| `WL-Y-02` — xếp hạng ứng viên | Dispatcher/ranking, WaitingList repository, doctor/specialization repositories | **Một phần** | Thứ tự `HT-BR-17` đã có; nguồn và thẩm quyền ưu tiên y tế **Cần xác nhận** (`RR-A-007`). |
| `WL-Y-03` — slot tuần tự gần giờ nhất | Dispatcher, `slot_availability_events` | **Một phần** | M3 chỉ rõ thứ tự chính; tie-break, nhiều instance và định nghĩa “gần nhất” **Cần xác nhận** (`HT-BR-19`, `RR-E-011`, `RR-A-023`). |
| `WL-Y-04` — tối đa một offer `pending`/Patient | Offer service, `slot_offers`, DB constraint dự kiến | **Có** | M4/M5 và bảng concurrency nêu kiểm tra + ràng buộc; cần chứng minh bằng test đồng thời (`HT-BR-19/24`, `RR-N-017`). |
| `WL-Y-05` — loại lịch `booked`/`confirmed` trùng | Ranking, appointment/slot repositories, Offer service | **Một phần** | M4/M8/E3 kiểm tra lại; xử lý khi lịch thay đổi sau khi gửi offer **Cần xác nhận** (`HT-BR-19`, `AC-Y06-05`, `AC-P05-05`). |
| `WL-Y-06` — tạo/gửi offer 15 phút | Dispatcher, Offer service, notification, hold, `slot_offers` | **Một phần** | M5–M6, `AC-Y06-01..05`; mốc tạo **và gửi** khi kênh lỗi còn mở (`HT-BR-18/20/23`, `RR-N-018`). |
| `WL-Y-07` — hết hạn/chuyển lượt | DB-backed scheduler, Offer service, `OfferTurnAdvanced`, hold | **Một phần** | E1/A3 và `AC-Y07-01..05`; recovery được thiết kế, độ trễ sweep, retry, thông báo hết hạn **Cần xác nhận** (`HT-BR-18/23`, `RR-N-019`). |
| `WL-Y-08` — từ chối phản hồi sau `Expired` | Offer API/service, `expires_at`, sweeper | **Có** | E2 kiểm tra deadline ngay cả khi DB còn `pending`; `AC-P05-04`, `AC-Y07-04`, `HT-BR-18/24`. Biên thời gian và mã lỗi cụ thể **Cần xác nhận**. |
| `WL-Y-10` — `Accepted` thành appointment | Offer service, appointment repository, slot/hold | **Có** | M8 tạo appointment `booked`, slot `booked`, kết thúc hold; Staff xác nhận về sau (`HT-BR-22`, `AC-P05-01`). |
| `WL-Y-11` — áp dụng can thiệp, ghi lý do | Staff intervention service/API, reason/audit storage | **Một phần** | Có lý do bắt buộc và first-commit-wins; trạng thái sau can thiệp, phạm vi audit/lưu giữ **Cần xác nhận** (`HT-BR-21/24`, `RR-N-021`). |

## Requirement Traceability Matrix — Business Rules

### Baseline hiện trạng `HT-BR-01..16`

| Requirement (US/AC/BR) | Component thiết kế | Status (Có / Một phần / Chưa có) | Notes |
| --- | --- | --- | --- |
| `HT-BR-01` — đăng nhập demo | Reuse auth routes/service | **Có** | Blueprint giữ cơ chế đăng nhập; không thêm cách đăng nhập mới. |
| `HT-BR-02` — header người dùng demo | Reuse `demoAuth`, `db/pool` | **Có** | API mới theo cùng header; rủi ro giả mạo thuộc [Security & Reliability Review](SecurityReliabilityReview.md). |
| `HT-BR-03` — hai vai trò/quyền hiện có | Reuse `requireRole`; Extend ownership check cho offer | **Một phần** | Vai trò cũ giữ nguyên; quyền waiting list/offer mới **Cần xác nhận** (`RR-M-009`). |
| `HT-BR-04` — thông tin tài khoản không có mật khẩu | Reuse auth service/API | **Có** | Không có yêu cầu thêm mật khẩu vào payload; API mới chỉ lấy Patient ID từ auth. |
| `HT-BR-05` — chỉ đặt slot `available` | Extend `bookAppointment`, slot/hold checks | **Có** | Giữ điều kiện cũ, thêm từ chối đặt slot được giữ bởi offer theo `HT-BR-23`. |
| `HT-BR-06` — đặt lịch tạo `booked`, slot `booked` | Reuse appointment repository; Extend Offer service | **Có** | M8 tuân thủ trạng thái; hình thức khám cho appointment sinh từ offer **Cần xác nhận** nếu có lựa chọn online. |
| `HT-BR-07` — tối đa một lịch hoạt động/slot | Reuse `one_active_appointment_per_slot`, Offer service | **Có** | Constraint cũ vẫn là lớp bảo vệ cuối cho `Accepted`; không bảo vệ offer `pending`. |
| `HT-BR-08` — đặt đồng thời cùng slot chỉ một thành công | Reuse transaction đặt lịch; Extend hold check | **Có** | Cần test thêm race đặt trực tiếp–worker, không chỉ Patient–Patient. |
| `HT-BR-09` — hủy lịch, giải phóng slot | Extend cancel service và `SlotAvailable` event | **Có** | M1–M2 giữ trạng thái `cancelled` và giải phóng slot trong transaction. |
| `HT-BR-10` — Staff xác nhận `booked → confirmed` | Reuse confirm appointment API/service | **Có** | `Accepted` không tự tạo `confirmed` (`HT-BR-22`). |
| `HT-BR-11` — danh sách lịch theo quyền | Reuse appointment list APIs/repositories | **Có** | Không thay đổi quyền danh sách; appointment mới `booked` đi qua dữ liệu hiện có. |
| `HT-BR-12` — danh sách slot `available` từ hôm nay | Extend slot read APIs/repositories | **Có** | Giữ lọc ngày và sắp xếp hiện có; loại slot đang giữ. Lệch ngày server/client hiện trạng còn rủi ro. |
| `HT-BR-13` — tìm bác sĩ | Reuse doctor repository/API | **Có** | Ranking dùng bác sĩ/chuyên khoa hiện có; không sửa quy tắc tìm bác sĩ. |
| `HT-BR-14` — Staff tạo slot `available` | Reuse `POST /api/slots` | **Có** | Không phát trigger waiting list vì `HT-BR-25` chỉ duyệt hủy/mở lại. |
| `HT-BR-15` — Staff sửa/mở lại slot | Extend `slotService.updateSlot` | **Có** | Chuyển kiểm tra–ghi vào transaction, phát event khi mở lại hợp lệ. Giữ điều kiện không mở slot có lịch hoạt động. |
| `HT-BR-16` — Staff chặn giờ | Reuse/Extend slot service, `slot_dispatch_holds` | **Có** | Phân biệt slot bị Staff chặn với slot `booked` để giữ offer; không biến chặn giờ thành appointment. |

### Quy tắc waiting list và quyết định Human `HT-BR-17..25`

| Requirement (US/AC/BR) | Component thiết kế | Status (Có / Một phần / Chưa có) | Notes |
| --- | --- | --- | --- |
| `HT-BR-17` — xếp hạng ưu tiên y tế, phù hợp, `created_at` | Ranking, WaitingList entries, doctor/specialization repositories | **Một phần** | Thứ tự đã thể hiện ở M4; nguồn/thẩm quyền ưu tiên y tế **Cần xác nhận** (`RR-A-007`). |
| `HT-BR-18` — offer 15 phút, `Accepted`/`Declined`/`Expired` | Offer service, `slot_offers.expires_at`, scheduler | **Một phần** | Các chuyển trạng thái có; điểm bắt đầu khi notification lỗi và biên deadline **Cần xác nhận** (`RR-N-018/022`). |
| `HT-BR-19` — slot tuần tự, một pending/Patient, tránh lịch trùng | Dispatcher, offer DB constraints, appointment queries | **Một phần** | Bảo vệ một pending được đề xuất; thứ tự slot cùng giờ, multi-instance và thay đổi lịch sau xếp hạng còn mở. |
| `HT-BR-20` — thông báo Patient/Staff/Doctor | Notification service, Patient/Staff UI, Doctor data | **Một phần** | Offer ban đầu thuộc Must Have; thông báo phụ theo `WL-P-06`, `WL-Y-09` là Should Have. Nội dung/retry/privacy **Cần xác nhận** (`RR-N-018/020`). |
| `HT-BR-21` — Staff thu hồi/tạm dừng/gán thủ công, có lý do | Staff intervention service, reason/audit storage | **Một phần** | Thu hồi/gán thủ công là Must Have và có API dự kiến; tạm dừng slot là Should Have, chưa có thiết kế vận hành; trạng thái và quyền sau can thiệp **Cần xác nhận**. |
| `HT-BR-22` — `Accepted` tạo appointment `booked`, Staff xác nhận | Offer service, appointment repository, confirm API | **Có** | M8 và State Transition tuân thủ quyết định Human `RR-C-003`. |
| `HT-BR-23` — giữ slot khi `pending`, mở lại khi hết ứng viên | Slot/hold, Offer service, dispatcher, `bookAppointment` | **Có** | Hold duy trì giữa hai lượt; A3 kết thúc hold và mở slot nếu hết ứng viên. Khái niệm ứng viên đủ điều kiện phụ thuộc các câu hỏi mở. |
| `HT-BR-24` — first-commit-wins | Offer/Staff services, scheduler, DB transaction/lock | **Một phần** | Nguyên tắc có ở M8/E1/E5; thứ tự khóa, constraint và test race chưa được chứng minh trong blueprint. |
| `HT-BR-25` — trigger hủy/mở lại | Cancel/open services, `SlotAvailable` event repository | **Có** | Cùng commit thao tác gốc; không phát event khi tạo slot mới. |

## Acceptance Criteria — điểm cần kiểm chứng riêng

| Requirement (US/AC/BR) | Component thiết kế | Status (Có / Một phần / Chưa có) | Notes |
| --- | --- | --- | --- |
| `AC-Y06-01`, `AC-Y06-02`, `AC-P05-01`, `AC-P05-02`, `AC-Y07-01`, `AC-Y07-02` | Dispatcher, Offer service, notification, appointment repository | **Một phần** | Các nhánh happy path/Declined/timeout có trong Interaction View; giao hàng notification và dữ liệu ưu tiên chưa chốt. `AC-P05-01` cũ còn `[Open Question]`, đã được `HT-BR-22` giải quyết. |
| `AC-Y06-03`, `AC-P05-03`, `AC-Y07-03` | Offer API/service, scheduler | **Một phần** | Từ chối dữ liệu/trạng thái sai và xử lý lặp đã mô tả; mã lỗi và trạng thái thu hồi **Cần xác nhận**. |
| `AC-Y06-04`, `AC-P05-04`, `AC-Y07-04` | `expires_at`, Offer service, scheduler | **Một phần** | Từ chối sau deadline kể cả sweep chậm; notification hết hạn và ngữ nghĩa ở biên giờ **Cần xác nhận**. |
| `AC-Y06-05`, `AC-P05-05`, `AC-Y07-05` | Dispatcher, hold, Offer service, appointment queries | **Một phần** | Kiểm tra xung đột có; trạng thái offer/chuyển lượt/thông báo khi slot mất khả dụng sau gửi và khi hết ứng viên **Cần xác nhận**. |

## Kiểm tra component ngoài phạm vi

| Component thiết kế | Requirement (US/AC/BR) | Nhận xét |
| --- | --- | --- |
| `slot_dispatch_holds` | `HT-BR-23/24`, `WL-Y-06/07` | Cần để phân biệt slot giữ tạm với slot Staff chặn và giữ liên tục giữa các lượt; là cơ chế kỹ thuật, không tạo quy tắc nghiệp vụ mới. |
| `slot_availability_events`, DB-backed scheduler | `HT-BR-18/25`, `WL-Y-01/07`, `RR-N-019` | Cần cho trigger và deadline bền vững của Option B đã chọn. |
| Công việc thông báo/chuyển lượt bền vững | `HT-BR-18/20/24`, `WL-Y-06/07`, `RR-N-018/019` | Cần chống mất việc sau crash; retry/dedupe không được hiểu là chính sách gửi đã duyệt. |
| API Staff tạm dừng slot | `HT-BR-21`, `WL-S-03` (**Should Have**) | Blueprint chưa tạo API này; không phát sinh component Must Have dư thừa. Chỉ bổ sung khi điều kiện dừng/bỏ dừng được chốt. |

**Kết luận truy vết:** Không có story Must Have nào hoàn toàn vắng mặt ở mức blueprint. Nhiều dòng `Một phần` còn phụ thuộc quyết định nghiệp vụ, nhất là ưu tiên y tế, notification và can thiệp Staff. `HT-BR-21` chưa được bao phủ đầy đủ vì chức năng tạm dừng nằm ngoài Must Have hiện tại; cần quản lý như phần scope chưa hoàn tất thay vì coi rule đã được thực thi toàn bộ.
