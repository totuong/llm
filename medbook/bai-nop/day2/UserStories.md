# MedBook — User Stories ứng viên

**Chức năng:** Dynamic Appointment Rescheduling & Waiting List Management  
**Trạng thái:** DRAFT — danh mục ứng viên cho Human review, chưa là phạm vi release được duyệt  
**Ngày lập:** 2026-12-03 · **Phiên bản:** 0.1 · **Giai đoạn:** WB-2, Activity 1 — trước Acceptance Criteria

## 1. Căn cứ và nguyên tắc sử dụng

Nguồn vấn đề/mục tiêu là [BusinessProblem.md](BusinessProblem.md), đặc biệt §3 (BP-*), §5 (BG-*), §8 (scope ứng viên) và §12 (Q/C). Nguồn trạng thái rule là [BusinessRules.md](BusinessRules.md), phần A–D; đối chiếu hiện trạng với [02 — Quy tắc nghiệp vụ](context/boi-canh-chung/02-quy-tac-nghiep-vu.md), [05 — API hiện hữu](context/boi-canh-chung/05-api.md) và [yêu cầu waiting list đầu vào](context/yeu-cau-chuc-nang-moi.md). Người yêu cầu gọi hai tài liệu đầu là đã Human review, nhưng bản file đang lưu vẫn ghi **DRAFT**, không có dấu phê duyệt hoặc BR-* mới `CONFIRMED`. Vì vậy tài liệu này không suy ra các quyết định chưa được ghi nhận. Nếu đã có biên bản review ngoài workspace, cần đối chiếu và cập nhật nguồn trước khi duyệt story.

**Phân loại ràng buộc:** Chỉ HT-BR được ghi `Confirmed` về **hành vi hiện trạng** trong [BusinessRules.md §A](BusinessRules.md) được viện dẫn làm constraint tương thích; các ngoại lệ `Observed/Gap` không trở thành luật. Tất cả BR-01–BR-24 mới hiện `OPEN`; story nào phụ thuộc chúng đều gắn chính xác nhãn `[DEPENDS ON OPEN RULE]`, không dùng làm yêu cầu bắt buộc hoặc AC đã duyệt. Actor `Patient` và `Medical Staff` là hai vai trò hiện hữu theo HT-BR-03, nhưng **quyền thực hiện capability mới vẫn OPEN** theo BR-16. Mọi “MVP scope” dưới đây chỉ là đề xuất BA, không phải priority hay scope cuối cùng.

Một story chỉ nêu một outcome nghiệp vụ. Những bước liên quan — tham gia chờ, slot đủ điều kiện, chọn người, đề xuất, phản hồi, hết hạn — được tách thành các story khác nhau. Không có statement nào ấn định API, database, màn hình, kênh gửi tin, thời hạn X, thứ tự ưu tiên hay cách triển khai. Đề xuất AC chi tiết nằm ngoài bước này.

**Ranh giới tạm thời của danh mục:** Chỉ mô tả các capability cốt lõi được nêu trực tiếp trong [yêu cầu thô §Yêu cầu mới](context/yeu-cau-chuc-nang-moi.md) hoặc [BusinessProblem.md §8](BusinessProblem.md), với trạng thái ứng viên. Không có story cho chuyển appointment đang có sang slot khác, actor Doctor/System Administrator, notification đa bên/kênh cụ thể, quy tắc xung đột lịch mới hoặc sửa mọi gap hiện trạng vì các quyết định tương ứng chưa `CONFIRMED`. Việc chưa viết story **không** có nghĩa từ chối nhu cầu; xem §4.

## 2. Stories theo actor

### 2.1. Patient — actor hiện có

**US-01 — Tham gia danh sách chờ** `[DEPENDS ON OPEN RULE]`

