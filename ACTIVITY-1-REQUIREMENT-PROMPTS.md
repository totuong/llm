# Activity 1 — Bộ prompt khám phá yêu cầu cho MedBook

> Mục đích: tạo Requirement Package cho chức năng **Dynamic Appointment Rescheduling & Waiting List Management** trong WB-2. Bộ prompt này có thể chạy tuần tự trong Claude Code/Spec-Kit hoặc dùng với một AI chat khác.
>
> Sáu đầu ra chính:
>
> - `BusinessProblem.md`
> - `BusinessRules.md`
> - `UserStories.md`
> - `AcceptanceCriteria.md`
> - `RequirementReview.md`
> - `PrioritizedBacklog.md`

## 1. Cách dùng và nguyên tắc bắt buộc

Chạy các prompt theo đúng thứ tự. Sau mỗi bước, Human phải review và xác nhận output trước khi đưa sang bước tiếp theo. AI được quyền phân tích, đề xuất cấu trúc, đặt câu hỏi và chỉ ra rủi ro; Human là người xác nhận business intent, trả lời câu hỏi mở và quyết định ưu tiên.

### Thứ tự thực hiện

```text
Đọc context → BusinessProblem → Human checkpoint
→ BusinessRules / clarification → Human checkpoint
→ UserStories → Human checkpoint
→ AcceptanceCriteria → Human checkpoint
→ RequirementReview → xử lý finding → Human checkpoint
→ PrioritizedBacklog → Human phê duyệt MVP
→ chạy Spec-Kit specify để đồng bộ thành spec.md (tùy chọn nhưng khuyến nghị)
```

### Nguồn sự thật phải đọc trước khi chạy prompt

AI phải đọc toàn bộ các nguồn sau, không chỉ file yêu cầu mới:

1. `context/yeu-cau-chuc-nang-moi.md`
2. `context/boi-canh-chung/README.md`
3. `context/boi-canh-chung/01-pham-vi-va-boi-canh.md`
4. `context/boi-canh-chung/02-quy-tac-nghiep-vu.md`
5. `context/boi-canh-chung/03-user-story-va-tieu-chi.md`
6. `context/boi-canh-chung/04-du-lieu.md`
7. `context/boi-canh-chung/05-api.md`
8. `context/boi-canh-chung/06-thanh-phan-va-luong.md`
9. `context/boi-canh-chung/07-phi-chuc-nang-va-cau-hinh.md`
10. `context/boi-canh-chung/08-khoang-trong.md`
11. `context/boi-canh-chung/09-truy-vet.md`
12. `context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md`
13. `README.md`, `doc/prod.md`, `doc/data-model.md`, `doc/backend-flows.md`, `doc/cicd.md`, toàn bộ `doc/adr/`, `package.json`, `src/`, `public/` và `tests/` trong project `medbook`.

### Quy tắc chống hallucination

- Phân biệt rõ ba loại thông tin: `Đã xác nhận`, `Quan sát hiện trạng`, `Cần xác nhận`.
- Không coi một hành vi đang có trong code là business rule có chủ ý nếu `08-khoang-trong.md` đánh dấu đó là gap/lỗi/thiếu sót.
- Không coi mô tả trong phần “Hiện trạng hệ thống” của workbook là bằng chứng mạnh hơn code và `context/boi-canh-chung/`. Nếu mâu thuẫn, ghi cả hai và gắn `[CONFLICT — HUMAN CONFIRMATION REQUIRED]`.
- Không tự bịa thời gian phản hồi, mức ưu tiên, thuật toán xếp hạng, kênh thông báo, timezone, quyền của Doctor/Admin, SLA, chỉ số thành công hoặc policy privacy.
- Không đề xuất API, bảng dữ liệu, component hay giải pháp kỹ thuật trong `BusinessProblem.md`, trừ khi cần nêu giới hạn hiện tại để giải thích problem.
- Không thay đổi code trong Activity 1. Chỉ tạo/cập nhật sáu file tài liệu nói trên và các file clarification được Human cho phép.
- Mọi business rule phải có mã ổn định, nguồn quyết định, actor chịu trách nhiệm và trạng thái. Quy tắc chưa được chốt phải giữ nguyên là `OPEN`, không được viết như quyết định cuối.
- Không dùng `Admin` hoặc `Doctor` như actor có thể thao tác nếu context hiện tại chưa chứng minh họ có account/permission. Có thể ghi đây là stakeholder hoặc actor đề xuất đang cần xác nhận.
- Giữ nguyên các ràng buộc: không phá 16 API hiện có; chỉ có Patient/Staff trong code; bác sĩ hiện là dữ liệu không đăng nhập; không thêm runtime dependency; dữ liệu nhạy cảm và quyền sở hữu phải được xem xét.

