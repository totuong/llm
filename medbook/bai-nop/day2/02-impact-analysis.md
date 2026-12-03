# 02 — Impact Analysis: Dynamic Appointment Rescheduling & Waiting List Management

**Ngày:** 2026-12-03  
**Trạng thái:** Phân tích tác động có điều kiện; chưa chọn kiến trúc, chưa đủ điều kiện thiết kế chi tiết.  
**Phạm vi nguồn:** [spec](../../specs/001-dynamic-appointment-waitlist/spec.md); [BusinessProblem](./BusinessProblem.md), [BusinessRules](./BusinessRules.md), [UserStories](./UserStories.md), [AcceptanceCriteria](./AcceptanceCriteria.md), [RequirementReview](./RequirementReview.md), [PrioritizedBacklog](./PrioritizedBacklog.md); [04 dữ liệu](../../context/boi-canh-chung/04-du-lieu.md), [05 API](../../context/boi-canh-chung/05-api.md), [06 thành phần](../../context/boi-canh-chung/06-thanh-phan-va-luong.md), [08 khoảng trống](../../context/boi-canh-chung/08-khoang-trong.md), [10 nguyên tắc](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md), code hiện tại. Nguồn Day 1/code chứng minh hiện trạng; workbook chỉ nêu nhu cầu, không chứng minh tính năng đã có.

## 1. Task-specific Context

### Phạm vi yêu cầu và trạng thái

| Mục | Nguồn | Trạng thái áp dụng cho phân tích |
| --- | --- | --- |
| US-01/02/03/04/06/07/09/10/11 | [spec §User Scenarios](../../specs/001-dynamic-appointment-waitlist/spec.md), [PrioritizedBacklog §3](./PrioritizedBacklog.md) | **Must Have có điều kiện**. US-11 mới bổ sung cho khoảng candidate→offer→patient; US-08 đã tồn tại. Chưa là scope triển khai đã duyệt vì BR liên quan OPEN. |
| US-06/07/03 | [spec §User Scenarios](../../specs/001-dynamic-appointment-waitlist/spec.md), quyết định người dùng ngày 2026-12-03 | Được chọn cho vòng AC đầu; không đồng nghĩa có AC đã duyệt. |
| US-05/08 | [spec §User Scenarios](../../specs/001-dynamic-appointment-waitlist/spec.md), quyết định người dùng ngày 2026-12-03 | **Should**; chỉ tính tác động phụ thuộc, không gộp vào Must. |
| AC-USxx.y | [AcceptanceCriteria §1/§4](./AcceptanceCriteria.md), [spec §Acceptance Criteria](../../specs/001-dynamic-appointment-waitlist/spec.md) | **Không có AC feature mới được duyệt**. Không suy đoán expected outcome của matching, offer, accept, timeout. |
| AC-HT-01/02/03 | [spec §Acceptance Criteria](../../specs/001-dynamic-appointment-waitlist/spec.md), HT-BR-05/06/07/09 | Bất biến hiện trạng để kiểm tra tương thích; không phải AC đã duyệt cho US mới. |
| BR-01–24 | [BusinessRules §B/D](./BusinessRules.md) | **Toàn bộ OPEN**; là mã điểm quyết định và nguồn đánh giá tác động, chưa là policy bắt buộc. Q01, Q06, Q08 ưu tiên làm rõ. |
| HT-BR-03/05–09/11–16 | [02 quy tắc hiện trạng](../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md), [04 dữ liệu](../../context/boi-canh-chung/04-du-lieu.md) | Confirmed về hệ thống đang chạy; không cấp quyền hoặc policy mới cho waiting list/offer. |
| BP-01/02; BG-01/02 | [BusinessProblem §3/§5](./BusinessProblem.md) | Trọng tâm business đã chọn để phân tích; số liệu và ngưỡng thành công chưa có. BG-05 là AI proposal. |

### Quality constraints và nguồn