- **Actor:** Patient (vai trò hiện có; quyền tham gia waiting list chưa được xác nhận).
- **Statement:** “Là bệnh nhân, tôi muốn tham gia danh sách chờ cho nhu cầu khám của mình, để có cơ hội được xem xét khi có lịch khám phù hợp.”
- **Business value:** Tạo cơ sở để kết nối nhu cầu đang chờ với slot trống; hỗ trợ BG-02/BG-03.
- **Dependency/rule:** HT-BR-03 (actor/quyền hiện hữu, không cấp quyền mới); BR-02, BR-05, BR-16, BR-18 `OPEN`.
- **Assumptions/open questions:** Giả định có thể xác định một nhu cầu chờ hợp lệ, chưa biết ai ghi nhận, có consent không, tham gia/rời khi nào; Q03, Q05, Q14, Q18.
- **Out of scope của story:** Tự xếp ưu tiên y tế, chọn candidate, nhận offer, đặt/đổi lịch, quản lý nhiều nhu cầu chờ theo chính sách chưa duyệt.
- **Đề xuất MVP scope:** Ứng viên nền tảng; chỉ đưa vào MVP sau khi BR-02/16/18 và phạm vi dữ liệu được Human xác nhận.

**US-02 — Xem đề xuất lịch** `[DEPENDS ON OPEN RULE]`

- **Actor:** Patient (vai trò hiện có; quyền xem offer mới chưa được xác nhận).
- **Statement:** “Là bệnh nhân, tôi muốn xem đề xuất lịch khám dành cho mình, để quyết định có nhận cơ hội khám đó hay không.”
- **Business value:** Patient có thông tin để phản hồi; hỗ trợ BG-03.
- **Dependency/rule:** HT-BR-03/11 chỉ xác nhận quyền với appointment hiện hữu, **không** tự mở quyền offer; BR-09, BR-10, BR-16, BR-17/18 `OPEN`.
- **Assumptions/open questions:** Đề xuất có trạng thái và thông tin đủ để quyết định; “nhận/xem” không hàm ý SMS/email hay thông báo tự động. Cần Q08, Q11, Q13, Q14, Q19.
- **Out of scope của story:** Phát sinh offer, gửi qua một kênh cụ thể, chấp nhận/từ chối, đặt lịch, xem offer của người khác.
- **Đề xuất MVP scope:** Ứng viên cần thiết cho phản hồi; kênh tiếp cận và dữ liệu hiển thị chờ quyết định, không mặc định thuộc MVP.

**US-03 — Chấp nhận đề xuất lịch** `[DEPENDS ON OPEN RULE]`

- **Actor:** Patient (vai trò hiện có; quyền accept offer mới chưa được xác nhận).
- **Statement:** “Là bệnh nhân, tôi muốn chấp nhận một đề xuất lịch khám dành cho mình, để có cơ hội nhận lịch khám phù hợp.”
- **Business value:** Chuyển cơ hội đang chờ thành ý định nhận lịch; hỗ trợ BG-02/BG-03.
- **Dependency/rule:** HT-BR-05–07 là constraint nếu kết quả dẫn đến booking; BR-09–11, BR-14/15/16/19/20 `OPEN`.
- **Assumptions/open questions:** Chưa quyết định accept là ghi nhận ý định, giữ slot hay đặt lịch thành công; slot có thể đổi trạng thái, patient có thể có lịch cũ. Cần Q01, Q07–Q09, Q12, Q15, Q19.
- **Out of scope của story:** Tự xác nhận lịch thay staff, tự hủy/chuyển lịch cũ, bảo đảm slot bất kể trạng thái, xử lý mọi xung đột trong một story.
- **Đề xuất MVP scope:** Ứng viên trọng tâm; chỉ chọn sau khi Human chốt ý nghĩa accept và cách bảo vệ invariant hiện hữu.

**US-04 — Từ chối đề xuất lịch** `[DEPENDS ON OPEN RULE]`

