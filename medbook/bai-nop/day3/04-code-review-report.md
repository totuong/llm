# Báo cáo Code Review — Tính năng Waiting List
## MedBook · `git diff main` (phạm vi tính năng 001-waiting-list)

> **Tài liệu:** `bai-nop/day3/04-code-review-report.md`
> **Ngày review:** 2026-12-02
> **Phạm vi thực tế:** Repo **không có nhánh `feature/waitlist`** (chỉ có `main` và `origin/main`). Toàn bộ thay đổi của tính năng đang nằm trong working tree, chưa commit. Bản review này soát **`git diff main` cộng các file mới chưa track**: `src/services/offerService.js`, `src/repositories/{offer,waitingList}Repository.js`, `src/routes/{offers,waitingList}.routes.js`, các file sửa trong `src/`, `server.js`, `public/`, cùng hai bộ test mới.
> **Phương pháp:** đọc diff từng dòng, đối chiếu Hiến chương I–VIII, spec và contract. **Tái hiện bằng request thật** các nghi vấn có thể kiểm chứng (kết quả ghi ở cột "Bằng chứng").
> ⚠️ **Xung đột lợi ích:** người review (AI) cũng là người viết code này, nên rất dễ bỏ sót cùng một kiểu lỗi đã mắc khi viết. Cần thêm một reviewer độc lập (người hoặc agent khác) trước khi merge.

---

## 1. Tóm tắt

| Mức độ | Số issue | FIX NOW | TECH DEBT |
| :--- | :---: | :---: | :---: |
| Critical | 0 | 0 | 0 |
| Major | 2 | 1 | 1 |
| Minor | 10 | 1 | 9 |

**Kết luận:** không có issue Critical. **Chưa nên merge khi chưa sửa CR-01** (lộ lỗi PostgreSQL ra client, vi phạm FR-018, đã tái hiện được) **và CR-04** (env sai có thể khiến sweeper bắn truy vấn vào DB liên tục). Cả hai đều sửa được trong vài dòng. Các mục còn lại là nợ kỹ thuật có lý do rõ ràng.

---

## 2. Danh sách issue

### CR-01 · Major · **FIX NOW** — Lỗi 500 trả nguyên văn thông báo của PostgreSQL cho client (FR-018)

- **Vị trí:** `server.js:44-46` (error handler chung trả `error.message` cả với lỗi 500); đường vào mới: `src/services/offerService.js:77` (`findOwnedOffer`), `src/services/offerService.js:210-212` (`addToWaitingList`); gốc: `src/utils/validate.js:4` (`toInt` không giới hạn phạm vi int4).
- **Bằng chứng (đã tái hiện):**
  ```
  POST /api/my-offers/99999999999/accept         → 500 {"error":"value \"99999999999\" is out of range for type integer"}
  POST /api/waiting-list {patientId: 99999999999} → 500 {"error":"value \"99999999999\" is out of range for type integer"}
  ```
- **Vì sao quan trọng:** FR-018 và Ràng buộc kỹ thuật của Hiến chương yêu cầu không để lộ lỗi DB. Kẻ tấn công nhìn được kiểu cột và hành vi của driver. Handler này có sẵn từ trước, nhưng tính năng mới mở thêm các đường dẫn tới nó.
- **Đề xuất:** trong error handler, với `status >= 500` trả `"Lỗi máy chủ"` và chỉ ghi `error` ra log. Có thể bổ sung kiểm tra `toInt` trong khoảng int4, khi đó id vượt phạm vi trả 404.
- **Vì sao FIX NOW:** lỗ hổng bảo mật đã tái hiện được, sửa 1–2 dòng, không test cũ nào phụ thuộc vào nội dung thông báo lỗi 500.

### CR-02 · Major · **TECH DEBT** — Hook sau commit thất bại hoặc tiến trình chết thì sự kiện "slot trống" bị mất vĩnh viễn

