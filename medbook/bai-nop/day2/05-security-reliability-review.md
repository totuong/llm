# 05 — Independent Security & Reliability Review

**Feature:** Dynamic Appointment Rescheduling & Waiting List Management  
**Ngày review:** 2026-12-03  
**Vai trò:** Software Architecture Reviewer độc lập  
**Trạng thái:** Review draft; chưa phê duyệt rule, mitigation hoặc thiết kế triển khai.

## 1. Phạm vi, nguồn và cách đọc finding

Review này đọc [spec](../../specs/001-dynamic-appointment-waitlist/spec.md), [BusinessRules](./BusinessRules.md), [AcceptanceCriteria](./AcceptanceCriteria.md), [architecture decision](./03-architecture-decision.md), [blueprint](./04-architecture-blueprint.md), [plan](../../specs/001-dynamic-appointment-waitlist/plan.md), [data model](../../specs/001-dynamic-appointment-waitlist/data-model.md) và [contracts](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md). Bằng chứng hệ thống được đối chiếu với [migration](../../src/db/migrate.js), [appointment service](../../src/services/appointmentService.js), [slot service](../../src/services/slotService.js), [seed](../../src/db/seed.js), [server](../../server.js), [context gaps](../../context/boi-canh-chung/08-khoang-trong.md), [current data](../../context/boi-canh-chung/04-du-lieu.md) và [current API](../../context/boi-canh-chung/05-api.md).

Human đã chọn **phương án B**: điều phối trong process ứng dụng, PostgreSQL giữ state bền ([decision](./03-architecture-decision.md)). Việc duyệt phương án B **không duyệt** policy của BR-01–24: các BR này vẫn `OPEN`; [AcceptanceCriteria](./AcceptanceCriteria.md) chưa có AC feature được duyệt. Các `AC-HT-*` trong [spec](../../specs/001-dynamic-appointment-waitlist/spec.md) là invariant tương thích của hệ thống hiện có. US Must theo spec là US-01/02/03/04/06/07/09/10/11; US-05/08 là Should. Mức độ bên dưới là mức rủi ro **nếu thiết kế được triển khai khi điểm đó chưa xử lý**, không khẳng định sự cố đã xảy ra. `OPEN` nghĩa là chưa có bằng chứng mitigation đã được phê duyệt và kiểm chứng.

**Thang mức độ:** Critical = có thể tạo kết quả đặt lịch sai nghiêm trọng hoặc vi phạm invariant cốt lõi; High = mất cơ hội, sai quyền/riêng tư, hoặc luồng không hồi phục đáng kể; Medium = gây sai kết quả/khó vận hành trong điều kiện cụ thể. Mức độ sẽ cần hiệu chỉnh theo phạm vi demo hay vận hành thật (BR-24).

## 2. Security & Privacy

### SR-01 — Truy cập hoặc phản hồi offer của người khác

- **Scenario:** Patient đoán/nhận được `offerId` của patient khác rồi gọi xem hoặc phản hồi; staff có thể được cấp quyền quá rộng khi BR-16 chưa chốt.
- **Component/flow:** `GET /api/my-offers`, `POST /api/offers/{offerId}/responses`, authorization tại service.
- **Evidence:** [contract](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) mới đề xuất owner check, còn quy tắc `403` hay `404` là OPEN; [blueprint](./04-architecture-blueprint.md) yêu cầu check owner. [Appointment service](../../src/services/appointmentService.js) có owner check cho hủy lịch hiện hữu; không chứng minh offer mới đã được bảo vệ. [Migration](../../src/db/migrate.js) hiện chỉ có role `patient`/`staff`; [context gaps](../../context/boi-canh-chung/08-khoang-trong.md) ghi demo auth có thể giả mạo qua header (HT-GAP-12).
- **Severity / impact:** **High** — đọc tình trạng chờ/đề xuất lịch của người khác hoặc thay đổi kết quả điều phối trái quyền; demo auth không đủ để khẳng định bảo mật production.
- **Mitigation đề xuất:** Lấy patient từ danh tính đã kiểm chứng, kiểm owner trong service cho từng truy vấn/transition, giới hạn trường trả về, kiểm thử truy cập chéo; không mở staff action trước khi quyền cụ thể được duyệt. Đánh giá cơ chế auth nếu BR-24 chọn vận hành thật.
- **Traceability:** US-02/03/11; BR-16/18; AC-HT-03 là tiền lệ bảo vệ ownership, không phải AC offer.
- **Human decision required:** **Có** — ai được xem/can thiệp offer và có che sự tồn tại bằng `404` hay dùng `403` (BR-16/18); phạm vi demo/production (BR-24).
- **Status:** OPEN — mitigation chưa được duyệt/kiểm chứng.