- **Actor:** Patient (vai trò hiện có; quyền decline offer mới chưa được xác nhận).
- **Statement:** “Là bệnh nhân, tôi muốn từ chối một đề xuất lịch khám dành cho mình, để không bị xem là đã nhận lịch không phù hợp.”
- **Business value:** Tôn trọng lựa chọn patient và giúp quá trình điều phối có thông tin phản hồi; hỗ trợ BG-03/BG-01.
- **Dependency/rule:** BR-09, BR-10, BR-12, BR-16, BR-20 `OPEN`; HT-BR-03 chỉ xác nhận actor hiện hữu.
- **Assumptions/open questions:** Chưa biết declined có giữ người trong danh sách chờ không hoặc phản hồi muộn có hiệu lực không; Q08, Q10, Q19.
- **Out of scope của story:** Tự chọn người tiếp theo, tự xóa patient khỏi danh sách chờ, thay đổi appointment hiện có.
- **Đề xuất MVP scope:** Ứng viên trọng tâm cho vòng phản hồi; chưa chốt khi BR-12 chưa `CONFIRMED`.

### 2.2. Medical Staff — actor hiện có

**US-05 — Theo dõi danh sách chờ** `[DEPENDS ON OPEN RULE]`

- **Actor:** Medical Staff (vai trò `staff` hiện có; quyền xem danh sách chờ chưa được xác nhận).
- **Statement:** “Là nhân viên y tế, tôi muốn theo dõi các nhu cầu khám đang chờ, để biết những trường hợp cần điều phối.”
- **Business value:** Giảm việc dò tìm thủ công, hỗ trợ BG-01/BG-05 (BG-05 cũng đang là đề xuất).
- **Dependency/rule:** HT-BR-03/11 cho quyền xem appointment hiện hữu, không cấp quyền xem waiting list; BR-02, BR-16, BR-18, BR-21 `OPEN`.
- **Assumptions/open questions:** Danh sách chờ có owner và phạm vi dữ liệu được phép thấy; Q03, Q05, Q13, Q14, Q21.
- **Out of scope của story:** Chấm mức ưu tiên, chọn candidate, gửi offer, can thiệp vào lịch của patient.
- **Đề xuất MVP scope:** Ứng viên hỗ trợ vận hành; xác nhận có cần staff theo dõi trong MVP hay chỉ xử lý ngoại lệ.

**US-06 — Xem xét slot mới khả dụng để điều phối** `[DEPENDS ON OPEN RULE]`

- **Actor:** Medical Staff (vai trò `staff` hiện có; quyền điều phối waiting list chưa được xác nhận).
- **Statement:** “Là nhân viên y tế, tôi muốn biết slot vừa trở nên khả dụng có cần được điều phối cho danh sách chờ hay không, để không bỏ lỡ cơ hội khám hợp lệ.”
- **Business value:** Nối nguồn slot trống với nhu cầu chờ; hỗ trợ BG-01/BG-02.
- **Dependency/rule:** HT-BR-05/07/09/14–16 xác nhận trạng thái slot, hủy và slot bị khóa; BR-01, BR-15/16/19/24 `OPEN`.
- **Assumptions/open questions:** Slot available không tự động đủ điều kiện; chưa biết hủy confirmed, mở khóa, slot mới hoặc giờ gần bắt đầu có kích hoạt hay không. Cần Q02, Q09, Q15, Q18.
- **Out of scope của story:** Chọn patient, mời patient, chặn mọi đặt lịch khác, xử lý biến động lịch bác sĩ hàng loạt.
- **Đề xuất MVP scope:** Ứng viên nền tảng; nguồn trigger cụ thể phải được Operations/Owner chốt.

**US-07 — Xác định ứng viên phù hợp** `[DEPENDS ON OPEN RULE]`

