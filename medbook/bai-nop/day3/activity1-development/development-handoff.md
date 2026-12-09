# Development Handoff — MedBook T007

**Ngày bàn giao:** 09/12/2026 · **Phạm vi:** T007 Core Matching & Offer Creation · **Nhóm:** 25

## 1. Tóm tắt phạm vi hoàn thành

T007 xử lý bước cấp offer đầu tiên. `dispatchNextAvailableSlot()` nhận sự kiện `SlotAvailable` đã lưu trong PostgreSQL, chọn slot theo thứ tự ngày, giờ bắt đầu và ID, xếp hạng và kiểm tra lại ứng viên dưới khóa. Khi cấp offer, service commit cùng lúc offer `pending`, hold, trạng thái slot `booked` và dấu `processed_at` của sự kiện. Khi hết ứng viên hoặc slot mất khả dụng, service kết thúc sự kiện mà không cấp offer. QA có thể gọi service với schema frozen và fixture sự kiện đã commit. [Task plan](task-plan.md) · [Coding log](coding-log.md) · [Đặc tả, mục 2–6](../../../doc/specs/waitlist-feature.md)

| File | Thay đổi | Vai trò khi QA kiểm tra |
| --- | --- | --- |
| [`src/services/waitlistService.js`](../../../src/services/waitlistService.js) | Tạo mới, cập nhật sau review | Điều phối, sở hữu transaction, khóa, kiểm tra lại, xử lý `lock_timeout` và retry. |
| [`src/repositories/waitlistRepository.js`](../../../src/repositories/waitlistRepository.js) | Tạo mới | Truy vấn công việc và ứng viên, khóa Patient, ghi hold và offer, đánh dấu sự kiện đã xử lý. |
| [`src/repositories/slotRepository.js`](../../../src/repositories/slotRepository.js) | Cập nhật | Khóa slot, trả ID bác sĩ và giờ khám, xác nhận đúng một dòng khi đổi trạng thái. |
| [`tests/waitlist.integration.test.js`](../../../tests/waitlist.integration.test.js) | Tạo mới sau review | 15 test T007 trên PostgreSQL thật. Fixture dùng DDL mục 4 trong schema kiểm thử riêng. |

### Nguồn và thời điểm của bằng chứng

Kế hoạch Day 3 và Development Context ghi lại bối cảnh trước khi code. Slide **Quality Gate Decision** cũng ghi kết luận `FAIL – Not Ready for QA` tại thời điểm thiếu đặc tả và chưa chạy test. Bản `unit-test-report.md` đã được đọc từ Git revision `49aa1e8` vì file không có trong checkout hiện tại. Bản lưu ghi 0 test Waiting List đã thực thi và liệt kê các kịch bản dự kiến. Coding log ghi lần kiểm thử ban đầu, review report ghi lần xử lý sau khi Nhóm 25 duyệt. Kết quả kiểm thử hiện hành nằm tại mục 3 của báo cáo này. [Task plan](task-plan.md) · [Development Context](development-context.md) · [Slide Day 3](MedBook_Nhom25_Day3_Activity1.pptx) · [Coding log](coding-log.md) · [Review report](review-report.md)

## 2. Đối chiếu Business Rules & Acceptance Criteria