### SR-02 — Lộ dữ liệu y tế hoặc liên hệ qua matching, response, log

- **Scenario:** Nếu BR-04 cho dùng ưu tiên y tế, waiting request/offer, staff view, notification hoặc log có thể hiển thị/lưu chi tiết vượt nhu cầu. Đây là rủi ro **có điều kiện**; code hiện tại chưa có trường mức ưu tiên y tế hay notification workflow.
- **Component/flow:** Waiting Request, Candidate selection, Offer, API response, notification/log/audit.
- **Evidence:** [Current data](../../context/boi-canh-chung/04-du-lieu.md) nêu patient hiện có tên/số điện thoại, không có dữ liệu ưu tiên y tế; [data model](../../specs/001-dynamic-appointment-waitlist/data-model.md) chỉ mô tả dữ liệu logical chưa chốt field; [BusinessRules](./BusinessRules.md) để OPEN BR-04/17/18/21 về nguồn ưu tiên, nội dung thông báo, consent, retention. [Server](../../server.js) log toàn error và trả `error.message` cho 500, có khả năng lộ chi tiết kỹ thuật; chưa có bằng chứng error hiện chứa dữ liệu y tế.
- **Severity / impact:** **High có điều kiện** — nếu thu thập dữ liệu nhạy cảm, có thể lộ qua quyền xem, nội dung gửi sai người, log hoặc lưu quá hạn.
- **Mitigation đề xuất:** Chỉ bổ sung dữ liệu tối thiểu sau quyết định chuyên môn/privacy; tách dữ liệu dùng để xếp chọn khỏi dữ liệu hiển thị; giới hạn nội dung notification và log, kiểm soát quyền/audit/retention theo policy được duyệt; chuẩn hóa lỗi 500 không lộ nội bộ.
- **Traceability:** US-01/02/07/11; BR-04/16/17/18/21.
- **Human decision required:** **Có** — dữ liệu ưu tiên có được thu thập không, ai xác lập/xem, consent, nội dung thông báo và thời hạn lưu (BR-04/17/18/21).
- **Status:** OPEN — rủi ro dựa trên khả năng thiết kế; chưa có bằng chứng lộ dữ liệu y tế hiện hữu.

### SR-03 — Lỗi hệ thống trả chi tiết nội bộ cho API mới

- **Scenario:** SQL/logic error trong route offer hoặc waitlist đi qua error handler chung và được trả nguyên văn.
- **Component/flow:** Error path của các endpoint mới qua `server.js`.
- **Evidence:** [Server](../../server.js) dòng 39–41 dùng `error.message` trong response kể cả status 500; [contract](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) đề xuất 500 không lộ chi tiết; [constraint](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md) yêu cầu lỗi an toàn.
- **Severity / impact:** **Medium** — lộ SQL/tên bảng/chi tiết dữ liệu trong lỗi, tăng khả năng dò hệ thống; phạm vi dữ liệu lộ thực tế phụ thuộc lỗi phát sinh.
- **Mitigation đề xuất:** Tách thông điệp công khai khỏi log nội bộ cho lỗi 500 ở luồng mới, giữ request correlation an toàn, kiểm thử lỗi DB mà không phá compatibility của 16 endpoint cũ.
- **Traceability:** US-01/02/03/11; BR-18/21; constraint bảo mật hiện hành.
- **Human decision required:** **Không** cho nguyên tắc không lộ lỗi kỹ thuật đã có trong constraint; **có** nếu việc đổi format lỗi endpoint cũ cần ngoại lệ compatibility (BR-24).
- **Status:** OPEN — code hiện tại còn gap.