- **Actor:** Medical Staff (vai trò `staff` hiện có; đây là outcome phục vụ điều phối, không mặc định staff tự ra quyết định lâm sàng).
- **Statement:** “Là nhân viên y tế, tôi muốn xác định người chờ phù hợp với một slot đủ điều kiện, để ưu tiên cơ hội khám theo chính sách đã được duyệt.”
- **Business value:** Giảm dò tìm từng người, tăng tính nhất quán và phù hợp; hỗ trợ BG-01/BG-04.
- **Dependency/rule:** HT-BR-07/13 là giới hạn và dữ liệu hiện hữu, **không** là chính sách matching; BR-03–08, BR-14/16/18 `OPEN`.
- **Assumptions/open questions:** Ưu tiên y tế, thời gian chờ, phù hợp chuyên khoa/bác sĩ, đồng hạng, dữ liệu thiếu, nhiều slot còn chưa được chốt. Cần Q04–Q07, Q09, Q14.
- **Out of scope của story:** Gửi offer, đặt/đổi lịch, tạo mức ưu tiên y tế, xử lý decline/timeout.
- **Đề xuất MVP scope:** Ứng viên trọng tâm nhưng **không đủ điều kiện trở thành Must Have/AC bắt buộc** trước khi đơn vị chuyên môn xác nhận chính sách.

**US-08 — Theo dõi đề xuất đang chờ phản hồi** `[DEPENDS ON OPEN RULE]`

- **Actor:** Medical Staff (vai trò `staff` hiện có; quyền xem offer chưa được xác nhận).
- **Statement:** “Là nhân viên y tế, tôi muốn theo dõi các đề xuất lịch còn chờ phản hồi, để biết trường hợp nào cần được điều phối tiếp.”
- **Business value:** Giảm bỏ sót cơ hội khám đang chờ quyết định; hỗ trợ BG-01.
- **Dependency/rule:** BR-09/10, BR-16/18/21 `OPEN`; HT-BR-11 chỉ áp dụng cho appointment hiện hữu.
- **Assumptions/open questions:** Trạng thái offer và phạm vi staff được xem chưa định nghĩa; Q08, Q10, Q13, Q14, Q21.
- **Out of scope của story:** Tự hết hạn, tự chọn người tiếp theo, gửi thông báo hay thay đổi trạng thái appointment.
- **Đề xuất MVP scope:** Ứng viên vận hành; chỉ đưa vào nếu Human xác nhận cần theo dõi offer trong MVP.

**US-09 — Xử lý đề xuất quá hạn** `[DEPENDS ON OPEN RULE]`

- **Actor:** Medical Staff (vai trò `staff` hiện có; phát biểu về outcome cần kiểm soát, không quyết định tự động hay thủ công).
- **Statement:** “Là nhân viên y tế, tôi muốn đề xuất không được phản hồi trong thời hạn được xử lý, để slot có thể tiếp tục được xem xét cho người chờ khác.”
- **Business value:** Tránh mắc kẹt slot vì không phản hồi; hỗ trợ BG-01/BG-02.
- **Dependency/rule:** BR-09/10/13, BR-15/19/20/22 `OPEN`; HT-BR-05/07 chỉ bảo vệ booking hiện hữu.
- **Assumptions/open questions:** X phút, thời điểm tính, timezone, offer muộn, gián đoạn/restart và trạng thái slot còn mở; Q08–Q10, Q15, Q19, Q22.
- **Out of scope của story:** Ấn định X, gửi nhắc qua kênh cụ thể, chọn candidate tiếp theo, kết luận patient từ chối.
- **Đề xuất MVP scope:** Ứng viên trọng tâm nếu có offer theo thời hạn; chỉ chốt sau BR-10/13/19.

**US-10 — Điều phối tiếp sau đề xuất không thành** `[DEPENDS ON OPEN RULE]`

