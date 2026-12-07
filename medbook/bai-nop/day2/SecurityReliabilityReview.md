# Security & Reliability Review — Architecture Blueprint Option B

**MedBook · Activity 2 · Bước 5 · Góc nhìn Software Architecture Reviewer độc lập**

Nguồn review: [Architecture Blueprint](ArchitectureBlueprint.md), [Architecture Decision](ArchitectureDecision.md), [Business Rules](../day1/BusinessRules.md), [Acceptance Criteria](../day1/AcceptanceCriteria.md), [Prioritized Backlog](../day1/PrioritizedBacklog.md), [Requirement Review](../day1/RequirementReview.md), [hiện trạng dữ liệu](../../context/boi-canh-chung/04-du-lieu.md), [hiện trạng luồng](../../context/boi-canh-chung/06-thanh-phan-va-luong.md), [khoảng trống](../../context/boi-canh-chung/08-khoang-trong.md). Đây là review thiết kế, chưa xác nhận implementation hoặc kết quả kiểm thử. Mitigation là đề xuất kỹ thuật; các quyết định nghiệp vụ còn mở vẫn ghi **Cần xác nhận**.

## 1. Security & Privacy

- **Danh tính và quyền:** Blueprint dùng lại `X-Demo-User-Id`, vốn có thể giả mạo; role middleware chỉ phân biệt `patient`/`staff`. Offer response phải kiểm tra `patient_id` từ người dùng đang xác thực so với chủ offer trong service; Staff intervention phải kiểm tra role và lý do. Nếu không, một Patient có thể nhận slot của người khác hoặc thu hồi offer. Quyền ghi danh, xem, sửa và rút mục chờ chưa được duyệt (`HT-BR-02/03/21`, `AC-P05-03`, `RR-M-009`). Dùng lại demo auth phù hợp hiện trạng nhưng **không** được coi là kiểm soát danh tính đủ mạnh cho dữ liệu y tế thật; phạm vi triển khai ngoài demo **Cần xác nhận**.
- **Dữ liệu nhạy cảm:** Mức ưu tiên y tế, số điện thoại, lý do can thiệp và nội dung offer có thể tiết lộ thông tin bệnh nhân. API mới cần trả dữ liệu tối thiểu theo vai trò, không lấy toàn bộ bản ghi DB làm response; kênh SMS giả lập cần quy định nội dung nào được gửi và ai được xem lịch sử. Quy tắc phân loại, che/mã hóa và thời hạn lưu **Cần xác nhận** (`HT-BR-17/20/21`, `RR-N-020/021`).
- **Notification và event payload:** `SlotAvailable` chỉ cần mã định danh nguồn/slot, không cần tên hay mức ưu tiên y tế. `OfferIssued` không nên mang bản sao dữ liệu y tế vào log/công việc nếu có thể tra cứu có kiểm soát. Đây là giảm bề mặt lộ dữ liệu, chưa thay thế chính sách privacy (`WL-Y-06`, `HT-BR-20`, `RR-N-020`).

## 2. Concurrency & Data Consistency

### Tình huống bắt buộc 1 — Hai Patient cùng `Accept` một slot, hoặc Staff can thiệp đồng thời

**Đường xảy ra:** Worker/retry có thể tạo hai offer cho cùng slot nếu ràng buộc chỉ kiểm tra ở code; hai Patient gửi `Accepted` gần như cùng lúc. Một biến thể khác là Staff gán thủ công/thu hồi offer trong khi Patient `Accepted`. Blueprint có `slot_dispatch_holds`, `slot_offers`, unique index appointment và đề xuất khóa, nhưng chưa mô tả thứ tự khóa hay constraint cụ thể.

**Tác động:** Hai phản hồi cùng được báo thành công, một appointment thất bại ở unique index; offer và slot lệch trạng thái; hoặc Staff ghi đè kết quả Patient. Chỉ mục `one_active_appointment_per_slot` ngăn hai *appointment hoạt động* nhưng không ngăn hai offer `pending` hay hai hold cho cùng slot (`HT-BR-07/19/24`, `RR-N-016/017`).

**Mitigation đề xuất:** Ràng buộc ở DB tối đa một hold hiệu lực/slot, một offer `pending`/slot và một offer `pending`/Patient; thực hiện chuyển `pending → Accepted` cùng tạo appointment `booked` và kết thúc hold trong một transaction. `Accept`, timeout và Staff intervention phải dùng cùng thứ tự khóa có tài liệu hoặc cùng cập nhật có điều kiện; kiểm tra số dòng được cập nhật, rollback toàn bộ khi thua tranh chấp, trả lỗi nghiệp vụ rõ ràng. Kiểm tra lại slot, appointment trùng giờ và quyền sở hữu dưới transaction. Kiểm thử đồng thời ít nhất các cặp `Accept`–`Accept`, `Accept`–timeout, `Accept`–thu hồi, `Accept`–gán thủ công và đặt trực tiếp–tạo offer, cùng tình huống deadlock/retry (`AC-P05-01/03/05`, `HT-BR-22/23/24`).