## 3. Concurrency & Data Consistency

### SR-04 — Hai patient accept gần đồng thời trên cùng slot

- **Scenario:** Hai offer cho một slot hoặc offer còn mở trong lúc slot được đặt; hai patient gửi accept sát nhau. Một request thắng, request kia phải có kết quả nhất quán, không tạo lịch thứ hai.
- **Component/flow:** T3 phản hồi; Offer → Slot → Appointment; API response.
- **Evidence:** [Blueprint](./04-architecture-blueprint.md) nêu T3 và hai accept cạnh tranh; [plan](../../specs/001-dynamic-appointment-waitlist/plan.md) đề xuất khóa `slot → offer → appointment mới` và state transition có điều kiện. [Migration](../../src/db/migrate.js) dòng 53–55 có unique partial index chỉ cho một appointment `booked/confirmed` trên slot; [appointment service](../../src/services/appointmentService.js) khóa slot trước booking. Unique index **không** ngăn hai offer cùng slot; BR-08/09/11/20 vẫn OPEN.
- **Severity / impact:** **Critical** — có thể hứa cùng slot cho hai người hoặc trả thành công sai, dù DB chặn appointment thứ hai; lỗi cạnh tranh có thể thành 500 nếu không được diễn giải.
- **Mitigation đề xuất:** Kiểm khóa slot và offer cùng transaction, chuyển state có điều kiện, giữ unique appointment invariant, ánh xạ conflict DB sang outcome công khai, kiểm thử hai accept và accept cạnh booking thường. Chỉ thêm invariant offer nếu Human chốt số offer mở/slot.
- **Traceability:** US-03/07/11; AC-HT-01/02; BR-08/09/11/15/20.
- **Human decision required:** **Có** — được có bao nhiêu offer đồng thời/slot, accept có đặt lịch ngay không và kết quả patient thua cuộc là gì (BR-08/09/11/20).
- **Status:** OPEN — chưa có contract outcome hoặc kiểm chứng concurrency.

### SR-05 — Duplicate event, scanner hoặc retry tạo offer trùng

- **Scenario:** `SlotNeedsReview` lặp, nhiều app instance cùng quét work, hoặc retry sau timeout/network error khiến một candidate/slot có nhiều offer hoặc work trái nhau.
- **Component/flow:** T1/T2, Coordination Work, `SlotNeedsReview`, `CandidateSelected`, scanner.
- **Evidence:** [Contract](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) ghi event chỉ là logical nội bộ, chưa có giao thức dedup; [data model](../../specs/001-dynamic-appointment-waitlist/data-model.md) chưa chốt unique open offer; [plan](../../specs/001-dynamic-appointment-waitlist/plan.md) thừa nhận unique index hiện hữu chỉ bảo vệ appointment và BR-20 còn OPEN.
- **Severity / impact:** **High** — patient nhận nhiều offer, thời hạn khác nhau; cùng slot được hứa nhiều lần, khó giải thích và khôi phục.
- **Mitigation đề xuất:** Định danh nguồn work bền, claim/transition có điều kiện, dedup theo identity đã được duyệt, kiểm thử event lặp và hai scanner. Không ấn định unique `one open offer per slot` trước khi BR-08/09/20 được quyết định.
- **Traceability:** US-06/07/09/11; BR-01/08/09/20/22.
- **Human decision required:** **Có** — quy tắc số offer mở theo slot/patient, tái phát hành và kết quả của event lặp (BR-08/09/20).
- **Status:** OPEN — cơ chế dedup mới là hướng thiết kế.

### SR-06 — Slot bị đặt, khóa hoặc đổi giờ khi offer còn hiệu lực

