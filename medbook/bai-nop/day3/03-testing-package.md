# Gói Kiểm thử (Testing Package) — Ngày 3
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

> **Tài liệu:** `bai-nop/day3/03-testing-package.md`
> **Bộ test mới:** `tests/waitlist.test.js` (node:test, cùng style `tests/api.test.js`; mỗi test có comment `AC-x.y`)
> **Nguồn AC:** `specs/001-waiting-list/spec.md` — quy ước `AC-x.y` = User Story x, Acceptance Scenario y
> **Môi trường chạy:** PostgreSQL 16 (container `medbook-db-1`, `localhost:55432`). Trong phiên chạy, biến `DATABASE_URL` không được đặt nên ứng dụng dùng URL mặc định của `src/db/pool.js`, trỏ đúng DB này.
> **Ngày chạy:** 2026-12-02

---

## 1. Bảng truy vết AC → Test

| AC | Tiêu chí (tóm tắt) | Test trong `tests/waitlist.test.js` | Loại | Kết quả |
| :---: | :--- | :--- | :---: | :---: |
| **AC-1.1** | Hủy lịch → đề xuất `pending` 15 phút cho người ưu tiên cao hơn; slot vẫn `available` nhưng chặn đặt vãng lai | `AC-1.1 happy path: cancelled slot is offered to the higher-priority patient for 15 minutes`<br>`AC-1.1 / FR-017 defence: the database refuses a second pending offer on the same slot` | Happy path, phòng thủ DB | ✅ |
| **AC-1.2** | Hàng chờ rỗng / không ai phù hợp → không tạo đề xuất, slot đặt tự do | `AC-1.2 edge: empty waiting list creates no offer and the slot is bookable`<br>`AC-1.2 edge: a patient waiting for a different doctor is not a match` | Edge: hàng chờ trống | ✅ |
| **AC-1.3** | Ứng viên đầu có lịch trùng giờ → bỏ qua, chọn người kế tiếp | `AC-1.3 edge: the top candidate with an overlapping appointment is skipped` | Edge: lịch trùng | ✅ |
| **AC-1.4** | Slot bắt đầu < 30 phút → không tạo đề xuất | `AC-1.4 edge: a slot starting in under 30 minutes is not offered` | Edge: slot < 30 phút | ✅ |
| **AC-1.5** | Ứng viên đang giữ 1 đề xuất `pending` → bỏ qua | `AC-1.5 edge: a candidate already holding a pending offer is skipped` | Edge | ✅ |
| **AC-2.1** | Chấp nhận → offer `accepted`, tạo lịch hẹn, slot `booked`, yêu cầu chờ `booked` | `AC-2.1 happy path: the patient sees the offer and accepting it books the slot` | Happy path (có ứng viên + accept) | ✅ |
| **AC-2.2** | Từ chối → `rejected`, chuyển cho người kế tiếp | `AC-2.2: declining marks the offer rejected and offers the slot to the next patient` | Luồng chính | ✅ |
| **AC-2.3** | Accept trùng lặp / hết hạn / xung đột lịch → 409; `type` sai → 400; không tạo lịch trùng | `AC-2.3 edge: duplicate, invalid, expired and conflicting accepts are refused`<br>`AC-2.3 ownership: another patient cannot accept or decline someone else's offer`<br>`AC-2.3 concurrency: two patients accepting the same slot at once -> exactly one succeeds`<br>`AC-2.3 concurrency: the same offer accepted twice at once (double submit) books once` | Edge, quyền sở hữu, **đồng thời** | ✅ |
| **AC-3.1** | Đề xuất quá hạn → sweeper đánh dấu `expired`, tạo đề xuất cho người kế tiếp | `AC-3.1 timeout: the sweeper expires an overdue offer and offers the slot to the next patient` | **Timeout** | ✅ |
| **AC-3.2** | Người cuối cùng hết hạn hoặc từ chối → slot trả về `available` công khai | `AC-3.2 edge: when the last candidate expires the slot is released to everyone`<br>`AC-3.2 edge: when everybody declines the slot is released and no one is offered it twice` | Edge: hết hạn, tất cả từ chối | ✅ |
| **AC-4.1** | Staff thêm bệnh nhân mức `high` → bản ghi `waiting`, thời điểm hiện tại | `AC-4.1: staff adds a patient with priority high and the entry is waiting` | Luồng chính | ✅ |
| **AC-4.2** | Danh sách chờ theo `urgent > high > normal`, rồi FIFO | `AC-4.2: staff sees the waiting list ordered urgent > high > normal, then FIFO` | Luồng chính | ✅ |
| **AC-5.1** | Bệnh nhân hủy yêu cầu chờ → `cancelled`, offer `pending` → `revoked` | `test.todo` | — | ⚠️ **Chưa có test** |
| **AC-5.2** | Bệnh nhân A hủy yêu cầu của B → 403 | `test.todo` | — | ⚠️ **Chưa có test** |