| Ràng buộc | Nguồn | Trạng thái / ảnh hưởng |
| --- | --- | --- |
| Giữ request, response, mã lỗi của 16 endpoint hiện có; 14 test tích hợp vẫn xanh | [10 §I/VIII](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md), [05 §6](../../context/boi-canh-chung/05-api.md) | Ràng buộc chung đã ghi; test hiện tại không phủ hết hành vi (HT-GAP-18). |
| Không tạo hai appointment active trên một slot | [04 §1/§5](../../context/boi-canh-chung/04-du-lieu.md), [migrate.js](../../src/db/migrate.js) | Bất biến hiện hữu có unique index. Nhánh mới tạo lịch hoặc đụng slot có tác động đồng thời cao. |
| Mọi thay đổi trạng thái slot phải an toàn khi đồng thời; quyền sở hữu kiểm tại service; lỗi tiếng Việt không lộ chi tiết kỹ thuật | [10 §V/ràng buộc bổ sung](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md) | Constraint dự án. [slotService.js](../../src/services/slotService.js) hiện có khe hở, [server.js](../../server.js) hiện lộ `error.message` với lỗi 500. |
| Không thêm runtime dependency; tách lớp, SQL tham số hóa | [10 §II–IV](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md) | Ràng buộc chung; đây là impact, chưa quyết định thành phần mới. |
| Privacy và dữ liệu y tế; timezone, thời hạn X, retry/gián đoạn | [spec §Quality constraints](../../specs/001-dynamic-appointment-waitlist/spec.md), BR-04/10/16/18–22 | Kết quả business và ngưỡng còn OPEN, tác động thiết kế có thể lớn. |

### API, entity, module và flow hiện có thực sự liên quan

| Hiện trạng | Bằng chứng | Tính liên quan |
| --- | --- | --- |
| HT-API-10/11 tạo, sửa slot; HT-API-07/08/09 đọc slot | [05 §4](../../context/boi-canh-chung/05-api.md), [doctors.routes.js](../../src/routes/doctors.routes.js), [slotService.js](../../src/services/slotService.js) | Nguồn slot và biến động available. HT-API-08 chỉ lọc ngày `>= current_date`, không định nghĩa slot đủ điều kiện. |
| HT-API-12/15/16 đặt, xác nhận, hủy lịch; HT-API-13/14 đọc lịch | [05 §5](../../context/boi-canh-chung/05-api.md), [appointmentService.js](../../src/services/appointmentService.js) | Booking và hủy là điểm cạnh tranh với offer; hủy trả slot available. Không có accept-offer hay reschedule. |
| HT-API-04 và vai trò `patient`/`staff` | [05 §3](../../context/boi-canh-chung/05-api.md), [demoAuth.js](../../src/middleware/demoAuth.js), [requireRole.js](../../src/middleware/requireRole.js) | Định danh demo và quyền hiện tại; không chứng minh quyền đối với dữ liệu mới. |
| HT-ENT-01/02/03/04/05/06: patient, user, specialization, doctor, slot, appointment | [04 §1](../../context/boi-canh-chung/04-du-lieu.md), [migrate.js](../../src/db/migrate.js) | Có dữ liệu bác sĩ/chuyên khoa và lịch, thiếu nhu cầu chờ, thời điểm tham gia, ưu tiên y tế, offer/lifecycle. `appointments.created_at` không phải thời gian chờ. |
| HT-CMP-01/03/04/07/08/10/11/13/14/16–18/20/22/25/26/27 | [06 §2–§6](../../context/boi-canh-chung/06-thanh-phan-va-luong.md), code tương ứng | Server/migrate/seed, middleware, route/service/repository, UI patient/staff, test là các điểm tác động. Không có module waiting list hoặc offer hiện hữu. |
| F-1 đặt; F-2 hủy; F-3 xác nhận; F-4 sửa slot; F-6 khởi động | [06 §5](../../context/boi-canh-chung/06-thanh-phan-va-luong.md) | Điểm giao nhau của trạng thái slot/lịch và điều phối; F-2 cho phép hủy cả confirmed theo code, policy trigger vẫn mở. |

## 2. Impact Matrix

**Cách đọc:** Reuse = dùng hiện trạng làm dữ kiện/ràng buộc, Extend = điểm hiện hữu có thể chịu tác động, New = capability chưa tồn tại. Đây là **phân loại tác động**, không chọn cách hiện thực hay endpoint/schema. Mức Cao khi có thể đổi bất biến, quyền hoặc luồng; Trung bình khi cần kết nối dữ liệu/giao diện; Thấp khi chỉ tham chiếu.

