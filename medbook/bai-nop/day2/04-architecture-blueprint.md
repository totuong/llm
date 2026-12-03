# 04 — Architecture Blueprint: Dynamic Appointment Rescheduling & Waiting List Management

**Feature:** Dynamic Appointment Rescheduling & Waiting List Management  
**Scope MVP:** US-01/02/03/04/06/07/09/10/11 **Must Have có điều kiện**; US-05/08 **Should**; US-06/07/03 là ba story chọn cho vòng AC đầu. Chuyển appointment cũ sang slot mới, Doctor/Admin actor và notification đa kênh chưa được duyệt (BR-16/17/23/24).  
**Nguồn/phiên bản:** [spec ngày 2026-12-03](../../specs/001-dynamic-appointment-waitlist/spec.md), [02-impact-analysis ngày 2026-12-03](./02-impact-analysis.md), [03-architecture-decision ngày 2026-12-03](./03-architecture-decision.md), [research](../../specs/001-dynamic-appointment-waitlist/research.md), [plan](../../specs/001-dynamic-appointment-waitlist/plan.md), [data-model](../../specs/001-dynamic-appointment-waitlist/data-model.md), [contracts](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md). Hiện trạng đối chiếu với [context 04/05/06/08/10](../../context/boi-canh-chung/README.md) và code được dẫn bên dưới.  
**Phương án được chọn:** **B** — bộ điều phối trong process ứng dụng, PostgreSQL giữ state bền. **Người duyệt lựa chọn:** Người dùng (Human), trả lời “B” trong hội thoại ngày 2026-12-03 ([Human decision](./03-architecture-decision.md)). Không có bằng chứng Human đã duyệt riêng BR-01–24, AC-US, API/schema hoặc trade-off chi tiết.  
**Trạng thái blueprint:** Draft thiết kế theo B; mọi chính sách chưa được Human xác nhận mang nhãn `[CẦN XÁC NHẬN]`. **Không phải lệnh triển khai.**

## 1. High-level architecture

```mermaid
flowchart LR
    PAT[Patient actor] --> PUI[Patient UI<br/>Extend HT-CMP-25]
    STF[Staff actor] --> SUI[Staff UI<br/>Extend HT-CMP-26]
    PUI --> AUTH[Demo auth + role<br/>Reuse HT-CMP-07/08]
    SUI --> AUTH
    AUTH --> ROUTE[Feature routes<br/>New]
    ROUTE --> COORD[Coordination service<br/>New, in app process]
    TICK[Due-work scanner<br/>New, same app process] --> COORD
    OLDROUTE[Existing slot/appointment routes<br/>Reuse HT-CMP-10/11] --> OLDSVC[Existing slot/appointment services<br/>Extend only at approved triggers]
    COORD --> REPO[Feature repositories<br/>New]
    COORD --> OLDREPO[Slot/appointment repositories<br/>Reuse or Extend HT-CMP-17/18]
    OLDSVC --> OLDREPO
    REPO --> DB[(PostgreSQL 16<br/>New durable wait/offer/work state)]
    OLDREPO --> DB
    AUTH --> OLDROUTE
```

Sơ đồ là **cấu trúc dự kiến**, không mô tả code đã chạy. App hiện có Express và ba router ở [server.js](../../server.js:4); routes/services/repositories/DB được mô tả trong [context 06](../../context/boi-canh-chung/06-thanh-phan-va-luong.md). Code hiện **không** có feature routes, coordination service, scanner, waiting list hoặc offer: [migrate.js](../../src/db/migrate.js:4) chỉ tạo sáu bảng hiện hữu. Không có worker/broker process mới, đúng quyết định B. `medbook:reload` trong [main.js](../../public/js/main.js:139) là event UI hiện có, **không** là event điều phối bền.

## 2. Structural View

