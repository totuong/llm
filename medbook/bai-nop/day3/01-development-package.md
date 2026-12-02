# Gói Phát triển (Development Package) — Ngày 3
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

> **Tài liệu:** `bai-nop/day3/01-development-package.md`
> **Ngày:** 2026-12-02
> **Commit chứa code:** `1abbaf7` (code + test), `6ea5296` (báo cáo testing/review), cả hai trên `main`
> **Nguồn ý định:** `specs/001-waiting-list/{spec,plan,data-model,tasks}.md`, `contracts/waiting-list-api.md`, Hiến chương `.specify/memory/constitution.md`

---

## 1. API mới

Tất cả dùng xác thực demo hiện có (`X-Demo-User-Id`), trả lỗi bằng tiếng Việt, và chỉ dùng `express` + `pg`.

| Mã | Endpoint | Vai trò | Trạng thái | Mã lỗi chính |
| :--- | :--- | :---: | :---: | :--- |
| API-WL-01 | `POST /api/waiting-list` | staff | ✅ | 201; 400 thiếu trường hoặc sai `priority`; 404 không có bệnh nhân/chuyên khoa/bác sĩ; 409 đã có yêu cầu chờ cùng chuyên khoa |
| API-WL-02 | `GET /api/waiting-list?specializationId=&status=` | staff | ✅ | Sắp xếp `urgent` > `high` > `normal`, cùng mức thì ai vào trước xếp trước (FIFO) |
| API-WL-03 | `GET /api/my-waiting-list` | patient | ❌ chưa làm | US5, P3 (T033–T036) |
| API-WL-04 | `DELETE /api/my-waiting-list/:id` | patient | ❌ chưa làm | US5, P3 (T033–T036) |
| API-WL-05 | `GET /api/my-offers?status=` | patient | ✅ | Mặc định `pending`, mới nhất trước |
| API-WL-06 | `POST /api/my-offers/:id/accept` body `{type}` | patient | ✅ | 200 kèm lịch hẹn; 400 sai `type`; 403 không phải chủ đề xuất; 404; 409 hết hạn, đã xử lý, slot đã có người đặt hoặc trùng lịch |
| API-WL-07 | `POST /api/my-offers/:id/decline` | patient | ✅ | 200, sau đó chuyển slot cho người kế tiếp; 403; 404; 409 |
| API-WL-08 | `POST /api/internal/offers/sweep` | staff | ✅ | `{sweptCount, reassignedCount, releasedSlotCount}` |

**Thay đổi hành vi ở API cũ** (đã được `data-model.md §3` chấp thuận; 14 test cũ vẫn xanh):

- `POST /api/appointments`: thêm 409 *"Khung giờ đang được giữ chỗ cho danh sách chờ"* khi slot có đề xuất `pending` còn hạn.
- `POST /api/appointments/:id/cancel`: sau khi commit thì gọi Offer Engine cho slot vừa trống.
- `PUT /api/slots/:id`: khi chuyển `booked → available` thì gọi Offer Engine; khi khóa slot hoặc đổi giờ thì thu hồi đề xuất đang chờ. Response **không** lộ trường nội bộ `previousStatus`.

---

## 2. Quyết định hiện thực chính

