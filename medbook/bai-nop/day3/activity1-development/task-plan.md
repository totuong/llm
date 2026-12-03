# Day 03 · Activity 1 — Development task plan (draft)

**Trạng thái:** Kế hoạch có điều kiện, chưa là lệnh triển khai feature. Nguồn: [Day 2](../../day2/), [Architecture Blueprint](../../day2/04-architecture-blueprint.md), [spec](../../../specs/001-dynamic-appointment-waitlist/spec.md), [plan](../../../specs/001-dynamic-appointment-waitlist/plan.md), [contracts](../../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md), [context](../../../context/boi-canh-chung/) và code hiện hữu. Lúc lập bản đầu, [tasks.md](../../../specs/001-dynamic-appointment-waitlist/tasks.md) chưa tồn tại; nay đã có breakdown có điều kiện. ID D03 là ID kế hoạch Day 03, ID T là checklist trong spec.

## Cổng trước coding

- R-01/R-02 còn mở: BR-01–24 chưa `CONFIRMED`, AC-US chưa được duyệt. Chỉ US-06/07/03 được chọn để *chuẩn bị* AC. Không triển khai các D03-03–14 trước khi BR/AC tương ứng có quyết định, nguồn và ngày.
- Thống nhất US-05 Must hay Should: backlog §3 gọi Must ứng viên, spec/plan gọi Should. Chốt scope trước D03-13.
- HT-API-01–16 và 14 test cũ là ràng buộc tương thích. Hệ thống hiện chỉ có Patient/Staff login; chưa có waiting list, offer, notification hoặc Doctor/Admin login. HT-GAP-03 chưa chặn patient trùng giờ ở hai slot; HT-GAP-23 chưa có chuẩn UTC/giờ địa phương.
- D03-01/02 là task kiểm chứng nền hiện trạng, có thể chuẩn bị trước policy feature; chúng không xác nhận feature sẵn sàng triển khai.

## Danh sách coding task đề xuất

`AC-US: —` nghĩa là chưa có AC được phê duyệt. Ưu tiên P0 = nền/gate; P1 = chuỗi Must có điều kiện; P2 = Should theo spec hiện tại. Mọi dòng có BR `OPEN` là **bị chặn** tới khi rule và AC liên quan được duyệt.

