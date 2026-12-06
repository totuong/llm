# Business Rules — Hiện trạng MedBook

**MedBook · Activity 1 · Bước 1**

Danh mục dưới đây giữ nguyên 16 mã `HT-BR-01` đến `HT-BR-16` của hiện trạng đầu Day 1. Các quy tắc này là **Constraint** khi phân tích danh sách chờ. Cột chủ thể ghi bên thực thi hoặc kiểm soát quy tắc trong luồng hiện hành. **Cần xác nhận** danh tính chủ sở hữu nghiệp vụ có thẩm quyền quyết định khi cần thay đổi quy tắc vì nguồn hiện trạng chưa nêu. [Danh mục hiện trạng][ht-readme] · [Truy vết quy tắc][ht09] · [Constitution v2.0.0][const]

| Mã | Quy tắc hiện hành | Chủ thể thực thi hoặc kiểm soát | Nguồn |
| --- | --- | --- | --- |
| **HT-BR-01** | Đăng nhập demo cần email và mật khẩu. Email được bỏ khoảng trắng ở hai đầu và so khớp không phân biệt hoa thường. Mật khẩu phải khớp chính xác. Yêu cầu thiếu thông tin, sai thông tin, hoặc chỉ có mã người dùng đều bị từ chối. Kết quả đăng nhập không chứa mật khẩu. | MedBook — đăng nhập demo | [HT-BR-01][br01] |
| **HT-BR-02** | Thao tác nghiệp vụ yêu cầu mã người dùng demo xác định được một tài khoản hiện có. Thiếu mã, mã không đọc được hoặc tài khoản không tồn tại đều bị từ chối. Các ngoại lệ hiện có là kiểm tra tình trạng hệ thống, xem danh sách tài khoản demo và đăng nhập demo. | MedBook — xác thực người dùng demo | [HT-BR-02][br02], [Hiện trạng — Đăng nhập demo][ht05] |
| **HT-BR-03** | MedBook có hai vai trò đăng nhập `patient` và `staff`. Cả hai được xem chuyên khoa, bác sĩ và khung giờ còn trống. Chỉ bệnh nhân được đặt lịch và xem danh sách lịch của mình. Chỉ nhân viên được xem mọi lịch, xác nhận lịch và xem, thêm, sửa khung giờ trong luồng quản lý. Bệnh nhân chỉ được hủy lịch của mình. Nhân viên được hủy lịch của bất kỳ bệnh nhân nào. Thao tác sai quyền bị từ chối. | MedBook — phân quyền thao tác | [HT-BR-03][br03], [Hiện trạng — Phạm vi, §2][ht01], [HT-BR-09][br09] |
| **HT-BR-04** | Danh sách tài khoản demo và thông tin người dùng hiện tại chỉ gồm mã người dùng, tên, email, vai trò và mã hồ sơ bệnh nhân. Mật khẩu không được cung cấp trong các thông tin này. | MedBook — cung cấp thông tin tài khoản | [HT-BR-04][br04] |
| **HT-BR-05** | Bệnh nhân chỉ đặt được khung giờ (`slot`) còn trống (`available`). Yêu cầu bị từ chối nếu thiếu mã khung giờ, không tìm thấy khung giờ hoặc khung giờ đã có trạng thái `booked`, kể cả khi trạng thái đó do nhân viên chặn giờ. | MedBook — đặt lịch | [HT-BR-05][br05], [HT-BR-16][br16] |
| **HT-BR-06** | Đặt thành công tạo lịch ở trạng thái đã đặt, chờ nhân viên xác nhận (`booked`), đồng thời chuyển khung giờ sang `booked`. Lịch thuộc bệnh nhân đang đăng nhập. Khám online được ghi nhận khi chọn online. Mặc định là khám trực tiếp (`in_person`). Hệ thống hiện cũng quy về khám trực tiếp khi giá trị hình thức khám không hợp lệ. **Cần xác nhận** ý định nghiệp vụ đối với cách xử lý giá trị không hợp lệ. | MedBook — đặt lịch | [HT-BR-06][br06], [HT-AC-04.2 và HT-AC-04.7][ht03], [HT-GAP-09][ht08] |
| **HT-BR-07** | Mỗi khung giờ có tối đa một lịch hẹn đang hoạt động. Lịch đang hoạt động gồm lịch đã đặt (`booked`) và lịch đã xác nhận (`confirmed`). Lịch đã hủy (`cancelled`) không được tính vào giới hạn này, nên khung giờ có thể được đặt lại sau khi được giải phóng. | MedBook — kiểm soát lịch hẹn theo khung giờ | [HT-BR-07][br07], [I-H1][ht04] |
| **HT-BR-08** | Khi hai yêu cầu đặt đồng thời nhắm vào cùng một khung giờ còn trống, đúng một yêu cầu thành công. Yêu cầu còn lại bị từ chối do khung giờ đã được đặt. Kiểm thử hiện có dùng hai yêu cầu của cùng một tài khoản. **Cần xác nhận** kết quả kiểm chứng riêng với hai tài khoản bệnh nhân khác nhau. | MedBook — đặt lịch | [HT-BR-08][br08], [Truy vết quy tắc][ht09] |
| **HT-BR-09** | Bệnh nhân hủy được lịch của mình. Nhân viên hủy được lịch của bất kỳ bệnh nhân nào. Từ chối hủy khi lịch không tồn tại, người thao tác không có quyền hoặc lịch đã hủy. Hủy thành công đồng thời chuyển lịch sang `cancelled` và khung giờ sang `available`. Trạng thái `cancelled` là trạng thái cuối. Hiện trạng cho phép hủy lịch `booked` hoặc `confirmed`. **Cần xác nhận** ý định nghiệp vụ đối với việc bệnh nhân hủy lịch đã xác nhận. | MedBook — hủy lịch | [HT-BR-09][br09], [HT-AC-06.6][ht03], [HT-GAP-19][ht08] |
| **HT-BR-10** | Chỉ nhân viên được xác nhận lịch và chỉ lịch đang chờ xác nhận (`booked`) mới chuyển được thành `confirmed`. Lịch đã xác nhận hoặc đã hủy không thể xác nhận tiếp. Khi không tìm thấy lịch, hiện trạng cũng trả cùng phản hồi như trường hợp lịch không ở trạng thái chờ xác nhận. Tài liệu hiện trạng ghi nhận phản hồi này là lỗi. | MedBook — xác nhận lịch | [HT-BR-10][br10], [HT-GAP-08][ht08] |
| **HT-BR-11** | Bệnh nhân chỉ thấy lịch của mình. Nhân viên thấy mọi lịch hẹn, có thể lọc theo ngày và xem tên, số điện thoại bệnh nhân. Danh sách lịch hẹn sắp theo ngày và giờ khám giảm dần. | MedBook — cung cấp danh sách lịch hẹn | [HT-BR-11][br11], [Hiện trạng — Lịch hẹn][ht05] |
| **HT-BR-12** | Danh sách khung giờ còn trống chỉ hiển thị khung giờ `available` có ngày từ hôm nay trở đi, sắp theo ngày, giờ và tên bác sĩ. Khi xem khung giờ của một bác sĩ, có thể lọc theo ngày. Quy tắc này áp dụng cho danh sách hiển thị. Hiện trạng ghi nhận luồng đặt lịch theo mã khung giờ chưa kiểm tra ngày quá khứ. | MedBook — cung cấp danh sách khung giờ trống | [HT-BR-12][br12], [Hiện trạng — Bác sĩ và khung giờ][ht05], [HT-GAP-04][ht08] |
| **HT-BR-13** | Tìm bác sĩ theo chuyên khoa khớp chính xác và/hoặc theo chuỗi có trong tên, không phân biệt hoa thường. Chuỗi tìm theo tên được bỏ khoảng trắng ở hai đầu. Nếu dùng cả hai bộ lọc thì bác sĩ phải thỏa cả hai. Kết quả kèm chuyên khoa, phòng và số khung giờ còn trống từ hôm nay, sắp theo tên chuyên khoa rồi tên bác sĩ. Không có bác sĩ phù hợp thì trả danh sách rỗng. | MedBook — tìm bác sĩ | [HT-BR-13][br13], [Hiện trạng — Bác sĩ và khung giờ][ht05] |
| **HT-BR-14** | Nhân viên tạo khung giờ với đủ bác sĩ, ngày, giờ bắt đầu và giờ kết thúc. Thiếu bất kỳ mục bắt buộc nào thì từ chối tạo. Khung giờ mới luôn ở trạng thái còn trống (`available`). | Nhân viên (`staff`) — thêm khung giờ | [HT-BR-14][br14] |
| **HT-BR-15** | Nhân viên có thể đổi giờ bắt đầu, giờ kết thúc và trạng thái khung giờ. Trường bỏ qua giữ nguyên. Trạng thái hợp lệ gồm `available` và `booked`. Khung giờ không tồn tại hoặc trạng thái không hợp lệ thì bị từ chối. Muốn giải phóng khung giờ có lịch đang hoạt động phải hủy lịch đó. Thao tác mở lại trực tiếp bị từ chối khi lịch vẫn đang hoạt động. | Nhân viên (`staff`) — sửa hoặc mở lại khung giờ | [HT-BR-15][br15], [HT-BR-09][br09] |
| **HT-BR-16** | Nhân viên có thể chặn khung giờ còn trống bằng cách chuyển sang `booked` mà không tạo lịch hẹn, để phản ánh bác sĩ bận. Bệnh nhân không đặt được khung giờ đã bị chặn. | Nhân viên (`staff`) — chặn khung giờ | [HT-BR-16][br16], [HT-BR-05][br05] |

