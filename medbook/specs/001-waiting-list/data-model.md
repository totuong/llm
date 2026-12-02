# Data Model: Quản lý Linh hoạt Danh sách Chờ (Waiting List)
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

> **Tài liệu:** `specs/001-waiting-list/data-model.md`  
> **Nguyên tắc thiết kế (Constitution V & I):** SQL thuần, tham số hóa, khóa dòng trong transaction, chỉ mục duy nhất làm lớp phòng thủ cuối, không phá vỡ schema và hợp đồng của bảng `slots` và `appointments` hiện hữu.

---

## 1. Sơ đồ Thực thể Quan hệ (Entity Relationship Diagram - ERD)

```mermaid
erDiagram
    PATIENTS ||--o{ WAITING_LIST_ENTRIES : "đăng ký"
    SPECIALIZATIONS ||--o{ WAITING_LIST_ENTRIES : "thuộc chuyên khoa"
    DOCTORS |o--o{ WAITING_LIST_ENTRIES : "chỉ định (tùy chọn)"
    
    WAITING_LIST_ENTRIES ||--o{ APPOINTMENT_OFFERS : "tạo đề xuất"
    SLOTS ||--o{ APPOINTMENT_OFFERS : "gắn với slot"
    PATIENTS ||--o{ APPOINTMENT_OFFERS : "gửi tới bệnh nhân"
    
    APPOINTMENT_OFFERS |o--o| APPOINTMENTS : "sinh ra khi accepted"
    SLOTS ||--o| APPOINTMENTS : "được đặt bởi"
    PATIENTS ||--o{ APPOINTMENTS : "sở hữu"

    WAITING_LIST_ENTRIES {
        serial id PK
        int patient_id FK
        int specialization_id FK
        int doctor_id FK "nullable"
        varchar priority "urgent, high, normal"
        varchar status "waiting, booked, cancelled"
        timestamp created_at
        timestamp updated_at
    }

    APPOINTMENT_OFFERS {
        serial id PK
        int waiting_list_entry_id FK
        int slot_id FK
        int patient_id FK
        varchar status "pending, accepted, rejected, expired, revoked"
        timestamp expires_at
        timestamp created_at
        timestamp updated_at
    }

    SLOTS {
        serial id PK
        int doctor_id FK
        date date
        time start_time
        time end_time
        varchar status "available, booked (BẢO TOÀN)"
    }

    APPOINTMENTS {
        serial id PK
        int patient_id FK
        int slot_id FK
        varchar status "booked, confirmed, cancelled"
        varchar type "in_person, online"
        timestamp created_at
    }
```

---

## 2. Chi tiết Các Bảng Dữ liệu Mới

### 2.1 Bảng `waiting_list_entries` (Yêu cầu trong danh sách chờ)

Lưu trữ thông tin nhu cầu khám đang chờ của bệnh nhân.

| Tên Cột | Kiểu Dữ liệu | Nullable | Ràng buộc / Mặc định | Ý nghĩa Nghiệp vụ |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `SERIAL` | ✗ | `PRIMARY KEY` | Định danh duy nhất của yêu cầu chờ |
| `patient_id` | `INTEGER` | ✗ | `REFERENCES patients(id)` | Bệnh nhân đăng ký chờ |
| `specialization_id` | `INTEGER` | ✗ | `REFERENCES specializations(id)` | Chuyên khoa cần khám |
| `doctor_id` | `INTEGER` | ✓ | `REFERENCES doctors(id)` | Bác sĩ chỉ định (NULL = bác sĩ nào cũng được) |
| `priority` | `VARCHAR(20)` | ✗ | `CHECK (priority IN ('urgent', 'high', 'normal')) DEFAULT 'normal'` | Mức ưu tiên y tế do nhân viên y tế gán |
| `status` | `VARCHAR(20)` | ✗ | `CHECK (status IN ('waiting', 'booked', 'cancelled')) DEFAULT 'waiting'` | Trạng thái yêu cầu chờ |
| `created_at` | `TIMESTAMP` | ✗ | `DEFAULT CURRENT_TIMESTAMP` | Thời điểm ghi nhận vào hàng chờ (dùng sắp xếp FIFO) |
| `updated_at` | `TIMESTAMP` | ✗ | `DEFAULT CURRENT_TIMESTAMP` | Thời điểm cập nhật cuối cùng |

#### Chỉ mục (Indexes):
1. **`idx_wle_matching`**:
   `CREATE INDEX idx_wle_matching ON waiting_list_entries (specialization_id, status, priority, created_at, id);`
   - *Mục đích*: Tối ưu hóa truy vấn tìm kiếm ứng viên phù hợp nhất (lọc theo chuyên khoa, `status = 'waiting'`, sắp xếp `priority DESC`, `created_at ASC`, `id ASC`).
2. **`idx_wle_unique_active_patient_spec`**:
   `CREATE UNIQUE INDEX idx_wle_unique_active_patient_spec ON waiting_list_entries (patient_id, specialization_id) WHERE status = 'waiting';`
   - *Mục đích (Lớp phòng thủ cuối)*: Một bệnh nhân tại một thời điểm chỉ được có tối đa 1 yêu cầu chờ đang hoạt động (`waiting`) cho cùng một chuyên khoa, ngăn ngừa việc spam hàng chờ.

---

### 2.2 Bảng `appointment_offers` (Đề xuất giữ chỗ tạm thời - Entity Độc lập)

Đại diện cho lời mời giữ chỗ khám một slot cụ thể gửi đến một bệnh nhân. Đây là **thực thể độc lập**, không làm biến đổi bảng `appointments` hay `slots`.