### Quy ước mã

| Loại | Mã đề xuất | Ví dụ |
| --- | --- | --- |
| Business problem / goal | `BP-*`, `BG-*` | `BP-01`, `BG-01` |
| Business rule mới | `BR-*` | `BR-01` |
| User story mới | `US-*` | `US-01` |
| Acceptance criterion | `AC-*.*` | `AC-01.1` |
| Requirement review finding | `R-*` | `R-01` |
| Backlog item | giữ nguyên `US-*` | `US-01` |

Không tái sử dụng mã `HT-BR`, `HT-US`, `HT-AC`, `HT-GAP`: các mã `HT-*` thuộc hiện trạng MedBook.

## 2. Prompt 0 — Khởi tạo context và workspace

Chạy prompt này trước khi sinh tài liệu. Nếu dùng Claude Code đã cài Spec-Kit, chạy trong thư mục `medbook`.

```text
Bạn là Senior Business Analyst làm việc theo Human-in-the-loop cho Activity 1 của WB-2.

Đọc toàn bộ project hiện tại, không giới hạn ở file context/yeu-cau-chuc-nang-moi.md. Bắt buộc đọc:
- context/boi-canh-chung/README.md và 01 đến 10;
- README.md, doc/prod.md, doc/data-model.md, doc/backend-flows.md, doc/cicd.md, doc/adr/*;
- package.json, src/**, public/** và tests/**.

Tạo một bản Working Context trong câu trả lời, chưa ghi file, gồm:
1. Bằng chứng hiện trạng: actor, use case, business rule HT-BR, entity, API, service, flow và test liên quan.
2. Các điểm workbook mô tả khác với hệ thống thật; phân loại Confirmed / Observed / Gap / Conflict.
3. Những thông tin từ yêu cầu waiting list có thể dùng ngay.
4. Những thông tin bắt buộc phải hỏi Human trước khi chốt requirement.
5. Danh sách file nguồn và mã/section dùng làm bằng chứng cho từng kết luận.

Không sinh user story, acceptance criteria, kiến trúc hoặc code ở bước này. Nếu không tìm thấy bằng chứng, ghi [CẦN XÁC NHẬN], không suy đoán.
```

Human kiểm tra: AI có nhận ra HT-GAP-03, HT-GAP-21, HT-GAP-23 và việc hệ thống chưa có notification/waiting list/rescheduling không? Nếu không, dừng và chạy lại với context đầy đủ hơn.

## 3. Prompt 1 — Tạo `BusinessProblem.md`

Prompt này tương ứng Bước 1 “Build Business Context” trong workbook.

