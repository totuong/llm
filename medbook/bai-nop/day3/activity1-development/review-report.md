# Báo cáo review T007 — Core Matching & Offer Creation

Nhóm 25 chấp nhận xử lý 5 trong 8 issue của báo cáo review. Ba issue còn lại được chuyển sang các task tích hợp. Bộ test sau cập nhật đạt **29/29**, gồm 14 test API hiện có và 15 test tích hợp T007. [Kế hoạch Day 3](task-plan.md) · [Đặc tả waitlist](../../../doc/specs/waitlist-feature.md)

## 1. Phát hiện và quyết định của Nhóm 25

| Issue | Mức độ | Phát hiện | Quyết định và lý do |
| --- | --- | --- | --- |
| **REL-01** | Major | Đường sửa slot của Staff kiểm tra trước khi ghi qua hai truy vấn tách rời, chưa xét hold. Đặt trực tiếp đang dựa vào `slots.status`. [slotService.js](../../../src/services/slotService.js) · [appointmentService.js](../../../src/services/appointmentService.js) | **Từ chối sửa trong T007.** Phải thống nhất khóa và kiểm tra hold ở các đường ghi hiện có trong T005/T006. |
| **TEST-01** | Major | Mười kịch bản T007 trước đây là kiểm thử chạy trực tiếp trên PostgreSQL và chỉ được ghi lại trong coding log. CI chưa có file test để chạy lại. [coding-log.md](coding-log.md) | **Chấp nhận.** Lưu suite T007 trong `tests/` để `npm test` chạy cùng bộ hồi quy API. |
| **TEST-02** | Major | Hai kịch bản đặt trực tiếp thắng/thua trước đây chạy tuần tự. Lỗi rollback mô phỏng chưa kiểm tra nhánh retry theo SQLSTATE. [coding-log.md](coding-log.md) · [waitlistService.js](../../../src/services/waitlistService.js) | **Chấp nhận.** Cần kiểm tra hai kết nối thực sự tranh khóa và xác minh rollback, retry, cùng giới hạn số lần thử. |
| **REL-02** | Major | Dispatcher giữ advisory lock trong lúc chờ khóa dòng. Một transaction giữ khóa lâu có thể chặn các dispatcher khác. [waitlistService.js](../../../src/services/waitlistService.js) | **Chấp nhận.** Đặt giới hạn chờ khóa trong transaction T007 để nhả advisory lock và giữ công việc cho lượt quét sau. |
| **FUNC-01** | Major | Startup MedBook chưa tạo schema waitlist, các luồng hủy/mở slot chưa phát sự kiện và scheduler chưa gọi T007. [migrate.js](../../../src/db/migrate.js) · [server.js](../../../server.js) | **Từ chối sửa trong T007.** Migration, nguồn phát sự kiện và scheduler thuộc các task tích hợp đã phân công. |
| **SEC-01** | Minor | `PUT /api/slots/:id` kiểm tra role Staff nhưng dữ liệu body có thể thay ID đích trong path. [doctors.routes.js](../../../src/routes/doctors.routes.js) | **Từ chối sửa trong T007.** Sửa validation ở task routes quản lý slot để tránh xung đột phạm vi. |
| **MAINT-01** | Minor | `findForUpdate()` thiếu hai trường `doctor_id` và `end_time` theo mapping tại mục 6. [slotRepository.js](../../../src/repositories/slotRepository.js) | **Chấp nhận.** Đồng bộ dữ liệu trả về trước khi các service tích hợp dùng chung repository. |
| **DOC-01** | Minor | Development Context vẫn mô tả thời điểm chưa có đặc tả và code T007. [development-context.md](development-context.md) | **Chấp nhận.** Đánh dấu tài liệu là bản chụp trước triển khai và chỉ rõ nguồn hiện hành. |

## 2. Các issue đã xử lý

