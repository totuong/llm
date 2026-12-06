# Acceptance Criteria — Dynamic Appointment Rescheduling & Waiting List Management

## User Stories được chọn

Ba User Stories cốt lõi của luồng end-to-end:

1. **WL-Y-06** — System tạo và gửi offer cho bệnh nhân phù hợp.
2. **WL-P-05** — Patient chấp nhận hoặc từ chối offer.
3. **WL-Y-07** — System hết hạn offer không có phản hồi và chuyển lượt.

Các tiêu chí dưới đây dùng những rule đã xác nhận trong [BusinessRules.md](BusinessRules.md), đặc biệt là `HT-BR-17` đến `HT-BR-20`. Những điểm chưa được quyết định được ghi rõ `[Open Question]`.

## WL-Y-06 — System tạo và gửi offer cho bệnh nhân phù hợp

| AC ID | Loại tình huống | Given | When | Then |
| --- | --- | --- | --- | --- |
| AC-Y06-01 | Happy Path | Có một slot trống và có bệnh nhân phù hợp; bệnh nhân không có lịch `booked` hoặc `confirmed` trùng giờ; bệnh nhân không có offer `pending` khác. | System xử lý slot theo thứ tự slot có giờ khám gần nhất và chọn ứng viên theo thứ tự ưu tiên y tế, bác sĩ/chuyên khoa, rồi `created_at`. | System tạo và gửi một offer cho bệnh nhân phù hợp; offer ở trạng thái `pending`, có thời hạn 15 phút kể từ thời điểm tạo và gửi, và bệnh nhân nhận thông báo kèm thời hạn. |
| AC-Y06-02 | Alternative Flow — Bệnh nhân từ chối offer | Có một offer đang `pending` được gửi cho bệnh nhân phù hợp. | Bệnh nhân phản hồi `Declined` trong thời hạn 15 phút. | System ghi nhận offer bị từ chối và chuyển lượt xét cho bệnh nhân kế tiếp theo thứ tự đã xác nhận. |
| AC-Y06-03 | Exception — Dữ liệu không hợp lệ / lỗi trạng thái | Yêu cầu tạo offer chứa phản hồi không thuộc `Accepted` hoặc `Declined`, hoặc offer/slot không ở trạng thái cho phép xử lý. | System nhận dữ liệu hoặc thao tác đó. | System từ chối thao tác; không coi dữ liệu là phản hồi hợp lệ và không tạo kết quả điều phối mới. Cách mã hóa lỗi và trạng thái cuối của offer là **[Open Question]**. |
| AC-Y06-04 | Timeout — Không phản hồi sau 15 phút | Offer đang `pending` đã được tạo và gửi; đã quá 15 phút kể từ thời điểm tạo và gửi; bệnh nhân chưa phản hồi. | Thời hạn offer kết thúc. | System chuyển offer sang `Expired`, gửi thông báo hết hạn cho bệnh nhân và chuyển lượt cho bệnh nhân kế tiếp. |
| AC-Y06-05 | Conflict — Slot không còn khả dụng hoặc bệnh nhân trùng lịch | Slot được chọn không còn trống tại thời điểm xử lý, hoặc bệnh nhân có lịch `booked`/`confirmed` trùng giờ, hoặc bệnh nhân đã có một offer `pending` khác. | System kiểm tra điều kiện trước khi gửi offer. | System không gửi offer cho bệnh nhân đó và không tạo thêm offer `pending`. Cách tiếp tục xét slot/ứng viên khi slot mất khả dụng sau khi offer đã gửi là **[Open Question]**. |

## WL-P-05 — Patient chấp nhận hoặc từ chối offer

