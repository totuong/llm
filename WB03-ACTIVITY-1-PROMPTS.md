# HƯỚNG DẪN ĐẦY ĐỦ — Prompt cho WB-3 Activity 1 (AI-Assisted Development)

> Chạy từ trên xuống dưới trong thư mục `medbook/`. Tài liệu này bám các Bước 0–5 của **Activity 1 trong WB-3.docx**, dùng quy trình Spec-Kit của `HUONG-DAN-DAY-DU.md`. Mỗi lượt triển khai **một coding task** đã được nhóm chọn; không tự biến ví dụ thành quyết định nghiệp vụ.

## 1. Mục tiêu và đầu ra

Activity 1 chuyển đặc tả và kiến trúc của Day 2 thành một phần code có thể bàn giao cho QA. Đầu ra nằm trong `medbook/Day03/activity1-development/`:

| Bước | Đầu ra |
| --- | --- |
| 0 — Task planning | `task-plan.md` |
| 1 — Development context | `development-context.md` |
| 2 — Coding | source code, `coding-log.md`, `api-specification.md` nếu task thay đổi API |
| 3 — Unit testing | unit test source code, `unit-test-report.md` |
| 4 — Code review | `review-report.md`, code/test đã sửa theo quyết định của nhóm |
| 5 — Quality gate | `development-handoff.md` |

