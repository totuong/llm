# Activity 2 — Hướng dẫn tạo Architecture Blueprint cho MedBook cùng AI và Spec-Kit

Tài liệu này tiếp nối [Activity 1](./ACTIVITY-1-REQUIREMENT-PROMPTS.md) và dùng cách chạy lệnh, đọc kết quả, phản hồi AI như [hướng dẫn đầy đủ](./HUONG-DAN-DAY-DU.md). **Không dùng lại quy trình viết Requirement Package của Activity 1 để thay cho thiết kế kiến trúc.** Sản phẩm cuối là một Architecture Blueprint có quyết định được Human phê duyệt, ba góc nhìn thiết kế và hai lượt review.

> **Quy ước lệnh:** hướng dẫn này dùng `/speckit-specify`, `/speckit-clarify`, `/speckit-plan` theo Spec-Kit v0.16.2 trong hướng dẫn mẫu. Nếu giao diện của bạn hiển thị tên lệnh khác, dùng lệnh tương ứng. Các prompt không có dấu `/` là cuộc trò chuyện bình thường với AI. Chạy Claude Code từ thư mục `medbook/`, nơi có `context/` và `bai-nop/`.

## 0. Đầu vào và cổng bắt đầu

Đọc sáu file trong `bai-nop/day2/`: `BusinessProblem.md`, `BusinessRules.md`, `UserStories.md`, `AcceptanceCriteria.md`, `RequirementReview.md`, `PrioritizedBacklog.md`. Đọc `context/yeu-cau-chuc-nang-moi.md` và `context/boi-canh-chung/`, đặc biệt `04-du-lieu.md`, `05-api.md`, `06-thanh-phan-va-luong.md`, `08-khoang-trong.md`, `10-nguyen-tac-va-rang-buoc.md`. Đối chiếu code `src/`, `server.js` và tài liệu `doc/` khi AI tuyên bố một thành phần/API đã tồn tại.

**Human checkpoint:** sáu file Activity 1 đã được duyệt; các finding Critical/High ảnh hưởng MVP đã có quyết định; Must Have, Business Rules và AC dùng cho thiết kế có trạng thái xác nhận. Nếu còn câu hỏi mở có thể đổi luồng, quyền hoặc dữ liệu, giải quyết với stakeholder trước khi chọn kiến trúc. AI không được biến mục `OPEN` thành yêu cầu đã chốt.

Trong MedBook hiện tại, chỉ có role `patient` và `staff`; bác sĩ là dữ liệu, chưa có tài khoản. Chưa có waiting list, offer, notification, đổi lịch độc lập. Đề bài workbook có chỗ mô tả khác hiện trạng; dùng bằng chứng code/context và ghi mâu thuẫn để Human quyết định. Không xem các khoảng trống `HT-GAP` là business rule mong muốn.

Nếu chưa khởi tạo Spec-Kit, làm mục 0.2 trong [hướng dẫn đầy đủ](./HUONG-DAN-DAY-DU.md). Mở Claude Code tại `medbook/` và kiểm tra lệnh `/speckit-*` xuất hiện. Giữ một thư mục feature `specs/NNN-.../` xuyên suốt; thay đường dẫn mẫu bên dưới bằng thư mục thực tế do Spec-Kit tạo.

## 1. Đồng bộ Requirement Package bằng `/speckit-specify`

**Mục đích:** tạo `spec.md` làm nguồn yêu cầu cho `/speckit-plan`. Đây là bước nối Activity 1 sang Activity 2, chưa thiết kế kiến trúc.

```text
/speckit-specify

Tạo hoặc cập nhật spec cho Dynamic Appointment Rescheduling & Waiting List Management
từ sáu file trong bai-nop/day2/: BusinessProblem.md, BusinessRules.md,
UserStories.md, AcceptanceCriteria.md, RequirementReview.md, PrioritizedBacklog.md.
Đọc context/boi-canh-chung/ và code liên quan để phân biệt hiện trạng với đề bài.
Giữ mã BP/BG/BR/US/AC và phạm vi Must Have đã được Human xác nhận.
Chỉ biến các quyết định CONFIRMED/APPROVED thành yêu cầu bắt buộc; đưa OPEN/PROPOSED
vào Clarifications/Open Questions. Có user stories, functional requirements,
AC Given–When–Then, edge cases, quyền actor, quality constraints, out-of-scope,
traceability. Không thiết kế API, schema, component, kiến trúc hoặc viết code.
Nếu sáu file mâu thuẫn, nêu mã và nguồn để tôi quyết định trước khi tiếp tục.
```

