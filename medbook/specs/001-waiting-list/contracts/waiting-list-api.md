# API Contracts: Quản lý Linh hoạt Danh sách Chờ (Waiting List)
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

> **Tài liệu:** `specs/001-waiting-list/contracts/waiting-list-api.md`  
> **Nguyên tắc bảo toàn (Constitution I):** Giữ nguyên vẹn 16 endpoint API cũ (`HT-API-01` → `HT-API-16`). Mọi thay đổi chỉ được **THÊM MỚI** các endpoint dưới đây.  
> **Quy ước chung:**  
> - Xác thực demo qua header: `X-Demo-User-Id: <user_id>`.  
> - Định dạng dữ liệu: JSON hai chiều (`Content-Type: application/json`).  
> - Phản hồi thành công: `{ "data": ... }` (Tạo mới: HTTP 201; thao tác khác: HTTP 200).  
> - Phản hồi lỗi: `{ "error": "<thông báo tiếng Việt ngắn gọn, không lộ SQL>" }`.

---

## Danh sách Endpoint Mới

| Mã API | Phương thức | Đường dẫn | Vai trò (Role) | Chức năng chính |
| :--- | :---: | :--- | :---: | :--- |
| `API-WL-01` | `POST` | `/api/waiting-list` | `staff` | Nhân viên thêm bệnh nhân vào danh sách chờ |
| `API-WL-02` | `GET` | `/api/waiting-list` | `staff` | Nhân viên xem danh sách bệnh nhân đang chờ |
| `API-WL-03` | `GET` | `/api/my-waiting-list` | `patient` | Bệnh nhân xem các yêu cầu chờ của chính mình |
| `API-WL-04` | `DELETE` | `/api/my-waiting-list/:id` | `patient` | Bệnh nhân tự hủy yêu cầu chờ của mình |
| `API-WL-05` | `GET` | `/api/my-offers` | `patient` | Bệnh nhân lấy danh sách đề xuất slot khám (Polling) |
| `API-WL-06` | `POST` | `/api/my-offers/:id/accept` | `patient` | Bệnh nhân chấp nhận đề xuất slot khám |
| `API-WL-07` | `POST` | `/api/my-offers/:id/decline` | `patient` | Bệnh nhân từ chối đề xuất slot khám |
| `API-WL-08` | `POST` | `/api/internal/offers/sweep` | `staff` / Internal | Kích hoạt quét đề xuất hết hạn (phục vụ test và runner) |

---

## Chi tiết Từng Endpoint

### API-WL-01 · `POST /api/waiting-list`
Nhân viên y tế thêm bệnh nhân vào danh sách chờ khám.

- **Header bắt buộc**: `X-Demo-User-Id` (vai trò `staff`)
- **Request Body**:
  ```json
  {
    "patientId": 3,
    "specializationId": 1,
    "doctorId": 2,
    "priority": "high"
  }
  ```
  *(Ghi chú: `doctorId` là tùy chọn (nullable); `priority` là tùy chọn, mặc định `"normal"` nếu bỏ trống).*
- **Phản hồi Thành công (HTTP 201 Created)**:
  ```json
  {
    "data": {
      "id": 1,
      "patientId": 3,
      "patientName": "Lê Văn C",
      "specializationId": 1,
      "specialization": "Tim mạch",
      "doctorId": 2,
      "doctorName": "BS. Nguyễn Văn A",
      "priority": "high",
      "status": "waiting",
      "createdAt": "2026-11-25T14:30:00.000Z"
    }
  }
  ```
- **Mã lỗi thường gặp**:
  - `400 Bad Request`: `Thiếu patientId` · `Thiếu specializationId` · `Mức ưu tiên không hợp lệ` (phải là `urgent`, `high`, hoặc `normal`).
  - `401 Unauthorized`: `Thiếu tài khoản demo` · `Không tìm thấy tài khoản demo`.
  - `403 Forbidden`: `Không đủ quyền` (nếu role không phải `staff`).
  - `404 Not Found`: `Không tìm thấy bệnh nhân` · `Không tìm thấy chuyên khoa` · `Không tìm thấy bác sĩ`.
  - `409 Conflict`: `Bệnh nhân đã có yêu cầu chờ đang hoạt động cho chuyên khoa này`.

---

### API-WL-02 · `GET /api/waiting-list`
Nhân viên y tế xem danh sách chờ, có thể lọc theo chuyên khoa và trạng thái.

- **Header bắt buộc**: `X-Demo-User-Id` (vai trò `staff`)
- **Query Parameters**:
  - `specializationId` (tùy chọn): Lọc theo mã chuyên khoa.
  - `status` (tùy chọn): Mặc định `"waiting"`. Hỗ trợ `"waiting"`, `"booked"`, `"cancelled"`.
- **Phản hồi Thành công (HTTP 200 OK)**:
  ```json
  {
    "data": [
      {
        "id": 1,
        "patientId": 3,
        "patientName": "Lê Văn C",
        "phone": "0912345678",
        "specializationId": 1,
        "specialization": "Tim mạch",
        "doctorId": 2,
        "doctorName": "BS. Nguyễn Văn A",
        "priority": "urgent",
        "status": "waiting",
        "createdAt": "2026-11-25T14:30:00.000Z"
      }
    ]
  }
  ```

---

### API-WL-03 · `GET /api/my-waiting-list`
Bệnh nhân xem các yêu cầu chờ khám của chính mình.

