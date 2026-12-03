# 03 — Architecture Decision Analysis: Dynamic Appointment Rescheduling & Waiting List Management

**Ngày:** 2026-12-03  
**Trạng thái:** Đánh giá và khuyến nghị của AI; **chưa có quyết định kiến trúc của Human**.  
**Đầu vào:** [feature spec](../../specs/001-dynamic-appointment-waitlist/spec.md), [02-impact-analysis](./02-impact-analysis.md), [03-architecture-alternatives](./03-architecture-alternatives.md), [constitution](../../.specify/memory/constitution.md).

## 1. Phạm vi quyết định và điều kiện tiên quyết

Quyết định cần so sánh là **cách tổ chức việc chọn candidate, tạo offer, xử lý timeout và phản hồi**, không chọn API/schema hay chính sách nghiệp vụ. A xử lý trong request/service hiện có; B điều phối trong process ứng dụng với state bền ở PostgreSQL; C dùng worker riêng với hàng việc bền. Ba phương án được mô tả trong [03-architecture-alternatives](./03-architecture-alternatives.md).

[constitution.md](../../.specify/memory/constitution.md) hiện là **template chưa điền tên dự án, nguyên tắc hoặc ngày ratify**; nó không cung cấp constraint có thể áp dụng. Nguồn constraint cụ thể cho MedBook là [10-nguyen-tac-va-rang-buoc.md](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md): giữ hợp đồng 16 endpoint và 14 test, không thêm dependency runtime, route/service/repository, SQL tham số hóa, an toàn đồng thời, quyền sở hữu và lỗi không lộ chi tiết kỹ thuật. Các mục này là **cổng bắt buộc**, không phải điểm số có thể bù trừ. Biến thể C dùng broker/thư viện queue runtime mới vi phạm nguyên tắc II nếu chưa được duyệt ngoại lệ; ma trận chỉ chấm **C dùng PostgreSQL và `pg` hiện có**. A thuần không đáp ứng yêu cầu tự timeout đúng hạn khi không có request; nếu BR-10/13 xác nhận yêu cầu đó thì A bị loại, bất kể tổng điểm.

Theo [spec](../../specs/001-dynamic-appointment-waitlist/spec.md), Must Have **có điều kiện** gồm US-01/02/03/04/06/07/09/10/11; US-05/08 là Should. US-06/07/03 được chọn cho vòng AC đầu. [BusinessRules](./BusinessRules.md) vẫn ghi BR-01–24 `OPEN`, [AcceptanceCriteria](./AcceptanceCriteria.md) chưa có AC feature mới. AC-HT-01/02/03 trong spec chỉ ghi bất biến hiện trạng, không chứng minh giải pháp mới đáp ứng AC. Vì vậy điểm số dưới đây là **ước lượng có điều kiện**, không phải kết quả test hay phê duyệt release.

## 2. Tiêu chí, trọng số và cách chấm

Thang điểm 1–5: **1** = rủi ro/chi phí rất cao hoặc độ phù hợp thấp; **3** = đáp ứng có điều kiện với rủi ro đáng kể; **5** = phù hợp mạnh với ít điểm bất lợi tương đối. Điểm cao luôn tốt hơn. Tổng quy đổi = Σ(trọng số × điểm) / 5; tối đa 100. Trọng số phản ánh MedBook là demo một app + PostgreSQL, yêu cầu thay đổi tối thiểu nhưng có luồng timeout và cạnh tranh slot mới. Đây là đề xuất trọng số của AI để Human xem xét, không phải ưu tiên đã được Business Owner duyệt.

