# Coding Log — T007 Core Matching & Offer Creation

## 1. Coding task đã thực hiện

Đã triển khai và kiểm thử **T007**, bước điều phối đầu tiên từ một sự kiện `SlotAvailable` đã commit đến khi tạo offer `pending`. `dispatchNextAvailableSlot()` lấy sự kiện chưa xử lý cho slot có giờ khám sớm nhất, xếp hạng ứng viên, kiểm tra lại dưới khóa và ghi offer, hold, trạng thái slot và dấu xử lý sự kiện trong cùng transaction. Khi slot đã mất hoặc hết ứng viên, bước điều phối đánh dấu sự kiện và kết thúc. Bản ghi trước đây dừng ở kiểm tra đầu vào vì đặc tả chưa có. Lượt này sử dụng các mục 2, 4 và 6 của đặc tả đã cung cấp. [Development Context](development-context.md), [Task Plan](task-plan.md), [Frozen Specification](../../../doc/specs/waitlist-feature.md)

**Kiểm chứng.** `npm.cmd run lint` và 14 test API hiện có đều đạt. Mười kịch bản T007 chạy trên PostgreSQL 17 cô lập bằng DDL của đặc tả, bao gồm thứ tự slot và ứng viên, deadline 15 phút, loại lịch chồng, lịch liền kề, thiếu ứng viên, slot quá sát giờ hoặc giờ sai, đặt trực tiếp thắng/thua, hai dispatcher cùng chọn công việc, dữ liệu thay đổi trong lúc chờ khóa và rollback khi lỗi cập nhật sự kiện. Test T007 chèn dữ liệu mục chờ/sự kiện trực tiếp làm fixture để gọi service.

## 2. Danh sách file đã thay đổi/tạo mới

| File | Thay đổi |
| --- | --- |
| [`src/services/waitlistService.js`](../../../src/services/waitlistService.js) | Tạo service điều phối bước đầu. Quản lý transaction, khóa, kiểm tra lại ứng viên, kết thúc công việc và retry. |
| [`src/repositories/waitlistRepository.js`](../../../src/repositories/waitlistRepository.js) | Tạo các truy vấn tham số hóa T007 cần để chọn sự kiện, chọn/khóa ứng viên, ghi hold và offer, đánh dấu sự kiện đã xử lý. |
| [`src/repositories/slotRepository.js`](../../../src/repositories/slotRepository.js) | Mở rộng kết quả khóa slot với ngày và giờ bắt đầu để kiểm tra lại thứ tự. Cập nhật trạng thái trả kết quả có đúng một dòng bị ghi. |
| [`bai-nop/day3/activity1-development/coding-log.md`](coding-log.md) | Cập nhật phạm vi, kết quả triển khai và kiểm chứng. |

## 3. Business Rules đã hiện thực

| Rule | Phần T007 thực thi |
| --- | --- |
| `BR-02` | Chỉ xét mục `active` đúng chuyên khoa. Nếu mục chỉ định bác sĩ thì phải khớp slot. Xếp theo mức ưu tiên y tế giảm dần, khớp bác sĩ cụ thể, `created_at` và `id`. Loại hồ sơ thiếu mức ưu tiên. |
| `BR-03` | Chọn sự kiện chưa xử lý theo ngày, giờ bắt đầu và ID của slot. Đối chiếu lại ngày/giờ sau khi khóa slot. Giờ bắt đầu phải còn ít nhất 15 phút theo đồng hồ PostgreSQL và múi giờ `Asia/Ho_Chi_Minh`, trước giờ kết thúc. |
| `BR-04` | Loại Patient có offer `pending` hoặc lịch `booked`/`confirmed` chồng giờ. Lịch liền kề và lịch đã hủy không cản offer. Sau khi khóa Patient, xếp hạng lại theo dữ liệu mới nhất. Nếu ứng viên thay đổi, rollback và chọn lại trong transaction mới. |
| `BR-05` | Offer `pending` lưu `created_at` từ một lần gọi `clock_timestamp()` sau khi khóa và kiểm tra. `expires_at` bằng `created_at + 15 phút`, tính trong SQL. |
| `BR-06` | Giữ slot bằng hold hiệu lực và trạng thái `booked` cùng transaction với offer. Nếu chưa tạo hold mà slot đã mất hoặc không còn ứng viên, kết thúc sự kiện và giữ nguyên trạng thái slot. |
| `BR-07` | Áp dụng first-commit-wins cho bước cấp offer đầu tiên. Khóa advisory tuần tự hóa dispatcher, các khóa dòng bảo vệ slot và Patient, còn các unique index của đặc tả chặn offer/hold trùng. Kết quả `issued` chỉ trả sau commit. Replay bỏ qua sự kiện đã xử lý. |

## 4. Giả định kỹ thuật

- `dispatchNextAvailableSlot()` xử lý tối đa một sự kiện `SlotAvailable` cho mỗi lần gọi. Kết quả nội bộ gồm `issued` (đã commit offer), `skipped` (đã kết thúc sự kiện, không có offer), `idle` (hàng đợi rỗng), `busy` (dispatcher khác đang giữ khóa) hoặc `retry` (dữ liệu đổi liên tục, gọi lại ở lần quét sau). Lỗi DB ngoài nhóm có thể retry được chuyển về caller.
- Thứ tự khóa của bước này là advisory lock → slot → Patient → ghi hold/offer → đánh dấu sự kiện. Dùng `READ COMMITTED`, xác minh lại sau khóa và rollback toàn bộ trước mỗi lần retry. Giới hạn hai lần thử lại sau lần đầu. Nếu thao tác ghi cuối lỗi, slot, hold, offer và sự kiện cùng rollback.
- Code giả định schema frozen tại mục 4 đã được áp dụng và sự kiện phát sinh từ transaction hủy/mở slot. PostgreSQL dùng trong kiểm chứng là DB cô lập. Ứng dụng hiện chưa tự chạy bước này khi khởi động. Thư mục feature mà script prerequisite của `speckit-implement` trỏ tới chưa có, nên task được xác định từ kế hoạch Day 3 và đặc tả do người dùng chỉ định.

## 5. Nội dung còn lại ngoài phạm vi task

- **T002/T003** triển khai schema và bảo toàn dữ liệu seed khi khởi động. **T004** hoàn thiện repository cho các luồng còn lại, gồm ghi danh, phản hồi và quản lý offer. T007 chỉ cung cấp các truy vấn cần cho bước cấp đầu tiên.
- **T005/T006** nối sự kiện vào transaction hủy/mở slot và hoàn thiện khóa/kiểm tra hold trên mọi đường ghi và đọc liên quan. Bộ test T007 kiểm tra cạnh tranh với đặt trực tiếp trên cùng slot. Các đường ghi chồng lịch và quản lý slot cần tích hợp các task này theo đặc tả.
- **T008/T009** xử lý phản hồi, can thiệp Staff, timeout, chuyển lượt và thứ tự toàn cục của scheduler trên các loại công việc. **T010–T013** cung cấp thông báo in-app, API và UI. **T014** kiểm thử end-to-end sau khi các phần được nối.
