# 06 — Independent Architecture Traceability Review

**Feature:** Dynamic Appointment Rescheduling & Waiting List Management  
**Ngày:** 2026-12-03  
**Vai trò:** Software Architecture Reviewer độc lập  
**Trạng thái:** Review của thiết kế draft; không phê duyệt BR, AC, API hoặc entity.

## 1. Nguồn, phạm vi và quy tắc chấm

**Requirement Package Activity 1:** [BusinessProblem](./BusinessProblem.md), [BusinessRules](./BusinessRules.md), [UserStories](./UserStories.md), [AcceptanceCriteria](./AcceptanceCriteria.md), [RequirementReview](./RequirementReview.md), [PrioritizedBacklog](./PrioritizedBacklog.md). **Spec:** [spec](../../specs/001-dynamic-appointment-waitlist/spec.md). **Design Context:** [impact analysis](./02-impact-analysis.md), [architecture alternatives](./03-architecture-alternatives.md), [architecture decision](./03-architecture-decision.md), [blueprint](./04-architecture-blueprint.md), [security/reliability review](./05-security-reliability-review.md), [research](../../specs/001-dynamic-appointment-waitlist/research.md), [plan](../../specs/001-dynamic-appointment-waitlist/plan.md), [data model](../../specs/001-dynamic-appointment-waitlist/data-model.md), [contracts](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md), [quickstart](../../specs/001-dynamic-appointment-waitlist/quickstart.md). Hiện trạng đối chiếu qua [context](../../context/boi-canh-chung/README.md) và code được dẫn khi cần; workbook không chứng minh code đã có feature.

**Mốc quyết định:** [Architecture decision](./03-architecture-decision.md) ghi Human chọn **B**. [Spec](../../specs/001-dynamic-appointment-waitlist/spec.md) lấy US-01/02/03/04/06/07/09/10/11 làm **Must Have có điều kiện**, US-05/08 là **Should**, US-06/07/03 được chọn cho vòng AC đầu. [BusinessRules](./BusinessRules.md) vẫn ghi BR-01–24 `OPEN`; [AcceptanceCriteria](./AcceptanceCriteria.md) chưa có AC feature được duyệt. Do đó **không có BR mới hoặc AC-US nào đủ tư cách “Must Have đã xác nhận”**. Ma trận BR bên dưới kiểm *điểm quyết định bắt buộc để khép luồng*, không nâng BR OPEN thành luật. AC-HT-01/02/03 là ràng buộc tương thích trong spec.

**Cách chấm tài liệu thiết kế:** `Có` = thiết kế có thành phần, bước, interface, state/constraint và outcome đủ rõ cho hành vi đã được xác nhận; `Một phần` = có đường đi hoặc dữ liệu logic nhưng thiếu policy, quyền, outcome, bước quan sát hoặc dữ liệu cụ thể; `Chưa có` = thiếu đường đi/interface/state cần thiết. Tất cả status ở đây là **coverage của tài liệu thiết kế**, không phải trạng thái code đã triển khai. Đặt tên component hoặc vẽ mũi tên **không** đủ để chấm `Có`.

**Ký hiệu:** `B1–B8` = bước 1–8 trong [blueprint §3](./04-architecture-blueprint.md); `T1–T4` = ranh giới giao dịch trong [plan §Interaction/Concurrency](../../specs/001-dynamic-appointment-waitlist/plan.md) và blueprint; `WR` = Waiting Request, `CW` = Coordination Work. Endpoint/event mới chỉ là **đề xuất** ở [contracts](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md).

## 2. Forward traceability — US/AC Must Have

