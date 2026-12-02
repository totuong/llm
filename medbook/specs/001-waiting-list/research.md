# Research & Architecture Evaluation: Offer Engine
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

> **Tài liệu:** `specs/001-waiting-list/research.md`  
> **Ngăn xếp cố định (theo Constitution):** Node.js 20, Express 4, PostgreSQL 16, SQL thuần tham số hóa (`pg`), Frontend thuần (HTML/CSS/JS ES module), **KHÔNG thêm bất kỳ runtime dependency nào khác**.  
> **Mục tiêu nghiên cứu:** Đánh giá các phương án kiến trúc cho thành phần Offer Engine nhằm tự động đề xuất slot khám cho ứng viên trong danh sách chờ khi có slot trống.

---

## 1. Đánh giá 3 Phương án Kiến trúc cho Offer Engine

### 1.1 Phương án A: Xử lý Đồng bộ (Synchronous In-Line) trong `appointmentService` / `slotService`

#### Cách tiếp cận
- Logic tìm kiếm ứng viên và tạo đề xuất được nhúng trực tiếp vào luồng xử lý HTTP request của thao tác hủy lịch hẹn (`appointmentService.cancel`) hoặc cập nhật slot (`slotService.update`).
- Khi giao dịch hủy lịch chạy, cùng kết nối cơ sở dữ liệu đó sẽ truy vấn danh sách chờ và tạo bản ghi đề xuất.

#### Các thành phần thêm/sửa trên codebase hiện có
- Sửa đổi trực tiếp: `appointmentService.js` (hàm `cancelAppointment`), `slotService.js` (hàm `updateSlot`).
- Thêm mới: Một số hàm truy vấn trong `appointmentRepository.js` và `slotRepository.js`.

#### Ưu điểm & Nhược điểm
- **Ưu điểm**: Đơn giản nhất về mặt triển khai ban đầu; không cần thêm background timer hay tiến trình nền; toàn bộ diễn ra trong 1 luồng request.
- **Nhược điểm chí mạng**:
  1. **Không xử lý được Timeout/Expiration**: Đề xuất có hạn phản hồi 15 phút. Nếu xử lý đồng bộ, hệ thống không có cách nào tự động thu hồi đề xuất và chuyển tiếp cho bệnh nhân tiếp theo khi hết 15 phút mà bệnh nhân không phản hồi (trừ khi có một request khác vô tình kích hoạt).
  2. **Tăng độ trễ API hủy lịch**: Người dùng bấm hủy lịch phải chờ thêm thời gian chạy thuật toán duyệt và so khớp danh sách chờ.
  3. **Vi phạm Constitution Nguyên tắc V**: Nhồi nhét logic duyệt hàng chờ vào chung transaction hủy lịch làm tăng nguy cơ deadlock và kéo dài thời gian giữ khóa dòng.

---

### 1.2 Phương án B (CHỌN): Offer Engine In-Process, Cơ sở Dữ liệu là Nguồn Sự thật (Single Source of Truth), Sweeper `setInterval` Quét Hết hạn

#### Cách tiếp cận
- Offer Engine được triển khai như một module dịch vụ nội bộ (in-process) chạy trong cùng tiến trình Node.js của MedBook.
- **Cơ sở dữ liệu là Nguồn sự thật duy nhất (Single Source of Truth)**: Toàn bộ trạng thái của danh sách chờ (`waiting_list_entries`) và đề xuất (`appointment_offers`) được lưu trữ tại PostgreSQL; Offer Engine **TUYỆT ĐỐI KHÔNG lưu giữ state trong bộ nhớ RAM** (stateless in-memory), đảm bảo nếu server khởi động lại (restart) thì hệ thống khôi phục trạng thái ngay lập tức mà không mất mát dữ liệu.
- **Kích hoạt SAU COMMIT và NGOÀI TRANSACTION**: Khi một slot được trả về `available` (do hủy lịch hoặc mở lại), transaction chính của `appointmentService` commit thành công trước. Ngay sau commit, service gọi kích hoạt Offer Engine (`offerService.processSlotAvailable(slotId)`) trong một transaction hoàn toàn độc lập. Lỗi xảy ra trong Offer Engine không làm rollback giao dịch hủy lịch ban đầu.
- **Xử lý Timeout bằng Sweeper In-Process**: Một timer `setInterval` chạy định kỳ (mỗi 30–60 giây) quét các đề xuất có `status = 'pending' AND expires_at < NOW()`, cập nhật thành `expired` trong transaction có khóa dòng (`FOR UPDATE`), và tự động kích hoạt tìm kiếm ứng viên tiếp theo cho slot đó.
- **Thông báo In-App**: Không sử dụng SMS/Email gateway. Bệnh nhân nhận đề xuất thông qua polling API `GET /api/my-offers`.