| Component | Reuse / Extend / New | Trách nhiệm, interface và dependency | Owner dữ liệu/state | Trace và lý do boundary |
| --- | --- | --- | --- | --- |
| Patient UI / Staff UI | Extend HT-CMP-25/26 | Hiển thị nhu cầu/offer và lấy phản hồi theo [contracts](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md); phụ thuộc feature routes qua API client hiện hữu. Không tự quyết matching/deadline. Hiện UI chỉ có booking/slot ([patient.js](../../public/js/views/patient.js), [staff.js](../../public/js/views/staff.js)). | Không là owner state bền. | US-01/02/03/04; US-05/08 Should; BR-16/18 `[CẦN XÁC NHẬN]`. |
| Demo auth / role middleware | Reuse HT-CMP-07/08 | Nhận `X-Demo-User-Id`, phân vai hiện hữu; feature service kiểm **owner** chứ không dựa riêng role. [demoAuth.js](../../src/middleware/demoAuth.js), [requireRole.js](../../src/middleware/requireRole.js). | User identity hiện hữu ở DB. | US-01/02/03/11; BR-16/18; HT-GAP-12. Không cấp Doctor/Admin role. |
| Feature routes | **New** | Chỉ nhận/kiểm dạng HTTP, gọi coordination service, trả JSON/lỗi; không SQL hoặc policy. Interface là các endpoint **đề xuất** trong contracts; phụ thuộc auth và service. | Không sở hữu state. | US-01/02/03/04/06; BR-16; boundary mới vì 16 API cũ phải giữ nguyên (context 10 §I/III). |
| Coordination service | **New** | Một ranh giới nghiệp vụ cho chọn candidate, offer, phản hồi và timeout; nhận gọi từ routes **và** scanner; phối hợp repository/giao dịch, kiểm owner. Không gọi service khác. | Owner quyết định chuyển state của Waiting Request/Offer/Coordination Work; DB là nguồn lưu. | US-06/07/11/03/04/09/10; BR-01–20/22. Boundary riêng giữ logic mới khỏi [appointmentService.js](../../src/services/appointmentService.js) và tuân thủ context 10 §III. Policy cụ thể `[CẦN XÁC NHẬN]`. |
| Due-work scanner | **New, trong app process** | Đánh thức coordination service cho việc đến hạn/việc còn dang dở sau restart; không quyết định outcome và không giữ deadline duy nhất trong memory. Phụ thuộc repository/service qua boundary được plan mô tả. | Không sở hữu state; PostgreSQL sở hữu deadline/work. | US-09/10; BR-10/13/19/20/22 `[CẦN XÁC NHẬN]`. Boundary riêng để restart/quét không trộn vào route và đúng phương án B. |
| Feature repositories | **New** | Truy xuất Waiting Request, Offer, Coordination Work bằng SQL tham số; expose các thao tác state có điều kiện cho service. Không quyết định quyền/policy. | Lưu/đọc state bền ở PostgreSQL, không là owner policy. | US-01/07/11/09/10; BR-02/09/20/22. Boundary mới vì [migrate.js](../../src/db/migrate.js:4) không có entity feature; context 10 §III/IV. |
| Existing slot/appointment services | Extend có điều kiện HT-CMP-13/14 | Cung cấp điểm tích hợp chỉ khi BR-01 duyệt trigger; giữ contract HT-API-10/11/12/15/16. Hủy hiện trả slot `available` trong transaction ([appointmentService.js](../../src/services/appointmentService.js:54)); sửa slot hiện kiểm rồi ghi không transaction ([slotService.js](../../src/services/slotService.js:28)). | Owner chuyển trạng thái cũ, không owner offer. | US-06/03; BR-01/11/15/20; HT-GAP-10. Không mở rộng service nếu BR chưa duyệt. |
| Slot/appointment repositories | Reuse/Extend HT-CMP-17/18 | Cấp đọc/khóa/ghi slot, appointment cho giao dịch; [slotRepository.js](../../src/repositories/slotRepository.js:64), [appointmentRepository.js](../../src/repositories/appointmentRepository.js:61). | Lưu state slot/appointment hiện hữu. | AC-HT-01/02/03; HT-BR-05–09; BR-11/15/20. |
| PostgreSQL / migration / seed | Reuse DB, New entity logic, Extend migration/seed có điều kiện | Nguồn sự thật bền; giữ unique index `one_active_appointment_per_slot` ([migrate.js](../../src/db/migrate.js:53)). Seed hiện chạy mỗi startup và có rủi ro ghi đè ([server.js](../../server.js:44), [seed.js](../../src/db/seed.js:16)). | Owner lưu trữ mọi state. | US-01/03/09/10/11; AC-HT-01; BR-20/22; HT-GAP-01/02. Không thêm entity không cần cho B. |

**Dependency boundary:** Feature routes và scanner đi vào cùng coordination service; service gọi repository, không gọi service khác; repository không gọi ngược service hay phát HTTP. Việc tái sử dụng appointment/slot repository không biến offer thành appointment. Chi tiết tên file/class, số process app khi scale và quyền staff `[CẦN XÁC NHẬN: BR-16/22/24]`. Bốn route đọc hiện hữu gọi repository trực tiếp là lệch chuẩn đã ghi ở [context 06 §4](../../context/boi-canh-chung/06-thanh-phan-va-luong.md), không là mẫu cho route mới.

