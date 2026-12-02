# Phân tích Yêu cầu Thô & Bộ Câu hỏi Làm rõ (Clarification Questions)
## Tính năng: Quản lý Linh hoạt Danh sách Chờ (Waiting List) — MedBook

> **Tài liệu:** `bai-nop/day2/01-clarification-questions.md`  
> **Nguồn đầu vào:** `context/yeu-cau-chuc-nang-moi.md` (mục "Yêu cầu mới")  
> **Đối chiếu hiện trạng:** `context/boi-canh-chung/` (10 tài liệu bối cảnh hiện trạng MedBook)  
> **Nguyên tắc áp dụng:** Tuân thủ Hiến chương MedBook (`constitution.md` - Nguyên tắc VI: Không tự bịa quy tắc, mọi điểm chưa rõ phải hỏi stakeholder với nhãn `[CẦN XÁC NHẬN]`).

---

## 1. Những điều còn mơ hồ (Ambiguities)

1. **Thời gian phản hồi "X phút"**:
   - Yêu cầu ghi *"bệnh nhân phản hồi trong X phút"*, nhưng không xác định giá trị cụ thể của X, cũng không nêu rõ X là tham số cố định toàn hệ thống hay cấu hình linh động theo chuyên khoa/khung giờ.
   - Thời gian tính từ thời điểm tạo đề xuất (offer created) hay từ lúc bệnh nhân nhận được thông báo?
2. **Khái niệm "Mức độ ưu tiên y tế"**:
   - Yêu cầu nêu *"tiêu chí chọn: mức độ ưu tiên y tế"*, nhưng không định nghĩa thang đo ưu tiên gồm mấy mức (ví dụ: Cấp cứu / Khẩn cấp / Bình thường hay điểm số 1-5).
   - Ai là người có thẩm quyền gán mức ưu tiên này (bệnh nhân tự khai báo triệu chứng hay nhân viên/bác sĩ sàng lọc y tế)?
3. **Cách tính và trọng số của "Thời gian chờ"**:
   - Yêu cầu nêu ưu tiên theo *"thời gian chờ"*, nhưng chưa rõ tính từ thời điểm bệnh nhân đăng ký vào danh sách chờ (FIFO) hay khoảng thời gian bệnh nhân mong muốn được khám.
   - Khi kết hợp 3 tiêu chí: *mức ưu tiên y tế*, *thời gian chờ*, *sự phù hợp chuyên khoa/bác sĩ*, trọng số ưu tiên sắp xếp cụ thể như thế nào? (Tiêu chí nào xét trước, tiêu chí nào xét sau).
4. **"Sự phù hợp chuyên khoa / bác sĩ"**:
   - Khi bệnh nhân vào danh sách chờ, họ đăng ký theo *bác sĩ chỉ định cụ thể* hay chỉ cần *đúng chuyên khoa* (bác sĩ nào trong khoa cũng được)?
   - Nếu bệnh nhân đăng ký bác sĩ A, slot trống của bác sĩ B cùng chuyên khoa có được đề xuất không?
5. **Cơ chế "Hệ thống tự động xác định"**:
   - Tự động kích hoạt ngay tức thì (event-driven) khi có sự kiện slot chuyển sang khả dụng, hay chạy theo chu kỳ định kỳ (batch job / scheduler)?
6. **"Thông báo đầy đủ cho tất cả các bên"**:
   - "Tất cả các bên" bao gồm những ai? (Bệnh nhân nhận slot, bệnh nhân bị từ chối/hết hạn, bác sĩ phụ trách slot, nhân viên điều phối?).
   - Kênh thông báo là gì trong khi MedBook hiện tại chỉ là ứng dụng web demo, không có tích hợp dịch vụ SMS/Email gateway của bên thứ ba?

---

## 2. Những điều còn thiếu (Missing Requirements)

1. **Quy trình đưa bệnh nhân vào danh sách chờ (Entry creation)**:
   - Thiếu đặc tả màn hình/API để đưa bệnh nhân vào danh sách chờ: Bệnh nhân tự đăng ký khi thấy hết slot, hay nhân viên y tế thêm vào từ quầy tiếp đón?
   - Cần lưu trữ các trường dữ liệu nào trong một bản ghi danh sách chờ (bệnh nhân, chuyên khoa, bác sĩ mong muốn, ngày mong muốn, khung giờ mong muốn, mức ưu tiên, ghi chú triệu chứng)?
