# 03 — Architecture Alternatives: Dynamic Appointment Rescheduling & Waiting List Management

**Ngày:** 2026-12-03  
**Trạng thái:** Ba phương án để so sánh; **chưa chọn phương án cuối**.  
**Căn cứ đã được Human duyệt để phân tích:** [feature spec](../../specs/001-dynamic-appointment-waitlist/spec.md) và [impact analysis](./02-impact-analysis.md). Việc duyệt hai tài liệu làm đầu vào không tự chuyển BR-01–24 thành `CONFIRMED`: [BusinessRules §D](./BusinessRules.md) vẫn ghi tất cả `OPEN`, [AcceptanceCriteria](./AcceptanceCriteria.md) chưa có AC mới. Các endpoint, dữ liệu và event dưới đây là **dự kiến để so sánh**, không phải hợp đồng đã duyệt hay bằng chứng code hiện có.

## Ranh giới chung và tiêu chí so sánh

Ba phương án cùng phải giữ request/response/mã lỗi của 16 endpoint hiện hữu và 14 test tích hợp; không thêm runtime dependency; SQL tham số hóa; route → service → repository; bảo vệ thay đổi slot bằng giao dịch/khóa dòng và bất biến tối đa một appointment active mỗi slot; kiểm quyền sở hữu ở service; không để lỗi kỹ thuật lộ ra client. Đây là ràng buộc từ [10 — Nguyên tắc](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md), [04 — Dữ liệu](../../context/boi-canh-chung/04-du-lieu.md) và [migrate.js](../../src/db/migrate.js). Bốn read route hiện hữu gọi repository trực tiếp là sai lệch đã biết, không phải tiền lệ để nhân rộng ([06 — Thành phần](../../context/boi-canh-chung/06-thanh-phan-va-luong.md)).

Không phương án nào được mặc định: `available` đồng nghĩa đủ điều kiện; offer đồng nghĩa giữ slot/booking; ưu tiên y tế hay X phút đã được duyệt; Doctor/Admin đã có tài khoản; hoặc workbook mô tả đúng code. [appointmentService.js](../../src/services/appointmentService.js) hiện chỉ đặt/hủy/xác nhận lịch; [slotService.js](../../src/services/slotService.js) chỉ tạo/sửa/xem slot. Chưa có waiting list/offer/timeout/notification ([impact analysis §1–3](./02-impact-analysis.md)). Chuyển appointment cũ sang slot mới thuộc BR-23 `OPEN`, không được nhét mặc nhiên vào bất kỳ phương án nào.

| Tiêu chí | A — request đồng bộ | B — điều phối trong process + PostgreSQL bền | C — worker riêng + hàng việc bền |
| --- | --- | --- | --- |
| Nơi chọn candidate/tạo offer | Trong request của staff hoặc request phát sinh slot | Bộ điều phối chạy trong process ứng dụng | Worker riêng xử lý việc đã ghi bền |
| Nơi xử lý timeout | Request tiếp theo hoặc staff chủ động kiểm tra | Vòng quét trong app; khôi phục từ DB sau restart | Worker quét/nhận việc đến hạn; khôi phục từ hàng việc bền |
| Độ trễ khi không có request | Không có bảo đảm nếu chỉ xử lý theo request | Phụ thuộc chu kỳ quét và app đang chạy | Phụ thuộc worker đang chạy và chu kỳ/queue |
| Process triển khai | Một app + DB hiện hữu | Một app + DB hiện hữu | App + worker + DB, hoặc thêm broker nếu chọn biến thể ngoài constraint |
| Thay đổi/vận hành tương đối | Thấp nhất, đổi lại giới hạn timeout | Trung bình | Cao nhất |
| Tình trạng constraint | Có điều kiện; không đáp ứng deadline chủ động nếu không có request | Có thể phù hợp constraint hiện tại nếu bảo vệ đồng thời và restart | Worker dùng PostgreSQL + `pg` có thể phù hợp; broker/thư viện queue mới **vi phạm II** nếu không có quyết định ngoại lệ |

## Phương án A — Xử lý đồng bộ trong service hiện có

```text
Staff/Patient request → route mới → service hiện có được mở rộng
                                   → dữ liệu chờ/offer + slot/appointment
Request sau hoặc staff kiểm tra → xét offer quá hạn → candidate tiếp
```

**Reuse / Extend / New.** Reuse định danh demo, quyền vai trò, slot/appointment repository và giao dịch booking; Extend điểm nghiệp vụ trong [appointmentService.js](../../src/services/appointmentService.js) / [slotService.js](../../src/services/slotService.js) nếu BR cho phép, cùng UI patient/staff; New dữ liệu nhu cầu chờ và offer, các thao tác service/repository cho chúng. “Service hiện có” không cho phép route viết SQL hoặc service gọi service khác; nếu mở rộng làm lẫn trách nhiệm, phương án cần đánh giá lại theo nguyên tắc III.