| US/AC Must Have | Component | Interaction step | API/event | Entity/state | Status | Evidence / gap |
| --- | --- | --- | --- | --- | --- | --- |
| **US-01** — patient tham gia danh sách chờ; BR-02/05/16/18 | Patient UI → feature route → coordination service → feature repository | Trước B1; không có bước sequence riêng cho tạo/rời nhu cầu | `POST /api/waiting-requests`, `GET /api/my-waiting-requests` đề xuất | WR: owner, nhu cầu, mốc chờ, state minh họa | **Một phần** | [Spec FR-C01](../../specs/001-dynamic-appointment-waitlist/spec.md), [contracts](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md), [data model](../../specs/001-dynamic-appointment-waitlist/data-model.md) có create/read; eligibility, field, consent, nhiều WR/patient, rời danh sách và transition sau offer chưa có. Không có interaction step cho việc ghi nhu cầu. |
| **US-02** — patient xem offer của mình; BR-09/10/16–18 | Patient UI → feature route → coordination service/repository | B5, sau T2 commit | `GET /api/my-offers` | Offer liên kết patient/slot, trạng thái/hạn đề xuất | **Một phần** | [Blueprint B5](./04-architecture-blueprint.md), [contract](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) có read theo owner. Chưa biết lúc nào offer được phép thấy/đã đến patient, field trả về và nghĩa deadline; BR-09/10/17/18 OPEN. |
| **US-03** — accept offer; BR-09–11/14–16/19/20 | Patient UI → route → coordination service → slot/appointment repositories | B6/T3; exception slot đổi, late, dual accept | `POST /api/offers/{offerId}/responses`; `OfferResponded` logic | Offer conditional transition; Slot/Appointment nếu BR-11 chọn booking | **Một phần** | [Blueprint B6/exception](./04-architecture-blueprint.md), [plan](../../specs/001-dynamic-appointment-waitlist/plan.md) có transaction/lock, [migration](../../src/db/migrate.js) có unique appointment/slot. Accept là ý định/giữ/booking, lịch cũ, late/loser outcome và patient conflict chưa chốt; không có AC-US03.y. |
| **US-04** — decline; BR-09/10/12/16/20 | Patient UI → route → coordination service | B6/T3 và nhánh decline | Chung `POST /api/offers/{offerId}/responses`; `OfferResponded` logic | Offer `declined` minh họa; WR tiếp tục/rời chưa quyết | **Một phần** | [Blueprint exception](./04-architecture-blueprint.md) có nhánh decline; [data model](../../specs/001-dynamic-appointment-waitlist/data-model.md) chưa xác định hậu quả WR/slot, phản hồi muộn/lặp hoặc khi nào phát work cho US-10. |
| **US-06** — staff biết slot có cần xét; BR-01/15/16/19/24 | Existing slot/appointment service → coordination service/CW; staff route/UI đề xuất | B1–B2/T1; F-2/F-4 là nguồn tiềm năng | `SlotNeedsReview`; `POST /api/slots/{slotId}/coordination-review` chưa quyết public/internal | Slot `available` + CW cần xét/không đủ điều kiện | **Một phần** | [Blueprint B1–B2](./04-architecture-blueprint.md) mô tả ghi work bền; [contracts](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) chỉ *có thể* có staff API. Chưa xác định trigger/eligibility, cách staff “biết” kết quả và luồng đối soát bền nếu T1 không cùng transaction. B1–B2 chỉ chứng minh ý tưởng điều phối, chưa khép actor outcome. |
| **US-07** — staff xác định candidate theo policy; BR-03–08/14/16/18 | Coordination service/repository, WR/Slot/Doctor; staff route/UI còn mơ hồ | B3/T2; B4 lấy candidate để tạo offer | `CandidateSelected` logic; coordination-review API chỉ trả “ghi nhận xét” | WR + Slot/Doctor; dữ liệu ưu tiên/đồng hạng thiếu | **Một phần** | [Blueprint B3](./04-architecture-blueprint.md) có chỗ cắm policy, [data model](../../specs/001-dynamic-appointment-waitlist/data-model.md) không có nguồn priority/consent đã xác nhận. BR-03–08 OPEN; không có kết quả xếp chọn quan sát được cho staff hoặc cách staff can thiệp/duyệt. Tên `CandidateSelected` không chứng minh selection đúng. |
| **US-09** — xử lý offer không phản hồi đúng hạn; BR-09/10/13/15/19/20/22 | Due-work scanner → coordination service/repository | B7/T4 sau B4; restart quét bù đề xuất | `OfferDue` logic | Offer deadline/state; CW due/claim/retry | **Một phần** | [Blueprint B7](./04-architecture-blueprint.md), [plan](../../specs/001-dynamic-appointment-waitlist/plan.md) và [data model](../../specs/001-dynamic-appointment-waitlist/data-model.md) có đường xử lý bền. X, mốc bắt đầu, timezone, “đã nhận”, hậu quả timeout, độ trễ khi app dừng và fallback chưa có. |
| **US-10** — xét người chờ tiếp theo; BR-07–09/12/13/15/16/20/22 | Coordination service/repository; scanner có thể đánh thức | B7/T4 hoặc sau nhánh decline B6; có thể quay lại B3 | `OfferDue`/`OfferResponded` → `CandidateSelected` logic; không có trigger tiếp cụ thể | Offer cuối, CW, WR/Slot; state tránh mời lại chưa rõ | **Một phần** | [Blueprint §3 exception](./04-architecture-blueprint.md) nói “có thể” xét tiếp; [plan](../../specs/001-dynamic-appointment-waitlist/plan.md) chưa đóng rule tái xét. Chưa có transition bền từ decline/timeout sang work kế, loại trừ người đã từ chối, dừng khi hết candidate và outcome staff. |
| **US-11** — staff phát hành offer cho candidate; BR-09/10/16–18/20/22 | Coordination service/repository, Patient UI; staff authority chưa nối | B4/T2 ghi Offer/CW; B5 patient tự đọc | `CandidateSelected` → Offer; **không có contract phát hành/notification được duyệt** | Offer `đề xuất/chờ` minh họa, chưa có nghĩa published/delivered | **Một phần** | [Spec US-11](../../specs/001-dynamic-appointment-waitlist/spec.md) bổ sung gap R-03, [blueprint B4–B5](./04-architecture-blueprint.md) chỉ ghi rồi cho xem; [contracts](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) cố ý để quyền phát hành/kênh mở. Chưa chứng minh staff thực hiện/phê duyệt, patient được báo, hoặc thất bại phát hành có state nào. |
| **AC-HT-01** — tối đa một appointment active/slot | Existing appointment service/repository, PostgreSQL; T3 nếu booking | F-1 booking; B6/T3 | HT-API-12; response API mới nếu BR-11 chọn booking | Appointment `booked/confirmed`; unique partial index `slot_id` | **Có cho invariant hiện trạng; Một phần cho T3** | [Migration](../../src/db/migrate.js) có unique index, [appointment service](../../src/services/appointmentService.js) khóa slot. [Blueprint §4](./04-architecture-blueprint.md) dự kiến tái dùng trong T3, nhưng chưa có implementation/test race feature. Index không bảo vệ hai offer hoặc thông báo thành công sai. |
| **AC-HT-02** — slot booked/blocked không tạo appointment mới | Slot/appointment repositories, coordination service | F-1; B6/T3 kiểm slot lại | HT-API-12; response API mới | Slot `available/booked`, Appointment active | **Có cho booking cũ; Một phần cho T3** | [Appointment service](../../src/services/appointmentService.js) kiểm `available`; [blueprint exception](./04-architecture-blueprint.md) dự kiến kiểm lại. Slot có thể đổi trong lúc offer mở; staff update có race HT-GAP-10 trong [context gaps](../../context/boi-canh-chung/08-khoang-trong.md). |
| **AC-HT-03** — patient không hủy appointment người khác | Existing appointment service | F-2 hủy hiện hữu; không phải bước offer | HT-API-16 | Appointment `patient_id` | **Có cho hành vi cũ; chưa là AC offer** | [Appointment service](../../src/services/appointmentService.js) kiểm owner khi cancel; [spec](../../specs/001-dynamic-appointment-waitlist/spec.md) không biến AC này thành quyền offer. Offer owner check chỉ là thiết kế, cần AC riêng cho xem/phản hồi offer. |