| Tiêu chí | Trọng số | Vì sao có ý nghĩa cho MedBook |
| --- | ---: | --- |
| Đáp ứng Must Have có điều kiện | 20% | US-01/02/03/04/06/07/09/10/11 tạo chuỗi slot→candidate→offer→phản hồi→điều phối tiếp; US-09 đòi xử lý hết hạn theo BR-10/13 còn mở. |
| Backward compatibility | 15% | [10 §I](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md) yêu cầu giữ 16 hợp đồng và 14 test; [impact §3](./02-impact-analysis.md) xác định các điểm chạm slot/appointment. |
| Consistency / concurrency | 15% | Accept cạnh tranh với booking trực tiếp, timeout, sửa slot; AC-HT-01/02, HT-BR-07, BR-15/20 và khe hở HT-GAP-10. |
| Reliability / recovery | 15% | Offer có hạn và điều phối sau restart; BR-10/13/22, HT-GAP-01/02 về seed và khởi động. |
| Security / privacy | 10% | US-01/02/03/11 liên quan dữ liệu bệnh nhân/ưu tiên; BR-16/18, HT-GAP-12 về demo auth giả mạo được. |
| Độ phức tạp thay đổi | 8% | [10 §II–V](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md) giới hạn stack và cách bảo vệ trạng thái; [impact §2](./02-impact-analysis.md) chỉ ra nhiều điểm tích hợp. |
| Chi phí vận hành | 7% | [docker-compose.yml](../../docker-compose.yml) hiện chỉ có app và DB; C thêm worker, B thêm việc chạy nền trong app. |
| Khả năng bảo trì | 5% | [06 thành phần](../../context/boi-canh-chung/06-thanh-phan-va-luong.md) mô tả service/repository; logic matching/offer/timeout cần có ranh giới dễ kiểm tra theo nguyên tắc III/VI. |
| Rollback | 5% | US-03 có thể tạo appointment không thể tự đảo khi tắt feature; BR-11/22 và [03 alternatives](./03-architecture-alternatives.md) yêu cầu xử lý offer đang mở. |
| **Tổng** | **100%** | |

**Thời gian triển khai:** Không đưa vào điểm số vì bốn tài liệu nguồn không có ước lượng nhân lực, năng suất, volume hoặc benchmark lịch thực hiện. Có thể suy ra **thứ tự độ phức tạp tương đối** A < B < C từ số process/điểm vận hành, nhưng không chuyển thành ngày hoặc cam kết deadline. Nếu sau này có ước lượng được review, cần phân bổ lại trọng số về 100% và chấm lại.

## 3. Trade-off Matrix

Điểm trong mỗi ô kèm lý do và mã/bằng chứng. “Có thể” nghĩa là phương án có đường đáp ứng nếu các BR/AC được xác nhận và cơ chế cần thiết được thiết kế; không phải chức năng đã tồn tại.