- **Vị trí:** `src/routes/appointments.routes.js:53-57`, `src/routes/doctors.routes.js:72-80`, `src/services/offerService.js:149-153` (decline), `src/services/offerService.js:175-181` (sweeper).
- **Vấn đề:** Offer Engine chạy *sau* khi giao dịch hủy lịch, mở lại slot, từ chối hoặc đánh dấu hết hạn đã commit. Nếu engine ném lỗi (40P01, mất kết nối…) thì chỉ có `console.warn`. Nếu tiến trình chết giữa commit và engine thì cũng không có gì ghi lại. Sweeper chỉ quét đề xuất `pending`, nên **không bao giờ phát hiện lại** một slot `available` có người chờ phù hợp mà chưa có đề xuất. Slot vẫn đặt công khai được (đúng tinh thần FR-011), nhưng người trong hàng chờ mất lượt mà không ai biết.
- **Đề xuất:** cho sweeper thêm một bước *đối soát*: tìm các slot tương lai `available`, đủ lead time, chưa có đề xuất `pending`, nhưng có ứng viên khớp, rồi gọi `processSlotAvailable`. Đơn giản hơn outbox và không thêm dependency (Nguyên tắc II).
- **Vì sao TECH DEBT:** không làm hỏng dữ liệu hay đặt trùng. Đây là thay đổi hành vi (FR-003 hiện chỉ cho phép hủy lịch và mở lại slot kích hoạt engine), nên theo **Nguyên tắc VII** phải cập nhật spec/plan và được duyệt trước khi code.

### CR-03 · Minor · **TECH DEBT** — Sweeper đếm sai `releasedSlotCount`

- **Vị trí:** `src/services/offerService.js:178-181`.
- **Bằng chứng (đã tái hiện):** đề xuất đã hết hạn nhưng chưa được quét, một bệnh nhân vãng lai đặt slot thành công (201, đúng thiết kế vì `expires_at` đã qua), sau đó sweep trả `{"sweptCount":1,"reassignedCount":0,"releasedSlotCount":1}` trong khi slot đang ở trạng thái **`booked`**.
- **Nguyên nhân:** `processSlotAvailable` trả `null` cho cả trường hợp "không có ứng viên" lẫn "slot không còn trống", và sweeper coi mọi `null` là "đã giải phóng".
- **Đề xuất:** engine trả lý do (`{ offer, reason }`), sweeper chỉ đếm `released` khi `reason === "no_candidate"`.
- **Vì sao TECH DEBT:** chỉ sai số liệu thống kê của API-WL-08, không ảnh hưởng trạng thái dữ liệu.

### CR-04 · Minor · **FIX NOW** — Biến môi trường không được kiểm tra cận dưới

- **Vị trí:** `server.js:63`, `src/services/offerService.js:9`.
- **Vấn đề:** `Number("-1") || 30000` cho ra `-1` (vì `-1` là truthy), rồi `Math.min(-1, 60000)` vẫn là `-1`. `setInterval(fn, -1)` chạy mỗi khoảng 1 ms, nên sweeper truy vấn DB liên tục; cờ `sweeperRun` chỉ chống chạy chồng, không chống chạy liên tục. Tương tự, `OFFER_TTL_MINUTES=-5` khiến mọi đề xuất sinh ra đã hết hạn. *(Suy luận từ ngữ nghĩa JavaScript và tài liệu Node về `setInterval`, chưa chạy thử.)*
- **Đề xuất:** kẹp giá trị, ví dụ `intervalMs` trong [1000, 60000] và `OFFER_TTL_MINUTES` ≥ 1, giá trị không hợp lệ thì dùng mặc định.
- **Vì sao FIX NOW:** sửa một dòng, mà một lỗi cấu hình nhỏ có thể làm quá tải DB dùng chung.

### CR-05 · Minor · **TECH DEBT** — Accept cập nhật yêu cầu chờ vô điều kiện (rủi ro tiềm ẩn khi làm US5)