**Điểm chưa chốt:** `HT-BR-24` đã quyết định first-commit-wins, nhưng trạng thái offer/thông báo sau khi Patient thua xung đột và quan hệ gán thủ công với offer `pending` vẫn **Cần xác nhận** (`AC-P05-05`, `RR-N-021`). Không suy ra rằng Staff luôn có ưu tiên hơn Patient.

### Các đường ghi khác

- Hủy appointment hiện khóa appointment trước rồi cập nhật slot; đặt lịch hiện khóa slot trước. Mở lại slot hiện kiểm tra rồi ghi **ngoài** transaction (`HT-GAP-10`). Thêm lock cho hold/offer mà không thống nhất thứ tự có thể tạo deadlock. Blueprint đã nhận diện nhưng chưa có sơ đồ thứ tự khóa cho tất cả đường ghi; đây là điều kiện cần trước triển khai (`HT-BR-24`).
- `HT-BR-19` yêu cầu xử lý slot tuần tự theo giờ khám gần nhất. Hai worker trong hai app instance có thể cùng nhận sự kiện hoặc xử lý slot sau trước slot gần giờ hơn. Không dùng `SKIP LOCKED` mà không đánh giá ảnh hưởng đến thứ tự. Tie-break khi cùng giờ vẫn **Cần xác nhận** (`RR-E-011`, `RR-A-023`).
- Trong khoảng giữa hủy/mở slot commit và worker tạo hold, slot là `available` nên API đặt trực tiếp có thể thắng. Blueprint M3/E3 có kiểm tra lại; đây là kết quả cạnh tranh hợp lệ theo first-commit-wins, nhưng yêu cầu phản hồi cụ thể khi worker không còn slot **Cần xác nhận** (`AC-Y06-05`, `HT-BR-24`).
- Nếu `Declined`/`Expired` đã kết thúc offer nhưng hold tiếp tục giữa hai lượt, mọi đường đọc/ghi phải kiểm tra hold, kể cả `POST /api/appointments`, slot list và thao tác Staff. Nếu chỉ lọc `slot_offers.status=pending`, slot giữ giữa hai lượt sẽ bị hiểu nhầm là slot bị Staff chặn hoặc được mở sai (`HT-BR-23`).

## 3. Failure Handling & Recovery

### Tình huống bắt buộc 2 — Gửi notification thất bại nhưng 15 phút vẫn chạy

**Đường xảy ra:** Blueprint M5 tạo offer `pending`, M6 gửi in-app/SMS giả lập ngoài transaction. Tiến trình chết, kênh lỗi hoặc gửi chậm sau commit; `expires_at` vẫn được ghi và sweeper tiếp tục đếm. Patient không hề biết mình có offer, trong khi slot bị giữ và lượt người khác bị trì hoãn.

**Tác động:** Bệnh nhân mất cơ hội phản hồi; slot hết hạn mà chưa có thông báo; retry có thể gửi offer trùng hoặc gửi sau khi offer đã `Expired`. Câu “15 phút từ lúc tạo và gửi” của `HT-BR-18` không có nghĩa rõ khi tạo thành công nhưng gửi thất bại. `AC-Y06-01` yêu cầu Patient nhận thông báo kèm hạn; blueprint chưa chứng minh điều đó trong nhánh lỗi (`WL-P-04`, `WL-Y-06`, `RR-N-018`).

**Mitigation đề xuất:** Lưu công việc gửi bền vững cùng offer, theo dõi trạng thái gửi và một định danh dedupe; worker kiểm tra offer còn hợp lệ trước mỗi lần gửi và không gửi offer hết hạn. Tách `created_at`, thời điểm ghi nhận gửi thành công và `expires_at`; không tự ấn định deadline khi chưa rõ “gửi thành công” với in-app/SMS giả lập. Cần quyết định: thông báo in-app được coi là gửi khi bản ghi đã lưu hay khi Patient có thể đọc, SMS lỗi thì có giữ offer/chuyển lượt hay thử lại, thời gian thử lại có làm thay đổi deadline hay không. Đây là **quyết định Human** (`HT-BR-18/20`, `RR-N-018/022`). Không khẳng định exactly-once delivery từ transaction PostgreSQL khi bên gửi nằm ngoài DB.

### Tình huống bắt buộc 3 — `Accepted` ngay sau khi offer đã hết hạn