| Tiêu chí (trọng số) | A — service đồng bộ | B — điều phối trong app, PostgreSQL bền | C — worker riêng, PostgreSQL queue |
| --- | --- | --- | --- |
| Must Have (20) | **2/5.** US-01/02/03/04/06/07/10/11 có đường thực hiện; US-09 chỉ được xử lý khi có request/staff, nên không bảo đảm timeout chủ động nếu BR-10/13 yêu cầu. [03 alternatives — A](./03-architecture-alternatives.md). | **4/5.** Có đường cho toàn bộ US Must, kể cả US-09/10 khi app chạy; thời hạn và outcome vẫn phụ thuộc BR-09/10/13/19/22. [03 alternatives — B](./03-architecture-alternatives.md). | **4/5.** Có đường cho toàn bộ US Must, worker xử lý US-09/10 không phụ thuộc traffic app khi worker chạy; vẫn phụ thuộc BR-09/10/13/22 và độ bền queue. [03 alternatives — C](./03-architecture-alternatives.md). |
| Compatibility (15) | **4/5.** Một app, nhưng mở rộng [appointmentService.js](../../src/services/appointmentService.js)/[slotService.js](../../src/services/slotService.js) có thể ảnh hưởng HT-API-10/11/12/16; phải giữ [10 §I](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md). | **4/5.** State và việc nền có thể bổ sung bên cạnh luồng cũ, song các trigger slot/hủy vẫn chạm HT-API-10/11/16; contract cũ phải giữ ([impact §2–3](./02-impact-analysis.md)). | **3/5.** API cũ có thể giữ, nhưng app phải ghi việc bền nhất quán với F-1/F-2/F-4 và triển khai thêm worker; rủi ro rollout lệch phiên bản cao hơn ([03 alternatives — C](./03-architecture-alternatives.md)). |
| Consistency / concurrency (15) | **3/5.** Có thể dùng khóa slot/giao dịch hiện hữu và unique index AC-HT-01, nhưng nhiều request accept/timeout, booking HT-API-12 và HT-GAP-10 vẫn tranh chấp; BR-20 chưa chốt ([migrate.js](../../src/db/migrate.js)). | **4/5.** State bền chung cho phản hồi/timeout và cơ chế claim có thể hạn chế xử lý trùng; phải xử lý nhiều timer/instance, F-1/F-4 và BR-15/20; unique index chỉ bảo vệ appointment ([03 alternatives — B](./03-architecture-alternatives.md)). | **4/5.** Claim/transaction trên PostgreSQL có thể phối hợp nhiều worker; accept từ app và timeout từ worker vẫn tranh nhau, cần policy BR-20 và invariant AC-HT-01 ([03 alternatives — C](./03-architecture-alternatives.md)). |
| Reliability / recovery (15) | **2/5.** State có thể bền, nhưng offer quá hạn sau restart chỉ được xét ở request tiếp; BR-13/22 và HT-GAP-01/02 là rủi ro ([impact §3](./02-impact-analysis.md)). | **4/5.** Đọc lại state bền sau restart và quét việc quá hạn; app tắt thì trễ đến lúc trở lại, seed hiện tại cần tránh phá trạng thái (BR-22; HT-GAP-01/02). | **4/5.** Worker độc lập với traffic/app restart và queue bền có thể quét bù; worker/DB tắt vẫn trễ, retry/đối soát phức tạp (BR-20/22; [docker-compose.yml](../../docker-compose.yml)). |
| Security / privacy (10) | **3/5.** Service có thể kiểm owner offer; auth demo vẫn giả mạo được, dữ liệu ưu tiên/consent chưa có BR-16/18 confirmed (HT-GAP-12; [impact §3](./02-impact-analysis.md)). | **3/5.** Cùng rủi ro owner/data như A; process nền cần giới hạn dữ liệu được đọc, không có quyền tự suy từ role hiện hữu (BR-16/18). | **3/5.** Cùng rủi ro owner/data; worker thêm bề mặt truy cập DB và dữ liệu nhạy cảm, cần giới hạn quyền vận hành (BR-16/18/21). Không có bằng chứng để chấm khác biệt định lượng. |
| Độ phức tạp (8) | **4/5.** Ít process mới, nhưng dễ làm service hiện có phình to/trộn trách nhiệm, trái mục tiêu phân lớp [10 §III](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md). | **3/5.** Thêm điều phối, state và quét/claim trong một app; ít biên triển khai hơn C nhưng có đồng thời nội bộ (BR-20/22; [03 alternatives — B](./03-architecture-alternatives.md)). | **2/5.** Thêm worker, queue, claim/retry, phối hợp app-worker và release; biến thể broker ngoài còn vi phạm [10 §II](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md). |
| Vận hành (7) | **5/5.** Giữ app + DB hiện có, nhưng staff/request phải đánh thức timeout; chỉ phù hợp nếu BR-13/22 chấp nhận ([03 alternatives — A](./03-architecture-alternatives.md)). | **4/5.** Một app + DB; phải theo dõi vòng quét/việc treo và ảnh hưởng tải DB, chưa có volume hoặc SLO (BR-22; [03 alternatives — B](./03-architecture-alternatives.md)). | **2/5.** Worker mới trong [docker-compose.yml](../../docker-compose.yml), cần health/monitoring/deploy riêng và xử lý queue treo (BR-22). |
| Bảo trì (5) | **3/5.** Ít thành phần nhưng logic candidate/offer/timeout trong service hiện có dễ khó cô lập; nguyên tắc III/VI và US-07/09/11 ([06 thành phần](../../context/boi-canh-chung/06-thanh-phan-va-luong.md)). | **4/5.** Có thể tách trách nhiệm điều phối trong app và dùng state chung; vẫn cần kiểm soát sự phụ thuộc của timer/claim (US-07/09/11; [03 alternatives — B](./03-architecture-alternatives.md)). | **3/5.** Ranh giới worker rõ nhưng phải duy trì hợp đồng, retry và tương thích phiên bản giữa hai process (US-09/10/11; BR-20/22). |
| Rollback (5) | **3/5.** Ít process để tắt, nhưng logic mới nằm trong service cũ; cần đối soát offer/lịch đã nhận, không tự hoàn tác US-03 ([03 alternatives — A](./03-architecture-alternatives.md)). | **4/5.** Có thể dừng điều phối mới và giữ state để đối soát; vẫn phải xử lý offer mở và kiểm contract cũ (US-03/09; BR-11/22). | **2/5.** Phải phối hợp dừng worker/app và giữ queue/offer, tránh phiên bản lệch; lịch đã nhận không thể tự đảo (US-03; BR-11/22; [03 alternatives — C](./03-architecture-alternatives.md)). |