```text
Bạn là Senior Business Analyst. Hãy xây dựng Business Context và Business Problem Canvas cho chức năng:
Dynamic Appointment Rescheduling & Waiting List Management của MedBook.

Đọc và đối chiếu toàn bộ context hiện trạng cùng Working Context trước đó. Ghi kết quả vào file BusinessProblem.md.

Phạm vi nội dung bắt buộc:
1. Executive summary.
2. Current-state business process: luồng tìm bác sĩ → xem slot → đặt → xác nhận → hủy; mô tả riêng điểm slot trở nên available và việc nhân viên hiện phải xử lý thủ công.
3. Business Problem, có mã BP-*.
4. Pain Points, tách theo Patient, Medical Staff và các stakeholder bị ảnh hưởng khác.
5. Business Goals, có mã BG-*.
6. Stakeholders và mối quan tâm/trách nhiệm của từng bên.
7. Expected Business Value.
8. In Scope cho release đang phân tích.
9. Out of Scope.
10. Constraints: ràng buộc nghiệp vụ đã biết, ràng buộc hiện trạng MedBook, backward compatibility, quyền truy cập, privacy, timezone và giới hạn dữ liệu.
11. Success Criteria ở mức business outcome; chỉ dùng chỉ số có căn cứ. Chỉ số chưa có baseline/target phải ghi [CẦN XÁC NHẬN], không tự đặt số.
12. Assumptions, Open Questions và Conflicts.
13. Evidence map: mỗi kết luận quan trọng trỏ tới file/section hoặc mã HT-*.
14. Human Approval Checklist.

Phân biệt rõ:
- hiện trạng thật của code/context;
- yêu cầu/goal mới từ business;
- giả định do AI suy ra;
- quyết định cần Human/Medical Staff/Operations xác nhận.

Không sinh User Stories, Business Rules mới, Acceptance Criteria, API, database schema hay kiến trúc. Không biến “đổi lịch”, Admin, Doctor notification trong workbook thành chức năng đã tồn tại nếu context/code không chứng minh. Chỗ mâu thuẫn phải ghi cả hai phía và đánh dấu [CONFLICT — HUMAN CONFIRMATION REQUIRED].

Định dạng Markdown rõ ràng, dùng bảng khi phù hợp. File phải tự đọc được và đủ làm input cho bước clarification.
```

Human checkpoint cho `BusinessProblem.md`:

- Vấn đề có mô tả đúng nguyên nhân và tác động, không nhảy sang giải pháp không?
- In Scope/Out of Scope có tách rõ waiting list, offer, rescheduling, notification và chức năng hiện có không?
- Có nhầm “hệ thống đang có” với “hệ thống cần xây” không?
- Business goal và success criteria có thể đo được hoặc đã gắn `[CẦN XÁC NHẬN]` không?
- Stakeholder nào chịu trách nhiệm trả lời từng câu hỏi mở?

## 4. Prompt 2 — Tạo `BusinessRules.md` và Requirement Clarification Log

Workbook yêu cầu clarification trước User Stories nhưng danh sách output của Activity 1 không có file riêng cho log. Vì vậy lưu log ngay trong `BusinessRules.md`, kèm trạng thái từng rule. Đây là bước quyết định nghiệp vụ, không được chạy “một phát” mà bỏ qua Human.

```text
Bạn là Senior Business Analyst và Requirement Engineer. Dựa trên BusinessProblem.md, toàn bộ current-system context và yêu cầu waiting list, hãy tạo BusinessRules.md.

Mục tiêu:
1. Tách các luật hiện có của MedBook khỏi luật mới cần chốt cho waiting list/rescheduling.
2. Phát hiện mọi Information Gap cần Human trả lời trước khi viết User Stories/AC.
3. Không tự quyết business rule chưa có nguồn.

File phải có các phần:

A. Existing Rules được kế thừa
- Bảng: ID HT-BR, nội dung, nguồn file/section, trạng thái Confirmed/Observed/Gap, ảnh hưởng tới chức năng mới.
- Chỉ đưa vào “Confirmed” các luật có căn cứ trong context hiện trạng. Ví dụ cần kiểm tra: một slot tối đa một appointment active; hủy lịch trả slot về available; quyền hủy của patient/staff; booked → confirmed; cancelled là trạng thái cuối; chỉ có patient/staff; doctor không login.

B. Proposed New Rules cần xác nhận
- Mỗi dòng có: BR-ID, rule statement, actor/owner, trigger, input, expected outcome, rationale, source/decision owner, status OPEN/PROPOSED/CONFIRMED/REJECTED, impacted US/AC.
- Bao phủ tối thiểu: điều kiện kích hoạt khi slot available; cách xác định candidate; priority y tế; thời gian chờ; phù hợp chuyên khoa/bác sĩ; nhiều candidate đồng hạng; nhiều slot cùng available; offer lifecycle; response window; accept/decline/no response; conflict lịch; slot không còn available; patient có appointment trùng giờ; retry/duplicate offer; notification channel; quyền staff/patient; privacy; timezone; audit/history; failure handling.

C. Requirement Clarification Log
- Bảng cột: Q-ID | Information Gap | Câu hỏi | Vì sao quan trọng | Stakeholder xác nhận | Answer/Decision | Status | Tác động nếu chưa trả lời.
- Có ít nhất các nhóm câu hỏi nêu trên và bổ sung câu hỏi từ chính context.
- Câu trả lời mẫu trong workbook chỉ là đề xuất, không được tự coi là quyết định của nhóm.

D. Rule decision register
- Tóm tắt chỉ các rule Human đã xác nhận; rule OPEN không được dùng làm nền tảng cho AC bắt buộc.

E. Human Approval Checklist.

Đặc biệt kiểm tra các conflict sau:
- workbook nói có đổi lịch/thông báo/Admin/Doctor, nhưng current context nói chưa có; không tự resolve;
- HT-GAP-03 cho thấy hệ thống hiện chưa chặn bệnh nhân có hai lịch trùng giờ: đây là luật mới nếu nhóm muốn áp dụng, không được ghi như luật cũ;
- HT-GAP-23 về UTC và giờ địa phương ảnh hưởng trực tiếp tới response window/lead time;
- hệ thống hiện chưa có notification, background job hoặc waiting-list entity.

Không tạo API, schema, component hoặc code. Nếu một câu hỏi cần quyết định kiến trúc thì vẫn ghi ở đây dưới dạng requirement question, chưa chọn giải pháp.
```