| Trace Must / AC / BR | Thành phần, API, entity, flow hiện có | Phân loại | Thay đổi dự kiến ở mức tác động | Mức | Bằng chứng | Rủi ro |
| --- | --- | --- | --- | --- | --- | --- |
| US-01; BR-02/05/16/18 OPEN | HT-ENT-01/02; HT-API-04; patient UI HT-CMP-25; auth HT-CMP-07/08 | Reuse + New | Cần biểu diễn nhu cầu chờ, thời điểm chờ và quyền patient; dữ liệu hiện có không mang các nghĩa này. | Cao | [04 §1](../../context/boi-canh-chung/04-du-lieu.md), [migrate.js](../../src/db/migrate.js), [patient.js](../../public/js/views/patient.js) | Thu thập thiếu/sai dữ liệu, lộ thông tin, suy nhầm `created_at` là thời gian chờ. |
| US-06; BR-01/15/19/24 OPEN | HT-API-10/11/16; slot HT-ENT-05; HT-CMP-13/14/17; F-2/F-4 | Extend + New | Cần nhận diện nguồn slot và điều kiện xét điều phối; biến động slot từ hủy, staff sửa/tạo có thể liên quan, nhưng trigger nào hợp lệ chưa chốt. | Cao | [appointmentService.js](../../src/services/appointmentService.js), [slotService.js](../../src/services/slotService.js), [06 §5](../../context/boi-canh-chung/06-thanh-phan-va-luong.md) | Mời vào slot quá khứ, bị chặn, không khả dụng hoặc bị đặt xen; HT-GAP-04/10/19/23. |
| US-07; BR-03–08/14/18 OPEN | HT-ENT-01/03/04/05/06; HT-API-06/07/08; HT-CMP-16/17/18 | Reuse + New | Cần dữ liệu và quyền để xét candidate; danh mục chuyên khoa/bác sĩ có sẵn nhưng không chứa ưu tiên y tế, chính sách đồng hạng hay nhiều nhu cầu. | Cao | [04 §1](../../context/boi-canh-chung/04-du-lieu.md), [doctorRepository.js](../../src/repositories/doctorRepository.js), [08 HT-GAP-03/05](../../context/boi-canh-chung/08-khoang-trong.md) | Xếp sai ưu tiên lâm sàng, patient trùng giờ, slot chồng giờ; không có BR confirmed để dự đoán output. |
| US-11/02; BR-09/10/16–18/20/22 OPEN | HT-API-04; patient/staff UI HT-CMP-25/26; HT-ENT-01/02/05 | Reuse + New | Cần capability hình thành/phát hành/nhìn thấy offer; ứng dụng hiện chỉ có appointment, chưa có offer hoặc notification. | Cao | [05 §3–§5](../../context/boi-canh-chung/05-api.md), [06 §2/§3](../../context/boi-canh-chung/06-thanh-phan-va-luong.md), [migrate.js](../../src/db/migrate.js) | Không rõ lúc nào offer đến patient, ai phát hành, kênh nào, thông tin nào được thấy; R-03. |
| US-03; BR-09–11/14–16/19/20 OPEN; AC-HT-01/02/03 | HT-API-12/13/16; HT-ENT-05/06; HT-CMP-14/17/18; F-1/F-2 | Reuse + Extend + New | Accept có thể giao với booking, slot và lịch cũ; kết quả accept (ý định/giữ/đặt) chưa chốt. Bất biến slot và quyền sở hữu phải được giữ. | Cao | [appointmentService.js](../../src/services/appointmentService.js), [migrate.js](../../src/db/migrate.js), [04 §5](../../context/boi-canh-chung/04-du-lieu.md) | Hai người tranh slot, slot đổi trạng thái, patient có lịch trùng, accept bị hiểu như reschedule chưa duyệt. |
| US-04; BR-09/10/12/16/20 OPEN | HT-API-04; HT-CMP-25; F-1/F-2 chỉ là bối cảnh | Reuse + New | Cần ghi nhận decline và outcome cho offer/patient; không có luồng decline hiện tại. | Trung bình | [05 §5](../../context/boi-canh-chung/05-api.md), [patient.js](../../public/js/views/patient.js) | Decline muộn/lặp, giữ hay mất vị trí chờ chưa chốt. |
| US-09; BR-09/10/13/15/19/20/22 OPEN | HT-ENT-05; HT-CMP-01/04/17; F-6; thời gian slot | Reuse + New | Cần nhận biết offer quá hạn và kết quả xử lý khi không phản hồi; chưa có response window hoặc lifecycle hiện hữu. | Cao | [04 §1/§6](../../context/boi-canh-chung/04-du-lieu.md), [server.js](../../server.js), [08 HT-GAP-01/02/23](../../context/boi-canh-chung/08-khoang-trong.md) | Tính hạn sai timezone, restart làm lệch dữ liệu, timeout cạnh tranh với accept. |
| US-10; BR-07–09/12/13/15/16/20/22 OPEN | HT-ENT-05/06; HT-CMP-13/14/17/18; F-1/F-2/F-4 | Reuse + New | Cần nối kết quả offer không thành với lần xét candidate tiếp; không có luồng này hiện tại. | Cao | [06 §5](../../context/boi-canh-chung/06-thanh-phan-va-luong.md), [migrate.js](../../src/db/migrate.js) | Mời lặp một người, hai offer cho cùng slot, slot đã bị chiếm, hết candidate không có owner xử lý. |
| US-05/08 Should; BR-16/18/21 OPEN | HT-API-09/14; staff UI HT-CMP-26 | Reuse + New | Theo dõi waiting list/offer là khả năng mới; danh sách slot/lịch hiện hữu không chứa chúng. | Trung bình | [05 §4/§5](../../context/boi-canh-chung/05-api.md), [staff.js](../../public/js/views/staff.js) | Scope creep vào Must, lộ thông tin patient hoặc xem sai trạng thái offer. |
| Tất cả; AC-HT-01/02/03; HT-BR-05–09 | HT-API-01–16, HT-CMP-01/27, HT-ENT-05/06 | Reuse + Extend | Cần giữ hợp đồng và kiểm chứng các luồng hiện có khi feature chạm booking/slot. | Cao | [10 §I/VIII](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md), [tests/api.test.js](../../tests/api.test.js) | 14 test xanh vẫn có khoảng trống HT-GAP-18; thay đổi hành vi cũ không được phép. |

