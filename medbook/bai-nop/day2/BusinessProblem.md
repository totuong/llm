# MedBook — Business Context & Business Problem Canvas

**Chức năng:** Dynamic Appointment Rescheduling & Waiting List Management  
**Trạng thái:** DRAFT — chờ Human review, chưa chốt requirement hoặc phạm vi release  
**Ngày lập:** 2026-12-03 · **Phiên bản:** 0.1 · **Giai đoạn:** WB-2, Activity 1 — Business Context, trước clarification

Tài liệu dành cho Business Owner, Medical Staff và Operations để thống nhất vấn đề, giá trị và những quyết định cần làm rõ. Đây không phải đặc tả giải pháp, chính sách phân bổ lịch hay cam kết triển khai.

### Cách đọc và độ tin cậy

- **Confirmed:** thông tin hiện trạng được context và mã nguồn đối chiếu nhất quán; không có nghĩa đã kiểm chứng tại bệnh viện thật.
- **Observed:** hành vi đọc được từ mã nguồn/test; không mặc nhiên là chính sách business được duyệt.
- **Business input:** nhu cầu hoặc mô tả vận hành từ yêu cầu thô/workbook, chưa được quan sát độc lập.
- **Gap:** thiếu dữ liệu, chức năng hoặc bằng chứng để kết luận.
- **AI proposal/assumption:** cách nhóm vấn đề, phạm vi hay phép đo đề xuất để Human xem xét; không phải quyết định.
- **Conflict:** hai nguồn không nhất quán; ghi rõ `[CONFLICT — HUMAN CONFIRMATION REQUIRED]`.

Các mã E-* dẫn tới evidence map ở mục 13. HT-BR/HT-GAP/HT-AC là mã **đã có** trong context, không phải quy tắc hoặc acceptance criteria mới. BP/BG/Q/C/A trong tài liệu chỉ là mã truy vết phân tích.

Working Context trước đó là đầu vào đối chiếu thứ cấp trong hội thoại, không phải nguồn phê duyệt. Khi khác nguồn gốc, tài liệu này ghi lại cả hai phía và hiệu chỉnh mô tả bằng chứng. Không chạy lại ứng dụng/test trong lần lập tài liệu này; các kết quả probe trong context là bằng chứng lịch sử, không phải kết quả chạy ngày lập tài liệu. Chưa có bằng chứng vận hành production hoặc baseline bệnh viện. [E01–E15]

## 1. Executive summary

MedBook hiện là ứng dụng demo quản lý lịch khám: bệnh nhân tìm bác sĩ, xem slot, đặt/hủy lịch; nhân viên xem, xác nhận/hủy lịch và quản lý slot. Quyền hiện hữu chỉ gồm `patient` và `staff`. Khi hủy thành công một lịch chưa cancelled, thao tác hiện tại đồng thời đặt lịch thành cancelled và slot thành available. Chưa có cơ chế waiting list, đề xuất lịch, phản hồi có hạn thời gian, chuyển sang người tiếp theo hay thông báo cho bên khác. [Confirmed/Observed; E01, E03–E08]

Theo business input, nhân viên phải gọi/nhắn tin từng người để lấp slot trống; workbook mô tả thêm rà soát danh sách, so khớp và cập nhật lịch thủ công. Điều này đặt ra vấn đề thời gian điều phối, cơ hội sử dụng công suất và trải nghiệm chờ. Chưa có số liệu chứng minh quy mô hoặc mức tác động tại bệnh viện; không coi các hệ quả định tính là kết quả đo. [Business input; E02, E12]

Business muốn xác định bệnh nhân phù hợp theo ưu tiên y tế, thời gian chờ và chuyên khoa/bác sĩ; gửi đề xuất, nhận phản hồi trong X phút, chuyển người khi từ chối/hết hạn, xử lý xung đột và thông báo các bên. Thứ tự ưu tiên, X, quyền quyết định y tế, loại thay đổi lịch và kênh thông báo chưa được chốt. Dữ liệu hiện hữu chưa đủ cho ưu tiên y tế và thời gian tham gia danh sách chờ. [Business input/Gap; E02, E05]

Khuyến nghị phân tích: dùng tài liệu này để duyệt vấn đề và ranh giới clarification, **không duyệt mặc định toàn bộ chức năng chỉ từ tên “Dynamic Appointment Rescheduling”**. Đổi lịch đang có sang slot khác, Admin và thông báo bác sĩ không phải chức năng hiện hữu đã được chứng minh. [AI proposal; E04, E06–E08, E12; Q01, Q04, Q11–Q13]

### Business Problem Canvas

| Thành phần | Nội dung tổng hợp | Truy vết |
| --- | --- | --- |
| Bối cảnh/kích hoạt | Slot trống sau hủy; workbook còn nêu biến động lịch bác sĩ/kế hoạch bệnh viện, nhưng chưa chứng minh có workflow riêng xử lý các biến động đó. | E02, E04, E12; Q02 |
| Đối tượng gặp vấn đề | Patient chờ khám; Medical Staff điều phối; bác sĩ và Operations chịu ảnh hưởng công suất/chất lượng phục vụ. | Mục 4, 6 |
| Vấn đề cốt lõi | Khoảng trống giữa slot available và việc tìm được người phù hợp nhận lịch, hiện được business mô tả là xử lý thủ công. | BP-01, BP-02 |
| Nguyên nhân có bằng chứng | Chưa có waiting list/offer/response workflow trong code; thiếu dữ liệu phục vụ matching; chính sách mới chưa được xác nhận. | BP-03, BP-04; E02, E05–E08 |
| Hệ quả được business nêu | Lãng phí slot, chờ lâu, tải nhân viên và nguy cơ sai sót/không nhất quán; mức độ thực tế chưa đo. | E12; mục 7, 11 |
| Kết quả mong muốn | Điều phối nhanh hơn, sử dụng slot tốt hơn, trải nghiệm bệnh nhân tốt hơn, phân bổ phù hợp và có thể giải thích. | BG-01–BG-05 |
| Ranh giới quyết định | Phạm vi đổi lịch, chính sách y tế, quyền can thiệp, kênh thông báo và chỉ số thành công chờ Human. | Mục 8–12, 14 |

