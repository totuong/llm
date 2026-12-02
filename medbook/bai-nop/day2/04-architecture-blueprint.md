# Bản Thiết Kế Kiến Trúc (Architecture Blueprint)
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

> **Tài liệu:** `bai-nop/day2/04-architecture-blueprint.md`  
> **Tổng hợp từ:** `specs/001-waiting-list/plan.md`, `research.md`, `data-model.md`, `contracts/waiting-list-api.md`  
> **Nguyên tắc cốt lõi:** Tuân thủ 100% Hiến chương MedBook v1.0.0 (Ngăn xếp cố định: Node.js 20, Express 4, PostgreSQL 16, SQL thuần tham số hóa `pg`, Frontend thuần, không thêm bất kỳ runtime dependency nào ngoài `express` và `pg`).

---

## 1. Sơ đồ Kiến trúc Tổng quan (High-Level Architecture Diagram)

Kiến trúc hệ thống được thiết kế theo mô hình phân tầng nghiêm ngặt một chiều: `Route → Service → Repository → Database`. Toàn bộ Offer Engine và Sweeper chạy in-process trong cùng tiến trình Node.js của MedBook, sử dụng PostgreSQL làm Nguồn sự thật duy nhất (Single Source of Truth).

```mermaid
flowchart TD
    subgraph Clients["Tác nhân & Giao diện (Frontend thuần HTML/CSS/JS)"]
        Patient["Bệnh nhân (Patient)<br/>Polling GET /api/my-offers"]
        Staff["Nhân viên y tế (Staff)<br/>Quản lý /api/waiting-list"]
    end

    subgraph Presentation["Tầng Định tuyến (Routes - Express 4)"]
        AuthMid["Middleware: demoAuth & requireRole"]
        R_Old["16 Endpoint API hiện hữu<br/>(BẢO TOÀN NGUYÊN VẸN)"]
        R_WL["waitingList.routes.js<br/>(/api/waiting-list, /api/my-waiting-list)"]
        R_Offers["offers.routes.js<br/>(/api/my-offers, /api/internal/offers)"]
    end

    subgraph Business["Tầng Nghiệp vụ (Services)"]
        ApptSvc["appointmentService.js<br/>(Hủy lịch & Đặt lịch)"]
        SlotSvc["slotService.js<br/>(Mở lại khung giờ)"]
        OfferSvc["offerService.js<br/>(Offer Engine & Sweeper Logic)"]
        SweeperTimer["Sweeper Timer (setInterval)<br/>(Quét hết hạn mỗi 30-60s)"]
    end

    subgraph DataAccess["Tầng Truy xuất Dữ liệu (Repositories - SQL thuần)"]
        ApptRepo["appointmentRepository.js"]
        SlotRepo["slotRepository.js"]
        WLRepo["waitingListRepository.js (MỚI)"]
        OfferRepo["offerRepository.js (MỚI)"]
    end

    subgraph Database["Cơ sở Dữ liệu (PostgreSQL 16)"]
        T_Users["users, patients, doctors, specializations"]
        T_Slots["slots (BẢO TOÀN status available/booked)"]
        T_Appts["appointments"]
        T_WL["waiting_list_entries (MỚI)"]
        T_Offers["appointment_offers (MỚI - Entity độc lập)"]
    end

    %% Tương tác Clients -> Routes
    Patient --> AuthMid
    Staff --> AuthMid
    AuthMid --> R_Old
    AuthMid --> R_WL
    AuthMid --> R_Offers

    %% Routes -> Services
    R_Old --> ApptSvc
    R_Old --> SlotSvc
    R_WL --> OfferSvc
    R_Offers --> OfferSvc
    SweeperTimer -->|"Kích hoạt định kỳ"| OfferSvc

    %% Routes điều phối kích hoạt Offer Engine (SAU COMMIT, NGOÀI TRANSACTION - TUÂN THỦ HIẾN CHƯƠNG III)
    R_Old -.->|"Sau khi service hủy/mở slot commit"| OfferSvc

    %% Services -> Repositories
    ApptSvc --> ApptRepo
    ApptSvc --> SlotRepo
    SlotSvc --> SlotRepo
    OfferSvc --> OfferRepo
    OfferSvc --> WLRepo
    OfferSvc --> SlotRepo
    OfferSvc --> ApptRepo

    %% Repositories -> Database
    ApptRepo --> T_Appts
    SlotRepo --> T_Slots
    WLRepo --> T_WL
    OfferRepo --> T_Offers
    ApptRepo --> T_Users
```