- **REL-02.** T007 đặt `SET LOCAL lock_timeout = '1s'` ngay sau `BEGIN`. PostgreSQL trả `55P03` khi quá hạn chờ khóa. Service rollback và trả client về pool, sau đó trả `{status: "retry"}` để lượt quét kế tiếp thử lại. Công việc giữ nguyên thứ tự ưu tiên trong hàng đợi. [waitlistService.js](../../../src/services/waitlistService.js)
- **TEST-01 và TEST-02.** Bộ test chính thức chạy trên PostgreSQL thật. Hai tác vụ đặt trực tiếp và cấp offer giữ hai kết nối riêng, cùng vào hàng chờ khóa trước khi test nhả khóa điều phối, xác minh cả hai thứ tự thắng. Test cũng tạo lỗi DB tại bước đánh dấu sự kiện để kiểm tra `40001` hồi phục và commit một lần, `40P01` dừng sau ba lần thử, và lỗi thông thường rollback. Kịch bản `55P03` dùng khóa dòng thật sau khi dispatcher đã ghi hold và offer, rồi xác nhận rollback cả hai, giữ sự kiện chưa xử lý và nhả advisory lock. [waitlist.integration.test.js](../../../tests/waitlist.integration.test.js)
- **MAINT-01.** `findForUpdate()` trả thêm `doctor_id` và `end_time`. Test xác nhận giờ kết thúc giữ đến độ chính xác microsecond. [slotRepository.js](../../../src/repositories/slotRepository.js) · [waitlist.integration.test.js](../../../tests/waitlist.integration.test.js)
- **DOC-01.** Ghi chú đầu file đánh dấu Development Context là bản trước triển khai và liên kết tới đặc tả, coding log và báo cáo này. [development-context.md](development-context.md)

## 3. Kết quả chạy lại Unit/Integration Tests

| Kiểm tra | Kết quả |
| --- | --- |
| `npm test` qua `npm.cmd test` trên Windows | **Hai lần chạy liên tiếp, mỗi lần 29 đạt, 0 lỗi, 0 bỏ qua.** |
| Bộ API hiện có | **14/14 đạt**, gồm đặt/hủy/xác nhận lịch, quyền API demo và quản lý slot. |
| Bộ tích hợp T007 | **15/15 đạt**, gồm xếp hạng, deadline, xung đột lịch, replay, tranh khóa, rollback, retry và dữ liệu trả từ khóa slot. |
| `npm.cmd run lint` | **Đạt.** |

Lần chạy dùng PostgreSQL **17.11** trên DB cô lập. Bộ T007 tạo schema tạm riêng, chạy migration nền và áp dụng khối DDL mục 4 của đặc tả ngay trong fixture. Schema được dọn khi suite kết thúc. Test T007 chạy cùng bộ API qua `npm test`. Cấu hình CI hiện dùng PostgreSQL 16. [CI](../../../.github/workflows/ci.yml)

## 4. Rủi ro còn lại khi bàn giao

- **REL-01 — T005/T006.** Khi tích hợp dispatcher, Staff vẫn có thể sửa hoặc mở slot đang giữ nếu đường ghi chưa kiểm tra hold trong transaction. Hoàn tất kiểm tra hold và chạy race qua các đường ghi liên quan trước khi bật dispatcher.
- **FUNC-01 — T002/T005/T009.** T007 hiện gọi được ở cấp service với schema và sự kiện đã có. Để chạy tự động trong MedBook, cần migration, producer ghi event cùng transaction hủy/mở slot và scheduler khởi động cùng ứng dụng. Sau tích hợp cần kiểm tra đường đi từ HTTP đến offer và phục hồi sau restart.
- **SEC-01 — routes quản lý slot.** ID trong body vẫn có thể ghi đè ID trên URL ở route Staff. Task routes xử lý việc từ chối trường `id` trong body và kiểm thử rằng thao tác sai định dạng không cập nhật slot.