| ID | Mục tiêu / kết quả | US / AC / BR | Thành phần | Dependency cụ thể | Ưu tiên | Phức tạp |
| --- | --- | --- | --- | --- | --- | --- |
| D03-01 | Bổ sung kiểm chứng contract HT-API-01–16 theo request/response/error hiện có, ưu tiên endpoint chưa có test; dùng DB thử nghiệm riêng. | US —; HT-AC hiện trạng; HT-BR-01–16 | API, test | Test DB riêng; ma trận context 05; không phụ thuộc BR mới. | P0 | Medium |
| D03-02 | Bổ sung test quyền xem appointment của Patient qua HT-API-13, gồm không thấy lịch người khác, giữ response cũ. | US —; HT-AC-05.1; HT-BR-03/11 | API, test | DB test tách biệt và fixture hai Patient; có thể dùng harness test hiện hữu, không đợi toàn bộ D03-01. | P0 | Low |
| D03-03 | Tạo migration/state bền cho Waiting Request, Offer, Coordination Work theo field, state và constraint **đã duyệt**; không thay nghĩa Slot/Appointment. | US-01/06/11/09; AC-US: —; BR-02/05/08–10/18–22 | Database | Quyết định BR/AC, schema review; D03-01; xem HT-GAP-01/02 về seed. | P1, blocked | High |
| D03-04 | Xây API/service/repository để patient ghi và xem nhu cầu chờ của mình. | US-01; AC-US: —; BR-02/05/16/18/21 | UI, API, Service, Database | D03-03; quyền, trường dữ liệu/consent và lifecycle đã duyệt. | P1, blocked | High |
| D03-05 | Ghi việc xét slot bền khi trigger được duyệt xảy ra tại hủy/tạo/mở slot; giữ nguyên 16 API cũ. | US-06; AC-US-06: —; BR-01/15/19/24; HT-BR-09/14–16 | API, Service, Database | D03-03; trigger/eligibility/timezone đã duyệt; đối soát HT-GAP-10. | P1, blocked | High |
| D03-06 | Xét candidate bằng dữ liệu waitlist và policy được duyệt; ghi kết quả không có candidate/thiếu dữ liệu. | US-07; AC-US-07: —; BR-03–08/14/18/22 | Service, Database | D03-04/05; nguồn priority, thứ tự, tie-break, conflict patient đã duyệt. HT-GAP-03 không phải rule cũ. | P1, blocked | High |
| D03-07 | Phát hành offer và việc đến hạn bền, bảo đảm đúng owner và policy số offer đồng thời. | US-11; AC-US-11: —; BR-08–10/16–18/20/22 | Service, Database | D03-06; quyết định owner phát hành, lifecycle, kênh/đã nhận, thời hạn. | P1, blocked | High |
| D03-08 | Cho patient xem offer của mình qua contract mới và UI theo trường được phép. | US-02; AC-US-02: —; BR-09/10/16–18 | UI, API, Service | D03-07; quyền, nội dung và thời điểm offer được xem đã duyệt. | P1, blocked | Medium |
| D03-09 | Xử lý accept với owner check, trạng thái và giao dịch booking **nếu BR-11 yêu cầu**; giữ AC-HT-01/02 và API cũ. | US-03; AC-US-03: —; BR-09–11/14/15/19/20/23; HT-BR-05–07 | API, Service, Database, UI | D03-07/08; nghĩa accept, lịch cũ, patient overlap, race, timezone đã duyệt. | P1, blocked | High |
| D03-10 | Xử lý decline và quyết định còn/rời waitlist theo outcome được duyệt. | US-04; AC-US-04: —; BR-09/10/12/16/20 | API, Service, Database, UI | D03-07/08; lifecycle và hậu quả decline đã duyệt. | P1, blocked | Medium |
| D03-11 | Quét việc đến hạn trong app process, claim/expire có điều kiện và phục hồi sau restart; không dùng timer in-memory làm nguồn state. | US-09; AC-US-09: —; BR-10/13/19/20/22 | Service, Database | D03-03/07; X, timezone, retry, độ trễ, seed/restart policy đã duyệt. | P1, blocked | High |
| D03-12 | Xét candidate tiếp sau decline/timeout theo policy, tránh offer/booking trùng; thêm test concurrency và compatibility. | US-10; AC-US-10: —; BR-07–09/12/13/15/20/22 | Service, Database, test | D03-06/07/10/11; policy chuyển tiếp, kết quả race đã duyệt. | P1, blocked | High |
| D03-13 | Staff xem nhu cầu chờ và offer trong giới hạn quyền/dữ liệu đã duyệt. | US-05/08; AC-US-05/08: —; BR-02/09/10/16/18/21 | UI, API, Service | D03-04/07; BR quyền/privacy; **quyết định Must/Should US-05**. Không độc lập. | P2, blocked | Medium |
| D03-14 | Thêm notification/kênh ngoài app **chỉ nếu release duyệt**, gồm kết quả gửi thất bại và privacy. | US-11/02; AC-US: —; BR-09/10/17/18/22/24 | UI/API hoặc tích hợp, Service, Database | D03-07; quyết định có kênh ngoài app, recipient, consent, failure và dependency runtime/constraint. Không độc lập. | Chưa xếp release | High |

Không có task Doctor/Admin login hoặc đổi appointment cũ: BR-16/23/24 chưa đưa các capability đó vào release. D03-14 không được coi là bắt buộc chỉ vì tên feature có “notification”.

## Thứ tự và dependency

