# MedBook — Đề xuất ưu tiên User Stories theo MoSCoW

**Chức năng:** Dynamic Appointment Rescheduling & Waiting List Management  
**Trạng thái:** DRAFT — đề xuất của BA, **không phải quyết định ưu tiên hoặc phạm vi MVP của Human**  
**Ngày lập:** 2026-12-03 · **Giai đoạn:** WB-2, Activity 1

## 1. Căn cứ và cách đọc

Đánh giá mười story trong [UserStories.md](UserStories.md) theo business value, mức cần cho luồng slot trống→candidate→offer→phản hồi, dependency, rủi ro nếu bỏ, khả năng tận dụng chức năng hiện có và **độ phức tạp yêu cầu** S/M/L (không phải effort lập trình). BP/BG lấy từ [BusinessProblem.md](BusinessProblem.md); BR và Q từ [BusinessRules.md](BusinessRules.md); tình trạng AC từ [AcceptanceCriteria.md](AcceptanceCriteria.md); gate/rủi ro từ [RequirementReview.md](RequirementReview.md). API hiện hữu đối chiếu theo [05 — API](context/boi-canh-chung/05-api.md), không được hiểu là đã có waiting list hoặc offer.

**MoSCoW trong file này chỉ là giả thuyết để Human chọn:** `Must` = nếu capability đó được duyệt vào release nhằm khép luồng điều phối ứng viên, việc bỏ nó làm hỏng luồng cốt lõi; `Should` = có giá trị vận hành lớn nhưng có thể cân nhắc một quy trình thay thế **nếu Human chấp thuận**; `Could` = tăng tiện ích, chưa chứng minh cần cho happy path; `Won't (current release)` chỉ được ghi khi Human đồng ý hoãn. Không có story nào hiện được **Human quyết định** là Must/Should/Could/Won't. Cột Human decision để mở có chủ ý. BR-01–24 mới vẫn `OPEN`, chưa có ba US Human-selected, 0 AC được duyệt, và gate [RequirementReview §3](RequirementReview.md) đang FAIL. Do đó **không dùng cột AI Must làm scope chính thức hoặc lệnh triển khai**.

Mọi đánh giá tái sử dụng là **khả năng tham chiếu một phần**, không phải cam kết không cần thành phần mới. Complexity phản ánh số quyết định, ngoại lệ và mức khó kiểm chứng của yêu cầu; không quy đổi thành ngày công. Không hạ priority tự động vì complexity cao.

## 2. MoSCoW backlog — đề xuất AI, chưa duyệt

