# Architecture Decision — Quản lý linh hoạt danh sách chờ

**MedBook · Activity 2 · Bước 3 · Đánh giá của AI và quyết định của nhóm**

Nguồn đánh giá: [Architecture Alternatives](ArchitectureAlternatives.md), [Impact Analysis](ImpactAnalysis.md), [Business Rules](../day1/BusinessRules.md), [Prioritized Backlog](../day1/PrioritizedBacklog.md), [Requirement Review](../day1/RequirementReview.md), [hiện trạng thành phần và luồng](../../context/boi-canh-chung/06-thanh-phan-va-luong.md), [hiện trạng dữ liệu](../../context/boi-canh-chung/04-du-lieu.md). Điểm số là nhận định của AI để so sánh, không phải quyết định nghiệp vụ đã được Human phê duyệt.

## 1. Phân tích và khuyến nghị của Software Architect

**Khuyến nghị tạm thời: Option B — sự kiện bền vững trong PostgreSQL, worker cùng ứng dụng.** B bảo toàn API hủy/mở slot và kiến trúc Express–PostgreSQL hiện tại, đồng thời ghi trigger trong cùng commit với thay đổi appointment/slot. Điều này giải quyết rủi ro lớn của A: hủy lịch đã commit nhưng tiến trình chết trước khi điều phối bắt đầu. Deadline offer lưu bền vững và worker có thể quét lại sau restart, phù hợp hơn với `HT-BR-18/25`, `WL-Y-01/07`, `AC-Y07-04` và `RR-N-019`. B chưa cần một tiến trình vận hành riêng như C, phù hợp quy mô và cấu hình MedBook hiện được ghi nhận.

**A vẫn có giá trị** nếu chỉ một instance, tải nhỏ và yêu cầu offer gần như ngay trong response hủy/mở slot. Nhưng gọi điều phối sau commit không bảo đảm trigger; gọi trước commit lại kéo dài giao dịch và đặt việc gửi thông báo vào ranh giới khó rollback. Cả hai biến thể cần thiết kế bổ sung. Tác vụ quét bù đủ mạnh sẽ khiến A tiến gần B về độ phức tạp dữ liệu công việc.

**C có giá trị** nếu tải xếp hạng/gửi thông báo lớn, cần web tiếp tục phục vụ khi worker dừng, hoặc cần mở rộng năng lực xử lý riêng. Hiện [Requirement Review](../day1/RequirementReview.md) `RR-M-024` chưa có chỉ tiêu lưu lượng, độ trễ hay độ sẵn sàng; vì vậy lợi ích cô lập của C chưa đủ chứng cứ để bù chi phí vận hành. Đây là đánh giá theo hiện trạng, không phải kết luận C không cần trong tương lai.

**Điều kiện để khuyến nghị B còn hợp lệ:** ghi sự kiện atomically trong transaction hủy/mở slot; xử lý công việc và timeout có kiểm tra trạng thái mới nhất, không tạo offer/lịch trùng khi retry; chặn đặt trực tiếp trong lúc offer `pending`; sửa khe hở kiểm tra–ghi của `slotService.updateSlot` (`HT-GAP-10`); bảo toàn unique index appointment hiện có. Nếu các điều kiện này chưa được chứng minh bằng thiết kế và kiểm thử cạnh tranh, điểm tin cậy của B trong ma trận phải giảm. B cũng không tự giải quyết quyền, privacy hoặc chính sách gửi thông báo.

### Phản biện độc lập của Software Architecture Reviewer

