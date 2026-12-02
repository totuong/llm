# Implementation Plan: Quản lý Linh hoạt Danh sách Chờ (Waiting List)

**Branch**: `001-waiting-list` | **Date**: 2026-11-25 | **Spec**: [spec.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/spec.md)

**Input**: Feature specification from `specs/001-waiting-list/spec.md`

## Summary

Triển khai tính năng **Quản lý linh hoạt danh sách chờ (Waiting List)** cho MedBook: khi một khung giờ khám (slot) trở nên khả dụng do bệnh nhân hủy lịch hoặc nhân viên mở lại slot, hệ thống tự động xác định bệnh nhân phù hợp nhất trong danh sách chờ theo thứ tự ưu tiên tất định (mức ưu tiên y tế `urgent` > `high` > `normal` → thời gian đăng ký FIFO → ID tăng dần; đúng chuyên khoa và bác sĩ chỉ định; không trùng lịch).

Giải pháp kỹ thuật được chọn theo [research.md](file:///d:/Hangout/Master/LLM/medbook-speckit-hocvien/medbook/specs/001-waiting-list/research.md) là **Phương án B: Offer Engine in-process, Cơ sở dữ liệu PostgreSQL là Nguồn sự thật duy nhất (Single Source of Truth), Sweeper `setInterval` quét đề xuất quá hạn**. `AppointmentOffer` là thực thể độc lập; Offer Engine được kích hoạt điều phối tại tầng Route SAU KHI service hủy/mở slot hoàn tất (đảm bảo Service không gọi Service theo Hiến chương III); không lưu state trong bộ nhớ RAM; giao tiếp thông báo in-app qua API `GET /api/my-offers`.

---

## Technical Context

- **Language/Version**: Node.js v20.x
- **Framework/Runtime**: Express 4.x
- **Storage/Database**: PostgreSQL 16.x với thư viện driver SQL thuần `pg`
- **Testing Framework**: Node.js built-in test runner (`node --test --test-concurrency=1 tests/*.test.js`, sử dụng `node:test`, `node:assert/strict` và `fetch` — chạy tuần tự để tránh `tests/api.test.js` `TRUNCATE` DB đồng thời với `tests/waitingList.test.js` theo `HT-GAP-14`)
- **Frontend**: Vanilla HTML/CSS/JavaScript thuần (chuẩn ES module, không framework, không build step)
- **Primary Dependencies**: CHỈ DUY NHẤT `express` và `pg` (Tuân thủ Hiến chương II)
- **Target Platform**: Node.js Linux/Windows server, chạy bằng một lệnh `docker compose up` hoặc `npm start`
- **Project Type**: Web service + Monolithic single-page application (SPA demo)
- **Performance Goals**: Phản hồi API < 100ms; tự động kích hoạt tạo đề xuất cho bệnh nhân trong danh sách chờ trong vòng < 2 giây sau khi slot trống
- **Constraints**: 
  - Tuyệt đối không thêm dependency runtime mới.
  - 16 endpoint cũ và 14 bài kiểm thử tích hợp hiện có phải pass 100%; `seed.js` tuyệt đối không tạo offer `pending` hay entry `waiting` làm ảnh hưởng các slot/chuyên khoa đang dùng trong 14 test cũ (`slot 1`, `slot 2` chuyên khoa `Tim mạch`).
  - Giữ nguyên CHECK constraint của bảng `slots` (`status IN ('available', 'booked')`).
  - Kiểm tra quyền sở hữu dữ liệu bắt buộc nằm ở tầng Service.
  - Thông báo lỗi bằng tiếng Việt, ngắn gọn, không lộ câu lệnh SQL hay database error (`FR-018`); kiểm tra chặt `type` khi accept (`'in_person'`/`'online'`, mặc định `'in_person'`, báo 400 nếu sai, báo 409 nếu phát sinh trùng lịch lúc accept).
  - Chuẩn hóa so sánh thời gian theo múi giờ địa phương UTC+7 để tránh lỗi lệch 7 tiếng với PostgreSQL UTC (HT-GAP-23): các cột mốc thời gian (`created_at`, `updated_at`, `expires_at`) dùng `TIMESTAMPTZ` đồng nhất với `appointments.created_at`, còn `slots.date + slots.start_time` được quy đổi qua `AT TIME ZONE 'Asia/Ho_Chi_Minh'`.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Nguyên tắc / Ràng buộc | Đánh giá Tuân thủ | Trạng thái |
| :--- | :--- | :---: |
| **I. Không phá hợp đồng đang chạy** | Giữ nguyên 16 endpoint cũ và 14 test tích hợp hiện có. Chỉ bổ sung 8 endpoint mới dưới `/api/waiting-list`, `/api/my-offers` và `/api/internal`. Bảng `slots` giữ nguyên cấu trúc và CHECK constraint. | **PASS** |
| **II. Không thêm dependency runtime** | 100% giải pháp sử dụng Node.js timer (`setInterval`) và SQL thuần với `pg`, loại bỏ hoàn toàn Message Broker ngoài (RabbitMQ/Redis/BullMQ). | **PASS** |
| **III. Kiến trúc phân lớp, không nhảy tầng** | Tuân thủ luồng một chiều `Route → Service → Repository`. Route chỉ nhận/trả HTTP và điều phối; Service xử lý business logic & transaction và KHÔNG gọi Service khác; Repository chỉ chứa SQL tham số hóa. Tầng Route điều phối việc gọi Offer Engine sau khi service chính hoàn tất. | **PASS** |
| **IV. SQL thuần, tham số hóa, không ORM** | Toàn bộ các truy vấn thêm mới trong `waitingListRepository.js` và `offerRepository.js` đều dùng `$1, $2...`. Không đưa ORM / Query Builder vào repo. | **PASS** |
| **V. Đổi trạng thái đồng thời phải an toàn** | Mọi thao tác chuyển trạng thái đề xuất, slot và lịch hẹn nằm trong transaction với khóa dòng (`SELECT ... FOR UPDATE`). Thiết lập 3 partial unique indexes làm lớp phòng thủ cuối cùng chống trùng đề xuất. | **PASS** |
| **VI. Mã quy tắc nghiệp vụ & Không tự bịa** | Toàn bộ quy tắc khớp, TTL 15 phút, ưu tiên 3 mức, lead time 30 phút đều có mã đối chiếu từ `02-quy-tac-nghiep-vu.md` và `Clarifications`. Quyền staff thao tác hộ (`FR-016`) được gắn `[CẦN XÁC NHẬN — NGOÀI PHẠM VI V1]` và loại khỏi phạm vi hiện thực lần này, không tự bịa luật mới. | **PASS** |
| **VII. Tài liệu trước, code sau** | Hoàn tất đầy đủ `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` trước khi viết code. | **PASS** |
| **VIII. Kiểm thử từ tiêu chí chấp nhận** | Mọi AC Given-When-Then đều có kịch bản kiểm thử đối ứng, bao gồm kiểm thử tranh chấp đồng thời (concurrency test) khi có nhiều request cùng lúc. | **PASS** |
| **Ràng buộc kỹ thuật bổ sung** | Node 20, Express 4, PostgreSQL 16, frontend thuần, lỗi tiếng Việt không lộ SQL, seed idempotent chạy lại nhiều lần không lỗi, kiểm tra quyền sở hữu ở Service. | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/001-waiting-list/
├── spec.md              # Đặc tả tính năng và tiêu chí chấp nhận Given-When-Then
├── checklists/
│   └── requirements.md  # Checklist kiểm định chất lượng đặc tả
├── plan.md              # Kế hoạch kỹ thuật tổng thể (file này)
├── research.md          # Đánh giá kiến trúc 3 phương án & Ma trận quyết định
├── data-model.md        # Mô hình dữ liệu, ERD, máy trạng thái & chỉ mục phòng thủ
├── contracts/
│   └── waiting-list-api.md # Hợp đồng 8 API endpoints mới
└── quickstart.md        # Hướng dẫn khởi tạo, chạy migration, seed và kiểm thử
```

### Source Code Layout (repository root)

```text
medbook/
├── src/
│   ├── db/
│   │   ├── migrate.js                # Bổ sung 2 bảng waiting_list_entries & appointment_offers
│   │   ├── pool.js                   # Kết nối cơ sở dữ liệu PostgreSQL hiện có
│   │   └── seed.js                   # Bổ sung dữ liệu mẫu cho danh sách chờ (idempotent)
│   ├── middleware/
│   │   ├── demoAuth.js               # Xác thực người dùng qua header X-Demo-User-Id
│   │   └── requireRole.js            # Phân quyền vai trò patient / staff
│   ├── repositories/
│   │   ├── appointmentRepository.js  # Sửa đổi nhẹ: bổ sung kiểm tra offer pending & trùng lịch cho slot/bệnh nhân
│   │   ├── doctorRepository.js       # Kế thừa hiện hữu
│   │   ├── slotRepository.js         # Sửa đổi nhẹ: bổ sung truy vấn chi tiết slot kèm specialization_id & mốc giờ UTC+7
│   │   ├── userRepository.js         # Kế thừa hiện hữu
│   │   ├── waitingListRepository.js  # MỚI: Truy vấn SQL tham số hóa cho waiting_list_entries
│   │   └── offerRepository.js        # MỚI: Truy vấn SQL tham số hóa cho appointment_offers
│   ├── routes/
│   │   ├── appointments.routes.js    # Điểm điều phối: Gọi offerService.processSlotAvailable sau khi hủy lịch thành công
│   │   ├── auth.routes.js            # Kế thừa hiện hữu
│   │   ├── doctors.routes.js         # Điểm điều phối: Gọi processSlotAvailable khi slot chuyển 'booked' → 'available', hoặc revokePendingOffersForSlot khi staff khóa/đổi giờ slot
│   │   ├── waitingList.routes.js     # MỚI: Route quản lý danh sách chờ (staff & patient)
│   │   └── offers.routes.js          # MỚI: Route cho đề xuất khám (my-offers & sweep)
│   ├── services/
│   │   ├── appointmentService.js     # Giữ độc lập (Hiến chương III): bổ sung chặn đặt vãng lai nếu slot có pending offer còn hạn
│   │   ├── authService.js            # Kế thừa hiện hữu
│   │   ├── slotService.js            # Giữ độc lập (Hiến chương III): trả kèm previousStatus để Route phân biệt chuyển trạng thái thực sự
│   │   └── offerService.js           # MỚI: Thuật toán so khớp, tạo offer, thu hồi offer, và Sweeper (kèm stopSweeper, runSweeperOnce cho node:test)
│   └── utils/
│       └── validate.js               # Tiện ích kiểm tra dữ liệu đầu vào
├── public/
│   ├── js/
│   │   ├── api.js                    # Bổ sung client calls cho waiting list & offers (nếu tách) hoặc trong views
│   │   └── views/
│   │       ├── patient.js            # Bổ sung banner/thẻ đề xuất nổi bật đầu trang (bác sĩ, chuyên khoa, phòng, ngày giờ, đếm ngược, 2 nút Chấp nhận/Từ chối ≤ 2 thao tác) + danh sách chờ của tôi
│   │       └── staff.js              # Bổ sung tab xem và tiếp nhận danh sách chờ
│   └── index.html                    # Giao diện web SPA hiện có
├── server.js                         # Đăng ký route mới & khởi động sweeper timer (hỗ trợ graceful teardown)
└── tests/
    ├── api.test.js                   # 14 test tích hợp cũ (BẢO TOÀN XANH 100%)
    └── waitingList.test.js           # MỚI: Test tích hợp mới (node:test), bảo vệ quyền sở hữu & concurrency
```

**Structure Decision**: Cấu trúc Monolith phân lớp truyền thống `Route → Service → Repository` với Frontend thuần nằm trong thư mục `public/`. Hoàn toàn tương thích và kế thừa mượt mà từ cấu trúc hiện hữu của MedBook, không làm xáo trộn kiến trúc ban đầu.

---

## Complexity Tracking

> **Đánh giá Vi phạm**: Không có vi phạm Hiến chương nào cần biện minh. Tất cả các thiết kế đều tuân thủ 100% các nguyên tắc quản trị và ràng buộc kỹ thuật.