- **Header bắt buộc**: `X-Demo-User-Id` (vai trò `patient`)
- **Phản hồi Thành công (HTTP 200 OK)**:
  ```json
  {
    "data": [
      {
        "id": 1,
        "specializationId": 1,
        "specialization": "Tim mạch",
        "doctorId": 2,
        "doctorName": "BS. Nguyễn Văn A",
        "priority": "normal",
        "status": "waiting",
        "createdAt": "2026-11-25T14:30:00.000Z"
      }
    ]
  }
  ```

---

### API-WL-04 · `DELETE /api/my-waiting-list/:id`
Bệnh nhân hủy một yêu cầu chờ khám của chính mình.

- **Header bắt buộc**: `X-Demo-User-Id` (vai trò `patient`)
- **Phản hồi Thành công (HTTP 200 OK)**:
  ```json
  {
    "data": {
      "id": 1,
      "status": "cancelled",
      "message": "Đã hủy yêu cầu trong danh sách chờ thành công"
    }
  }
  ```
- **Mã lỗi**:
  - `403 Forbidden`: `Không đủ quyền` (nếu cố tình hủy yêu cầu chờ của bệnh nhân khác - kiểm tra quyền sở hữu tại Service).
  - `404 Not Found`: `Không tìm thấy yêu cầu chờ`.
  - `409 Conflict`: `Yêu cầu chờ đã hoàn thành hoặc đã bị hủy`.

---

### API-WL-05 · `GET /api/my-offers`
Bệnh nhân truy vấn danh sách đề xuất giữ chỗ slot khám (phục vụ cơ chế In-App Polling).

- **Header bắt buộc**: `X-Demo-User-Id` (vai trò `patient`)
- **Query Parameters**:
  - `status` (tùy chọn): Mặc định `"pending"`.
- **Phản hồi Thành công (HTTP 200 OK)**:
  ```json
  {
    "data": [
      {
        "id": 10,
        "waitingListEntryId": 1,
        "slotId": 5,
        "doctorId": 2,
        "doctorName": "BS. Nguyễn Văn A",
        "specialization": "Tim mạch",
        "room": "P201",
        "date": "2026-11-26",
        "startTime": "09:00",
        "endTime": "09:30",
        "status": "pending",
        "expiresAt": "2026-11-25T14:45:00.000Z",
        "createdAt": "2026-11-25T14:30:00.000Z"
      }
    ]
  }
  ```

---

### API-WL-06 · `POST /api/my-offers/:id/accept`
Bệnh nhân chấp nhận đề xuất giữ chỗ khám. Hệ thống tự động tạo lịch hẹn mới, chuyển slot sang `booked`, và hoàn thành yêu cầu chờ.

- **Header bắt buộc**: `X-Demo-User-Id` (vai trò `patient`)
- **Request Body**:
  ```json
  {
    "type": "in_person"
  }
  ```
  *(Ghi chú: `type` có thể là `"in_person"` hoặc `"online"`, mặc định `"in_person"`).*
- **Phản hồi Thành công (HTTP 200 OK)**:
  ```json
  {
    "data": {
      "offerId": 10,
      "status": "accepted",
      "appointment": {
        "id": 25,
        "patientId": 3,
        "slotId": 5,
        "status": "booked",
        "type": "in_person",
        "createdAt": "2026-11-25 14:35"
      }
    }
  }
  ```
- **Mã lỗi**:
  - `403 Forbidden`: `Không đủ quyền` (nếu đề xuất không thuộc về bệnh nhân đang đăng nhập).
  - `404 Not Found`: `Không tìm thấy đề xuất`.
  - `409 Conflict`:
    - `Đề xuất đã hết hạn phản hồi`.
    - `Đề xuất đã được xử lý hoặc bị từ chối`.
    - `Khung giờ đã được đặt bởi người khác`.

---

### API-WL-07 · `POST /api/my-offers/:id/decline`
Bệnh nhân chủ động từ chối đề xuất slot khám. Hệ thống đánh dấu đề xuất `rejected` và tự động tìm ứng viên tiếp theo trong danh sách chờ.

- **Header bắt buộc**: `X-Demo-User-Id` (vai trò `patient`)
- **Request Body**: Rỗng `{}`.
- **Phản hồi Thành công (HTTP 200 OK)**:
  ```json
  {
    "data": {
      "offerId": 10,
      "status": "rejected",
      "message": "Đã từ chối đề xuất khám thành công"
    }
  }
  ```
- **Mã lỗi**:
  - `403 Forbidden`: `Không đủ quyền` (nếu đề xuất thuộc bệnh nhân khác).
  - `404 Not Found`: `Không tìm thấy đề xuất`.
  - `409 Conflict`: `Chỉ có thể từ chối đề xuất đang chờ phản hồi`.

---

### API-WL-08 · `POST /api/internal/offers/sweep`
Kích hoạt thủ công tiến trình quét các đề xuất quá hạn. Dùng cho background sweeper và các bài kiểm thử tự động.

- **Header bắt buộc**: `X-Demo-User-Id` (vai trò `staff`)
- **Request Body**: Rỗng `{}`.
- **Phản hồi Thành công (HTTP 200 OK)**:
  ```json
  {
    "data": {
      "sweptCount": 2,
      "reassignedCount": 2,
      "releasedSlotCount": 0
    }
  }
  ```