| Luận điểm/giả định của Architect | Phản biện của Reviewer | Hệ quả đối với đánh giá |
| --- | --- | --- |
| Ghi sự kiện cùng commit khiến B không mất trigger. | Điều này đúng cho **sự kiện được ghi**, không bảo đảm worker nhận việc đúng một lần, không bỏ sót do truy vấn sai, hoặc không gửi thông báo trùng sau crash. Phải xét khoảng giữa tạo offer trong DB và gửi in-app/SMS giả lập; `RR-N-018/019` chưa chốt semantics của gửi. | Chỉ chấm B cao hơn A về khả năng khôi phục **công việc**; chưa coi B có exactly-once end-to-end. |
| Worker quét deadline 15 phút đáp ứng `HT-BR-18`. | Polling có thể xử lý **sau** deadline; cần tách thời điểm offer không còn hiệu lực với thời điểm worker đổi trạng thái. Request `Accepted` đến sau mốc 15 phút nhưng trước lần quét phải bị từ chối theo deadline, kể cả DB vẫn ghi `pending`. `Accepted` đến đúng biên mốc và timeout cạnh tranh cần kết quả first-commit-wins phù hợp quy tắc đã duyệt, không dựa vào thứ tự callback. | Cả A/B/C cần so sánh deadline ở phía server trong đường phản hồi, và có tiêu chí độ trễ timeout/đồng hồ; quy ước thời gian `RR-N-022` Cần xác nhận. |
| B chạy cùng app nên đơn giản hơn C. | Khi app dừng, cả API và worker dừng; backlog và offer hết hạn tích lũy. Khởi động hiện chạy seed có thể ghi đè slot/appointment mẫu, ảnh hưởng việc khôi phục công việc. Nếu deployment có nhiều app instance, mỗi instance có worker; thứ tự slot tuần tự `HT-BR-19` không còn hiển nhiên. | Chi phí triển khai B thấp hơn C **chỉ khi** vận hành một instance hoặc có cơ chế nhận việc và thứ tự toàn cục đáng tin cậy. |
| Dùng transaction/khóa và unique index hiện có đủ bảo vệ cạnh tranh. | Unique index chỉ ngăn hai appointment hoạt động trên **một slot**. Nó không ngăn hai offer `pending` cho cùng Patient, hai offer cho cùng slot, hoặc slot được Staff chặn/đặt trực tiếp trong lúc worker chọn ứng viên. Luồng hủy khóa appointment trước slot, trong khi đặt lịch khóa slot trước; mở slot hiện không có transaction (`HT-GAP-10`). Khóa thêm có thể gây deadlock hoặc trạng thái lệch nếu thứ tự không nhất quán. | Cần kiểm chứng các invariant trên **mọi đường ghi**: đặt trực tiếp, hủy, mở/chặn, phản hồi, timeout, thu hồi và gán thủ công. Chưa thể cho điểm tin cậy tối đa. |
| Xử lý slot theo giờ khám gần nhất có thể thực hiện bằng truy vấn hàng đợi. | Nếu hai slot cùng giờ, tie-break chưa được chốt (`RR-E-011`, `RR-A-023`). `SKIP LOCKED` hoặc nhiều worker có thể tăng throughput nhưng làm đảo thứ tự tuần tự; một worker duy nhất lại giới hạn tốc độ. Trạng thái slot có thể thay đổi giữa lúc xếp hạng và lúc giữ slot. | Thứ tự tổng thể và kiểm tra lại điều kiện tại thời điểm commit phải được làm rõ; không coi B/C tự động đúng `HT-BR-19`. |
| Option B là cân bằng tốt nhất. | Nếu yêu cầu offer phải xuất hiện ngay khi API hủy trả về và chỉ chạy một instance nhỏ, A có thể tốt hơn về độ trễ và công sức, miễn có cơ chế bù trigger được kiểm chứng. Nếu cần web tiếp tục phục vụ khi worker lỗi hoặc có chỉ tiêu tải/độ sẵn sàng cao, C có thể tốt hơn. | Khuyến nghị B có điều kiện; cần số đo/SLAs (`RR-M-024`) và quy mô vận hành thực tế để giữ hoặc thay đổi. |
| Giữ demo auth bảo toàn backward compatibility. | `X-Demo-User-Id` giả mạo được; waiting list thêm mức ưu tiên y tế và lý do Staff can thiệp làm tăng độ nhạy dữ liệu. Dùng lại auth hiện tại không đồng nghĩa đáp ứng Security & Privacy. Quyền xem/sửa và nội dung thông báo chưa chốt (`RR-M-009`, `RR-N-020`). | Cả ba phương án được chấm Security & Privacy thấp ngang nhau cho đến khi có quyết định về quyền và bảo vệ dữ liệu; không suy ra B an toàn hơn chỉ vì có worker. |
| Rollback B dễ vì API cũ giữ nguyên. | Giao dịch hủy/mở slot đã được mở rộng để ghi sự kiện; rollback code khi còn offer `pending` và slot đang giữ có thể làm slot kẹt hoặc cho đặt trùng. C cũng gặp vấn đề tương tự; A có thể ít dữ liệu công việc hơn nhưng vẫn có offer sống. | Cần kế hoạch chuyển đổi trạng thái/dữ liệu khi rollback, không chỉ rollback binary. Điểm rollback là tương đối, chưa phải bảo đảm. |

**Các câu hỏi chặn thiết kế chi tiết — Cần xác nhận:** nguồn và thẩm quyền mức ưu tiên y tế (`RR-A-007`); quyền và vòng đời mục chờ (`RR-M-001/009`); mốc “tạo và gửi” khi thông báo lỗi/trùng (`RR-N-018`); chuẩn giờ và xử lý offer sát giờ khám (`RR-N-022`, `RR-A-006`); slot cùng giờ và không còn ứng viên (`RR-E-011`, `RR-M-010`); trạng thái sau Staff thu hồi/gán thủ công và phạm vi audit (`RR-N-021`). Các quyết định `RR-C-003/004`, `RR-A-005`, `RR-E-012/013`, `RR-N-016/017` đã được phê duyệt trong Business Rules `HT-BR-22..25`; không mở lại ở đây.

## 2. Trade-off Matrix

Thang điểm **1–5**: 5 = phù hợp/thuận lợi nhất theo tiêu chí; 1 = bất lợi nhất. Trọng số tạm dùng: **Độ tin cậy/Concurrency ×3**, **Phù hợp kiến trúc hiện tại ×2**, tám tiêu chí còn lại ×1. Trọng số phản ánh trọng tâm luồng offer/timeout và ưu tiên Reuse của yêu cầu này; nhóm có thể đổi trước khi quyết định. Không dùng điểm để thay thế việc chứng minh các invariant.