2. **Mô hình trạng thái (State Machine) của Danh sách chờ và Lời mời (Offer)**:
   - Thiếu định nghĩa các trạng thái của một yêu cầu chờ (`waiting_list_entries`: ví dụ `waiting`, `offered`, `booked`, `cancelled`, `expired`).
   - Thiếu định nghĩa các trạng thái của lời đề xuất (`offers`: ví dụ `pending`, `accepted`, `rejected`, `expired`, `revoked`).
3. **Điều kiện kích hoạt thuật toán khớp danh sách chờ**:
   - Thuật toán kích hoạt khi nào? Chỉ khi slot bị hủy (`booked` → `available`), khi nhân viên mở lại slot, hay cả khi nhân viên tạo mới một slot khám tương lai?
4. **Quy tắc thời gian tối thiểu trước giờ khám (Lead time threshold)**:
   - Chưa quy định khoảng cách tối thiểu từ lúc slot trống đến giờ khám thực tế để kích hoạt đề xuất. Nếu một slot khám lúc 08:00 bị hủy lúc 07:50 (còn 10 phút), hệ thống có còn gửi đề xuất cho bệnh nhân không?
5. **Quyền sở hữu và phân quyền (RBAC & Ownership)**:
   - Theo Hiến chương MedBook, quyền sở hữu dữ liệu phải được kiểm soát ở tầng service. Chưa có quy định: Bệnh nhân có được tự hủy yêu cầu chờ của mình không? Nhân viên có quyền hủy/chuyển đổi thay bệnh nhân không?
6. **Số lượng đề xuất đồng thời cho một bệnh nhân**:
   - Một bệnh nhân có thể nhận cùng lúc nhiều đề xuất cho các slot khác nhau không, hay tối đa chỉ 1 đề xuất pending tại một thời điểm?

---

## 3. Các trường hợp biên chưa được đề cập (Edge Cases)

1. **Danh sách chờ rỗng (No matching candidate)**:
   - Khi một slot chuyển thành `available` nhưng danh sách chờ không có bệnh nhân nào phù hợp (hoặc hàng chờ trống hoàn toàn), slot sẽ giữ trạng thái gì? Hệ thống xử lý ra sao?
2. **Tất cả bệnh nhân trong hàng chờ đều từ chối hoặc để hết hạn (All candidates exhausted)**:
   - Sau khi đã duyệt qua hết tất cả bệnh nhân hợp lệ trong hàng chờ mà không ai nhận, số phận của slot khám sẽ ra sao? Có quay lại mở công khai cho người dùng vãng lai đặt lịch không?
3. **Bệnh nhân có lịch khám khác trùng giờ (Scheduling Conflict)**:
   - Nếu ứng viên phù hợp nhất trong danh sách chờ đã có một lịch khám khác (ở chuyên khoa khác hoặc cùng chuyên khoa) trùng hoặc sát giờ với slot vừa trống, hệ thống xử lý thế nào? (Bỏ qua xét người kế tiếp, hay vẫn gửi đề xuất kèm cảnh báo hủy lịch cũ?).
4. **Hai hoặc nhiều slot trống xuất hiện đồng thời (Concurrent freed slots)**:
   - Khi 2 slot của cùng 1 chuyên khoa trống cùng lúc, nếu ứng viên X đứng đầu hàng chờ, hệ thống gửi cả 2 lời mời hay chỉ gửi slot sớm nhất? Tránh việc 1 bệnh nhân chiếm giữ nhiều đề xuất gây nghẽn hàng chờ.
5. **Tranh chấp đồng thời khi bệnh nhân phản hồi đúng thời khắc hết hạn (Race condition at expiry)**:
   - Bệnh nhân bấm nút "Chấp nhận" ở giây thứ 59 của phút thứ X, đúng thời điểm tiến trình quét hết hạn (expiry sweeper) chạy. Ai sẽ được ưu tiên?
6. **Slot bị tác động từ bên ngoài khi đang trong trạng thái gửi đề xuất (`offered`)**:
   - Trong thời gian chờ bệnh nhân phản hồi (X phút), nếu bác sĩ xin nghỉ đột xuất hoặc nhân viên thao tác xóa/khóa slot, hệ thống có thu hồi (revoke) đề xuất đang pending không?