| Business Rule | Phần đã hiện thực trong T007 | Phần bàn giao cho task tích hợp |
| --- | --- | --- |
| **BR-01** | Dispatcher đọc mục chờ `active` từ DB. Các bài test nạp mục chờ bằng fixture. | T004/T011 hoàn thiện ghi danh, kiểm tra ownership và chống trùng qua API. T008 chuyển mục sang `fulfilled` khi nhận offer hợp lệ. |
| **BR-02** | Xét đúng chuyên khoa và bác sĩ được chỉ định. Loại hồ sơ thiếu mức ưu tiên. Xếp theo mức ưu tiên y tế giảm dần, khớp bác sĩ cụ thể, `created_at`, rồi `id`. | T002/T003 cung cấp schema và dữ liệu ưu tiên trong môi trường MedBook. |
| **BR-03** | Chọn sự kiện chưa xử lý theo `date, start_time, id` của slot và kiểm tra lại sau khi khóa. Chỉ cấp offer cho khung giờ hợp lệ còn ít nhất 15 phút, theo múi giờ `Asia/Ho_Chi_Minh`. | T005 ghi sự kiện cùng transaction hủy/mở slot. T009 điều phối thứ tự chung giữa sự kiện mới, timeout và chuyển lượt. |
| **BR-04** | Loại Patient có offer `pending` hoặc appointment `booked`/`confirmed` chồng giờ. Cho phép khoảng giờ liền kề. Kiểm tra lại dưới khóa Patient trước khi ghi. | T005/T006 hoàn thiện khóa và kiểm tra chồng lịch trên các đường ghi liên quan. T008/T009 kiểm tra khi chấp nhận, gán và chuyển lượt. |
| **BR-05** | Ghi offer `pending` với một mốc `clock_timestamp()` của PostgreSQL. `expires_at` bằng `created_at + 15 phút`. | T010/T011 cung cấp offer in-app để owner đọc. T008/T009 xử lý phản hồi, hết hạn và từ chối phản hồi tại/sau deadline. |
| **BR-06** | Tạo hold, ghi offer, chuyển slot sang `booked` và đánh dấu sự kiện trong cùng giao dịch. Nếu sự kiện ban đầu không còn slot/ứng viên hợp lệ, kết thúc công việc mà không tạo hold mới. | T005/T006 bảo vệ hold ở đường sửa, đặt và đọc slot. T008/T009 xử lý hold giữa các lượt và giải phóng khi vòng điều phối kết thúc. |
| **BR-07** | Áp dụng first-commit-wins cho bước cấp offer. Hai lượt điều phối trên cùng sự kiện chỉ cấp một offer. Kết quả `issued` xuất hiện sau commit. | T008 chuyển `Accepted` thành lịch `booked`/`in_person`, hoàn tất mục chờ và đóng hold. Xử lý tranh chấp giữa phản hồi, timeout và thao tác Staff cần kiểm thử khi tích hợp. |
| **BR-08** | Quyền và thao tác can thiệp Staff thuộc phạm vi tích hợp. | T008/T011 thực hiện thu hồi, gán thủ công, kiểm tra role Staff, lý do và ghi audit trong cùng transaction. |