## 3. Integration points, tương thích, dữ liệu và quyền

### Integration points

- **Slot trở nên available:** hủy appointment trong [appointmentService.js](../../src/services/appointmentService.js) cập nhật appointment và slot trong một giao dịch; staff tạo/sửa slot qua [slotService.js](../../src/services/slotService.js). Đây là các điểm quan sát có thể liên quan US-06, không chứng minh mọi sự kiện phải kích hoạt điều phối (BR-01/24 OPEN).
- **Booking và offer cạnh tranh:** F-1 khóa slot trước khi tạo appointment; unique index trong [migrate.js](../../src/db/migrate.js) chặn hai lịch active cùng slot. Offer chưa có trạng thái giữ slot; việc có giữ hay không thuộc BR-09/11/15/20.
- **Hiển thị patient/staff:** [patient.js](../../public/js/views/patient.js), [staff.js](../../public/js/views/staff.js) và sự kiện tải lại ở [main.js](../../public/js/main.js) hiện phục vụ appointment/slot. Chúng là điểm giao diện chịu ảnh hưởng, không phải bằng chứng đã có offer/waiting list.
- **Khởi động và seed:** [server.js](../../server.js) luôn migrate rồi seed; [seed.js](../../src/db/seed.js) có thể ghi đè trạng thái mẫu khi restart (HT-GAP-01/02). Mọi dữ liệu điều phối tồn tại qua restart sẽ chịu rủi ro này.

### Backward compatibility

- [10 §I](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md) yêu cầu giữ nguyên request, response và mã lỗi của 16 endpoint hiện có; không giả định sửa endpoint cũ để phục vụ feature. Các endpoint chỉ đọc HT-API-07/08/09 lọc `date >= current_date`, không loại giờ đã qua trong ngày; không coi kết quả của chúng là policy eligibility.
- Hành vi patient hiện có cho phép đặt hai slot khác nhau cùng giờ (HT-GAP-03) và hủy lịch confirmed; workbook mô tả khác không làm thay đổi code. Nếu policy mới muốn đổi hành vi này, đó là quyết định phạm vi riêng (BR-14/23/24).
- [tests/api.test.js](../../tests/api.test.js) có 14 test tích hợp; HT-GAP-18 nêu khoảng trống test. Tác động kiểm thử đồng thời và quyền sở hữu không thể được coi là đã phủ chỉ vì test cũ xanh.