Human checkpoint: điền Answer/Decision cho mọi câu hỏi cần cho MVP. Nếu chưa thể trả lời, giữ `OPEN` và loại các rule phụ thuộc nó khỏi AC/Must Have.

## 5. Prompt 3 — Tạo `UserStories.md`

Theo workbook, AI đề xuất backlog theo actor; Human phê duyệt trước khi viết AC. Vì hệ thống thật chỉ có Patient và Staff, prompt dưới đây yêu cầu phân biệt actor đang có với stakeholder/actor cần xác nhận.

```text
Bạn là Senior Business Analyst. Dựa trên BusinessProblem.md và BusinessRules.md đã được Human review, hãy tạo UserStories.md cho Dynamic Appointment Rescheduling & Waiting List Management.

Yêu cầu:
1. Chỉ dùng rule có trạng thái CONFIRMED làm ràng buộc cứng. Rule PROPOSED/OPEN phải gắn [DEPENDS ON OPEN RULE].
2. Nhóm theo actor. Phân biệt:
   - Patient: actor hiện có;
   - Medical Staff: actor hiện có;
   - Doctor và System Administrator: chỉ dùng như actor nếu BusinessRules đã xác nhận; nếu chưa, ghi là stakeholder/actor proposed và tạo Open Question.
3. Mỗi story đúng mẫu: “Là [actor], tôi muốn [business capability], để [business value].”
4. Mỗi story chỉ có một mục tiêu, có thể phát triển và kiểm thử độc lập, không mô tả API/database/UI cụ thể.
5. Bao phủ tối thiểu các capability có căn cứ: tham gia/điều phối waiting list; xác định candidate; nhận/xem offer; accept/decline; xử lý timeout; staff theo dõi/điều phối; xử lý slot available; conflict và thông báo nếu đã được xác nhận.
6. Không tạo story cho chức năng ngoài phạm vi hoặc chưa được Human quyết định.
7. Với mỗi story ghi: US-ID, actor, statement, business value, dependency/rule, assumptions/open questions, out of scope, và đề xuất MVP scope (chỉ là đề xuất, chưa phải quyết định).
8. Tạo traceability sơ bộ: US → BP/BG → BR → current capability/API hoặc gap.
9. Nêu các story trùng lặp/đang cần tách và lý do.
10. Ghi Human Approval Checklist.

Không viết Acceptance Criteria chi tiết ở bước này. Không chốt priority cuối cùng. Không tự tạo quyền của Admin/Doctor hoặc kênh thông báo.
```

Human checkpoint cho `UserStories.md`:

- Actor có đúng permission hiện có không?
- Story có mô tả outcome nghiệp vụ thay vì solution không?
- Có story nào gộp matching, offer, notification và booking thành một story quá lớn không?
- Mỗi story có dependency tới rule đã xác nhận không?
- Chọn 03 story quan trọng nhất để viết Acceptance Criteria theo workbook; ghi rõ lý do lựa chọn trong file.