**Integration point.** Có thể bắt đầu từ staff yêu cầu xét một slot, hoặc sau hủy lịch / staff tạo, mở lại slot. Những trigger này là lựa chọn cần BR-01/24, không phải sự kiện đã tồn tại. Accept có thể chạm luồng booking F-1 và hủy F-2; chỉ mục duy nhất trên appointment vẫn là lớp bảo vệ cuối. Staff sửa slot F-4 có khe hở đồng thời hiện hữu (HT-GAP-10), cần tính vào rủi ro tích hợp.

**API / data / event dự kiến.** Các thao tác bổ sung có thể gồm ghi/xem nhu cầu chờ, yêu cầu xét candidate, phát hành/xem/phản hồi offer, kiểm tra offer quá hạn. Cần dữ liệu bền cho nhu cầu chờ, offer, người nhận, trạng thái và hạn nếu BR-09/10 được duyệt. Phương án này **không cần event nội bộ chạy nền**; request hoặc thao tác staff là tín hiệu xử lý. Không ấn định đường dẫn, payload, bảng/cột hay transition khi BR chưa chốt.

**US / AC / BR.** Phủ khả năng phân tích US-01/02/03/04/06/07/10/11. US-09 chỉ phủ khi staff/request tiếp theo thực hiện kiểm tra quá hạn; không đáp ứng kỳ vọng “tự xử lý tại X phút dù không ai truy cập”. US-05/08 là Should, có thể thêm khả năng xem. AC-HT-01/02/03 phải được giữ; AC-US chưa có. BR-01–20/22/24 chi phối, đặc biệt BR-09/10/13/20 vẫn `OPEN`.

**Timeout / restart / concurrency.** Hạn được lưu bền nhưng không có request thì timeout chưa được áp dụng; request đến muộn cần xét hạn trước khi phản hồi. Restart không mất trạng thái nếu dữ liệu mới không bị seed ghi đè, nhưng các offer quá hạn chỉ được xử lý ở request kế tiếp. Hai request cùng xử lý một offer/cùng slot cần chuyển trạng thái có điều kiện và khóa/unique invariant; xử lý theo request không tự loại bỏ race với HT-API-12 hoặc sửa slot. Nếu business yêu cầu hạn cứng và tự chuyển người khi không có traffic, A **không khả thi trong dạng thuần này**; thêm timer chuyển sang B.

**Ưu / nhược / chi phí vận hành.** Ít process, ít điểm hỏng mới, dễ đối chiếu luồng demo; chi phí vận hành thấp. Bù lại request có thể dài, staff/request phải kích hoạt việc quá hạn, khó bảo đảm thời điểm xử lý và dễ gắn logic điều phối vào service đang gánh booking. Phù hợp khi Operations cho phép xử lý quá hạn lúc có thao tác, lưu lượng nhỏ và workflow chủ yếu do staff khởi xướng.

**Rollback.** Ngừng hiển thị và nhận thao tác feature mới, giữ dữ liệu chờ/offer để tra cứu/khôi phục, không xóa appointment đã hình thành. Vì có thể chạm service hiện có, rollback cần kiểm lại 16 contract và 14 test; không thể hoàn tác lịch khám đã được patient nhận bằng tắt tính năng. **Assumption bắt buộc:** BR-13/22 cho phép xử lý timeout theo thao tác/kiểm tra trễ và có owner cho offer quá hạn.

## Phương án B — Bộ điều phối trong process ứng dụng, PostgreSQL giữ state bền

```text
Slot/Staff request → service → ghi trạng thái bền vào PostgreSQL
                                  ↓
                      bộ điều phối trong app → chọn candidate → tạo offer
                                  ↓
Patient response → service → DB; vòng quét app → timeout → xét người tiếp
Restart app → đọc trạng thái chưa xong từ DB → tiếp tục
```

**Reuse / Extend / New.** Reuse app process, PostgreSQL, định danh demo, slot/appointment repository, UI và chỉ mục invariant; Extend các điểm hủy/tạo/sửa slot và xử lý lỗi/khởi động ở mức cần thiết, vẫn giữ contract cũ; New bộ điều phối trong app, dữ liệu trạng thái/việc đến hạn và thao tác feature mới. Đây là một khả năng tổ chức, không bắt buộc chọn timer, polling hay một cơ chế cụ thể trước thiết kế.