**Nguồn đầu vào:** AI-Ready Specification Package được nhóm duyệt ở Day 2, Architecture Blueprint, source code hiện tại, API/data model/coding standards. Trong repo này, đối chiếu ít nhất `specs/001-*/spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `context/boi-canh-chung/`, `doc/`, `src/`, `tests/` và `.specify/memory/constitution.md` nếu có. Nếu chưa có một file AI-Ready Specification Package tổng hợp, dùng các file Day 2 đã được nhóm duyệt và ghi rõ nguồn; không giả vờ package đã tồn tại.

**Vai trò:** AI đề xuất, viết và tổng hợp bằng chứng; Human chọn task, xác nhận quy tắc nghiệp vụ và giả định, review code/test, quyết định PASS/FAIL.

## 2. Chuẩn bị Spec-Kit và điểm nối với `specify`

Hướng dẫn gốc dùng Spec-Kit v0.16.2 với lệnh `/speckit-*` trong Claude Code. Kiểm tra phiên bản và lệnh thực tế của môi trường bạn trước khi chạy. Nếu chưa cài, làm Bước 0.1–0.4 của `HUONG-DAN-DAY-DU.md`; **không chạy lại `specify init --force` trên project đã có `.specify/` khi chưa review thay đổi**.

```text
cd medbook
specify version
```

`/speckit-specify` tạo/cập nhật **yêu cầu** (`spec.md`), không thay thế Bước 2 coding. Chuỗi dùng trong Activity 1:

```text
spec.md + plan.md đã duyệt → /speckit-tasks (sinh tasks.md)
→ /speckit-analyze (soát nhất quán) → chọn một task
→ development context → /speckit-implement cho task đã chọn
→ unit test → code review → quality gate
```

Nếu đặc tả Day 2 chưa có hoặc còn thiếu requirement quan trọng, quay lại `/speckit-specify`, sau đó `/speckit-clarify` và Human duyệt trước khi lập task. **Không dùng `specify` để tự chốt X phút, độ ưu tiên y tế, quyền Doctor/Admin hay kênh thông báo.** Ví dụ prompt nối yêu cầu:

```text
/speckit-specify Cập nhật đặc tả waiting list hiện có cho MedBook từ AI-Ready Specification Package Day 2 đã được nhóm duyệt. Chỉ đưa vào spec các quyết định nghiệp vụ có nguồn và trạng thái Confirmed. Giữ nguyên ID User Story, Business Rule, Acceptance Criteria nếu đã có; ghi rõ điểm mâu thuẫn và [NEEDS CLARIFICATION] cho quyết định chưa chốt. Không thiết kế API, schema hoặc sinh code. Giữ tương thích hành vi hiện có và tuân thủ constitution.
```

**Điểm kiểm tra:** `spec.md` khớp quyết định của nhóm; mọi AC dự định triển khai đều có nguồn và có thể kiểm thử. Nếu `specify` tạo tên thư mục khác `001-*`, dùng tên thật trong các prompt dưới.

## 3. Các bước và prompt

### Bước 0.1 — Soát đầu vào trước khi chia task

- **Lệnh:** prompt thường dưới đây để soát đầu vào. Sau Bước 0.2, khi đã có `tasks.md`, chạy `/speckit-analyze` để soát chéo spec/plan/tasks.
- **Chức năng:** phát hiện mâu thuẫn giữa yêu cầu, kiến trúc và ràng buộc hiện trạng.
- **Kết quả:** danh sách finding có mức độ, nguồn và người cần quyết định.
- **👤 Kiểm tra:** xử lý finding chặn coding; không coi đề xuất AI là quyết định Human.

```text
Đọc AI-Ready Specification Package Day 2 đã được duyệt, Architecture Blueprint, specs/001-*/spec.md, plan.md, contracts/, context/boi-canh-chung/ và source code MedBook. Lập bảng mâu thuẫn/thiếu sót theo ID requirement, BR, AC, vị trí nguồn và mức ảnh hưởng. Phân biệt hành vi hiện có với tính năng mới. Đặc biệt kiểm tra: chỉ Patient/Staff có đăng nhập, 16 API cũ, HT-GAP-03 (chưa chặn lịch trùng), HT-GAP-23 (UTC/giờ địa phương), chưa có waiting list/notification. Không sửa file hoặc tự quyết business rule. Chỉ ra finding nào chặn việc lập task.
```

Khi đã có đủ artifact Spec-Kit, có thể chạy thêm:

```text
/speckit-analyze Kiểm tra tính nhất quán giữa spec, plan, tasks và constitution. Ưu tiên AC không có task, task không có AC, business rule chưa được xác nhận và thay đổi có nguy cơ phá API hiện có. Chỉ báo cáo, không tự sửa.
```

### Bước 0.2 — Task Planning và Decomposition

- **Lệnh:** `/speckit-tasks`, sau đó prompt thường để lập `task-plan.md`.
- **Chức năng:** chia feature thành task có ID, thứ tự và dependency; chọn **một** task vừa sức workshop.
- **Kết quả:** `specs/001-*/tasks.md` và `Day03/activity1-development/task-plan.md`.
- **👤 Kiểm tra:** task được chọn có phạm vi rõ, thực hiện được với dependency đã có, trỏ tới US/AC/BR; Human ghi quyết định chọn vào file.

```text
/speckit-tasks Tạo tasks.md từ spec.md, plan.md và contracts/ đã duyệt. Mỗi task có ID, mục tiêu, file hoặc thành phần dự kiến, dependency, User Story và Acceptance Criteria liên quan. Chia nhỏ migration, repository, service, API, UI và test khi có thể; không triển khai code. Đánh dấu task có thể thực hiện độc lập trong một workshop và task bị chặn bởi quyết định nghiệp vụ chưa chốt.
```

```text
Bạn là Technical Lead của MedBook. Đọc AI-Ready Specification Package Day 2, Architecture Blueprint và specs/001-*/tasks.md. Tạo Day03/activity1-development/task-plan.md gồm: (1) danh sách coding task với ID, mục tiêu, US/AC/BR, thành phần UI/API/Service/Database, dependency, độ ưu tiên và độ phức tạp Low/Medium/High; (2) thứ tự và dependency; (3) đề xuất đúng một task phù hợp 35 phút, nêu lý do, precondition và phần ngoài phạm vi; (4) ô Human Decision: Selected task ID, phạm vi chốt, người duyệt, ngày. Không sinh code. Nếu thiếu dependency thì nêu rõ, không gọi task đó là độc lập.
```

**Human điền** `Selected task ID` trước Bước 1. Có thể chọn task khác đề xuất nếu hợp lý; các prompt sau dùng ID thật, không dùng placeholder chưa thay.

### Bước 1 — Xây dựng Development Context

- **Lệnh:** prompt thường.
- **Chức năng:** chắt lọc đúng ngữ cảnh cho task đã chọn.
- **Kết quả:** `Day03/activity1-development/development-context.md`.
- **👤 Kiểm tra:** đủ US/AC/BR, module, API, dữ liệu, ràng buộc, dependency và câu hỏi còn mở; bỏ thông tin không liên quan.

```text
Bạn là Senior Full-Stack Engineer. Coding task đã được Human chọn trong Day03/activity1-development/task-plan.md: [THAY BẰNG TASK ID THẬT]. Đọc task-plan.md, AI-Ready Specification Package Day 2, Architecture Blueprint, specs/001-*/spec.md/plan.md/contracts/, code và tài liệu MedBook hiện có. Tạo Day03/activity1-development/development-context.md chỉ cho task này.