## 3. Interaction View

### Main path có điều kiện

Luồng dưới đây chỉ minh họa cách B nối các thành phần **nếu** BR duyệt các điều kiện tương ứng. Bước “gửi offer” được minh họa bằng ghi offer rồi cho patient xem trong ứng dụng; cách này có đủ nghĩa là đã gửi/đã nhận hay cần kênh ngoài ứng dụng `[CẦN XÁC NHẬN: BR-09/17, Q-US-01]`. “Accept → booking” chỉ là nhánh **nếu BR-11 chọn booking**, không là policy được duyệt.

```mermaid
sequenceDiagram
    actor S as Staff hoặc nguồn slot được duyệt
    participant O as Existing slot/appointment flow
    participant D as PostgreSQL
    participant Q as Due-work scanner trong app
    participant C as Coordination service
    participant R as Feature routes
    actor P as Patient
    S->>O: Slot trở nên available [BR-01 open]
    O->>D: T1: cập nhật slot/appointment + ghi việc bền nếu trigger được duyệt, commit
    D-->>Q: Việc chờ xét được quét/claim sau commit
    Q->>C: SlotNeedsReview [BR-01 open]
    C->>D: T2: đọc slot + nhu cầu, kiểm eligibility/policy
    D-->>C: Candidate hoặc lý do không chọn
    C->>D: T2: ghi Offer + Coordination Work bền, commit
    C-->>R: Offer có thể được xem [BR-09/17 open]
    P->>R: GET my-offers
    R->>C: Kiểm owner và đọc offer
    C->>D: Đọc offer theo owner
    D-->>C: Offer của owner
    C-->>R: Dữ liệu được phép thấy
    R-->>P: Offer được phép thấy
    P->>R: POST response accept/decline
    R->>C: Định danh + ý định phản hồi
    C->>D: T3: khóa/kiểm slot + offer, chuyển state có điều kiện
    opt BR-11 duyệt accept tạo booking
        C->>D: T3: slot booked + appointment active trong cùng transaction
    end
    D-->>C: Commit hoặc conflict
    C-->>P: Kết quả theo BR-11/12/15/20 [open]
    Q->>C: OfferDue nếu còn chờ sau hạn [BR-10/13 open]
    C->>D: T4: kiểm lại và chuyển state/điều phối tiếp có điều kiện
```

**T1** là giao dịch hủy lịch đang có nếu nguồn là hủy; việc ghi Coordination Work trong cùng T1 là **đề xuất có điều kiện** để không mất tín hiệu giữa commit và quét (US-06/09; BR-01/22). Staff tạo/mở slot có đường hiện hữu khác và HT-GAP-10, nên cần ranh giới giao dịch tương đương nếu các nguồn đó được duyệt. **T2/T3/T4** là biên giao dịch đề xuất của B, không là code hiện có. Nếu không ghi được việc cùng T1, phải có cơ chế đối soát bền sau restart; phạm vi đối soát phụ thuộc BR-01/24 `[CẦN XÁC NHẬN]`. Tín hiệu nội bộ không thay state bền; nếu T1 chưa commit thì không được coi slot đã sẵn sàng. Không giữ transaction mở qua thông báo ngoài DB.