#### Các thành phần thêm/sửa trên codebase hiện có
- Thêm mới tầng Service: `src/services/offerService.js` (hoặc `waitingListService.js`).
- Thêm mới tầng Repository: `src/repositories/waitingListRepository.js`, `src/repositories/offerRepository.js`.
- Thêm mới tầng Route: `src/routes/waitingList.routes.js`, `src/routes/offers.routes.js`.
- Sửa đổi nhỏ (Điểm kích hoạt):
  - `src/services/appointmentService.js`: Gọi `offerService.processSlotAvailable(slotId)` sau khi transaction hủy commit.
  - `src/services/slotService.js`: Gọi `offerService.processSlotAvailable(slotId)` sau khi cập nhật mở lại slot.
  - `server.js`: Khởi động background sweeper khi ứng dụng boot.

#### Ưu điểm & Nhược điểm
- **Ưu điểm**:
  1. **Tuân thủ 100% Constitution**: Không thêm bất kỳ package/dependency nào ngoài `express` và `pg`; giữ đúng cam kết "chạy bằng một lệnh `docker compose up`" hoặc `npm start`.
  2. **Giải quyết triệt để bài toán Timeout**: Sweeper nền quét định kỳ đảm bảo đề xuất quá hạn được thu hồi và chuyển tiếp tự động.
  3. **Độ tin cậy cao**: Trạng thái 100% ở DB, an toàn trước crash/restart.
  4. **Cách ly lỗi (Fault Isolation)**: Lỗi trong việc gửi offer không làm hỏng thao tác hủy lịch của người dùng.
- **Nhược điểm**: Khi chạy đa tiến trình (multi-process / multiple instances), cần cơ chế khóa dòng ở mức database để các sweeper không tranh chấp (được giải quyết dễ dàng bằng `FOR UPDATE SKIP LOCKED` trong SQL thuần).

---

### 1.3 Phương án C: Message Broker (RabbitMQ / Redis) + Background Worker Riêng

#### Cách tiếp cận
- Tách Offer Engine thành một tiến trình nền độc lập (Worker Process).
- Khi có sự kiện slot khả dụng hoặc hủy lịch, web server đẩy một event vào message broker (RabbitMQ / Redis Streams / BullMQ).
- Worker nhận message từ queue, xử lý thuật toán khớp hàng chờ và lên lịch timeout bằng Delayed Message Exchange hoặc Dead Letter Exchange (DLX).

#### Các thành phần thêm/sửa trên codebase hiện có
- Thêm hạ tầng mới: Redis container hoặc RabbitMQ container trong `docker-compose.yml`.
- Thêm runtime dependency: `amqplib` hoặc `ioredis` / `bullmq` vào `package.json`.
- Thêm mã nguồn worker: `worker.js`, các file queue consumer / publisher.
- Cấu hình quản lý tiến trình giám sát (PM2, Docker healthcheck).

#### Ưu điểm & Nhược điểm
- **Ưu điểm**: Khả năng mở rộng ngang (horizontal scalability) cực kỳ mạnh mẽ; hỗ trợ delay message chính xác đến từng mili-giây mà không cần polling DB; cách ly hoàn toàn tài nguyên CPU giữa web server và worker.
- **Nhược điểm chí mạng**:
  1. **Vi phạm nghiêm trọng Constitution Nguyên tắc II**: Thêm thư viện và broker ngoài `express` và `pg`.
  2. **Phá vỡ cam kết "Một lệnh chạy"**: Làm phức tạp hóa quá trình cài đặt và demo giảng dạy; yêu cầu cấu hình mạng và dịch vụ phụ trợ.
  3. **Quá mức cần thiết (Over-engineering)**: Quy mô phòng khám demo không đòi hỏi kiến trúc phân tán phức tạp.

---

## 2. Ma trận Quyết định có Trọng số (Weighted Decision Matrix)

Thang điểm: 1 (Rất kém) → 5 (Xuất sắc).