**Đường xảy ra:** `expires_at` đã qua nhưng periodic sweep chưa chạy nên DB còn `pending`; Patient nhấn `Accepted` trong khoảng này. Hoặc sweep và request cùng bắt đầu ở giây cuối.

**Tác động:** Nếu API chỉ kiểm tra `status=pending`, lịch `booked` có thể được tạo sau hạn, vi phạm `HT-BR-18` và lấy slot khỏi lượt kế tiếp. Nếu API và sweep đọc đồng hồ khác nhau, một request có thể được coi hợp lệ ở web nhưng quá hạn ở DB (`WL-Y-08`, `AC-P05-04`, `AC-Y07-04`, `RR-N-022`).

**Mitigation đề xuất:** Trong transaction phản hồi, so sánh deadline bền vững với **một nguồn thời gian đã thống nhất**, cùng điều kiện chuyển trạng thái; không dựa vào trạng thái do sweep cập nhật hay đồng hồ trình duyệt. Nếu đã quá hạn, không tạo appointment và để/đẩy quá trình chuyển `Expired` đúng một lần. Sweep chỉ chuyển `pending` đến hạn; nếu `Accepted` hợp lệ đã commit trước hạn thì sweep không được ghi đè. Cách xử lý tại đúng mốc bằng nhau, độ trễ sweep và thông báo lỗi **Cần xác nhận**; không tự thêm quy tắc “gia hạn” (`HT-BR-18/24`, `RR-N-022`).

### Crash, restart và giao hàng lặp

- DB-backed scheduler chỉ an toàn khi `expires_at`, sự kiện `SlotAvailable` và công việc chuyển lượt đều bền vững; sau restart quét lại **cả** offer quá hạn **và** event/công việc chưa xử lý. Worker phải có dedupe; xử lý xong công việc và ghi kết quả cần có ranh giới transaction rõ để crash giữa hai bước không tạo offer thứ hai (`WL-Y-01/07`, `HT-BR-19/24/25`, `RR-N-019`).
- Seed hiện chạy mỗi lần khởi động và có thể hồi sinh appointment mẫu hoặc ghi đè slot (`HT-GAP-01/02`). Nếu không sửa, recovery dựa trên DB có thể phục hồi offer trên dữ liệu slot đã bị thay đổi, hoặc app không khởi động được do vi phạm unique index. Đây là blocker kỹ thuật của Option B, không chỉ là vấn đề dữ liệu demo (`WL-Y-07`, `RR-N-019`).
- PostgreSQL không có sẵn bảo đảm “đã gửi SMS đúng một lần”. Khi gửi thành công rồi crash trước khi đánh dấu, retry có thể gửi lại. Chính sách retry, dedupe, thông báo lỗi và có tiếp tục nghiệp vụ hay không **Cần xác nhận** (`HT-BR-20`, `RR-N-018`).

## 4. Business Risks

- **Ưu tiên y tế không có nguồn:** `patients` hiện không lưu mức ưu tiên; blueprint chưa có quyền nhập/sửa, nguồn và thời điểm hiệu lực. Xếp hạng đúng về mặt SQL vẫn có thể sai nghiệp vụ. **Cần xác nhận** với Business Owner/Medical Governance (`HT-BR-17`, `RR-A-007`).
- **Slot sát giờ và múi giờ:** Slot lưu `date`/`time` không có múi giờ, còn `expires_at` dự kiến là thời điểm tuyệt đối. Chưa có ngưỡng gửi offer cho slot gần giờ khám, chuẩn múi giờ, hoặc tie-break slot cùng giờ. Điều phối có thể gửi offer 15 phút cho một giờ khám đã qua. **Cần xác nhận** (`HT-BR-18/19`, `RR-A-006/E-011/N-022/A-023`, `HT-GAP-23`).
- **Vòng đời mục chờ và can thiệp:** Trạng thái mục chờ, điều kiện rút tên, trạng thái sau thu hồi và gán thủ công khi có offer `pending` còn trống. Blueprint đánh dấu đúng nhưng luồng `WL-P-01`, `WL-S-02/04`, `WL-Y-11` chưa thể hoàn tất nghiệp vụ mà không có quyết định Human (`RR-M-001/009`, `RR-E-015`, `RR-N-021`).
- **Phạm vi thông báo:** `HT-BR-20` nêu thông báo hết hạn/xác nhận cho Patient và lấp slot cho Staff/Doctor, trong khi `WL-P-06` và `WL-Y-09` được Human hạ xuống Should Have. Cần ghi rõ release nào chịu trách nhiệm từng thông báo; không âm thầm xóa rule hoặc nâng story khỏi backlog (`RR-N-018/020`).