7. **Bệnh nhân từ chối đề xuất (Offer Rejection)**:
   - Khi bệnh nhân chủ động bấm "Từ chối", họ có bị xóa khỏi danh sách chờ không, hay vẫn được giữ trong hàng chờ để chờ slot tiếp theo? Nếu giữ lại, họ có bị hạ mức ưu tiên không?

---

## 4. Bộ Câu hỏi Làm rõ dành cho Stakeholders (Clarification Questions)

Dưới đây là 9 câu hỏi then chốt cần Stakeholder (Bác sĩ trưởng khoa, Nhân viên điều phối, Quản lý sản phẩm) phản hồi chính thức trước khi tiến hành viết đặc tả chi tiết.

### CQ-01: Thời hạn phản hồi đề xuất (Offer TTL) là bao nhiêu phút và cấu hình ở đâu?
- **Lý do quan trọng**: Quyết định trực tiếp đến trải nghiệm người bệnh (quá ngắn sẽ bỏ lỡ) và tỷ lệ lấp đầy slot của bệnh viện (quá dài sẽ làm lãng phí slot nếu bệnh nhân không phản hồi).
- **Người trả lời**: Quản lý điều hành phòng khám / PO.
- **Phương án mặc định đề xuất**: **15 phút**. Cấu hình qua biến môi trường `OFFER_TTL_MINUTES=15` để dễ dàng điều chỉnh giữa môi trường thử nghiệm và vận hành thực tế.

### CQ-02: Thang đo mức ưu tiên y tế gồm mấy mức, do ai gán và dựa trên tiêu chí nào?
- **Lý do quan trọng**: Ảnh hưởng trực tiếp đến công bằng y tế và thuật toán sắp xếp ứng viên. Nếu bệnh nhân tự khai báo mà không kiểm duyệt sẽ dẫn đến tình trạng ai cũng tự nhận mức khẩn cấp.
- **Người trả lời**: Bác sĩ trưởng khoa / Nhân viên y tế tiếp đón.
- **Phương án mặc định đề xuất**: **3 mức: `urgent` (khẩn cấp) > `high` (ưu tiên cao) > `normal` (thông thường)**. Do nhân viên y tế/điều dưỡng gán khi tiếp nhận và đưa bệnh nhân vào danh sách chờ. Mặc định nếu không chỉ định là `normal`.

### CQ-03: Thứ tự ưu tiên (Tie-breaking Rule) khi khớp ứng viên trong danh sách chờ được quy định cụ thể như thế nào?
- **Lý do quan trọng**: Thuật toán khớp bắt buộc phải mang tính tất định (deterministic), không ngẫu nhiên để đảm bảo tính minh bạch, nhất quán và có thể kiểm thử tự động.
- **Người trả lời**: PO / Bác sĩ trưởng khoa.
- **Phương án mặc định đề xuất**: Sắp xếp theo thứ tự ưu tiên giảm dần:
  1. `priority`: `urgent` trước, đến `high`, cuối cùng là `normal`.
  2. `created_at`: Thời gian vào danh sách chờ sớm hơn được ưu tiên trước (FIFO theo cùng mức ưu tiên).
  3. `id`: ID nhỏ hơn ưu tiên trước (lớp phòng thủ cuối cùng chống ngẫu nhiên).

### CQ-04: Sự kiện nào kích hoạt thuật toán duyệt danh sách chờ?
- **Lý do quan trọng**: Tránh lãng phí tài nguyên tính toán và xác định đúng ranh giới tích hợp với 16 endpoint hiện có theo Nguyên tắc I của Hiến chương.
- **Người trả lời**: Kiến trúc sư hệ thống / PO.
- **Phương án mặc định đề xuất**: **Chỉ kích hoạt khi một slot đang `booked` chuyển về khả dụng do bệnh nhân/nhân viên hủy lịch hẹn, hoặc khi nhân viên mở lại slot bị khóa**. Việc tạo mới slot hàng loạt hoặc seed dữ liệu ban đầu KHÔNG kích hoạt duyệt danh sách chờ.