- **Vị trí:** `src/services/offerService.js:107`, `src/repositories/waitingListRepository.js:90-95`.
- **Vấn đề:** `UPDATE waiting_list_entries SET status='booked' WHERE id=$1` không có điều kiện trạng thái nguồn và không khóa dòng. Hiện chưa có luồng nào khác đổi trạng thái yêu cầu chờ nên chưa gây lỗi. Khi làm US5 (bệnh nhân hủy yêu cầu chờ, T035), accept và hủy chạy song song có thể ghi đè `cancelled` thành `booked`. Điều này trái **Nguyên tắc V** ("cập nhật có điều kiện, kiểm tra số dòng").
- **Đề xuất:** `... WHERE id = $1 AND status = 'waiting'`, kiểm tra `rowCount`; ở T035 khóa theo thứ tự slot → offer → entry.
- **Vì sao TECH DEBT:** hôm nay không có đường chạy nào kích hoạt lỗi. Nên sửa chung với T035 để có test đồng thời đi kèm.

### CR-06 · Minor · **TECH DEBT** — Trùng lặp luật nghiệp vụ trong SQL (code quality)

- **Vị trí:** luật trùng giờ FR-005 ở `src/repositories/appointmentRepository.js:93-108` **và** `src/repositories/waitingListRepository.js:71-80`; thứ tự ưu tiên FR-004 (`CASE priority …`) ở `src/repositories/waitingListRepository.js:22` **và** `:82`.
- **Vấn đề:** cùng một luật có hai bản sao, sửa một chỗ là lệch chỗ kia. Trái tinh thần **Nguyên tắc VI** (mỗi luật có một thành phần chịu trách nhiệm duy nhất).
- **Đề xuất:** tách thành hằng chuỗi SQL dùng chung trong một module repository (vẫn là SQL thuần, tham số hóa).
- **Vì sao TECH DEBT:** hành vi hiện tại đúng, đã có test cho cả hai nơi.

### CR-07 · Minor · **TECH DEBT** — Lặp khuôn transaction và `offerService` gánh quá nhiều việc

- **Vị trí:** khối `begin/commit/rollback/release` lặp 5 lần trong `src/services/offerService.js` (các dòng 15, 56, 83, 129, 158); `addToWaitingList`/`listWaitingListForStaff` (`:208`, `:232`) là nghiệp vụ danh sách chờ nhưng nằm trong file tên *offer*Service (tasks.md quy định như vậy).
- **Đề xuất:** helper `withTransaction(fn)` trong `src/db/pool.js`, dùng dần cho cả `appointmentService`. Đổi tên thành `waitingListService` hoặc chấp nhận tên hiện tại và ghi chú trong plan.
- **Vì sao TECH DEBT:** thuần cấu trúc, không ảnh hưởng hành vi. Tách service thì phải giữ ràng buộc "Service không gọi Service" (Nguyên tắc III), nên cần thiết kế lại phần điều phối ở route.

### CR-08 · Minor · **TECH DEBT** — Route `PUT /api/slots/:id` chứa quyết định nghiệp vụ

- **Vị trí:** `src/routes/doctors.routes.js:69-80`.
- **Vấn đề:** việc chọn "mở lại thì chạy engine, khóa hoặc đổi giờ thì thu hồi đề xuất" là luật nghiệp vụ (FR-003, edge case H2) nhưng nằm ở route. Nguyên tắc III nói route không chứa luật nghiệp vụ. Đây là lựa chọn có chủ đích theo T015/T017, để tránh Service gọi Service.
- **Đề xuất:** `slotService.updateSlot` trả một trường `transition` (`"reopened" | "locked" | "retimed" | null`), route chỉ `switch` để gọi hàm tương ứng.
- **Vì sao TECH DEBT:** đúng theo tài liệu đã duyệt; muốn đổi thì cập nhật plan trước (Nguyên tắc VII).

### CR-09 · Minor · **TECH DEBT** — Lộ sự tồn tại của offer id, và `toInt` dễ dãi