**Đầu ra:** `specs/NNN-.../spec.md` và checklist yêu cầu do lệnh tạo. **Human làm:** đọc diff, kiểm tra mọi yêu cầu Must Have truy được về tài liệu Activity 1; AI không tự thêm quyền Admin/Doctor, kênh thông báo, thời hạn phản hồi hoặc thuật toán xếp hạng. Nếu AI hỏi, trả lời theo quyết định của nhóm, không sao chép đáp án mẫu ở hướng dẫn khác.

Nếu câu hỏi mở còn ảnh hưởng thiết kế, chạy:

```text
/speckit-clarify

Chỉ hỏi các điểm OPEN có thể đổi kiến trúc, state, quyền, dữ liệu hoặc AC của MVP.
Mỗi câu hỏi ghi mã BR/US/AC và finding RequirementReview liên quan.
Đợi tôi quyết định; cập nhật spec.md theo câu trả lời và chỉ ra file Activity 1
cần đồng bộ. Không tự chọn phương án thay stakeholder.
```

Sau mỗi câu trả lời, yêu cầu AI cập nhật file gốc Activity 1 và `spec.md`, ghi nguồn quyết định. **Cổng qua bước 2:** không còn mâu thuẫn Critical/High và không còn câu hỏi mở chặn thiết kế MVP.

## 2. Task-specific Context và Impact Analysis — prompt thường

**Mục đích:** xác định yêu cầu nào tác động thành phần nào trước khi đề xuất kiến trúc. Tạo `bai-nop/day2/02-impact-analysis.md` (đổi tên nếu nhóm đã dùng tên này; giữ tên nhất quán về sau).

```text
Bạn là Software Architect của MedBook. Đọc spec.md của feature, sáu file
bai-nop/day2/ Activity 1, context/boi-canh-chung/04, 05, 06, 08, 10 và code
liên quan. Ghi bai-nop/day2/02-impact-analysis.md gồm:
1. Task-specific Context: danh sách US/AC/BR Must Have, quality constraints,
   current API/entity/module thực sự liên quan; mỗi mục ghi nguồn và trạng thái.
2. Impact Matrix: US/AC/BR → component/API/entity/flow hiện có → Reuse/Extend/New
   → thay đổi dự kiến → mức ảnh hưởng → bằng chứng code/context → rủi ro.
3. Integration points, backward compatibility, dữ liệu và quyền bị ảnh hưởng.
4. Open Questions/assumptions có thể đổi thiết kế.
Chỉ phân tích tác động; chưa đề xuất hay chọn kiến trúc. Không thiết kế lại
toàn bộ MedBook. Không coi mô tả của workbook là bằng chứng code hiện có.
```

**Human checkpoint:** kiểm tra `appointmentService`, `slotService`, repository, route, bảng `slots`/`appointments`, UI patient/staff có được phân loại đúng; kiểm tra 16 endpoint hiện có và hai role. Sửa chỗ AI gọi một API/entity chưa tồn tại là “Reuse”. Ghi quyết định sửa ngay trong file hoặc yêu cầu AI cập nhật theo nhận xét cụ thể.

## 3. Architecture Exploration — prompt thường, AI đề xuất ba phương án

**Mục đích:** mở rộng không gian thiết kế; chưa chọn phương án. Tạo `bai-nop/day2/03-architecture-alternatives.md`.

```text
Bạn là Software Architect. Dựa trên spec.md và 02-impact-analysis.md đã được
Human duyệt, đề xuất đúng 3 phương án kiến trúc khác nhau về cách tổ chức
luồng chọn bệnh nhân, tạo offer, xử lý timeout và phản hồi. Có thể xem xét:
A. Xử lý đồng bộ trong service hiện có;
B. Bộ điều phối trong process ứng dụng, PostgreSQL giữ state bền vững;
C. Worker/queue tách riêng.
Đây là ví dụ để so sánh, không phải đáp án bắt buộc. Nếu phương án vi phạm
constitution/constraint, đánh dấu rõ và không trình bày là khả thi mặc nhiên.
Với mỗi phương án ghi: sơ đồ ngắn; Reuse/Extend/New; integration point;
API/data/event dự kiến; US/AC/BR đáp ứng; timeout/restart/concurrency;
ưu, nhược, chi phí vận hành, rollback, assumption và điều kiện áp dụng.
Ưu tiên thay đổi tối thiểu, giữ compatibility với chức năng hiện có.
Không chọn phương án cuối. Ghi vào bai-nop/day2/03-architecture-alternatives.md.
```