**Integration point.** Khi BR-01 xác nhận nguồn slot, service ghi nhận cơ hội điều phối cùng thao tác nghiệp vụ hoặc có bước rà soát trạng thái bền. Phản hồi patient được kiểm với offer và trạng thái slot/appointment; timeout dùng cùng trạng thái bền để tránh một offer vừa accept vừa expire. [server.js](../../server.js) hiện migrate rồi seed mỗi lần start; HT-GAP-01/02 có thể phá trạng thái mẫu và khả năng phục hồi, nên đây là điều kiện thiết kế chứ không được giả định đã an toàn.

**API / data / event dự kiến.** Cùng nhóm thao tác ngoài app như A; thêm tín hiệu nội bộ “slot cần xét”, “offer đến hạn”, “offer đã phản hồi” có trạng thái bền. PostgreSQL là nguồn sự thật; timer trong process chỉ kích hoạt việc đọc/xử lý, không là nơi duy nhất giữ deadline hoặc owner. Không xác định endpoint, bảng hay định dạng event ở giai đoạn này.

**US / AC / BR.** Có đường tổ chức cho cả Must US-01/02/03/04/06/07/09/10/11; US-05/08 vẫn Should. AC-HT-01/02/03 và contract cũ phải được giữ; chưa có AC-US được duyệt. Phụ thuộc BR-01–20/22/24; BR-10/13/19 quyết định nghĩa của hạn, BR-20/22 quyết định retry và khôi phục.

**Timeout / restart / concurrency.** App có thể quét việc đến hạn khi đang chạy; khi restart, đọc lại trạng thái bền để xử lý việc còn dang dở. Nếu app tắt tại hạn, xử lý thực tế trễ cho tới khi app trở lại; cần BR-22 chấp nhận hoặc xác định điều hành. Nhiều app instance hoặc timer trùng có thể cùng chọn candidate; cần ownership/claim có điều kiện, giao dịch, khóa slot và ràng buộc duy nhất phù hợp sau khi policy được chốt. Không dựa vào bộ nhớ/timer để bảo đảm đúng một offer hoặc một appointment. F-1 booking hiện hữu và F-4 sửa slot vẫn là đối thủ đồng thời.

**Ưu / nhược / chi phí vận hành.** Tự xử lý khi app có hoạt động, khôi phục được nhờ DB, một process triển khai và không cần dependency mới; chi phí vận hành trung bình. App phải gánh cả request lẫn điều phối, vòng quét có thể cạnh tranh tài nguyên DB, restart hoặc scale nhiều instance làm xử lý trùng nếu thiếu phối hợp. Phù hợp với demo/mức tải vừa, một DB bền và khả năng chấp nhận xử lý trễ khi app tắt.

**Rollback.** Dừng bộ điều phối và thao tác phát hành mới trước, giữ state bền để đối soát offer đang mở; không tự xóa dữ liệu/lịch đã nhận. Cần kế hoạch cho offer đang chờ khi tắt tính năng và kiểm lại các luồng slot/appointment cũ. **Assumption bắt buộc:** BR-22 cho phép phục hồi sau restart với độ trễ xác định; vận hành chấp nhận điều phối chia tài nguyên với app.

## Phương án C — Worker/queue tách riêng

```text
App request → service → PostgreSQL ghi nhu cầu/công việc bền
                                ↓
                      worker process riêng → candidate → offer → timeout
                                ↓
Patient response → app service → DB ← worker kiểm kết quả / xét người tiếp
```

**Reuse / Extend / New.** Reuse app/API hiện hữu, PostgreSQL, slot/appointment invariant và dữ liệu actor; Extend các điểm tích hợp slot/appointment được BR cho phép; New worker process, cơ chế claim/retry việc bền, quan sát vận hành và quy trình deploy/rollback riêng. Biến thể dùng PostgreSQL làm hàng việc với `pg` hiện có **có thể** đi trong constraint II. Biến thể broker bên ngoài hoặc thư viện queue runtime mới **vi phạm** nguyên tắc II và ngăn xếp/triển khai một app hiện tại; không trình bày là khả thi mặc nhiên, chỉ xem xét sau quyết định ngoại lệ có thẩm quyền.

**Integration point.** App ghi cơ hội điều phối khi nguồn slot được BR-01 duyệt; worker nhận việc và xét candidate/phát hành offer. Patient xem/accept/decline qua app; worker xử lý timeout và chọn người tiếp theo. [docker-compose.yml](../../docker-compose.yml) hiện chỉ có `app` và `db`, nên worker là thay đổi vận hành thực sự. Nếu không có cơ chế ghi việc nhất quán với hủy/đặt slot, có thể mất việc hoặc xử lý slot sai trạng thái.