## 2. Current-state business process

| Bước | Hiện trạng thật | Giới hạn cần giữ rõ | Bằng chứng |
| --- | --- | --- | --- |
| 1. Tìm bác sĩ | Patient lọc theo tên/chuyên khoa; danh mục bác sĩ liên kết chuyên khoa. | Không phải tìm theo mức khẩn cấp hoặc xếp hàng chờ. | E03, E05–E07; HT-BR-13 |
| 2. Xem slot | Xem slot available của bác sĩ; truy vấn loại ngày trước CURRENT_DATE. | Không kiểm tra toàn bộ thời điểm bắt đầu trong ngày; ngày hiện tại không đồng nghĩa slot còn ở tương lai. | E04, E06; HT-BR-12, HT-GAP-04/23 |
| 3. Đặt lịch | Patient chọn slot và loại khám; đặt lịch tạo appointment booked và chuyển slot thành booked trong transaction có khóa. | Chống hai lịch active trên cùng slot; chưa chống một bệnh nhân đặt các slot khác nhau trùng giờ. Không có lựa chọn tham gia waiting list. | E04–E06, E08; HT-BR-05–08, HT-GAP-03 |
| 4. Xác nhận | Staff chuyển appointment booked thành confirmed. | Không thấy thông báo cho bác sĩ/bệnh nhân qua kênh liên lạc. Toast của người đang thao tác không phải thông báo tới bên khác. | E04, E06–E08; HT-BR-10 |
| 5. Hủy | Patient hủy lịch của mình; staff hủy lịch bất kỳ. Code cho phép hủy booked hoặc confirmed, từ chối lịch đã cancelled. | Ý định giữ nguyên hủy confirmed và nguồn mô tả coverage cần xác nhận ở C03. | E03, E04, E08, E09; HT-BR-09, HT-GAP-19 |
| 6. Slot available | Khi transaction hủy hoàn tất thành công, appointment cancelled và slot available được lưu cùng nhau. | Đây là thay đổi trạng thái, chưa phải sự kiện đã được hệ thống waiting list xử lý hoặc thông báo ra ngoài. | E04–E06, E08 |
| 7. Lấp slot | Yêu cầu thô nói staff gọi/nhắn tin từng bệnh nhân; workbook bổ sung rà soát danh sách, đối chiếu, xử lý phản hồi, cập nhật lịch. | Nơi lưu danh sách, người sở hữu, công cụ liên lạc, thời gian xử lý và cách cập nhật cụ thể đều [CẦN XÁC NHẬN]. Code chưa hiện thực chuỗi điều phối này. | E02, E12; Q03 |

**Các nguồn tạo available khác:** staff tạo slot mới với trạng thái available; staff có thể cập nhật trạng thái slot về available khi không có appointment active. Các trường hợp này chưa được business xác nhận có kích hoạt waiting list hay không. Việc cập nhật slot hiện có rủi ro check–update race được context ghi nhận từ phân tích tĩnh. [E04, E06; HT-BR-14–16, HT-GAP-10; Q02]

**Không suy diễn:** slot booked có thể do staff chủ động khóa mà không có appointment. Vì vậy “không có lịch hẹn active” không đồng nghĩa “được phép phân bổ”. Chỉnh ngày/giờ slot không phải một workflow đổi appointment sang slot khác; dữ liệu lịch hẹn đọc qua slot có thể phản ánh thời gian đã chỉnh, nhưng quyền, đồng thuận và xử lý hậu quả nghiệp vụ chưa được định nghĩa cho tính năng đổi lịch mới. [E04–E06, E10; Q02, Q12]

## 3. Business Problems

Các BP là tổng hợp phân tích; mức độ tác động chưa định lượng, không phải kết luận nhân quả đã được đo.

| Mã | Phát biểu vấn đề | Đối tượng/hệ quả | Loại và nguồn |
| --- | --- | --- | --- |
| BP-01 | Slot có thể được giải phóng nhưng chưa có cơ chế nối việc giải phóng với việc tìm và mời người đang chờ. | Staff phải phối hợp thủ công; có nguy cơ slot không được sử dụng kịp thời. | Business input + Gap; E02, E04, E06, E12 |
| BP-02 | Rà soát danh sách, liên hệ từng người và xử lý phản hồi dựa vào thao tác thủ công theo mô tả business. | Tăng tải điều phối; bệnh nhân có thể chờ lâu hoặc nhận trải nghiệm không nhất quán. Mức độ [CẦN XÁC NHẬN]. | Business input; E02, E12 |
| BP-03 | Mục tiêu chọn người “phù hợp nhất” chưa có chính sách đã duyệt và chưa được hỗ trợ bởi dữ liệu hiện hữu. | Staff/đơn vị chuyên môn chưa có cơ sở thống nhất cho thứ tự ưu tiên, tính công bằng và giải thích quyết định. | Gap; E02, E05, E12; Q04–Q07 |
| BP-04 | Mô tả kỳ vọng về đổi lịch, tránh trùng giờ, actor và thông báo vượt quá hoặc mâu thuẫn với hiện trạng. | Rủi ro chốt sai phạm vi, quyền và điều kiện điều phối; không thể coi các năng lực đó là tiền đề có sẵn. | Conflict/Gap; E04, E06–E09, E12 |
| BP-05 | Chưa có baseline điều phối và bằng chứng dữ liệu vận hành đủ để đánh giá cải thiện. | Business Owner/Operations chưa thể chốt mức thành công hay kiểm chứng lợi ích release. | Gap trong nguồn đã đọc; E01, E02, E09, E12; Q17–Q18 |

## 4. Pain Points theo stakeholder

