# Báo Cáo Tổng Kết Ngày 3 (Day 3 Summary)
## Phần B — AI-Driven Development & Quality Engineering — MedBook Waiting List

> **Tài liệu:** `bai-nop/day3/README.md`
> **Ngày:** 2026-12-02
> **Trạng thái:** Đủ 3 sản phẩm nộp của Day 3. Tính năng **chưa hoàn tất 100%**: US5 (P3) chưa làm, còn 2 issue FIX NOW và 11 task từ Converge. **Chưa tag `day3-done`.**
> **Nguồn checklist:** file `MedBook_CaseStudy_5Days.pdf` (README dẫn tới) **không có trong repo**, nên checklist bên dưới được lập từ (a) cột "Sản phẩm cần nộp" của Day 3 trong `README.md` và (b) mục "👤 Kiểm tra" của các bước 18–25 cùng §6 "Nghiệm thu cuối" trong `HUONG-DAN-DAY-DU.md`. Nếu PDF có mục khác thì cần đối chiếu lại.

---

## 1. Checklist cuối ngày Day 3

| # | Hạng mục | Trạng thái | Dẫn chứng |
| :---: | :--- | :---: | :--- |
| 1 | **Development Package** | ✅ | [`01-development-package.md`](./01-development-package.md): 8 API (6 đã làm, 2 chưa), 11 quyết định hiện thực, danh sách file thêm/sửa, cách chạy và biến môi trường. |
| 2 | **Testing Package**: bảng AC → test, pass/fail, AI viết đúng/sai, coverage | ✅ | [`03-testing-package.md`](./03-testing-package.md): 12/14 AC có test; 4/4 đột biến bị test bắt; coverage toàn dự án 86.82% dòng, `offerService.js` 96.80% dòng. |
| 3 | **Code Review Report**: ≥ 3 issue có severity, `file:dòng`, FIX NOW/TECH DEBT | ✅ | [`04-code-review-report.md`](./04-code-review-report.md): 12 issue (2 Major, 10 Minor) và bảng đối chiếu Hiến chương I–VIII. Đã tái hiện bằng request thật: lộ lỗi SQL, quyền sở hữu, 5 lượt sweep chạy đồng thời. |
| 4 | **Bước 18/20/21**: implement 3 đợt (nền dữ liệu và Offer Engine; hook, accept/decline và đồng thời; sweeper, API và giao diện) | ✅ | Commit `1abbaf7`. Trong `tasks.md` đã tick T001–T005, T008–T032, T037. |
| 5 | **Bước 21**: *"Toàn bộ task trong `tasks.md` được tick"* | ❌ | Còn mở: T006/T007 (phần US5), T033–T036 (US5), T038(b), T039 (bộ lọc trên giao diện), T040–T042 (Phase 9), T043–T053 (Converge). |
| 6 | **Bước 19**: test xanh, lint sạch, 14 test cũ vẫn pass | ✅ | Chạy lại ngày 2026-12-02: `npm test` cho **58 test, 56 pass, 0 fail, 2 todo** (AC-5.1/5.2); `tests/api.test.js` 14/14 xanh; `npm run lint` exit 0. |
| 7 | **Bước 19**: tìm nguyên nhân gốc deadlock | ✅ (có lưu ý) | Với `npm test` thì không tái hiện được, vì script đã chạy tuần tự (`--test-concurrency=1`). Deadlock **40P01** chỉ xuất hiện khi chạy `node --test` không kèm cờ này (lệnh coverage của đề): các file test chạy song song cùng `TRUNCATE` một DB. Xem `03-testing-package.md §2.2`. |
| 8 | **Bước 22**: *"Bảng AC → test, không còn AC trống"* | ❌ | AC-5.1 và AC-5.2 mới ở dạng `test.todo`, vì API US5 chưa có. |
| 9 | **Bước 23**: có test đồng thời (hai người cùng accept thì đúng 1 người thành công) | ✅ | `tests/waitlist.test.js` (AC-2.3 concurrency) và `tests/waitingList.test.js` (double submit, accept chạy cùng đặt vãng lai, accept chạy cùng sweeper). |
| 10 | **Bước 24**: Converge, *"Không còn gap hoặc đã có task cho gap"* | ✅ | `tasks.md` Phase 10 có T043–T053 (11 task). Mọi gap đã có task, nhưng **chưa task nào được làm**. |
| 11 | **Hết CRITICAL / FIX NOW trước khi đóng ngày** | ❌ | Còn CR-01 và CR-04 (FIX NOW), cùng 5 task CRITICAL T043–T047. |
| 12 | **Nghiệm thu §6**: thử tay trên giao diện | ❌ | Chỉ có E2E Playwright do AI chạy trên Chrome, theo đúng luồng nhân viên thêm vào danh sách chờ → hủy lịch → thẻ đề xuất → Chấp nhận. Pass sau khi reset DB. **Chưa có người thử tay.** |
| 13 | **Commit và tag `day3-done`** | ❌ | Code đã commit và push lên `main`. `01-development-package.md`, `README.md` và Phase 10 của `tasks.md` **chưa commit**; chưa có tag. Làm việc trên `main`, không tạo nhánh `feature/waitlist` (hướng dẫn §7 để tùy chọn). |