**Không có dòng `AC-USxx.y`:** thiếu AC feature là gap thật, không thể chấm `Có` bằng AC-HT. [AcceptanceCriteria](./AcceptanceCriteria.md) xác nhận 0 AC mới; các dòng cũ trong Activity 1 nói US-06/07/03 “chưa Human selected” đã được ghi chú cập nhật bằng quyết định hội thoại nhưng chưa đồng bộ hết bảng ([UserStories](./UserStories.md), [PrioritizedBacklog](./PrioritizedBacklog.md)).

## 3. BR decision-point coverage — tất cả BR liên quan phạm vi Must

**Không BR nào dưới đây là Must rule đã duyệt.** `Một phần` chỉ nghĩa design có vị trí để gắn quyết định; không xác nhận kết quả nghiệp vụ. Các BR cùng code [BusinessRules](./BusinessRules.md) là nguồn chính, [spec](../../specs/001-dynamic-appointment-waitlist/spec.md) ghi chúng như dependency.

| BR OPEN | Component | Interaction step | API/event | Entity/state | Status | Evidence / gap |
| --- | --- | --- | --- | --- | --- | --- |
| BR-01 trigger slot | Existing services, coordinator | B1–B2/T1 | `SlotNeedsReview`; review API? | Slot/CW | **Một phần** | Có điểm nối, chưa chọn loại trigger hay bảo đảm reconciliation. |
| BR-02 membership waitlist | Feature route/service | Trước B1, thiếu sequence | POST/GET waiting requests | WR | **Một phần** | Tạo/xem đề xuất; điều kiện tham gia/rời và nguồn danh sách chưa có. |
| BR-03 matching base | Coordinator | B3/T2 | `CandidateSelected` | WR/Slot/Doctor | **Một phần** | Có chỗ xét, chưa có policy/đầu vào hợp lệ. |
| BR-04 medical priority | Coordinator | B3/T2 | Không có interface cấp/xác thực priority | WR? không xác định | **Chưa có** | [Current data](../../context/boi-canh-chung/04-du-lieu.md) không có priority; ai xác lập/quyền/consent chưa chốt. |
| BR-05 waiting-time order | Coordinator/repository | B3/T2 | `CandidateSelected` | WR start time dự kiến | **Một phần** | Có mốc logic, chưa định nghĩa bắt đầu/dừng/tính chờ. |
| BR-06 doctor/specialty fit | Coordinator, existing Doctor/Slot | B3/T2 | `CandidateSelected` | Doctor/Specialization/WR nhu cầu | **Một phần** | Có dữ liệu bác sĩ/chuyên khoa; mức phù hợp và dữ liệu nhu cầu chưa chốt. |
| BR-07 tie/no candidate | Coordinator | B3, exception | `CandidateSelected` | WR/CW? | **Một phần** | Có nhánh “no candidate”, không có outcome dừng/can thiệp/tie. |
| BR-08 nhiều slot/candidate | Coordinator | B3–B4 | Không có event phân bổ riêng | WR/Offer/Slot | **Một phần** | Không có invariant offer đồng thời/slot/patient hoặc quy tắc chọn slot. |
| BR-09 offer lifecycle | Coordinator | B4–B7 | my-offers/response, logical events | Offer state minh họa | **Một phần** | Chưa định nghĩa published/received/open/ended, reservation. |
| BR-10 X/deadline | Scanner/coordinator | B4/B7/T4 | `OfferDue` | Offer deadline/CW | **Một phần** | Có chỗ lưu/quét hạn; X, start, ngoài giờ và không liên lạc được chưa có. |
| BR-11 accept outcome | Coordinator + appointment repo | B6/T3 | response API | Offer/Slot/Appointment | **Một phần** | Có nhánh booking có điều kiện; ý nghĩa accept và lịch cũ chưa quyết. |
| BR-12 decline outcome | Coordinator | B6 → B3? | response API/`OfferResponded` | Offer/WR/CW | **Một phần** | Chưa chốt patient còn chờ, slot/candidate tiếp hoặc dừng. |
| BR-13 timeout outcome | Scanner/coordinator | B7/T4 → B3? | `OfferDue` | Offer/CW/WR | **Một phần** | Không có consequence/business boundary; chỉ có cơ chế kiểm due. |
| BR-14 patient overlap | Coordinator + appointment repo | B3/B6 | response API | Appointment/Slot | **Một phần** | Có chỗ kiểm lại nếu duyệt; code hiện chưa chặn lịch patient trùng giờ (HT-GAP-03). |
| BR-15 slot không khả dụng/đổi | Existing slot service + coordinator | B6 exception | response API/`SlotNeedsReview` | Slot/Offer | **Một phần** | Có recheck dự kiến, chưa outcome khi offer đang mở; HT-GAP-10. |
| BR-16 actor permission | Auth, route, coordinator | Trước B1/B5/B6 | Staff review?, my-offers, responses | Patient/User/WR/Offer | **Một phần** | Owner check nêu trong design; staff action và quyền phát hành chưa chốt, demo auth yếu. |
| BR-17 notification | Chưa có component được duyệt | Giữa B4–B5, exception thất bại | **Không có external notification contract** | Offer delivery state chưa xác định | **Chưa có** | Chỉ có in-app read; người nhận/kênh/sự kiện/nội dung/failure OPEN. |
| BR-18 privacy/consent | Feature route/service | Tạo WR/B5/B6 | waiting/offers API | WR/Offer fields chưa chốt | **Một phần** | Owner check nêu; sensitive fields, consent, retention chưa có. |
| BR-19 timezone/lead time | Coordinator/scanner | B1/B6/B7 | `SlotNeedsReview`/`OfferDue` | Slot time/Offer deadline | **Một phần** | Design không dùng client clock làm chuẩn; timezone/near/past rules chưa có, HT-GAP-23. |
| BR-20 retry/duplicate/concurrency | Coordinator/repos/DB | T2–T4 | logical events/response API | Offer/CW/Appointment | **Một phần** | Có conditional transition/unique appointment; offer dedup, retry identity/outcome chưa có. |
| BR-21 history/audit | Feature repository? | B1–B8, không có bước audit | Không có audit API/event đã duyệt | Offer/CW history tối thiểu? | **Một phần** | Có state hiện hành và attempt logic; chưa đủ dấu vết quyết định, quyền xem/retention. |
| BR-22 failure/recovery/manual | Scanner/coordinator | T1–T4/restart | `OfferDue`; staff fallback API? | CW retry/claim | **Một phần** | Có quét bù đề xuất; không có SLA, owner can thiệp, notification failure outcome; seed risk. |
| BR-23 rescheduling lịch cũ | Không có component chuyển lịch | Không có step | Không có API | Appointment cũ không đổi | **Chưa có — đúng ranh giới tạm thời** | Tên feature không xác nhận chuyển lịch; [spec](../../specs/001-dynamic-appointment-waitlist/spec.md) để ngoài phạm vi chưa duyệt. Nếu Human đưa vào MVP, thiếu toàn bộ flow. |
| BR-24 release scope | Decision/plan | Toàn luồng | Phụ thuộc phạm vi | Toàn state | **Một phần** | B đã chọn, nhưng demo/production, trigger/kênh, volume và rollout gate chưa chốt. |