Gồm: task objective và phạm vi; US/AC/BR liên quan (ID và nguồn); luồng hiện trạng cần giữ; module/UI, service, API, utility có thể tái sử dụng hoặc cần thay đổi; entity/DTO/trạng thái; file code cần xem; coding conventions, constitution và constraints; dependency, rủi ro kỹ thuật; assumptions và câu hỏi cần Human xác nhận. Với mỗi mục ghi liên hệ với task và cách dự kiến dùng/thay đổi. Không sinh code, không lập kế hoạch coding chi tiết, không tự tạo BR/API contract mới. Thiếu bằng chứng thì ghi [CẦN XÁC NHẬN].
```

**Dừng tại đây nếu** thông tin còn mở làm thay đổi hành vi hoặc AC của task. Human trả lời, cập nhật nguồn quyết định và context, rồi mới coding.

### Bước 2 — AI-Assisted Coding cho một task

- **Lệnh:** `/speckit-implement` giới hạn theo task ID đã chọn. Nếu integration hiện tại không hỗ trợ giới hạn, dùng prompt thường tương đương và tự đối chiếu `tasks.md`.
- **Chức năng:** hiện thực đúng task, ghi lại thay đổi và giới hạn.
- **Kết quả:** source code, `coding-log.md`, `api-specification.md` nếu có API mới/sửa.
- **👤 Kiểm tra:** diff đúng phạm vi, BR/AC đúng, không phá contract cũ, các giả định đã được xác nhận.

```text
/speckit-implement Chỉ thực hiện task [TASK ID THẬT] trong specs/001-*/tasks.md theo Day03/activity1-development/development-context.md đã được Human duyệt. Trước khi sửa code, tóm tắt component tái sử dụng/thay đổi, BR/AC sẽ hiện thực và mọi điểm còn cần xác nhận. Nếu điểm đó ảnh hưởng hành vi, dừng và hỏi. Tuân thủ constitution, kiến trúc và coding style hiện có; không mở rộng sang task khác. Viết code và kiểm tra phù hợp cho task. Chỉ tick [X] task thật sự hoàn tất. Tạo Day03/activity1-development/coding-log.md: task, file đổi, quyết định kỹ thuật có nguồn, BR/AC đã làm, kiểm tra đã chạy và kết quả, phần còn thiếu/giới hạn. Nếu thêm/sửa API, tạo hoặc cập nhật Day03/activity1-development/api-specification.md với method/path, quyền, request/response, lỗi và AC liên quan.
```

Nếu `/speckit-implement` muốn làm toàn bộ `tasks.md`, **không chấp nhận mở rộng phạm vi**. Thực hiện task bằng prompt thường sau:

```text
Hiện thực duy nhất task [TASK ID THẬT] theo development-context.md và coding standards hiện có. Trước khi sửa, nêu file dự kiến đổi, BR/AC và giả định. Sau khi sửa, tạo coding-log.md và api-specification.md nếu API đổi; báo test/lint đã chạy với kết quả thực tế. Không tick task khác hoặc tự thêm business rule.
```

### Bước 3 — AI-Assisted Unit Testing

- **Lệnh:** prompt thường.
- **Chức năng:** kiểm tra hành vi của task, bao gồm đường lỗi và biên quan trọng.
- **Kết quả:** unit test source code và `unit-test-report.md`.
- **👤 Kiểm tra:** test bám AC/BR, mock đúng dependency, fail khi hành vi sai; báo rõ phần chưa bao phủ. Chạy test bằng DB bài tập nếu test cần DB, không dùng DB có dữ liệu thật.

```text
Bạn là Senior Software Engineer và Test Engineer. Đọc development-context.md, code vừa đổi, coding-log.md và US/BR/AC của task [TASK ID THẬT]. Viết unit tests theo framework/convention có sẵn của MedBook, tập trung hành vi quan sát được. Với mỗi scenario ghi AC/BR, precondition, action, expected behavior và dependency cần mock. Bao phủ happy path, exception/authorization/boundary phù hợp task; không tạo test ngoài task. Chạy test liên quan rồi chạy bộ test hiện có nếu môi trường cho phép; báo pass/fail thật, không tự ghi pass khi chưa chạy. Tạo Day03/activity1-development/unit-test-report.md gồm bảng scenario → AC/BR → test, dependency mock, kết quả chạy, trường hợp chưa kiểm thử, hạn chế/giả định. Không làm yếu hay xóa test cũ để đạt xanh.
```

### Bước 4 — AI-Assisted Code Review

- **Lệnh:** prompt review, Human quyết định, rồi prompt sửa các issue được chấp nhận.
- **Chức năng:** phát hiện lỗi đáng kể ở code và unit test; chọn cải thiện có căn cứ.
- **Kết quả:** `review-report.md`, code/test đã sửa, kết quả chạy lại.
- **👤 Kiểm tra:** mỗi issue có vị trí, severity, tác động; Human ghi Accept/Adjust/Reject và lý do. Không tự sửa trước quyết định.

```text
Bạn là Senior Full-Stack Engineer độc lập. Review diff của task [TASK ID THẬT] với development-context.md, coding-log.md, BR/AC, constitution và unit-test-report.md. Tập trung functional correctness, rule compliance, compatibility, maintainability, reliability, security và chất lượng unit test. Với mỗi issue ghi ID, file:dòng, bằng chứng, severity Critical/Major/Minor, tác động, đề xuất và mức chắc chắn. Nêu rõ giới hạn chưa kiểm tra được. Tạo Day03/activity1-development/review-report.md với cột Human Decision để trống (Accept/Adjust/Reject + lý do). Chưa sửa code hoặc test trong lượt review này.
```

Sau khi Human điền quyết định:

```text
Đọc review-report.md đã có Human Decision. Chỉ sửa issue được Accept hoặc Adjust theo phạm vi Human ghi. Cập nhật báo cáo với thay đổi thực tế, issue chưa xử lý và rủi ro còn lại. Chạy lại unit tests liên quan và regression tests phù hợp; ghi lệnh, kết quả và nguyên nhân nếu fail. Không sửa issue bị Reject hoặc mở rộng task.
```

### Bước 5 — Development Quality Gate

- **Lệnh:** prompt thường; có thể chạy `/speckit-converge` để tìm khoảng trống của **task đã chọn** rồi kiểm tra lại.
- **Chức năng:** gom bằng chứng và đưa khuyến nghị bàn giao QA.
- **Kết quả:** `development-handoff.md`.
- **👤 Kiểm tra:** Human quyết định cuối cùng `PASS – Ready for QA` hoặc `FAIL – Return to Development`. Critical issue chưa xử lý hoặc AC trọng yếu chưa được chứng minh thì FAIL.

```text
Bạn là Technical Lead. Đánh giá duy nhất task [TASK ID THẬT] dựa trên task-plan.md, development-context.md, coding-log.md, api-specification.md nếu có, code/diff, unit-test-report.md và review-report.md. Tạo Day03/activity1-development/development-handoff.md. Với từng tiêu chí: đúng phạm vi; BR/AC đã hiện thực; unit tests đã chạy và đạt; code review hoàn tất; không còn Critical issue; rủi ro/giả định đã ghi — đánh giá Đạt/Chưa đạt và dẫn bằng chứng cụ thể. Tóm tắt thành phần đổi, API contract nếu có, known issues và nội dung QA cần lưu ý. Đề xuất PASS – Ready for QA hoặc FAIL – Not Ready for QA, giải thích và nêu việc cần làm nếu FAIL. Chừa mục Human Decision để nhóm ghi quyết định cuối. Không nói một kiểm tra đã pass nếu không có log chạy.
```

Nếu phát hiện gap chưa có task:

```text
/speckit-converge Đối chiếu code của task [TASK ID THẬT] với US/BR/AC liên quan. Báo gap có bằng chứng và bổ sung task còn thiếu vào tasks.md. Không tự mở rộng implementation sang toàn feature.
```

## 4. Checklist bàn giao Activity 1

- [ ] Human đã chốt một Task ID và phạm vi trong `task-plan.md`.
- [ ] `development-context.md` chỉ chứa thông tin phục vụ task, có nguồn cho BR/AC và mọi giả định quan trọng.
- [ ] Source code, coding log và API specification (nếu liên quan) nhất quán.
- [ ] Unit tests có bảng truy vết tới AC/BR, kết quả chạy thật và phần chưa bao phủ.
- [ ] Review report có quyết định Human cho từng issue; issue đã chấp nhận được xử lý và test chạy lại.
- [ ] Handoff có bằng chứng cho từng tiêu chí và quyết định PASS/FAIL của Human.

**Trình bày 5 phút theo WB-3:** task đã chọn và cách phân rã; component/file chính; unit test và code review phát hiện gì; AI hỗ trợ ở đâu và Human phải quyết định gì; kết luận quality gate và lý do. Nếu FAIL, ghi rõ việc cần hoàn thành trước khi chuyển sang Activity 2 (QA).