## 6. Prompt 4 — Tạo `AcceptanceCriteria.md`

Workbook yêu cầu chọn 03 User Stories quan trọng nhất. Prompt này tạo AC cho đúng ba story đã được Human chọn, đồng thời ghi phần coverage cho những story còn lại để tránh mất traceability.

```text
Bạn là Senior Business Analyst chuyên về testable requirements. Dựa trên UserStories.md và chỉ các Business Rules có trạng thái CONFIRMED trong BusinessRules.md, hãy tạo AcceptanceCriteria.md.

Phạm vi:
- Viết đầy đủ AC Given–When–Then cho 03 User Stories đã được Human đánh dấu là selected.
- Với User Stories chưa được chọn, tạo bảng coverage ngắn: US-ID | cần AC ở phase nào | lý do chưa viết trong Activity 1 | dependency/open question.

Mỗi AC phải có:
- AC-ID dạng AC-USxx.y;
- User Story ID;
- Scenario name;
- Type: Happy Path / Alternative / Exception / Timeout / Conflict / Invalid Data / Authorization / Privacy;
- Given, When, Then cụ thể và quan sát/kiểm thử được;
- Business Rule IDs;
- Business Goal/Problem IDs;
- Assumption/Open Question;
- Testability note và expected evidence.

Bắt buộc kiểm tra các tình huống workbook yêu cầu nếu phù hợp với story/rule đã xác nhận:
1. happy path;
2. ít nhất một alternative;
3. ít nhất một exception;
4. patient decline;
5. patient không phản hồi trong response window;
6. slot không còn available;
7. patient có conflict lịch hoặc hai người cùng nhận cùng slot;
8. dữ liệu/đầu vào không hợp lệ;
9. thiếu quyền hoặc truy cập offer của người khác;
10. notification/failure nếu notification đã nằm trong scope.

Quy tắc chất lượng:
- Không dùng “nhanh”, “phù hợp”, “đầy đủ”, “kịp thời” nếu chưa có cách đo hoặc decision.
- Không tự đặt X phút, thứ tự ưu tiên, SLA, timezone hoặc thông báo.
- Không mô tả implementation như bảng/endpoint/queue trong Then; chỉ mô tả observable business outcome.
- Nếu AC phụ thuộc rule OPEN, ghi [OPEN QUESTION] và không trình bày như acceptance đã được phê duyệt.
- Mỗi AC phải trace được ít nhất tới một US và một BR hoặc phải ghi rõ là kiểm tra constraint/quality.

Cuối file tạo:
1. AC coverage matrix: BP/BG → US → BR → AC.
2. Ambiguity/contradiction list.
3. Human Approval Checklist.
```

Human checkpoint: loại bỏ AC không test được, không quan sát được, trùng nhau hoặc chứa business rule chưa chốt. Nếu không thể viết AC do thiếu quyết định, quay lại `BusinessRules.md` và cập nhật log trước.

## 7. Prompt 5 — Tạo `RequirementReview.md`

Đây là bước review độc lập tương ứng “Requirement Review và Gap Analysis” trong workbook. AI không được tự sửa requirement trong cùng lượt review.