## 4. Reverse traceability — component → yêu cầu

**Quy tắc:** “Có lý do” chỉ xác nhận thành phần có nhu cầu hoặc constraint dẫn tới, **không** xác nhận nó đã thực hiện hành vi. Danh mục structural lấy từ [blueprint §1–2](./04-architecture-blueprint.md); code hiện có được đối chiếu trong [impact analysis](./02-impact-analysis.md) và [context 06](../../context/boi-canh-chung/06-thanh-phan-va-luong.md).

| Component trong blueprint | Truy ngược về US/AC/BR/constraint | Mức biện minh và gap |
| --- | --- | --- |
| Patient UI (Extend) | US-01/02/03/04; BR-16/18 | **Có lý do** cho input/view; interaction tạo WR thiếu, field/UX deadline và privacy chưa chốt. |
| Staff UI (Extend) | US-06/07/11; US-05/08 Should; BR-16/21/22 | **Một phần**: blueprint ghi staff UI nhưng sequence chính không có bước staff xem eligibility/candidate hoặc phát hành offer. Không dùng US-05/08 Should để ngụy biện màn hình bắt buộc. |
| Demo auth/role middleware (Reuse) | US-01/02/03/11; BR-16/18; constraint owner | **Có lý do tương thích**; không đủ chứng minh quyền offer/production auth; HT-GAP-12. |
| Feature routes (New) | US-01/02/03/04; US-06 nếu staff endpoint được duyệt; constraint 16 API cũ | **Có lý do** cho API mới; không buộc phải có public coordination-review route, quyền staff chưa chốt. |
| Coordination service (New) | US-06/07/11/03/04/09/10; B chọn; BR-01–20/22 | **Có lý do** về orchestration, nhưng mô tả “owner policy” rộng hơn tập policy đã được duyệt; phải giữ policy là hook OPEN. |
| Due-work scanner (New, cùng process) | US-09/10; BR-10/13/20/22; B chọn | **Có lý do kỹ thuật** cho work đến hạn và restart; cũng cần đánh thức work xét slot US-06; chưa có độ trễ/SLO/fallback. |
| Feature repositories (New) | WR/Offer/CW cho US-01/07/11/09/10; constraint SQL tham số | **Có lý do** vì entity mới; transaction/claim/dedup chưa định nghĩa đủ để kiểm cover. |
| Existing slot/appointment services (Extend có điều kiện) | US-06/03; AC-HT-01/02; BR-01/11/15/20 | **Có lý do phụ thuộc trigger**; loại trigger chưa chốt. Nếu chỉ scanner reconciliation, phần Extend phải được thu hẹp/chứng minh. |
| Existing slot/appointment repositories (Reuse/Extend) | US-03/06/07; AC-HT-01/02; BR-06/11/15/20 | **Có lý do** cho đọc/khóa/ghi; staff slot update race chưa được xử lý bằng việc chỉ tái dùng repo. |
| PostgreSQL/migration/seed (Reuse/Extend) | B chọn; US-01/03/06/09/10/11; AC-HT-01; BR-20/22; constraint restart | **Có lý do** cho state bền; seed là integration risk, không phải component feature riêng. Không có lý do thêm bảng khác ngoài ba entity logic đề xuất. |