---

## 2. Danh Sách Component THÊM / SỬA trên Codebase MedBook

### 2.1 Các Component THÊM MỚI (New Components)

| Đường dẫn File Cụ thể | Tầng Kiến trúc | Trách nhiệm và Chức năng |
| :--- | :--- | :--- |
| `src/repositories/waitingListRepository.js` | Repository | Chứa 100% câu lệnh SQL thuần tham số hóa thao tác trên bảng `waiting_list_entries`: thêm bản ghi chờ, truy vấn danh sách chờ có lọc và sắp xếp tất định (`priority DESC, created_at ASC, id ASC`), hủy yêu cầu chờ. |
| `src/repositories/offerRepository.js` | Repository | Chứa câu lệnh SQL thuần thao tác trên bảng `appointment_offers`: tạo offer mới, truy vấn offer của bệnh nhân, khóa dòng `FOR UPDATE` để chuyển trạng thái offer (`accepted`, `rejected`, `expired`), truy vấn các offer quá hạn cho sweeper. |
| `src/services/offerService.js` | Service | Chứa toàn bộ logic nghiệp vụ của **Offer Engine**: thuật toán so khớp ứng viên phù hợp nhất (chuyên khoa, bác sĩ chỉ định, kiểm tra trùng giờ, kiểm tra lead time 30p, kiểm tra tối đa 1 offer pending/bệnh nhân), xử lý chấp nhận/từ chối offer trong transaction, và hàm `sweepExpiredOffers` cho background timer. |
| `src/routes/waitingList.routes.js` | Route | Tiếp nhận HTTP request cho danh sách chờ: `POST /api/waiting-list` (Staff), `GET /api/waiting-list` (Staff), `GET /api/my-waiting-list` (Patient), `DELETE /api/my-waiting-list/:id` (Patient). Gọi `offerService`. |
| `src/routes/offers.routes.js` | Route | Tiếp nhận HTTP request cho đề xuất khám: `GET /api/my-offers` (In-app polling), `POST /api/my-offers/:id/accept`, `POST /api/my-offers/:id/decline`, `POST /api/internal/offers/sweep`. |
| `tests/waitingList.test.js` | Testing | Bộ bài kiểm thử tích hợp mới bao phủ đầy đủ các User Stories, Happy Paths, Edge Cases và **kiểm thử tranh chấp đồng thời** (concurrency test) cho thao tác accept và sweeper. |

### 2.2 Các Component SỬA ĐỔI (Modified Existing Components)