1. **Baseline:** D03-01 và D03-02 có thể chuẩn bị riêng khi đã có DB test tách biệt. D03-02 phụ thuộc fixture hai Patient và contract HT-API-13 hiện hữu, không phụ thuộc hoàn thành D03-01.
2. **Human gate:** chốt scope release/US-05; xác nhận BR liên quan; duyệt AC-US có Given–When–Then và expected evidence. Sau gate mới có thể chốt schema, API/status/error. Không biến AC-HT thành AC feature.
3. **Nền feature:** D03-03 → D03-04 và D03-05 → D03-06 → D03-07 → D03-08. D03-06 cần **cả** dữ liệu chờ D03-04 và nguồn slot D03-05; D03-07 cần candidate.
4. **Phản hồi và điều phối:** D03-09/D03-10 sau D03-07/08; D03-11 sau D03-03/07; D03-12 sau D03-06/07/10/11. D03-09 và D03-11 phải được kiểm chứng race accept↔timeout/booking/staff sửa slot theo outcome BR-20.
5. **Theo dõi/kênh:** D03-13 cần D03-04/07 và quyền staff; D03-14 cần D03-07 cùng quyết định riêng về notification. Không coi chúng độc lập hoặc tự nâng ưu tiên.

## Đề xuất đúng một task cho khung 35 phút

**Đề xuất: D03-02 — test quyền xem appointment của Patient trên HT-API-13.** Một endpoint và một bất biến sở hữu đã có trong HT-BR-03/11, trong khi context 09 ghi HT-API-13 chưa có test. Đây là lát nhỏ có thể hoàn thành và review trong 35 phút mà không tự chọn rule waiting list. Kết quả mong đợi: test cho Patient A chỉ thấy appointment của A, không thấy của B, và contract phản hồi cũ vẫn giữ.

**Precondition:** Có DB test tách biệt, baseline test chạy được, fixture hai Patient và appointment tương ứng, nắm response hiện tại của HT-API-13. Nếu chưa có các điều kiện này, cần chuẩn bị chúng trước; D03-02 không độc lập với môi trường test/fixture.

**Ngoài phạm vi:** sửa API/service hiện hữu, đổi response/error, kiểm HT-GAP-03, waiting list/offer/notification, production auth, test toàn bộ 16 API. Nếu test phát hiện lỗi, báo finding và tách task sửa sau review; không tự thay business rule.

## Human Decision

| Trường | Quyết định |
| --- | --- |
| Selected task ID |D03-02 |
| Phạm vi chốt | test HT-API-13 theo mô tả trên, precondition DB test/baseline |
| Người duyệt | Tường |
| Ngày | ngày hôm nay |

Việc chọn task 35 phút không duyệt BR/AC mới hoặc mở cổng triển khai các task feature đang blocked.

## Đối chiếu với tasks.md

| ID Day 03 | ID checklist spec | Ghi chú dependency |
| --- | --- | --- |
| D03-02 | T001 | Task workshop Human đã chọn; cần DB test riêng, không phụ thuộc BR mới. |
| D03-01 | T002 | Kiểm chứng rộng 16 API cũ; tách khỏi workshop T001. |
| D03-03 | T004–T007 | Gate T003 về quyết định/AC, sau đó schema, seed/restart, repository và test foundation. |
| D03-04 | T008–T012 | US-01, cần foundation. |
| D03-05 | T013–T015 | US-06, T015 chỉ nếu duyệt review API. |
| D03-06 | T016–T018 | US-07, cần US-01 và US-06. |
| D03-07 | T019–T020 | US-11, cần US-07. |
| D03-08 | T021–T022 | US-02, cần US-11. |
| D03-09 | T023–T025 | US-03, cần offer và nghĩa accept được duyệt. |
| D03-10 | T026–T027 | US-04, cần offer và nghĩa decline được duyệt. |
| D03-11 | T028–T029 | US-09, cần deadline/timezone/recovery được duyệt. |
| D03-12 | T030–T031 | US-10, cần decline, timeout và policy chuyển tiếp. |
| D03-13 | T032–T033 | US-05/08, cần quyền Staff và priority US-05 được chốt. |
| D03-14 | Chưa lập task checklist | Notification ngoài app chưa được duyệt vào release theo BR-17/24; không tạo việc triển khai giả. |

T034 là kiểm chứng chéo sau các story được Human duyệt vào release; không tương đương một D03 đơn lẻ. **Selected task D03-02 tương ứng T001** để truy vết; lựa chọn workshop không tự tick T001.
