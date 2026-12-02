# Quickstart: Quản lý Linh hoạt Danh sách Chờ (Waiting List)
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

> **Tài liệu:** `specs/001-waiting-list/quickstart.md`  
> **Mục tiêu:** Cung cấp hướng dẫn từng bước để thiết lập môi trường, chạy di chuyển cơ sở dữ liệu (migration), chạy seed và xác minh hoạt động của tính năng danh sách chờ.

---

## 1. Chuẩn bị Môi trường

Đảm bảo các yêu cầu kỹ thuật theo Hiến chương MedBook:
- **Node.js**: v20.x (`node -v`)
- **PostgreSQL**: v16.x đang chạy trên cổng 55432 (hoặc cổng mặc định qua Docker)
- **Biến môi trường**:
  ```bash
  export DATABASE_URL="postgres://medbook:medbook@localhost:55432/medbook"
  export OFFER_TTL_MINUTES=15
  ```

---

## 2. Khởi tạo Cơ sở Dữ liệu & Nạp Dữ liệu Mẫu

Tính năng danh sách chờ bổ sung 2 bảng mới `waiting_list_entries` và `appointment_offers`. Chạy migration và seed dữ liệu mẫu:

```bash
cd medbook

# 1. Chạy migration cập nhật bảng mới
npm run db:migrate

# 2. Nạp dữ liệu mẫu (đảm bảo tính idempotent - chạy nhiều lần không lỗi)
npm run db:seed
```

---

## 3. Chạy Kiểm thử Tự động (Testing Gates)

Theo Hiến chương MedBook (Nguyên tắc I & VIII):
1. **14 bài kiểm thử tích hợp cũ** trong `tests/api.test.js` bắt buộc phải **LUÔN LUÔN XANH** (Pass).
2. Các bài kiểm thử mới cho Waiting List và Offer Engine chạy độc lập và bao phủ cả kịch bản Happy Path lẫn Concurrency.

```bash
# Chạy toàn bộ test suite
npm test

# Chạy kiểm tra lint code
npm run lint
```

---

## 4. Kịch bản Thử nghiệm End-to-End (Thủ công qua cURL)

### Bước 4.1: Nhân viên y tế tiếp nhận bệnh nhân vào Danh sách chờ
- Giả lập nhân viên y tế (ID 1 - Staff) thêm bệnh nhân (ID 3) vào danh sách chờ chuyên khoa Tim mạch (Specialization ID 1) với mức ưu tiên `high`:

```bash
curl -X POST http://localhost:3000/api/waiting-list \
  -H "Content-Type: application/json" \
  -H "X-Demo-User-Id: 1" \
  -d '{
    "patientId": 3,
    "specializationId": 1,
    "priority": "high"
  }'
```
*Kỳ vọng: HTTP 201 Created, trả về bản ghi waiting list entry có status `"waiting"`.*

---

### Bước 4.2: Kích hoạt Slot trống bằng cách Hủy một lịch hẹn hiện có
- Giả lập bệnh nhân (ID 2) hủy lịch hẹn số 2 đang hoạt động (gắn với slot của chuyên khoa Tim mạch):

```bash
curl -X POST http://localhost:3000/api/appointments/2/cancel \
  -H "X-Demo-User-Id: 2"
```
*Kỳ vọng: HTTP 200 OK. Lịch hẹn số 2 bị hủy. Ngay sau khi transaction hủy commit, Offer Engine tự động kích hoạt in-process, tìm thấy bệnh nhân ID 3 có ưu tiên `high` và tạo một `appointment_offers` với thời hạn 15 phút.*

---

### Bước 4.3: Bệnh nhân kiểm tra đề xuất trên Ứng dụng (In-App Polling)
- Bệnh nhân (ID 3) gọi API lấy danh sách đề xuất:

```bash
curl -X GET http://localhost:3000/api/my-offers \
  -H "X-Demo-User-Id: 3"
```
*Kỳ vọng: HTTP 200 OK, trả về danh sách có 1 đề xuất ở trạng thái `"pending"` cho slot vừa trống.*

---

### Bước 4.4: Bệnh nhân chấp nhận đề xuất khám
- Bệnh nhân (ID 3) gửi yêu cầu chấp nhận đề xuất (giả sử Offer ID là 1):

```bash
curl -X POST http://localhost:3000/api/my-offers/1/accept \
  -H "Content-Type: application/json" \
  -H "X-Demo-User-Id: 3" \
  -d '{"type": "in_person"}'
```
*Kỳ vọng: HTTP 200 OK. Đề xuất chuyển thành `"accepted"`, lịch hẹn mới được tạo cho bệnh nhân ID 3, slot chuyển thành `"booked"`, và yêu cầu trong danh sách chờ chuyển thành `"booked"`.*

---

### Bước 4.5: Kiểm tra Tiến trình Sweeper quét Đề xuất Hết hạn
- Trong kịch bản bệnh nhân không phản hồi sau 15 phút, kích hoạt sweeper thủ công để kiểm tra:

```bash
curl -X POST http://localhost:3000/api/internal/offers/sweep \
  -H "X-Demo-User-Id: 1"
```
*Kỳ vọng: HTTP 200 OK, báo cáo số lượng offer đã hết hạn và chuyển giao cho bệnh nhân kế tiếp.*