**AC còn thiếu test:** **AC-5.1** và **AC-5.2**. API `GET/DELETE /api/my-waiting-list` (US5, task T033–T036) chưa được triển khai, nên hai AC này được để ở dạng `test.todo` thay vì viết test chắc chắn đỏ. Khi làm US5 phải đổi chúng thành test thật.

**Một điểm phủ chưa đều trong AC-2.3:** nhánh *"slot đã có lịch hẹn hoạt động"* (409 `"Khung giờ đã được đặt bởi người khác"`) chưa có trong `waitlist.test.js`; nhánh này chỉ được phủ ở `tests/waitingList.test.js` (test `US2-AC3 / FR-015`).

> Ghi chú: `tests/waitingList.test.js` (24 test, viết trong lúc implement theo các task T009–T030) phủ chồng lên phần lớn các AC trên, theo mã `USx-ACy`. `tests/waitlist.test.js` là bộ được viết lại thuần từ AC theo yêu cầu bài nộp này. Hai bộ trùng nhau khoảng 70%, nên gộp lại ở Phase 9 (T042).

---

## 2. Kết quả chạy test

### 2.1 `npm test` (`node --test --test-concurrency=1 tests/*.test.js`)

| File | Số test | Pass | Fail | Todo |
| :--- | :---: | :---: | :---: | :---: |
| `tests/api.test.js` (14 test cũ) | 14 | 14 | 0 | 0 |
| `tests/waitingList.test.js` | 24 | 24 | 0 | 0 |
| `tests/waitlist.test.js` (**mới**) | 20 | 18 | 0 | 2 |
| **Tổng** | **58** | **56** | **0** | **2** |

`npm run lint` sạch.

### 2.2 Lệnh coverage đúng như đề bài — **32 test FAIL**

```
node --test --experimental-test-coverage tests/*.test.js
ℹ tests 58 · pass 24 · fail 32 · todo 2
```

**Nguyên nhân (đọc từ log, không đoán):**

```
error: deadlock detected   (code 40P01)
  at resetData (src/db/seed.js:4)  ←  migrateAndSeed  ←  tests/api.test.js:28 (test.before)
detail: Process 2025 waits for AccessExclusiveLock on relation 16444; blocked by process 2026.
        Process 2026 waits for ShareLock on relation 16467; blocked by process 2025.
```

- Lệnh của đề bài **không có `--test-concurrency=1`**. Node 26 mặc định chạy các file test **song song**, mỗi file trong một tiến trình riêng (máy có 8 nhân).
- Cả 3 file cùng dùng một DB, và mỗi test (`beforeEach`) đều chạy `TRUNCATE ... RESTART IDENTITY CASCADE` trên 8 bảng (cần `AccessExclusiveLock`). Khi hai file `TRUNCATE`/`INSERT` cùng lúc, hai tiến trình khóa chéo nhau. PostgreSQL phát hiện deadlock và hủy một bên, hook `before` lỗi, nên **toàn bộ test của file đó fail**. Lần chạy này `api.test.js` và `waitlist.test.js` bị hủy, `waitingList.test.js` sống sót.
- Đây đúng là rủi ro `HT-GAP-14` đã ghi trong `plan.md`, và là lý do script `npm test` có `--test-concurrency=1`. Đây không phải lỗi của code nghiệp vụ.
- **Cách chạy đúng:** `node --test --test-concurrency=1 --experimental-test-coverage tests/*.test.js` cho kết quả 56 pass, 0 fail, 2 todo (mục 4).