| Bên bị ảnh hưởng | Pain point | Trạng thái bằng chứng |
| --- | --- | --- |
| Patient | Có nhu cầu chờ nhưng chưa có chức năng nhận cơ hội slot trống/phản hồi đề xuất trong ứng dụng; workbook nêu chờ lâu và trải nghiệm không nhất quán. | Gap code + Business input, E02, E07, E12; chưa có khảo sát hoặc số liệu |
| Medical Staff | Phải tìm người phù hợp, liên hệ lần lượt, theo dõi phản hồi và cập nhật lịch bằng thao tác thủ công theo case. | Business input, E02, E12; khối lượng thực tế [CẦN XÁC NHẬN] |
| Doctor | Slot trống có thể ảnh hưởng lịch khám/công suất; thay đổi lịch cần phối hợp. | Business input, E12; chưa có doctor login hoặc notification trong code, E05–E07 |
| Operations/điều phối bệnh viện | Khó đánh giá tỷ lệ lấp slot và thời gian xử lý khi chưa có baseline; rủi ro cách điều phối không nhất quán. | Business input + tổng hợp phân tích, E02, E12; BP-05 |
| Business Owner | Chưa thể xác định lợi ích đo được và ranh giới release khi các quyết định chính còn mở. | AI analysis từ E02, E09, E12 |
| Đơn vị phụ trách chuyên môn/privacy | Cần làm rõ thẩm quyền ưu tiên y tế và giới hạn chia sẻ thông tin. | Mối quan tâm AI đề xuất, không phải vai trò sản phẩm đã có; E02, E05; Q04, Q14 |

## 5. Business Goals

**Lựa chọn trọng tâm cho bản trình bày Activity 1 (theo ủy quyền người dùng, 2026-12-03):** BG-01 và BG-02 là hai mục tiêu chính; BP-01 và BP-02 là hai pain points quan trọng nhất. Stakeholders chính để trình bày: Patient, Medical Staff, Operations và Business Owner. Đây là lựa chọn ưu tiên phân tích, không xác nhận baseline/target hoặc các chính sách nghiệp vụ còn mở.

| Mã | Mục tiêu outcome | Giải quyết | Nguồn/trạng thái |
| --- | --- | --- | --- |
| BG-01 | Giảm thời gian và công sức staff cần để điều phối slot trống tới người phù hợp. | BP-01, BP-02 | Business goal, E02, E12; mức giảm chưa chốt |
| BG-02 | Tăng khả năng sử dụng các slot trống đủ điều kiện thay vì để mất cơ hội khám. | BP-01 | Business goal, E12; không mặc định mọi slot trống đều đủ điều kiện |
| BG-03 | Cải thiện trải nghiệm chờ và phản hồi cơ hội khám của bệnh nhân. | BP-02 | Business goal, E02, E12; không cam kết giảm thời gian chờ cho mọi người |
| BG-04 | Phân bổ phù hợp với nhu cầu khám và ưu tiên được đơn vị có thẩm quyền duyệt, đồng thời xử lý xung đột lịch. | BP-03, BP-04 | Business input, E02; tiêu chí và cách áp dụng chưa duyệt |
| BG-05 | Có căn cứ nhất quán để đánh giá hiệu quả và giải thích kết quả điều phối. | BP-03, BP-05 | AI proposal hỗ trợ các mục tiêu trên; cần Business Owner duyệt |

## 6. Stakeholders và trách nhiệm

Trách nhiệm dưới đây là **đề xuất cho vòng clarification**, không tự cấp quyền truy cập sản phẩm. Cá nhân đại diện và thẩm quyền ký duyệt: [CẦN XÁC NHẬN].

| Stakeholder | Vị thế hiện tại | Quan tâm / trách nhiệm cần xác nhận |
| --- | --- | --- |
| Patient/đại diện bệnh nhân | Actor `patient` hiện hữu. | Nhu cầu thời gian/bác sĩ, lựa chọn nhận hoặc từ chối đề xuất, hiểu ảnh hưởng lên lịch đang có; góp ý trải nghiệm. |
| Medical Staff | Actor `staff` hiện hữu. | Xác nhận quy trình thủ công, ngoại lệ và can thiệp; xác định thao tác ai thực hiện và ai chịu trách nhiệm khi không tìm được người. |
| Doctor/đại diện chuyên môn | Bác sĩ là dữ liệu danh mục, chưa là actor đăng nhập. | Đánh giá phù hợp chuyên môn, thay đổi lịch và nhu cầu được thông báo; không mặc định được quyền duyệt trên ứng dụng. |
| Operations | Bên liên quan theo bối cảnh vận hành, chưa có role riêng. | Xác nhận nguồn slot, thời gian vận hành, timezone, các trường hợp khóa/ngừng khám và số liệu baseline. |
| Business Owner/Product Owner | Vai trò phê duyệt đề xuất, chưa xác định người. | Duyệt vấn đề, giá trị, release, mục tiêu đo và các trade-off. |
| Đơn vị có thẩm quyền ưu tiên y tế | [CẦN XÁC NHẬN] tổ chức/người phụ trách. | Duyệt ý nghĩa, nguồn và người được xác lập/thay đổi ưu tiên; không giao mặc định cho thuật toán hoặc BA. |
| Đầu mối privacy/security | [CẦN XÁC NHẬN] tổ chức/người phụ trách. | Xác nhận dữ liệu được dùng, đối tượng được xem, nội dung/kênh liên lạc, lưu giữ và môi trường sử dụng. |
| Delivery/QA | Bên triển khai/kiểm chứng, không thay Human quyết định nghiệp vụ. | Chỉ ra giới hạn hiện trạng, compatibility và coverage; truy vết quyết định sau clarification. |
| Admin trong workbook | Chưa có role hoặc chức năng tương ứng trong code. | Là đối tượng cần làm rõ, không phải actor được chấp nhận cho release. |

Nguồn: E01–E09, E12; Q04, Q11, Q13–Q18.

## 7. Expected Business Value

| Giá trị kỳ vọng | Liên kết | Điều kiện và giới hạn |
| --- | --- | --- |
| Giảm công điều phối thủ công để staff dành thời gian cho công việc khác. | BG-01; E02, E12 | Cần đo thời gian/công thực tế; chưa có căn cứ quy đổi thành chi phí hoặc số nhân sự tiết kiệm. |
| Tận dụng tốt hơn slot đủ điều kiện và cơ hội được khám. | BG-02; E12 | Phụ thuộc có người phù hợp, đồng ý và đủ thời gian nhận lịch; chưa chứng minh doanh thu hoặc số lượt khám tăng. |
| Bệnh nhân nhận cơ hội khám và thông tin rõ ràng hơn. | BG-03; E02, E12 | Phụ thuộc chính sách thông báo, đồng thuận và khả năng liên lạc; chưa có khảo sát hài lòng. |
| Điều phối nhất quán và có căn cứ hơn. | BG-04, BG-05; E02 | Chỉ đạt nếu chính sách được duyệt và dữ liệu đáng tin cậy; không tuyên bố cải thiện kết quả lâm sàng. |