- **Actor:** Medical Staff (vai trò `staff` hiện có; quyền can thiệp và cách tự động hóa chưa xác nhận).
- **Statement:** “Là nhân viên y tế, tôi muốn cơ hội khám chưa được nhận được tiếp tục xem xét cho người chờ khác, để tăng khả năng lấp slot hợp lệ.”
- **Business value:** Giảm thời gian gọi từng người và hạn chế bỏ trống slot; hỗ trợ BG-01/BG-02.
- **Dependency/rule:** HT-BR-05/07/16 là giới hạn khả dụng; BR-07–09, BR-12/13/15/16/20/22 `OPEN`.
- **Assumptions/open questions:** Chưa biết decline, timeout, lỗi liên lạc hoặc hết candidate dẫn đến chuyển tiếp hay dừng; chưa biết staff phải phê duyệt từng bước. Cần Q06, Q09/Q10, Q13, Q19/Q20/Q22.
- **Out of scope của story:** Tự đặt lịch thay patient, quyết định ưu tiên y tế, thông báo các bên, xử lý đổi lịch hiện hữu.
- **Đề xuất MVP scope:** Ứng viên theo sau US-04/US-09; chưa xác nhận có mặt trong MVP.

**Lưu ý về “gửi đề xuất”:** [Yêu cầu thô](context/yeu-cau-chuc-nang-moi.md) có capability gửi đề xuất, nhưng BR-09/17 chưa xác định offer hình thành/được chuyển tới patient bằng kênh nào, quyền ai, khi nào được coi là “đã nhận”. US-02 chỉ bao phủ việc **xem** đề xuất dành cho mình; US-07 chỉ bao phủ **chọn candidate**. Khoảng nối hai story này được ghi ở §4/Q-US-01, **không giả định đã có một story gửi thông báo hoặc một cơ chế phân phối đã được duyệt**.

## 3. Traceability sơ bộ

`HT-API-*` dưới đây là năng lực **hiện có để tham chiếu**, không phải API cho story mới. “Gap” chỉ rõ phần chưa tồn tại/chưa chứng minh. BR-* đều `OPEN` như [BusinessRules.md §B/D](BusinessRules.md); cột BR không phải danh sách luật đã phê duyệt.

| US | BP/BG | BR-* phụ thuộc (`OPEN`) và HT-BR hiện hữu | Current capability/API hoặc gap |
| --- | --- | --- | --- |
| US-01 | BP-01/02/03 → BG-02/03 | BR-02/05/16/18; HT-BR-03 | HT-API-04 định danh demo, HT-API-13 xem lịch của mình; **gap:** không có waiting list/điểm tham gia. [05](context/boi-canh-chung/05-api.md), [04](context/boi-canh-chung/04-du-lieu.md) |
| US-02 | BP-01/02 → BG-03 | BR-09/10/16/17/18; HT-BR-03/11 | HT-API-13 chỉ là appointment; **gap:** chưa có offer/view/notification. [05](context/boi-canh-chung/05-api.md), [06](context/boi-canh-chung/06-thanh-phan-va-luong.md) |
| US-03 | BP-01/04 → BG-02/03 | BR-09–11/14–16/19/20; HT-BR-05–07 | HT-API-12 đặt slot available; **gap:** accept offer và xử lý lịch cũ/xung đột. [05](context/boi-canh-chung/05-api.md), [08](context/boi-canh-chung/08-khoang-trong.md) |
| US-04 | BP-02 → BG-01/03 | BR-09/10/12/16/20; HT-BR-03 | **Gap:** không có decline/offer lifecycle. [06](context/boi-canh-chung/06-thanh-phan-va-luong.md) |
| US-05 | BP-02/05 → BG-01/05 (BG-05 đề xuất) | BR-02/16/18/21; HT-BR-03/11 | HT-API-14 staff xem appointment, không xem waiting list; **gap:** danh sách chờ/quyền xem. [05](context/boi-canh-chung/05-api.md) |
| US-06 | BP-01/04 → BG-01/02 | BR-01/15/16/19/24; HT-BR-05/07/09/14–16 | HT-API-09/10/11 staff xem/tạo/sửa slot; HT-API-16 hủy trả slot; **gap:** xác định trigger điều phối. [05](context/boi-canh-chung/05-api.md) |
| US-07 | BP-01/03/04 → BG-01/04 | BR-03–08/14/16/18; HT-BR-07/13 | HT-API-06 bác sĩ/chuyên khoa; **gap:** dữ liệu ưu tiên/thời gian chờ và matching. [04](context/boi-canh-chung/04-du-lieu.md), [05](context/boi-canh-chung/05-api.md) |
| US-08 | BP-02/05 → BG-01/05 (BG-05 đề xuất) | BR-09/10/16/18/21; HT-BR-11 | HT-API-14 xem appointment; **gap:** theo dõi offer. [05](context/boi-canh-chung/05-api.md) |
| US-09 | BP-01/02 → BG-01/02 | BR-09/10/13/15/19/20/22; HT-BR-05/07 | **Gap:** response deadline/timeout và vận hành khi gián đoạn. [BusinessRules §B](BusinessRules.md), [06](context/boi-canh-chung/06-thanh-phan-va-luong.md) |
| US-10 | BP-01/02 → BG-01/02 | BR-07–09/12/13/15/16/20/22; HT-BR-05/07/16 | HT-API-12 là booking trực tiếp, không chuyển candidate; **gap:** điều phối tiếp sau offer không thành. [05](context/boi-canh-chung/05-api.md) |

