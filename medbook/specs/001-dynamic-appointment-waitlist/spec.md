# Feature Specification: Dynamic Appointment Rescheduling & Waiting List Management

**Created:** 2026-12-03  
**Status:** Draft — phạm vi ưu tiên đã chọn; BR mới và AC mới chưa được phê duyệt.  
**Source:** Sáu file `bai-nop/day2/`, bối cảnh chung, code hiện trạng và quyết định trong hội thoại ngày 2026-12-03.

## User Scenarios & Testing

**Must Have có điều kiện:** US-01/02/03/04/06/07/09/10/11. **Should Have:** US-05/08. **Chọn cho vòng AC đầu:** US-06/07/03. Must Have là ranh giới phân tích, chưa phải lệnh triển khai: BR-01–24 vẫn `OPEN`. US-11 là story mới cho khoảng trống candidate → offer → patient; US-08 đã có mã.

| ID | Actor | User story | Ưu tiên | Rule cần chốt |
| --- | --- | --- | --- | --- |
| US-01 | Patient | Tôi muốn tham gia danh sách chờ cho nhu cầu khám để được xét khi có slot phù hợp. | Must có điều kiện | BR-02/05/16/18 |
| US-02 | Patient | Tôi muốn xem offer dành cho mình để quyết định phản hồi. | Must có điều kiện | BR-09/10/16–18 |
| US-03 | Patient | Tôi muốn chấp nhận offer dành cho mình để có cơ hội nhận lịch phù hợp. | Must có điều kiện; chọn cho AC | BR-09–11/14–16/19/20 |
| US-04 | Patient | Tôi muốn từ chối offer để không bị xem là đã nhận lịch. | Must có điều kiện | BR-09/10/12/16/20 |
| US-05 | Staff | Tôi muốn theo dõi nhu cầu đang chờ để biết ca cần điều phối. | Should | BR-02/16/18/21 |
| US-06 | Staff | Tôi muốn biết slot vừa khả dụng có cần xét điều phối để không bỏ lỡ cơ hội khám. | Must có điều kiện; chọn cho AC | BR-01/15/16/19/24 |
| US-07 | Staff | Tôi muốn xác định candidate phù hợp theo chính sách được duyệt để phân bổ nhất quán. | Must có điều kiện; chọn cho AC | BR-03–08/14/16/18 |
| US-08 | Staff | Tôi muốn theo dõi offer chờ phản hồi để biết ca cần can thiệp. | Should | BR-09/10/16/18/21 |
| US-09 | Staff | Tôi muốn offer không được phản hồi đúng hạn được xử lý để slot có thể được xét tiếp. | Must có điều kiện | BR-09/10/13/15/19/20/22 |
| US-10 | Staff | Tôi muốn cơ hội chưa được nhận được xét cho người chờ khác. | Must có điều kiện | BR-07–09/12/13/15/16/20/22 |
| US-11 | Staff | Tôi muốn offer được phát hành cho candidate đã chọn để patient có thể xem và phản hồi. | Must có điều kiện; mới | BR-09/10/16–18/20/22; Q-US-01; R-03 |

### Acceptance Criteria — Given–When–Then

[AcceptanceCriteria](../../bai-nop/day2/AcceptanceCriteria.md) xác nhận **0 AC mới được phê duyệt**; [BusinessRules](../../bai-nop/day2/BusinessRules.md) xác nhận **0 BR mới `CONFIRMED`**. Vì vậy không cấp `AC-USxx.y` giả cho US-06/07/03. Các AC sau chỉ giữ bất biến hiện trạng khi luồng mới tác động tới lịch/slot; không xác nhận policy waiting list.

| ID | Given | When | Then | Nguồn |
| --- | --- | --- | --- | --- |
| AC-HT-01 | Slot đã có appointment active. | Có yêu cầu tạo appointment active khác trên slot đó. | Không có hai appointment active cùng slot. | HT-BR-07 |
| AC-HT-02 | Slot bị khóa hoặc đã booked. | Có yêu cầu đặt lịch trên slot đó. | Không tạo appointment active mới. | HT-BR-05/06 |
| AC-HT-03 | Patient không sở hữu appointment hiện hữu. | Patient yêu cầu hủy appointment đó. | Yêu cầu bị từ chối. | HT-BR-09 |

