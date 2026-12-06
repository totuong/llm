# Prioritized Backlog — Dynamic Appointment Rescheduling & Waiting List Management

## Cơ sở đánh giá

Mức ưu tiên dưới đây là đề xuất của AI, dựa trên:

- Giá trị nghiệp vụ trong [BusinessProblem.md](BusinessProblem.md).
- Mức độ cần thiết để hoàn thành vòng tự động điều phối slot trống.
- Phụ thuộc giữa các User Stories và Acceptance Criteria đã lập.
- Khả năng tận dụng 6 bảng và API hiện có của MedBook.
- Các khoảng thiếu, mơ hồ, xung đột và rủi ro NFR trong [RequirementReview.md](RequirementReview.md).

`Must Have` là mức ưu tiên đề xuất, không thay thế quyết định cuối cùng của Human.

## MoSCoW User Story Backlog

| User Story ID | Tên User Story | AI đề xuất | Human quyết định (Để trống) | Lý do đề xuất & Lưu ý cần Human xem xét |
| --- | --- | --- | --- | --- |
| WL-P-01 | Patient đăng ký vào danh sách chờ | Must Have | Must Have | Là đầu vào của toàn bộ luồng tự động; không thể chọn ứng viên nếu không có mục chờ. Cần chốt quyền ghi danh, dữ liệu bắt buộc và vòng đời mục chờ (`RR-M-001`, `RR-M-009`). |
| WL-P-02 | Patient xem các mục danh sách chờ của mình | Should Have | Should Have | Tăng minh bạch nhưng không bắt buộc để System gửi offer. Phụ thuộc vào quyền xem và các trạng thái danh sách chờ chưa được chốt. |
| WL-P-03 | Patient rút yêu cầu khỏi danh sách chờ | Should Have | Should Have | Giảm offer không còn phù hợp và hỗ trợ quyền kiểm soát của bệnh nhân; không phải bước tối thiểu để lấp slot. Cần chốt điều kiện rút và tác động đến offer đang `pending`. |
| WL-P-04 | Patient nhận offer kèm thời hạn phản hồi | Must Have | Must Have | Là điểm bắt đầu của vòng phản hồi 15 phút; đã có rule xác nhận `HT-BR-18` và kênh thông báo `HT-BR-20`. Cần xử lý reliability khi thông báo không gửi được (`RR-N-018`). |
| WL-P-05 | Patient chấp nhận hoặc từ chối offer | Must Have | Must Have | Là quyết định nghiệp vụ chính để lấp slot hoặc chuyển lượt; Acceptance Criteria đã bao phủ `Accepted`/`Declined`. Cần Human chốt `Accepted` tạo appointment `booked` hay `confirmed` (`RR-C-003`). |
| WL-P-06 | Patient nhận thông báo hết hạn hoặc lịch được xác nhận | Must Have | Should Have | AI xem đây là một phần của phản hồi đầy đủ; Human hạ xuống để ưu tiên vòng điều phối cốt lõi. Vẫn cần xác định nội dung tối thiểu, privacy và xử lý gửi lỗi (`RR-N-018`, `RR-N-020`). |
| WL-P-07 | Không gửi offer khi Patient bị trùng lịch | Must Have | Must Have | Bảo vệ tính đúng đắn của điều phối và đã được xác nhận trong `HT-BR-19`. Cần Human quyết định có áp dụng quy tắc xung đột tương tự cho luồng đặt lịch thông thường (`RR-C-008`). |
| WL-S-01 | Medical Staff xem danh sách chờ và offer | Should Have | Should Have | Cần cho giám sát và xử lý vận hành, nhưng không trực tiếp tạo vòng tự động tối thiểu. Phụ thuộc vào ma trận quyền và dữ liệu được phép xem (`RR-M-009`). |
| WL-S-02 | Medical Staff hủy hoặc thu hồi offer `pending` | Should Have | Must Have | Human nâng lên vì đây là cơ chế dự phòng an toàn khi có tình huống khẩn cấp. Cần chốt trạng thái sau thu hồi và ưu tiên với phản hồi đồng thời (`RR-E-012`). |
| WL-S-03 | Medical Staff tạm dừng điều phối trên một slot | Should Have | Should Have | Giảm rủi ro khi Staff biết slot có vấn đề; không phải điều kiện của happy path. Cần chốt cách bỏ tạm dừng và tương tác với offer đã gửi. |
| WL-S-04 | Medical Staff gán thủ công slot cho Patient bất kỳ | Should Have | Must Have | Human nâng lên vì bệnh viện cần đường dự phòng để xử lý tình huống khẩn cấp ngay trong MVP. Cần chốt quan hệ với offer `pending`, kiểm tra xung đột và trạng thái appointment (`RR-E-012`, `RR-E-013`). |
| WL-S-05 | Medical Staff nhận thông báo slot đã được lấp đầy | Should Have | Should Have | Hỗ trợ giám sát và phản ứng vận hành theo `HT-BR-20`, nhưng không làm thay đổi việc System có thể điều phối. Cần chốt retry và tiêu chí “lấp đầy thành công” (`RR-N-018`). |
| WL-S-06 | Medical Staff xem lý do thao tác can thiệp | Could Have | Could Have | Hữu ích cho truy vết nhưng chưa phải điều kiện chạy luồng; `RR-N-021` cho thấy yêu cầu audit còn thiếu thời hạn lưu giữ và phạm vi truy cập. Có thể đưa vào sau khi chốt chính sách audit. |
| WL-S-07 | Medical Staff quản lý các mục danh sách chờ theo quyền | Should Have | Should Have | Cần để duy trì dữ liệu đầu vào trong vận hành thực tế, nhưng quyền thêm/sửa/xem/rút và trạng thái chưa được chốt. Có thể phụ thuộc vào quyết định về `WL-P-01` và `RR-M-009`. |
| WL-Y-01 | System phát hiện slot trở nên trống và kích hoạt điều phối | Must Have | Must Have | Không có trigger thì toàn bộ automation không bắt đầu. Hiện còn thiếu danh sách sự kiện kích hoạt: hủy `booked`/`confirmed`, mở lại slot hay tạo slot mới (`RR-A-005`). |
| WL-Y-02 | System xếp hạng ứng viên | Must Have | Must Have | Quyết định Patient nào được nhận offer đầu tiên, trực tiếp thực hiện giá trị cốt lõi của tính năng; đã có thứ tự tại `HT-BR-17`. Cần chốt nguồn và thẩm quyền dữ liệu ưu tiên y tế (`RR-A-007`). |
| WL-Y-03 | System xử lý các slot trống tuần tự theo giờ gần nhất | Must Have | Must Have | Bảo đảm hành vi nhất quán khi nhiều slot trống; đã được chốt trong IG-03. Cần làm rõ tie-break khi cùng giờ hoặc nhiều sự kiện phát sinh đồng thời (`RR-E-011`, `RR-A-023`). |
| WL-Y-04 | System giới hạn mỗi Patient một offer `pending` | Must Have | Must Have | Ngăn gửi nhiều cơ hội cùng lúc cho một Patient và là invariant đã chốt trong IG-03. Cần bổ sung hành vi khi hai slot đồng thời chọn cùng Patient (`RR-N-017`). |
| WL-Y-05 | System loại trừ Patient có lịch trùng | Must Have | Must Have | Là kiểm tra đủ điều kiện trước khi gửi offer, bảo vệ không tạo lịch chồng lấn; đã được chốt trong IG-03. Cần chốt thời điểm kiểm tra lại khi lịch thay đổi sau lúc xếp hạng. |
| WL-Y-06 | System tạo và gửi offer 15 phút | Must Have | Must Have | Là hành động trung tâm nối slot trống với Patient; dựa trên `HT-BR-18`/`HT-BR-20`. Phụ thuộc vào dữ liệu waiting list, ranking, quyền thông báo và chính sách giữ slot trong 15 phút (`RR-C-004`). |
| WL-Y-07 | System hết hạn offer và chuyển lượt | Must Have | Must Have | Cần để slot không bị giữ vô thời hạn; đã xác nhận timeout 15 phút và chuyển sang Patient kế tiếp. Cần yêu cầu khôi phục timer và chống xử lý hết hạn lặp sau restart (`RR-N-019`). |
| WL-Y-08 | System từ chối phản hồi sau `Expired` | Must Have | Must Have | Bảo toàn vòng đời offer và thứ tự chuyển lượt; đã được chốt trong IG-02. Cần bảo đảm thao tác cạnh tranh giữa phản hồi muộn và timeout có kết quả duy nhất (`RR-N-016`, `RR-E-012`). |
| WL-Y-09 | System gửi thông báo đúng sự kiện cho Patient, Staff và Doctor | Must Have | Should Have | Human hạ nhóm thông báo phụ để tập trung MVP vào chọn, offer, phản hồi và timeout; thông báo offer ban đầu trong `WL-P-04` vẫn là Must Have. Doctor chỉ nhận thông báo; cần chốt reliability/privacy (`RR-M-002`, `RR-N-018`, `RR-N-020`). |
| WL-Y-10 | System xử lý `Accepted` thành kết quả lịch hẹn | Must Have | Must Have | Không có bước này, offer được chấp nhận không tạo ra giá trị đặt lịch; có thể tận dụng trạng thái appointment hiện có nhưng đang xung đột/chưa chốt (`RR-C-003`). Cần Human quyết định trước khi triển khai. |
| WL-Y-11 | System áp dụng can thiệp Staff và ghi nhận lý do | Should Have | Must Have | Human nâng lên cùng nhóm quyền can thiệp Staff để bảo đảm thao tác hủy offer/gán thủ công thực sự được thực thi an toàn trong MVP. Cần chốt trạng thái sau can thiệp và audit đầy đủ (`RR-N-021`). |