**Nguồn mã và evidence chi tiết:** [BusinessProblem §13](BusinessProblem.md) E02–E12; [BusinessRules §A–C](BusinessRules.md). Cơ chế hủy/đặt hiện có ở [appointmentService](src/services/appointmentService.js), giới hạn dữ liệu ở [migrate](src/db/migrate.js), điều chỉnh slot ở [slotService](src/services/slotService.js). Không xem các API cũ là bằng chứng feature waiting list đã tồn tại.

## 4. Chưa tạo story: phạm vi và câu hỏi mở

Các mục này **không có US-ID** để tránh biến capability chưa được Human quyết định thành backlog. Q-US-* chỉ là câu hỏi kiểm soát story; liên kết tới Q trong [BusinessRules §C](BusinessRules.md) và [BusinessProblem §12](BusinessProblem.md).

| Mã | Capability/actor chưa đưa vào | Vì sao chưa tạo story | Quyết định cần có |
| --- | --- | --- | --- |
| Q-US-01 | Hình thành/chuyển offer từ candidate tới patient, bao gồm notification | Yêu cầu thô nêu “gửi đề xuất”, nhưng BR-09/17 `OPEN`; chưa rõ offer được xem là đã chuyển/đã nhận lúc nào và ai/kênh nào chịu trách nhiệm. | Q08, Q11, Q13, Q14, Q20; sau đó quyết định tách story business “đề xuất cơ hội khám” khỏi story notification nếu cần. |
| Q-US-02 | Xử lý xung đột lịch patient/slot như một capability độc lập | BR-14/15/20 `OPEN`; HT-GAP-03 chứng minh chưa chống patient overlap; không được gán chính sách chặn/cho phép. | Q07, Q09, Q12, Q16, Q19; nếu được duyệt mới quyết định story riêng hay ràng buộc cho US-03/07. |
| Q-US-03 | Đổi appointment hiện hữu sang slot khác | Tên chức năng/workbook không chứng minh workflow hiện có hoặc scope release; BR-23/24 `OPEN`. | Q01, Q12, Q18; Human chốt in/out và actor có quyền. |
| Q-US-04 | Doctor và System Administrator làm actor | HT-BR-03 chỉ có patient/staff; BR-16 `OPEN`; Doctor/Admin hiện là stakeholder/actor proposed, không có login/quyền xác nhận. | Q13; nếu cần role mới, xác nhận permission/phạm vi trước story. |
| Q-US-05 | Gửi thông báo cho bác sĩ hoặc qua SMS/email/kênh khác | Workbook và code mâu thuẫn; BR-17/18/24 `OPEN`; không có notification service hiện hữu. | Q11, Q14, Q18, Q20; không tự chọn kênh hoặc bên nhận. |
| Q-US-06 | Sửa toàn bộ gap hiện trạng, audit pháp lý, production auth/triển khai thật | Không nằm trong scope release đã duyệt; BR-21/24 và BP §9/§10 còn mở. | Q16–Q18, Q21; chỉ tạo story nếu Human mở rộng scope. |