- **Scenario:** Staff đổi slot hoặc một booking thường chiếm slot trước khi patient accept; client vẫn thấy offer cũ. Ngoài ra staff update hiện kiểm tra rồi ghi ngoài transaction, tạo khe cạnh tranh.
- **Component/flow:** T3 với F-1 booking/F-4 slot update; slot state và appointment.
- **Evidence:** [Slot service](../../src/services/slotService.js) `updateSlot` kiểm active appointment trước update nhưng không dùng transaction/slot lock; [context gaps](../../context/boi-canh-chung/08-khoang-trong.md) HT-GAP-10 ghi race. [Appointment service](../../src/services/appointmentService.js) kiểm `available` khi booking. [Blueprint](./04-architecture-blueprint.md) đánh dấu outcome slot đã bị đặt là OPEN; BR-15/20 chưa xác nhận.
- **Severity / impact:** **High** — offer trở nên không khả thi hoặc slot/appointment lệch state; patient nhận kết quả sai.
- **Mitigation đề xuất:** T3 kiểm lại slot trong transaction và dùng invariant hiện hữu; xem xét khóa/điều kiện ghi tại nhánh slot update trước release, kiểm thử interleaving với booking và accept. Không hứa giữ slot khi BR-09/15 chưa chốt.
- **Traceability:** US-03/06/11; AC-HT-01/02; BR-09/15/20.
- **Human decision required:** **Có** — offer có giữ slot không, ai được đổi slot đang có offer, outcome và thông báo khi slot đổi (BR-09/15/17/20).
- **Status:** OPEN — gap code hiện hữu và policy chưa đóng.

### SR-07 — Patient có appointment khác trùng giờ

- **Scenario:** Patient accept offer ở slot A trong khi đã có appointment ở slot B cùng giờ; unique index per-slot vẫn cho phép cả hai.
- **Component/flow:** Candidate selection và T3 accept/booking; Appointment.
- **Evidence:** [Context gaps](../../context/boi-canh-chung/08-khoang-trong.md) HT-GAP-03 xác nhận chưa có kiểm patient overlap; [migration](../../src/db/migrate.js) unique index chỉ trên `slot_id`; [BusinessRules](./BusinessRules.md) BR-14 và BR-23 OPEN về conflict và chuyển lịch cũ.
- **Severity / impact:** **High** — lịch khám không thể thực hiện hoặc hiểu nhầm accept là đổi lịch, còn appointment cũ chưa xử lý.
- **Mitigation đề xuất:** Chỉ khi Human chốt phạm vi overlap/rescheduling, kiểm conflict tại selection và ngay trước commit accept; nếu xử lý lịch cũ, thiết kế transaction và quyền đồng thuận riêng. Giữ nhánh booking thường tương thích.
- **Traceability:** US-03/07; BR-06/11/14/23; AC-HT-01 không bảo vệ trường hợp này.
- **Human decision required:** **Có** — thế nào là conflict, accept có chuyển/hủy lịch cũ hay chỉ báo xung đột (BR-11/14/23).
- **Status:** OPEN — chưa có policy hay AC feature.

## 4. Failure Handling & Recovery

### SR-08 — Notification thất bại trong khi offer vẫn đếm thời gian