**API / data / event dự kiến.** API cho patient/staff vẫn là nhóm capability như A/B, không cần expose worker ra ngoài. Dữ liệu bền phải biểu diễn nhu cầu, offer, hạn và công việc/claim/retry. Tín hiệu nội bộ dự kiến: “slot cần xét”, “offer được phát hành”, “offer đã phản hồi”, “offer đến hạn”, “điều phối tiếp”; danh sách này là công cụ so sánh, không xác nhận event contract. Không quyết định dùng PostgreSQL polling, outbox hay broker ở đây.

**US / AC / BR.** Có đường tổ chức cho Must US-01/02/03/04/06/07/09/10/11 và Should US-05/08 nếu thêm hiển thị; các US vẫn phụ thuộc policy. AC-HT-01/02/03 và 16 contract cũ phải giữ; AC-US chưa có. BR-01–20/22/24 là cổng quyết định; BR-21 có thể ảnh hưởng lịch sử/quan sát, BR-17 quyết định kênh thông báo nhưng worker không tự đồng nghĩa có SMS/email.

**Timeout / restart / concurrency.** Worker có thể xử lý việc đến hạn ngay cả khi không có request, **nếu worker và DB còn chạy**; worker tắt thì việc bền tồn tại và cần quét bù khi khởi động. App restart không được làm mất hàng việc; seed hiện tại HT-GAP-01/02 là rủi ro. Claim/retry phải ngăn hai worker cùng xử lý, trong khi accept/timeout và booking trực tiếp vẫn tranh slot; DB invariant bảo vệ appointment nhưng không tự bảo vệ offer trùng. Không được coi queue giao việc đúng một lần nếu chưa có thiết kế, policy retry và AC.

**Ưu / nhược / chi phí vận hành.** Tách request khỏi điều phối, có thể xử lý timeout không phụ thuộc traffic app, cô lập tải và vận hành worker riêng. Đổi lại thêm process/giám sát/deploy, nhiều trạng thái lỗi giữa app và worker, chi phí kiểm thử và rollback cao nhất; broker ngoài còn thêm dependency và vi phạm constraint nếu chưa duyệt. Phù hợp khi volume/SLO, nhu cầu vận hành và số instance đủ để biện minh cho worker riêng, BR-22 xác định recovery và có người trực giám sát.

**Rollback.** Dừng worker/không nhận việc mới, giữ hàng việc và offer để đối soát hoặc chuyển sang xử lý theo quy trình được duyệt; không xóa dữ liệu chưa xử lý, không tự đảo appointment đã tạo. Rollback app/worker phải tương thích trạng thái bền và hợp đồng cũ. **Assumption bắt buộc:** có chủ sở hữu vận hành worker/queue, cơ chế phát hiện việc mắc kẹt và chính sách retry/đối soát BR-20/22.

## Những quyết định cần chốt trước khi chọn một phương án

| Quyết định | Vì sao có thể đổi lựa chọn |
| --- | --- |
| Q01/BR-23: lấp slot trống hay chuyển appointment cũ | Nếu chuyển lịch cũ, mọi phương án phải xét thêm hai slot và lịch cũ; phạm vi hiện tại chưa gồm điều đó. |
| Q06/BR-03–08/14/18: eligibility, ưu tiên, đồng hạng, dữ liệu nhạy cảm | Quyết định độ phức tạp/tải của matching và bảo vệ quyền; chưa thể đánh giá hiệu năng hoặc schema cụ thể. |
| Q08/BR-09/10/13/19: X, điểm bắt đầu, timezone, mức đúng hạn | Nếu phải tự hết hạn gần thời điểm thực dù không có request, A thuần bị loại; nếu cho phép trễ khi app tắt, B có thể đủ; SLO cao hơn có thể biện minh C. |
| BR-01/15/20/22/24: nguồn slot, cạnh tranh, retry/restart, target demo/production | Quyết định điểm tích hợp, bền vững, số instance và chi phí vận hành. |
| BR-16/17/18/21: actor, thông báo, privacy, lịch sử | Quyết định API mới, dữ liệu cần lưu, hiển thị và mức quan sát; không mặc định Doctor/Admin hay kênh liên lạc. |
| R-01/R-02/R-03; AC-US | [RequirementReview](./RequirementReview.md) còn gate FAIL, chưa có BR `CONFIRMED` và AC mới. Tài liệu này chỉ so sánh cách tổ chức, chưa là quyết định triển khai. |

**Kết luận so sánh:** A ít thay đổi nhất nhưng cần chấp nhận timeout theo thao tác; B thêm điều phối chạy trong app với state bền; C tách tải nhưng tăng chi phí và có biến thể vi phạm constraint. Không có phương án được chọn. Sau khi Human chốt BR/AC và ngưỡng vận hành, mới có đủ dữ kiện để quyết định.