| Bước | Actor/component | API/event, input → output | Transaction và state | Trace/gate |
| ---: | --- | --- | --- | --- |
| 1 | Patient/staff hoặc luồng cũ | HT-API-16 hủy; HT-API-10/11 tạo/mở slot là nguồn **ứng viên**, không mặc định trigger. Input appointment/slot → slot `available` khi hủy thành công. | T1 hiện hữu trong hủy: appointment `cancelled`, slot `available`, commit. Nếu hủy là trigger được duyệt, ghi việc bền **cùng T1**; staff sửa slot chưa an toàn tương đương. | US-06; BR-01/15/19/22/24 `[CẦN XÁC NHẬN]`; [appointmentService.js](../../src/services/appointmentService.js:54). |
| 2 | Scanner → coordination service | `SlotNeedsReview` logic: việc bền gồm slot ID + lý do nguồn → xét hoặc bỏ qua theo policy. | T2 chỉ claim/đọc sau T1 commit; slot chưa đủ điều kiện chỉ vì `available`. Tín hiệu không bền chỉ là gợi ý đánh thức, không đủ bảo đảm recovery. | US-06; BR-01/15/19/22/24 `[CẦN XÁC NHẬN]`. |
| 3 | Coordination service + repositories | Slot + Waiting Request + policy → candidate hoặc no candidate/thiếu dữ liệu. | T2 đọc state phù hợp, kiểm điều kiện và claim nếu cần; policy không được tự sáng tạo. | US-07; BR-03–08/14/18/22 `[CẦN XÁC NHẬN]`. |
| 4 | Coordination service → PostgreSQL | Candidate + slot → Offer + Coordination Work có deadline nếu BR-10 duyệt. | T2 ghi state bền, commit; không coi offer là appointment hoặc slot được giữ. | US-11; BR-09/10/16/17/20/22 `[CẦN XÁC NHẬN]`. |
| 5 | Patient UI → feature route → service | `GET /api/my-offers` đề xuất; identity → danh sách offer của owner. Kênh thông báo khác chưa quyết. | Read, không đổi state trừ khi BR-09 định nghĩa “đã xem/nhận”. | US-02/11; BR-09/16–18 `[CẦN XÁC NHẬN]`. |
| 6 | Patient → feature route → service | `POST /api/offers/{offerId}/responses`; owner + accept/decline → kết quả phản hồi. | T3 kiểm owner, trạng thái offer/hạn/slot; chuyển state có điều kiện. Nếu BR-11 chọn booking, slot + appointment đổi **cùng transaction**, giữ AC-HT-01/02. | US-03/04; BR-09–12/14–16/19/20 `[CẦN XÁC NHẬN]`. |
| 7 | Scanner → coordination service | `OfferDue` logic với offer ID/thời điểm; xử lý khi deadline được duyệt đã đến. | T4 kiểm lại offer còn chờ, chuyển state có điều kiện, xét US-10 nếu policy cho phép. App tắt thì quét bù khi restart. | US-09/10; BR-10/13/19/20/22 `[CẦN XÁC NHẬN]`. |
| 8 | Service → patient/staff UI | Kết quả hiển thị của phản hồi/điều phối. | Không tự suy lịch đã xác nhận hoặc bệnh nhân rời waitlist; state theo BR được duyệt. | US-03/04/10; BR-11/12/17/21 `[CẦN XÁC NHẬN]`. |

### Alternative và exception paths

| Scenario | Tương tác và bảo vệ kỹ thuật có thể thiết kế trong B | Outcome business còn mở / trace |
| --- | --- | --- |
| **Decline** | Patient owner gửi `decline`; T3 chỉ chuyển offer còn hợp lệ một lần; có thể tạo việc xét candidate tiếp sau commit. | Người đó còn trong waitlist không, chuyển tiếp ngay hay dừng `[CẦN XÁC NHẬN: BR-12/20/22]`; US-04/10. |
| **Timeout** | Scanner đọc deadline bền, T4 kiểm trạng thái và thời điểm rồi chuyển có điều kiện; khi app restart quét bù. | X, timezone, nghĩa “không phản hồi”, độ trễ chấp nhận và tiếp tục/dừng `[CẦN XÁC NHẬN: BR-10/13/19/22]`; US-09/10. |
| **Slot đã bị đặt/khóa** | T3 đọc/khóa slot trước khi thay đổi lịch; unique index active appointment chặn booking đôi. F-1 booking và staff sửa slot vẫn có thể cạnh tranh. | Offer bị vô hiệu, mời người khác hay báo lỗi nào `[CẦN XÁC NHẬN: BR-15/20]`; US-03; AC-HT-01/02; HT-GAP-10. |
| **Phản hồi trễ/lặp** | T3 kiểm deadline/state hiện tại; chuyển state có điều kiện và lưu kết quả đủ để retry không tạo side effect trùng. | Phản hồi sau hạn có được nhận không; lặp trả kết quả cũ hay conflict `[CẦN XÁC NHẬN: BR-09/10/13/20]`; US-03/04/09. |
| **Hai accept gần đồng thời** | Có thể là hai offer tranh một slot hoặc hai request cùng offer; T3 dùng cùng thứ tự khóa slot→offer và điều kiện state, DB unique index chặn hai appointment active. | Có được tồn tại hai offer mở/slot và người thua thấy gì `[CẦN XÁC NHẬN: BR-08/09/11/20]`; US-03; AC-HT-01. |
| **Notification thất bại** | Offer/state bền không được coi đã gửi thành công chỉ vì một thao tác ngoài DB được gọi; lỗi liên lạc phải quan sát/khôi phục theo policy. Không giữ DB transaction chờ SMS/email. | Có kênh ngoài app không, ai nhận, gửi thất bại có hủy/giữ offer và tính deadline thế nào `[CẦN XÁC NHẬN: BR-09/10/17/22; Q-US-01]`; US-11/02. Code hiện không có notification service ([context 08 HT-GAP-21](../../context/boi-canh-chung/08-khoang-trong.md)). |
| **Không có candidate/dữ liệu thiếu** | T2 ghi kết quả có thể truy vết; không tự xếp ưu tiên. | Dừng, chờ bổ sung, hay can thiệp staff `[CẦN XÁC NHẬN: BR-03–07/18/22]`; US-07/10. |