- **Scenario:** Offer được tạo với deadline, nhưng gửi thông báo thất bại hoặc patient không nhận; scanner vẫn hết hạn và chuyển candidate.
- **Component/flow:** T2 offer publication, notification boundary, T4 timeout.
- **Evidence:** [Current API](../../context/boi-canh-chung/05-api.md) không có notification endpoint/workflow; [contract](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) chưa đóng băng kênh, nội dung hay thời điểm được xem là phát hành. [BusinessRules](./BusinessRules.md) BR-09/10/17/22 OPEN; [blueprint](./04-architecture-blueprint.md) ghi notification failure là scenario chưa có rule.
- **Severity / impact:** **High** — mất cơ hội phản hồi mà patient không hề biết; hệ thống có thể báo timeout như thể đã liên lạc thành công.
- **Mitigation đề xuất:** Ghi riêng kết quả/tình trạng gửi và khả năng truy vết, retry có kiểm soát, không đồng nhất `offer created` với `delivered`; trình bày phương án dừng/điều chỉnh deadline hoặc staff fallback để Human chọn. Không áp dụng bất kỳ phương án nào trước BR-10/17/22.
- **Traceability:** US-02/09/10/11; BR-09/10/13/17/20/22.
- **Human decision required:** **Có** — khi nào đồng hồ bắt đầu, không gửi/không nhận có làm offer hết hiệu lực không, kênh và người xử lý fallback (BR-10/17/22).
- **Status:** OPEN — không có notification component được duyệt.

### SR-09 — Patient accept sau hạn hoặc đúng lúc scanner timeout

- **Scenario:** Request accept đến sau deadline hoặc cạnh tranh với T4; client và server dùng múi giờ khác nhau, khiến offer có hai kết quả.
- **Component/flow:** T3/T4 trên Offer và deadline.
- **Evidence:** [Plan](../../specs/001-dynamic-appointment-waitlist/plan.md) yêu cầu transition có điều kiện nhưng X, mốc tính và timezone đều `[CẦN XÁC NHẬN]`; [contract](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) để phản hồi muộn/timeout cạnh tranh OPEN; [context gaps](../../context/boi-canh-chung/08-khoang-trong.md) HT-GAP-23 về UTC/local.
- **Severity / impact:** **High** — accept muộn có thể chiếm slot đã hứa cho người kế tiếp hoặc bị từ chối dù patient tưởng còn hạn; audit không giải thích được thứ tự.
- **Mitigation đề xuất:** Dùng thời điểm chuẩn phía server/DB theo timezone được duyệt, so deadline và transition trong cùng transaction, một kết quả cuối cho accept/expire, test request sát ranh giới và scanner cạnh tranh. Không tự chọn luật `<=` hay `<` khi BR-10/19/20 còn OPEN.
- **Traceability:** US-03/09/10; BR-09/10/11/13/19/20.
- **Human decision required:** **Có** — X, mốc bắt đầu, timezone, ranh giới đúng hạn và outcome phản hồi trễ (BR-10/13/19/20).
- **Status:** OPEN — chưa có rule thời gian/AC feature.

### SR-10 — Retry phản hồi sau commit nhưng mất response

- **Scenario:** Accept đã commit booking, connection đứt trước khi client nhận kết quả; patient gửi lại, hệ thống trả conflict hoặc thử tạo booking lần nữa. Decline cũng có thể bị lặp.
- **Component/flow:** T3 response API, Offer transition, Appointment.
- **Evidence:** [Plan](../../specs/001-dynamic-appointment-waitlist/plan.md) yêu cầu không mất dấu kết quả đã commit nhưng chưa chọn identity/retry outcome; [contract](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) để phản hồi lặp OPEN; [BusinessRules](./BusinessRules.md) BR-20/22 OPEN.
- **Severity / impact:** **High** — client không biết lịch đã được đặt, thao tác lặp có thể tạo side effect hoặc báo sai, tăng cuộc gọi hỗ trợ.
- **Mitigation đề xuất:** Lưu outcome bền cùng transition, cho phép tra cứu trạng thái owner; kiểm thử mất response sau commit, retry cùng ý định và retry ý định trái ngược. Chốt idempotency identity/TTL và status trả về theo BR-20 trước khi đóng contract.
- **Traceability:** US-03/04/10; AC-HT-01/02; BR-11/12/20/22.
- **Human decision required:** **Có** — cùng request lặp trả kết quả cũ hay báo conflict, retry sau bao lâu và xử lý accept/decline trái nhau (BR-20/22).
- **Status:** OPEN — chưa có contract idempotency.

### SR-11 — Restart hoặc process dừng làm bỏ quên work/offer