| Phương án | Σ(trọng số × điểm) | Điểm quy đổi /100 | Điều kiện diễn giải |
| --- | ---: | ---: | --- |
| A | 302 / 500 | **60,4** | Chỉ khả thi nếu timeout theo thao tác được BR-13/22 cho phép. |
| B | 382 / 500 | **76,4** | App có thể chạy nền, PostgreSQL bền; chấp nhận trễ khi app tắt và xử lý seed/race. |
| C | 330 / 500 | **66,0** | Chỉ biến thể PostgreSQL + `pg`; có owner vận hành worker và đủ nhu cầu để biện minh. |

Điểm số không thay thế các cổng constraint hoặc BR/AC. Thay đổi trọng số ước lượng hoặc câu trả lời BR-10/13/22 có thể đảo thứ tự; chênh lệch là đánh giá tương đối, không phải dự báo hiệu năng. **Kiểm số:** 20+15+15+15+10+8+7+5+5 = 100; tổng tính từ điểm từng hàng.

## 4. AI recommendation (chưa phải quyết định)

**Đề xuất B có điều kiện** cho phạm vi demo hiện được mô tả. B có đường xử lý timeout khi không có request, lưu state bền để phục hồi sau restart, và không mặc nhiên thêm process/dependency runtime. Điều này phù hợp chuỗi US-06→07→11→02→03/04→09/10 hơn A, đồng thời ít gánh vận hành hơn C trong hiện trạng app + DB ([spec](../../specs/001-dynamic-appointment-waitlist/spec.md), [03 alternatives](./03-architecture-alternatives.md), [docker-compose.yml](../../docker-compose.yml)). Khuyến nghị này **không duyệt** BR, AC, API, schema, timer hay thuật toán matching.

**Trade-off chấp nhận nếu Human chọn B:** thêm điều phối và state/claim trong process app; quét hạn tiêu thụ tài nguyên chung; timeout bị trễ nếu app tắt; phải kiểm soát nhiều instance/timer và bảo đảm seed không làm hỏng state. Đổi lại không cần worker/broker mới và giữ khả năng rollback ở ranh giới việc điều phối mới. Việc chấp nhận độ trễ cụ thể thuộc BR-10/13/22 và Operations, chưa được AI chốt.

**Rủi ro còn lại:** (1) HT-GAP-01/02: seed có thể ghi đè trạng thái mẫu/khởi động lỗi; (2) HT-GAP-10 và tranh chấp accept/timeout/booking trực tiếp với AC-HT-01/02, BR-15/20; (3) HT-GAP-23: timezone chưa chuẩn; (4) HT-GAP-12 và BR-16/18: demo auth, quyền owner, dữ liệu y tế/consent; (5) BR-03–08: policy matching, dữ liệu ưu tiên/đồng hạng chưa chốt; (6) 14 test cũ không phủ đầy đủ feature mới ([impact §1–3](./02-impact-analysis.md), [10 §VIII](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md)). Những rủi ro này cần AC mới và kiểm chứng theo quyết định Human, không được coi là đã giảm chỉ nhờ chọn B.

**Assumptions để khuyến nghị B:** release chủ yếu là demo/mức tải vừa; app và PostgreSQL là hai dịch vụ hiện hữu; độ trễ timeout trong lúc app tắt có thể được xử lý sau restart; không có SLO yêu cầu worker hoạt động độc lập với app; không có quyết định thêm broker/runtime dependency; BR-23 chưa đưa chuyển lịch cũ vào phạm vi. Đây là giả định so sánh, không phải quyết định business.

**Khi lựa chọn có thể đổi:**