| US-ID | Actor | Capability | AI đề xuất MoSCoW | Human decision | Business value | Dependency | Risk if omitted | Existing capability/API reusable | Estimated requirement complexity | Rationale | Related AC | Open decision |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| US-01 | Patient | Tham gia danh sách chờ | **Must (đề xuất, có điều kiện)** | [CHƯA QUYẾT ĐỊNH] | Tạo nguồn nhu cầu để lấp slot; BG-02/03. | BR-02/05/16/18 `OPEN`; trước US-07; Q03/Q05/Q14. | Không có tập người chờ để chọn, trừ khi Human duyệt nguồn danh sách thay thế. | HT-API-04 định danh demo; HT-API-13 xem lịch của mình, **không** có waiting list. | M | Cần đầu vào cho matching; ai ghi nhận, consent và quyền chưa chốt. | Chưa có; [AC §4](AcceptanceCriteria.md) | R-01/03/09; Q05/Q14; Human xác nhận patient tự tham gia hay staff ghi nhận. |
| US-02 | Patient | Xem đề xuất dành cho mình | **Must (đề xuất, có điều kiện)** | [CHƯA QUYẾT ĐỊNH] | Cho phép patient cân nhắc cơ hội; BG-03. | BR-09/10/16–18 `OPEN`; sau US-07 và **bước phát hành/chuyển offer còn thiếu**; trước US-03/04. | Không có điểm patient biết đề xuất để phản hồi; có thể cần kênh khác nếu Human chọn. | HT-API-13 chỉ xem appointment, không xem offer. | M | Cần cho luồng phản hồi, nhưng không tự bao gồm gửi notification. | Chưa có; [AC §4](AcceptanceCriteria.md) | R-03/10; Q-US-01/Q11: offer đến patient bằng cách nào? |
| US-03 | Patient | Chấp nhận đề xuất | **Must (đề xuất, có điều kiện)** | [CHƯA QUYẾT ĐỊNH] | Chuyển cơ hội sang kết quả đặt/nhận lịch theo policy; BG-02/03. | BR-09–11/14–16/19/20 `OPEN`; cần US-02 và bước offer còn thiếu; tranh slot/lịch cũ Q09/Q12. | Không có cách hoàn tất cơ hội khám qua offer; slot có thể tiếp tục trống. | HT-API-12 có booking slot available/HT-BR-05–07, **không** xử lý accept offer. | L | Kết quả accept, slot reservation, conflict và lịch cũ đều có thể đổi phạm vi; complexity cao không làm mất giá trị. | Chưa có; BA đề cử vào 03 AC, Human chưa chọn. | R-02/08/16; Q01/Q09/Q12/Q19: accept nghĩa gì? |
| US-04 | Patient | Từ chối đề xuất | **Must (đề xuất, có điều kiện)** | [CHƯA QUYẾT ĐỊNH] | Tôn trọng phản hồi, mở đường cho người khác; BG-01/03. | BR-09/10/12/16/20 `OPEN`; cần US-02, trước US-10. | Bắt patient chờ hết hạn dù đã từ chối; kéo dài điều phối, trừ khi Human cho phép xử lý thủ công. | Không có hành vi/API decline hiện hữu; HT-BR-03 chỉ xác nhận actor. | S | Một mục tiêu rõ, nhưng hậu quả decline/offer muộn vẫn cần policy. | Chưa có; [AC §4](AcceptanceCriteria.md) | R-01/14; Q08/Q10/Q19: decline có giữ vị trí chờ không? |
| US-05 | Medical Staff | Theo dõi nhu cầu đang chờ | **Should (đề xuất)** | [CHƯA QUYẾT ĐỊNH] | Giảm rà soát thủ công, hỗ trợ xử lý ngoại lệ; BG-01, BG-05* . | BR-02/16/18/21 `OPEN`; cần dữ liệu chờ từ US-01 hoặc nguồn được duyệt. | Staff ít khả năng nhận biết nhu cầu/điểm nghẽn; mức cần thiết tùy mô hình tự động-vs-thủ công. | HT-API-14 xem appointment theo ngày, không xem waiting list. | M | Có giá trị vận hành; Human cần xác nhận staff có phải theo dõi từng ca hay chỉ ngoại lệ. | Chưa có; [AC §4](AcceptanceCriteria.md) | R-04/09/18/19; Q03/Q13/Q21. |
| US-06 | Medical Staff | Xem xét slot newly available để điều phối | **Must (đề xuất, có điều kiện)** | [CHƯA QUYẾT ĐỊNH] | Nối slot trống với nhu cầu chờ; BG-01/02. | BR-01/15/16/19/24 `OPEN`; trước US-07; Q02/Q15. | Không có trigger/điều kiện chọn slot, luồng điều phối không bắt đầu. | HT-API-09/10/11 quản lý slot; HT-API-16 hủy trả slot available; chưa có waiting-list trigger. | M | Là điểm đầu của flow; không đồng nhất `available` với đủ điều kiện. | Chưa có; BA đề cử vào 03 AC, Human chưa chọn. | R-02/04/07/15; Q02/Q15/Q18: nguồn slot nào? |
| US-07 | Medical Staff | Xác định candidate theo chính sách được duyệt | **Must (đề xuất, có điều kiện)** | [CHƯA QUYẾT ĐỊNH] | Giảm dò tìm từng người và hỗ trợ phân bổ nhất quán; BG-01/04. | BR-03–08/14/16/18 `OPEN`; cần US-01/06 và policy/dữ liệu y tế; trước bước offer. | Không có người để mời hoặc lựa chọn tùy ý, thiếu căn cứ fairness. | HT-API-06 có bác sĩ/chuyên khoa; không có priority hoặc thời điểm tham gia waiting list. | L | Là lõi giá trị business nhưng chính sách/nguồn dữ liệu và thẩm quyền y tế chưa có. | Chưa có; BA đề cử vào 03 AC, Human chưa chọn. | R-02/06/26; Q04–Q07/Q14: tiêu chí và owner? |
| US-08 | Medical Staff | Theo dõi offer đang chờ phản hồi | **Should (đề xuất)** | [CHƯA QUYẾT ĐỊNH] | Nhận biết ca đang đợi và cần can thiệp; BG-01, BG-05* . | BR-09/10/16/18/21 `OPEN`; cần offer lifecycle và quyền staff; liên quan US-09/10. | Dễ bỏ sót offer treo/lỗi, đặc biệt khi vận hành thủ công; mức rủi ro phụ thuộc reliability đã duyệt. | HT-API-14 là appointment list, không có offer list. | M | Hỗ trợ theo dõi ngoại lệ; không tự giả định staff phải xử lý mọi offer. | Chưa có; [AC §4](AcceptanceCriteria.md) | R-04/18/19/27; Q08/Q13/Q21/Q22. |
| US-09 | Medical Staff | Xử lý offer quá hạn | **Must (đề xuất, có điều kiện)** | [CHƯA QUYẾT ĐỊNH] | Không để slot mắc kẹt khi không phản hồi; BG-01/02. | BR-09/10/13/15/19/20/22 `OPEN`; cần US-02 và offer được phát hành; trước US-10 nếu timeout. | Offer treo tới giờ khám, mất cơ hội phân bổ tiếp, trừ khi Human chấp nhận fallback thủ công. | Không có timeout/offer workflow hiện hữu; thời gian slot hiện có không có timezone. | M | Yêu cầu thô nêu rõ no-response; X, timezone và outcome vẫn chưa định. | Chưa có; [AC §4](AcceptanceCriteria.md) | R-07/14/27; Q08/Q15/Q22. |
| US-10 | Medical Staff | Điều phối tiếp khi offer không thành | **Must (đề xuất, có điều kiện)** | [CHƯA QUYẾT ĐỊNH] | Giảm bỏ trống slot sau decline/timeout; BG-01/02. | BR-07–09/12/13/15/16/20/22 `OPEN`; sau US-04 hoặc US-09; dùng candidate policy của US-07. | Không có chuyển người tiếp theo, mục tiêu điều phối linh hoạt không khép kín. | HT-API-12 booking trực tiếp, không có bước chọn tiếp. | M | Là nhánh chính sau offer không thành; không gộp decline/timeout/matching thành một story. | Chưa có; [AC §4](AcceptanceCriteria.md) | R-04/14/27; Q06/Q09/Q10/Q20/Q22. |