- **Vị trí:** `src/services/offerService.js:76-81`, `src/utils/validate.js:4`.
- **Bằng chứng (đã tái hiện):** `POST /api/my-offers/{id}abc/decline` bởi bệnh nhân khác trả **403** chứ không phải 404, nghĩa là `parseInt` đã cắt `"…abc"` thành id hợp lệ. Ngoài ra, phân biệt 404 với 403 cho phép dò xem offer id nào tồn tại.
- **Đề xuất:** dùng `/^\d+$/` trước khi `parseInt`. Cân nhắc trả 404 cho offer của người khác (cần sửa contract API-WL-06/07, hiện đang ghi 403).
- **Vì sao TECH DEBT:** `toInt` là hàm có sẵn dùng chung cho 16 endpoint cũ (sửa có thể đổi hành vi, Nguyên tắc I). Contract hiện quy định 403. Lộ id có mức ảnh hưởng thấp vì xác thực demo vốn giả mạo được.

### CR-10 · Minor · **TECH DEBT** — Hiệu năng truy vấn chọn ứng viên khi dữ liệu lớn

- **Vị trí:** `src/repositories/waitingListRepository.js:58-88`; danh sách index ở `src/db/migrate.js:53-98`.
- **Vấn đề:**
  1. Không có `LIMIT`, nên tải toàn bộ ứng viên dù thường chỉ dùng người đầu tiên.
  2. `NOT EXISTS` trên `appointments` theo `patient_id` **không có index** (chỉ có index một phần theo `slot_id`). Chi phí tăng theo *số người chờ × số lịch hẹn*.
  3. Điều kiện `OR` trên `appointment_offers` có thể khiến planner không dùng được hai partial index.
- **Đề xuất:** index `appointments (patient_id) WHERE status IN ('booked','confirmed')`. Lấy ứng viên theo lô (`LIMIT 20`, lặp nếu cạn). `EXPLAIN ANALYZE` trên dữ liệu cỡ thật.
- **Vì sao TECH DEBT:** dữ liệu demo nhỏ. Chưa đo, nên mức độ thật chưa biết (xem mục 4).

### CR-11 · Minor · **TECH DEBT** — Sweeper xử lý tuần tự từng bản ghi

- **Vị trí:** `src/services/offerService.js:164-166` (mỗi đề xuất một lệnh `UPDATE`), `:178-181` (mỗi slot một transaction và một connection, chạy tuần tự).
- **Vấn đề:** khi tồn đọng lớn (ví dụ sau khi server ngừng lâu), một lượt quét có thể kéo dài quá 60 s, vượt mức trễ tối đa của FR-010. Cờ `sweeperRun` chặn chạy chồng nên các tick sau bị bỏ qua.
- **Đề xuất:** `UPDATE … WHERE id = ANY($1)` một lần; giới hạn số bản ghi mỗi lượt.
- **Vì sao TECH DEBT:** không sai đúng, chỉ là khả năng mở rộng.

### CR-12 · Minor · **TECH DEBT** — Polling phía client

- **Vị trí:** `public/js/views/patient.js:14`, `:82-83`.
- **Vấn đề:** vẫn poll mỗi 15 s khi tab bị ẩn, nên N bệnh nhân mở app tạo khoảng N/15 request/s. Đếm ngược dùng đồng hồ máy khách, nên lệch giờ thì hiển thị sai (server vẫn là nguồn sự thật, accept trễ bị 409 nên không sai dữ liệu).
- **Đề xuất:** tạm dừng poll khi `document.hidden`; trả thêm `serverNow` để bù độ lệch đồng hồ.
- **Vì sao TECH DEBT:** chỉ ảnh hưởng UX và tải ở quy mô lớn.

---

## 3. Bảo mật và đồng thời — các điểm đã kiểm tra, KHÔNG thấy lỗi