- **Sang A** nếu BR-13/22 xác nhận timeout chỉ cần được xử lý khi có request hoặc staff rà soát, có owner vận hành rõ, và mục tiêu tối thiểu hóa thay đổi vượt lợi ích xử lý chủ động. Nếu deadline tự động không phụ thuộc traffic là Must, A thuần bị loại.
- **Sang C (PostgreSQL queue)** nếu có SLO/volume đo được vượt khả năng app chung, cần tách tải hoặc worker tiếp tục hoạt động khi app ngừng, và có người trực giám sát/retry. Broker/thư viện queue mới chỉ được xét khi ngoại lệ nguyên tắc II được duyệt; không là biến thể khả thi mặc nhiên.
- **Chấm lại cả ba** nếu Q01/BR-23 đưa chuyển appointment cũ vào scope; Q06/BR-03–08 làm matching phức tạp hơn; Q08/BR-10/13/19 đặt hạn cứng/timezone; BR-16/18 đổi quyền/dữ liệu; BR-20/22 đặt mức phục hồi; BR-24 chuyển từ demo sang vận hành thật. Cần BR `CONFIRMED`, AC-US quan sát được, target/volume và ước lượng triển khai trước quyết định triển khai.

## Independent Review

**Phạm vi review:** Chỉ kiểm tra lập luận, ma trận và khuyến nghị trong tài liệu này; không xác minh lại code hoặc nguồn được dẫn. Các điểm sau là phản biện, **không sửa điểm số hay thay Human quyết định**.

| Mã | Mức | Phát hiện và bằng chứng ngay trong đánh giá | Hệ quả / điều kiện cần kiểm chứng |
| --- | --- | --- | --- |
| IR-01 | Cao | B được **4/5 cho consistency** vì “cơ chế claim có thể hạn chế xử lý trùng”, trong khi phần trade-off thừa nhận nhiều timer/instance và tranh chấp F-1/F-4. Cũng chưa có AC-US hoặc BR-20 `CONFIRMED`; AC-HT-01 chỉ bảo vệ appointment, không bảo vệ offer trùng. | Điểm 4 là đánh giá khả năng thiết kế, chưa có chứng cứ giải pháp hoạt động. Cần định nghĩa kết quả khi accept và timeout đồng thời, hai lần phát hành và booking trực tiếp; kiểm chứng theo AC mới trước khi coi rủi ro đã giảm. |
| IR-02 | Cao | B và C đều **4/5 cho recovery**, nhưng chính ma trận ghi B trễ khi app tắt, C trễ khi worker/DB tắt; cả hai chịu HT-GAP-01/02. Không có ngưỡng thời gian phục hồi trong BR-22 hay SLO đã duyệt. | Không thể diễn giải 4/5 thành cam kết xử lý đúng hạn. Cần đo thời gian quét bù, hành vi sau restart và ảnh hưởng seed trên dữ liệu trạng thái thật; BR-10/13/22 quyết định điểm phù hợp. |
| IR-03 | Cao | A được **2/5 cho Must Have** vì giả định US-09 phải tự timeout khi không có request. Tài liệu cũng nói BR-10/13 còn `OPEN` và A phù hợp nếu staff/request xử lý trễ được chấp thuận. | Điểm A phụ thuộc một cách hiểu chưa được Human chọn. Nếu timeout theo thao tác là outcome hợp lệ, phải chấm lại Must Have và reliability trước khi giữ khuyến nghị B. Nếu hạn chủ động là bắt buộc, A thuần bị loại như cổng, không chỉ bị trừ điểm. |
| IR-04 | Trung bình | Tiêu chí Must Have (20%) và reliability (15%) cùng trừ A vì timeout; consistency (15%) và rollback (5%) cùng phản ánh cạnh tranh trạng thái. Phần trọng số chưa giải thích cách tránh đếm cùng một rủi ro hai lần. | Tổng 76,4 của B có thể phóng đại lợi thế nếu người quyết định coi các tiêu chí này trùng nhau. Cần thử độ nhạy trọng số sau khi BR-10/13/20/22 được chốt. |
| IR-05 | Trung bình | A được **5/5 vận hành** vì không thêm process, nhưng chính ô điểm ghi staff/request phải đánh thức timeout. Chi phí thao tác và theo dõi thủ công chưa được tính vào vận hành (US-09/10; BR-13/22). | Nếu cần staff rà soát thường xuyên, A có thể tốn công vận hành hơn điểm hiện tại thể hiện; cần ước lượng tải việc, số offer và trách nhiệm can thiệp. |
| IR-06 | Trung bình | C chỉ được chấm ở biến thể PostgreSQL + `pg`, nhưng ô **độ phức tạp 2/5** còn viện dẫn việc broker ngoài vi phạm nguyên tắc II. Đó là biến thể bị loại khỏi phạm vi chấm. | Không dùng vi phạm của biến thể ngoài phạm vi để giảm điểm C đang xét. Nếu tính C với broker, phải đánh dấu không qua cổng constraint thay vì chấm cùng ma trận. |
| IR-07 | Trung bình | B được **4/5 rollback** vì “có thể dừng điều phối mới”, song tài liệu chưa nêu điều kiện để ngừng phát hành mà vẫn xử lý offer đang mở và phản hồi patient. A/C có cùng vấn đề lịch đã nhận không thể đảo (US-03; BR-11/22). | Điểm rollback B là giả định về ranh giới tắt/bật chưa chứng minh. Cần xác định nghĩa vụ với offer mở, dữ liệu đã ghi và phiên bản app sau rollback; chưa thể coi rollback là ưu thế chắc chắn. |
| IR-08 | Trung bình | Security/privacy cùng **3/5** cho A/B/C dù ô C nêu thêm worker có quyền DB. Việc bằng điểm là thận trọng, nhưng không thể suy ra rủi ro tương đương khi BR-16/18/21 chưa chốt và demo auth vẫn giả mạo được. | Nếu dữ liệu y tế nhạy cảm hoặc worker dùng quyền DB rộng, C có thể bất lợi hơn; nếu mọi xử lý dùng cùng quyền đã giới hạn, chênh lệch có thể nhỏ. Cần phân loại dữ liệu và quyền trước khi chấm lại. |
| IR-09 | Trung bình | Phần “thứ tự độ phức tạp tương đối A < B < C” dựa chủ yếu trên số process, trong khi A mở rộng service hiện có và có thể gánh quy tắc matching/timeout phức tạp. Không có ước lượng công việc. | Có thể dùng nhận định này như giả thuyết vận hành, không như bằng chứng về thời gian triển khai hoặc tổng effort. Cần ước lượng theo AC và điểm tích hợp sau clarification. |
| IR-10 | Cao | Cổng constraint được nêu đúng, nhưng ma trận vẫn cộng điểm cho cả phương án có điều kiện. Nếu A không qua cổng timeout, hoặc B/C không chứng minh được an toàn trạng thái/không phá hợp đồng cũ, tổng điểm không có nghĩa lựa chọn. | Trước quyết định phải đánh dấu **đạt/không đạt/chưa kiểm chứng** riêng cho 16 contract, HT-BR-07/AC-HT-01, quyền sở hữu, seed/restart, dependency; chỉ so tổng điểm các phương án qua cổng. |