Đây là lợi ích kỳ vọng, không phải business case tài chính đã tính toán hoặc cam kết outcome.

## 8. In Scope cho release đang phân tích

**Chưa có release scope được Human phê duyệt.** Bảng dưới là phạm vi ứng viên để clarification, lấy từ yêu cầu thô; không đồng nghĩa tất cả sẽ được đưa vào release.

| Nội dung trong phạm vi phân tích | Căn cứ | Cổng quyết định |
| --- | --- | --- |
| Điều phối cơ hội khám từ slot trở nên available tới người chờ. | E02; BP-01 | Xác định loại slot/kích hoạt đủ điều kiện; Q02 |
| Quản lý danh sách chờ ở mức cần thiết cho điều phối. | Tên/yêu cầu E02 | Ai tham gia, ai quản lý, cách rời danh sách và tính hợp lệ chưa được mô tả; Q03, Q05 |
| Lựa chọn phù hợp dựa trên ưu tiên y tế, thời gian chờ, chuyên khoa/bác sĩ. | E02; BG-04 | Chưa chốt thứ tự, dữ liệu, tie-break hoặc quyền can thiệp; Q04–Q07 |
| Đề xuất lịch, phản hồi trong X phút, chuyển người khi từ chối/không phản hồi. | E02 | X, thời điểm tính, trạng thái cơ hội khám trong thời gian chờ và khi hết danh sách chưa chốt; Q08–Q10 |
| Xử lý xung đột lịch và cung cấp thông tin cho các bên liên quan. | E02 | Xung đột nào, bên nào, thời điểm và kênh nào; Q07, Q09, Q11 |
| Làm rõ ranh giới “rescheduling” so với nhận slot mới từ waiting list. | Tên chức năng và E12, khác hiện trạng E04 | Làm rõ trong release analysis, **chưa mặc định triển khai đổi lịch đã có**; Q01, Q12 |

Phạm vi ứng viên phải đi cùng constraints ở mục 10; sửa các gap hiện hữu không tự động trở thành scope. Nếu một gap là điều kiện bắt buộc để đạt outcome, Human phải quyết định đưa vào hay điều chỉnh release. [AI proposal; E09, E11]

## 9. Out of Scope

**Ngoài phạm vi tài liệu/bước này:** User Stories, quy tắc nghiệp vụ mới, Acceptance Criteria, thiết kế giao diện, hợp đồng API mới, schema, kiến trúc, code và kế hoạch triển khai. Tài liệu chỉ dùng tên trạng thái/thành phần hiện hữu để làm bằng chứng.

**Ngoài phạm vi nền MedBook theo tài liệu hiện tại:** production authentication, thanh toán/bảo hiểm, hồ sơ bệnh án điện tử, đồng bộ lịch ngoài, multitenancy, hệ thống audit pháp lý, tối ưu lịch nâng cao và vận hành/deploy production. Không coi release này đã được phép mở rộng các ranh giới đó. [E01, E10, E11, E14]

**Chưa được chấp thuận, không tự coi là in scope hoặc loại bỏ vĩnh viễn:** chức năng đổi appointment đang có, Admin, doctor login/notification, SMS/email thật, xử lý thay đổi hàng loạt lịch bác sĩ/bệnh viện, và sửa toàn bộ gap hiện trạng. Mỗi nội dung cần quyết định riêng; đặc biệt không loại bỏ yêu cầu thông báo mới chỉ vì demo trước đây không tích hợp SMS/email. [E02, E09, E12; Q01, Q02, Q11–Q13, Q18]

## 10. Constraints

| Nhóm | Ràng buộc/bằng chứng hiện có | Hệ quả cần làm rõ, không phải thiết kế mới |
| --- | --- | --- |
| Nghiệp vụ hiện hữu | Slot chỉ đặt được khi available; một slot có tối đa một appointment active booked/confirmed; đặt/hủy cập nhật trạng thái đồng thời; quyền patient/staff như HT-BR-03/05–10/15–16. E03–E06, E08 | Không làm suy yếu invariant hiện hữu. Chưa được coi là đã ngăn bệnh nhân trùng giờ trên các slot khác nhau. |
| Slot khóa | Staff có thể đặt booked mà không có appointment. E04, E10; HT-BR-16 | Không tự đưa slot khóa vào phân bổ; ý nghĩa khả dụng phải được Human xác nhận. |
| Backward compatibility | Context yêu cầu giữ hành vi/hợp đồng 16 endpoint hiện hữu, phản hồi/lỗi và 14 test hiện hữu. E06, E08, E11 | Đây là constraint của dự án, không có nghĩa mọi hành vi lỗi/gap đã thành chính sách business. Xung đột với thay đổi cần duyệt minh thị. |
| Nền tảng | Demo Node.js 20, Express 4, PostgreSQL 16, UI vanilla; chỉ express/pg là runtime dependencies hiện tại; context không cho tự thêm runtime dependency/ORM hoặc thay auth demo. E10, E11, E14 | Đánh giá tính khả thi sau clarification; không mặc định có dịch vụ gửi tin, tác vụ nền hay tích hợp ngoài. |
| Quyền truy cập | Chỉ patient/staff; patient xem/hủy lịch của mình, staff xem tất cả, xác nhận/hủy/quản lý slot. Demo auth không phải production security, có thể giả mạo header; mật khẩu demo không bảo vệ như production. E03–E06, E09–E10 | Quyền mới đối với waiting list/ưu tiên y tế/can thiệp chưa có. Không suy ra quyền Admin/Doctor; không sử dụng dữ liệu nhạy cảm thật chỉ vì có kiểm tra role. |
| Privacy | Patient hiện có tên, điện thoại; staff list có thông tin bệnh nhân. Chưa có dữ liệu ưu tiên y tế hoặc chính sách consent/retention cho waiting list. E05–E06 | Ai được thấy ưu tiên/danh sách, nội dung gửi ra ngoài, đồng thuận, thời hạn lưu, căn cứ và môi trường dùng dữ liệu: [CẦN XÁC NHẬN]. Chưa có bằng chứng tuân thủ pháp lý. |
| Timezone | Slot dùng ngày và giờ riêng, không có timezone; UI lấy ngày theo browser; available query dùng ngày DB. Context ghi nhận server/DB UTC trong probe lịch sử. E05, E07, E09; HT-GAP-23 | Timezone bệnh viện, thời điểm hết hạn, slot trong ngày và cách hiểu X phút [CẦN XÁC NHẬN]. Không lấy timezone người soạn làm quyết định bệnh viện. |
| Giới hạn dữ liệu | Sáu bảng hiện hữu; không có waiting-list entry, thời điểm tham gia, ưu tiên y tế, offer/response. Appointment created_at là thời điểm đặt lịch, không phải thời gian bắt đầu chờ. E05 | Chưa đủ dữ liệu chạy chính sách mới hoặc đo baseline; nguồn và chất lượng dữ liệu phải được xác nhận. |
| Chất lượng lịch | Chưa chặn patient overlap, đặt slot quá khứ trực tiếp, thời gian slot không hợp lệ/overlap; update slot có race risk tĩnh. E04, E09; HT-GAP-03–05/10 | Human quyết định định nghĩa “phù hợp” và phạm vi gap cần giải quyết; không hứa đã an toàn chỉ từ invariant một slot. |
| Dữ liệu demo/kiểm thử | Startup chạy migrate/seed; seed có thể ghi đè trạng thái demo. Tests reset dữ liệu; chưa có guard an toàn đủ theo context. E08–E09, E15 | Không dùng số liệu demo làm baseline hoặc chạy test trên dữ liệu nghiệp vụ. Không khẳng định dữ liệu bền vững sau restart. |
| Quản trị quyết định | Context 10 có ưu tiên với nguyên tắc bất biến; yêu cầu truy vết, tài liệu trước code, không đổi mã quy tắc tùy ý. E11 | Workbook/câu trả lời mẫu không thay thế Human approval. Template constitution chưa điền không phải quyết định đã duyệt. E16 |