| # | Quyết định | Lý do / nguồn |
| :---: | :--- | :--- |
| D1 | **Offer Engine chạy trong tiến trình, DB là nguồn sự thật duy nhất** (phương án B trong `research.md`). Không có queue và không có trạng thái trong RAM. | Hiến chương II (không thêm dependency); khởi động lại server không mất dữ liệu. |
| D2 | **Hook chạy sau khi commit, điều phối ở tầng route**: hủy lịch, mở lại slot, từ chối hay hết hạn đều commit trước, rồi mới gọi `offerService.processSlotAvailable(slotId)`. Engine lỗi thì chỉ ghi `console.warn`, không làm hỏng thao tác gốc. | Hiến chương III (Service không gọi Service, F-05 ở Day 2); thao tác chính của người dùng không bị engine kéo theo khi lỗi. |
| D3 | **Thứ tự khóa cố định: dòng `slots` trước, rồi đến `appointment_offers`** (`FOR UPDATE`) ở engine, accept, decline và sweeper. | Tránh deadlock; hai người accept cùng một slot sẽ phải xếp hàng tuần tự. |
| D4 | **Unique index một phần làm lớp phòng thủ cuối**: tối đa 1 đề xuất `pending` cho mỗi slot và cho mỗi bệnh nhân, không đề xuất lại slot đã bị từ chối, mỗi bệnh nhân chỉ có 1 yêu cầu chờ `waiting` cho mỗi chuyên khoa. | Hiến chương V; nếu có lỗi logic thì DB vẫn chặn được. |
| D5 | **Engine dùng savepoint và thử lại khi gặp 23505**: với từng ứng viên, `SAVEPOINT` → tạo đề xuất; nếu vướng unique thì rollback về savepoint và thử người kế tiếp. | Một ứng viên vừa nhận đề xuất ở slot khác thì không làm hỏng cả transaction. |
| D6 | **Toàn bộ luật chọn ứng viên nằm trong một câu SQL** (`waitingListRepository.findMatchingCandidatesForSlot`): khớp chuyên khoa và bác sĩ (FR-004), không trùng lịch (FR-005), không đang giữ đề xuất khác, chưa từ chối hay để hết hạn chính slot này, slot bắt đầu cách hiện tại ít nhất 30 phút theo giờ `Asia/Ho_Chi_Minh`. | Hiến chương IV (SQL thuần, tham số hóa); đánh giá ngay trong transaction đang khóa slot. |
| D7 | **Sweeper dùng `setInterval`, đọc DB ở mỗi lượt** với `FOR UPDATE SKIP LOCKED`, có cờ chống chạy chồng (`sweeperRun`), và `stopSweeper()` chờ lượt đang chạy xong. Cấu hình qua `OFFER_SWEEPER_INTERVAL_MS` (tối đa 60 s) và `OFFER_SWEEPER_DISABLED`. | FR-010; nhiều tiến trình hoặc nhiều lượt chạy cùng lúc cũng không xử lý trùng (đã thử 5 lượt chạy đồng thời). |
| D8 | **Đề xuất hết hạn nhưng chưa được quét thì coi như hết hạn ngay**: accept dựa trên `expires_at > now()` chứ không chờ sweeper; đặt lịch vãng lai cũng chỉ bị chặn khi đề xuất còn hạn. | FR-011; slot không bị "kẹt" trong khoảng giữa hai lượt quét. |
| D9 | **Kiểm tra quyền sở hữu đề xuất ở tầng Service**: so `offer.patient_id` lấy từ DB với người gọi; sai thì 403. | Ràng buộc Ownership trong Hiến chương; không tin vào body hay URL. |
| D10 | **Giao diện tối thiểu, polling 15 s**: thẻ đề xuất có đếm ngược và 3 nút (khám trực tiếp, khám online, từ chối), tức tối đa 2 thao tác; nhân viên có form tiếp nhận và bảng danh sách chờ. View gọi thẳng helper `api()` có sẵn, không tạo thêm hàm bọc (ghi chú ở T037). | SC-003; Hiến chương II và ADR-007 (frontend thuần, không framework). |
| D11 | **Test chạy tuần tự** (`--test-concurrency=1`), mỗi test tự `migrateAndSeed({reset:true})`. | Nhiều file test chạy song song cùng `TRUNCATE` một DB sẽ deadlock 40P01 (xem `03-testing-package.md §2.2`). |

---

## 3. File đã thêm / sửa

**Thêm mới**

| File | Vai trò |
| :--- | :--- |
| `src/services/offerService.js` | Offer Engine (`processSlotAvailable`, `revokePendingOffersForSlot`), accept/decline, sweeper (`runSweeperOnce`, `startSweeper`, `stopSweeper`), nghiệp vụ danh sách chờ cho nhân viên |
| `src/repositories/offerRepository.js` | SQL cho `appointment_offers` |
| `src/repositories/waitingListRepository.js` | SQL cho `waiting_list_entries` và câu truy vấn chọn ứng viên |
| `src/routes/offers.routes.js` | API-WL-05..08 |
| `src/routes/waitingList.routes.js` | API-WL-01..02 |
| `tests/waitingList.test.js` | 24 test tích hợp theo task (US1–US4, đồng thời, sweeper) |
| `tests/waitlist.test.js` | 18 test truy vết theo `AC-x.y` và 2 `todo` (AC-5.x) |
| `bai-nop/day3/01..04, README.md` | Bài nộp Day 3 |