```text
Bạn là Senior Business Analyst kiêm Independent Requirement Reviewer. Review độc lập toàn bộ Requirement Package gồm:
- BusinessProblem.md;
- BusinessRules.md;
- UserStories.md;
- AcceptanceCriteria.md;
- current-system context và source code MedBook.

Ghi kết quả vào RequirementReview.md. Không tự sửa Business Rules, User Stories hoặc Acceptance Criteria trong lượt này.

Kiểm tra tối thiểu:
1. Missing requirements: mục tiêu, actor, flow, permission, conflict, timeout, notification, privacy, reliability, auditability, observability và success measurement.
2. Ambiguous requirements: từ ngữ không đo được, thời gian X, “phù hợp nhất”, “sớm”, “đầy đủ”, timezone, ownership.
3. Conflicting requirements: workbook vs code/context; BR với nhau; US với AC; existing behavior với proposed behavior.
4. Duplicate/overlapping User Stories.
5. Unconfirmed assumptions/open questions được dùng sai như decision.
6. Edge cases: empty queue, all decline, timeout, slot reopened/created, slot past/near start, duplicate offers, simultaneous accept, patient conflict, invalid patient/slot, notification failure, restart/retry.
7. Compatibility với 16 existing endpoints, hai role hiện có, 6 bảng, service/repository boundaries và known gaps HT-GAP.
8. Security/privacy/fairness: quyền sở hữu offer, không lộ thông tin bệnh nhân, dữ liệu y tế/priority, chống giả mạo demo auth trong phạm vi bài tập, fairness của ranking.
9. Quality: mỗi AC độc lập, testable, traceable; mỗi BR có source/owner; không có requirement không có actor/outcome.
10. MVP readiness và dependency để chuyển sang Architecture Design.

Mỗi finding có bảng:
R-ID | Type | Severity (Critical/High/Medium/Low) | Evidence/file/section | Problem | Impact | Question or recommended resolution | Human decision required? | Affected BP/BG/BR/US/AC | Status.

Phân biệt “recommendation” với “decision”. Không tự chọn đáp án cho Human. Cuối file có:
- Critical/High gate;
- traceability gaps;
- unresolved decision register;
- checklist sẵn sàng chuyển sang architecture.
```

Sau khi Human quyết định, chạy prompt sửa tài liệu:

```text
Dựa trên RequirementReview.md, chỉ cập nhật các finding đã được Human đánh dấu ACCEPTED/DECIDED. Cập nhật đúng file nguồn (BusinessProblem.md, BusinessRules.md, UserStories.md hoặc AcceptanceCriteria.md), giữ nguyên mã hiện có, không xóa lịch sử quyết định và không thêm rule ngoài quyết định của Human.

Sau khi sửa, cập nhật RequirementReview.md với cột Resolution, Evidence và Status = RESOLVED/PARTIALLY RESOLVED/OPEN. Nếu một finding Critical/High chưa có quyết định, không đánh dấu resolved.
```

## 8. Prompt 6 — Tạo `PrioritizedBacklog.md`

AI chỉ đề xuất MoSCoW; Human quyết định cuối cùng. Không để AI tự biến “Must Have” thành phạm vi chính thức.

```text
Bạn là Senior Business Analyst hỗ trợ prioritization. Dựa trên Requirement Package đã được Human review và các finding Critical/High đã xử lý trong RequirementReview.md, hãy tạo PrioritizedBacklog.md.

Với mỗi US trong UserStories.md, lập bảng:
US-ID | Actor | Capability | AI đề xuất MoSCoW | Human decision | Business value | Dependency | Risk if omitted | Existing capability/API reusable | Estimated requirement complexity (S/M/L, không phải effort code) | Rationale | Related AC | Open decision.

Đánh giá AI dựa trên:
- mức đóng góp cho Business Goal;
- cần thiết cho happy path end-to-end của MVP;
- mức giảm pain point;
- dependency giữa các story;
- rủi ro nếu không làm;
- compatibility và khả năng tận dụng hệ thống hiện có;
- rủi ro privacy/security/reliability/fairness;
- complexity và khả năng kiểm thử.

Không dùng complexity để tự động hạ priority. Không chọn một technology hoặc kiến trúc. Không tự xác nhận stakeholder decision.

File phải có:
1. MoSCoW backlog.
2. MVP boundary: các US Must Have và dependency bắt buộc.
3. Explicit Won’t Have (Current Release), chỉ những mục Human đã đồng ý hoãn.
4. Dependency graph hoặc bảng dependency.
5. Priority disagreements: nơi AI đề xuất khác Human.
6. Traceability: US → BG/BP → BR → AC → Review finding.
7. Human Priority Approval Checklist và quyết định phạm vi MVP.
```

## 9. Prompt cuối — kiểm tra Requirement Package và chuẩn bị cho Spec-Kit

Chạy sau khi sáu file đã được Human duyệt.

