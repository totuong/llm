# Architecture Alternatives — Quản lý linh hoạt danh sách chờ

**MedBook · Activity 2 · Bước 2 · Chưa chọn phương án**

Nguồn: [Impact Analysis](ImpactAnalysis.md), [Business Rules](../day1/BusinessRules.md), [User Stories](../day1/UserStories.md), [Acceptance Criteria](../day1/AcceptanceCriteria.md), [Prioritized Backlog](../day1/PrioritizedBacklog.md), [Requirement Review](../day1/RequirementReview.md), [hiện trạng thành phần và luồng](../../context/boi-canh-chung/06-thanh-phan-va-luong.md), [hiện trạng dữ liệu](../../context/boi-canh-chung/04-du-lieu.md), [hiện trạng API](../../context/boi-canh-chung/05-api.md). Các tên thành phần và bảng mới dưới đây là **đề xuất kiến trúc**, không phải Business Rule đã duyệt hay hợp đồng API đã chốt.

## Ràng buộc chung cho cả ba phương án

- Giữ Express, PostgreSQL, giao diện HTML/JS hiện có, hai vai trò đăng nhập `patient`/`staff`, header `X-Demo-User-Id` và hợp đồng của các API hiện hành. Doctor chỉ là dữ liệu nhận thông báo, không thêm vai trò đăng nhập.
- Giữ các trạng thái appointment `booked`/`confirmed`/`cancelled` và slot `available`/`booked`, cùng unique index `one_active_appointment_per_slot`. `Accepted` tạo appointment `booked`; chỉ Staff xác nhận. Cần phân biệt slot bị Staff chặn với slot giữ cho offer; chỉ `slots.status` hiện tại không thể hiện được lý do `booked`.
- Phải đóng đường đặt trực tiếp `POST /api/appointments` khi slot có offer `pending` và phối hợp thao tác trên cùng slot/offer theo first-commit-wins (`HT-BR-23/24`). Quy tắc chọn ứng viên, giới hạn một offer `pending`/Patient và kiểm tra lịch trùng áp dụng như `HT-BR-17/19`.
- Hai trigger được duyệt là hủy appointment giải phóng slot và Staff mở lại slot sang `available` (`HT-BR-25`). Không mặc nhiên kích hoạt khi tạo slot. `WL-S-02`, `WL-S-04`, `WL-Y-11` là Must Have; tạm dừng slot và các thông báo mở rộng thuộc Should Have theo [Prioritized Backlog](../day1/PrioritizedBacklog.md).
- Mỗi phương án cần dữ liệu bền vững cho mục chờ, offer, deadline và lý do Staff can thiệp. Mô hình bảng/cột cụ thể, tên endpoint, quyền và vòng đời mục chờ: **Cần xác nhận** trước thiết kế chi tiết (`RR-M-001/002/009`). Mốc 15 phút tính từ lúc offer được **tạo và gửi**; điều kiện coi là “đã gửi” khi kênh giả lập lỗi: **Cần xác nhận** (`RR-N-018`).

## Option A — Điều phối đồng bộ trong ứng dụng Express

**Ý tưởng chính.** Thêm mô-đun nghiệp vụ waiting list/offer trong chính ứng dụng hiện tại. Sau khi hủy lịch hoặc mở lại slot thành công, service gọi luồng điều phối ngay trong tiến trình xử lý request. Một tác vụ định kỳ trong tiến trình quét các offer có deadline đã qua, chuyển `Expired` và xét ứng viên kế tiếp. Deadline lưu ở PostgreSQL; timer trong bộ nhớ chỉ là tín hiệu đánh thức, không là nguồn sự thật.

**Reuse.** `server.js`, routes/services/repositories hiện hành, `demoAuth`, `requireRole`, `db/pool`, `slots`, `appointments`, `patients`, `doctors`, `specializations`; API hủy `POST /api/appointments/:id/cancel`, mở slot `PUT /api/slots/:id`, xác nhận `POST /api/appointments/:id/confirm`, và các API tra cứu. Giữ nguyên response thành công/lỗi của API cũ.