## 11. Success Criteria — business outcomes

Chưa có baseline, target, kỳ đo hoặc người chịu trách nhiệm đo được xác nhận. Dưới đây là **phép đo ứng viên do BA đề xuất** bám theo business goals, không phải tiêu chí nghiệm thu hoặc cam kết số. Không dùng số endpoint/test làm chỉ số thành công business.

| Mục tiêu | Phép đo ứng viên / căn cứ | Baseline và target | Phải xác nhận trước khi dùng |
| --- | --- | --- | --- |
| BG-01 | Thời gian thao tác staff cho một trường hợp điều phối slot trống; thời gian từ slot đủ điều kiện đến có người nhận lịch. E02, E12 | Cả hai [CẦN XÁC NHẬN] | Thời gian thao tác hay elapsed time; điểm bắt đầu/kết thúc; trường hợp không thành công; nguồn đo và kỳ đo. |
| BG-02 | Tỷ lệ slot trống đủ điều kiện được lấp lại: số slot được lấp / số slot trống đủ điều kiện trong kỳ đã thống nhất. E12 | Cả hai [CẦN XÁC NHẬN] | Định nghĩa đủ điều kiện, “được lấp” là nhận/đặt/xác nhận hay thực sự khám; slot khóa, slot hủy lại và mẫu số bằng không. |
| BG-03 | Thời gian chờ của người tham gia danh sách; phản hồi trải nghiệm của bệnh nhân. E02, E12 | Cả hai [CẦN XÁC NHẬN] | Mốc tham gia/kết thúc, người còn chờ, nhóm so sánh, phương thức hỏi, sự đồng thuận; chưa có dữ liệu trong app. |
| BG-04 | Số/tỷ lệ tình huống phân bổ không phù hợp hoặc xung đột được xác nhận sau điều phối. E02 | Cả hai [CẦN XÁC NHẬN] | Chính sách chuẩn đã duyệt, định nghĩa sai lệch, mẫu số và người đánh giá chuyên môn. |
| BG-05 | Mức độ có thể đánh giá và giải thích kết quả theo chính sách được duyệt. AI proposal hỗ trợ E02 | Tiêu chuẩn đánh giá [CẦN XÁC NHẬN] | Business Owner có chấp thuận goal/phép đo này không; bằng chứng nào đủ, ai đánh giá, giới hạn privacy. |

Kết luận “release thành công” chỉ có thể được chốt sau khi Human duyệt tập outcome, định nghĩa phép đo, baseline/target và cách thu thập khả thi. Chưa có cơ sở đặt mức giảm %, số phút hoặc doanh thu. [Q17]

## 12. Assumptions, Open Questions và Conflicts

### 12.1. Assumptions chưa được duyệt

| Mã | Giả định làm việc của AI | Nếu sai / quyết định cần có |
| --- | --- | --- |
| A01 | Phân tích trước hết trong nền MedBook demo, chưa phải triển khai bệnh viện thật. E01, E14 | Nếu mục tiêu production: cần duyệt lại scope, auth/privacy và tính khả thi; Q18. |
| A02 | “Danh sách chờ” trong mô tả thủ công chỉ xác nhận có nhu cầu vận hành, không chứng minh có dữ liệu số sẵn để nhập. E02 | Xác minh danh sách thật, chủ sở hữu, chất lượng và cách tham gia; Q03, Q05. |
| A03 | Người đại diện Medical Staff/Operations/chuyên môn sẽ được chỉ định để duyệt chính sách. | Chưa có tên hoặc thẩm quyền; không thể đóng clarification dựa trên câu trả lời mẫu; Q04, Q17. |
| A04 | Các mục ứng viên ở mục 8 là đối tượng phân tích, chưa phải cam kết release. | Business Owner phải chọn phạm vi và phần hoãn; Q01, Q18. |

### 12.2. Open Questions cho Human

Tất cả câu hỏi ở trạng thái **OPEN — [CẦN XÁC NHẬN]**. Bên trả lời là đề xuất, chưa phải phân công đã nhận.