**Sửa**

| File | Thay đổi |
| :--- | :--- |
| `server.js` | Mount 2 router mới; khởi động sweeper từ env; khi nhận `SIGINT`/`SIGTERM` thì dừng sweeper, đóng server, đóng pool |
| `src/repositories/appointmentRepository.js` | `hasLivePendingOfferForSlot`, `hasOverlappingActiveForPatient` |
| `src/repositories/slotRepository.js` | `findForOfferEngine` (khóa slot, tính lead time); `updateSlot` trả thêm `previousStatus` |
| `src/services/appointmentService.js` | Đặt lịch vãng lai trả 409 khi slot đang được giữ chỗ |
| `src/routes/appointments.routes.js` | Hook sau khi hủy lịch |
| `src/routes/doctors.routes.js` | Hook sau khi mở lại, khóa hoặc đổi giờ slot |
| `public/index.html`, `public/styles.css`, `public/js/main.js`, `public/js/views/{patient,staff}.js` | Thẻ đề xuất, đếm ngược, polling; form và bảng danh sách chờ cho nhân viên |
| `.env.example` | `OFFER_SWEEPER_DISABLED` |
| `specs/001-waiting-list/tasks.md` | Tick task đã xong, ghi chú chỗ lệch, Phase 10 Convergence (T043–T053) |

Thống kê commit `1abbaf7` + `6ea5296`: 22 file, +2178 / −52 dòng. **Không đổi** `package.json`, `src/db/migrate.js` (schema waiting list đã có từ đợt 1) và `tests/api.test.js`.

---

## 4. Cách chạy

```bash
# 1. DB (PostgreSQL 16 qua Docker, cổng host 55432)
docker compose up -d db

# 2. Cài đặt + schema + dữ liệu mẫu
npm ci
npm run db:migrate
npm run db:seed            # chạy lại nhiều lần vẫn an toàn; reset sạch: node src/db/seed.js --reset

# 3. Chạy app: http://localhost:4300 (mật khẩu mọi tài khoản demo: demo123)
npm start

# 4. Kiểm thử + lint (tuần tự; DATABASE_URL không đặt thì mặc định trỏ localhost:55432)
npm test && npm run lint
```

**Biến môi trường mới** (`.env.example`):

| Biến | Mặc định | Ý nghĩa |
| :--- | :---: | :--- |
| `OFFER_TTL_MINUTES` | 15 | Thời gian bệnh nhân được phản hồi đề xuất |
| `OFFER_SWEEPER_INTERVAL_MS` | 30000 (tối đa 60000) | Chu kỳ quét đề xuất hết hạn |
| `OFFER_SWEEPER_DISABLED` | false | `true` thì tắt bộ quét tự động (vẫn gọi tay được API-WL-08) |

> ⚠️ Chưa kiểm tra cận dưới: giá trị âm làm sweeper chạy liên tục (CR-04 / T049).

**Kịch bản thử tay** (theo `HUONG-DAN-DAY-DU.md §6`):

1. Nhân viên `mai.staff@medbook.local` vào mục **Danh sách chờ**, thêm `an@medbook.local` với mức `urgent`.
2. Một bệnh nhân khác (ví dụ `linh@medbook.local`) đặt một slot cùng chuyên khoa, rồi hủy.
3. `an@` thấy thẻ đề xuất có đếm ngược (trong tối đa 15 s polling), bấm **Chấp nhận**, và lịch hẹn mới xuất hiện trong danh sách của mình.
4. Muốn thử hết hạn: đặt `OFFER_TTL_MINUTES=1` rồi chờ, hoặc gọi `POST /api/internal/offers/sweep` bằng tài khoản nhân viên.

---

## 5. Giới hạn đã biết

- **US5 chưa làm** (API-WL-03/04, AC-5.1/5.2 và phần (b) của T038). Bộ lọc trên giao diện ở T039 chưa có.
- **Còn 2 mục FIX NOW** trong `04-code-review-report.md`: CR-01 (lỗi 500 lộ thông báo Postgres) và CR-04 (env không có cận dưới).
- **`/speckit-converge` đã thêm 11 task** (T043–T053), trong đó có 5 task CRITICAL về Hiến chương (III, V, VI và ràng buộc kỹ thuật FR-018). Tất cả chưa làm.