**Trường hợp phương án khác có thể tốt hơn B:** A có thể phù hợp hơn cho demo do staff điều phối nếu BR-13/22 cho phép timeout theo thao tác, số offer thấp và việc kiểm tra thủ công có chi phí chấp nhận được; khi đó lợi ích bộ quét của B giảm. C có thể phù hợp hơn nếu BR-10/13/22 đặt SLO mà app tắt vẫn phải xử lý, nhiều instance hoặc khối lượng matching làm ảnh hưởng request; điều này chỉ áp dụng cho biến thể PostgreSQL + `pg` hoặc khi ngoại lệ dependency được duyệt. Cả hai trường hợp cần chấm lại trọng số và điểm theo bằng chứng mới, không suy ra chỉ từ bảng hiện tại.

**Kết luận review:** Khuyến nghị B là một giả thuyết hợp lý cho demo, nhưng các điểm 4/5 về đồng thời, recovery và rollback đang dựa vào cơ chế *có thể xây dựng*, chưa phải khả năng đã kiểm chứng. Ma trận đủ để thảo luận trade-off, chưa đủ để phê duyệt kiến trúc khi BR-01–24, AC-US, SLO và cổng constraint còn chưa đóng.

## 5. Human decision

**Phương án được chọn:** B — bộ điều phối trong process ứng dụng, PostgreSQL giữ state bền.  
**Người/role quyết định:** Người dùng (Human).  
**Ngày và nguồn quyết định:** 2026-12-03, trả lời “B” trong hội thoại này.  
**Lý do hoặc thay đổi trọng số:** Người dùng chọn B; không cung cấp lý do hoặc thay đổi trọng số. Không suy ra Human phê duyệt điểm số hay lập luận AI.  
**Trade-off/điều kiện được chấp nhận:** Chưa được Human xác nhận riêng; các BR/AC còn OPEN tiếp tục là điều kiện cần làm rõ, không mặc định đã được chấp thuận.  