**Unused hoặc chưa nối đủ:** Không thấy component mới nào hoàn toàn không có yêu cầu. Tuy nhiên **Staff UI** chưa có tương tác chứng minh US-06/07/11; **feature route coordination-review** có thể không cần nếu trigger tự động; **Due-work scanner** được vẽ cho deadline nhưng nguồn đánh thức slot work/reconciliation B1–B2 cần làm rõ. Không có notification component; nếu BR-17 đòi gửi ngoài app, đây là **missing component**, không phải “unused”.

## 5. Reverse traceability — API/event → yêu cầu

| API/event trong design | Truy ngược | Gap / có cần giữ? |
| --- | --- | --- |
| `POST /api/waiting-requests` | US-01; BR-02/05/16/18 | **Có lý do** nếu patient tự tham gia. Nếu Human chọn staff nhập thay, contract này phải xem lại; thiếu input/duplicate/exit policy. |
| `GET /api/my-waiting-requests` | US-01; BR-16/18/21 | **Có lý do một phần**: US-01 nói tham gia, spec FR-C01 thêm patient tiếp cận thông tin của mình. Cần AC cho read/state; không tự coi endpoint là bắt buộc từ chữ “tham gia”. |
| `POST /api/slots/{slotId}/coordination-review` | US-06/07; BR-01/16/24 | **Lý do chưa đủ:** US-06 muốn staff biết slot có cần xét, nhưng endpoint trả “đã ghi nhận xét”, không trả eligibility/candidate; trigger có thể nội bộ. Chốt actor/outcome rồi giữ hoặc bỏ public endpoint. |
| `GET /api/my-offers` | US-02; BR-09/10/16–18 | **Có lý do** cho in-app view; không thay thế bước phát hành/đến patient của US-11. |
| `POST /api/offers/{offerId}/responses` | US-03/04; BR-09–12/15/16/19/20; AC-HT-01/02 nếu booking | **Có lý do**, nhưng request/result, idempotency và conflict chưa thể đóng băng. |
| `SlotNeedsReview` (logical) | US-06; BR-01/15/19/24 | **Có lý do** như tín hiệu/việc bền; chưa chứng minh phát từ mọi trigger được duyệt hay đối soát sau crash. |
| `CandidateSelected` (logical) | US-07/11; BR-03–09 | **Lý do lưu/phát riêng chưa rõ:** có thể chỉ là kết quả T2 trong service. Cần nêu bên tiêu thụ, state/trace nếu giữ; không nâng nó thành event bus. |
| `OfferDue` (logical) | US-09/10; BR-10/13/19/20/22 | **Có lý do** cho scanner; deadline/start/outcome OPEN. |
| `OfferResponded` (logical) | US-03/04/10; BR-11/12/20 | **Một phần:** nếu dùng để kích hoạt US-10, phải nêu tạo CW/claim sau decline trong transaction nào; nếu chỉ là tên của API response thì event riêng chưa có lý do. |
| External notification contract | US-11/02; BR-17/18/22 | **Chưa có, có điều kiện**: không được mặc định SMS/email; nếu “phát hành” nghĩa thông báo ngoài app, design thiếu interface/delivery outcome. |
| Existing HT-API-10/11/16 | US-06; BR-01/15; AC-HT-02 | **Có lý do** là nguồn trạng thái slot tiềm năng; không tự coi mọi create/update/cancel là trigger. |
| Existing HT-API-12 | US-03 cạnh booking; AC-HT-01/02 | **Có lý do** làm invariant/đối thủ concurrency; không phải API accept offer. |
| Existing HT-API-04/07/08/09/13/14/15 | Identity, slot read, appointment read/confirm context; US-01/02/06/07/03 | **Một phần/gián tiếp:** blueprint catalogue liệt kê lại nhiều API cũ; chỉ HT-API-04 và slot/appointment read liên quan dữ liệu, HT-API-15 confirm không có interaction mới. Nên đánh dấu context/compatibility, không gán coverage feature cho chúng. |