\* BG-05 ở [BusinessProblem §5](BusinessProblem.md) là mục tiêu **AI đề xuất**, chưa được Business Owner duyệt. “Must” ở cột AI không phải `CONFIRMED` của BR, không phải Must Have chính thức. Các US còn `[DEPENDS ON OPEN RULE]` theo [UserStories.md](UserStories.md). Không có cơ sở để cho US nào vào `Won't` một cách chính thức.

## 3. MVP boundary — ranh giới đề xuất, chưa phê duyệt

**Lựa chọn backlog theo ủy quyền người dùng (2026-12-03), có điều kiện:** Must Have ứng viên gồm US-01/02/03/04/05/06/07/09/10 **và capability phát hành offer đang thiếu story/US-ID**; US-08 là Should Have. Đây là ranh giới phân tích MVP, chưa phải scope sẵn sàng triển khai vì BR-* còn `OPEN` và R-03 chưa xử lý. US-06/07/03 được chọn cho vòng AC, không phải ba story duy nhất của MVP.

**Điều chỉnh khác đề xuất AI tại §2:** nâng US-05 từ Should lên Must ứng viên vì staff cần nhìn thấy nhu cầu đang chờ để kiểm tra đầu vào và xử lý ngoại lệ trong quy trình hiện còn thủ công. Quyết định này được đưa ra theo ủy quyền người dùng trong hội thoại, **không** phải bằng chứng về một quyết định Human đã diễn ra trước đó; ô Human decision lịch sử tại §2 chưa được cập nhật thành phê duyệt nghiệp vụ.

