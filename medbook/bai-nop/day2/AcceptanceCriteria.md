# MedBook — Acceptance Criteria: readiness & coverage

**Chức năng:** Dynamic Appointment Rescheduling & Waiting List Management  
**Trạng thái:** BLOCKED FOR APPROVED AC — đã chọn US-06/07/03 theo ủy quyền; chưa có BR-* mới `CONFIRMED`  
**Ngày lập:** 2026-12-03 · **Phiên bản:** 0.1 · **Giai đoạn:** WB-2, Activity 1

Tài liệu này ghi chính xác mức sẵn sàng để viết Acceptance Criteria (AC), độ phủ dự kiến và những quyết định còn thiếu. **Không có AC-ID hoặc Given–When–Then nào được phê duyệt trong phiên bản này.** Ghi AC cho chức năng waiting list lúc này sẽ phải tự định nghĩa điều kiện/kết quả nghiệp vụ chưa được Human quyết định, trái với yêu cầu chỉ dùng rule `CONFIRMED`. Đây là bản kiểm soát đầu vào cho clarification, không phải bộ AC hoàn chỉnh.

Nguồn đối chiếu: [UserStories.md](UserStories.md) §2/§6/§7; [BusinessRules.md](BusinessRules.md) §A–E; [BusinessProblem.md](BusinessProblem.md) §3/§5/§8/§12; [02 — quy tắc hiện trạng](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [yêu cầu thô](context/yeu-cau-chuc-nang-moi.md). HT-BR-01–16 được `Confirmed` **về hành vi hệ thống hiện tại**; chúng không định nghĩa waiting list, offer hoặc matching. BR-01–24 đều `OPEN` trong [decision register](BusinessRules.md), không có quyết định Human/ngày/nguồn được ghi. [UserStories.md](UserStories.md) đề cử US-06/07/03 cho vòng AC, nhưng ô “Ba US-ID được Human chọn” vẫn `[CẦN XÁC NHẬN]` — **đề cử không phải selected**. Câu khẳng định tài liệu đã được Human review trong yêu cầu chưa kèm quyết định cụ thể vào các file nguồn.

## 1. Điều kiện để viết AC cho đúng 03 selected stories

**Cập nhật lựa chọn (theo ủy quyền người dùng, 2026-12-03):** US-06, US-07, US-03 đã được chọn cho vòng AC. Điều kiện BR-* `CONFIRMED` vẫn **chưa đạt**; các dòng dưới đây phản ánh trạng thái trước lựa chọn và cần đọc cùng cập nhật này. Chưa có AC được phê duyệt.

**Minh họa cho US-03 — [OPEN QUESTION, không phải AC đã duyệt]:** Given bệnh nhân xem một offer dành cho mình và slot liên quan còn `available`; When bệnh nhân chấp nhận offer; Then bệnh nhân nhận kết quả phản hồi rõ ràng và không có hai appointment active trên cùng slot. HT-BR-07 chỉ bảo vệ ràng buộc cùng slot; BR-09/10/11/15/20 vẫn `OPEN`, nên chưa thể xác định accept có nghĩa là ghi nhận ý định, giữ slot hay tạo lịch. Không cấp AC-ID cho minh họa này.

| Điều kiện | Bằng chứng hiện có | Trạng thái |
| --- | --- | --- |
| Ba US-ID được chọn cho vòng AC | US-06/07/03 được chọn theo ủy quyền trong hội thoại ngày 2026-12-03; xem [UserStories §6](UserStories.md). | **ĐÃ CHỌN để chuẩn bị AC**; không tương đương BR được duyệt. |
| Các BR-* điều khiển outcome của ba story được `CONFIRMED` | [BusinessRules §D](BusinessRules.md): không có BR-* mới `CONFIRMED`; Q01–Q22 chưa có Answer/Decision. | **OPEN** — không được biến BR ứng viên thành Given/Then bắt buộc. |
| Ranh giới release và actor permission được duyệt | [BusinessProblem §8](BusinessProblem.md) là scope ứng viên; BR-16/24 `OPEN`. | **OPEN** — không suy ra quyền waiting list từ quyền appointment cũ. |
| Có expected outcome quan sát được cho Happy/Alternative/Exception | Điều kiện eligibility, candidate, accept, timeout, conflict chưa định nghĩa. | **OPEN** — không thể viết Then có thể kiểm thử mà không bịa chính sách. |

**Quyết định biên tập:** Không cấp mã `AC-USxx.y` rỗng, không viết “Given/When/Then” giả rồi gắn `[OPEN QUESTION]` để trông như AC đã tồn tại. Chỉ sau khi biết đúng ba US-ID và BR liên quan `CONFIRMED`, mỗi AC sẽ có AC-ID, US-ID, tên scenario, type, Given/When/Then, BR-ID, BP/BG, assumption/open question, testability note và expected evidence như yêu cầu. Nếu Human quyết định không xác nhận một BR, story phụ thuộc phải được sửa, hoãn hoặc loại; không cố viết AC thay quyết định đó.

## 2. Coverage của User Stories chưa được chọn

Do **chưa có US nào được Human đánh dấu selected**, bảng dưới bao phủ cả mười story và không tự phân loại ba đề cử là “đã chọn”. “Phase” là thời điểm *đề xuất* để viết AC sau khi điều kiện mở được đóng, không phải quyết định release.

| US-ID | Cần AC ở phase nào | Lý do chưa viết trong Activity 1 | Dependency/open question |
| --- | --- | --- | --- |
| US-01 | Sau duyệt scope waiting list/participation | Chưa có quyền và điều kiện tham gia được duyệt. | BR-02/05/16/18; Q03/Q05/Q14/Q18 |
| US-02 | Sau duyệt offer lifecycle và quyền xem | Chưa rõ offer được phát hành/được xem khi nào, dữ liệu nào được hiển thị. | BR-09/10/16–18; Q08/Q11/Q13/Q14; Q-US-01 |
| US-03 | Có thể thuộc vòng AC đầu **nếu Human chọn** | BA đề cử, chưa selected; accept là ý định, giữ slot hay booking chưa chốt. | BR-09–11/14–16/19/20; Q01/Q07–Q09/Q12/Q15/Q19 |
| US-04 | Sau duyệt decline và offer lifecycle | Hậu quả decline, phản hồi muộn và trạng thái chờ chưa quyết định. | BR-09/10/12/16/20; Q08/Q10/Q19 |
| US-05 | Sau duyệt quyền staff và dữ liệu danh sách | Quyền xem waiting list và giới hạn privacy chưa quyết định. | BR-02/16/18/21; Q03/Q05/Q13/Q14/Q21 |
| US-06 | Có thể thuộc vòng AC đầu **nếu Human chọn** | BA đề cử, chưa selected; nguồn slot/điều kiện đủ để điều phối còn mở. | BR-01/15/16/19/24; Q02/Q09/Q15/Q18 |
| US-07 | Có thể thuộc vòng AC đầu **nếu Human chọn** | BA đề cử, chưa selected; chính sách matching, mức ưu tiên và tie-break chưa duyệt. | BR-03–08/14/16/18; Q04–Q07/Q09/Q14 |
| US-08 | Sau duyệt offer lifecycle/quyền staff | Trạng thái offer và quyền theo dõi chưa xác định. | BR-09/10/16/18/21; Q08/Q10/Q13/Q14/Q21 |
| US-09 | Sau duyệt response window/timeout | Chưa có X, mốc bắt đầu, timezone hoặc hậu quả hết hạn. | BR-09/10/13/15/19/20/22; Q08–Q10/Q15/Q19/Q22 |
| US-10 | Sau duyệt xử lý decline/timeout và chọn tiếp | Khi nào chuyển người, khi nào dừng và ai can thiệp chưa quyết định. | BR-07–09/12/13/15/16/20/22; Q06/Q09/Q10/Q13/Q19/Q20/Q22 |

## 3. Scenario coverage cần kiểm tra sau quyết định

Bảng này là **inventory kiểm tra**, không phải AC, không có Given/When/Then hay expected result được ngụy tạo. “Chưa chốt” nghĩa là scenario có thể phù hợp nhưng chưa có rule hoặc selected story đủ để viết kết quả kiểm thử. Nhóm type dùng đúng taxonomy yêu cầu: Happy Path, Alternative, Exception, Timeout, Conflict, Invalid Data, Authorization, Privacy.

| Tình huống workbook/yêu cầu | US ứng viên / type dự kiến | Điều kiện còn thiếu hoặc cách xử lý |
| --- | --- | --- |
| 1. Happy path | US-06/07/03 — Happy Path | Cần selected US và BR-01/03–07/09–11 `CONFIRMED`; chưa biết slot/candidate/accept hợp lệ nghĩa gì. |
| 2. Alternative | US-06 (nguồn slot khác), US-07 (đồng hạng/thiếu dữ liệu), US-03 (patient có lịch cũ) — Alternative | BR-01/07/11/23 `OPEN`; không mặc định cách xử lý nào. |
| 3. Exception | US-06 (slot không đủ điều kiện), US-07 (không có candidate), US-03 (offer không còn hiệu lực) — Exception | BR-01/07/09/15 `OPEN`; chưa có outcome được duyệt. |
| 4. Patient decline | US-04/10 — Alternative hoặc Exception tùy chính sách | US-04/10 chưa selected; BR-12 `OPEN`; không ghép decline thành AC của US-03 nếu làm khác mục tiêu story. |
| 5. Không phản hồi trong window | US-09/10 — Timeout | US-09/10 chưa selected; BR-10/13/19 `OPEN`; không đặt X hoặc timezone. |
| 6. Slot không còn available | US-03/06 — Conflict hoặc Exception | HT-BR-05/07 xác nhận booking cũ không dùng slot booked; **hậu quả với offer mới** thuộc BR-15/20 `OPEN`. Không dùng kết quả booking cũ để giả lập accept offer. |
| 7. Patient conflict lịch / hai người cùng nhận một slot | US-03/07 — Conflict | HT-BR-07 xác nhận một slot tối đa một appointment active; HT-GAP-03 chưa chặn patient có hai lịch khác slot. BR-08/14/20 `OPEN`, chưa có rule offer winner/overlap. |
| 8. Dữ liệu/đầu vào không hợp lệ | US-01/03/07 — Invalid Data | Tiêu chuẩn dữ liệu chờ, mức ưu tiên và phản hồi hợp lệ chưa được duyệt: BR-02/04/06/09/11/18 `OPEN`. Không tự đặt validation. |
| 9. Thiếu quyền / truy cập offer người khác | US-02/03/05 — Authorization/Privacy | HT-BR-03/11 chỉ xác nhận appointment hiện có; BR-16/18 `OPEN` cho waiting list/offer. Không tự áp quyền cũ lên tài nguyên mới. |
| 10. Notification/failure | Chưa có US-ID; Q-US-01/05 — Exception/Privacy | BR-17/18/22 `OPEN`, notification chưa được chốt trong scope; không tạo AC về kênh, người nhận hoặc retry. |

Sau khi có ba US-ID selected, chỉ các scenario thuộc mục tiêu của ba story đó và BR `CONFIRMED` mới được chuyển thành AC. Các trường hợp còn lại giữ coverage ở đây hoặc chuyển sang phase được Human quyết định; không kéo story chưa chọn vào ba story để “đủ số scenario”.

## 4. AC coverage matrix — BP/BG → US → BR → AC

`—` nghĩa là **chưa có AC hợp lệ**, không phải đã đạt coverage. Mã HT-BR ở cột rule là constraint hiện hữu, không thay cho BR mới cần xác nhận.

| BP/BG | US | BR mới cần chốt; constraint hiện hữu | AC hiện tại |
| --- | --- | --- | --- |
| BP-01/02 → BG-02/03 | US-01 | BR-02/05/16/18 `OPEN`; HT-BR-03 | — |
| BP-01/02 → BG-03 | US-02 | BR-09/10/16–18 `OPEN`; HT-BR-03/11 | — |
| BP-01/04 → BG-02/03 | US-03 | BR-09–11/14–16/19/20 `OPEN`; HT-BR-05–07 | — |
| BP-02 → BG-01/03 | US-04 | BR-09/10/12/16/20 `OPEN`; HT-BR-03 | — |
| BP-02/05 → BG-01/05* | US-05 | BR-02/16/18/21 `OPEN`; HT-BR-03/11 | — |
| BP-01/04 → BG-01/02 | US-06 | BR-01/15/16/19/24 `OPEN`; HT-BR-05/07/09/14–16 | — |
| BP-01/03/04 → BG-01/04 | US-07 | BR-03–08/14/16/18 `OPEN`; HT-BR-07/13 | — |
| BP-02/05 → BG-01/05* | US-08 | BR-09/10/16/18/21 `OPEN`; HT-BR-11 | — |
| BP-01/02 → BG-01/02 | US-09 | BR-09/10/13/15/19/20/22 `OPEN`; HT-BR-05/07 | — |
| BP-01/02 → BG-01/02 | US-10 | BR-07–09/12/13/15/16/20/22 `OPEN`; HT-BR-05/07/16 | — |

\* BG-05 ở [BusinessProblem §5](BusinessProblem.md) là đề xuất BA, chưa được Business Owner duyệt.

## 5. Ambiguity/contradiction list

| Mã | Mô tả và hai phía nếu có | Quyết định/ảnh hưởng AC |
| --- | --- | --- |
| AM-01 | [UserStories §6](UserStories.md) **đề cử** US-06/07/03; [UserStories §7](UserStories.md) ghi ba story Human chọn `[CẦN XÁC NHẬN]`. | Cần đúng ba US-ID selected, người/ngày/nguồn. Không được tự nâng đề cử thành lựa chọn. |
| AM-02 | [BusinessRules §A](BusinessRules.md) xác nhận HT-BR hiện trạng, nhưng [BusinessRules §B/D](BusinessRules.md) ghi toàn bộ BR mới `OPEN`. | Không có rule để định nghĩa expected outcome của waiting list/offer/matching; quay lại clarification trước AC. |
| AM-03 | Yêu cầu đầu vào muốn “bệnh nhân phù hợp nhất”, nhưng BR-04–07 chưa quyết định ưu tiên, thời gian chờ, chuyên khoa/bác sĩ hay tie-break. | Không thể viết Then kiểm thử được cho US-07; Q04–Q07. |
| AM-04 | Yêu cầu nói phản hồi trong X phút và chuyển tiếp khi không phản hồi; BR-09/10/12/13/19 chưa chốt X, mốc tính, timezone hay hậu quả. | Không thể viết Timeout/decline AC; Q08/Q10/Q15. |
| AM-05 | HT-BR-05/07 bảo vệ appointment trên một slot; workbook mô tả tránh lịch patient trùng giờ, nhưng HT-GAP-03 cho thấy chưa có kiểm tra đó. `[CONFLICT — HUMAN CONFIRMATION REQUIRED]` | Không tự tuyên bố patient-conflict bị chặn; BR-14/20, Q07/Q09/Q12/Q16/Q19. |
| AM-06 | Workbook mô tả đổi lịch/Admin/Doctor notification như hiện hữu; code/context không có các chức năng/actor này. `[CONFLICT — HUMAN CONFIRMATION REQUIRED]` | Chưa có story/AC cho Doctor/Admin, rescheduling hoặc notification; BR-16/17/23/24, Q01/Q11/Q13/Q18. |
| AM-07 | Patient có thể hủy lịch confirmed trong code và [data-model §5.1](doc/data-model.md); HT-GAP-19 lại gọi ý định chưa rõ. `[CONFLICT — HUMAN CONFIRMATION REQUIRED]` | Chưa chốt trigger điều phối sau hủy confirmed; BR-01, Q02/Q12. |
| AM-08 | HT-BR-12 lọc theo ngày từ hôm nay, chưa loại giờ đã qua trong ngày; timezone của slot/response window chưa định nghĩa (HT-GAP-04/23). | Chưa có điều kiện thời gian quan sát được cho AC; BR-19, Q15. |
| AM-09 | US-02 chỉ nói **xem** offer; Q-US-01 của [UserStories §4](UserStories.md) chưa quyết định hình thành/chuyển offer. | Không thể giả định notification hay offer delivery đã được duyệt; BR-09/17, Q11/Q20. |

## 6. Human Approval Checklist

- [ ] Xác nhận đúng ba US-ID selected trong [UserStories.md](UserStories.md), có người chọn/ngày/bằng chứng; BA đề cử US-06/07/03 chưa phải quyết định.
- [ ] Ghi Answer/Decision và đổi status cho BR-* cần thiết trong [BusinessRules.md](BusinessRules.md); mọi rule dùng làm Then bắt buộc phải `CONFIRMED` với owner/nguồn/ngày/scope.
- [ ] Xác nhận quyền actor mới, ranh giới release, nguồn slot, candidate policy, offer lifecycle, accept/decline/timeout và timezone trước khi viết AC liên quan.
- [ ] Quyết định conflict lịch patient/slot, dữ liệu không hợp lệ, privacy và notification có thuộc đúng ba story/scope đã chọn không.
- [ ] Giữ riêng scenario thuộc US-04/09/10 hoặc story chưa chọn; không gộp để tạo ảo giác ba story có đủ mọi tình huống workbook.
- [ ] Khi đủ điều kiện, viết AC Given–When–Then có AC-ID `AC-USxx.y`, US-ID, scenario/type, BR, BP/BG, câu hỏi còn mở nếu có, ghi chú testability và bằng chứng mong đợi; loại AC không quan sát/kiểm thử được.
- [ ] Đối chiếu coverage matrix và ambiguity list; không đánh dấu hoàn tất khi cột AC còn `—` hoặc điều kiện áp dụng còn `OPEN`.

| Thông tin quyết định | Giá trị hiện tại |
| --- | --- |
| Ba US-ID Human selected | [CẦN XÁC NHẬN] |
| BR-* mới `CONFIRMED` | Chưa có |
| Người/ngày/bằng chứng duyệt | [CẦN XÁC NHẬN] |
| Số AC được phép coi là approved | 0 |

**Kết luận:** Acceptance Criteria cho waiting list chưa thể được viết trung thực theo điều kiện “chỉ rule `CONFIRMED`” và “đúng 03 story Human selected”. File này giữ coverage và quyết định còn mở để có thể viết AC ngay sau khi nguồn được cập nhật, không thay Human ra quyết định.
