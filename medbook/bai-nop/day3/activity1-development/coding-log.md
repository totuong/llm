# Coding log — D03-02 / T001

**Trạng thái:** Đã thêm test; **chưa hoàn tất T001** vì chưa chạy integration test trên database test tách biệt có thể reset. Không tick `[X]` trong [tasks.md](../../../specs/001-dynamic-appointment-waitlist/tasks.md).

| Mục | Kết quả |
| --- | --- |
| Task | D03-02 ↔ T001: kiểm Patient chỉ thấy appointment của mình qua HT-API-13. |
| File code đổi | [tests/api.test.js](../../../tests/api.test.js): thêm một integration test gọi API bằng hai demo user khác nhau, so ID/owner/status của lịch trả về. |
| Tài liệu tạo | [coding-log.md](./coding-log.md). Không tạo `api-specification.md` vì không thêm/sửa API. |
| Component tái sử dụng | `request`, `headers`, `migrateAndSeed` trong [tests/api.test.js](../../../tests/api.test.js); route/service/repository HT-API-13 giữ nguyên. |
| Quyết định kỹ thuật có nguồn | Dùng user ID 1 và 3, appointment ID 1 và 2 từ [seed.js](../../../src/db/seed.js); JSON `{data: [...]}` và owner lấy từ `req.user.patientId` theo [appointments.routes.js](../../../src/routes/appointments.routes.js); filter `a.patient_id = $1` theo [appointmentRepository.js](../../../src/repositories/appointmentRepository.js). Không dùng query/body để chọn owner. |
| BR/AC | Kiểm HT-BR-03/11 và phần API của HT-AC-05.1 ([context 02](../../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md), [context 03](../../../context/boi-canh-chung/03-user-story-va-tieu-chi.md)). Không hiện thực BR/AC waiting list mới. |

## Kiểm tra thực tế

| Kiểm tra | Kết quả |
| --- | --- |
| `npm ci` | Pass, cài 185 package; không đổi `package.json` hoặc `package-lock.json`. |
| `npm run lint` trước cài dependency | Không chạy được: `eslint` chưa có trong workspace. |
| `npm run lint` sau `npm ci` | **Pass**, exit code 0. |
| `node --check tests/api.test.js` | **Pass**, exit code 0. |
| `npm test` / integration test D03-02 | **Chưa chạy**. [tests/api.test.js](../../../tests/api.test.js) gọi `migrateAndSeed({reset:true})`, tức reset bảng trước suite và mỗi test. Chưa có `DATABASE_URL` của DB test tách biệt được xác nhận; [pool.js](../../../src/db/pool.js) mặc định trỏ DB phát triển. Docker daemon hiện không hoạt động. |

## Phần còn thiếu và giới hạn

- Cần DB test riêng có thể reset và `DATABASE_URL` trỏ đúng DB đó, sau đó chạy integration test. Chỉ khi test pass và đúng phạm vi mới tick T001.
- Test API xác nhận owner/response hiện hành trên seed; chưa kiểm toàn bộ UI, thứ tự nhiều lịch, production auth hoặc mọi HT-API-01–16. HT-AC-05.1 vì vậy chỉ được phủ một phần.
- Không sửa route, service, repository, schema, API contract hay business rule. [requirements checklist](../../../specs/001-dynamic-appointment-waitlist/checklists/requirements.md) còn mục mở cho feature mới; task baseline D03-02 không đóng các mục đó.