| Hạng mục | Cách kiểm tra | Kết quả |
| :--- | :--- | :--- |
| **SQL injection** | Đọc mọi câu SQL mới: giá trị người dùng luôn đi qua `$n`; các đoạn ghép chuỗi (`entrySelect(where)`, `listForStaff`) chỉ ghép **hằng chuỗi** và `$${params.length}`. Gửi `?status=a&status=b` (mảng) thì nhận 200 `[]`, không lỗi. | ✅ Không thấy |
| **Quyền sở hữu offer** (A accept offer của B?) | Request thật: bệnh nhân 2 accept hoặc decline offer của bệnh nhân 3 → **403 "Không đủ quyền"**. Kiểm tra nằm ở Service (`offerService.js:79`), dựa trên `patient_id` lấy từ DB chứ không lấy từ body. Có test `AC-2.3 ownership`. | ✅ Chặn đúng (lưu ý CR-09) |
| **Nhiều bệnh nhân nhận cùng slot** | 3 lớp phòng thủ: khóa dòng slot `FOR UPDATE` trước rồi mới khóa offer (thứ tự khóa thống nhất); unique index một `pending` mỗi slot; unique index một lịch hẹn active mỗi slot. Có test: double submit, người giữ offer cũ và mới cùng accept, accept cùng lúc với đặt vãng lai, accept cùng lúc với sweeper. | ✅ Đúng 1 thành công trong mọi kịch bản đã test |
| **Sweeper chạy chồng** | Trong một tiến trình: cờ `sweeperRun` bỏ qua tick khi lượt trước chưa xong. Giữa các lượt hoặc tiến trình: `FOR UPDATE SKIP LOCKED`. **Tái hiện:** 5 lượt `runSweeperOnce()` chạy đồng thời trên 5 offer hết hạn cho tổng `sweptCount = 5` (`[5,0,0,0,0]`), 0 lỗi, không offer nào bị quét hai lần. | ✅ Không thấy |
| **XSS ở giao diện mới** | Mọi giá trị động trong template (`patient.js`, `staff.js`) đều qua `escapeHtml`; nhãn ưu tiên lấy từ bảng hằng. | ✅ Không thấy |

---

## 4. Đối chiếu Hiến chương I–VIII

| Nguyên tắc | Đánh giá | Ghi chú |
| :--- | :---: | :--- |
| **I. Không phá hợp đồng đang chạy** | ✅ (có lưu ý) | 14 test cũ xanh. `PUT /api/slots/:id` đã bỏ `previousStatus` khỏi response. `POST /api/appointments` có thêm một ca 409 mới (slot đang giữ chỗ), đã được `data-model.md §3` chấp thuận. Sửa CR-01 sẽ đổi thông báo của các lỗi **500** cũ, không đổi mã lỗi. |
| **II. Không thêm dependency** | ✅ | `package.json` không đổi. Sweeper dùng `setInterval`. |
| **III. Phân lớp** | ⚠️ | Service không gọi Service (`offerService` chỉ gọi repository). **Lệch:** route chứa quyết định nghiệp vụ (CR-08). `doctors.routes.js` vẫn gọi thẳng repository ở các endpoint cũ (HT-GAP-20, có từ trước, không mở rộng thêm). |
| **IV. SQL thuần, tham số hóa** | ✅ | Xem mục 3. |
| **V. Đổi trạng thái đồng thời an toàn** | ⚠️ | Transaction, khóa dòng và unique index đầy đủ cho slot và offer. **Lệch:** cập nhật yêu cầu chờ không có điều kiện (CR-05). Kiểm tra trước khi ghi khi mở lại slot (`slotService.js:35`, HT-GAP-10) vẫn còn, có từ trước. |
| **VI. Luật có mã và nguồn** | ⚠️ | Code ghi chú `FR-xxx` tại chỗ. **Lệch:** FR-004 và FR-005 mỗi luật có hai bản cài đặt (CR-06). |
| **VII. Tài liệu trước** | ✅ (có lưu ý) | Các chỗ lệch nhỏ so với tasks (T007, T008, T037, T039) đều ghi chú trong `tasks.md`. Response `accept` trả thừa vài trường so với ví dụ trong contract (`appointment` đầy đủ), chưa cập nhật contract. CR-02 và CR-08 phải sửa tài liệu trước. |
| **VIII. Test từ AC, có test đồng thời** | ⚠️ | 12/14 AC có test, kèm các test đồng thời. **Thiếu:** AC-5.1 và AC-5.2 (US5 chưa làm); `server.js:54-80` (khởi động sweeper từ env, tắt khi nhận tín hiệu) chưa có test tự động. |
| **Ràng buộc kỹ thuật — lỗi tiếng Việt, không lộ SQL** | ❌ | **CR-01**. |