### Dữ liệu và actor

- `patients` chỉ có tên/số điện thoại; `doctors` gắn chuyên khoa; `slots` có ngày/giờ không timezone; `appointments` có trạng thái và `created_at`. Chưa có thời gian chờ, ưu tiên y tế, tiêu chí nhu cầu, offer, deadline, phản hồi hay lịch sử điều phối ([04 §1](../../context/boi-canh-chung/04-du-lieu.md)). Đây là **khoảng trống dữ liệu**, chưa phải đề xuất schema.
- `users.role` chỉ cho `patient`/`staff`; không có doctor login. Header demo có thể bị giả mạo (HT-GAP-12), nên xác thực hiện hữu không tự bảo vệ offer mới. BR-16/18 quyết định ai được xem/thao tác và giới hạn dữ liệu; kiểm quyền sở hữu ở service là constraint chung ([10](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md)).
- Trạng thái slot `booked` có thể là lịch active **hoặc** staff chặn giờ; không thể dùng riêng status để suy ra lý do slot không khả dụng ([04 §4](../../context/boi-canh-chung/04-du-lieu.md)).

## 4. Open Questions / assumptions có thể đổi thiết kế

| Mã | Cần ai quyết định / câu hỏi | Tác động nếu câu trả lời khác |
| --- | --- | --- |
| Q01; BR-23/24 | Owner/Staff: chỉ lấp slot trống hay chuyển appointment cũ sang slot khác? | Thay đổi phạm vi appointment, slot cũ và luồng hủy/đặt. |
| Q02/Q15; BR-01/15/19 | Operations: loại slot và ngưỡng giờ nào được xét? Hủy confirmed có kích hoạt không? | Đổi integration point, cách hiểu thời gian, phạm vi kiểm tra slot. |
| Q03/Q05; BR-02/05 | Owner/Operations: ai tạo/rời danh sách chờ, thế nào là nhu cầu hợp lệ và bắt đầu chờ? | Đổi dữ liệu cần có, quyền và trạng thái nhu cầu. |
| Q04/Q06/Q07/Q14; BR-03–08/14/18 | Đơn vị chuyên môn/Privacy: ưu tiên y tế, thứ tự, đồng hạng, thiếu dữ liệu, lịch trùng được xử lý ra sao? | Đổi policy candidate, dữ liệu nhạy cảm, khả năng kiểm chứng US-07. |
| Q08/Q09/Q10/Q19; BR-09–13/20 | Owner/Operations: offer có lifecycle gì, X bao nhiêu, từ lúc nào, accept/decline/timeout nghĩa gì? | Đổi toàn bộ tác động thời hạn, cạnh tranh và kết quả US-03/04/09/10. |
| Q-US-01/Q11/Q20; BR-09/17/22 | Owner/Operations: ai phát hành, kênh nào, lúc nào xem như patient nhận, nếu gửi thất bại thì sao? | Đổi ranh giới US-11 và điểm liên lạc; notification hiện chưa có. |
| Q12/Q13/Q16; BR-11/14/16 | Owner/Staff: quyền actor và lịch cũ của patient khi accept? | Đổi phạm vi auth, appointment và khả năng reschedule. |
| Q15; BR-19 | Operations: timezone nghiệp vụ của slot/deadline? | Đổi diễn giải ngày/giờ ở mọi nhánh xét đủ điều kiện và hết hạn; HT-GAP-23. |
| Q17/Q18/Q21/Q22; BR-21/22/24 | Owner/Operations/Privacy: demo hay production, mức lưu lịch sử, recovery, baseline/target? | Đổi yêu cầu độ bền, đo lường, privacy và kiểm thử restart. |

**Giả định chỉ để lập ma trận:** tập Must/Should lấy từ quyết định người dùng và [spec](../../specs/001-dynamic-appointment-waitlist/spec.md); `US-11` là story mới, không phải hành vi hiện có. Reuse/Extend/New chỉ chỉ ra vùng chịu tác động. Không mặc định offer tự giữ slot, tạo appointment, gửi SMS/email, chọn ưu tiên y tế hay sửa hành vi booking cũ. Những điểm này vẫn OPEN trong [BusinessRules](./BusinessRules.md) và [RequirementReview](./RequirementReview.md).