## 4. Data & State View

Chỉ ba entity logic mới từ [data-model](../../specs/001-dynamic-appointment-waitlist/data-model.md) là cần để B giữ nhu cầu, offer và việc đến hạn bền vững. Không thêm event store/broker riêng, không sửa ý nghĩa state slot/appointment hiện hữu. Bảng dưới là **mô hình logic**, chưa phải tên bảng/cột migration đã duyệt.

| Entity | Existing / New / Extended | Khóa/quan hệ và constraint | State/owner | Trace |
| --- | --- | --- | --- | --- |
| Patient/User | Existing, reuse | `users.patient_id` liên kết patient, role chỉ `patient`/`staff` ([migrate.js](../../src/db/migrate.js:5)); không có Doctor login. | Owner danh tính hiện hữu; owner check feature ở service. | US-01/02/03; BR-16/18. |
| Doctor/Specialization | Existing, reuse | Doctor gắn specialization; không có dữ liệu ưu tiên y tế ([migrate.js](../../src/db/migrate.js:25)). | Không phải state điều phối. | US-07; BR-04/06/18 `[CẦN XÁC NHẬN]`. |
| Slot | Existing, reuse/extend flow | PK slot; `status=available/booked`; thời gian không timezone; không unique chống slot chồng giờ ([migrate.js](../../src/db/migrate.js:34)). | `available↔booked` theo luồng cũ; `booked` cũng có thể do staff chặn. | US-06/03; AC-HT-02; BR-01/15/19. |
| Appointment | Existing, reuse | PK appointment; unique partial trên `slot_id` cho `booked/confirmed` ([migrate.js](../../src/db/migrate.js:44)); không cấm patient có hai lịch cùng giờ. | `booked→confirmed/cancelled`, `confirmed→cancelled`; hủy trả slot available ([appointmentService.js](../../src/services/appointmentService.js:54)). | US-03; AC-HT-01/03; BR-11/14/23. |
| Waiting Request | **New** | Định danh, liên kết patient; nội dung nhu cầu và mốc chờ cần BR-02/05/18. Một patient nhiều nhu cầu có được không `[CẦN XÁC NHẬN]`. | `đang chờ→rời/hoàn tất/tạm dừng` **chỉ là tên minh họa**, chưa chốt hậu quả accept/decline. | US-01/07; BR-02/05/11/12/16/18. |
| Offer | **New** | Định danh, liên kết Waiting Request + patient + slot; timestamp phát hành/deadline nếu BR-10 duyệt. Unique cho offer mở/slot hoặc patient `[CẦN XÁC NHẬN: BR-08/09/20]`. | `đề xuất/chờ→accepted/declined/expired/không hợp lệ` **minh họa**; accepted không mặc định booking. | US-11/02/03/04/09; BR-09–13/15/20. |
| Coordination Work | **New** | Định danh việc, tham chiếu slot/offer và thời điểm cần xét; claim/attempt bền; số lần retry `[CẦN XÁC NHẬN: BR-20/22]`. | `cần xử lý→đang xử lý→hoàn tất/thử lại/can thiệp` **minh họa**; DB là nguồn state, scanner không giữ state độc quyền. | US-06/09/10; BR-01/13/20/22. |