**Human checkpoint:** ba phương án phải khác nhau thực chất; mỗi phương án chỉ rõ cách xử lý offer hết hạn, hai slot trống cùng lúc, khởi động lại và notification thất bại. Không thêm broker/dependency khi nguyên tắc dự án không cho phép mà không ghi vi phạm và lý do. Yêu cầu AI sửa nếu chỉ đổi tên component mà luồng giống nhau.

## 4. Architecture Evaluation, phản biện và Human Decision

**Mục đích:** AI phân tích trade-off, Human quyết định. Ghi `bai-nop/day2/03-architecture-decision.md` (có thể tách alternatives và decision).

```text
Đọc spec.md, 02-impact-analysis.md, 03-architecture-alternatives.md và
constitution.md. Chọn các tiêu chí có ý nghĩa cho MedBook; đề xuất trọng số
tổng 100%. Lập Trade-off Matrix cho A/B/C: đáp ứng Must Have, compatibility,
consistency/concurrency, reliability/recovery, security/privacy, độ phức tạp,
vận hành, bảo trì, rollback và thời gian triển khai nếu có căn cứ.
Mỗi điểm phải có lý do và mã US/AC/BR hoặc bằng chứng hệ thống. Ghi phương án
AI khuyến nghị, trade-off chấp nhận, rủi ro còn lại, assumption và điều kiện
khi lựa chọn đổi khác. Để trống mục 'Human decision'; chưa coi AI recommendation
là quyết định cuối. Lưu vào 03-architecture-decision.md.
```

Sau đó chạy **một lượt phản biện độc lập**:

```text
Đóng vai Software Architecture Reviewer. Chỉ đọc đánh giá/ma trận vừa tạo.
Tìm điểm số thiếu căn cứ, ràng buộc bị vi phạm, rủi ro bị bỏ sót và trường hợp
phương án khác tốt hơn. Ghi phản biện vào mục Independent Review của
03-architecture-decision.md. Không tự sửa Human decision.
```

**Human quyết định:** điền phương án chọn, lý do, trade-off chấp nhận, rủi ro/assumption theo dõi, người/ngày duyệt. Có thể chọn khác AI, nhưng phải ghi lý do. Nếu cần sửa điểm số hoặc phương án, yêu cầu AI cập nhật trước khi ký duyệt. **Cổng qua bước 5:** một phương án đã được Human phê duyệt; các ràng buộc vi phạm được giải quyết hoặc ghi quyết định ngoại lệ rõ ràng.

## 5. Chạy `/speckit-plan` với quyết định đã duyệt

**Mục đích:** Spec-Kit chuyển `spec.md` và Architecture Decision thành plan kỹ thuật có thể kiểm tra. Không yêu cầu AI chọn kiến trúc một lần nữa.

```text
/speckit-plan

Dùng spec.md và Human decision trong bai-nop/day2/03-architecture-decision.md
làm nguồn bắt buộc. Áp dụng constitution và 02-impact-analysis.md. Thiết kế
đúng phương án Human đã chọn; không tự đổi sang phương án AI khuyến nghị.
Trong research.md ghi liên kết ba phương án, ma trận trade-off và rationale.
Trong plan.md ghi Constitution Check, component boundary, integration points,
luồng chính/ngoại lệ, transaction boundary, concurrency, retry/idempotency,
recovery và compatibility. Trong data-model.md chỉ thêm/đổi entity cần thiết,
state transitions và constraints. Trong contracts/ ghi API/event mới hoặc
thay đổi, quyền, input/output, lỗi; giữ API cũ khi có thể. Trong quickstart.md
ghi cách kiểm chứng critical flow. Gắn mã US/AC/BR cho quyết định quan trọng.
Điểm chưa được Human xác nhận phải ghi [CẦN XÁC NHẬN], không tự tạo rule.
Không viết code hoặc chạy /speckit-tasks, /speckit-implement.
```