**Extend / New.** Mở rộng `appointmentService.cancelAppointment`, `slotService.updateSlot` và kiểm tra đặt trực tiếp trong `bookAppointment`; thêm route/service/repository waiting list, offer và thông báo; mở rộng giao diện Patient/Staff. Bổ sung dữ liệu waiting list/offer và dấu hiệu giữ slot, thay đổi migration tương ứng. Các endpoint mới cho ghi danh, phản hồi và can thiệp Staff cần định nghĩa sau khi quyền được xác nhận.

**Luồng tích hợp.** Hủy: appointment chuyển `cancelled`, slot được giải phóng theo luồng cũ; sau đó service điều phối chọn slot và ứng viên, kiểm tra lại điều kiện, giữ slot và tạo offer `pending`. Mở slot: Staff chuyển sang `available`, service điều phối ngay. Cần đưa kiểm tra và ghi của `updateSlot` vào ranh giới nhất quán trước khi nối trigger vì hiện hai bước nằm ngoài giao dịch (`HT-GAP-10`). Khi offer được tạo/gửi, lưu deadline 15 phút; tác vụ định kỳ quét deadline, thực hiện chuyển trạng thái có điều kiện và chuyển lượt. `Accepted`, timeout và Staff can thiệp phải cùng kiểm tra trạng thái mới nhất trong giao dịch; bên commit sau bị từ chối rõ ràng. Không chạy điều phối nếu hủy/mở slot thất bại. Nếu điều phối chạy sau commit và lỗi, cần cơ chế quét bù các slot chưa xử lý; tính đầy đủ của cơ chế này là rủi ro chính.

**Ưu điểm.** Tái sử dụng tối đa ứng dụng hiện tại, triển khai một tiến trình, ít ranh giới vận hành. Có thể tạo offer ngay trong request khi hệ thống nhỏ.

**Hạn chế và rủi ro.** Request hủy/mở slot có thể chậm do xếp hạng và gửi thông báo; lỗi sau commit dễ bỏ sót trigger nếu quét bù không đầy đủ. Quét deadline cùng tiến trình web phụ thuộc vòng đời app; chạy nhiều bản sao dễ xử lý lặp nếu thiếu kiểm soát cạnh tranh. Khởi động hiện chạy seed ghi đè dữ liệu mẫu, cần đánh giá tác động lên offer sau restart. Đây là phương án có mức liên kết cao nhất giữa luồng appointment và điều phối.

## Option B — Sự kiện bền vững trong PostgreSQL, worker chạy cùng ứng dụng

**Ý tưởng chính.** Luồng hủy/mở slot chỉ ghi nhận sự kiện slot trống vào một hàng đợi bền vững trong PostgreSQL. Một worker trong cùng tiến trình Node.js đọc sự kiện, xếp slot theo giờ khám gần nhất, chọn ứng viên và tạo/gửi offer. Worker cũng quét deadline offer để xử lý hết hạn. PostgreSQL là nơi lưu trạng thái công việc, không cần dịch vụ hàng đợi ngoài.

**Reuse.** Cùng các API, DB và lớp service/repository của Option A; dùng pool và transaction PostgreSQL hiện có, xác nhận appointment vẫn theo API cũ. Route hủy/mở slot vẫn trả kết quả của thao tác gốc theo hợp đồng hiện hành.

**Extend / New.** Mở rộng giao dịch hủy appointment để ghi sự kiện slot trống cùng lần commit. Mở rộng thao tác Staff mở slot thành một giao dịch ghi slot và sự kiện, đồng thời xử lý khe hở `HT-GAP-10`. Thêm repository cho sự kiện/công việc, dữ liệu waiting list/offer, worker trong app, API/giao diện cho Patient và Staff. Kiểm tra đặt trực tiếp phải nhận biết slot được giữ bởi offer.