| Mã | Câu hỏi cần quyết định | Bên trả lời đề xuất | Ảnh hưởng |
| --- | --- | --- | --- |
| Q01 | Release nhằm lấp slot cho người chưa có lịch, chuyển người đã có lịch, hay cả hai? Phạm vi đổi lịch cụ thể là gì? | Business Owner, Staff | BP-04; scope, C01 |
| Q02 | Những trường hợp available nào được điều phối: hủy booked/confirmed, slot mới, mở khóa, đổi lịch bác sĩ? Slot bị khóa/ngừng khám xử lý thế nào? | Operations, Staff | BP-01; trigger và ngoại lệ |
| Q03 | Quy trình thủ công thật gồm bước nào, ai làm, danh sách nằm ở đâu, khối lượng bao nhiêu, khó khăn nào đã được ghi nhận? | Staff, Operations | BP-02/BP-05; kiểm chứng case |
| Q04 | Ai có thẩm quyền xác lập ưu tiên y tế? Ý nghĩa và nguồn của ưu tiên là gì, ai được sửa/ghi đè và chịu trách nhiệm? | Đơn vị chuyên môn, Owner | BP-03; an toàn/công bằng |
| Q05 | Ai được tham gia/quản lý/rời danh sách? Một người có thể chờ nhiều nhu cầu không? Mốc bắt đầu và kết thúc chờ là gì? | Staff, Operations, Patient | BG-03/BG-04; dữ liệu |
| Q06 | Ba tiêu chí được kết hợp/thứ tự hóa thế nào? Đồng hạng, thiếu dữ liệu, không có người phù hợp xử lý ra sao? | Chuyên môn, Operations | BP-03; câu trả lời mẫu workbook chưa phải phê duyệt |
| Q07 | “Phù hợp” và “xung đột” tính theo bác sĩ/chuyên khoa, loại khám, thời gian nào; kiểm tra lịch trong/ngoài MedBook đến đâu? | Staff, chuyên môn | BG-04; C02 |
| Q08 | X là bao lâu, cố định hay theo tình huống? Tính từ thời điểm nào, theo timezone nào; ngoài giờ/không liên lạc được tính ra sao? | Operations, Owner | BG-01/BG-03; timeout |
| Q09 | Trong khi chờ phản hồi, ai còn có thể đặt slot? Nếu nhiều thao tác/đề xuất/ phản hồi muộn tranh cùng slot thì bên nào quyết định kết quả? | Operations, Staff | Tính nhất quán, BG-04 |
| Q10 | Khi từ chối/hết hạn/hết người phù hợp, người đó còn trong danh sách không, ai tiếp quản và có can thiệp thủ công không? | Staff, Operations | BP-02; quy trình ngoại lệ |
| Q11 | “Tất cả các bên” gồm ai; gửi lúc nào, qua kênh nào, nội dung gì? Thông báo bác sĩ có thuộc release không; demo hay tích hợp thật? | Owner, Staff, Doctor, privacy | BP-04; C01/C07 |
| Q12 | Nếu người nhận có lịch cũ, lịch cũ bị ảnh hưởng khi nào, ai đồng ý? Có cho staff chuyển lịch thay bệnh nhân không? Giữ nguyên khả năng hủy confirmed không? | Staff, Patient, Operations | BP-04; quyền/đồng thuận |
| Q13 | Admin/Doctor là stakeholder ngoài hệ thống hay cần actor mới? Ai được xem danh sách, ưu tiên và can thiệp điều phối? | Owner, Operations | Scope và quyền |
| Q14 | Dữ liệu y tế/liên hệ nào được phép dùng và chia sẻ? Consent, lưu giữ, truy cập và môi trường demo/real data được ai duyệt? | Privacy, chuyên môn, Owner | Constraints privacy |
| Q15 | Timezone nghiệp vụ chuẩn là gì? Slot trong ngày đã qua, thay đổi ngày/giờ và khoảng cách tối thiểu trước giờ khám được hiểu ra sao? | Operations | HT-GAP-04/23; BG-04 |
| Q16 | Những gap hiện hữu nào bắt buộc xử lý để release này được chấp nhận; thay đổi nào cần ngoại lệ backward compatibility? | Owner, Delivery/QA, Staff | C02–C06; scope |
| Q17 | Ai duyệt/đo outcome, baseline/target và kỳ đo? Có nguồn dữ liệu hay quan sát nào kiểm chứng các pain point? | Owner, Operations | BP-05; mục 11 |
| Q18 | Release là demo hay triển khai thật, ưu tiên gì và giới hạn nguồn lực/thời hạn nào? Ai ký duyệt phạm vi và quyết định hoãn? | Owner, Operations | A01/A04; toàn bộ scope |

### 12.3. Conflicts cần giải quyết

Mỗi hàng dưới mang trạng thái **[CONFLICT — HUMAN CONFIRMATION REQUIRED]**. Không chọn mô tả mong muốn để thay thế bằng chứng code.