**Tổng: 8 ✅ / 5 ❌.** Các mục ❌ đều là phần việc còn lại, có task hoặc issue tương ứng. Không có mục nào bị bỏ qua mà không ghi lại.

---

## 2. AI sinh đúng gì

| Hạng mục | Bằng chứng |
| :--- | :--- |
| **Kiến trúc đúng Hiến chương**: Route → Service → Repository; `offerService` chỉ gọi repository; điều phối sau commit nằm ở route. | Review §4 (III có lưu ý CR-08). |
| **SQL thuần, tham số hóa 100%**: các đoạn SQL ghép động chỉ ghép hằng chuỗi. | Review §3: thử gửi mảng vào query param, trả 200 `[]`. |
| **An toàn đồng thời**: thứ tự khóa slot trước offer, `SKIP LOCKED`, 4 unique index một phần, savepoint và thử lại khi gặp 23505. | Mọi test đồng thời xanh; 5 lượt sweep đồng thời quét đúng 5 đề xuất, không trùng. |
| **Quyền sở hữu đề xuất**: bệnh nhân A accept hoặc decline đề xuất của B thì nhận 403. | Test `AC-2.3 ownership` và request thật. |
| **Không phá hợp đồng cũ**: 14 test cũ xanh qua cả 3 đợt; `PUT /api/slots` không lộ `previousStatus`. | `npm test`. |
| **Test có giá trị thật**: 18 test AC pass ngay lần đầu, và kiểm thử đột biến cho thấy chúng **bắt được lỗi** (4/4). | Testing package §3.1. |
| **Luật nghiệp vụ khó**: mốc 30 phút theo giờ Việt Nam, bỏ qua người trùng lịch, không đề xuất lại slot đã bị từ chối, xử lý "hết hạn nhưng chưa quét". | AC-1.3, AC-1.4, AC-2.2, AC-3.x đều có test. |

## 3. Phải sửa gì, và vì sao

### 3.1 Đã sửa trong ngày