**Đầu ra:** `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` trong thư mục feature. **Human checkpoint:** `plan.md` đúng phương án được duyệt; Constitution Check không bị lờ đi; `research.md` giải thích phương án bỏ; contract không âm thầm thay đổi 16 API cũ; dữ liệu và trạng thái đủ xử lý offer/timeout/accept; mọi thay đổi có mã yêu cầu. Nếu lệch, phản hồi AI bằng danh sách mục và file cần sửa, rồi đọc lại diff.

## 6. Đóng gói Architecture Blueprint — prompt thường

**Mục đích:** tạo sản phẩm nộp `bai-nop/day2/04-architecture-blueprint.md` từ các tài liệu vừa duyệt. Đây là bước khác với `/speckit-plan`: Blueprint trình bày thiết kế ở ba views và giải thích mối liên hệ giữa chúng.

```text
Bạn là Software Architect. Từ spec.md, 02-impact-analysis.md,
03-architecture-decision.md đã được Human duyệt, plan.md, research.md,
data-model.md và contracts/, tạo bai-nop/day2/04-architecture-blueprint.md.
Không thay đổi quyết định đã duyệt. Bao gồm:

1. Header: feature, scope MVP, nguồn/phiên bản, phương án được chọn, người duyệt.
2. High-level architecture Mermaid: actor, UI, routes, services, repositories,
   PostgreSQL và thành phần mới; đánh dấu Reuse/Extend/New.
3. Structural View: bảng component | Reuse/Extend/New | trách nhiệm | interface
   và dependency | owner của dữ liệu/state | US/AC/BR. Nêu boundary và lý do
   cho mỗi component mới.
4. Interaction View: sequence Mermaid và bảng từng bước cho critical flow
   'slot trở nên available → chọn patient → tạo/gửi offer → phản hồi → kết quả'.
   Ghi actor/component, API/event, input/output, transaction boundary và state.
   Có main path và ít nhất: decline, timeout, slot đã bị đặt, phản hồi trễ,
   hai accept gần đồng thời, notification thất bại. Không giả định nghiệp vụ
   chưa duyệt; nếu scenario chưa có rule thì đánh dấu open.
5. Data & State View: existing/new/extended entity, khóa và constraint,
   state transition của waitlist/offer/appointment/slot, consistency,
   idempotency và recovery. Chỉ thêm entity/state thật cần.
6. API & Event Catalogue: existing reuse, endpoint/event mới, actor/quyền,
   request/response/error và idempotency; trỏ tới contracts/.
7. Architecture Decision và trade-off; compatibility/rollout/rollback;
   NFR, security, privacy, reliability; unresolved decisions.
8. Traceability tóm tắt: US/AC/BR → component → interaction → data/API.

Mọi tuyên bố 'hiện có' phải có nguồn code/context. Mọi quyết định mới phải
có lý do và mã yêu cầu. Nếu tài liệu nguồn mâu thuẫn, lập danh sách câu hỏi
cho Human thay vì tự hòa giải.
```

**Human checkpoint:** ba views phải nhất quán với nhau và với `plan.md`; sequence không gọi service không tồn tại mà không đánh dấu New; offer không được đồng nhất với appointment nếu requirement cần vòng đời riêng; kiểm tra quyền sở hữu offer, slot, appointment; các bước cạnh tranh phải có điểm chặn ở DB/transaction; điều kiện rollback có thể thực hiện. Đọc `04-architecture-blueprint.md` như người chuẩn bị giao việc cho AI Developer: chỗ nào còn phải đoán thì yêu cầu AI bổ sung hoặc ghi Open Question.

## 7. Architecture Design Review — hai lượt AI review, Human xử lý finding

### 7.1 Security & Reliability Review