| Mã | Phía mô tả/kỳ vọng | Phía hiện trạng/nguồn khác | Cách giữ trong tài liệu và quyết định cần có |
| --- | --- | --- | --- |
| C01 | Workbook “Hiện trạng hệ thống” nêu đổi lịch, Admin, thông báo; rules nêu staff đổi lịch và thông báo bác sĩ khi xác nhận. | Code chỉ patient/staff, không có workflow chuyển appointment sang slot khác hoặc gửi thông báo tới bác sĩ. Workbook cũng có đoạn nói chỉ hai role. E04–E07, E12 | Không coi là đã có. Human xác nhận workbook mô tả mục tiêu hay hiện trạng mong đợi; Q01/Q11/Q13. |
| C02 | Workbook coi bệnh nhân không thể có hai lịch trùng thời gian là rule hiện hữu. | Code chỉ chống hai appointment active trên cùng slot; HT-GAP-03 ghi nhận không kiểm tra patient overlap. E04–E05, E09, E12 | Giữ là gap, không “Confirmed rule đã enforce”; Q07/Q16 quyết định phạm vi khắc phục. |
| C03 | HT-GAP-19 nói chưa có tài liệu quy định hủy confirmed; chú thích HT-AC-06.6 gắn test với hủy confirmed. | Data-model §5.1 mô tả confirmed→cancelled cho patient/staff; prod §6 cho hủy khi chưa cancelled; code cho phép. Test mở lại slot hủy appointment 1 được seed booked, không chứng minh confirmed cancellation. E03–E05, E08–E09, E15 | Hiệu chỉnh Working Context: có mô tả cho phép, có hành vi code, **chưa có test riêng chứng minh nhánh confirmed**. Human chốt ý định giữ hành vi/trigger, QA làm rõ coverage; Q02/Q12/Q16. |
| C04 | Data-model §7 và ADR-005 mô tả seed idempotent/không ghi đè dữ liệu theo ý định tài liệu. | Seed thực tế cập nhật ngày/giờ/trạng thái dữ liệu demo khi startup; HT-GAP-01/02 ghi nhận ghi đè và rủi ro lỗi unique. E05, E09–E10, E15 | Không khẳng định dữ liệu lịch vận hành được bảo toàn; Human quyết định môi trường và phạm vi liên quan, Q16/Q18. |
| C05 | HT-GAP-20/context 10 coi các read route bỏ qua service là lệch nguyên tắc. | ADR-006 mục “Ngoại lệ được phép: bỏ qua tầng Service” và backend-flows §1 cho phép bốn read endpoint đó. E06, E09–E11 | Xung đột tài liệu về constraint, không phải business feature. Context 10 có ưu tiên cho thay đổi mới; không tự mở công việc tái cấu trúc ở bước này. |
| C06 | Workbook metrics/use case có pending count riêng; cách mô tả “lịch của tôi” có thể khiến hiểu là tổng mọi trạng thái. | UI patient đếm lịch không cancelled, staff đếm danh sách kể cả cancelled; không có metric pending riêng như workbook. E07, E12 | Không lấy số UI làm baseline thời gian chờ hoặc công suất; Q17 xác nhận định nghĩa phép đo. |
| C07 | Yêu cầu mới muốn thông báo đầy đủ các bên; workbook mô tả đã có notification. | Phạm vi demo/prod hiện tại không có SMS/email thật hoặc tích hợp ngoài; code chỉ toast cục bộ. E01–E02, E07, E14 | Đây là xung đột giữa phạm vi cũ và nhu cầu mới, không phải bằng chứng phải loại bỏ thông báo. Human chọn kênh/phạm vi phù hợp; Q11/Q18. |

Mẫu “Answered: ưu tiên khẩn cấp rồi thời gian đăng ký” trong workbook chỉ là **ví dụ**; không dùng để đóng Q04/Q06. Rủi ro race tại HT-GAP-10 là nhận định phân tích tĩnh, không được đổi thành sự cố production đã quan sát. [E09, E12]

## 13. Evidence map

Các link tương đối tính từ thư mục chứa tài liệu này. Section/mã được ghi kèm để truy vết; khi có nhiều nguồn, code chứng minh hành vi, context/workbook chứng minh mô tả hoặc ý định — không thay thế lẫn nhau.

| Mã | File/section hoặc mã nguồn | Kết luận được hỗ trợ |
| --- | --- | --- |
| E01 | [README](README.md); [prod](doc/prod.md), §1/§3/§6/§8; [Context README](context/boi-canh-chung/README.md); [01 — phạm vi](context/boi-canh-chung/01-pham-vi-va-boi-canh.md) | Demo, actor/use case nền, các giới hạn sản phẩm; mục 1/6/9/10, A01. |
| E02 | [Yêu cầu chức năng mới](context/yeu-cau-chuc-nang-moi.md), “Bối cảnh”, “Vấn đề”, “Yêu cầu mới” | Nguồn trực tiếp của manual calls/messages, matching, X phút, chuyển người, conflict/notification; BP-01–04, BG-01/03/04, scope ứng viên. |
| E03 | [02 — quy tắc](context/boi-canh-chung/02-quy-tac-nghiep-vu.md), HT-BR-01–16; [03 — story/criteria hiện hữu](context/boi-canh-chung/03-user-story-va-tieu-chi.md), đặc biệt HT-AC-06.6 | Chính sách được context mô tả và annotation coverage; luồng, constraints, C03. Chỉ tham chiếu các mã cũ, không tạo story/criteria mới. |
| E04 | [appointmentService](src/services/appointmentService.js), bookAppointment/confirmAppointment/cancelAppointment; [slotService](src/services/slotService.js), createSlot/updateSlot | Transaction, ownership, trạng thái, mở lại slot, thiếu patient-overlap và kiểm tra slot quá khứ; mục 2/10, C01–C03. |
| E05 | [04 — dữ liệu](context/boi-canh-chung/04-du-lieu.md); [data-model](doc/data-model.md), §5.1/§7; [migrate](src/db/migrate.js), bảng và partial unique index | Sáu entity, hai role, trường dữ liệu và giới hạn ưu tiên/thời gian chờ; BP-03, privacy/timezone, C03/C04. |
| E06 | [05 — API hiện hữu](context/boi-canh-chung/05-api.md); [06 — thành phần/luồng](context/boi-canh-chung/06-thanh-phan-va-luong.md); [backend-flows](doc/backend-flows.md), §1 và luồng đặt/hủy/xác nhận; [routes](src/routes/); [repositories](src/repositories/); [middleware](src/middleware/); [authService](src/services/authService.js) | Inventory chức năng hiện hữu, read filters, joins, current_date, quyền; 16 endpoint hiện hữu, không có waiting-list/rescheduling/notification workflow. Không đề xuất endpoint mới. |
| E07 | [public](public/), đặc biệt [patient view](public/js/views/patient.js), [staff view](public/js/views/staff.js), [api helpers](public/js/api.js), [main](public/js/main.js), cùng [login](public/js/views/login.js), [state](public/js/state.js), [ui](public/js/ui.js), [HTML](public/index.html), [CSS](public/styles.css) | UI hiện có, toast, reload, metric và ngày browser; C01/C06/C07; không thấy waiting list/offer UI. |
| E08 | [api.test.js](tests/api.test.js), 14 integration tests; before/beforeEach reset; test booking/cancel/confirm/reopen/concurrent booking | Test hiện hữu hỗ trợ invariant và quyền cơ bản. Concurrent test dùng cùng patient; reopen-after-cancel dùng appointment 1 booked. Không tuyên bố test toàn bộ patient overlap, confirmed cancellation hoặc waiting list. |
| E09 | [08 — khoảng trống](context/boi-canh-chung/08-khoang-trong.md), HT-GAP-01–23; [09 — truy vết](context/boi-canh-chung/09-truy-vet.md) | Rủi ro và coverage mô tả, BP-04/BP-05; C02–C05; probe lịch sử không phải kiểm chứng lại trong lượt này. |
| E10 | [ADR index](doc/adr/README.md); [001 — no ORM](doc/adr/001-no-orm.md); [002 — demo auth](doc/adr/002-demo-auth.md); [003 — slot status](doc/adr/003-slot-status-denormalized.md); [004 — transaction](doc/adr/004-transaction-lock-booking.md); [005 — migration](doc/adr/005-migration-strategy.md); [006 — layering](doc/adr/006-layered-architecture.md), “Ngoại lệ được phép”; [007 — frontend](doc/adr/007-vanilla-frontend.md) | Quyết định hiện hữu làm constraint, slot bị khóa không có appointment, concurrency; C04/C05. Không tạo quyết định kiến trúc mới. |
| E11 | [10 — nguyên tắc/ràng buộc](context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md), nguyên tắc I–VIII và phần ưu tiên | Compatibility, dependency/stack, ownership, dữ liệu/transaction và truy vết; mục 8–10; C05. |
| E12 | [WB-2 1.docx](<../WB-2 1.docx>), “Hiện trạng hệ thống”, Actors, Business Rules, Use Cases; “Business Problem”, “Business Goals”; Activity 1, Step 1–3 | Business context và tác động định tính, BG-01–03; khác biệt workbook/code C01/C02/C06/C07; câu trả lời mẫu ưu tiên chưa được Human duyệt. |
| E13 | [Activity 1 prompts](../ACTIVITY-1-REQUIREMENT-PROMPTS.md), phần Business Context/Business Problem Canvas, dòng 102–131; Working Context trong hội thoại trước (không có file nguồn độc lập) | Phạm vi deliverable và yêu cầu Human-in-the-loop; không dùng summary hội thoại thay chứng cứ gốc. |
| E14 | [07 — phi chức năng/cấu hình](context/boi-canh-chung/07-phi-chuc-nang-va-cau-hinh.md); [package.json](package.json); [cicd](doc/cicd.md), §1/§2/§8 | Nền demo, dependency, CI không phải production; không chứng minh rollout, đo lường hoặc gửi tin thật. |
| E15 | [server](server.js), migrateAndSeed/start; [seed](src/db/seed.js), reset và upsert slot/appointment; [pool](src/db/pool.js); [validate](src/utils/validate.js); [errors](src/errors.js) | Startup/data safety và giới hạn validation/error; C03/C04, constraints dữ liệu demo. |
| E16 | [Constitution template](.specify/memory/constitution.md) | Template chưa điền, không phải constitution/phạm vi đã được Human phê duyệt. |