| Đường dẫn File Cụ thể | Thay đổi Cụ thể | Lý do & Ranh giới Bảo toàn |
| :--- | :--- | :--- |
| `src/db/migrate.js` | Bổ sung câu lệnh `CREATE TABLE IF NOT EXISTS` cho 2 bảng mới `waiting_list_entries`, `appointment_offers` và các chỉ mục độc lập. | Giữ nguyên vẹn 6 bảng cũ. Không sửa đổi CHECK constraint của bảng `slots`. |
| `src/db/seed.js` | Bổ sung nạp dữ liệu mẫu ban đầu cho `waiting_list_entries` và `appointment_offers`. | Đảm bảo tính khả lặp (idempotent), không ghi đè dữ liệu người dùng tạo ra (khắc phục `HT-GAP-01`, `HT-GAP-02`). |
| `src/routes/appointments.routes.js` | Điều phối: Ngay sau khi `appointmentService.cancelAppointment` trả về thành công, Route gọi `offerService.processSlotAvailable(slotId)` trong khối try/catch riêng. | Đảm bảo **Service KHÔNG gọi Service** theo Hiến chương III. Lỗi trong Offer Engine không làm rollback giao dịch hủy lịch của bệnh nhân. |
| `src/routes/doctors.routes.js` | Điều phối: Khi staff cập nhật mở lại slot thành công (`slotService.updateSlot`), Route gọi `offerService.processSlotAvailable(slotId)`. | Tương tự hủy lịch, Route chịu trách nhiệm điều phối kích hoạt Offer Engine. |
| `src/services/appointmentService.js` | Giữ nguyên độc lập: Chỉ xử lý hủy lịch trong transaction, gọi xuống `appointmentRepository` và `slotRepository`. | Không phụ thuộc vào `offerService`, tuân thủ phân tầng nghiêm ngặt. |
| `src/services/slotService.js` | Giữ nguyên độc lập: Cập nhật slot, gọi xuống `slotRepository`. | Không phụ thuộc vào `offerService`, tuân thủ phân tầng nghiêm ngặt. |
| `server.js` | Đăng ký 2 routes mới (`/api/waiting-list`, `/api/offers`) và khởi động tiến trình background timer `setInterval` chạy `sweepExpiredOffers()` khi ứng dụng boot. | Giữ nguyên toàn bộ cấu hình server và middleware cũ. |
| `public/js/api.js` | Thêm các hàm fetch API client: `getWaitingList`, `addWaitingList`, `getMyOffers`, `acceptOffer`, `declineOffer`. | Tương tác với các endpoint mới. |
| `public/js/patient.js` | Thêm logic polling định kỳ gọi `GET /api/my-offers` và hiển thị Banner/Modal đề xuất slot khám kèm 2 nút "Chấp nhận" / "Từ chối". | Giao diện in-app thuần không build step. |
| `public/js/staff.js` | Bổ sung Tab "Danh sách chờ": bảng hiển thị bệnh nhân đang chờ theo chuyên khoa/mức ưu tiên và form tiếp nhận bệnh nhân mới. | Giao diện quản trị thuần cho nhân viên y tế. |

---

## 3. Quyết định Công nghệ & Ràng buộc Bất biến

- **Ngăn xếp công nghệ cố định**: Node.js 20, Express 4, PostgreSQL 16, SQL thuần tham số hóa (`pg`), Frontend HTML/CSS/JavaScript thuần (ES module, không framework, không bước build).
- **Tuyệt đối KHÔNG thêm runtime dependency**: Không sử dụng Message Broker (RabbitMQ, Redis, Kafka), không dùng thư viện quản lý job (BullMQ, Agenda), không dùng ORM (Prisma, Sequelize, TypeORM).
- **Bảo toàn 16 Endpoint cũ và 14 Test tích hợp**: 14 test cũ trong `tests/api.test.js` bắt buộc phải luôn xanh. Các endpoint mới hoàn toàn nằm ở nhánh URL riêng.
- **`AppointmentOffer` là Entity Độc lập**: Bảng `appointment_offers` là bảng riêng biệt, không phải là cột trạng thái bổ sung trong bảng `appointments` hay `slots`.
- **Cơ chế Thông báo**: In-App Polling thông qua API `GET /api/my-offers` (khoảng chu kỳ 10–15s từ frontend), loại bỏ nhu cầu SMS/Email bên thứ ba.
- **Chuẩn hóa Múi giờ**: Mọi phép tính toán Lead time (30 phút) và Offer TTL (15 phút) phải quy chiếu thống nhất theo múi giờ địa phương UTC+7 của phòng khám để khắc phục sai lệch múi giờ với PostgreSQL UTC (`HT-GAP-23`).

---

## 4. Phân tích Đánh đổi Kiến trúc (Trade-Off Analysis)

Hệ thống đã đánh giá 3 phương án kiến trúc trong Ma trận có trọng số tại [research.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/research.md):