**Consistency:** Nếu một thay đổi slot là trigger được BR-01 duyệt, ghi việc bền cùng transaction thay đổi đó hoặc có đối soát bền đủ bao phủ; nếu không, crash giữa commit và tín hiệu sẽ làm mất cơ hội US-06. T2 ghi offer và việc đến hạn trong một transaction; T3 chuyển offer và, nếu BR-11 đòi booking, thay slot/tạo appointment trong một transaction; T4 claim/expire và kết quả điều phối cần chuyển có điều kiện. Thứ tự khóa đề xuất cho luồng mới khi cùng cần slot/offer là slot→offer→appointment mới ([plan](../../specs/001-dynamic-appointment-waitlist/plan.md)); phải thử với F-2 hủy (appointment cũ→slot) và F-4 sửa slot chưa transactional. Unique index hiện hữu bảo vệ appointment, **không** bảo vệ offer trùng. BR-20 quyết định invariant offer trước khi đặt thêm constraint.

**Idempotency/recovery:** Việc đã commit cần được nhận ra khi scanner/request retry; không phát hành hoặc booking trùng từ cùng một quyết định. Key, kết quả trả cho retry, policy phản hồi muộn và số lần retry `[CẦN XÁC NHẬN: BR-09/17/20/22]`. Sau restart app đọc state chưa xong/đến hạn từ PostgreSQL và quét bù; không hứa xử lý đúng X phút khi app/DB tắt (BR-10/13/22). [seed.js](../../src/db/seed.js:16) hiện upsert dữ liệu mẫu mỗi lần start, có HT-GAP-01/02; không thể tuyên bố recovery an toàn cho tới khi đường seed tác động state được kiểm chứng/khắc phục theo constraint.

## 5. API & Event Catalogue

Các contract chi tiết và quyền/lỗi đề xuất nằm trong [feature-interfaces.md](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md). Danh mục này không phê duyệt endpoint/field/status còn OPEN.

| Loại | Interface | Actor/quyền; input → response/error; idempotency | Trace |
| --- | --- | --- | --- |
| Existing reuse | HT-API-04 `GET /api/me`; HT-API-07/08/09 đọc slot; HT-API-10/11 tạo/sửa slot; HT-API-12/13/14/15/16 đặt/xem/xác nhận/hủy lịch. | Giữ nguyên contract hiện tại theo [context 05](../../context/boi-canh-chung/05-api.md); không thêm field bắt buộc hoặc đổi mã lỗi. HT-API-16 hủy trả slot available; HT-API-12 có booking transaction. | US-06/03; AC-HT-01/02/03; BR-01/11/15. |
| New API proposed | `POST /api/waiting-requests`; `GET /api/my-waiting-requests` | Patient owner; dữ liệu nhu cầu/consent → nhu cầu + state. Trùng nhu cầu, staff ghi hộ, input/error `[CẦN XÁC NHẬN: BR-02/05/16/18/20]`. | US-01; BR-02/05/16/18. |
| New API proposed | `POST /api/slots/{slotId}/coordination-review` | Staff nếu được duyệt; slot ID → kết quả ghi nhận xét, **không** cam kết offer ngay. Có cần API này hay chỉ trigger nội bộ `[CẦN XÁC NHẬN: BR-01/16/24]`. | US-06/07; BR-01/03–08/16. |
| New API proposed | `GET /api/my-offers` | Patient owner; lọc tùy chọn → chỉ offer được phép thấy; dữ liệu, deadline, quyền/error `[CẦN XÁC NHẬN: BR-09/10/16–18]`. | US-02/11; BR-09/10/16–18. |
| New API proposed | `POST /api/offers/{offerId}/responses` | Patient owner; `accept/decline` → kết quả phản hồi; booking chỉ nếu BR-11 duyệt. 403/404/409, lặp/muộn, idempotency `[CẦN XÁC NHẬN: BR-09–12/15/16/19/20]`. | US-03/04; AC-HT-01/02/03; BR-09–12/15/16/19/20. |
| Internal event logic | `SlotNeedsReview`, `CandidateSelected`, `OfferDue`, `OfferResponded` | Tín hiệu trong app/DB, **không** là broker hay public API. Input slot/offer identity → state bền hoặc kết quả điều phối; claim/retry `[CẦN XÁC NHẬN: BR-01/09/10/13/20/22]`. | US-06/07/11/09/10; BR-01/03–13/20/22. |
| External notification | **Không có contract được duyệt.** | Channel, recipient, nội dung, lỗi và thời điểm coi đã nhận `[CẦN XÁC NHẬN: BR-09/10/17/18/22; Q-US-01]`. Code hiện không có notification workflow ([context 08 HT-GAP-21](../../context/boi-canh-chung/08-khoang-trong.md)). | US-11/02; BR-17/22. |