**Giới hạn chứng cứ:** Không tìm thấy tài liệu baseline/target, quy trình vận hành đã ký, chính sách ưu tiên y tế đã duyệt, consent/retention, roster người phê duyệt hoặc quyết định release trong nguồn đã đối chiếu. Các nội dung này là [CẦN XÁC NHẬN], không phải khẳng định tổ chức ngoài repo không có chúng.

## 14. Human Approval Checklist

Các ô để trống có chủ ý. Chưa có Human approval được ghi nhận.

- [ ] Business Owner xác nhận BP-01–BP-05 phản ánh đúng vấn đề và mức ưu tiên; phân biệt tác động định tính với kết quả đo.
- [ ] Medical Staff xác nhận luồng hiện tại, nơi lưu danh sách thủ công và các bước liên hệ/cập nhật thật; bổ sung bằng chứng Q03.
- [ ] Operations xác nhận nguồn slot đủ điều kiện, slot khóa, hủy confirmed, timezone và các ngoại lệ.
- [ ] Human giải quyết C01–C07 hoặc chấp thuận giữ mở với người phụ trách và ảnh hưởng rõ ràng.
- [ ] Đơn vị chuyên môn nhận trách nhiệm trả lời ưu tiên y tế/matching; không lấy ví dụ workbook làm chính sách.
- [ ] Business Owner duyệt BG-01–BG-04 và quyết định chấp nhận/loại BG-05 đề xuất.
- [ ] Business Owner chốt phạm vi release, ranh giới rescheduling, Admin/Doctor, thông báo và những phần hoãn; không chỉ duyệt tên chức năng.
- [ ] Đầu mối có thẩm quyền xác nhận quyền truy cập, privacy và giới hạn dùng dữ liệu demo/thật.
- [ ] Delivery/QA và Owner thống nhất constraint compatibility và những gap phải đưa vào clarification; không tự sửa code từ tài liệu này.
- [ ] Operations/Owner duyệt định nghĩa outcome, nguồn dữ liệu, baseline/target hoặc kế hoạch xác lập chúng; không để số liệu giả định thành cam kết.
- [ ] Chỉ định người trả lời Q01–Q18 và người có quyền đóng từng quyết định; phần chưa biết tiếp tục ghi [CẦN XÁC NHẬN].
- [ ] Human cho phép chuyển sang clarification với danh sách câu hỏi còn mở; việc chuyển bước không đồng nghĩa phê duyệt requirement cuối cùng.

| Mục ký duyệt | Giá trị |
| --- | --- |
| Người duyệt business / thẩm quyền | [CẦN XÁC NHẬN] |
| Đại diện Medical Staff / Operations / chuyên môn / privacy | [CẦN XÁC NHẬN] |
| Quyết định | Chưa ghi nhận: approve context / revise / defer |
| Phạm vi được duyệt và phần chưa duyệt | [CẦN XÁC NHẬN] |
| Ngày, phiên bản và bằng chứng phê duyệt | [CẦN XÁC NHẬN] |

**Kết luận:** Tài liệu là đầu vào cho Human review và clarification; chưa có chính sách mới, scope release cuối cùng hoặc requirement được tự động phê duyệt.