## 5. Kiểm tra trùng lặp, ranh giới và khả năng tách

| Cặp/nhóm | Nhận định | Hành động review |
| --- | --- | --- |
| US-01 ↔ US-05 | Cùng danh sách chờ nhưng US-01 là patient tham gia, US-05 là staff theo dõi; không trùng outcome. | Giữ tách; xác nhận quyền hai actor (BR-02/16). |
| US-02 ↔ Q-US-01 | Xem offer không đồng nghĩa phát hành/chuyển offer hay gửi notification; có **gap nối luồng**. | Human chốt lifecycle/kênh, sau đó bổ sung hoặc loại capability phát hành; không nhét vào US-02. |
| US-03 ↔ US-04 | Hai quyết định đối nghịch của patient; outcome và hậu quả khác. | Giữ tách; làm rõ phản hồi muộn/lặp và ý nghĩa accept. |
| US-05 ↔ US-08 | Theo dõi người đang chờ khác theo dõi offer còn mở; dữ liệu và quyết định vận hành khác. | Giữ tách; xem có cần cả hai trong MVP. |
| US-06 ↔ US-07 | Slot đủ điều kiện khác candidate phù hợp; gộp sẽ che chính sách trigger và matching đang mở. | Giữ tách; Q02/Q04–Q07. |
| US-09 ↔ US-10 | Hết hạn offer khác điều phối người tiếp theo; decline cũng có thể dẫn tới US-10. | Giữ tách; Q08/Q10; không gộp timeout + matching + offer. |
| US-03 ↔ Q-US-02/Q-US-03 | Accept có thể cần kiểm tra xung đột/lịch cũ, nhưng chưa xác định có là một story đổi lịch riêng hay ràng buộc. | Không âm thầm mở rộng US-03; chờ BR-11/14/23. |

Chưa có story nào được tuyên bố “phát triển và kiểm thử độc lập ngay bây giờ”: tách mục tiêu giúp kiểm chứng riêng *sau khi* tiền điều kiện và rule OPEN được chốt. Mọi tiêu chí kiểm thử chi tiết thuộc bước Acceptance Criteria.

## 6. Ba story đề xuất cho vòng Acceptance Criteria tiếp theo

**Cập nhật lựa chọn (theo ủy quyền người dùng, 2026-12-03):** Chọn US-06, US-07, US-03 làm ba story trọng tâm để chuẩn bị AC. Đây là lựa chọn story, **không** xác nhận BR-* mới hay cho phép viết AC như đã được phê duyệt. US-01/02 và khoảng trống candidate→offer→patient vẫn là dependency của luồng.

Đây là **đề cử BA, không phải priority cuối cùng hoặc ủy quyền viết AC ngay**. Chọn theo chuỗi phụ thuộc giúp phơi lộ quyết định nghiệp vụ quan trọng; trước khi viết AC bắt buộc, Human phải xác nhận rule liên quan và story thuộc MVP.