Quy ước lỗi của **API mới** trong contracts là đề xuất 400/401/403/404/409/500 với thông báo tiếng Việt không lộ kỹ thuật; lựa chọn 403 hay 404 khi truy cập offer người khác phụ thuộc privacy BR-16/18. Không áp quy ước mới lên API cũ. API mới không tự có bảo đảm exactly-once; retry dựa state bền và kết quả BR-20 chưa chốt.

## 6. Architecture Decision, trade-off và NFR

**Decision:** B do Human chọn, không thay bằng AI recommendation. [03-architecture-decision](./03-architecture-decision.md) ghi ma trận A 60,4 / B 76,4 / C 66,0 và Independent Review IR-01–10 cảnh báo điểm B về concurrency, recovery, rollback còn giả định. [research](../../specs/001-dynamic-appointment-waitlist/research.md) nối ba phương án với rationale. B giảm phụ thuộc request so với A và không thêm worker/broker như C, đổi lại app process gánh vòng quét và timeout trễ khi app/DB tắt. Human chưa ghi lý do hoặc chấp nhận trade-off chi tiết ngoài lựa chọn “B”; không suy chúng đã được duyệt.

| NFR / constraint | Thiết kế B và giới hạn | Trace |
| --- | --- | --- |
| Compatibility | Giữ request/response/error của 16 endpoint cũ; không biến reschedule, notification, Doctor/Admin thành hiện trạng. 14 test cũ xanh là gate nhưng chưa phủ feature. Rollout chỉ thêm contract/state sau quyết định BR/AC; rollback ngừng điều phối mới và bảo toàn offer/lịch đã commit, không tự đảo appointment. | Context 10 §I/VIII; US-03/09/11; BR-11/22/23/24; HT-GAP-18. |
| Concurrency/consistency | Giao dịch, khóa slot, chuyển state có điều kiện; unique appointment hiện hữu. Cần race test accept↔timeout, accept↔booking, hai accept, staff sửa slot. | AC-HT-01/02; BR-15/20; HT-GAP-10; IR-01. |
| Reliability/recovery | PostgreSQL bền; scanner quét bù. Khi app tắt, không có tiến trình B xử lý; delay/SLO/manual fallback `[CẦN XÁC NHẬN: BR-10/13/22/24]`. Seed startup hiện có thể phá dữ liệu mẫu. | US-09/10; HT-GAP-01/02; IR-02. |
| Security/privacy | Auth demo hiện có yếu; service kiểm ownership, staff chỉ theo quyền duyệt, dữ liệu y tế/consent/retention `[CẦN XÁC NHẬN: BR-04/16/18/21]`. Lỗi API mới không lộ SQL/stack; không tuyên bố production security. | US-01/02/03/11; HT-GAP-12; context 10. |
| Performance/operations | Một app process dùng tài nguyên chung cho HTTP và scanner, PostgreSQL là nguồn state; volume, tần suất quét, mức trễ và người can thiệp `[CẦN XÁC NHẬN: BR-22/24, Q17/Q18]`. Không đặt số liệu tùy ý. | BG-01/02; US-09/10; IR-02/05. |
| Rollout/rollback | Cần giai đoạn dữ liệu bền và contract mới tương thích, quét bù sau startup, quan sát việc kẹt. Tắt tạo offer mới không đủ nếu còn offer mở; trách nhiệm xử lý chúng `[CẦN XÁC NHẬN: BR-20/22]`. Giữ state để đối soát, không xóa dữ liệu/lịch đã hình thành. | US-03/09/10/11; IR-07; context 10 §I/VII. |

## 7. Unresolved decisions và câu hỏi Human

Không có **hai quyết định đã chốt** đối nghịch nhau trong các nguồn được đọc. Có khác biệt về **mức phê duyệt**: lời yêu cầu hiện tại gọi spec/impact/decision “đã Human duyệt”, trong khi chính [spec](../../specs/001-dynamic-appointment-waitlist/spec.md) và [plan](../../specs/001-dynamic-appointment-waitlist/plan.md) ghi BR-01–24 OPEN, AC-US chưa có. Blueprint hiểu việc duyệt là **duyệt tài liệu làm đầu vào và chọn B**, không là phê duyệt policy feature. Nếu Human có biên bản BR/AC khác, cần cung cấp để thay bảng OPEN trước khi triển khai.