AC mới cho ba story được chọn phải có Given/When/Then quan sát được, BR `CONFIRMED`, mã BP/BG và bằng chứng kiểm thử sau clarification. AC-HT không cấp quyền mới.

### Edge Cases cần quyết định

- Slot từ hủy, mở khóa, tạo mới, gần giờ khám, quá khứ hoặc biến động giữa offer và accept: BR-01/15/19/24; Q02/Q15.
- Không có candidate; đồng hạng; thiếu mức ưu tiên; nhiều slot cho một patient: BR-03–08/22; Q04–Q07.
- Patient có lịch khác slot nhưng cùng giờ: BR-14; Q07/Q12/Q16. Code hiện chưa chặn (HT-GAP-03).
- Decline, timeout, phản hồi lặp/muộn, hai người cùng tranh slot: BR-09–15/20; Q08–Q10/Q19.
- Không liên lạc được, notification thất bại, restart, thiếu quyền, xem offer người khác: BR-16–18/20/22; Q11/Q13/Q14/Q20/Q22.

## Requirements

### Functional Requirements

Các FR-C là **capability có điều kiện**, không phải quy tắc bắt buộc trước khi BR liên quan `CONFIRMED`.

| ID | Capability | Trace |
| --- | --- | --- |
| FR-C01 | Ghi nhận nhu cầu chờ hợp lệ và cho patient tiếp cận thông tin của mình. | US-01; BR-02/05/16/18 |
| FR-C02 | Xác định slot mới khả dụng có được xét điều phối. | US-06; BR-01/15/19/24 |
| FR-C03 | Xác định candidate theo chính sách chuyên môn được duyệt. | US-07; BR-03–08/14/18 |
| FR-C04 | Phát hành offer cho candidate được chọn và cho patient xem offer của mình. | US-11/02; BR-09/10/16–18/20 |
| FR-C05 | Xử lý accept/decline theo outcome được duyệt, kể cả phản hồi muộn và tranh slot. | US-03/04; BR-09–12/14/15/20 |
| FR-C06 | Xử lý offer không phản hồi đúng hạn và xét điều phối tiếp. | US-09/10; BR-07–10/12/13/15/19/20/22 |
| FR-C07 | Cho staff theo dõi nhu cầu chờ và offer trong giới hạn quyền được duyệt. | US-05/08; BR-02/09/10/16/18/21 |

**Ràng buộc hiện trạng:** Giữ hành vi đặt/hủy lịch và bất biến tối đa một appointment active mỗi slot (HT-BR-05–09). Không suy ra chống trùng giờ patient từ bất biến này. Giữ quyền hiện hữu của `patient`/`staff` với appointment/slot; BR-16 phải xác định quyền với waiting list/offer. Giữ tương thích 16 luồng hiện có và 14 bài kiểm thử tích hợp theo bối cảnh chung.

### Actor permissions

| Actor | Hiện trạng | Quyền mới cần chốt |
| --- | --- | --- |
| Patient | Xem, đặt, hủy appointment của mình theo HT-BR. | Tham gia/rời danh sách chờ; xem, accept, decline offer của mình: BR-02/16/18. |
| Staff | Quản lý slot/appointment theo HT-BR. | Xem danh sách chờ; xác định candidate; phát hành/theo dõi offer; can thiệp ngoại lệ: BR-16/18/21/22. |
| Doctor/Admin | Chưa là actor đăng nhập hiện hữu. | Là actor hay stakeholder: BR-16/17/23/24. |

### Quality constraints

- Không dùng ưu tiên y tế khi chưa có chính sách và thẩm quyền quyết định (BR-04/18).
- Giới hạn xem/chia sẻ thông tin cá nhân, y tế theo quyết định privacy; consent và thời hạn lưu giữ còn mở (BR-16/18/21).
- Không cấp hai appointment active cho một slot khi thao tác đồng thời; kết quả retry/gián đoạn cần chốt (HT-BR-07; BR-20/22).
- Thời hạn X, mốc bắt đầu và timezone chưa được duyệt (BR-10/19); không tự gán giá trị.
- Thông báo lỗi phải dễ hiểu, không lộ dữ liệu kỹ thuật, theo bối cảnh chung `10-nguyen-tac-va-rang-buoc.md`.