| Đề cử | Vì sao quan trọng | Quyết định tối thiểu trước AC |
| --- | --- | --- |
| US-06 — Slot mới khả dụng để điều phối | Xác định đúng điểm bắt đầu của bài toán BP-01; tránh coi mọi slot `available` đều có thể mời. | BR-01/15/19/24; Q02/Q15/Q18. |
| US-07 — Xác định ứng viên phù hợp | Là phần lõi của nhu cầu business và BP-03; hiện thiếu dữ liệu/chính sách ưu tiên. | BR-03–08/14/18; Q04–Q07/Q14. |
| US-03 — Chấp nhận đề xuất | Là điểm patient biến cơ hội thành kết quả có giá trị; bộc lộ tranh slot, lịch cũ, xung đột. | BR-09–11/14/15/20; Q01/Q07–Q09/Q12/Q19. |

US-01, US-02 và capability Q-US-01 là **tiền đề luồng cần giải quyết** để ba đề cử có ngữ cảnh end-to-end; việc không nằm trong bộ ba này không có nghĩa ít quan trọng hơn hoặc bị loại khỏi MVP. Nếu Human muốn ba story đầu để viết AC theo giá trị/thứ tự khác, cần ghi quyết định thay thế, không tự đổi priority.

## 7. Human Approval Checklist

- [ ] Business Owner xác nhận tài liệu nguồn đã được review và ghi bằng chứng phê duyệt; xử lý việc [BusinessProblem.md](BusinessProblem.md) và [BusinessRules.md](BusinessRules.md) còn ghi DRAFT.
- [ ] Medical Staff/Owner xác nhận Patient/Medical Staff là actor phù hợp cho từng capability mới; HT-BR-03 không được hiểu là đã cấp quyền waiting list/offer.
- [ ] Chốt BR-* cần cho MVP và các Q liên quan trong [BusinessRules.md](BusinessRules.md); các story còn `[DEPENDS ON OPEN RULE]` không thành Must Have/AC bắt buộc.
- [ ] Xác nhận mỗi statement chỉ có một outcome; không gộp matching, offer, notification và booking vào một story.
- [ ] Quyết định gap Q-US-01 về hình thành/chuyển offer; không coi US-02 là cơ chế gửi đề xuất đã có.
- [ ] Quyết định Q-US-02 về xung đột và Q-US-03 về rescheduling trước khi bổ sung story hoặc mở rộng US-03.
- [ ] Quyết định Doctor/System Administrator chỉ là stakeholder hay actor có quyền; chưa tạo story cho họ khi BR-16 chưa `CONFIRMED`.
- [ ] Quyết định bên nhận/kênh thông báo; không lấy workbook hoặc toast cục bộ làm bằng chứng notification đã tồn tại.
- [ ] Duyệt/điều chỉnh danh sách ứng viên MVP ở từng story, không chốt priority cuối cùng bằng tài liệu này.
- [ ] Chọn đúng **03 story** cho vòng Acceptance Criteria; xem xét US-06/07/03 và ghi lý do nếu thay đổi.
- [ ] Ghi người duyệt, ngày, scope được duyệt, BR-* `CONFIRMED` và các US được chọn; phần chưa quyết định tiếp tục OPEN.

| Thông tin phê duyệt | Giá trị hiện tại |
| --- | --- |
| Business Owner/đại diện Staff/đơn vị chuyên môn | [CẦN XÁC NHẬN] |
| Ngày, tài liệu/biên bản review nguồn | [CẦN XÁC NHẬN] |
| BR-* mới `CONFIRMED` | Chưa có trong [BusinessRules.md](BusinessRules.md) |
| US-ID được Human chọn vào MVP | [CẦN XÁC NHẬN] |
| Ba US-ID được chọn để chuẩn bị AC | US-06/07/03 — theo ủy quyền người dùng, 2026-12-03; rule vẫn OPEN |
| Q/BR còn mở và người phụ trách | [CẦN XÁC NHẬN] |

**Kết luận:** Tài liệu là bản User Stories ứng viên có traceability để Human chọn và làm rõ; không chứa Acceptance Criteria hoặc quyết định mới về quyền, notification, clinical priority hay rescheduling.