| Acceptance Criteria | Trạng thái trong phạm vi T007 | Bằng chứng và phần còn lại |
| --- | --- | --- |
| **AC-02** | **Đạt phần cấp offer đầu tiên.** | Test xác minh thứ tự slot, phá hòa ứng viên, tránh offer `pending` trùng Patient và dữ liệu đã commit. Trigger HTTP, quyền đọc offer, và danh sách khả dụng tại ranh giới API thuộc kiểm thử tích hợp tiếp theo. [Test xếp hạng](../../../tests/waitlist.integration.test.js#L194) |
| **AC-06** | **Đạt phần rollback và replay ở cấp service.** | Test lỗi ghi sự kiện, retry và timeout xác minh rollback offer/hold/trạng thái slot. Test replay cho thấy cùng sự kiện đã commit chỉ cấp một offer. Restart scheduler thật thuộc T009/T014. [Test replay](../../../tests/waitlist.integration.test.js#L302) · [Test rollback và retry](../../../tests/waitlist.integration.test.js#L349) |
| **AC-08** | **Đạt phần kiểm tra trước khi cấp offer.** | Test chồng lịch và lịch liền kề, loại Patient đã có offer `pending`, xếp lại sau thay đổi dưới khóa và tranh khóa với đường đặt trực tiếp theo cả hai thứ tự thắng. [Test chồng lịch](../../../tests/waitlist.integration.test.js#L232) · [Test tranh khóa](../../../tests/waitlist.integration.test.js#L275) |
| **AC-12** | **Đạt cho sự kiện mới.** | Test hết ứng viên, giờ sai và slot còn dưới 15 phút xác minh công việc được kết thúc, slot vẫn khả dụng và không sinh hold/offer. Nhánh đóng hold giữa các lượt thuộc T008/T009. [Test hết ứng viên và sát giờ](../../../tests/waitlist.integration.test.js#L247) |
| **AC-14** | **Đạt phần replay và hai dispatcher trên cùng công việc.** | Test chạy đồng thời hai dispatcher rồi gọi lại và chỉ ghi một hold/offer. Các biến thể rollback producer, tạo mới slot và cập nhật `available → available` cần kiểm tra qua T005/T014. [Test hai dispatcher](../../../tests/waitlist.integration.test.js#L302) |
| **AC-01, AC-03–05, AC-07, AC-09–11, AC-13** | **Chưa đạt ở cấp tính năng tích hợp.** | Gồm ghi danh và kiểm tra input/quyền, phản hồi và hết hạn, can thiệp Staff, audit, cùng chống lịch chồng khi có lịch tạo từ offer hoặc gán thủ công. Các luồng này thuộc T004–T006 và T008–T014 theo chức năng. [Acceptance Criteria](../../../doc/specs/waitlist-feature.md#3-user-stories--acceptance-criteria-us-01--us-07) |

## 3. Bằng chứng chất lượng

### Kết quả kiểm thử và review

| Kiểm tra | Kết quả chạy lại ngày 09/12/2026 | Bằng chứng |
| --- | --- | --- |
| `npm test` qua `npm.cmd test` trên Windows | **29/29 đạt**, 0 fail, 0 skip. | 14 test API hiện có và 15 test tích hợp T007 đều chạy trong cùng lệnh. [Bộ test API](../../../tests/api.test.js) · [Bộ test T007](../../../tests/waitlist.integration.test.js) |
| `npm.cmd run lint` | **Đạt**, exit code 0. | ESLint chạy trên mã và test trong repo. [Cấu hình lệnh](../../../package.json) |
| Code Review | **5/5 issue được duyệt đã xử lý.** | REL-02 đặt giới hạn chờ khóa 1 giây, rollback và nhả advisory lock khi gặp `55P03`. TEST-01/02 đưa suite vào repo, kiểm thử hai kết nối tranh khóa và retry `40001`/`40P01`. MAINT-01 đồng bộ dữ liệu khóa slot. DOC-01 đánh dấu ngữ cảnh lịch sử. Ba issue còn lại có điều kiện bàn giao tại mục 4. [Review report](review-report.md) |

Môi trường lần chạy là Node.js **24.19.0** và PostgreSQL **17.11**, dùng DB cô lập. Suite tạo schema tạm và áp dụng DDL trong fixture. Cấu hình CI dùng Node.js 20 và PostgreSQL 16. Hai bộ hiện có đều là test tích hợp. Bản Unit Test Report lịch sử giúp truy vết kịch bản dự kiến, còn kết quả trên là bằng chứng thực thi mới. [Fixture T007](../../../tests/waitlist.integration.test.js#L27) · [Cấu hình CI](../../../.github/workflows/ci.yml)

### Đánh giá từng Quality Gate

Tiêu chí dưới đây nối các bằng chứng của slide Day 3 với AC và NFR trong đặc tả. Trạng thái **Chưa đạt** dùng khi hạng mục chưa hoàn tất hoặc thiếu bằng chứng nghiệm thu ở phạm vi ghi trong dòng.

| Quality Gate | Đánh giá | Bằng chứng thực tế |
| --- | --- | --- |
| **QG-01 — Phân rã task và nhận diện phụ thuộc/rủi ro** | **Đạt** | Có kế hoạch T001–T014, phạm vi T007 và dependency. Review xác định 8 issue và có quyết định cụ thể cho từng issue. [Task plan](task-plan.md) · [Review report](review-report.md) |
| **QG-02 — Ngữ cảnh triển khai và đặc tả frozen** | **Đạt** | Đặc tả có BR, AC, DDL và file mapping. Development Context đã đánh dấu là bản trước triển khai. Fixture lấy DDL trực tiếp từ mục 4. [Đặc tả](../../../doc/specs/waitlist-feature.md) · [Development Context](development-context.md) |
| **QG-03 — Có mã thực thi và đạt hành vi Core Engine** | **Đạt** | Dispatcher chạy được với schema và sự kiện đã commit. AC-02/06/08/12/14 có bằng chứng cho các nhánh thuộc T007 như liệt kê ở mục 2. |
| **QG-04 — Tính toàn vẹn giao dịch và cạnh tranh trong Core Engine** | **Đạt** | Test DB thật xác nhận hai thứ tự thắng, một offer khi chạy hai dispatcher, rollback khi lỗi/timeout và retry có giới hạn. Đây là kết quả trên fixture T007. [Test cạnh tranh và rollback](../../../tests/waitlist.integration.test.js#L275) |
| **QG-05 — Kiểm thử tự động lặp lại và kiểm tra hồi quy** | **Đạt** | `npm test` đạt 29/29, ESLint đạt. Cả suite mới và suite API hiện có chạy bằng cùng một lệnh. |
| **QG-06 — Bộ unit test cô lập và báo cáo unit test riêng bản hiện hành** | **Chưa đạt** | Không có suite unit cô lập T007 trong checkout. `unit-test-report.md` chỉ có bản lịch sử tại `49aa1e8`. Bằng chứng nghiệm thu core hiện đến từ bộ test tích hợp và review report. |
| **QG-07 — Xử lý Code Review trong phạm vi đã duyệt** | **Đạt** | 5 issue đã xử lý và có bằng chứng từ mã, test hoặc tài liệu. 3 issue chuyển sang tích hợp có đầu việc và tiêu chí kiểm tra lại tại mục 4. [Review report](review-report.md) |
| **QG-08 — Sẵn sàng kiểm thử E2E và nghiệm thu NFR của MVP** | **Chưa đạt** | REL-01, FUNC-01 và SEC-01 còn mở. Chưa có kết quả benchmark theo tải và p95 của NFR-01–04, ma trận race đủ 100 lần mỗi kịch bản của NFR-05, hoặc bằng chứng tích hợp cho restart, ownership và audit theo NFR-06–08. [NFR trong đặc tả](../../../doc/specs/waitlist-feature.md#7-non-functional-requirements-nfr-01--nfr-08) |

## 4. Known Issues & lưu ý bàn giao cho QA

| Điều kiện trước kiểm thử E2E | Rủi ro hiện tại | Điều kiện QA kiểm tra để đóng |
| --- | --- | --- |
| **REL-01 — T005/T006** | Staff có thể sửa hoặc mở slot đang giữ do bước kiểm tra và ghi tách rời, chưa xét hold. Đường đặt trực tiếp hiện dựa vào trạng thái slot. | Khóa slot và kiểm tra hold trong cùng transaction trên các đường ghi liên quan. Khi hold đã commit, sửa/mở slot và đặt trực tiếp phải nhận 409 theo hợp đồng. Chạy tranh khóa và đối chiếu offer, hold, slot, appointment sau commit. |
| **FUNC-01 — T002/T005/T009** | T007 chạy được với fixture, nhưng startup MedBook chưa triển khai schema, producer sự kiện và scheduler. | Áp dụng migration vào DB mới và DB nâng cấp. Hủy lịch và mở lại slot qua API phải ghi sự kiện cùng commit. Scheduler phải cấp offer từ sự kiện thật, bỏ qua sự kiện đã xử lý và tiếp tục công việc sau restart. Kiểm tra seed không ghi đè trạng thái đã commit khi khởi động lại. |
| **SEC-01 — route quản lý slot** | Role Staff được kiểm tra, nhưng `id` trong body của `PUT /api/slots/:id` có thể thay đích cập nhật. | Dùng ID trong path làm đích duy nhất. Request có `id` trong body trả 400 và mọi slot liên quan giữ nguyên. Kiểm tra role sai trả 403 và ảnh hưởng dữ liệu bằng 0. |

QA có thể chạy `npm test` ngay từ thư mục `medbook/` với `DATABASE_URL` trỏ tới DB test được phép reset. Test core tạo sự kiện bằng fixture. Chỉ bắt đầu luồng E2E sau khi ba điều kiện trong bảng được xác nhận. [Review report](review-report.md#4-rủi-ro-còn-lại-khi-bàn-giao)

## 5. Kết luận

- **Đề xuất của AI:** Bàn giao T007 Core Engine cho QA ở cấp service và PostgreSQL. Dùng bộ kiểm thử hiện hành làm mốc hồi quy cho xếp hạng, deadline, giữ slot, rollback và tranh khóa. Nghiệm thu E2E sau khi đóng REL-01, FUNC-01 và SEC-01.
- **Quyết định cuối cùng của Human (Nhóm 25):** `PASS – Ready for QA (Scope: T007 Core Engine)`.