**Luồng tích hợp.** Khi hủy: appointment `cancelled`, slot được giải phóng và sự kiện được lưu trong cùng giao dịch; commit thành công thì request trả như cũ. Khi Staff mở slot: cập nhật và ghi sự kiện trong cùng giao dịch. Worker nhận các sự kiện chưa xử lý, sắp slot trống theo `HT-BR-19`, kiểm tra lại slot và ứng viên, tạo/gửi offer, ghi deadline. Sau 15 phút worker quét offer quá hạn, thực hiện `Expired` rồi chuyển lượt; `Declined` chuyển lượt ngay. Thao tác nhận offer, timeout, thu hồi/gán thủ công tranh chấp bằng trạng thái và giao dịch trên cùng dữ liệu. Sau restart, worker đọc lại sự kiện và deadline chưa hoàn tất. Công việc lặp phải không phát sinh hai offer `pending` cho cùng Patient hoặc hai appointment cho cùng slot.

**Ưu điểm.** Trigger không mất khi request đã commit; request hủy/mở slot ít phụ thuộc thời gian xếp hạng/gửi thông báo. Khôi phục timeout sau restart rõ hơn Option A, vẫn giữ một ứng dụng và PostgreSQL hiện có.

**Hạn chế và rủi ro.** Thêm dữ liệu trạng thái công việc, logic retry và quan sát backlog. Offer không nhất thiết được tạo trước khi response hủy/mở slot trả về; cần đo độ trễ xử lý. Worker cùng tiến trình web nên app dừng thì điều phối cũng dừng, dù công việc còn trong DB. Chạy nhiều bản sao cần cơ chế nhận việc an toàn và thứ tự slot nhất quán. Quy tắc xử lý thông báo thất bại/trùng vẫn **Cần xác nhận**.

## Option C — Bộ điều phối riêng, dùng chung PostgreSQL và miền nghiệp vụ

**Ý tưởng chính.** Tách tiến trình điều phối khỏi tiến trình phục vụ HTTP. Express tiếp tục xử lý API cũ và API mới của Patient/Staff; một worker riêng đọc công việc bền vững từ PostgreSQL, xếp hạng ứng viên, quản lý offer/timeout và phát thông báo giả lập. Hai tiến trình dùng cùng cơ sở dữ liệu và logic nghiệp vụ dùng chung trong codebase; không thêm vai trò hay thay thế API hiện tại.

**Reuse.** Toàn bộ HTTP contract và sáu bảng hiện có như Option B; `db/pool`, repository SQL và service nghiệp vụ có thể dùng chung ở mức module. Các route hủy, mở slot, đặt lịch, xác nhận giữ vai trò và phản hồi hiện tại.

**Extend / New.** Cùng thay đổi dữ liệu, API, giao diện và ghi sự kiện nguyên tử như Option B. Thêm entry point cho worker, cấu hình/chạy/giám sát tiến trình worker và quy trình triển khai cùng phiên bản schema. Tách phần điều phối và timeout khỏi `server.js`; web chỉ ghi sự kiện và xử lý lệnh đồng bộ như phản hồi offer, thu hồi hoặc gán thủ công.

**Luồng tích hợp.** Hủy/mở slot ghi sự kiện trong transaction của request rồi trả kết quả; worker riêng nhận sự kiện theo thứ tự slot gần nhất, xét ứng viên, giữ slot, tạo/gửi offer và ghi deadline. Khi đến 15 phút, worker xử lý `Expired` và chuyển lượt; restart worker đọc lại deadline từ DB. Patient phản hồi qua Express; service phản hồi và worker cùng tranh chấp trên trạng thái offer/slot bằng first-commit-wins. Staff can thiệp qua Express với lý do; worker phải nhận thấy trạng thái đã đổi trước khi phát offer kế tiếp. Tiến trình web tiếp tục phục vụ API khi worker tạm dừng; thời gian điều phối có thể tăng.

**Ưu điểm.** Cô lập tải xếp hạng, quét timeout và gửi thông báo khỏi HTTP; dễ tăng/giám sát năng lực xử lý độc lập. Công việc lưu trong PostgreSQL cho phép worker khôi phục sau restart.