| Tên Cột | Kiểu Dữ liệu | Nullable | Ràng buộc / Mặc định | Ý nghĩa Nghiệp vụ |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `SERIAL` | ✗ | `PRIMARY KEY` | Định danh duy nhất của đề xuất |
| `waiting_list_entry_id` | `INTEGER` | ✗ | `REFERENCES waiting_list_entries(id)` | Yêu cầu chờ được khớp với đề xuất này |
| `slot_id` | `INTEGER` | ✗ | `REFERENCES slots(id)` | Slot khám được đề xuất giữ chỗ |
| `patient_id` | `INTEGER` | ✗ | `REFERENCES patients(id)` | Bệnh nhân nhận đề xuất (denormalized để truy vấn nhanh) |
| `status` | `VARCHAR(20)` | ✗ | `CHECK (status IN ('pending', 'accepted', 'rejected', 'expired', 'revoked')) DEFAULT 'pending'` | Trạng thái của đề xuất |
| `expires_at` | `TIMESTAMP` | ✗ | Không có mặc định (được tính: `created_at + INTERVAL '15 minutes'`) | Thời điểm hết hạn phản hồi |
| `created_at` | `TIMESTAMP` | ✗ | `DEFAULT CURRENT_TIMESTAMP` | Thời điểm tạo đề xuất |
| `updated_at` | `TIMESTAMP` | ✗ | `DEFAULT CURRENT_TIMESTAMP` | Thời điểm cập nhật trạng thái |

#### Chỉ mục & Ràng buộc Duy nhất Phòng thủ Cuối (Crucial Unique Indexes):
1. **`idx_offers_single_active_per_slot`**:
   `CREATE UNIQUE INDEX idx_offers_single_active_per_slot ON appointment_offers (slot_id) WHERE status = 'pending';`
   - *Mục đích*: **Một slot khám tại một thời điểm chỉ được phép có tối đa 1 đề xuất `pending`**. Tuyệt đối không gửi 2 lời mời cho cùng 1 slot (ngăn chặn race condition).
2. **`idx_offers_single_active_per_patient`**:
   `CREATE UNIQUE INDEX idx_offers_single_active_per_patient ON appointment_offers (patient_id) WHERE status = 'pending';`
   - *Mục đích*: **Một bệnh nhân tại một thời điểm chỉ được nhận tối đa 1 đề xuất `pending`**. Tránh việc 1 bệnh nhân ưu tiên cao giữ nhiều slot cùng lúc làm nghẽn hàng chờ.
3. **`idx_offers_no_repeat_rejected_slot`**:
   `CREATE UNIQUE INDEX idx_offers_no_repeat_rejected_slot ON appointment_offers (patient_id, slot_id) WHERE status IN ('rejected', 'expired');`
   - *Mục đích*: Ngăn chặn việc hệ thống gửi lại chính slot mà bệnh nhân vừa từ chối hoặc để hết hạn.
4. **`idx_offers_expiry_sweep`**:
   `CREATE INDEX idx_offers_expiry_sweep ON appointment_offers (expires_at) WHERE status = 'pending';`
   - *Mục đích*: Giúp tiến trình Sweeper quét cực nhanh các đề xuất quá hạn mà không cần duyệt toàn bảng (Full Table Scan).

---

## 3. Bảo toàn Bảng `slots` Hiện hữu (Constitution Nguyên tắc I)

- Bảng `slots` **GIỮ NGUYÊN HOÀN TOÀN** định nghĩa cấu trúc:
  ```sql
  status varchar(20) default 'available' check (status in ('available', 'booked'))
  ```
- **Cơ chế giữ chỗ tạm thời (Reservation mechanism)**:
  - Khi một đề xuất được tạo ở trạng thái `pending`, `slots.status` vẫn giữ là `'available'`.
  - Tuy nhiên, trong logic đặt lịch thông thường (`appointmentService.bookAppointment`), hệ thống kiểm tra thêm: nếu slot có một đề xuất `pending` còn hiệu lực (`expires_at > NOW()`), yêu cầu đặt lịch vãng lai sẽ bị từ chối với mã lỗi 409: `"Khung giờ đang được giữ chỗ cho danh sách chờ"`.
  - Nhờ đó, 16 endpoint cũ và 14 bài kiểm thử tích hợp cũ không bị ảnh hưởng, không vi phạm CHECK constraint của database.

---

## 4. Máy Trạng thái (State Machine Transitions)

### 4.1 Vòng đời của `WaitingListEntry`

```mermaid
stateDiagram-v2
    [*] --> waiting : Staff tiếp nhận (FR-001)
    waiting --> booked : Bệnh nhân chấp nhận offer (FR-008)
    waiting --> cancelled : Bệnh nhân / Staff hủy yêu cầu (FR-015)
    booked --> [*]
    cancelled --> [*]
```

### 4.2 Vòng đời của `AppointmentOffer`

```mermaid
stateDiagram-v2
    [*] --> pending : Kích hoạt sau khi slot khả dụng (FR-006)
    
    pending --> accepted : Bệnh nhân bấm "Chấp nhận" trong 15p (FR-008)
    pending --> rejected : Bệnh nhân bấm "Từ chối" (FR-009)
    pending --> expired : Sweeper quét quá hạn 15p (FR-010)
    pending --> revoked : Slot bị staff khóa/hủy (Edge Case)

    accepted --> [*] : Tạo lịch hẹn thành công (appointments)
    rejected --> [*] : Kích hoạt tìm ứng viên kế tiếp cho slot
    expired --> [*] : Kích hoạt tìm ứng viên kế tiếp cho slot
    revoked --> [*] : Giải phóng liên kết slot
```