| Tiêu chí (Trọng số) | Phương án A (Đồng bộ) | Phương án B (In-Process + Sweeper - CHỌN) | Phương án C (Message Broker + Worker) |
| :--- | :---: | :---: | :---: |
| **Tuân thủ Hiến chương (25%)** | 5 (1.25) | **5 (1.25)** *(Không thêm dependency)* | 1 (0.25) *(Vi phạm nghiêm trọng)* |
| **Xử lý Timeout/TTL (20%)** | 1 (0.20) *(Thất bại, không có timer)* | **5 (1.00)** *(Sweeper định kỳ)* | 5 (1.00) *(Delay queues)* |
| **Độ phức tạp & Bảo trì (20%)** | 4 (0.80) | **4 (0.80)** *(Codebase gọn, dễ hiểu)* | 2 (0.40) *(Thêm broker & cụm worker)* |
| **Hiệu năng & Mở rộng (15%)** | 2 (0.30) *(Nghẽn request hủy lịch)* | **4 (0.60)** *(Tách biệt sau commit)* | 5 (0.75) *(Mở rộng ngang tối ưu)* |
| **Khả năng Rollback & Vận hành (20%)**| 3 (0.60) | **5 (1.00)** *(DB là nguồn sự thật)* | 2 (0.40) *(Phức tạp khi rollback)* |
| **TỔNG ĐIỂM CÓ TRỌNG SỐ** | **3.15** | **4.65 (WINNER)** | **2.80** |

### Lý do lựa chọn Phương án B
1. **Đáp ứng hoàn hảo yêu cầu cốt lõi**: Khắc phục triệt để nhược điểm của Phương án A bằng tiến trình Sweeper định kỳ quét và thu hồi đề xuất quá hạn 15 phút.
2. **Không vi phạm Hiến chương**: Giữ nguyên cam kết "chạy bằng một lệnh duy nhất `docker compose up`", không kéo theo Redis hay RabbitMQ như Phương án C.
3. **Độ tin cậy cao**: Trạng thái 100% nằm trong database; nếu tiến trình Node.js bị restart, sweeper khởi động lại sẽ tiếp tục quét các offer quá hạn mà không bị mất dữ liệu.

---

## 5. Rủi ro Chính & Chiến lược Giảm thiểu (Risks & Mitigations)

### 5.1 Rủi ro Tranh chấp Đồng thời: Bệnh nhân Chấp nhận đúng lúc Sweeper Quét Hết hạn
- **Kịch bản**: Bệnh nhân bấm nút "Chấp nhận" ở giây thứ 59 của phút thứ 15, đúng thời điểm background sweeper chạy câu lệnh cập nhật hết hạn.
- **Hậu quả nếu không kiểm soát**: Cả hai tiến trình cùng ghi nhận thành công, vừa tạo lịch hẹn mới vừa gửi đề xuất cho người tiếp theo (double booking).
- **Chiến lược giảm thiểu (Hiến chương V)**:
  - Cả thao tác Accept của bệnh nhân và thao tác Expire của Sweeper đều bắt buộc mở Transaction và sử dụng khóa dòng `SELECT * FROM appointment_offers WHERE id = $1 FOR UPDATE`.
  - Tiến trình nào giành được khóa trước sẽ kiểm tra điều kiện:
    - Nếu Bệnh nhân khóa trước và thấy `status = 'pending' AND expires_at >= NOW()`: chuyển thành `accepted`, tạo lịch hẹn, chuyển slot sang `booked`. Khi Sweeper đọc sau, thấy `status = 'accepted'` nên bỏ qua.
    - Nếu Sweeper khóa trước: chuyển thành `expired`, giải phóng slot. Khi Bệnh nhân đọc sau, thấy `status = 'expired'` lập tức rollback và trả về mã lỗi HTTP 409: `"Đề xuất đã hết hạn phản hồi"`.

---