### Out of scope / chưa được duyệt

Chuyển appointment hiện hữu sang slot khác (BR-23); actor Doctor/Admin; notification qua kênh cụ thể hoặc tới doctor (BR-16/17); áp chính sách chống trùng giờ cho mọi booking cũ (BR-14); tự suy mức ưu tiên y tế; vận hành production hoặc sửa mọi gap hiện trạng (BR-24). Cần Human quyết định trước khi đưa vào scope.

### Key business concepts

**Nhu cầu chờ:** nhu cầu khám chờ xét; điều kiện hợp lệ còn mở. **Slot đủ điều kiện:** slot được phép xét điều phối, không đồng nghĩa mọi slot `available`. **Candidate:** người chờ được xét theo policy. **Offer:** cơ hội dành cho candidate, khác appointment; vòng đời còn mở. **Phản hồi:** accept, decline hoặc không phản hồi với hậu quả chưa chốt.

## Success Criteria

BG-01–04 là mục tiêu định hướng; BG-05 chỉ là đề xuất AI. Chưa có baseline/target đã duyệt. Business Owner/Operations cần xác nhận cách đo và ngưỡng cho: thời gian từ slot đủ điều kiện đến offer; tỷ lệ slot đủ điều kiện được dùng; thời gian staff cho một ca; tỷ lệ patient xem/phản hồi; tỷ lệ phân bổ đúng policy; số ca xung đột/trùng xử lý. Xem BP-05, Q17–Q18.

## Clarifications / Open Questions

**Ba câu hỏi ưu tiên:** Q01/BR-23 — rescheduling có chuyển lịch cũ không? Q06/BR-03–08 — tiêu chí candidate và đồng hạng? Q08/BR-09/10/13/19 — response window, mốc bắt đầu, timeout?

**Còn mở:** Q02/BR-01/15/24 nguồn slot; Q03/Q05/BR-02 tham gia danh sách; Q04/Q07/Q14/BR-04–08/14/18 dữ liệu và privacy; Q09/Q10/Q12/Q19/BR-11/12/20 accept/decline và lịch cũ; Q11/Q20/BR-17/22 liên lạc; Q13/BR-16 actor; Q15/BR-19 timezone; Q17/Q18/BR-21/24 release và đo lường; Q21/Q22 lịch sử và phục hồi. **US-11/Q-US-01/R-03:** ai phát hành offer, khi nào bệnh nhân nhận được và outcome nếu phát hành thất bại?

## Traceability

| BP → BG | Story | BR mới OPEN | AC mới | Review |
| --- | --- | --- | --- | --- |
| BP-01/02 → BG-02/03 | US-01/02/03/04/11 | BR-02/05/09–12/16–18/20/22 | Chưa có | R-01/03/08/09/10 |
| BP-01/04 → BG-01/02 | US-06 | BR-01/15/16/19/24 | Chưa có | R-01/02/04/07 |
| BP-01/03/04 → BG-01/04 | US-07 | BR-03–08/14/16/18 | Chưa có | R-01/02/06/16 |
| BP-01/02 → BG-01/02 | US-09/10 | BR-07–10/12/13/15/16/19/20/22 | Chưa có | R-01/14/27 |
| BP-02/05 → BG-01; BG-05 đề xuất | US-05/08 | BR-02/09/10/16/18/21 | Chưa có | R-04/18/19 |

Nguồn: [BusinessProblem](../../bai-nop/day2/BusinessProblem.md), [BusinessRules](../../bai-nop/day2/BusinessRules.md), [UserStories](../../bai-nop/day2/UserStories.md), [AcceptanceCriteria](../../bai-nop/day2/AcceptanceCriteria.md), [RequirementReview](../../bai-nop/day2/RequirementReview.md), [PrioritizedBacklog](../../bai-nop/day2/PrioritizedBacklog.md), [context](../../context/boi-canh-chung/README.md). Context/code mô tả hiện trạng, không phê duyệt policy mới.

## Assumptions

- Quyết định hội thoại chỉ chốt ba story vòng AC, US-05 là Should và cho phép story phát hành offer; không chốt BR-01–24.
- Cấp US-11 để không ghi đè US-08; owner, quyền và outcome của story mới vẫn phụ thuộc R-03 và BR liên quan.