| AC ID | Loại tình huống | Given | When | Then |
| --- | --- | --- | --- | --- |
| AC-P05-01 | Happy Path | Bệnh nhân có một offer ở trạng thái `pending` và offer chưa quá 15 phút. | Bệnh nhân gửi phản hồi `Accepted`. | System ghi nhận phản hồi hợp lệ và phát sinh kết quả lịch hẹn phù hợp. Cách chuyển offer `Accepted` thành lịch `booked` hoặc `confirmed`, cũng như vai trò xác nhận của Staff, là **[Open Question]**. |
| AC-P05-02 | Alternative Flow — Bệnh nhân từ chối offer | Bệnh nhân có một offer ở trạng thái `pending` và offer chưa quá 15 phút. | Bệnh nhân gửi phản hồi `Declined`. | System ghi nhận từ chối và chuyển lượt cho bệnh nhân kế tiếp theo thứ tự đã xác nhận. |
| AC-P05-03 | Exception — Dữ liệu không hợp lệ / lỗi trạng thái | Offer không tồn tại, không thuộc bệnh nhân đang phản hồi, không ở trạng thái `pending`, hoặc phản hồi không phải `Accepted`/`Declined`. | Bệnh nhân gửi phản hồi. | System từ chối phản hồi và không thay đổi kết quả điều phối của offer. Nội dung thông báo lỗi cụ thể là **[Open Question]**. |
| AC-P05-04 | Timeout — Không phản hồi sau 15 phút | Offer của bệnh nhân đang `pending`; đã quá 15 phút kể từ khi offer được tạo và gửi; bệnh nhân chưa gửi phản hồi. | System xử lý hết hạn offer. | Offer chuyển sang `Expired`; phản hồi của bệnh nhân không còn được chấp nhận và lượt được chuyển cho bệnh nhân kế tiếp. |
| AC-P05-05 | Conflict — Slot không còn khả dụng hoặc bệnh nhân trùng lịch | Offer vẫn đang `pending` nhưng slot đã không còn khả dụng, hoặc bệnh nhân đã có lịch `booked`/`confirmed` trùng giờ trước khi phản hồi. | Bệnh nhân gửi `Accepted`. | System không hoàn tất việc nhận slot nếu điều kiện xung đột tồn tại. Cách xử lý trạng thái offer, thông báo cho bệnh nhân và việc chuyển lượt trong trường hợp này là **[Open Question]**. |

## WL-Y-07 — System hết hạn offer và chuyển lượt

| AC ID | Loại tình huống | Given | When | Then |
| --- | --- | --- | --- | --- |
| AC-Y07-01 | Happy Path | Có offer `pending` hết thời hạn mà bệnh nhân không phản hồi; còn bệnh nhân kế tiếp đủ điều kiện. | System kiểm tra thời hạn 15 phút đã kết thúc. | System chuyển offer hiện tại sang `Expired`, gửi thông báo hết hạn và tạo/gửi offer cho bệnh nhân kế tiếp theo thứ tự đã xác nhận. |
| AC-Y07-02 | Alternative Flow — Bệnh nhân từ chối offer | Offer hiện tại đang `pending`; bệnh nhân gửi `Declined` trước khi hết 15 phút; còn bệnh nhân kế tiếp đủ điều kiện. | System xử lý phản hồi từ chối. | System không chờ đến timeout; chuyển lượt cho bệnh nhân kế tiếp theo thứ tự đã xác nhận. |
| AC-Y07-03 | Exception — Dữ liệu không hợp lệ / lỗi trạng thái | Offer đã ở trạng thái `Accepted`, `Declined`, `Expired`, đã bị Staff hủy/thu hồi, hoặc không tồn tại. | Tác vụ hết hạn hoặc chuyển lượt được yêu cầu cho offer đó. | System không áp dụng lại việc hết hạn/chuyển lượt như đối với offer `pending`. Cách phản hồi đối với yêu cầu lặp hoặc lỗi trạng thái là **[Open Question]**. |
| AC-Y07-04 | Timeout — Bệnh nhân không phản hồi sau 15 phút | Offer đang `pending`; không có phản hồi sau đúng 15 phút kể từ khi System tạo và gửi offer. | Mốc timeout được xác định. | Offer chuyển sang `Expired`, mọi phản hồi đến sau đó bị từ chối, bệnh nhân nhận thông báo hết hạn và lượt chuyển sang bệnh nhân kế tiếp. |
| AC-Y07-05 | Conflict — Slot không còn khả dụng hoặc bệnh nhân kế tiếp trùng lịch | Sau khi offer trước hết hạn hoặc bị từ chối, slot không còn khả dụng, hoặc ứng viên kế tiếp có lịch `booked`/`confirmed` trùng giờ, hoặc đã có offer `pending` khác. | System chuẩn bị chuyển lượt. | System không gửi offer cho ứng viên không đủ điều kiện. Cách tiếp tục xét các ứng viên còn lại và trạng thái slot khi không còn ứng viên hợp lệ là **[Open Question]**. |