- **Scenario:** App dừng giữa lúc slot vừa available và T1 chưa ghi work, hoặc scanner không chạy khi app down; offer hết hạn nhưng T4 trễ. Sau restart, seed hiện hữu còn có thể thay đổi dữ liệu demo.
- **Component/flow:** F-2/F-4 → T1, Coordination Work, scanner T2/T4, startup.
- **Evidence:** [Blueprint](./04-architecture-blueprint.md) yêu cầu trigger và durable work cùng transaction **hoặc** reconciliation; [plan](../../specs/001-dynamic-appointment-waitlist/plan.md) chỉ đề xuất quét bù sau restart, chưa có SLO. [Server](../../server.js) dòng 44–51 chạy `migrate()` rồi `seed()` khi khởi động; [seed](../../src/db/seed.js) `ON CONFLICT DO UPDATE` cho patient/user/slot/appointment mẫu, nên restart có thể ghi lại state mẫu. [Context gaps](../../context/boi-canh-chung/08-khoang-trong.md) HT-GAP-01/02 nêu rủi ro này.
- **Severity / impact:** **High** — bỏ sót slot hoặc timeout, state demo bị ghi đè, kết quả điều phối không khớp dữ liệu thực; phương án B không xử lý khi process ngừng.
- **Mitigation đề xuất:** Đảm bảo work được ghi bền cùng thay đổi slot hoặc có reconciliation chứng minh không bỏ sót; khởi động lại claim các work due bằng điều kiện; ngăn seed cập nhật dữ liệu người dùng/offer khi vận hành; kiểm thử kill/restart tại từng ranh giới commit. Định nghĩa thời gian trễ và trách nhiệm fallback theo BR-22/24.
- **Traceability:** US-06/09/10/11; BR-01/13/20/21/22/24.
- **Human decision required:** **Có** — nguồn trigger cần quét bù, mức trễ chấp nhận, staff fallback, phạm vi dữ liệu demo/production (BR-01/22/24).
- **Status:** OPEN — phương án recovery mới là thiết kế, seed gap có bằng chứng code.

## 5. Business Risks

### SR-12 — Chọn sai candidate do priority/eligibility chưa có rule và dữ liệu

- **Scenario:** T2 chọn người theo dữ liệu chưa đủ hoặc tự dùng `appointments.created_at` làm thời gian chờ/nguồn ưu tiên; offer gửi sai người dù transaction chính xác.
- **Component/flow:** Matching Candidate selection, Waiting Request, Offer.
- **Evidence:** [BusinessRules](./BusinessRules.md) BR-02–08 đều OPEN về membership, match, ưu tiên, thời gian chờ, tie-break và nhiều slot; [current data](../../context/boi-canh-chung/04-du-lieu.md) không có priority y tế hay waiting list; [spec](../../specs/001-dynamic-appointment-waitlist/spec.md) giữ US-07 Must có điều kiện nhưng không biến workbook thành rule.
- **Severity / impact:** **High** — không công bằng, có thể bỏ qua nhu cầu lâm sàng, khó giải thích lựa chọn; mã đúng kỹ thuật vẫn cho kết quả nghiệp vụ sai.
- **Mitigation đề xuất:** Dừng đóng băng matching policy và AC cho đến khi nguồn dữ liệu, quyền xác lập ưu tiên, thứ tự/tie-break và trường hợp thiếu dữ liệu được Human/chuyên môn chốt; thiết kế kiểm thử từ AC đã duyệt.
- **Traceability:** US-01/06/07/11; BR-02–08/18/21.
- **Human decision required:** **Có** — policy matching và chủ dữ liệu ưu tiên, tie-break, không có candidate (BR-02–08).
- **Status:** OPEN — chưa có rule/AC feature.

### SR-13 — Hiểu accept là rescheduling, tạo booking nhưng bỏ lịch cũ