---

## 3. Test nào AI viết đúng, test nào phải sửa

### 3.1 Viết đúng ngay lần đầu

- **Cả 18 test thật trong `tests/waitlist.test.js` đều pass ở lần chạy đầu tiên**, không phải sửa test nào.
- Pass ngay lần đầu chưa đủ để chứng minh test có giá trị, nên đã chạy thêm **kiểm thử đột biến**: cố ý làm hỏng 4 luật trong code, chạy lại, rồi khôi phục nguyên trạng.

| Đột biến | Test bắt được |
| :--- | :--- |
| M1 — bỏ rào chắn 409 khi đặt vãng lai vào slot đang giữ chỗ | `AC-1.1 happy path` ✖ |
| M2 — đẩy `high` xuống dưới `normal` trong thuật toán chọn ứng viên | `AC-1.1 happy path` ✖ |
| M3 — bỏ ngưỡng lead time 30 phút | `AC-1.4 edge` ✖ |
| M4 — bỏ kiểm tra "đề xuất đã được xử lý" khi accept | `AC-2.3 edge` ✖ |

**4/4 đột biến bị phát hiện.** Có một bài học: với M4, test *đồng thời* `double submit` vẫn xanh, vì lớp kiểm tra `slot.status` phía sau vẫn chặn được lần accept thứ hai. Chỉ test *tuần tự* (kiểm tra đúng thông điệp lỗi) bắt được M4. Vì vậy cần cả hai loại test.

### 3.2 Phải sửa hoặc diễn giải lại (và vì sao)

| # | Test | Vấn đề | Cách sửa |
| :---: | :--- | :--- | :--- |
| 1 | `waitingList.test.js` › *accept racing the sweeper on an expired offer* | Bản đầu khẳng định lần sweep chạy song song với accept **luôn** quét được 1 đề xuất. Sai với thiết kế: sweeper dùng `FOR UPDATE SKIP LOCKED`, nên nếu accept đang khóa dòng đúng lúc đó thì sweeper **bỏ qua** dòng này và để lượt sau xử lý. Khẳng định cũ chỉ đúng tùy thời điểm, tức là một test chập chờn. | Chạy thêm một lượt sweep, khẳng định **tổng** `sweptCount` của hai lượt = 1. Phát hiện khi rà soát thiết kế, trước khi test kịp chập chờn trên CI. |
| 2 | `waitingList.test.js` › *FR-010: the interval sweeper…* | Bản đầu gọi `stopSweeper()` mà không `await`. Một lượt sweep còn đang chạy có thể đè lên `TRUNCATE` của test kế tiếp (lại là deadlock) hoặc chạy sau `pool.end()`. | Đổi `stopSweeper()` thành hàm async, chờ lượt đang chạy xong; test `await` nó. |
| 3 | Kịch bản E2E giao diện (Playwright) | Lần chạy thứ hai fail: đề xuất không đến bệnh nhân 3. Đọc lại thì thấy code **đúng**: lần chạy đầu bệnh nhân 3 đã nhận đúng slot 10/03 09:00, nên lần sau Offer Engine bỏ qua họ vì trùng giờ (AC-1.3). Lỗi nằm ở **dữ liệu test bẩn**. | Reset DB (`node src/db/seed.js --reset`) trước mỗi lần chạy E2E. |
| 4 | `AC-2.3 concurrency` "hai bệnh nhân accept cùng lúc" | Không thể dựng nguyên văn kịch bản này: chỉ mục `idx_offers_single_active_per_slot` đảm bảo **một slot chỉ có tối đa 1 đề xuất `pending`**, nên hai bệnh nhân không bao giờ cùng giữ đề xuất còn hiệu lực cho một slot. | Diễn giải thành 3 test: (a) người giữ đề xuất cũ đã hết hạn và người giữ đề xuất hiện tại cùng bấm accept → đúng 1 thành công; (b) double submit cùng đề xuất → 200 + 409; (c) chèn thẳng đề xuất `pending` thứ hai vào DB → bị từ chối `23505` (lớp phòng thủ cuối). |
| 5 | `AC-1.4` (slot < 30 phút) | Nếu dùng bệnh nhân 2 thì test có thể **đúng vì lý do sai**: bệnh nhân 2 có lịch seed hôm nay 15:00, nên chạy test quanh giờ đó sẽ bị loại vì trùng giờ chứ không phải vì lead time. | Dùng bệnh nhân 3 (không có lịch nào), và trong `waitingList.test.js` thêm đối chứng: slot cách 120 phút **thì có** đề xuất. |