**Ứng viên Must (AI):** US-01/02/03/04/06/07/09/10. **Ứng viên Should (AI):** US-05/08. Không có ứng viên Could trong mười story hiện có: mỗi story đều góp trực tiếp cho flow hoặc kiểm soát vận hành; điều này **không** có nghĩa không thể giảm scope. Human có thể chọn một quy trình vận hành khác, tách story hoặc hoãn tính năng — khi đó cần sửa dependency/priority tương ứng.

**Điều kiện bắt buộc trước khi gọi đây là MVP thực:** (1) Human chốt release target và BR mới liên quan; (2) giải quyết **gap candidate→offer→patient** tại Q-US-01 / R-03, chưa có US-ID; (3) xác nhận owner và quyền của Patient/Staff, hoặc mô hình thay thế; (4) định nghĩa accept/decline/timeout/slot race và ngoại lệ đủ để AC kiểm thử được; (5) xử lý các finding Critical/High trong [RequirementReview §3](RequirementReview.md) theo quyết định Human. Nếu một dependency chưa có, “Must” không thể vận hành như một lát cắt end-to-end chỉ bằng các US hiện tại.

Ba story US-06/07/03 trong [UserStories §6](UserStories.md) chỉ là **đề cử để viết AC** nhằm bộc lộ quyết định khó, **không** phải ba story duy nhất của MVP hoặc ba story đã được Human selected. [AcceptanceCriteria §1](AcceptanceCriteria.md) xác nhận chưa có AC được duyệt.

## 4. Explicit Won’t Have (Current Release)

**Không có mục nào được ghi `Won’t Have (Current Release)`: chưa tìm thấy Human decision đồng ý hoãn trong package.** Các nội dung dưới đây chỉ là *chưa được xác nhận trong scope*, **không phải Won’t**: đổi appointment hiện có, Doctor/System Administrator thành actor, notification tới bác sĩ hoặc SMS/email thật, production auth, audit pháp lý và sửa toàn bộ gap hiện trạng. Nguồn: [BusinessProblem §9](BusinessProblem.md), [BusinessRules §B/C](BusinessRules.md), [UserStories §4](UserStories.md), [RequirementReview R-05/R-10/R-25](RequirementReview.md). Nếu Human quyết định hoãn, điền mục, lý do, người/ngày/nguồn ở phiên bản sau; không chuyển từ “OPEN” sang “Won’t” bằng suy luận.

## 5. Dependency graph (business, không phải kiến trúc)

| Nút/đường phụ thuộc | Điều kiện cần | Trạng thái / hệ quả |
| --- | --- | --- |
| Nguồn nhu cầu chờ → US-01 → US-07 | BR-02/05/16/18, Q03/Q05/Q14 | US-01 là phương án tự tham gia; Human có thể chọn staff ghi nhận hoặc nguồn khác, phải phản ánh lại story. |
| Slot hợp lệ → US-06 → US-07 | BR-01/15/19, Q02/Q15 | US-07 chỉ có nghĩa khi slot đủ điều kiện theo policy. |
| US-07 → **bước phát hành/chuyển offer còn thiếu** → US-02 | BR-09/17/18/22, Q08/Q11/Q20; R-03 | **Gap chặn end-to-end:** chưa có US-ID, kênh và owner chưa chốt. Không coi US-02 là đã phát hành offer. |
| US-02 → US-03 **hoặc** US-04 | BR-10–12/16/20, Q08/Q09/Q12/Q19 | Accept và decline là hai outcome riêng; accept không tự hứa đã booking. |
| Offer không được phản hồi → US-09 → US-10 | BR-10/13/19/22, Q08/Q10/Q15/Q22 | Timeout phải có deadline/ngữ nghĩa thời gian đã duyệt trước khi chuyển tiếp. |
| US-04 → US-10 → US-07 (candidate tiếp) | BR-07/12/13/20/22, Q06/Q10/Q19 | Chỉ lặp khi slot còn đủ điều kiện và policy cho phép; dừng/hết người vẫn OPEN. |
| US-05/08 hỗ trợ US-01–10 | BR-16/18/21/22, Q13/Q14/Q21/Q22 | Theo dõi/ngoại lệ có thể thành Must nếu Operations xác nhận không có cách an toàn khác. |