## Business Rules mới — Waiting List

| Mã | Quy tắc nghiệp vụ mới | Chủ thể thực thi hoặc kiểm soát | Nguồn |
| --- | --- | --- | --- |
| **HT-BR-17** | Khi xếp hạng bệnh nhân cho slot trống, xét theo thứ tự: (1) mức độ ưu tiên y tế từ cao xuống thấp: **Khẩn cấp > Ưu tiên > Thường**; (2) đúng bác sĩ được yêu cầu, nếu có, và đúng chuyên khoa; (3) thời điểm đăng ký vào danh sách chờ sớm nhất theo `created_at` tăng dần. | MedBook — xếp hạng danh sách chờ; chủ sở hữu nghiệp vụ xác nhận tiêu chí | [ClarificationLog.md](ClarificationLog.md#ig-01) |
| **HT-BR-18** | Thời hạn phản hồi mặc định của offer là **15 phút**, tính từ thời điểm hệ thống tạo và gửi offer. Phản hồi hợp lệ chỉ gồm `Accepted` và `Declined`. Nếu hết 15 phút mà không có phản hồi, offer chuyển sang `Expired` và hệ thống chuyển lượt cho bệnh nhân kế tiếp. Mọi phản hồi sau khi offer đã `Expired` bị từ chối. | MedBook — quản lý vòng đời offer | [ClarificationLog.md](ClarificationLog.md#ig-02) |
| **HT-BR-19** | Các slot trống được xử lý tuần tự, ưu tiên slot có giờ khám gần nhất. Tại một thời điểm, mỗi bệnh nhân chỉ được có tối đa một offer ở trạng thái `pending`. Không gửi offer nếu slot trống trùng khung giờ với bất kỳ lịch hẹn đang hoạt động (`booked` hoặc `confirmed`) nào của bệnh nhân. | MedBook — điều phối slot và kiểm tra xung đột lịch | [ClarificationLog.md](ClarificationLog.md#ig-03) |
| **HT-BR-20** | Thông báo được gửi bằng in-app/SMS giả lập: (1) cho bệnh nhân khi nhận offer, kèm thời hạn phản hồi; (2) cho bệnh nhân khi offer hết hạn hoặc lịch được xác nhận thành công; (3) cho bác sĩ (dữ liệu) và Staff khi slot trống được lấp đầy thành công. | MedBook — phát hành thông báo; Staff theo dõi kết quả nghiệp vụ | [ClarificationLog.md](ClarificationLog.md#ig-04) |
| **HT-BR-21** | Staff được quyền: (1) hủy/thu hồi offer đang `pending`; (2) tạm dừng tự động điều phối trên một slot cụ thể; (3) gán thủ công slot trống cho bất kỳ bệnh nhân nào. Mọi thao tác can thiệp bắt buộc nhập lý do. | Staff — can thiệp nghiệp vụ; chủ sở hữu nghiệp vụ kiểm soát quyền | [ClarificationLog.md](ClarificationLog.md#ig-05) |

## Các quyết định đã được Human phê duyệt

| Mã | Quy tắc nghiệp vụ được phê duyệt | Chủ thể thực thi hoặc kiểm soát | Nguồn quyết định |
| --- | --- | --- | --- |
| **HT-BR-22** | Khi bệnh nhân chấp nhận một offer hợp lệ, hệ thống tự động tạo appointment mới ở trạng thái `booked` và chuyển slot sang `booked`. Appointment vẫn tuân thủ quy tắc hiện hành: chỉ Staff được chuyển trạng thái từ `booked` sang `confirmed`. | System tạo appointment và cập nhật slot; Staff xác nhận appointment | Human Decision 1; [RequirementReview.md](RequirementReview.md#rr-c-003) |
| **HT-BR-23** | Trong thời gian offer ở trạng thái `pending` (tối đa 15 phút), slot được tạm khóa và bệnh nhân khác không được đặt trực tiếp slot đó. Nếu offer chuyển sang `Declined` hoặc `Expired` và không còn bệnh nhân nào trong danh sách chờ, slot được chuyển lại thành `available`. Nếu còn bệnh nhân kế tiếp, slot tiếp tục được dùng cho vòng xét tiếp theo. | System — giữ slot và chuyển trạng thái theo vòng đời offer | Human Decision 2; [RequirementReview.md](RequirementReview.md#rr-c-004) |
| **HT-BR-24** | Các thao tác cạnh tranh được xử lý theo nguyên tắc first-commit-wins: thao tác hợp lệ ghi nhận trước được chấp nhận; thao tác đến sau bị từ chối rõ ràng nếu Staff đã thao tác thủ công hoặc offer đã hết hạn. Quy tắc này áp dụng cho phản hồi offer, timeout và can thiệp Staff trên cùng offer/slot. | System — kiểm soát chuyển trạng thái; Staff — thao tác can thiệp | Human Decision 3; [RequirementReview.md](RequirementReview.md#rr-n-016), [RequirementReview.md](RequirementReview.md#rr-n-017), [RequirementReview.md](RequirementReview.md#rr-e-012), [RequirementReview.md](RequirementReview.md#rr-e-013) |
| **HT-BR-25** | Quy trình xét danh sách chờ được kích hoạt ngay khi appointment chuyển sang `cancelled` làm giải phóng slot, hoặc khi Staff mở lại slot từ trạng thái bị khóa sang `available`. | System — phát hiện sự kiện và khởi động điều phối | Human Decision 4; [RequirementReview.md](RequirementReview.md#rr-a-005) |

## Ràng buộc dữ liệu nghiệp vụ liên quan

| Phân loại | Ràng buộc có sẵn | Nguồn |
| --- | --- | --- |
| Constraint | Bác sĩ thuộc một chuyên khoa và có thể có nhiều khung giờ. Mỗi khung giờ thuộc một bác sĩ. Mỗi lịch hẹn gắn với một bệnh nhân và một khung giờ, qua đó xác định một bác sĩ. Bác sĩ là dữ liệu và không có tài khoản đăng nhập. | [HT-ENT-01 đến HT-ENT-06, §1–2][ht04], [HT-GAP-21, §2][ht08], [Constitution v2.0.0, Nguyên tắc I][const] |
| Constraint | Email tài khoản và tên chuyên khoa là duy nhất. Tài khoản bệnh nhân gắn với hồ sơ bệnh nhân. Tài khoản nhân viên không gắn hồ sơ bệnh nhân. | [HT-ENT-02 và HT-ENT-03][ht04], [Hiện trạng — Phạm vi, §2][ht01] |
| Constraint | Lịch hẹn chỉ có ba trạng thái `booked`, `confirmed`, `cancelled` và hai hình thức `in_person`, `online`. Khung giờ chỉ có hai trạng thái `available`, `booked`. Lịch đã hủy không được khôi phục. | [HT-ENT-05 và HT-ENT-06, §1 và §4][ht04], [HT-BR-09][br09] |
| Constraint | `I-H1` giới hạn tối đa một lịch hoạt động trên mỗi khung giờ. `I-H2` yêu cầu khung giờ còn trống không có lịch hoạt động. `I-H3` yêu cầu khung giờ có lịch hoạt động mang trạng thái `booked`. Nguồn hiện trạng ghi nhận một rủi ro chưa tái hiện khi sửa khung giờ đồng thời với đặt lịch. | [I-H1 đến I-H3, §5][ht04], [HT-GAP-10][ht08], [HT-BR-07][br07], [HT-BR-15][br15] |

## Khoảng trống cần đối chiếu với yêu cầu danh sách chờ

| Hiện trạng đã ghi nhận | Quyết định còn mở | Nguồn |
| --- | --- | --- |
| MedBook chưa có danh sách chờ, đề xuất khung giờ, hết hạn đề xuất hoặc thông báo nghiệp vụ. Hồ sơ bệnh nhân hiện không có thông tin ưu tiên y tế. | **Cần xác nhận** quyền và trạng thái danh sách chờ, mức và nguồn dữ liệu ưu tiên y tế, người có quyền xác định mức ưu tiên, thứ tự đánh giá, thời hạn phản hồi, kênh và bên nhận thông báo. | [Hiện trạng — Phạm vi, §4][ht01], [HT-ENT-01][ht04], [Yêu cầu mới][yc], [Business Problem Canvas][canvas] |
| Giới hạn một lịch hoạt động áp dụng theo khung giờ. Hiện trạng đã ghi nhận bệnh nhân có thể đặt hai khung giờ trùng nhau với hai bác sĩ khác nhau. Khung giờ của cùng một bác sĩ cũng có thể chồng giờ. | **Cần xác nhận** cách xác định và xử lý xung đột trong danh sách chờ, cùng việc yêu cầu có tác động đến luồng bệnh nhân tự đặt lịch hay không. | [HT-BR-07][br07], [HT-GAP-03 và HT-GAP-05][ht08], [Yêu cầu mới][yc] |
| Hủy lịch giải phóng khung giờ. Nhân viên cũng có thể thêm khung giờ trống hoặc mở lại khung giờ bị chặn. Trong luồng hiện tại bệnh nhân đặt được khung giờ còn trống và nhân viên xác nhận lịch đang chờ. | **Cần xác nhận** sự kiện nào kích hoạt danh sách chờ, quyền đặt trực tiếp trong lúc chờ phản hồi và cách một đề xuất được chấp nhận trở thành lịch hẹn trong quan hệ với các quyền và trạng thái hiện hành. | [HT-BR-05][br05], [HT-BR-09][br09], [HT-BR-10][br10], [HT-BR-14][br14], [HT-BR-15][br15], [Yêu cầu mới][yc] |
| Giờ khung khám hiện không kèm múi giờ. Nguồn hiện trạng ghi nhận cách xác định “hôm nay” của hệ thống có thể khác ngày địa phương của người dùng. | **Cần xác nhận** quy ước thời gian nghiệp vụ và mốc tính thời hạn phản hồi. | [HT-GAP-23][ht08], [Yêu cầu mới][yc] |

[ht-readme]: ../../context/boi-canh-chung/README.md
[ht01]: ../../context/boi-canh-chung/01-pham-vi-va-boi-canh.md
[ht03]: ../../context/boi-canh-chung/03-user-story-va-tieu-chi.md
[ht04]: ../../context/boi-canh-chung/04-du-lieu.md
[ht05]: ../../context/boi-canh-chung/05-api.md
[ht08]: ../../context/boi-canh-chung/08-khoang-trong.md
[ht09]: ../../context/boi-canh-chung/09-truy-vet.md
[br01]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-01--đăng-nhập-demo-bằng-email-và-mật-khẩu
[br02]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-02--mọi-thao-tác-ngoài-đăng-nhập-cần-khai-báo-người-dùng
[br03]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-03--phân-quyền-theo-vai-trò
[br04]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-04--không-lộ-mật-khẩu-qua-api
[br05]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-05--chỉ-đặt-được-slot-còn-trống
[br06]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-06--kết-quả-của-một-lần-đặt-lịch-thành-công
[br07]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-07--một-slot-chỉ-có-một-lịch-hẹn-đang-hoạt-động
[br08]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-08--hai-bệnh-nhân-đặt-đồng-thời-một-slot-đúng-một-người-thành-công
[br09]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-09--hủy-lịch
[br10]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-10--xác-nhận-lịch
[br11]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-11--ai-thấy-lịch-hẹn-nào
[br12]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-12--chỉ-hiển-thị-khung-giờ-còn-trống-từ-hôm-nay
[br13]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-13--tìm-bác-sĩ
[br14]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-14--thêm-slot
[br15]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-15--sửa-slot
[br16]: ../../context/boi-canh-chung/02-quy-tac-nghiep-vu.md#ht-br-16--staff-có-thể-chặn-giờ
[const]: ../../.specify/memory/constitution.md
[yc]: ../../context/yeu-cau-chuc-nang-moi.md#yêu-cầu-mới
[canvas]: BusinessProblem.md