### 5.2 Rủi ro Hai Slot trống Xuất hiện Cùng lúc: Gửi 2 Đề xuất cho Cùng 1 Bệnh nhân
- **Kịch bản**: Hai bệnh nhân hủy lịch ở 2 slot khác nhau gần như cùng một giây. Cả hai luồng Offer Engine đều chọn ra cùng một ứng viên X có mức ưu tiên cao nhất trong hàng chờ.
- **Hậu quả**: Bệnh nhân X nhận 2 lời mời cùng lúc, chiếm giữ 2 slot và làm nghẽn hàng chờ của người khác.
- **Chiến lược giảm thiểu (Lớp phòng thủ cuối)**:
  - Thiết lập **Chỉ mục Duy nhất Từng phần (Partial Unique Index)** tại cơ sở dữ liệu:
    ```sql
    CREATE UNIQUE INDEX idx_offers_single_active_per_patient 
    ON appointment_offers (patient_id) 
    WHERE status = 'pending';
    ```
  - Khi luồng 2 cố gắng tạo offer thứ hai cho bệnh nhân X, database sẽ chặn ngay lập tức do vi phạm unique index. Luồng 2 bắt lỗi này, bỏ qua bệnh nhân X và tự động chọn bệnh nhân phù hợp kế tiếp trong hàng chờ.

---

### 5.3 Rủi ro Hai Người Cùng Đặt vào 1 Slot: Bệnh nhân Vãng lai vs Bệnh nhân Nhận Đề xuất
- **Kịch bản**: Một người dùng vãng lai gọi `POST /api/appointments` để đặt slot ngay trong lúc slot đó đang có đề xuất `pending` gửi cho bệnh nhân trong danh sách chờ.
- **Hậu quả**: Người dùng vãng lai đặt mất slot đã được hứa giữ chỗ cho bệnh nhân danh sách chờ.
- **Chiến lược giảm thiểu**:
  - Tại hàm `appointmentService.bookAppointment`, bên trong transaction có khóa dòng `SELECT * FROM slots WHERE id = $1 FOR UPDATE`, bổ sung kiểm tra:
    ```sql
    SELECT COUNT(*) FROM appointment_offers 
    WHERE slot_id = $1 AND status = 'pending' AND expires_at > NOW();
    ```
  - Nếu số lượng > 0 và người đặt không phải là người đang giữ offer, từ chối ngay với HTTP 409: `"Khung giờ đang được giữ chỗ cho danh sách chờ"`.
  - Đồng thời, chỉ mục duy nhất `idx_offers_single_active_per_slot` đảm bảo không bao giờ có 2 offer pending trên cùng 1 slot.

---

### 5.4 Rủi ro Lệch Múi giờ khi Tính toán Lead Time và Hạn Phản hồi (`HT-GAP-23`)
- **Kịch bản**: PostgreSQL và server Node chạy UTC; cột `slots.date` và `start_time` là giờ địa phương không timezone. Lệnh tính toán `date + start_time - NOW()` bị lệch 7 tiếng.
- **Chiến lược giảm thiểu**:
  - Không so sánh trực tiếp ngày giờ thuần với `CURRENT_TIMESTAMP` của PostgreSQL mà không chỉ định timezone.
  - Sử dụng hàm tạo timestamp chuẩn theo múi giờ địa phương của phòng khám (`Asia/Ho_Chi_Minh` / UTC+7) khi ghép chuỗi `date` và `start_time`, đảm bảo việc kiểm tra khoảng cách 30 phút và hạn phản hồi 15 phút luôn nhất quán và chính xác.

---

## 6. Kết Luận

Bản thiết kế kiến trúc này dung hòa tối ưu giữa **yêu cầu tự động hóa linh hoạt của nghiệp vụ danh sách chờ** và **các ràng buộc bất biến khắt khe của Hiến chương MedBook**:
- Bảo toàn trọn vẹn 16 endpoint cũ và 14 test tích hợp cũ.
- Giữ nguyên stack công nghệ tối giản, không thêm dependency.
- Ngăn chặn triệt để mọi nguy cơ tranh chấp đồng thời bằng khóa dòng database và 3 partial unique indexes.
- Cung cấp lộ trình triển khai chi tiết cho các bước tiếp theo của quy trình Spec-Kit (`/speckit-checklist` và `/speckit-tasks`).
