# MedBook — Business Rules & Requirement Clarification Log

**Chức năng:** Dynamic Appointment Rescheduling & Waiting List Management  
**Trạng thái:** DRAFT — chờ Human/Medical Staff/Operations quyết định  
**Ngày lập:** 2026-12-03 · **Phiên bản:** 0.1 · **Giai đoạn:** WB-2, Activity 1 — clarification trước User Stories/Acceptance Criteria

Tài liệu này tách **luật MedBook đang thực thi** (HT-BR) khỏi **ứng viên luật mới** (BR). Nguồn HT-BR chính là [02 — Quy tắc nghiệp vụ hiện trạng](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [Business Problem Canvas](BusinessProblem.md) và [yêu cầu waiting list đầu vào thô](context/yeu-cau-chuc-nang-moi.md) cho biết vấn đề/mục tiêu nhưng **không tự phê duyệt luật mới**. Việc người dùng chỉ định file 02 là “businessrule” xác định nguồn hiện trạng, không biến các câu hỏi waiting list thành quyết định đã chốt.

**Cách hiểu trạng thái:** `Confirmed` ở phần A nghĩa là hiện trạng được code/context hỗ trợ, không có nghĩa Human đã chấp thuận áp dụng máy móc cho luồng mới. `Observed` là hành vi/kiểm chứng chưa đủ để coi là ý định nghiệp vụ; `Gap` là thiếu hoặc mâu thuẫn. Ở phần B, `OPEN` nghĩa là **chưa có quyết định Human**; mọi phát biểu là phương án/câu hỏi cần duyệt, không phải quy định hiệu lực. `PROPOSED` chỉ dùng khi có đề xuất business rõ nhưng chưa phê duyệt; `CONFIRMED` chỉ khi có người có thẩm quyền, ngày và nguồn quyết định; `REJECTED` giữ lịch sử nhưng không áp dụng. Hiện **không có BR-* mới ở trạng thái CONFIRMED**. Ký hiệu `—` ở cột US/AC nghĩa là chưa tạo sản phẩm bước sau, không ngụ ý đã phủ test.

**Trật tự nguồn khi bất nhất:** mã nguồn/test cho hành vi đang chạy; tài liệu hiện trạng cho ý định đã ghi; [10 — Nguyên tắc và ràng buộc](context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md) cho constraint thay đổi mới; workbook/yêu cầu thô là business input. Mâu thuẫn cần Human giải quyết, không chọn một phía để suy ra luật mới. Không chạy lại app/test trong lượt này; probe ghi trong context là kết quả lịch sử.

## A. Existing Rules được kế thừa

| ID | Nội dung hiện trạng và giới hạn | Nguồn file/section | Trạng thái | Ảnh hưởng tới waiting list/rescheduling |
| --- | --- | --- | --- | --- |
| HT-BR-01 | Đăng nhập demo email/mật khẩu, không dùng user ID để đăng nhập. | [02 §Nhóm A](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [authService](src/services/authService.js) | Confirmed | Danh tính actor hiện tại chỉ ở mức demo, không chứng minh xác thực bệnh viện thật. |
| HT-BR-02 | Các thao tác bảo vệ cần định danh qua header demo, trừ ngoại lệ đã ghi. | [02 §HT-BR-02](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [demoAuth](src/middleware/demoAuth.js) | Confirmed | Không được suy ra kênh gửi offer/nhận phản hồi đã có xác thực production. |
| HT-BR-03 | Vai trò hiện có: patient và staff; patient đặt/xem lịch mình, staff xem mọi lịch/xác nhận/quản lý slot; quyền hủy tùy sở hữu. | [02 §HT-BR-03](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [migrate](src/db/migrate.js); [requireRole](src/middleware/requireRole.js) | Confirmed | Không tự cấp quyền waiting list cho Doctor/Admin. Quyền mới của hai actor hiện hữu cũng chưa quyết định. |
| HT-BR-04 | Thông tin tài khoản trả ra không có mật khẩu. | [02 §HT-BR-04](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [authService](src/services/authService.js) | Confirmed | Giữ giới hạn lộ dữ liệu; chưa đủ thành chính sách privacy cho ưu tiên y tế. |
| HT-BR-05 | Chỉ đặt slot `available`; slot không tồn tại/đã booked bị từ chối. | [02 §HT-BR-05](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [appointmentService](src/services/appointmentService.js) | Confirmed | Offer/accept mới không thể mặc định vượt qua điều kiện khả dụng. |
| HT-BR-06 | Đặt thành công tạo appointment `booked` và slot `booked` trong một giao dịch, thuộc patient đăng nhập. | [02 §HT-BR-06](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [appointmentService](src/services/appointmentService.js) | Confirmed; phần giá trị loại khám lạ → `in_person` là Observed/HT-GAP-09 | Cần phân biệt “chấp nhận offer” với “đặt lịch đã thành công”; không lấy việc đổi loại khám âm thầm làm luật mới. |
| HT-BR-07 | Một slot tối đa một appointment active (`booked`/`confirmed`), có khóa và unique index bảo vệ. | [02 §HT-BR-07](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [migrate](src/db/migrate.js); [slotRepository](src/repositories/slotRepository.js) | Confirmed | Ràng buộc bất biến khi nhiều offer/accept cùng slot. Không đồng nghĩa một patient không có hai lịch trùng giờ ở hai slot. |
| HT-BR-08 | Hai yêu cầu đặt cùng một slot: một thành công, một bị từ chối; test dùng cùng một patient. | [02 §HT-BR-08](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [api.test.js](tests/api.test.js) | Confirmed về cơ chế cùng-slot; trường hợp hai patient khác nhau chưa test trực tiếp | Khi có nhiều candidate, không suy diễn chính sách người thắng từ cơ chế cạnh tranh hiện tại. |
| HT-BR-09 | Patient hủy lịch của mình, staff hủy mọi lịch; cancelled là terminal; hủy thành công đồng thời trả slot về available. Code cho phép hủy cả confirmed. | [02 §HT-BR-09](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [appointmentService](src/services/appointmentService.js); [data-model §5.1](doc/data-model.md) | Confirmed về cơ chế; ý định hủy confirmed/điều phối sau đó là Gap (HT-GAP-19) | Hủy là nguồn slot trống có chứng cứ; việc tự kích hoạt waiting list sau hủy vẫn OPEN. |
| HT-BR-10 | Staff xác nhận appointment `booked` → `confirmed`. | [02 §HT-BR-10](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [appointmentRepository](src/repositories/appointmentRepository.js) | Confirmed; mã lỗi của ID không tồn tại là Observed/HT-GAP-08 | Không suy ra xác nhận sẽ gửi thông báo cho bác sĩ. |
| HT-BR-11 | Patient chỉ thấy lịch mình; staff thấy mọi lịch, có thể lọc ngày, kèm tên/số điện thoại patient. | [02 §HT-BR-11](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [appointmentRepository](src/repositories/appointmentRepository.js) | Confirmed về hành vi đọc; thiếu test riêng cho list | Quyền xem appointment không tự mở rộng sang waiting list, mức ưu tiên y tế hoặc offer. |
| HT-BR-12 | Danh sách slot cho patient chỉ gồm `available`, ngày từ hôm nay. | [02 §HT-BR-12](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [slotRepository](src/repositories/slotRepository.js) | Confirmed; kiểm tra giờ đã qua trong ngày là Gap (HT-GAP-04/23) | Chưa đủ định nghĩa slot đủ điều kiện cho offer/response window. |
| HT-BR-13 | Tìm bác sĩ theo chuyên khoa/tên; một bác sĩ gắn một chuyên khoa trong dữ liệu hiện tại. | [02 §HT-BR-13](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [doctorRepository](src/repositories/doctorRepository.js); [migrate](src/db/migrate.js) | Confirmed | Có thông tin chuyên khoa/bác sĩ để tham chiếu, chưa có quy tắc matching waiting list. |
| HT-BR-14 | Staff tạo slot mới ở trạng thái `available`. | [02 §HT-BR-14](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [slotService](src/services/slotService.js) | Confirmed; validation giờ/ngày là Gap (HT-GAP-05) | Slot mới có thể là nguồn available; có kích hoạt điều phối hay không vẫn OPEN. |
| HT-BR-15 | Staff sửa giờ/trạng thái slot; không mở `available` khi có appointment active. | [02 §HT-BR-15](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [slotService](src/services/slotService.js) | Confirmed về kiểm tra thông thường; race check–update là Gap (HT-GAP-10) | Sửa giờ slot không phải workflow đổi lịch appointment sang slot khác; cần định nghĩa trigger và tính nhất quán. |
| HT-BR-16 | Staff có thể đánh dấu slot `booked` để chặn giờ dù không có appointment. | [02 §HT-BR-16](context/boi-canh-chung/02-quy-tac-nghiep-vu.md); [slotService](src/services/slotService.js) | Confirmed | Không coi “không có appointment” là slot được phép đề xuất; slot chặn giờ cần xử lý riêng. |

**Đối chiếu thêm:** Chỉ có role `patient`/`staff` trong dữ liệu hiện tại; bác sĩ là danh mục, không có login bác sĩ. [BusinessProblem §6/§12](BusinessProblem.md), [migrate](src/db/migrate.js). Không có waiting-list entry, offer, notification service hay background job trong phần hiện trạng đã đọc. [BusinessProblem §1/§10/§13](BusinessProblem.md), [06 — thành phần/luồng](context/boi-canh-chung/06-thanh-phan-va-luong.md). Đây là **gap**, không phải cấm phát triển trong tương lai.

## B. Proposed New Rules cần xác nhận

**Cách đọc bảng:** Mỗi dòng BR-* là một *điểm quyết định* có mã ổn định, chưa phải luật có hiệu lực. Cột “phát biểu cần chốt” cố ý để mở biến số/phương án; không dùng làm AC bắt buộc. `US/AC: —` vì chưa tạo các file sau Human checkpoint. “Owner đề xuất” không phải người đã nhận trách nhiệm. Nguồn “YC” = [yêu cầu thô §Yêu cầu mới](context/yeu-cau-chuc-nang-moi.md); “BP” = [BusinessProblem §8/§12](BusinessProblem.md). Các Q-ID ở phần C là câu hỏi cần trả lời.

| BR-ID | Phát biểu cần chốt (chưa hiệu lực) | Actor/owner đề xuất | Trigger; input | Outcome cần quyết định / rationale | Nguồn, người quyết định, Q-ID | Status | US/AC ảnh hưởng |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BR-01 | Xác định **loại slot nào** khi chuyển available thì được xét điều phối; không mặc định mọi slot trống đủ điều kiện. | Operations, Staff | Hủy, tạo, mở khóa hoặc đổi lịch; trạng thái/giờ slot | Danh sách nguồn kích hoạt và ngoại lệ; tránh mời vào slot không dùng được. | YC/BP; Operations + Owner; Q02, Q15 | OPEN | US/AC: — |
| BR-02 | Xác định ai được tham gia/rời danh sách chờ, với nhu cầu khám nào và do ai ghi nhận. | Patient, Staff; Owner | Có nhu cầu chờ; thông tin nhu cầu/đồng thuận | Một yêu cầu chờ hợp lệ có định nghĩa rõ; tránh dữ liệu không đủ điều phối. | YC/BP; Operations + Owner; Q03, Q05, Q14 | OPEN | US/AC: — |
| BR-03 | Xác định phạm vi lựa chọn candidate cho một slot đủ điều kiện. | Operations, chuyên môn | Slot đủ điều kiện; tập người đang chờ | Tập candidate phù hợp theo chính sách được duyệt; không loại/nhận người theo suy đoán. | YC/BP; chuyên môn + Operations; Q05–Q07 | OPEN | US/AC: — |
| BR-04 | Xác định ý nghĩa, nguồn và quyền xác lập **mức ưu tiên y tế**. | Chuyên môn; Owner | Candidate có hoặc thiếu thông tin ưu tiên | Chỉ dùng ưu tiên được đơn vị có thẩm quyền định nghĩa; tránh tự xếp mức lâm sàng. | YC/BP; đơn vị chuyên môn; Q04, Q14 | OPEN | US/AC: — |
| BR-05 | Xác định mốc bắt đầu/kết thúc **thời gian chờ** và cách xử lý người chờ nhiều nhu cầu. | Operations, Staff | Tham gia/rời/đổi nhu cầu chờ | Thời gian chờ dùng đúng nghĩa nghiệp vụ, không thay bằng appointment `created_at`. | YC/BP; Operations; Q05, Q06 | OPEN | US/AC: — |
| BR-06 | Xác định mức **phù hợp chuyên khoa/bác sĩ** và các đặc tính khác thực sự bắt buộc. | Chuyên môn, Operations | Slot và nhu cầu patient | Tiêu chí đủ/không đủ điều kiện được duyệt; không suy ra từ việc danh mục bác sĩ có chuyên khoa. | YC/BP; chuyên môn; Q06, Q07 | OPEN | US/AC: — |
| BR-07 | Xác định thứ tự/kết hợp tiêu chí và cách xử lý candidate **đồng hạng, thiếu dữ liệu hoặc không có ai phù hợp**. | Chuyên môn, Operations | Nhiều candidate hoặc tập rỗng | Kết quả xếp chọn và ngoại lệ nhất quán; câu trả lời mẫu workbook không có hiệu lực. | YC/BP; chuyên môn + Owner; Q04, Q06 | OPEN | US/AC: — |
| BR-08 | Xác định khi **nhiều slot cùng available** hoặc một patient phù hợp nhiều slot thì giới hạn đề xuất/phân bổ ra sao. | Operations, Staff | Nhiều slot/candidate đồng thời | Không điều phối mâu thuẫn; bảo toàn HT-BR-07. | BP; Operations; Q09, Q10 | OPEN | US/AC: — |
| BR-09 | Xác định các giai đoạn business của một **đề xuất lịch** và khi nào bệnh nhân được coi đã nhận, còn hiệu lực hoặc kết thúc. | Patient, Staff; Owner | Candidate được chọn; slot/nhu cầu hợp lệ | Có định nghĩa offer lifecycle để diễn giải phản hồi; không tự coi offer là booking. | YC/BP; Owner + Operations; Q08–Q10 | OPEN | US/AC: — |
| BR-10 | Xác định **thời hạn X phút**, thời điểm bắt đầu và quy tắc tính khi ngoài giờ/không liên lạc được. | Operations, Owner | Offer được đưa ra; thời điểm nghiệp vụ | Deadline hiểu thống nhất; X và timezone không tự điền. | YC/BP; Operations + Owner; Q08, Q15 | OPEN | US/AC: — |
| BR-11 | Xác định ý nghĩa **accept**: lúc nào chỉ ghi nhận ý định, lúc nào lịch được giữ/đặt/xác nhận; patient có lịch cũ xử lý ra sao. | Patient, Staff; Owner | Accept hợp lệ; trạng thái slot và lịch cũ | Kết quả phản hồi có nghĩa rõ, không vi phạm HT-BR-05–07; không tự suy ra rescheduling. | YC/BP; Owner + Staff; Q01, Q09, Q12 | OPEN | US/AC: — |
| BR-12 | Xác định ý nghĩa **decline** và điều kiện chuyển sang candidate tiếp theo. | Patient, Staff; Operations | Decline trong/ngoài hạn | Kết thúc đề xuất đúng cách và tiếp tục/không tiếp tục theo policy; tránh offer trùng. | YC/BP; Operations; Q08–Q10 | OPEN | US/AC: — |
| BR-13 | Xác định **không phản hồi/timeout** và hậu quả đối với offer, patient và slot. | Operations, Staff | Hết hạn theo BR-10; chưa có phản hồi hợp lệ | Chuyển người tiếp theo hoặc dừng theo quyết định; không tự định X hay cơ chế vận hành. | YC/BP; Operations; Q08–Q10 | OPEN | US/AC: — |
| BR-14 | Xác định **xung đột lịch của patient** được tính theo phạm vi nào, đặc biệt appointment khác slot cùng giờ. | Patient, Staff; Operations | Candidate/accept; lịch hiện tại | Cách chặn, cho phép hoặc xin xác nhận rõ; HT-GAP-03 cho thấy app chưa chặn patient overlap. | YC/BP + HT-GAP-03; Owner + Operations; Q07, Q12, Q16 | OPEN | US/AC: — |
| BR-15 | Xác định xử lý khi slot **không còn available**, bị khóa hoặc bị thay đổi trong lúc offer còn hiệu lực. | Staff, Operations | Trạng thái/giờ slot đổi; phản hồi đến | Không hứa slot không thể dùng; bảo toàn HT-BR-05/07/16. | BP + HT-BR; Operations; Q02, Q09, Q15 | OPEN | US/AC: — |
| BR-16 | Xác định ai được quyền xem, tạo, sửa, hủy/can thiệp **waiting list và offer**; Doctor/Admin có phải actor hay chỉ stakeholder. | Patient, Staff; Owner | Thao tác trên danh sách/offer | Ranh giới quyền rõ, không mở quyền từ HT-BR-03 theo suy đoán. | BP + workbook; Owner + privacy; Q05, Q13, Q14 | OPEN | US/AC: — |
| BR-17 | Xác định **bên nhận, sự kiện, nội dung và kênh thông báo**; thất bại gửi tin có thay đổi kết quả điều phối không. | Patient, Staff, Doctor stakeholder; Owner | Tạo/kết thúc offer, đổi trạng thái lịch | Liên lạc đủ nhưng không mặc định SMS/email hay doctor notification đã tồn tại. | YC/BP; Owner + privacy + Operations; Q11, Q14, Q20 | OPEN | US/AC: — |
| BR-18 | Xác định giới hạn **dữ liệu y tế/liên hệ**, đồng thuận, người được xem và thời hạn giữ thông tin chờ/offer. | Patient, privacy; Owner | Thu thập/dùng/chia sẻ dữ liệu | Chỉ dùng dữ liệu được duyệt; không biến số điện thoại hiện có thành phép gửi tin tự động. | BP; privacy + chuyên môn; Q14 | OPEN | US/AC: — |
| BR-19 | Xác định **timezone nghiệp vụ** và cách hiểu slot gần giờ bắt đầu/đã qua, lead time tối thiểu, deadline phản hồi. | Operations | Slot/offer có ngày giờ | Một cách hiểu thời gian thống nhất; HT-GAP-04/23 chưa được giải quyết. | BP + HT-GAP-04/23; Operations; Q08, Q15 | OPEN | US/AC: — |
| BR-20 | Xác định **giới hạn retry, offer trùng, phản hồi lặp/muộn** và kết quả khi thao tác đồng thời. | Operations, Patient | Gửi lại, phản hồi lặp, cạnh tranh accept | Không cấp hai lịch active cho một slot; chính sách phản hồi rõ hơn invariant hiện hữu. | BP + HT-BR-07/08; Operations; Q09, Q10, Q19 | OPEN | US/AC: — |
| BR-21 | Xác định **thông tin lịch sử/quyết định điều phối** cần lưu và ai được kiểm tra, trong giới hạn privacy. | Staff, Operations; Owner | Candidate/offer/response/ngoại lệ | Có căn cứ giải thích và đo outcome nếu được duyệt; không mặc định audit pháp lý production. | BP §5/§9/§11; Owner + privacy; Q17, Q21 | OPEN | US/AC: — |
| BR-22 | Xác định **xử lý lỗi/gián đoạn**: không có candidate, không liên lạc được, hệ thống ngừng/restart, staff can thiệp. | Staff, Operations | Đứt chuỗi điều phối hoặc hết danh sách | Không bỏ quên slot/offer; phân trách nhiệm xử lý ngoại lệ. | YC/BP; Operations + Owner; Q03, Q10, Q20, Q22 | OPEN | US/AC: — |
| BR-23 | Xác định “**rescheduling**” có gồm chuyển appointment hiện tại sang slot khác, ai được khởi tạo/chấp thuận và hậu quả với slot cũ không. | Patient, Staff; Owner | Đề nghị đổi lịch/nhận slot mới | Ranh giới release và đồng thuận minh bạch; việc staff sửa giờ slot hiện tại không chứng minh workflow này. | BP §8/§12 C01; Owner + Staff; Q01, Q12, Q18 | OPEN | US/AC: — |
| BR-24 | Xác định **phạm vi release**: demo hay vận hành thật, nguồn dữ liệu, loại trigger/kênh có thể thực hiện và tiêu chí hoãn. | Owner, Operations | Duyệt release | BR có thể được xác nhận đúng phạm vi thay vì áp dụng mặc định mọi trường hợp. | BP §8–§11; Owner; Q16–Q18 | OPEN | US/AC: — |

**Quan hệ phụ thuộc nổi bật:** BR-01/02/03 là nền cho chọn người; BR-04–08 làm rõ thứ tự và tính đủ điều kiện; BR-09/10 phải rõ trước khi BR-11–13 thành luật; BR-14/15/19/20 bảo vệ trường hợp tranh chấp và thời gian; BR-16–18/21/22 cần cho trách nhiệm, privacy và ngoại lệ. BR-23/24 quyết định ranh giới mọi BR khác. Đây là quan hệ phân tích, không phải thiết kế xử lý.

## C. Requirement Clarification Log

**Ba câu hỏi cần làm rõ trước tiên (lựa chọn theo ủy quyền người dùng, 2026-12-03):** Q01 — phạm vi đổi lịch so với lấp slot trống; Q06 — chính sách chọn candidate, bao gồm dữ liệu ưu tiên và đồng hạng; Q08 — response window, thời điểm tính và timeout. Việc ưu tiên hỏi **không phải câu trả lời**: cả ba và các câu hỏi còn lại tiếp tục `OPEN`; không có BR-* mới được chuyển thành `CONFIRMED`. Assumptions A01–A04 và các câu hỏi còn lại ở [BusinessProblem §12](BusinessProblem.md) vẫn cần kiểm chứng.

`Answer/Decision = — [CẦN XÁC NHẬN]` trên mọi dòng: chưa có bằng chứng Human đã trả lời. Q01–Q18 giữ mã từ [BusinessProblem §12.2](BusinessProblem.md); Q19–Q22 bổ sung cho retry, thông báo lỗi, lịch sử và gián đoạn. Bên xác nhận là vai trò đề xuất, chưa chỉ định người cụ thể.

| Q-ID | Information Gap | Câu hỏi cần Human quyết định | Vì sao quan trọng | Stakeholder xác nhận | Answer/Decision | Status | Tác động nếu chưa trả lời |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Q01 | Phạm vi rescheduling | Chỉ lấp slot cho người chưa có lịch hay chuyển cả appointment đã có? | Khác quyền, đồng thuận và hậu quả lịch cũ; BR-11/23. | Owner, Staff | — [CẦN XÁC NHẬN] | OPEN | Không chốt story đổi lịch. |
| Q02 | Trigger/slot hợp lệ | Hủy booked/confirmed, slot mới, mở khóa, thay đổi lịch bác sĩ: loại nào được xét? Slot khóa xử lý thế nào? | HT-BR-09/14–16 không quyết định điều phối; BR-01/15. | Operations, Staff | — [CẦN XÁC NHẬN] | OPEN | Không chốt nguồn slot của MVP. |
| Q03 | Quy trình thủ công | Ai quản danh sách hiện tại, lưu ở đâu, gọi/nhắn theo trình tự nào, khối lượng thật? | Xác thực vấn đề, fallback và dữ liệu; BR-02/22. | Staff, Operations | — [CẦN XÁC NHẬN] | OPEN | Không có baseline hoặc giả định migration. |
| Q04 | Ưu tiên y tế | Ai xác lập/sửa mức ưu tiên, ý nghĩa lâm sàng và quyền ghi đè? | Tránh thuật toán tự quyết y tế; BR-04/07. | Chuyên môn, Owner | — [CẦN XÁC NHẬN] | OPEN | Không chốt thứ tự candidate. |
| Q05 | Thành viên danh sách | Ai được tham gia/rời, nhiều nhu cầu chờ được không, mốc chờ bắt đầu/kết thúc? | Định nghĩa dữ liệu và quyền; BR-02/05/16. | Patient, Staff, Operations | — [CẦN XÁC NHẬN] | OPEN | Không chốt quy tắc tham gia. |
| Q06 | Xếp chọn | Kết hợp ưu tiên, thời gian chờ, phù hợp chuyên khoa/bác sĩ thế nào? Đồng hạng/thiếu dữ liệu/không ai hợp lệ ra sao? | BR-03–07 chưa đủ để xác định candidate. | Chuyên môn, Operations | — [CẦN XÁC NHẬN] | OPEN | Không có matching policy. |
| Q07 | Phù hợp và xung đột | Xét theo bác sĩ, chuyên khoa, loại khám, lịch patient trong/ngoài MedBook đến đâu? | HT-GAP-03; BR-06/14. | Chuyên môn, Staff | — [CẦN XÁC NHẬN] | OPEN | Không chốt điều kiện chọn/accept. |
| Q08 | Response window | X phút là bao nhiêu, bắt đầu từ đâu, ngoài giờ và không liên lạc được xử lý ra sao? | BR-09/10/13/19. | Operations, Owner | — [CẦN XÁC NHẬN] | OPEN | Không chốt timeout. |
| Q09 | Tranh slot | Trong lúc chờ phản hồi ai có thể đặt? Nhiều accept/slot đồng thời quyết thế nào? | BR-08/11/15/20, HT-BR-07. | Operations, Staff | — [CẦN XÁC NHẬN] | OPEN | Không chốt phân bổ thành công. |
| Q10 | Từ chối/hết người | Sau decline/timeout, patient còn chờ không; khi hết candidate hoặc staff can thiệp thì sao? | BR-07/12/13/22. | Staff, Operations | — [CẦN XÁC NHẬN] | OPEN | Không chốt luồng chuyển tiếp. |
| Q11 | Thông báo | “Tất cả các bên” là ai, sự kiện/kênh/nội dung nào, doctor có nằm trong release? | BR-17; workbook khác code. | Owner, Staff, Doctor stakeholder, privacy | — [CẦN XÁC NHẬN] | OPEN | Không chốt story notification/kênh. |
| Q12 | Lịch cũ và quyền đổi | Nếu patient nhận slot mới đã có lịch, lịch cũ ra sao; staff có quyền đổi thay không; hủy confirmed giữ thế nào? | BR-11/23; HT-GAP-19. | Staff, Patient, Operations | — [CẦN XÁC NHẬN] | OPEN | Không chốt rescheduling. |
| Q13 | Actor/quyền mới | Doctor/Admin chỉ là stakeholder hay cần role và tác vụ mới; ai được xem/can thiệp danh sách/ưu tiên? | BR-16; HT-BR-03 chỉ có hai role. | Owner, Operations | — [CẦN XÁC NHẬN] | OPEN | Không tạo actor Doctor/Admin. |
| Q14 | Privacy/consent | Dữ liệu y tế/liên hệ nào được thu thập/dùng/chia sẻ, consent và lưu giữ ra sao? | BR-04/17/18/21; dữ liệu hiện hữu thiếu. | Privacy, chuyên môn, Owner | — [CẦN XÁC NHẬN] | OPEN | Không chốt nguồn ưu tiên/kênh. |
| Q15 | Timezone/lead time | Timezone bệnh viện, slot đã qua/gần giờ, khoảng cách tối thiểu và X phút được tính ra sao? | BR-01/10/19; HT-GAP-04/23. | Operations | — [CẦN XÁC NHẬN] | OPEN | Không chốt eligibility/expiry. |
| Q16 | Gap/compatibility | Gap nào cần sửa cho release; thay đổi nào cần ngoại lệ với hành vi cũ? | BR-14/15/24; bảo toàn HT-BR. | Owner, Delivery/QA, Staff | — [CẦN XÁC NHẬN] | OPEN | Không chốt phạm vi sửa hiện trạng. |
| Q17 | Outcome/lịch sử | Ai đo outcome, baseline/target, cần ghi thông tin gì để giải thích kết quả? | BR-21; BP-05. | Owner, Operations, privacy | — [CẦN XÁC NHẬN] | OPEN | Không chốt đo hiệu quả. |
| Q18 | Môi trường/phạm vi | Release demo hay dùng thật; giới hạn nguồn lực, người duyệt và phần hoãn là gì? | BR-24; quyền/privacy/notification khác nhau. | Owner, Operations | — [CẦN XÁC NHẬN] | OPEN | Không chốt MVP scope. |
| Q19 | Retry/lặp | Gửi lại offer, phản hồi lặp hoặc muộn, nhiều offer một người/slot xử lý thế nào? | BR-20; tránh kết quả trái nhau. | Operations, Staff | — [CẦN XÁC NHẬN] | OPEN | Không chốt offer lifecycle. |
| Q20 | Lỗi liên lạc | Gửi tin thất bại/không đến người nhận thì offer có còn hiệu lực, ai theo dõi và khắc phục? | BR-17/22; thông báo chưa có trong code. | Operations, Owner | — [CẦN XÁC NHẬN] | OPEN | Không chốt bước mời/timeout. |
| Q21 | Lịch sử/privacy | Cần giữ bằng chứng xếp chọn, offer, phản hồi và can thiệp đến mức nào; ai được xem? | BR-18/21; cân bằng giải thích/privacy. | Owner, Operations, privacy | — [CẦN XÁC NHẬN] | OPEN | Không chốt khả năng giải thích/đo. |
| Q22 | Gián đoạn/fallback | Khi hệ thống dừng, restart hoặc không có candidate, ai tiếp quản và quy trình kết thúc trường hợp? | BR-22; tránh bỏ quên slot. | Staff, Operations | — [CẦN XÁC NHẬN] | OPEN | Không chốt handling ngoại lệ. |

### Conflicts cần ghi nhận, không tự giải quyết

| Mã nguồn | Hai phía | Hệ quả với BR |
| --- | --- | --- |
| BP-C01, BP-C07 — [CONFLICT — HUMAN CONFIRMATION REQUIRED] | Workbook mô tả đổi lịch, Admin, doctor notification như có sẵn; code/context chỉ patient/staff, không có workflow/notification tương ứng. | BR-16/17/23 còn OPEN; Q01/Q11/Q13. |
| BP-C02 — [CONFLICT — HUMAN CONFIRMATION REQUIRED] | Workbook coi tránh patient trùng giờ là luật cũ; HT-GAP-03 và code chỉ bảo vệ một appointment active trên cùng slot. | BR-14 là luật mới cần quyết định; Q07/Q16. |
| BP-C03 — [CONFLICT — HUMAN CONFIRMATION REQUIRED] | HT-GAP-19 nói chưa có tài liệu cho hủy confirmed, nhưng [data-model §5.1](doc/data-model.md) và [prod §6](doc/prod.md) có mô tả, code cho phép; annotation test trong context không chứng minh nhánh này. | Giữ hành vi quan sát, xác nhận ý định/kích hoạt; BR-01/23, Q02/Q12. |
| BP-C04 — [CONFLICT — HUMAN CONFIRMATION REQUIRED] | Tài liệu seed hứa không ghi đè; seed thực tế có cập nhật trạng thái demo, HT-GAP-01/02. | Không dùng dữ liệu demo làm bằng chứng vận hành; BR-21/22/24, Q17/Q18. |
| BP-C05 — [CONFLICT — HUMAN CONFIRMATION REQUIRED] | Context 10 coi read route bỏ qua service là sai lệch, [ADR-006 §Ngoại lệ được phép](doc/adr/006-layered-architecture.md) cho phép. | Đây là bất nhất constraint kỹ thuật, không tự tạo BR kiến trúc; Q16. |

Nguồn chi tiết các conflict: [BusinessProblem §12.3](BusinessProblem.md), [08 — Khoảng trống](context/boi-canh-chung/08-khoang-trong.md). Câu trả lời mẫu “ưu tiên khẩn cấp rồi thời gian đăng ký” trong workbook là ví dụ, **không** đóng Q04/Q06. [Workbook WB-2](<../WB-2 1.docx>), Activity 1 Step 2.

## D. Rule decision register

| Phạm vi | Rule | Tình trạng quyết định | Nguồn quyết định / người / ngày | Hệ quả |
| --- | --- | --- | --- | --- |
| Hệ thống hiện hữu | HT-BR-01–16 theo phần A, với các ngoại lệ Observed/Gap đã ghi | Confirmed về bằng chứng hiện trạng, **không** là phê duyệt Human cho luồng mới | [02 — Quy tắc hiện trạng](context/boi-canh-chung/02-quy-tac-nghiep-vu.md), code/test được dẫn trong từng dòng; người duyệt release: [CẦN XÁC NHẬN] | Giữ làm ràng buộc tương thích; không nâng gap thành luật. |
| Waiting list/rescheduling mới | **Không có BR-* nào CONFIRMED** | Chưa ghi nhận Human decision | Người/ngày/bằng chứng: [CẦN XÁC NHẬN] | Toàn bộ BR-01–24 tiếp tục OPEN; không dùng làm AC bắt buộc hoặc Must Have đã chốt. |

**Cách cập nhật sau review:** giữ mã BR/Q ổn định; điền Answer/Decision và nguồn (người, vai trò, ngày, tài liệu/biên bản) cho câu hỏi liên quan; sửa nội dung rule nếu quyết định khác phương án; chỉ chuyển sang CONFIRMED khi có bằng chứng thẩm quyền và scope áp dụng. Rule bị bác bỏ đổi REJECTED, không xóa lịch sử. Nếu Human quyết định hoãn một nhóm, ghi rõ “hoãn” và không coi là rule mặc định. [10 — Nguyên tắc VI/VII](context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md).

## E. Human Approval Checklist

- [ ] Medical Staff/Operations xác nhận lại luồng thủ công, nguồn slot, slot khóa và trường hợp hủy confirmed; bổ sung bằng chứng Q02/Q03/Q12.
- [ ] Business Owner chốt phạm vi release và ý nghĩa “rescheduling” (Q01/Q18), bao gồm phần hoãn.
- [ ] Đơn vị chuyên môn có thẩm quyền chốt ý nghĩa ưu tiên y tế, nguồn dữ liệu, thứ tự tiêu chí, đồng hạng và phù hợp chuyên khoa/bác sĩ (Q04/Q06/Q07).
- [ ] Operations chốt tham gia/rời danh sách, mốc thời gian chờ, response window, timezone, hết hạn, tranh slot và fallback (Q05/Q08–Q10/Q15/Q19/Q22).
- [ ] Business Owner + privacy chốt actor/quyền, dữ liệu/consent, bên nhận và kênh thông báo, lỗi liên lạc, lịch sử (Q11/Q13/Q14/Q20/Q21).
- [ ] Owner + Delivery/QA giải quyết hoặc ghi ngoại lệ rõ cho các conflict và gap ảnh hưởng compatibility (Q16).
- [ ] Owner/Operations chốt outcome, baseline/target hoặc cách xác lập chúng (Q17); không điền số giả định.
- [ ] Mỗi BR-* được quyết định có owner, ngày, nguồn, scope và status; mọi Q cần cho MVP có answer/decision hoặc được hoãn minh thị.
- [ ] Kiểm lại phần A: Confirmed chỉ là hiện trạng; các Observed/Gap không tự thành policy mới.
- [ ] Chỉ sau checkpoint, dùng BR-* CONFIRMED làm ràng buộc cứng cho User Stories/Acceptance Criteria; BR-* còn OPEN/PROPOSED phải được gắn `[DEPENDS ON OPEN RULE]` hoặc nằm ngoài scope đã duyệt.

| Thông tin phê duyệt | Giá trị |
| --- | --- |
| Business Owner/người có thẩm quyền | [CẦN XÁC NHẬN] |
| Đại diện Medical Staff, Operations, chuyên môn, privacy | [CẦN XÁC NHẬN] |
| Ngày, phiên bản, bằng chứng quyết định | [CẦN XÁC NHẬN] |
| BR-* CONFIRMED | Chưa có |
| BR-* REJECTED hoặc hoãn | Chưa có |
| Q còn OPEN và tác động MVP | Q01–Q22; chưa chốt MVP |

**Kết luận:** Đây là bản làm việc để Human ra quyết định; không tạo API, schema, component, code, story hoặc AC trong tài liệu này.