```text
Đóng vai reviewer độc lập. Đọc spec.md, BusinessRules.md,
AcceptanceCriteria.md, 03-architecture-decision.md, 04-architecture-blueprint.md,
plan.md, data-model.md và contracts/. Ghi
bai-nop/day2/05-security-reliability-review.md. Review Security & Privacy,
Concurrency & Data Consistency, Failure Handling & Recovery, Business Risks.
Phân tích bắt buộc: (1) hai patient chấp nhận cùng một slot gần như đồng thời;
(2) notification gửi thất bại trong khi offer vẫn đếm thời gian;
(3) patient chấp nhận sau hạn. Thêm restart/retry, duplicate event, conflict
lịch, quyền truy cập offer của người khác, lộ dữ liệu y tế nếu có căn cứ.
Mỗi finding: ID, scenario, component/flow, evidence, severity, impact,
mitigation đề xuất, mã US/AC/BR, Human decision required, status. Không tự
đổi business rule hoặc coi mitigation là quyết định đã duyệt.
```

**Human làm:** chọn Accept/Mitigate/Defer cho từng finding; High/Critical của MVP phải có xử lý cụ thể. Yêu cầu AI cập nhật `plan.md`, `contracts/`, `data-model.md`, Blueprint theo quyết định; giữ finding và evidence trong review.

### 7.2 Requirement Traceability Review

```text
Đóng vai Software Architecture Reviewer độc lập. Đọc Requirement Package
Activity 1, spec.md và toàn bộ Design Context. Ghi
bai-nop/day2/06-architecture-traceability-review.md gồm ma trận:
US/AC/BR Must Have | component | interaction step | API/event | entity/state |
status Có/Một phần/Chưa có | evidence/gap. Liệt kê Missing Requirements,
Missing AC, Missing BR, Unused Components, API/entity không có lý do,
Open Questions và đề xuất sửa. Kiểm tra ngược từ từng component/API/entity
về yêu cầu. Không tự đánh dấu covered nếu chỉ có tên component mà thiếu luồng
hoặc dữ liệu thực hiện hành vi.
```

**Human làm:** duyệt từng gap, yêu cầu sửa nguồn thiết kế liên quan và chạy lại phần review có gap; ghi trạng thái cuối. Nếu phát hiện thiếu requirement nghiệp vụ, quay lại tài liệu Activity 1 và `spec.md` để Human quyết định trước khi sửa thiết kế. Không dùng `/speckit-implement` để che lỗ hổng thiết kế.

## 8. Kiểm tra cuối và sản phẩm nộp

Prompt kiểm tra cuối:

```text
Kiểm tra nhất quán cuối cho spec.md, plan.md, research.md, data-model.md,
contracts/ và các file 02–06 trong bai-nop/day2/. Chỉ báo cáo: quyết định
Human có bị đổi không; tên component/API/entity/state có lệch giữa các file
không; mọi Must Have US/AC/BR có đường truy vết đầy đủ không; High/Critical
finding còn OPEN không; có assumption nào bị viết thành fact không.
Nếu có lỗi, nêu file/mục và đề xuất sửa; chưa tự phê duyệt. Sau khi tôi chốt,
cập nhật file bị ảnh hưởng và ghi kết quả cuối trong Blueprint.
```

**Definition of Done:**

- [ ] `spec.md` phản ánh Requirement Package được Human duyệt, không tự chốt câu hỏi mở.
- [ ] Impact Matrix chỉ rõ Reuse/Extend/New, nguồn hiện trạng và US/AC/BR.
- [ ] Có ba phương án khác nhau, ma trận trade-off, phản biện độc lập và Human Architecture Decision.
- [ ] `/speckit-plan` tạo plan/research/data-model/contracts/quickstart đúng quyết định đó.
- [ ] Blueprint có Structural, Interaction, Data & State Views; high-level/sequence diagram; API & Event Catalogue; state transitions; compatibility và rollback.
- [ ] Ba tình huống review bắt buộc có mitigation và quyết định Human.
- [ ] Traceability hai chiều không còn Must Have gap hoặc finding High/Critical chưa xử lý.
- [ ] Nhóm có thể giải thích trong 5 phút: impact (30s), decision/trade-off (1.5m), critical flow (1m), AI review và điều chỉnh (phần còn lại).

**Bộ tài liệu giao Activity tiếp theo:** `spec.md`; `03-architecture-decision.md`; `04-architecture-blueprint.md`; `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`; hai review `05` và `06`. Khi chuyển cho AI Developer, chỉ rõ Open Questions còn lại và quyết định nào đã được Human phê duyệt. Activity 2 dừng ở thiết kế, chưa triển khai code.