- **Scenario:** Patient đã có lịch, accept slot mới; hệ thống tạo lịch thứ hai trong khi patient/staff hiểu là đổi lịch. Việc tự hủy lịch cũ lại có thể làm mất lịch ngoài ý muốn.
- **Component/flow:** T3 accept, Appointment cũ/mới, UI/result.
- **Evidence:** [BusinessRules](./BusinessRules.md) BR-11/23 OPEN; [contract](../../specs/001-dynamic-appointment-waitlist/contracts/feature-interfaces.md) không coi accept mặc định là booking hay chuyển lịch; [blueprint](./04-architecture-blueprint.md) giữ lịch cũ ngoài transaction cho đến khi rule được xác nhận.
- **Severity / impact:** **High** — double booking, hủy nhầm lịch, thông tin hiển thị và kỳ vọng patient không khớp.
- **Mitigation đề xuất:** Chốt semantics và consent trước AC/API; nếu có chuyển lịch cũ, review riêng transaction, quyền và rollback; nếu không, UI/response phải diễn đạt rõ kết quả được duyệt.
- **Traceability:** US-03/04; BR-11/14/23; AC-HT-01 không giải quyết lịch cũ.
- **Human decision required:** **Có** — MVP chỉ lấp slot hay đổi appointment hiện tại, ai chấp thuận, kết quả lịch cũ (BR-11/23/24).
- **Status:** OPEN — không được suy ra rescheduling workflow từ tên feature.

### SR-14 — Không giải thích được outcome hoặc can thiệp thủ công

- **Scenario:** Candidate bị bỏ qua, offer timeout khi notification lỗi hoặc staff can thiệp; không lưu đủ dấu vết để xác minh quyết định và khắc phục, hoặc lưu quá nhiều dữ liệu nhạy cảm.
- **Component/flow:** Coordination Work, Offer history, staff intervention, audit.
- **Evidence:** [Data model](../../specs/001-dynamic-appointment-waitlist/data-model.md) mới là logical draft; [BusinessRules](./BusinessRules.md) BR-21/22/18 OPEN; [decision review](./03-architecture-decision.md) cảnh báo recovery/rollback của B còn dựa trên giả định.
- **Severity / impact:** **Medium** — khó điều tra khiếu nại và phục hồi, dễ làm sai privacy nếu log toàn bộ matching inputs.
- **Mitigation đề xuất:** Chốt mức lịch sử tối thiểu, quyền xem và retention; lưu state transition/outcome đủ để hỗ trợ recovery; kiểm thử truy vết một offer từ trigger đến kết quả mà không cần lộ dữ liệu y tế không cần thiết.
- **Traceability:** US-06/07/09/10/11; BR-17/18/21/22.
- **Human decision required:** **Có** — cần giữ dữ liệu gì, ai kiểm tra, bao lâu, staff xử lý ngoại lệ thế nào (BR-18/21/22).
- **Status:** OPEN — chưa có policy audit/retention.

## 6. Các cổng quyết định và kiểm chứng trước triển khai

1. **Chốt business policy rồi viết AC feature:** ưu tiên BR-09/10/11/13/15/17/19/20/22 cho ba tình huống bắt buộc, cùng BR-02–08/14/16/18/21/23/24 để luồng có nghĩa đầy đủ. [AcceptanceCriteria](./AcceptanceCriteria.md) hiện không cung cấp AC feature đã duyệt.
2. **Chứng minh invariant trong race:** hai accept cùng slot, accept cạnh booking thường, accept cạnh staff update, accept cạnh timeout, hai scanner, duplicate event/retry. AC-HT-01/02 phải giữ nguyên; outcome offer và response cần AC mới.
3. **Chứng minh recovery và privacy:** mất response sau commit, process chết trước/sau khi ghi work, restart với seed, notification thất bại, truy cập offer của patient khác, lỗi 500. Test cần dựa trên rule/AC được duyệt và giữ 14 test cũ theo [constraint](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md).

Các mitigation ở trên là đề xuất review, **không thay đổi** Human decision B, không phê duyệt BR/AC, không chọn API/schema/notification channel và không xác nhận readiness triển khai.
