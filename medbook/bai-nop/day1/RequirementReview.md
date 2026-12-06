# Requirement Review Report

## Phạm vi đối chiếu

Báo cáo đối chiếu toàn bộ Requirement Package:

- [BusinessProblem.md](BusinessProblem.md)
- [BusinessRules.md](BusinessRules.md)
- [UserStories.md](UserStories.md)
- [AcceptanceCriteria.md](AcceptanceCriteria.md)

Hiện trạng hệ thống được đối chiếu gồm 6 bảng PostgreSQL hiện có: `patients`, `users`, `specializations`, `doctors`, `slots`, `appointments`; cùng các nhóm API hiện có dưới `/api` cho xác thực, tra cứu bác sĩ/slot, quản lý slot và quản lý appointment.

## Requirement Review Findings

| ID | Loại vấn đề | Mô tả | Mức độ ảnh hưởng (High/Medium/Low) | Đề xuất xử lý | Human cần quyết định (□) |
| --- | --- | --- | --- | --- | --- |
| RR-M-001 | Missing | Requirement Package yêu cầu danh sách chờ, offer và trạng thái `pending`/`Accepted`/`Declined`/`Expired`, nhưng 6 bảng hiện tại không có dữ liệu cho mục danh sách chờ, offer hoặc lịch sử phản hồi. | High | Bổ sung đặc tả nghiệp vụ cho các đối tượng, thuộc tính, vòng đời, quan hệ với Patient/Slot/Appointment và quy tắc lưu lịch sử. | □ Có — Chủ sở hữu nghiệp vụ xác nhận vòng đời và dữ liệu bắt buộc. |
| RR-M-002 | Missing | Các User Stories và Acceptance Criteria yêu cầu ghi danh, xem, rút tên, tạo offer, phản hồi offer, hết hạn, can thiệp Staff và thông báo; hiện không có API `/api` tương ứng. | High | Lập danh mục capability/API nghiệp vụ cần có, actor được phép gọi và kết quả mong đợi; không xem đây là phần mở rộng ngầm của API appointment hiện tại. | □ Có — Xác nhận phạm vi API của release. |
| RR-C-003 | Conflicting | `Accepted` được mô tả là kết quả lấp đầy slot, trong khi rule hiện hành `HT-BR-06`/`HT-BR-10` yêu cầu appointment bắt đầu ở `booked` và Staff mới chuyển sang `confirmed`. Acceptance Criteria vẫn đánh dấu cách chuyển `Accepted` thành appointment là `[Open Question]`. | High | Chốt một quy trình duy nhất: `Accepted` tạo appointment `booked` để Staff xác nhận, hoặc `Accepted` xác nhận trực tiếp; cập nhật lại story/AC/rule cho nhất quán. | □ Có — Business Owner và Staff Lead. |
| RR-C-004 | Conflicting | Slot hiện chỉ có trạng thái `available` hoặc `booked`. Khi offer đang `pending`, chưa có quy tắc xác định slot có còn được đặt thông thường hay phải được giữ cho bệnh nhân đang nhận offer. | High | Chốt chính sách giữ slot trong 15 phút: khóa cơ hội đặt, cho phép đặt cạnh tranh, hoặc cơ chế nghiệp vụ khác; đồng thời định nghĩa kết quả khi slot bị chiếm. | □ Có — Business Owner. |
| RR-A-005 | Ambiguous | Chưa xác định đầy đủ sự kiện làm slot “trở nên khả dụng”: hủy appointment `booked`, hủy `confirmed`, Staff mở lại slot, tạo slot mới, hay nhiều sự kiện khác. | High | Liệt kê rõ từng trigger và điều kiện có/không khởi động điều phối waiting list. | □ Có — Business Owner và Staff Lead. |
| RR-A-006 | Ambiguous | Chưa có quy tắc cho slot đã trống nhưng còn quá ít thời gian trước `start_time`; hệ thống vẫn có thể gửi offer 15 phút dù bệnh nhân không thể sử dụng slot. | High | Chốt ngưỡng tối thiểu trước giờ khám, cùng cách xử lý slot không đạt ngưỡng. | □ Có — Bệnh viện quyết định chính sách vận hành. |
| RR-A-007 | Ambiguous | `HT-BR-17` đã chốt thứ tự xếp hạng, nhưng nguồn dữ liệu và người xác định mức ưu tiên y tế chưa được chốt; bảng `patients` hiện không có trường ưu tiên y tế. | High | Chốt nguồn, giá trị hợp lệ, người chịu trách nhiệm cập nhật và thời điểm hiệu lực của mức ưu tiên. | □ Có — Business Owner/Medical Governance. |
| RR-C-008 | Conflicting | `HT-BR-19` chỉ loại trừ xung đột khi gửi offer, còn rule hiện hành cho phép một bệnh nhân có thể đặt các slot chồng nhau với bác sĩ khác. Vì vậy cùng một bệnh nhân có thể vẫn tạo lịch trùng qua luồng đặt lịch thường. | High | Chốt xung đột lịch là quy tắc riêng của waiting list hay áp dụng thống nhất cho mọi luồng đặt lịch; cập nhật `HT-BR-07`/`HT-BR-08` nếu cần. | □ Có — Business Owner. |
| RR-M-009 | Missing | User Stories yêu cầu Staff xem và quản lý danh sách chờ, nhưng quyền ghi danh, xem, sửa, rút tên, hủy/thu hồi offer và xem dữ liệu nhạy cảm chưa được đặc tả; `HT-BR-03` hiện chỉ mô tả quyền appointment/slot. | High | Bổ sung ma trận quyền cho Patient/Staff và quy tắc kiểm tra sở hữu dữ liệu. | □ Có — Business Owner và Privacy Owner. |
| RR-M-010 | Missing | Chưa quy định khi không còn bệnh nhân đủ điều kiện: slot giữ `available` hay kết thúc vòng điều phối, ai được biết và có cần Staff xử lý thủ công không. | Medium | Chốt trạng thái kết thúc của phiên điều phối và thông báo khi không tìm được ứng viên. | □ Có — Business Owner. |
| RR-E-011 | Edge Case | Hủy lịch hàng loạt có thể làm nhiều slot trống đồng thời; rule chỉ nói xử lý tuần tự theo slot gần nhất nhưng chưa quy định thứ tự khi nhiều slot có cùng giờ hoặc cùng thời điểm phát sinh. | High | Bổ sung tiêu chí tie-break cho slot và quy tắc xử lý một batch sự kiện hủy. | □ Có — Business Owner. |
| RR-E-012 | Edge Case | Một bệnh nhân từ chối hoặc hết hạn offer ngay khi Staff thu hồi offer, tạm dừng slot hoặc gán slot thủ công; chưa chốt kết quả ưu tiên giữa các thao tác. | High | Định nghĩa trạng thái hợp lệ và thứ tự thắng khi các hành động xảy ra gần như đồng thời. | □ Có — Staff Lead và Business Owner. |
| RR-E-013 | Edge Case | Bệnh nhân phản hồi `Accepted` đúng lúc slot bị bệnh nhân khác đặt hoặc bị Staff chuyển sang `booked`; Acceptance Criteria chỉ ghi `[Open Question]`, chưa có kết quả thống nhất cho offer và slot. | High | Chốt kết quả nghiệp vụ, thông báo cho bệnh nhân và việc chuyển sang ứng viên kế tiếp. | □ Có — Business Owner. |
| RR-E-014 | Edge Case | Slot được hủy/giải phóng sau khi đã gửi offer nhưng trước khi hết 15 phút; chưa quy định có thu hồi offer ngay không và bệnh nhân nhận thông báo nào. | High | Bổ sung chuyển trạng thái offer và thông báo cho sự kiện slot không còn khả dụng. | □ Có — Business Owner. |
| RR-E-015 | Edge Case | Không có quy tắc cho việc bệnh nhân rút khỏi waiting list, bị hủy hồ sơ, bị vô hiệu hóa tài khoản, hoặc đã có appointment khác sau khi được xếp hạng. | Medium | Xác định điều kiện loại ứng viên và thời điểm kiểm tra lại tính đủ điều kiện. | □ Có — Business Owner. |
| RR-N-016 | Missing — Non-functional: Concurrency | Hệ thống hiện có transaction/`FOR UPDATE` và unique index bảo vệ việc đặt cùng một slot trong luồng appointment hiện tại. Luồng offer mới chưa có yêu cầu tương đương cho hai phản hồi `Accepted` đồng thời, timeout đồng thời, hoặc Staff gán thủ công cùng slot. | High | Bổ sung tiêu chí nguyên tử: một slot chỉ có một kết quả thành công; các thao tác cạnh tranh phải trả kết quả nghiệp vụ xác định, không tạo trạng thái lệch. | □ Có — Business Owner xác nhận hành vi; Architect xác nhận tiêu chí kiểm thử. |
| RR-N-017 | Missing — Non-functional: Concurrency | Quy tắc “mỗi bệnh nhân tối đa một offer `pending`” chưa có tiêu chí cho hai slot được xử lý đồng thời cùng chọn một bệnh nhân. | High | Chốt invariant áp dụng trên toàn bộ luồng điều phối và hành vi khi một offer thắng, offer còn lại bị loại. | □ Có — Business Owner. |
| RR-N-018 | Missing — Non-functional: Reliability | `HT-BR-20` yêu cầu thông báo in-app/SMS giả lập nhưng chưa quy định gửi thất bại, gửi trùng, mất kết nối, retry, hoặc thông báo có được xem là điều kiện thành công của nghiệp vụ hay không. | High | Định nghĩa trạng thái gửi, số lần thử, xử lý thất bại và việc nghiệp vụ có tiếp tục khi thông báo chưa gửi được. | □ Có — Business Owner và Operations Owner. |
| RR-N-019 | Missing — Non-functional: Reliability | Chưa có yêu cầu về khởi động lại hệ thống/worker trong lúc đang chờ 15 phút; nguy cơ offer không hết hạn hoặc hết hạn nhiều lần. | High | Chốt yêu cầu khôi phục timer, không xử lý trùng, và bảo toàn trạng thái offer sau restart hoặc database outage. | □ Có — Operations Owner. |
| RR-N-020 | Missing — Non-functional: Privacy | Thông báo SMS/in-app và màn hình Staff có thể chứa thông tin bệnh nhân, bác sĩ, slot và trạng thái lịch; chưa quy định dữ liệu tối thiểu, quyền xem, hoặc nội dung không được tiết lộ. | High | Chốt phân loại dữ liệu, nguyên tắc tối thiểu hóa nội dung thông báo, quyền truy cập và yêu cầu che/mã hóa thông tin nhạy cảm. | □ Có — Privacy Owner và bệnh viện. |
| RR-N-021 | Missing — Non-functional: Auditability | Staff được phép hủy/thu hồi offer, tạm dừng điều phối và gán thủ công với lý do, nhưng chưa quy định ai thực hiện, thời điểm, dữ liệu trước/sau và khả năng truy xuất lịch sử. | Medium | Bổ sung yêu cầu audit cho mọi can thiệp và thời hạn lưu giữ lịch sử. | □ Có — Business Owner và Compliance Owner. |
| RR-N-022 | Missing — Non-functional: Time & Localization | Thời hạn 15 phút đã được chốt theo thời điểm tạo/gửi offer, nhưng chưa chốt múi giờ nghiệp vụ, đồng hồ chuẩn, và cách hiển thị deadline cho Patient/Staff. | Medium | Chốt quy ước thời gian thống nhất và cách xử lý sai lệch đồng hồ hoặc daylight saving nếu có. | □ Có — Business Owner. |
| RR-A-023 | Ambiguous | Rule chọn slot gần nhất chưa nói rõ “gần nhất” theo ngày/giờ bắt đầu, theo thời điểm slot được giải phóng, hay có xét bác sĩ/chuyên khoa trước không. | Medium | Viết lại tiêu chí sắp thứ tự slot bằng trường và thứ tự ưu tiên cụ thể. | □ Có — Business Owner. |
| RR-M-024 | Missing | Chưa có chỉ tiêu đo thành công: thời gian từ lúc slot trống đến offer đầu tiên, tỷ lệ lấp đầy, tỷ lệ phản hồi, tỷ lệ gửi thông báo thành công và số lần Staff can thiệp. | Medium | Bổ sung measurable outcomes và ngưỡng chấp nhận cho vận hành sau phát hành. | □ Có — Business Owner và Operations Owner. |