---

## 5. Những gì KHÔNG chắc hoặc KHÔNG kiểm tra được

1. **Nhánh `feature/waitlist` không tồn tại.** Tôi review working tree so với `main`. Nếu có một nhánh ở nơi khác (máy khác, remote khác) thì báo cáo này không phản ánh nhánh đó.
2. **Hiệu năng ở quy mô lớn (CR-10, CR-11) chỉ là suy luận** từ cấu trúc truy vấn và danh sách index, **chưa đo**: chưa có dữ liệu lớn, chưa chạy `EXPLAIN ANALYZE`.
3. **Chạy nhiều instance Node cùng lúc** (scale ngang): an toàn nhờ `SKIP LOCKED` và khóa dòng *theo lập luận*; chỉ kiểm chứng nhiều lượt sweep đồng thời **trong một tiến trình**.
4. **Thiếu deadlock:** thứ tự khóa slot trước, offer sau được lập luận và được các test đồng thời ủng hộ, nhưng chưa thử mọi tổ hợp (ví dụ thu hồi đề xuất do đổi giờ, engine và accept cùng chạy trên một slot).
5. **CR-04** suy luận từ ngữ nghĩa JavaScript, chưa chạy thử với env âm.
6. **Tắt server êm khi nhận SIGINT/SIGTERM** chưa được kiểm thử, nhất là trên Windows (nơi tín hiệu hoạt động khác Linux/Docker).
7. **Hành vi khi staff đổi giờ slot:** code thu hồi đề xuất nhưng **không** chạy lại engine, nên slot vừa đổi giờ thành slot công khai. Đổi giờ và thu hồi lại là hai transaction riêng, nên một lần accept có thể lọt vào giữa và bệnh nhân nhận lịch theo giờ mới. Spec chỉ nói "thu hồi", tôi **không chắc** đây là ý đồ nghiệp vụ, cần stakeholder xác nhận.
8. **Múi giờ:** mặc định cột `slots.date` và `start_time` là giờ Việt Nam, và chỉ test ngưỡng 30 phút ở một thời điểm trong ngày; chưa test quanh nửa đêm.
9. **Giao diện:** mới kiểm tra luồng chính bằng Playwright trên Chrome desktop; chưa kiểm tra accessibility (đọc màn hình đếm ngược, focus), mobile, dark mode.
10. **Thiên lệch người viết:** như đã nêu ở đầu, reviewer cũng là tác giả code.

---

## 6. Đề xuất hành động

| Ưu tiên | Việc | Issue |
| :---: | :--- | :--- |
| 1 | Che thông báo lỗi 500 ở error handler; thêm test id vượt phạm vi int4 | CR-01 |
| 2 | Kẹp cận dưới cho `OFFER_SWEEPER_INTERVAL_MS` và `OFFER_TTL_MINUTES` | CR-04 |
| 3 | Khi làm T035 (US5): cập nhật yêu cầu chờ có điều kiện, kèm test đồng thời | CR-05 |
| 4 | Cập nhật plan/spec cho bước đối soát của sweeper rồi mới cài | CR-02 |
| 5 | Gom vào Phase 9: luật SQL dùng chung, `withTransaction`, index `appointments(patient_id)`, sweeper xử lý theo lô | CR-06, CR-07, CR-10, CR-11 |