## 6. Reverse traceability — entity/state → yêu cầu

| Entity/state trong design | Truy ngược | Gap / đánh giá lý do |
| --- | --- | --- |
| Patient/User (existing) | US-01/02/03/11; BR-16/18 | **Có lý do** cho owner; role chỉ patient/staff, không chứng minh quyền offer. |
| Doctor/Specialization (existing) | US-07; BR-03/06 | **Có lý do** cho match bác sĩ/chuyên khoa; không có priority y tế. |
| Slot (existing) | US-06/03/07/09/10; AC-HT-02; BR-01/15/19 | **Có lý do**; `available` không đồng nghĩa eligible. State giữ slot khi offer chưa được quyết định. |
| Appointment (existing) | US-03 nếu BR-11 chọn booking; AC-HT-01/03; BR-11/14/23 | **Có lý do có điều kiện**; không được dùng appointment làm offer hoặc suy patient không trùng giờ. |
| Waiting Request (new) | US-01/07/10; BR-02/05/16/18/21 | **Có lý do** giữ nguồn candidate/thời gian chờ; `rời/hoàn tất/tạm dừng` là tên minh họa, chưa có trigger/permission/retention. |
| Offer (new) | US-11/02/03/04/09; BR-09–13/15/17/20 | **Có lý do** tách cơ hội khỏi appointment; `published/received` và reservation/delivery state chưa rõ, unique open offer chưa được phép tự đặt. |
| Coordination Work (new) | B chọn; US-06/09/10/11; BR-01/13/20/22 | **Có lý do kỹ thuật** cho durable T1/T4/retry; chưa đủ identity/claim/transition để chứng minh dedup, restart hay continuation. |
| Dữ liệu ưu tiên y tế/consent/delivery/audit | US-07/11/02; BR-04/17/18/21 | **Chưa có, có điều kiện:** chỉ thêm entity/field sau policy và quyền được duyệt; không coi thiếu field này là lệnh thêm schema ngay. |