| Mã / nguồn | Câu hỏi cho Human và vì sao có thể đổi blueprint |
| --- | --- |
| Q01/BR-23/24 — spec, decision | Rescheduling có gồm chuyển appointment hiện hữu sang slot khác, và release là demo hay production? Nếu có, transaction/lock order và actor phải xét lại. |
| Q02/BR-01/15/19 — spec, plan | Hủy confirmed, staff mở/tạo slot, slot sát/qua giờ: trigger nào đủ điều kiện? Quyết định thay T1/T2 và nguồn `SlotNeedsReview`. |
| Q06/BR-03–08/14/18 — spec, data-model | Ai xác lập ưu tiên y tế, thứ tự/tie-break, thiếu dữ liệu, patient trùng giờ? Quyết định dữ liệu, policy và kết quả T2. |
| Q08/BR-09/10/13/19/22 — spec, contracts | X, mốc bắt đầu, timezone, offer đến patient khi nào, xử lý trễ sau app down? Quyết định T4/scanner/SLO và khả năng đáp ứng US-09. |
| Q-US-01/BR-09/16/17/22 — spec, contracts | “Tạo/gửi offer” nghĩa chỉ hiển thị trong app hay có kênh khác; ai được phát hành, gửi thất bại có đổi deadline/state? Quyết định bước 4–5 và contract notification. |
| BR-11/12/14/15/20 — spec, plan | Accept tạo booking hay chỉ ý định; decline giữ vị trí chờ không; phản hồi muộn/lặp, hai offer/slot và slot đã bị đặt trả kết quả gì? Quyết định T3, invariant offer, idempotency. |
| BR-16/18/21 — spec, contracts | Quyền patient/staff, field y tế được hiển thị, consent và retention? Quyết định owner check, API và dữ liệu. |
| R-01/R-02/R-03 — [RequirementReview](./RequirementReview.md) | AC-US cho Must Have khi nào được duyệt? Hiện không có Then quan sát được cho feature mới; gate thiết kế→implementation chưa đạt. |

**Constitution/implementation gate:** [.specify constitution](../../.specify/memory/constitution.md) vẫn là template chưa ratify; constraint có nội dung là [context 10](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md). Không có ngoại lệ đã duyệt cho dependency mới hoặc đổi API cũ. Quyết định B không miễn gate BR/AC, race, ownership, seed/restart và 14 test cũ. Blueprint này không tạo code hoặc chọn thay Human các câu trả lời còn mở.

## 8. Traceability tóm tắt

| US/AC/BR | Component chính | Interaction | Data/API | Trạng thái |
| --- | --- | --- | --- | --- |
| US-01; BR-02/05/16/18 | Patient UI, feature routes, coordination service | Nhu cầu chờ trước bước 1 | Waiting Request; `POST /api/waiting-requests`, `GET /api/my-waiting-requests` | Must có điều kiện, BR OPEN. |
| US-06; BR-01/15/19/24 | Existing slot/appointment flow, coordination service | Bước 1–2 / T1–T2 | Slot, Coordination Work; `SlotNeedsReview`, review endpoint đề xuất | Chọn vòng AC; BR OPEN, AC-US chưa có. |
| US-07; BR-03–08/14/18 | Coordination service, feature repositories | Bước 3 / T2 | Waiting Request, Slot/Doctor; `CandidateSelected` logic | Chọn vòng AC; BR OPEN, AC-US chưa có. |
| US-11/02; BR-09/10/16–18/20/22 | Coordination service, feature routes, Patient UI | Bước 4–5 / T2 | Offer, Coordination Work; `GET /api/my-offers`; kênh ngoài app OPEN | Must có điều kiện, BR OPEN. |
| US-03/04; AC-HT-01/02/03; BR-09–12/14–16/19/20 | Feature routes, coordination service, slot/appointment repositories | Bước 6 / T3, decline/conflict/late/dual accept | Offer; `POST /api/offers/{offerId}/responses`; Slot/Appointment nếu BR-11 duyệt | US-03 chọn vòng AC; AC-HT giữ invariant, AC-US chưa có. |
| US-09/10; BR-07–10/12/13/15/19/20/22 | Due-work scanner, coordination service | Bước 7 / T4, timeout/restart | Offer, Coordination Work; `OfferDue` logic | Must có điều kiện, BR OPEN. |
| US-05/08; BR-16/18/21 | Staff UI, feature routes | Theo dõi ngoại lệ sau bước 4/7 | Waiting Request/Offer view; staff contract chưa chốt | Should, không tự nâng Must. |