Các mũi tên biểu thị tiền điều kiện nghiệp vụ, không chỉ thứ tự triển khai. Không tự chọn công nghệ, queue, background job, kênh gửi hoặc schema. Chỉ mục unique hiện hữu bảo vệ **một appointment active trên một slot**, không quyết định offer winner hoặc patient overlap; xem [HT-BR-07/08](context/boi-canh-chung/02-quy-tac-nghiep-vu.md), [HT-GAP-03/10](context/boi-canh-chung/08-khoang-trong.md).

## 6. Priority disagreements và điểm Human cần xem xét

**Chưa có bất đồng AI–Human có thể ghi nhận**, vì cột Human decision chưa có giá trị. Bảng dưới là điểm có khả năng thay đổi đề xuất, không phải quyết định đã xảy ra.

| Điểm cần thảo luận | AI đang giả định khi đề xuất | Human cần quyết định / hệ quả ưu tiên |
| --- | --- | --- |
| US-01 — Patient tự tham gia | Cần nguồn dữ liệu chờ và patient có thể tự ghi nhận nhu cầu. | Nếu staff ghi nhận từ danh sách thủ công, US-01 phải chỉnh actor/capability hoặc hoãn; US-07 vẫn cần nguồn chờ. Q03/Q05, R-03/R-04. |
| US-02 — Xem offer | Patient cần biết offer trước khi trả lời; chưa chọn kênh. | Nếu quy trình dùng staff gọi điện, quyền/kênh/outcome khác; không tự coi offer đã được giao. Q11/Q20, R-03/R-10. |
| US-03 — Accept | Accept được xem là điểm tạo giá trị, nhưng có thể chỉ là ý định. | Human chốt có booking/giữ slot hay không, lịch cũ và tranh slot; complexity/MVP có thể đổi lớn. Q01/Q09/Q12, R-08/R-16. |
| US-04/09/10 — Nhánh không thành | AI coi decline và timeout là một phần flow chính vì yêu cầu thô nêu chuyển người tiếp. | Human xác nhận cho phép fallback thủ công/giới hạn xử lý tự động đến đâu; nếu hoãn, BG-01/02 phải điều chỉnh. Q08/Q10/Q22, R-14/R-27. |
| US-05/08 — Staff theo dõi | AI để Should khi chưa rõ staff can thiệp hay giám sát. | Nếu staff chịu trách nhiệm exception/safety, có thể phải nâng; nếu tự động hoàn toàn và có cách theo dõi khác, có thể hạ/hoãn. Q03/Q13/Q21, R-04/R-19. |
| US-06/07 — Eligibility/matching | AI xem đây là lõi; chưa có chính sách y tế/fairness/timezone. | Không coi complexity L của US-07 là lý do tự hạ priority; Human cần quyết định policy hoặc thu hẹp release. Q02/Q04–Q07/Q15, R-06/R-07. |

## 7. Traceability — US → BG/BP → BR → AC → review

BR-* trong bảng đều `OPEN`; HT-BR là constraint hiện trạng. `AC —` nghĩa là chưa có AC-ID/Given–When–Then, **không** phải đã được phủ bằng test cũ. R-ID trong [RequirementReview §2](RequirementReview.md) đều `OPEN`.