Không thấy entity logic mới nào hoàn toàn vô cớ: WR, Offer, CW lần lượt giữ nhu cầu, cơ hội và công việc bền theo B. **Các state minh họa không thể dùng làm acceptance condition** trước khi BR-02/09–13/20/22 được xác nhận. [Data model](../../specs/001-dynamic-appointment-waitlist/data-model.md) đã ghi rõ giới hạn này.

## 7. Missing Requirements, AC, BR và Open Questions

### Missing Requirements / coverage gap

| ID | Gap có bằng chứng | Đề xuất sửa, chưa phải quyết định |
| --- | --- | --- |
| TR-01 | **US-06/07/11 chưa khép actor Staff.** [Spec](../../specs/001-dynamic-appointment-waitlist/spec.md) viết “Staff muốn biết/xác định/phát hành”; [blueprint §3](./04-architecture-blueprint.md) cho scanner/coordinator làm chính, không có B-step staff thấy eligibility/candidate hay duyệt phát hành. | Human chốt tự động hay staff-in-loop (BR-16/22/24). Sau đó bổ sung interaction và observable result cho đúng actor; nếu tự động, sửa story/actor theo quyết định, không gán coverage nhờ component Staff UI. |
| TR-02 | **US-11 phát hành → US-02 xem** mới là ghi Offer rồi patient chủ động GET; “đã phát hành”, “đã nhận”, notification failure thiếu outcome ([contracts](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md)). | Chốt BR-09/10/17/22; mô tả bước publish/delivery và state kết quả tương ứng. Chỉ thêm API/event ngoài app nếu Human chọn kênh đó. |
| TR-03 | **US-10 continuation** từ decline/timeout chưa có transaction/work/state cụ thể; B7 chỉ viết “có thể xét tiếp” ([blueprint](./04-architecture-blueprint.md)). | Sau BR-07/12/13/20/22, thêm nhánh đủ: kết thúc offer → ghi work/claim → recheck slot/WR → candidate tiếp hoặc dừng/ngoại lệ. |
| TR-04 | **US-01 tạo nhu cầu và lifecycle** không có bước interaction, chỉ có API catalogue; rời/hoàn tất/tạm dừng là tên minh họa ([data model](../../specs/001-dynamic-appointment-waitlist/data-model.md)). | Sau BR-02/05/16/18, thêm sequence tạo/sửa/rời nếu trong scope, quyền và state transition; không thêm endpoint rời trước quyết định. |
| TR-05 | **Invariants kỹ thuật chưa đủ chứng minh hành vi:** unique appointment/slot không chặn offer trùng, patient overlap, slot update race, accept↔timeout/booking, restart/seed ([05 review](./05-security-reliability-review.md)). | Gắn mỗi race/recovery với AC feature và bằng chứng test dự kiến; giữ AC-HT-01/02 nhưng không dùng chúng thay AC mới. |