**Hạn chế và rủi ro.** Tăng độ phức tạp triển khai, vận hành và đồng bộ phiên bản web/worker; nếu worker hỏng, công việc tích tụ. Dùng chung DB đòi hỏi quy tắc nhận việc và khóa nhất quán khi nhiều worker hoặc nhiều web instance. Phải kiểm soát thứ tự slot tuần tự toàn cục theo `HT-BR-19`; mở rộng ngang không được vô tình phá thứ tự này. Chưa có chỉ tiêu độ trễ/độ sẵn sàng để chứng minh nhu cầu tách tiến trình (`RR-M-024`).

## Bảng so sánh Architecture Alternatives

| Tiêu chí | Option A — Đồng bộ trong Express | Option B — Hàng đợi PostgreSQL, worker cùng app | Option C — Worker riêng |
| --- | --- | --- | --- |
| **Ý tưởng chính** | Service gọi điều phối ngay sau hủy/mở slot; tác vụ trong app quét deadline. | Request ghi sự kiện bền vững; worker trong app điều phối và quét deadline. | Request ghi sự kiện bền vững; tiến trình worker độc lập điều phối và quét deadline. |
| **Reuse** | Express, hai vai trò, auth, routes/services/repositories, sáu bảng, API appointment/slot, unique index. | Như A, thêm sử dụng PostgreSQL hiện có cho công việc bền vững. | Như B, dùng chung module nghiệp vụ và repository giữa web/worker. |
| **Extend/New** | Extend cancel/open/book; New waiting list, offer, thông báo, dữ liệu giữ slot, API/UI. | Như A; New dữ liệu sự kiện/công việc và worker trong app. | Như B; New tiến trình worker, cấu hình và giám sát triển khai. |
| **Integration Approach** | Gọi trực tiếp sau thao tác gốc; deadline lưu DB và quét trong app. | Ghi sự kiện cùng commit hủy/mở slot; worker nội bộ xử lý bất đồng bộ và khôi phục deadline từ DB. | Ghi sự kiện cùng commit; worker riêng xử lý bất đồng bộ, Express nhận phản hồi Patient/Staff. |
| **Requirement (US/AC/BR)** | Bao phủ `WL-P-01/04/05/07`, `WL-Y-01..08/10`, `WL-S-02/04`, `WL-Y-11`; `AC-Y06-01..05`, `AC-P05-01..05`, `AC-Y07-01..05`; `HT-BR-17..25`. | Cùng phạm vi A; ghi công việc bền vững hỗ trợ `WL-Y-01/03/07`, `AC-Y07-04`, `HT-BR-18/19/25`. | Cùng phạm vi B; tách năng lực xử lý cho `WL-Y-03/06/07` và `HT-BR-18/19`. |
| **Trade-off** | Ít thành phần, tích hợp nhanh; request nặng và khôi phục trigger khó hơn. | Request nhẹ, công việc bền vững; thêm độ trễ bất đồng bộ và logic nhận việc/retry. | Cách ly tải và triển khai độc lập; tăng vận hành và đồng bộ phiên bản. |
| **Risk/Assumption** | Mất trigger sau commit, timer dừng cùng app, nhiều instance xử lý lặp. | Backlog khi app dừng, nhận việc cạnh tranh, thứ tự slot và độ trễ. | Worker hỏng/tụt phiên bản, thứ tự toàn cục, giám sát vận hành. Cả ba: quyền, nguồn ưu tiên y tế, chính sách thông báo, giờ nghiệp vụ và trường hợp không còn ứng viên **Cần xác nhận**. |

**Chưa chọn phương án.** Việc đánh giá tiếp cần quyết định các mục “Cần xác nhận” trong [Requirement Review](../day1/RequirementReview.md), đặc biệt quyền, dữ liệu ưu tiên y tế, reliability thông báo, khôi phục sau restart và chỉ tiêu độ trễ. Các phương án không mặc định chốt API/schema hay bổ sung Business Rule.