| Tiêu chí Đánh giá | Trọng số | Phương án A (Đồng bộ) | Phương án B (In-Process + Sweeper) | Phương án C (Message Broker) |
| :--- | :---: | :---: | :---: | :---: |
| **Tuân thủ Constitution & Dependency** | 25% | 5 (1.25) | **5 (1.25)** | 1 (0.25) *(Vi phạm)* |
| **Độ tin cậy & Xử lý Timeout/TTL** | 20% | 1 (0.20) *(Không xử lý được)* | **5 (1.00)** | 5 (1.00) |
| **Độ phức tạp & Dễ bảo trì** | 20% | 4 (0.80) | **4 (0.80)** | 2 (0.40) |
| **Hiệu năng & Khả năng mở rộng** | 15% | 2 (0.30) | **4 (0.60)** | 5 (0.75) |
| **Khả năng Rollback & Vận hành** | 20% | 3 (0.60) | **5 (1.00)** | 2 (0.40) |
| **TỔNG ĐIỂM CÓ TRỌNG SỐ** | **100%** | **3.15** | **4.65 (WINNER)** | **2.80** |

---

## 3. Quyết định Kiến trúc & Lý do Lựa chọn

### 3.1 Quyết định: CHỌN PHƯƠNG ÁN B
Hệ thống chính thức chọn **Phương án B: Offer Engine in-process, DB là nguồn sự thật, Sweeper định kỳ quét offer hết hạn**.

### 3.2 Lý do loại trừ Phương án A và C
- **Loại bỏ Phương án A vì**: Không thể giải quyết yêu cầu cốt lõi về thời hạn phản hồi 15 phút (`OFFER_TTL_MINUTES=15`). Nếu bệnh nhân không phản hồi, slot sẽ bị treo vô thời hạn vì không có tiến trình nào chủ động thu hồi đề xuất.
- **Loại bỏ Phương án C vì**: Vi phạm trực tiếp Nguyên tắc II của Hiến chương dự án (nghiêm cấm cài thêm runtime dependency ngoài `express`/`pg`) và phá vỡ tiêu chí "khởi chạy bằng một lệnh duy nhất không cần ma trận tương thích phức tạp" phục vụ giảng dạy.

### 3.3 Điều kiện Chuyển đổi sang Phương án C trong Tương lai
Dự án chỉ xem xét chuyển đổi từ Phương án B sang Phương án C khi hội đủ các điều kiện thực tế sau:
1. **Lưu lượng truy cập vượt ngưỡng**: Số lượng slot trống và yêu cầu danh sách chờ vượt quá 10,000 giao dịch/phút, khiến việc polling DB định kỳ gây nghẽn I/O cơ sở dữ liệu.
2. **Triển khai Multi-Instance Clustered**: Hệ thống mở rộng thành nhiều web server không chia sẻ bộ nhớ và yêu cầu giải pháp pub/sub tập trung thay vì database locking.
3. **Mở rộng kênh thông báo ngoài**: Khi hệ thống chính thức tích hợp SMS Gateway / Email Service của bên thứ ba, đòi hỏi cơ chế retry thông minh, exponential backoff và dead-letter queues.
4. **Hiến chương dự án được sửa đổi chính thức**: Có sự phê duyệt cho phép bổ sung Message Broker vào stack công nghệ.

---

## 4. Các Nguyên tắc Thiết kế Chi tiết cho Phương án B

1. **`AppointmentOffer` là Entity Độc lập**:
   - `appointment_offers` là một bảng riêng biệt, không phải là một cột trạng thái trong bảng `appointments` hay `slots`.
   - Một appointment chỉ được sinh ra KHI VÀ CHỈ KHI đề xuất được bệnh nhân chấp nhận thành công.
2. **Gọi SAU COMMIT và NGOÀI TRANSACTION**:
   - Thao tác kích hoạt Offer Engine (`processSlotAvailable`) bắt buộc phải nằm ngoài transaction hủy lịch của `appointmentService`.
   - Bất kỳ lỗi logic nào trong Offer Engine chỉ được ghi log cảnh báo và không làm ảnh hưởng đến giao dịch hủy lịch đã hoàn tất.
3. **Stateless In-Memory**:
   - Offer Engine không lưu bất kỳ queue hay danh sách chờ nào trong bộ nhớ RAM của Node.js.
   - Trạng thái hoàn toàn suy diễn từ PostgreSQL thông qua các câu lệnh SQL thuần được tối ưu hóa chỉ mục.
4. **Kiến trúc Phân tầng Tuyệt đối**:
   - Service chỉ gọi Repository; Service không gọi Service khác.
   - Toàn bộ câu lệnh SQL đặt trong Repository, sử dụng tham số hóa `$1, $2...`.
   - Khóa dòng `SELECT ... FOR UPDATE` được sử dụng trong các transaction chuyển trạng thái đề xuất để bảo vệ chống tranh chấp đồng thời.