### CQ-05: Khi bệnh nhân đã có một lịch hẹn khác bị trùng giờ với slot đề xuất thì xử lý ra sao?
- **Lý do quan trọng**: Tránh đặt chồng chéo lịch hẹn (hiện trạng hệ thống chưa có ràng buộc chống trùng giờ - khoảng trống HT-GAP-03).
- **Người trả lời**: Quản lý phòng khám / PO.
- **Phương án mặc định đề xuất**: **Hệ thống tự động bỏ qua ứng viên này và xét ngay bệnh nhân kế tiếp trong danh sách chờ**. Bệnh nhân bị bỏ qua vẫn được giữ nguyên vị trí trong hàng chờ cho các khung giờ khác không bị trùng.

### CQ-06: Bệnh nhân từ chối hoặc để hết hạn đề xuất thì yêu cầu chờ của họ được xử lý như thế nào?
- **Lý do quan trọng**: Quyết định vòng đời của bản ghi chờ, tránh việc gửi liên tục một slot không mong muốn cho cùng một người.
- **Người trả lời**: Quản lý điều hành / PO.
- **Phương án mặc định đề xuất**:
  - Đề xuất cũ chuyển thành `rejected` hoặc `expired`.
  - Hệ thống chuyển ngay sang đề xuất cho bệnh nhân tiếp theo.
  - Bệnh nhân từ chối hoặc để hết hạn **vẫn được giữ lại trong danh sách chờ** ở trạng thái `waiting`, nhưng **tuyệt đối không đề xuất lại chính slot mà họ vừa từ chối/hết hạn**.

### CQ-07: Kênh thông báo đề xuất và tiếp nhận phản hồi được triển khai qua phương thức nào?
- **Lý do quan trọng**: Ràng buộc kỹ thuật của dự án (Node/Express/Postgres thuần, không thêm third-party SMS/Email runtime library theo Nguyên tắc II của Hiến chương).
- **Người trả lời**: Kỹ sư trưởng / PO.
- **Phương án mặc định đề xuất**: **Thông báo trực tiếp trong ứng dụng web (In-app notification)**. Bệnh nhân đăng nhập sẽ thấy banner/hộp thoại đề xuất slot thông qua cơ chế Polling API (`GET /api/my-offers`), có 2 nút bấm thao tác trực tiếp: "Chấp nhận" và "Từ chối".

### CQ-08: Ngưỡng thời gian tối thiểu (Lead Time) trước khi bắt đầu slot khám để dừng gửi đề xuất là bao nhiêu?
- **Lý do quan trọng**: Nếu slot khám diễn ra quá gấp (ví dụ chỉ còn 15–20 phút), bệnh nhân trong danh sách chờ không thể kịp di chuyển đến bệnh viện, dẫn đến việc slot chắc chắn bị bỏ trống.
- **Người trả lời**: Bác sĩ trưởng khoa / Quản lý phòng khám.
- **Phương án mặc định đề xuất**: **30 phút**. Nếu thời gian bắt đầu của slot cách thời điểm hiện tại dưới 30 phút, hệ thống sẽ KHÔNG tạo đề xuất danh sách chờ mà giữ nguyên slot ở trạng thái `available` cho bệnh nhân vãng lai tại viện.

### CQ-09: Khi tất cả bệnh nhân trong danh sách chờ đều từ chối hoặc danh sách chờ rỗng, trạng thái slot sẽ là gì?
- **Lý do quan trọng**: Đảm bảo trạng thái slot luôn nhất quán, không bị treo ở trạng thái chờ đợi không xác định.
- **Người trả lời**: PO / Quản lý phòng khám.
- **Phương án mặc định đề xuất**: Slot quay trở lại trạng thái khả dụng bình thường (`status = 'available'`), mở cho bất kỳ bệnh nhân nào đặt lịch thông thường trên cổng web.

---

## 5. Kết luận & Khuyến nghị bước tiếp theo

Tài liệu này xác lập ranh giới rõ ràng giữa **những gì đã biết** và **những gì cần quyết định** trước khi tiến hành viết đặc tả chi tiết. Toàn bộ các câu hỏi trên đều có phương án mặc định bám sát các ràng buộc của Hiến chương dự án (không phá vỡ API cũ, không thêm dependency, xử lý an toàn đồng thời).

**Khuyến nghị thực hiện tiếp theo:**
1. Trình bộ câu hỏi này cho Stakeholder để chốt quyết định chính thức.
2. Thực hiện lệnh `/speckit-specify` để sinh đặc tả tính năng (`specs/001-waiting-list/spec.md`) dựa trên các quyết định đã thống nhất.