```text
Hãy thực hiện final consistency check cho sáu file:
BusinessProblem.md, BusinessRules.md, UserStories.md, AcceptanceCriteria.md, RequirementReview.md, PrioritizedBacklog.md.

Không đổi nội dung nếu chưa có quyết định Human. Báo cáo:
1. Mã nào bị trùng hoặc bị mất.
2. Business Rule nào chưa có source/owner/status.
3. User Story nào không trace được tới Business Goal hoặc rule.
4. Acceptance Criterion nào không trace được tới User Story.
5. Must Have nào chưa có AC hoặc còn phụ thuộc Open Question.
6. Open Question nào đang bị dùng như fact.
7. Conflict nào còn tồn tại.
8. Những điểm chưa đủ để chuyển sang Architecture Design.

Chỉ kết luận READY FOR SPEC-KIT khi không còn Critical/High unresolved, mọi quyết định cần cho MVP đã được Human xác nhận, và bảng traceability không có khoảng trống không giải thích được.
```

### Đồng bộ sang Spec-Kit sau Activity 1

Nếu Spec-Kit đã được khởi tạo trong `medbook`, dùng lệnh dưới đây sau khi sáu file đã được duyệt:

```text
/speckit-specify

Hãy tạo hoặc cập nhật đặc tả cho Dynamic Appointment Rescheduling & Waiting List Management từ sáu tài liệu Activity 1:
BusinessProblem.md, BusinessRules.md, UserStories.md, AcceptanceCriteria.md, RequirementReview.md, PrioritizedBacklog.md.

Đọc lại current-system context trong context/boi-canh-chung/ trước khi viết. Giữ nguyên mã BP/BG/BR/US/AC. Chỉ đưa Business Rules và Acceptance Criteria có trạng thái CONFIRMED/APPROVED vào normative requirements. Các mục OPEN/PROPOSED phải nằm trong Clarifications/Open Questions, không được biến thành yêu cầu bắt buộc.

Tạo spec.md theo format Spec-Kit với:
- Problem/goal và scope;
- actors và permissions;
- functional requirements truy vết về BR/US/AC;
- acceptance scenarios Given–When–Then;
- edge cases;
- non-functional/security/privacy/reliability constraints đã được xác nhận;
- assumptions/open questions;
- explicit out-of-scope;
- traceability summary.

Không thiết kế kiến trúc, không tạo plan, không tạo code, không sửa 16 existing API và không tự giải quyết câu hỏi mở. Nếu nội dung sáu file mâu thuẫn, dừng và liệt kê câu hỏi cho Human.
```

Sau đó, nếu Spec-Kit yêu cầu làm rõ:

```text
/speckit-clarify

Chỉ hỏi các điểm còn thiếu có thể làm thay đổi scope, business rule, actor permission hoặc acceptance criteria. Với mỗi câu hỏi, trỏ về mã BR/US/AC và RequirementReview finding liên quan. Không tự trả lời; sau khi Human trả lời, cập nhật BusinessRules.md và spec.md đồng thời giữ lịch sử quyết định.
```

## 10. Definition of Done cho Activity 1

- [ ] `BusinessProblem.md` mô tả đúng current state, business problem, goal, stakeholder, scope, constraint và success criteria.
- [ ] `BusinessRules.md` tách existing rules với new rules; mọi rule có mã, source/decision owner và status.
- [ ] Requirement Clarification Log đã có answer/decision cho mọi câu hỏi cần để chạy MVP hoặc ghi rõ `OPEN`.
- [ ] `UserStories.md` có actor, capability, value, dependency và traceability; không gộp nhiều mục tiêu vào một story.
- [ ] `AcceptanceCriteria.md` viết cho 03 story đã chọn, có happy/alternative/exception/timeout/conflict phù hợp và Given–When–Then kiểm thử được.
- [ ] `RequirementReview.md` đã phát hiện missing/ambiguous/conflicting/overlap/edge case/security/privacy/fairness và không còn Critical/High chưa có quyết định.
- [ ] `PrioritizedBacklog.md` có AI recommendation và Human decision riêng; MVP boundary được Human phê duyệt.
- [ ] Không có tài liệu nào biến HT-GAP hoặc mô tả workbook chưa kiểm chứng thành sự thật hiện trạng.
- [ ] Mọi điểm cần chuyển sang thiết kế có traceability từ `BP/BG → BR → US → AC → priority`.
- [ ] Sáu file đã được Human ký duyệt trước khi chạy `/speckit-plan` hoặc bắt đầu thiết kế kiến trúc.