| Tiêu chí | Trọng số | A | B | C | Căn cứ chấm điểm |
| --- | ---: | ---: | ---: | ---: | --- |
| Phù hợp kiến trúc hiện tại | 2 | 5 | 4 | 3 | A ở nguyên request/service; B thêm worker nội bộ và DB công việc; C thêm tiến trình vận hành. |
| Độ đơn giản triển khai | 1 | 5 | 4 | 2 | A ít bộ phận; B cần nhận việc/retry; C cần triển khai và giám sát web–worker. Điểm A chưa tính đầy đủ cơ chế bù trigger. |
| Khả năng bảo trì | 1 | 3 | 4 | 4 | B/C tách điều phối khỏi request; A gắn mạnh vào luồng hủy/mở slot. C cần quản lý hợp đồng giữa tiến trình. |
| Khả năng mở rộng | 1 | 2 | 3 | 5 | C mở rộng worker độc lập; B chia sẻ tài nguyên web; A tăng thời gian request. Thứ tự tuần tự giới hạn cả B/C. |
| Độ tin cậy/Concurrency | 3 | 2 | 4 | 4 | B/C giữ trigger và deadline bền vững; A có khe hở sau commit. Không phương án nào tự giải quyết giao hàng thông báo, thứ tự khóa hoặc first-commit-wins. |
| Security & Privacy | 1 | 2 | 2 | 2 | Cùng dùng demo auth và có dữ liệu y tế/offer mới; quyền, nội dung thông báo, audit Cần xác nhận. |
| Chi phí vận hành | 1 | 5 | 4 | 2 | A một tiến trình không hàng đợi; B thêm giám sát backlog DB; C thêm tiến trình và triển khai. |
| Khả năng rollback | 1 | 3 | 4 | 3 | B có trạng thái công việc bền vững giúp nhận diện phần chưa xử lý; cả ba phải xử lý offer/slot còn sống khi rollback. |
| Phù hợp đội ngũ | 1 | 5 | 4 | 2 | Giả định đội ngũ quen Express/PostgreSQL hiện tại, chưa có năng lực vận hành worker riêng được chứng minh; **Cần xác nhận** với nhóm. |
| Thời gian triển khai | 1 | 5 | 3 | 2 | A ít thay đổi ban đầu; B cần thêm công việc bền vững; C thêm cấu hình và kiểm thử vận hành. Chưa có ước lượng thực tế từ nhóm. |
| **Tổng có trọng số / 65** | **13** | **46** | **48** | **40** | Điểm chỉ hỗ trợ thảo luận; B hơn A 2 điểm, khoảng cách nhỏ và phụ thuộc giả định. |

**Kiểm tra độ nhạy.** Nếu mọi tiêu chí bằng trọng số 1, A đạt **37/50**, B **36/50**, C **29/50**: A đứng đầu. Nếu Reliability/Concurrency là tiêu chí quan trọng nhất như trọng số trên, B đạt **48/65**, A **46/65**. Điều này cho thấy khuyến nghị B **không áp đảo**; nhóm cần xác nhận mức độ ưu tiên, quy mô và SLA trước khi chốt.

## 3. Architecture Decision

| Phương án AI đề xuất cao nhất | Phương án nhóm lựa chọn | Lý do lựa chọn | Trade-off chấp nhận | Rủi ro còn lại & Hướng kiểm soát |
| --- | --- | --- | --- | --- |
| **Option B** — điểm cao nhất theo ma trận có trọng số. | **Option B — Modular Event-Driven nội bộ kết hợp DB-backed Scheduler trên hệ thống MedBook hiện có.** | Tận dụng PostgreSQL transaction và row-level locking (`SELECT ... FOR UPDATE`) hiện có để chống race condition giữa Patient bấm `Accept`, job timeout và Staff can thiệp; tái sử dụng cơ chế xác thực, các bảng dữ liệu và API cốt lõi của MedBook; không phát sinh chi phí vận hành hạ tầng microservice riêng như Option C. | Chấp nhận tăng độ phức tạp quản lý trạng thái offer và tác vụ quét hết hạn sau 15 phút bên trong ứng dụng hiện tại; khả năng mở rộng độc lập thấp hơn Option C. | Rủi ro mất timer khi server restart: lưu mốc `expires_at` trong PostgreSQL và chạy periodic sweep job để phục hồi sau restart. Tranh chấp tại giây cuối giữa `Accept`, timeout và can thiệp Staff: dùng optimistic/pessimistic locking để bảo đảm chỉ thao tác hợp lệ commit trước được ghi nhận. |

Quyết định trên do nhóm cung cấp. Các điểm còn **Cần xác nhận** trong Requirement Review vẫn là đầu vào cho thiết kế chi tiết; quyết định kiến trúc này không tự chốt quy tắc nghiệp vụ còn thiếu.