| # | AI làm sai/thiếu | Vì sao sai | Đã sửa |
| :---: | :--- | :--- | :--- |
| 1 | Test *accept chạy cùng sweeper* khẳng định lượt sweep song song **luôn** quét được 1 đề xuất | AI quên chính thiết kế `SKIP LOCKED` của mình: dòng đang bị khóa sẽ bị bỏ qua, nên test sẽ chập chờn | Khẳng định **tổng** của 2 lượt sweep = 1 |
| 2 | `stopSweeper()` đồng bộ, test không `await` | Lượt sweep đang chạy có thể đè lên `TRUNCATE` của test sau, gây deadlock, hoặc chạy sau `pool.end()` | `stopSweeper` thành async và chờ lượt đang chạy xong |
| 3 | Kịch bản "hai bệnh nhân cùng accept" của đề được hiểu theo nghĩa đen | Unique index không cho một slot có 2 đề xuất `pending`, nên kịch bản không thể xảy ra nguyên văn | Diễn giải thành 3 test (đề xuất cũ cùng đề xuất mới, double submit, chèn trực tiếp bị `23505` chặn) |
| 4 | Test lead time dùng bệnh nhân có lịch hôm nay | Test có thể đúng vì **lý do sai** (bị loại do trùng lịch chứ không phải do lead time) | Đổi bệnh nhân và thêm đối chứng 120 phút |
| 5 | E2E lần 2 fail | Không phải lỗi code mà là dữ liệu bẩn từ lần chạy trước | Reset DB trước mỗi lần chạy E2E |
| 6 | Lệnh coverage của đề cho 32 test fail | Thiếu `--test-concurrency=1`, nên các file test song song deadlock trên cùng DB | Chạy coverage kèm cờ này; ghi lại nguyên nhân gốc |

### 3.2 Chỉ phát hiện ở bước review hoặc converge, **chưa sửa**

| Issue | AI sai ở đâu | Vì sao AI bỏ sót khi viết |
| :--- | :--- | :--- |
| **CR-01** lỗi 500 lộ thông báo Postgres (FR-018) | Dùng lại error handler cũ mà không xem nó trả `error.message` | Chỉ test các mã lỗi 4xx đã thiết kế, không thử đầu vào "phá" như id vượt phạm vi int4 |
| **CR-04** env âm khiến sweeper chạy liên tục | `Number(x) \|\| default` không chặn số âm | Chỉ nghĩ tới trường hợp env thiếu, không nghĩ tới env sai |
| **CR-02** engine lỗi sau commit thì slot mất lượt | `try/catch` kèm `console.warn` trông "an toàn" | Ưu tiên không làm hỏng thao tác chính mà quên cơ chế bù |
| **CR-03** `releasedSlotCount` đếm sai | `null` mang hai nghĩa khác nhau | Test chỉ kiểm tra `sweptCount` |
| **CR-05, CR-06, T045–T047** | Cập nhật không điều kiện; luật nghiệp vụ viết ở 2 nơi; route chứa quyết định nghiệp vụ | Làm theo tasks.md đã duyệt; vi phạm chỉ lộ ra khi đối chiếu lại Hiến chương |

### 3.3 Bài học

1. **Test xanh và coverage cao chưa phải là bằng chứng đủ.** CR-01 nằm trên đường code đã được phủ, nhưng không test nào kiểm tra *nội dung* của lỗi 500. Kiểm thử đột biến và request thăm dò có chủ đích đã bắt được những gì coverage bỏ sót.
2. **AI review code của chính mình có thiên lệch.** Các lỗi ở mục 3.2 chỉ lộ ra khi đổi góc nhìn (đóng vai kẻ tấn công, đối chiếu từng nguyên tắc). Cần thêm một reviewer độc lập trước khi merge.
3. **Hạ tầng test cũng là code.** Deadlock khi chạy song song và việc dừng sweeper không chờ lượt đang chạy là lỗi của hệ thống kiểm thử, không phải của tính năng.

---

## 4. Việc tiếp theo (trước khi tag `day3-done`)

1. Sửa CR-01 và CR-04 (T043, T049), chạy `npm test && npm run lint`.
2. Cân nhắc làm US5 (T033–T036, T038b) để không còn AC trống; hoặc ghi rõ đó là phạm vi P3 được hoãn.
3. Một người thử tay theo §6, rồi commit các file còn lại và `git tag day3-done`.