## Kết luận ưu tiên sau cập nhật

Các vấn đề dưới đây vẫn cần chốt trước khi chuyển sang thiết kế chi tiết hoặc triển khai:

1. Quyền Patient/Staff, vòng đời mục waiting list và nguồn dữ liệu ưu tiên y tế.
2. Các quy tắc còn thiếu về slot sát giờ khám, tie-break khi nhiều slot cùng thời điểm và trường hợp không còn ứng viên.
3. Reliability của thông báo, khôi phục timeout sau restart/database outage và chống gửi trùng.
4. Privacy, audit, thời hạn lưu giữ dữ liệu và các chỉ tiêu đo thành công.

Các vấn đề về trạng thái `Accepted`, giữ slot 15 phút, trigger điều phối và xử lý cạnh tranh đã được đánh dấu `Resolved` trong bảng trên.

## Trạng thái giải quyết sau Human Decision

| ID | Trạng thái | Quyết định đã áp dụng | Ghi chú |
| --- | --- | --- | --- |
| RR-C-003 | **Resolved** | `Accepted` tạo appointment `booked`; Staff vẫn là bên duy nhất xác nhận sang `confirmed`. | Được ghi nhận thành `HT-BR-22`. |
| RR-C-004 | **Resolved** | Slot được tạm khóa trong thời gian offer `pending`; sau `Declined`/`Expired`, nếu hết danh sách chờ thì slot mở lại `available`. | Được ghi nhận thành `HT-BR-23`. |
| RR-A-005 | **Resolved** | Trigger gồm appointment bị hủy chuyển `cancelled` làm giải phóng slot và Staff mở lại slot sang `available`. | Được ghi nhận thành `HT-BR-25`. |
| RR-E-012 | **Resolved** | Áp dụng first-commit-wins giữa phản hồi, timeout và thao tác Staff; thao tác đến sau bị từ chối rõ ràng. | Được ghi nhận thành `HT-BR-24`; các chi tiết thông báo lỗi vẫn thuộc phạm vi Reliability chưa chốt. |
| RR-E-013 | **Resolved** | Khi thao tác cạnh tranh trên cùng slot/offer xảy ra, thao tác hợp lệ commit trước được ghi nhận; thao tác đến sau bị từ chối. | Được ghi nhận thành `HT-BR-24`; không thay thế các quyết định khác về thông báo hoặc audit. |
| RR-N-016 | **Resolved** | Một kết quả hợp lệ đầu tiên được ghi nhận cho các thao tác cạnh tranh trên cùng slot/offer. | Được ghi nhận thành `HT-BR-24`; yêu cầu kiểm thử chi tiết vẫn cần xác định ở Activity 2. |
| RR-N-017 | **Resolved** | Quy tắc first-commit-wins áp dụng khi nhiều slot đồng thời chọn cùng bệnh nhân hoặc cùng offer. | Được ghi nhận thành `HT-BR-24`; không tự bổ sung cơ chế kỹ thuật cụ thể. |

Các phát hiện khác trong bảng review vẫn giữ nguyên trạng thái cần Human quyết định.