## Tổng hợp đề xuất của AI

| MoSCoW | Số lượng đề xuất | Ý nghĩa |
| --- | ---: | --- |
| Must Have | 15 | Vòng điều phối tự động tối thiểu và các ràng buộc an toàn cốt lõi. |
| Should Have | 9 | Vận hành, kiểm soát và khả năng quản lý cần có nhưng có thể tách sau khi happy path ổn định. |
| Could Have | 1 | Truy vết/khả năng xem audit, hữu ích nhưng chưa chặn luồng chính. |
| Won't Have | 0 | Không tự đề xuất loại bỏ story nào khỏi release. |

## Các quyết định điều chỉnh của Human so với AI & Lý do

| User Story ID | AI đề xuất | Human quyết định | Điều chỉnh | Lý do |
| --- | --- | --- | --- | --- |
| WL-S-02 | Should Have | Must Have | Nâng ưu tiên | Hủy/thu hồi offer là cơ chế dự phòng vận hành an toàn khi có tình huống khẩn cấp. |
| WL-S-04 | Should Have | Must Have | Nâng ưu tiên | Gán thủ công slot cho Patient là phương án xử lý khẩn cấp không thể trì hoãn sau MVP. |
| WL-Y-11 | Should Have | Must Have | Nâng ưu tiên | System phải thực thi nhất quán các quyền can thiệp Staff đã được nâng lên Must Have. |
| WL-P-06 | Must Have | Should Have | Hạ ưu tiên | Thông báo kết quả/hết hạn là thông báo phụ so với vòng điều phối cốt lõi; vẫn cần được đặc tả trước khi phát hành story liên quan. |
| WL-Y-09 | Must Have | Should Have | Hạ ưu tiên | Gom các thông báo mở rộng cho Patient/Staff/Doctor vào Should Have để tập trung nguồn lực MVP; thông báo offer ban đầu vẫn được giữ ở Must Have trong `WL-P-04`. |

Không có User Story nào được Human đưa vào `Won't Have (Current Release)` trong quyết định lần này. Các story không được liệt kê trong bảng điều chỉnh giữ nguyên mức `AI đề xuất`.