| US | BG/BP | BR mới / HT-BR hiện hữu | AC | Review finding chính |
| --- | --- | --- | --- | --- |
| US-01 | BG-02/03; BP-01/02/03 | BR-02/05/16/18; HT-BR-03 | — | R-01/03/09/20 |
| US-02 | BG-03; BP-01/02 | BR-09/10/16–18; HT-BR-03/11 | — | R-03/09/10/25 |
| US-03 | BG-02/03; BP-01/04 | BR-09–11/14–16/19/20; HT-BR-05–07 | — | R-02/08/16/27 |
| US-04 | BG-01/03; BP-02 | BR-09/10/12/16/20; HT-BR-03 | — | R-14/19/27 |
| US-05 | BG-01/05*; BP-02/05 | BR-02/16/18/21; HT-BR-03/11 | — | R-04/09/18/19 |
| US-06 | BG-01/02; BP-01/04 | BR-01/15/16/19/24; HT-BR-05/07/09/14–16 | — | R-02/07/12/15 |
| US-07 | BG-01/04; BP-01/03/04 | BR-03–08/14/16/18; HT-BR-07/13 | — | R-02/06/16/26 |
| US-08 | BG-01/05*; BP-02/05 | BR-09/10/16/18/21; HT-BR-11 | — | R-04/18/19/27 |
| US-09 | BG-01/02; BP-01/02 | BR-09/10/13/15/19/20/22; HT-BR-05/07 | — | R-07/14/27 |
| US-10 | BG-01/02; BP-01/02 | BR-07–09/12/13/15/16/20/22; HT-BR-05/07/16 | — | R-03/14/19/27 |

\* BG-05 chưa được Business Owner duyệt. Tất cả các mức MoSCoW ở §2 có cùng dependency gate R-01/R-02: chưa có BR mới `CONFIRMED`, 03 US Human-selected hoặc AC cho feature mới. Khi Human quyết định một rule/story khác đi, cần cập nhật cả bảng này và dependency, **không** tự coi nhãn cũ vẫn đúng.

## 8. Human Priority Approval Checklist & MVP decision

- [ ] Business Owner xác nhận release target, business goal và các finding Critical/High đã có quyết định xử lý; không dùng bảng AI để vượt gate [RequirementReview §3](RequirementReview.md).
- [ ] Chốt owner/permission/nguồn dữ liệu cho US-01/02/05/08 và trách nhiệm tự động-vs-staff cho US-06/07/09/10.
- [ ] Giải quyết bước **candidate→offer→patient** còn thiếu US-ID trước khi chấp nhận bất kỳ tập Must nào là end-to-end.
- [ ] Chốt rule liên quan slot, ưu tiên y tế/fairness, X/timezone, accept/decline/timeout, patient conflict, notification/privacy và restart/retry; cập nhật [BusinessRules.md](BusinessRules.md) bằng nguồn quyết định.
- [ ] Duyệt hoặc đổi MoSCoW **từng US-ID**, ghi lý do nếu khác đề xuất; không tự chuyển `OPEN` thành `Won't` hoặc `Must` chính thức.
- [ ] Nếu Human đồng ý hoãn mục nào, ghi rõ `Won't Have (Current Release)` với người/ngày/nguồn và ảnh hưởng tới BG/BP; hiện không có mục như vậy.
- [ ] Duyệt lại dependency/complexity sau scope decision; tách **requirement complexity** khỏi effort kỹ thuật và không hạ priority chỉ vì độ phức tạp cao.
- [ ] Xác nhận đúng 03 story viết AC theo workbook; lựa chọn này khác tập Must của MVP. Chỉ sau khi BR liên quan `CONFIRMED` mới viết AC có thể kiểm thử.
- [ ] Chốt MVP boundary, phép đo outcome và bằng chứng phê duyệt; còn Critical/High OPEN thì trạng thái vẫn DRAFT.

| Quyết định Human | Giá trị hiện tại |
| --- | --- |
| Người duyệt / vai trò / ngày / nguồn | [CẦN XÁC NHẬN] |
| MoSCoW cuối cùng theo từng US | [CHƯA QUYẾT ĐỊNH] |
| US-ID trong MVP chính thức | [CHƯA QUYẾT ĐỊNH] |
| Explicit Won't Have (Current Release) | Chưa có quyết định hoãn |
| Ba US-ID được chọn cho vòng AC | US-06/07/03 — theo ủy quyền người dùng, 2026-12-03; chưa duyệt BR/AC |
| Gate RequirementReview | FAIL — R-01/R-02 và các High liên quan còn OPEN |

**Kết luận:** Đây là đề xuất sắp thứ tự thảo luận, không phải quyền chốt scope hoặc bắt đầu Architecture Design. Human cần lựa chọn policy, xử lý gap flow và ghi quyết định vào requirement package trước khi MoSCoW có hiệu lực.
