# User Stories — Dynamic Appointment Rescheduling & Waiting List Management

## Phạm vi và quy ước

- Backlog được xây dựng từ [BusinessProblem.md](BusinessProblem.md), [BusinessRules.md](BusinessRules.md) và [ClarificationLog.md](ClarificationLog.md).
- Chỉ sử dụng ba nhóm actor: **Patient**, **Medical Staff** và **System**.
- **Doctor** không đăng nhập và không thao tác trên hệ thống; Doctor chỉ là bên nhận thông báo với tư cách dữ liệu bác sĩ.
- `OPEN QUESTION` nghĩa là story còn phụ thuộc vào quyết định nghiệp vụ chưa được chốt trong các tài liệu nguồn.

## User Story Backlog

| ID | Actor | User Story | Business Value | Assumption / Open Question |
| --- | --- | --- | --- | --- |
| WL-P-01 | Patient | Là Patient, tôi muốn đăng ký vào danh sách chờ cho nhu cầu khám của mình, để có cơ hội nhận một slot phù hợp khi slot trở nên trống. | Tăng khả năng tiếp cận lịch khám mà không phải liên hệ thủ công với nhân viên. | **OPEN QUESTION:** Chưa chốt ai được phép ghi danh, dữ liệu bắt buộc và trạng thái của một mục danh sách chờ. |
| WL-P-02 | Patient | Là Patient, tôi muốn xem các mục danh sách chờ của mình, để biết yêu cầu nào đang được theo dõi. | Tạo sự minh bạch về tình trạng chờ và yêu cầu của bệnh nhân. | **OPEN QUESTION:** Chưa chốt quyền xem và các trạng thái danh sách chờ được hiển thị. |
| WL-P-03 | Patient | Là Patient, tôi muốn rút một yêu cầu khỏi danh sách chờ, để không tiếp tục được xem xét khi nhu cầu khám đã thay đổi. | Ngăn việc gửi offer không còn phù hợp. | **OPEN QUESTION:** Chưa chốt quyền rút tên và các điều kiện được rút. |
| WL-P-04 | Patient | Là Patient, tôi muốn nhận offer có nêu rõ thời hạn phản hồi, để biết chính xác thời gian mình còn quyền quyết định. | Giúp bệnh nhân phản hồi đúng hạn và giảm bỏ lỡ slot. | Đã chốt theo IG-02: thời hạn mặc định 15 phút kể từ khi offer được tạo và gửi. |
| WL-P-05 | Patient | Là Patient, tôi muốn chấp nhận hoặc từ chối offer, để xác nhận nhu cầu của mình đối với slot được đề xuất. | Cho phép bệnh nhân quyết định minh bạch đối với từng cơ hội khám. | Đã chốt theo IG-02: chỉ `Accepted` và `Declined` là phản hồi hợp lệ. |
| WL-P-06 | Patient | Là Patient, tôi muốn biết khi offer của mình hết hạn hoặc lịch được xác nhận thành công, để biết kết quả xử lý yêu cầu. | Giảm không chắc chắn và nhu cầu hỏi lại nhân viên. | Đã chốt theo IG-04: gửi thông báo in-app/SMS giả lập. |
| WL-P-07 | Patient | Là Patient, tôi muốn không nhận offer cho slot trùng với lịch hẹn đang hoạt động của mình, để tránh tạo lịch chồng lấn. | Bảo vệ tính nhất quán của lịch khám cá nhân. | Đã chốt theo IG-03: loại trừ lịch `booked` và `confirmed`. |
| WL-S-01 | Medical Staff | Là Medical Staff, tôi muốn xem danh sách chờ và các offer liên quan, để theo dõi tình trạng điều phối lịch. | Giúp nhân viên kiểm soát tiến độ và xử lý ngoại lệ. | **OPEN QUESTION:** Chưa chốt quyền xem, phạm vi dữ liệu và trạng thái được phép thao tác. |
| WL-S-02 | Medical Staff | Là Medical Staff, tôi muốn hủy hoặc thu hồi một offer đang `pending`, để dừng đề xuất không còn phù hợp. | Cho phép xử lý thay đổi nghiệp vụ trước khi bệnh nhân phản hồi. | Đã chốt theo IG-05; chưa chốt các trạng thái kế tiếp và thông báo bắt buộc sau thao tác. |
| WL-S-03 | Medical Staff | Là Medical Staff, tôi muốn tạm dừng tự động điều phối trên một slot cụ thể, để giữ quyền xử lý thủ công slot đó. | Ngăn hệ thống tiếp tục gửi offer trong tình huống cần kiểm soát đặc biệt. | Đã chốt theo IG-05; chưa chốt thời điểm và điều kiện bỏ tạm dừng. |
| WL-S-04 | Medical Staff | Là Medical Staff, tôi muốn gán thủ công một slot trống cho bất kỳ bệnh nhân nào, để xử lý ngoại lệ ngoài thứ tự tự động. | Cho phép bệnh viện giải quyết các trường hợp nghiệp vụ đặc biệt. | Đã chốt theo IG-05; mọi thao tác bắt buộc nhập lý do. Quan hệ giữa gán thủ công và offer đang tồn tại chưa được chốt. |
| WL-S-05 | Medical Staff | Là Medical Staff, tôi muốn biết khi slot trống được lấp đầy thành công, để theo dõi kết quả điều phối. | Giúp nhân viên kịp thời nắm được tình trạng sử dụng slot. | Đã chốt theo IG-04: Staff nhận thông báo in-app/SMS giả lập. |
| WL-S-06 | Medical Staff | Là Medical Staff, tôi muốn xem lý do của các thao tác can thiệp, để kiểm tra trách nhiệm và bối cảnh xử lý ngoại lệ. | Tăng khả năng truy vết các quyết định thủ công. | Đã chốt việc bắt buộc nhập lý do theo IG-05; chưa chốt thời hạn lưu giữ và phạm vi người được xem. |
| WL-S-07 | Medical Staff | Là Medical Staff, tôi muốn xử lý các mục danh sách chờ theo quyền được cấp, để duy trì danh sách chính xác và phù hợp với chính sách bệnh viện. | Bảo đảm dữ liệu chờ phản ánh đúng nhu cầu thực tế. | **OPEN QUESTION:** Chưa chốt ai được thêm, sửa, xem hoặc rút mục danh sách chờ. |
| WL-Y-01 | System | Là System, tôi muốn xác định các slot mới trở nên trống, để bắt đầu quy trình điều phối danh sách chờ. | Tận dụng slot bị bỏ trống thay vì để slot quay lại trạng thái trống mà không được khai thác. | **OPEN QUESTION:** Chưa chốt đầy đủ sự kiện kích hoạt, gồm hủy lịch, mở lại slot, tạo slot mới hay các trường hợp khác. |
| WL-Y-02 | System | Là System, tôi muốn xếp hạng bệnh nhân theo mức ưu tiên y tế, mức phù hợp bác sĩ/chuyên khoa và `created_at`, để chọn ứng viên phù hợp nhất. | Tạo thứ tự lựa chọn nhất quán và phản ánh ưu tiên nghiệp vụ. | Đã chốt theo IG-01; **OPEN QUESTION:** nguồn dữ liệu và người xác định mức ưu tiên y tế chưa được chốt. |
| WL-Y-03 | System | Là System, tôi muốn xử lý các slot trống tuần tự theo giờ khám gần nhất, để phân bổ cơ hội theo thứ tự đã thống nhất. | Tránh xử lý không nhất quán khi nhiều slot trống cùng lúc. | Đã chốt theo IG-03. |
| WL-Y-04 | System | Là System, tôi muốn giới hạn mỗi bệnh nhân chỉ có một offer `pending` tại một thời điểm, để tránh gửi nhiều đề xuất đồng thời cho cùng người. | Giảm xung đột lựa chọn và việc giữ nhiều slot không cần thiết. | Đã chốt theo IG-03. |
| WL-Y-05 | System | Là System, tôi muốn loại trừ bệnh nhân có lịch `booked` hoặc `confirmed` trùng khung giờ với slot, để không tạo đề xuất gây xung đột lịch. | Ngăn lịch hẹn chồng lấn cho cùng bệnh nhân. | Đã chốt theo IG-03. |
| WL-Y-06 | System | Là System, tôi muốn tạo và gửi offer cho bệnh nhân phù hợp kèm thời hạn 15 phút, để bệnh nhân có cơ hội nhận slot trống trong thời gian xác định. | Rút ngắn thời gian lấp đầy slot và thay thế liên hệ thủ công. | Đã chốt theo IG-02; kênh gửi theo IG-04 là in-app/SMS giả lập. |
| WL-Y-07 | System | Là System, tôi muốn chuyển offer không có phản hồi sau 15 phút sang `Expired` và chuyển lượt cho bệnh nhân kế tiếp, để không giữ slot quá lâu. | Tăng khả năng lấp đầy slot trong thời gian còn hữu ích. | Đã chốt theo IG-02. |
| WL-Y-08 | System | Là System, tôi muốn từ chối phản hồi gửi sau khi offer đã `Expired`, để bảo toàn thứ tự điều phối đã chuyển tiếp. | Tránh chấp nhận muộn một offer đã hết hiệu lực. | Đã chốt theo IG-02. |
| WL-Y-09 | System | Là System, tôi muốn gửi thông báo đúng sự kiện cho Patient, Medical Staff và Doctor, để các bên liên quan biết kết quả điều phối. | Bảo đảm thông tin được truyền đạt đầy đủ sau mỗi mốc nghiệp vụ. | Đã chốt theo IG-04; Doctor chỉ nhận thông báo, không phải actor thao tác. |
| WL-Y-10 | System | Là System, tôi muốn xử lý phản hồi `Accepted` của bệnh nhân thành kết quả lịch hẹn phù hợp, để slot được xác nhận cho đúng người. | Biến offer được chấp nhận thành kết quả nghiệp vụ có thể sử dụng. | **OPEN QUESTION:** Chưa chốt cách offer `Accepted` trở thành lịch `booked` hoặc `confirmed`, cũng như vai trò xác nhận của Staff. |
| WL-Y-11 | System | Là System, tôi muốn áp dụng các thao tác can thiệp hợp lệ của Staff và ghi nhận lý do, để quy trình tự động phản ánh quyết định nghiệp vụ thủ công. | Bảo đảm ngoại lệ được thực thi có kiểm soát và có thể giải trình. | Đã chốt theo IG-05; chi tiết trạng thái sau khi hủy/thu hồi offer còn cần xác nhận. |

## Các điểm Open Question cần xử lý trước khi chốt backlog

1. Quyền và vòng đời của mục danh sách chờ: ai ghi danh, xem, cập nhật và rút tên; các trạng thái hợp lệ.
2. Các sự kiện chính xác kích hoạt việc xét danh sách chờ.
3. Cách offer `Accepted` chuyển thành lịch hẹn và mối quan hệ với bước Staff xác nhận.
4. Nguồn dữ liệu và thẩm quyền xác định mức độ ưu tiên y tế.
5. Trạng thái và thông báo sau khi Staff hủy/thu hồi offer hoặc gán thủ công slot.