---

## 4. Báo cáo Coverage

Lệnh: `node --test --test-concurrency=1 --experimental-test-coverage tests/*.test.js` (58 test, 56 pass, 0 fail, 2 todo)

| File | Line % | Branch % | Funcs % | Dòng chưa phủ |
| :--- | :---: | :---: | :---: | :--- |
| **`src/services/offerService.js`** (mới) | **96.80** | **93.24** | **93.33** | 49-50, 65-66, 169-170 (`rollback` khi lỗi DB bất ngờ); 152-153 (`console.warn` khi Offer Engine lỗi sau decline) |
| **`src/repositories/offerRepository.js`** (mới) | **100.00** | 90.91 | 100.00 | — |
| **`src/repositories/waitingListRepository.js`** (mới) | **100.00** | 100.00 | 100.00 | — |
| **`src/routes/offers.routes.js`** (mới) | 91.67 | 81.82 | 100.00 | 12-13, 44-45 (nhánh `next(error)` 500) |
| **`src/routes/waitingList.routes.js`** (mới) | 93.10 | 83.33 | 100.00 | 25-26 (nhánh `next(error)` 500) |
| `src/services/appointmentService.js` | 84.62 | 72.73 | 60.00 | các hàm cũ `listMyAppointments`, `listAppointmentsForStaff`, nhánh 404/403 khi hủy |
| `src/services/slotService.js` | 90.20 | 83.33 | 75.00 | `listManageableSlots`, nhánh 400 trạng thái sai |
| `src/repositories/slotRepository.js` | 90.08 | 73.33 | 80.00 | `listAvailable`, `listAllUpcoming` |
| `src/repositories/doctorRepository.js` | 14.71 | 100.00 | 0.00 | toàn bộ (API tìm bác sĩ chưa có test, thiếu sót có sẵn từ trước) |
| `server.js` | 64.63 | 44.44 | 42.86 | 54-80: `start()`, khởi động sweeper bằng env, xử lý `SIGINT`/`SIGTERM` (test không gọi `start()`) |
| **Tất cả file** | **86.82** | **83.71** | **73.21** | |

**Nhận xét coverage:**
- Code mới của tính năng (service + repository + route) đạt ≥ 91% dòng và ≥ 81% nhánh. Phần chưa phủ chủ yếu là các nhánh xử lý lỗi DB bất ngờ (`rollback`/500), vốn khó kích hoạt nếu không giả lập lỗi.
- **Khoảng trống có rủi ro thật:** `server.js` 54-80. Luồng đọc `OFFER_SWEEPER_INTERVAL_MS`/`OFFER_SWEEPER_DISABLED` và tắt sweeper khi nhận tín hiệu dừng chưa có test tự động. Bản thân `startSweeper`/`stopSweeper` đã được test trực tiếp (test FR-010).
- `doctorRepository.js` 14.71% là thiếu sót có sẵn từ 14 test cũ, không thuộc phạm vi tính năng này.

---

## 5. Việc còn lại

1. Triển khai US5 (T033–T036), sau đó đổi `AC-5.1`/`AC-5.2` từ `test.todo` thành test thật.
2. Thêm vào `waitlist.test.js` nhánh AC-2.3 *"slot đã có lịch hẹn hoạt động"*.
3. Gộp `waitingList.test.js` và `waitlist.test.js` (Phase 9, T042).
4. Luôn chạy coverage với `--test-concurrency=1`, vì không có cờ này các file test sẽ deadlock lẫn nhau như mục 2.2.