### Missing AC

Không có `AC-USxx.y` nào được Human duyệt, kể cả ba story chọn trước US-06/07/03 ([AcceptanceCriteria](./AcceptanceCriteria.md), [spec](../../specs/001-dynamic-appointment-waitlist/spec.md)). Cần AC Given–When–Then quan sát được cho **từng** Must story sau khi BR liên quan được chốt: tạo WR; xem offer đúng owner; accept/decline; trigger slot và staff outcome; candidate/tie/no candidate; phát hành/đến patient; timeout/late; chọn người tiếp; conflict/duplicate/restart/notification failure theo scope. Các AC-HT-01/02/03 chỉ kiểm tương thích hiện trạng. Trước tiên đồng bộ cập nhật “US-06/07/03 đã chọn” vào các bảng cũ còn nói chưa chọn trong [AcceptanceCriteria](./AcceptanceCriteria.md), [UserStories](./UserStories.md) và [PrioritizedBacklog](./PrioritizedBacklog.md); không sửa Activity 1 trong review này.

### Missing BR / quyết định chưa được xác nhận

**Không thiếu mã BR-01–24; thiếu *Answer/Decision/CONFIRMED* cho toàn bộ 24 mã** trong [BusinessRules](./BusinessRules.md). Nhóm chặn thiết kế quan sát được là BR-01/02/03–08 (trigger, membership, candidate), BR-09–13/17/19/20 (offer, delivery, deadline, response/timeout/duplicate), BR-14–16/18 (conflict, quyền, privacy), BR-21/22/24 (history, recovery, scope). BR-23 quyết định có mở rộng sang chuyển lịch cũ không. Không gọi các BR OPEN là luật Must để lấp cột trace.

### Open Questions và đề xuất sửa theo thứ tự phụ thuộc

1. **Q01/Q18 — BR-23/24:** MVP chỉ lấp slot hay đổi lịch cũ; demo hay production? Chốt ranh giới trước khi hoàn thiện Appointment/rollback và auth.
2. **Q02/Q05/Q06 — BR-01–08:** nguồn slot và nguồn WR; patient/staff nhập; policy chọn candidate, priority, tie/no candidate, nhiều slot. Quyết định có thể thay T1/T2, WR và staff interface.
3. **Q08/Q09/Q10/Q19 — BR-09–13/15/19/20:** offer published/received nghĩa gì, X bắt đầu từ đâu, accept/decline/late/timeout, reservation, conflict và retry? Quyết định đổi Offer state, T3/T4 và contract.
4. **Q11/Q13/Q14/Q20/Q-US-01 — BR-16–18/22:** staff có duyệt/phát hành không, patient biết offer qua app hay kênh ngoài, gửi thất bại và dữ liệu nhạy cảm xử lý thế nào? Quyết định staff path, notification component và privacy.
5. **Q17/Q21/Q22 — BR-21/22/24:** audit tối thiểu, recovery delay, seed, staff fallback, rollout/rollback. Quyết định CW state/claim, quan sát vận hành và kiểm thử.

## 8. Kết luận review

Kiến trúc B có đường khung hợp lý và ba entity logic mới đều có lý do. **Chưa có Must story feature nào được chấm `Có` trọn vẹn** vì policy/outcome chưa xác nhận, và ba story Staff US-06/07/11 còn thiếu bước quan sát hoặc quyền hành động. AC-HT-01/02/03 vẫn có bằng chứng hiện trạng nhưng không thay AC feature. Sau khi Human chốt BR và AC, cần cập nhật cả forward/reverse matrix, loại hoặc biện minh rõ coordination-review API và `CandidateSelected`/`OfferResponded` logical events, rồi kiểm tra lại flow với dữ liệu/state thực hiện hành vi. Review này không đổi phương án B hoặc tự phê duyệt một rule còn OPEN.