## Top Risk Review

| Tình huống rủi ro | Tác động | Mitigation đề xuất | Human cần quyết định? |
| --- | --- | --- | --- |
| Hai Patient cùng `Accept` một slot; Staff gán/thu hồi đồng thời (`HT-BR-24`, `AC-P05-05`) | Hai kết quả được báo thành công, offer/appointment lệch; có thể lộ lỗi unique index. | Constraint cho hold/offer `pending`, giao dịch chung offer–appointment–slot, thứ tự khóa thống nhất, cập nhật có điều kiện, test race và deadlock. | **Có** — trạng thái/thông báo cho bên thua và quy tắc gán thủ công khi có offer (`RR-N-021`); first-commit-wins đã chốt. |
| Notification thất bại nhưng offer vẫn hết hạn sau 15 phút (`HT-BR-18/20`, `AC-Y06-01`) | Patient mất cơ hội, slot bị giữ vô ích hoặc nhận thông báo đã quá hạn. | Công việc gửi bền vững, trạng thái giao hàng/dedupe, kiểm tra offer trước retry; xác định mốc gửi thành công trước khi tính hạn. | **Có** — nghĩa của “tạo và gửi”, retry, có tiếp tục đếm hạn khi gửi lỗi (`RR-N-018/022`). |
| `Accepted` ngay sau `expires_at`, sweep chưa chạy (`HT-BR-18/24`, `AC-P05-04`) | Tạo lịch sau hạn hoặc tranh chấp với ứng viên tiếp theo. | So sánh deadline trong transaction phản hồi bằng nguồn giờ thống nhất; sweep chuyển có điều kiện, một kết quả commit. | **Có** — quy ước thời gian ở đúng biên và mã lỗi (`RR-N-022`); từ chối sau hạn đã chốt. |
| Restart giữa ghi offer, gửi thông báo và đánh dấu công việc (`WL-Y-06/07`, `RR-N-019`) | Bỏ sót offer/chuyển lượt hoặc gửi trùng. | Quét lại event/offer/công việc từ PostgreSQL, idempotency key và kiểm tra trạng thái trước gửi; không dùng timer RAM làm nguồn sự thật. | **Có** — chính sách retry/gửi trùng và độ trễ khôi phục (`RR-N-018/019`). |
| Seed ghi đè slot/appointment khi restart (`HT-GAP-01/02`, `HT-BR-23`) | Offer giữ slot không còn khớp lịch; app có thể không lên. | Loại bỏ hành vi seed ghi đè dữ liệu nghiệp vụ sau khởi tạo; kiểm thử restart với offer đang `pending`. | **Không** cho sửa lỗi kỹ thuật; **Có** nếu thay đổi chính sách dữ liệu mẫu/vận hành được yêu cầu. |
| Hai app instance xử lý event slot theo thứ tự khác nhau (`HT-BR-19`, `RR-E-011`) | Đảo thứ tự slot gần giờ, hai offer `pending` cho một Patient. | Điều phối tuần tự có kiểm soát và ràng buộc DB; kiểm thử nhiều instance, không suy ra thứ tự từ `SKIP LOCKED`. | **Có** — tie-break và chỉ tiêu throughput/độ trễ (`RR-E-011`, `RR-M-024`). |
| Giả mạo `X-Demo-User-Id`, lộ mức ưu tiên/yêu cầu chờ (`HT-BR-02/03/17`, `RR-N-020`) | Người khác xem/đổi dữ liệu hoặc phản hồi offer thay Patient. | Kiểm tra ownership/role tại service, dữ liệu trả tối thiểu; đánh giá thay demo auth nếu dùng ngoài demo. | **Có** — phạm vi triển khai, ma trận quyền và chính sách privacy (`RR-M-009`, `RR-N-020`). |
| Không có ưu tiên y tế đáng tin cậy hoặc slot đã quá sát giờ (`HT-BR-17/18`, `RR-A-006/007`) | Xếp sai người hoặc gửi offer không thể sử dụng. | Không coi dữ liệu thiếu là mức mặc định; chặn hoàn tất thiết kế xếp hạng trước khi xác nhận nguồn dữ liệu và chính sách thời gian. | **Có** — Business Owner/Medical Governance quyết định (`RR-A-006/007`). |

**Kết luận review:** Blueprint bao phủ các khối chính của Option B, nhưng chưa đủ để triển khai an toàn cho notification, quyền/dữ liệu y tế và các trạng thái sau can thiệp. Các quyết định đã chốt `HT-BR-22..25` giữ nguyên; mitigation trên là hướng kiểm soát kỹ thuật hoặc câu hỏi mở, không phải Business Rule mới.
