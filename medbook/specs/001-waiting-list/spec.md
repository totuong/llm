# Feature Specification: Quản lý Linh hoạt Danh sách Chờ (Waiting List)

**Feature Branch**: `001-waiting-list`

**Created**: 2026-11-25

**Status**: Draft (Updated per Review Log 02-ai-errors-log.md)

**Input**: User description: "Quản lý linh hoạt danh sách chờ (waiting list) cho MedBook. Hiện hệ thống không có cơ chế nào khi một khung giờ khám trống đột ngột; nhân viên phải gọi/nhắn từng bệnh nhân. Tính năng mới: khi một slot trở nên khả dụng (do hủy lịch hoặc nhân viên mở lại slot), hệ thống tự xác định bệnh nhân phù hợp nhất trong danh sách chờ theo mức ưu tiên y tế, thời gian chờ và sự phù hợp chuyên khoa/bác sĩ; gửi đề xuất cho bệnh nhân; bệnh nhân phản hồi trong X phút; nếu từ chối hoặc không phản hồi thì chuyển sang bệnh nhân kế tiếp; xử lý xung đột lịch; thông báo đầy đủ cho các bên (bệnh nhân, nhân viên). Vai trò: bệnh nhân (patient), nhân viên (staff). Cần ít nhất 3 user story chính + acceptance criteria Given-When-Then (happy path và edge case: danh sách chờ trống, tất cả từ chối, hết hạn, xung đột lịch, hai người cùng nhận). Giữ nguyên mọi hành vi hiện có của MedBook; tuân thủ constitution."

## Clarifications

### Session 2026-11-25

- Q: Thời gian phản hồi đề xuất X là bao nhiêu phút và cấu hình ở đâu? → A: X = 15 phút, được cấu hình bằng biến môi trường `OFFER_TTL_MINUTES`.
- Q: Mức độ ưu tiên y tế được phân chia mấy mức và do ai gán? → A: 3 mức `urgent` > `high` > `normal`; do nhân viên y tế (staff) gán khi tiếp nhận và thêm bệnh nhân vào danh sách chờ. Mặc định là `normal`.
- Q: Thứ tự ưu tiên và thuật toán chọn ứng viên phù hợp trong danh sách chờ như thế nào? → A: Sắp xếp theo: mức ưu tiên y tế giảm dần → thời gian vào danh sách chờ tăng dần (`created_at` ASC, FIFO) → `id` tăng dần. Không chọn ngẫu nhiên (random), không FIFO thuần túy.
- Q: Tiêu chí phù hợp chuyên khoa và bác sĩ được xác định ra sao? → A: Ứng viên phải cùng chuyên khoa với slot khám; nếu bệnh nhân có chọn bác sĩ cụ thể thì bắt buộc phải đúng bác sĩ đó.
- Q: Sự kiện nào kích hoạt thuật toán duyệt danh sách chờ? → A: Chỉ kích hoạt khi slot chuyển về trạng thái `available` do hủy lịch hẹn hoặc do nhân viên mở lại slot. Slot mới tạo hoặc dữ liệu seed KHÔNG kích hoạt.
- Q: Xử lý thế nào khi ứng viên phù hợp nhất đã có lịch khám khác trùng giờ? → A: Tự động bỏ qua ứng viên bị trùng giờ và xét ngay người kế tiếp; ứng viên bị bỏ qua vẫn giữ nguyên vị trí trong danh sách chờ cho các slot khác.
- Q: Kênh thông báo đề xuất cho bệnh nhân được thực hiện qua phương thức nào? → A: Thông báo trực tiếp trong ứng dụng web thông qua cơ chế Polling API (`GET /api/my-offers`); không sử dụng SMS/email để tránh thêm dependency runtime.
- Q: Trạng thái đề xuất và ứng viên khi bị từ chối hoặc hết hạn xử lý ra sao? → A: Chuyển sang bệnh nhân kế tiếp; đề xuất cũ thành `rejected`/`expired`; bệnh nhân từ chối không bao giờ được đề xuất lại đúng slot đó; việc hết hạn được xử lý bằng tiến trình sweeper quét định kỳ.
- Q: Ngưỡng thời gian tối thiểu (Lead Time) trước giờ khám để dừng gửi đề xuất là bao nhiêu? → A: Không tạo đề xuất danh sách chờ nếu thời điểm bắt đầu slot khám cách thời điểm hiện tại dưới 30 phút.
- Q: Khi danh sách chờ rỗng hoặc tất cả ứng viên đều từ chối/hết hạn thì trạng thái slot là gì? → A: Slot được giữ ở trạng thái `available` bình thường cho mọi người đặt lịch công khai.

### Session 2026-12-02 (Quyết định Checklist & Phạm vi V1)

- Q: SLA/độ trễ hiển thị đề xuất và chu kỳ xử lý hết hạn của sweeper là bao nhiêu? → A: Không cam kết SLA cứng; bệnh nhân thấy đề xuất ở lần polling kế tiếp, sweeper xử lý hết hạn trong tối đa 60 giây (`OFFER_SWEEPER_INTERVAL_MS` mặc định `30000`, tối đa `60000`).
- Q: Có làm lịch sử từ chối/hết hạn cho nhân viên không? → A: KHÔNG làm (ngoài phạm vi V1).
- Q: Có làm trạng thái "đã đọc/chưa đọc" của đề xuất không? → A: KHÔNG làm; danh sách đề xuất trả về từ `GET /api/my-offers` sắp xếp theo thời gian mới nhất trước (`created_at DESC, id DESC`) là đủ.
- Q: Khi bệnh nhân đang giữ một đề xuất chờ phản hồi trùng giờ với slot mới thì xử lý sao? → A: KHÔNG tạo đề xuất mới cho họ (bỏ qua, xét ứng viên kế tiếp — thống nhất với quy tắc tối đa 1 `pending` offer và chống trùng giờ).
- Q: Chỉ số đo theo thời gian (ví dụ tỉ lệ lấp slot) xử lý thế nào? → A: Đo theo tuần (7 ngày gần nhất), là chỉ số vận hành ngoài hệ thống, không build trong phạm vi này.
- Q: Các mục còn mở khác (bao gồm quyền staff thao tác accept/decline thay mặt bệnh nhân `FR-016`) xử lý ra sao? → A: Chọn phương án đơn giản nhất, không thêm business rule mới ngoài mục Clarifications (`FR-016` giữ ngoài phạm vi V1).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tự động đề xuất slot trống cho bệnh nhân phù hợp nhất trong danh sách chờ (Priority: P1)

Là một **Nhân viên điều phối phòng khám (Staff)**, tôi muốn hệ thống tự động phát hiện khi có slot khám vừa chuyển sang khả dụng, tự động khớp và gửi đề xuất giữ chỗ cho bệnh nhân có mức ưu tiên cao nhất trong danh sách chờ, để slot không bị lãng phí và bệnh nhân cần kíp được tiếp cận khám sớm mà không cần nhân viên phải gọi điện thoại thủ công.

**Why this priority**: Đây là giá trị kinh doanh cốt lõi của tính năng, giải quyết bài toán lãng phí công suất phòng khám và giảm tải hoàn toàn thao tác điều phối thủ công.

**Independent Test**: Thiết lập bệnh nhân trong danh sách chờ, hủy một lịch hẹn đang hoạt động của slot, kiểm tra đề xuất mới được tự động sinh ra cho đúng bệnh nhân ưu tiên cao nhất và slot được bảo vệ không bị người khác đặt đè.

**Acceptance Scenarios**:

1. **Given** một slot khám đang được đặt (`booked`) bị hủy chuyển sang khả dụng, và danh sách chờ có 2 bệnh nhân phù hợp (bệnh nhân A có mức ưu tiên `high`, bệnh nhân B có mức ưu tiên `normal`),  
   **When** giao dịch hủy lịch hoàn tất và tiến trình tìm kiếm ứng viên kích hoạt,  
   **Then** hệ thống tạo một đề xuất giữ chỗ cho bệnh nhân A với trạng thái `pending` và hạn phản hồi 15 phút; slot vẫn giữ nguyên trạng thái kỹ thuật `available` tại bảng slots nhưng được bảo vệ quyền ưu tiên giữ chỗ (hệ thống từ chối mọi yêu cầu đặt lịch vãng lai khác trên slot này trong thời gian đề xuất còn hiệu lực).

2. **Given** một slot khám vừa khả dụng nhưng danh sách chờ của chuyên khoa đó rỗng (hoặc không có bệnh nhân nào phù hợp),  
   **When** hệ thống kiểm tra danh sách chờ,  
   **Then** không có đề xuất nào được tạo, và slot được giữ ở trạng thái khả dụng (`available`) để người dùng vãng lai tự do đặt lịch.

3. **Given** slot khám vừa khả dụng và ứng viên đứng đầu danh sách chờ đã có một lịch khám khác trùng khung giờ (theo ngày và khoảng thời gian bắt đầu - kết thúc),  
   **When** hệ thống duyệt danh sách chờ,  
   **Then** hệ thống tự động bỏ qua ứng viên bị trùng giờ và gửi đề xuất cho bệnh nhân phù hợp kế tiếp trong danh sách chờ.

4. **Given** một slot khám bị hủy có thời điểm bắt đầu khám cách thời điểm hiện tại dưới 30 phút (vi phạm ngưỡng Lead time),  
   **When** giao dịch hủy lịch hoàn tất,  
   **Then** hệ thống không tạo đề xuất danh sách chờ mà giữ nguyên slot ở trạng thái `available` cho bệnh nhân trực tiếp tại viện.

5. **Given** ứng viên phù hợp nhất trong danh sách chờ hiện đang nắm giữ một đề xuất khác ở trạng thái `pending` còn hiệu lực,  
   **When** hệ thống duyệt danh sách chờ cho slot mới khả dụng,  
   **Then** hệ thống bỏ qua ứng viên này (đảm bảo mỗi bệnh nhân chỉ nhận tối đa 1 đề xuất pending tại một thời điểm) và gửi đề xuất cho bệnh nhân phù hợp tiếp theo.

---

### User Story 2 - Bệnh nhân tiếp nhận và phản hồi đề xuất khám (Priority: P1)

Là một **Bệnh nhân đang chờ khám (Patient)**, tôi muốn xem chi tiết lời mời khám (bác sĩ, chuyên khoa, ngày giờ, phòng khám) và có thể bấm "Chấp nhận" hoặc "Từ chối" trực tiếp trên giao diện web trong vòng 15 phút, để tôi có thể chủ động xác nhận lịch khám sớm hoặc nhường cơ hội cho người bệnh khác.

**Why this priority**: Cung cấp giao diện tương tác trực tiếp cho người bệnh, hoàn tất quy trình chuyển đổi từ danh sách chờ thành lịch hẹn chính thức.

**Independent Test**: Bệnh nhân đăng nhập, truy vấn `GET /api/my-offers`, bấm "Chấp nhận" và kiểm tra lịch hẹn mới được tạo thành công cùng slot chuyển thành `booked`; hoặc bấm "Từ chối" và kiểm tra đề xuất chuyển thành `rejected`.

**Acceptance Scenarios**:

1. **Given** bệnh nhân có một đề xuất slot đang ở trạng thái `pending` và còn trong thời hạn 15 phút,  
   **When** bệnh nhân gửi yêu cầu chấp nhận đề xuất,  
   **Then** hệ thống cập nhật trạng thái đề xuất thành `accepted`, tạo mới một lịch hẹn chính thức cho bệnh nhân, cập nhật trạng thái slot thành `booked`, và đánh dấu yêu cầu trong danh sách chờ là đã hoàn thành (`booked`).

2. **Given** bệnh nhân có một đề xuất slot đang ở trạng thái `pending`,  
   **When** bệnh nhân gửi yêu cầu từ chối đề xuất,  
   **Then** hệ thống cập nhật đề xuất thành `rejected`, giải phóng slot và kích hoạt tìm kiếm bệnh nhân phù hợp kế tiếp trong danh sách chờ để gửi đề xuất mới.

3. **Given** một đề xuất đã được bệnh nhân chấp nhận thành công (hoặc đã hết hạn, hoặc slot đã có lịch hẹn hoạt động, hoặc bệnh nhân đã đặt một lịch hẹn khác trùng giờ trong lúc chờ phản hồi),  
   **When** có một yêu cầu chấp nhận trùng lặp, chậm trễ hoặc xung đột lịch gửi đến,  
   **Then** hệ thống từ chối yêu cầu với mã lỗi HTTP 409 cùng thông báo rõ ràng bằng tiếng Việt (hoặc HTTP 400 nếu `type` gửi lên không thuộc `'in_person'`/`'online'`), không tạo lịch hẹn trùng.

---

### User Story 3 - Xử lý đề xuất quá hạn và tự động chuyển tiếp ứng viên (Priority: P2)

Là một **Quản lý phòng khám (Staff/Admin)**, tôi muốn các đề xuất không được bệnh nhân phản hồi sau 15 phút sẽ tự động bị thu hồi và chuyển tiếp cơ hội cho bệnh nhân kế tiếp, để đảm bảo tỷ lệ lấp đầy phòng khám luôn ở mức tối đa và không bị nghẽn bởi bệnh nhân không phản hồi.

**Why this priority**: Đảm bảo tính tự động và liên tục của chu trình lấp đầy slot trống khi người dùng không tương tác.

**Independent Test**: Tạo một đề xuất giữ chỗ đã quá hạn phản hồi, kích hoạt tiến trình sweeper quét hết hạn, kiểm tra đề xuất cũ chuyển thành `expired` và đề xuất mới được tự động tạo cho ứng viên tiếp theo.

**Acceptance Scenarios**:

1. **Given** một đề xuất đang ở trạng thái `pending` đã vượt quá thời hạn 15 phút (`OFFER_TTL_MINUTES`),  
   **When** tiến trình sweeper quét đề xuất quá hạn được thực thi,  
   **Then** hệ thống chuyển trạng thái đề xuất thành `expired`, đồng thời kích hoạt thuật toán tìm ứng viên tiếp theo trong danh sách chờ và tạo đề xuất mới cho ứng viên đó.

2. **Given** đề xuất cuối cùng trong danh sách chờ bị hết hạn (hoặc bị từ chối) và không còn bệnh nhân nào khác trong hàng chờ,  
   **When** tiến trình sweeper hoàn tất,  
   **Then** hệ thống giải phóng slot về trạng thái khả dụng bình thường (`available`) để mở công khai cho mọi người.

---

### User Story 4 - Nhân viên tiếp nhận bệnh nhân vào danh sách chờ (Priority: P2)

Là một **Nhân viên y tế tiếp đón (Staff)**, khi bệnh nhân có nhu cầu khám nhưng các slot trong ngày đã kín, tôi muốn thêm bệnh nhân vào danh sách chờ với thông tin chuyên khoa, bác sĩ mong muốn (tùy chọn) và đánh giá mức ưu tiên y tế, để bệnh nhân được xếp hàng đợi một cách có tổ chức và đúng chuyên môn.

**Why this priority**: Tạo dữ liệu đầu vào cho toàn bộ hệ thống danh sách chờ, giúp nhân viên y tế chủ động sàng lọc ưu tiên y tế cho bệnh nhân.

**Independent Test**: Đăng nhập tài khoản nhân viên, gửi yêu cầu thêm bệnh nhân vào danh sách chờ với mức ưu tiên `urgent`/`high`/`normal`; xác minh bản ghi được lưu trữ với trạng thái `waiting` và hiển thị trong danh sách chờ của nhân viên.

**Acceptance Scenarios**:

1. **Given** nhân viên y tế đã đăng nhập hệ thống,  
   **When** nhân viên nhập mã bệnh nhân, chọn chuyên khoa/bác sĩ và chọn mức ưu tiên `high`,  
   **Then** hệ thống lưu bản ghi danh sách chờ mới với trạng thái `waiting`, mức ưu tiên `high` và thời điểm tiếp nhận hiện tại.

2. **Given** nhân viên y tế đang xem danh sách chờ của một chuyên khoa,  
   **When** truy vấn danh sách,  
   **Then** hệ thống trả về danh sách các bệnh nhân đang chờ theo đúng thứ tự: ưu tiên y tế giảm dần (`urgent` > `high` > `normal`), sau đó đến thời gian đăng ký sớm nhất trước (FIFO).

---

### User Story 5 - Bệnh nhân tự theo dõi và hủy yêu cầu trong danh sách chờ (Priority: P3)

Là một **Bệnh nhân đã đăng ký chờ khám (Patient)**, tôi muốn xem trạng thái yêu cầu chờ của mình và có thể chủ động hủy yêu cầu khi đã khỏi bệnh hoặc đã khám ở nơi khác, để tôi quản lý được nhu cầu cá nhân và không làm phiền hệ thống khi không còn nhu cầu.

**Why this priority**: Trao quyền tự chủ cho bệnh nhân (self-service) và giúp làm sạch danh sách chờ.

**Independent Test**: Bệnh nhân đăng nhập, xem danh sách yêu cầu chờ của mình, bấm "Hủy yêu cầu chờ"; xác minh trạng thái yêu cầu chuyển sang `cancelled` và không bao giờ nhận đề xuất nữa.

**Acceptance Scenarios**:

1. **Given** bệnh nhân đã có một yêu cầu trong danh sách chờ ở trạng thái `waiting`,  
   **When** bệnh nhân gửi yêu cầu hủy đăng ký chờ khám của chính mình,  
   **Then** hệ thống chuyển trạng thái yêu cầu chờ thành `cancelled`, đồng thời tự động thu hồi (`revoked`) bất kỳ đề xuất nào đang ở trạng thái `pending` gắn với yêu cầu này (giải phóng slot để chuyển cho bệnh nhân tiếp theo), và không bao giờ gửi đề xuất cho yêu cầu này nữa.

2. **Given** bệnh nhân A cố tình gửi yêu cầu hủy một bản ghi danh sách chờ thuộc về bệnh nhân B,  
   **When** yêu cầu được xử lý tại tầng Service,  
   **Then** hệ thống từ chối với mã lỗi HTTP 403 ("Không đủ quyền").

---

### Edge Cases

- **Danh sách chờ rỗng khi có slot bị hủy**: Slot tự động chuyển về trạng thái `available` bình thường, sẵn sàng cho bất kỳ ai đặt lịch.
- **Tất cả bệnh nhân trong hàng chờ đều từ chối hoặc để hết hạn**: Khi ứng viên cuối cùng kết thúc đề xuất mà không nhận, slot được tự động mở lại trạng thái `available` công khai.
- **Bệnh nhân được chọn đã có lịch khám khác trùng giờ**: Hệ thống tự động bỏ qua ứng viên này, giữ nguyên thứ tự trong hàng chờ cho các slot khác và chuyển sang người tiếp theo.
- **Hai hoặc nhiều slot trống xuất hiện cùng lúc**: Mỗi slot được xử lý độc lập trong một giao dịch an toàn; một bệnh nhân không được nhận nhiều hơn 1 đề xuất `pending` tại cùng một thời điểm.
- **Slot bị hủy có thời điểm khám quá gần (< 30 phút)**: Hệ thống bỏ qua việc duyệt hàng chờ và giữ slot ở trạng thái `available` công khai.
- **Bệnh nhân chấp nhận đề xuất đúng thời điểm quét hết hạn (Race condition)**: Giao dịch cơ sở dữ liệu với khóa dòng đảm bảo: nếu lệnh chấp nhận ghi nhận trước thì xác nhận thành công; nếu lệnh quét hết hạn ghi nhận trước thì thông báo cho bệnh nhân là đề xuất đã hết hạn.
- **Slot bị nhân viên khóa/chỉnh sửa trong lúc đề xuất đang gửi**: Đề xuất đang `pending` sẽ bị thu hồi (`revoked`) khi slot không còn khả dụng để khám.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống PHẢI cho phép nhân viên y tế (staff) thêm bệnh nhân vào danh sách chờ với thông tin: mã bệnh nhân (`patient_id`), chuyên khoa khám (`specialization_id`), bác sĩ chỉ định (`doctor_id`, tùy chọn), và mức độ ưu tiên y tế (`priority`).
- **FR-002**: Hệ thống PHẢI hỗ trợ 3 mức ưu tiên y tế: `urgent` (khẩn cấp), `high` (ưu tiên cao), và `normal` (thông thường), do nhân viên y tế đánh giá và thiết lập khi tiếp nhận bệnh nhân. Mặc định là `normal` nếu không chỉ định.
- **FR-003**: Khi một slot khám chuyển sang trạng thái khả dụng do hủy lịch hẹn hoặc do nhân viên mở lại slot, hệ thống PHẢI tự động kích hoạt tiến trình tìm kiếm bệnh nhân phù hợp nhất trong danh sách chờ. Thao tác tạo mới slot khám hoặc nạp dữ liệu seed TUYỆT ĐỐI KHÔNG kích hoạt tiến trình này.
- **FR-004**: Thuật toán khớp ứng viên PHẢI tuân thủ thứ tự ưu tiên tất định: mức ưu tiên y tế giảm dần (`urgent` > `high` > `normal`), thời gian vào danh sách chờ tăng dần (`created_at` ASC, FIFO cùng mức ưu tiên), và `id` tăng dần; ứng viên phải cùng chuyên khoa với slot khám, và nếu bệnh nhân có chỉ định bác sĩ cụ thể thì bắt buộc phải đúng bác sĩ đó.
- **FR-005**: Khi bệnh nhân được chọn trong danh sách chờ đã có một lịch hẹn khám khác bị trùng hoặc giao thoa khung giờ với slot trống (cùng ngày khám và thỏa mãn điều kiện `start_time < slot.end_time AND end_time > slot.start_time`), hệ thống PHẢI tự động bỏ qua ứng viên này và xét duyệt ngay bệnh nhân phù hợp kế tiếp; ứng viên bị bỏ qua vẫn được giữ nguyên vị trí trong danh sách chờ cho các slot khác không bị xung đột lịch. *(Ghi chú: Đây là logic nghiệp vụ mới độc lập của Offer Engine, không kế thừa từ luồng đặt lịch hiện hữu theo HT-GAP-03).*
- **FR-006**: Khi xác định được ứng viên phù hợp, hệ thống PHẢI tạo một đề xuất giữ chỗ tạm thời (Offer) với thời hạn phản hồi X = 15 phút (cấu hình qua biến môi trường `OFFER_TTL_MINUTES`). Bảng `slots` vẫn giữ nguyên các giá trị ràng buộc hợp lệ hiện có (`available`, `booked`) theo Hiến chương I và HT-ENT-05; việc giữ chỗ tạm thời được kiểm soát thông qua bản ghi `Offer` có trạng thái `pending`.
- **FR-007**: Bệnh nhân PHẢI có khả năng xem danh sách đề xuất đang dành cho mình thông qua cơ chế Polling API trong ứng dụng (`GET /api/my-offers`, sắp xếp theo thời gian tạo mới nhất trước `created_at DESC, id DESC`; không lưu trạng thái đã đọc/chưa đọc) và thực hiện hành động "Chấp nhận" hoặc "Từ chối" trực tiếp; hệ thống không sử dụng dịch vụ SMS/email bên thứ ba và không cam kết SLA cứng (bệnh nhân thấy đề xuất ở lần polling kế tiếp).
- **FR-008**: Khi bệnh nhân chấp nhận đề xuất trong thời hạn phản hồi (với `type` hợp lệ là `'in_person'` hoặc `'online'`, mặc định `'in_person'` nếu bỏ trống; từ chối HTTP 400 nếu giá trị khác; từ chối HTTP 409 nếu phát sinh lịch hẹn khác trùng giờ), hệ thống PHẢI tạo lịch hẹn mới cho bệnh nhân, chuyển trạng thái slot thành `booked`, và cập nhật yêu cầu chờ thành hoàn thành (`booked`).
- **FR-009**: Khi bệnh nhân chủ động từ chối hoặc để đề xuất hết hạn, đề xuất đó PHẢI được đánh dấu tương ứng là `rejected` hoặc `expired`, và yêu cầu của bệnh nhân PHẢI tiếp tục được giữ lại trong danh sách chờ ở trạng thái `waiting` để xét cho các slot khám khác, nhưng hệ thống TUYỆT ĐỐI KHÔNG đề xuất lại chính slot mà bệnh nhân vừa từ chối hoặc để hết hạn.
- **FR-010**: Hệ thống PHẢI có tiến trình sweeper quét định kỳ các đề xuất quá hạn (`OFFER_TTL_MINUTES`) với độ trễ tối đa 60 giây (`OFFER_SWEEPER_INTERVAL_MS` ≤ 60000, mặc định 30000ms), tự động đánh dấu `expired` và kích hoạt chuyển tiếp đề xuất cho bệnh nhân phù hợp kế tiếp trong hàng chờ.
- **FR-011**: Nếu danh sách chờ không có ứng viên phù hợp hoặc toàn bộ ứng viên đều đã từ chối/hết hạn, hệ thống PHẢI giải phóng slot về trạng thái khả dụng (`available`) cho cộng đồng đặt lịch thông thường.
- **FR-012**: Hệ thống KHÔNG ĐƯỢC tạo đề xuất danh sách chờ nếu thời điểm bắt đầu slot khám cách thời điểm hiện tại dưới 30 phút (Lead time tối thiểu).
- **FR-013**: Hệ thống PHẢI đảm bảo một bệnh nhân chỉ được nhận tối đa 1 đề xuất ở trạng thái `pending` còn hiệu lực tại một thời điểm (bao gồm cả trường hợp slot mới có khung giờ trùng với đề xuất đang chờ phản hồi); nếu bệnh nhân đã có một đề xuất `pending`, hệ thống KHÔNG tạo đề xuất mới cho họ và bỏ qua để xét ứng viên tiếp theo.
- **FR-014**: Mọi phép so sánh thời gian phục vụ tính toán Lead time (30 phút) và thời hạn đề xuất (15 phút) PHẢI được chuẩn hóa thống nhất theo cùng hệ quy chiếu múi giờ địa phương của cơ sở y tế (Việt Nam UTC+7: `Asia/Ho_Chi_Minh`), tránh lỗi chênh lệch múi giờ với máy chủ cơ sở dữ liệu UTC theo HT-GAP-23.
- **FR-015**: Hệ thống PHẢI kiểm tra quyền sở hữu dữ liệu nghiêm ngặt ở tầng Service, chỉ cho phép người dùng thao tác trên đề xuất và yêu cầu chờ thuộc quyền sở hữu của chính họ. Khi một yêu cầu chờ bị hủy, mọi đề xuất `pending` gắn với nó PHẢI được tự động chuyển thành `revoked` và giải phóng quyền giữ chỗ của slot.
- **FR-016**: `[NGOÀI PHẠM VI V1 — ĐÃ CHỐT]` Nhân viên y tế (Staff) không thực hiện thao tác chấp nhận/từ chối đề xuất thay mặt bệnh nhân, không xây dựng lịch sử từ chối/hết hạn cho nhân viên, và không xây dựng biểu đồ/chỉ số vận hành lấp slot (chỉ số đo theo tuần 7 ngày gần nhất nằm ngoài phạm vi build). Chỉ bệnh nhân trực tiếp phản hồi đề xuất của mình qua `GET /api/my-offers`.
- **FR-017**: Mọi thao tác thay đổi trạng thái slot và đề xuất PHẢI được thực thi trong cơ chế giao dịch (database transaction) với khóa dòng (row-level lock) và ràng buộc duy nhất để đảm bảo an toàn đồng thời tuyệt đối.
- **FR-018**: Thông báo lỗi trả về cho người dùng PHẢI bằng tiếng Việt rõ ràng, ngắn gọn, không làm lộ câu lệnh SQL, tên bảng hay lỗi hệ thống kỹ thuật.

### Key Entities *(include if feature involves data)*

- **WaitingListEntry (Yêu cầu trong danh sách chờ)**: Đại diện cho yêu cầu chờ khám của bệnh nhân. Gồm các thông tin: mã bệnh nhân (`patient_id`), chuyên khoa (`specialization_id`), bác sĩ mong muốn (`doctor_id`, tùy chọn), mức ưu tiên y tế (`priority`: `urgent`, `high`, `normal`), trạng thái (`status`: `waiting`, `booked`, `cancelled`), thời điểm đăng ký (`created_at`).
- **Offer (Đề xuất giữ chỗ tạm thời)**: Đại diện cho lời mời khám một slot cụ thể gửi đến một bệnh nhân. Gồm các thông tin: mã yêu cầu chờ (`waiting_list_entry_id`), mã slot (`slot_id`), mã bệnh nhân (`patient_id`), trạng thái (`status`: `pending`, `accepted`, `rejected`, `expired`, `revoked`), thời điểm hết hạn (`expires_at`), thời điểm tạo (`created_at`).
- **Slot (Khung giờ khám)**: Kế thừa thực thể slot hiện hữu, giữ nguyên CHECK `status in ('available', 'booked')` theo hợp đồng cũ.
- **Appointment (Lịch hẹn khám)**: Kế thừa thực thể lịch hẹn hiện hữu, được tạo tự động khi bệnh nhân chấp nhận đề xuất thành công.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% các slot bị hủy có bệnh nhân phù hợp trong danh sách chờ được tạo đề xuất giữ chỗ tự động trong vòng dưới 2 giây kể từ khi hủy lịch thành công.
- **SC-002**: Tỷ lệ xảy ra lỗi đặt trùng lịch hoặc tranh chấp đồng thời (double booking) đối với cùng một slot là 0%, kể cả trong điều kiện nhiều người cùng thao tác đồng thời.
- **SC-003**: Bệnh nhân có thể xem chi tiết đề xuất và hoàn tất phản hồi (chấp nhận hoặc từ chối) trong vòng tối đa 2 thao tác trên giao diện web.
- **SC-004**: Đảm bảo 100% 16 endpoint API hiện có và 14 bài kiểm thử tích hợp cũ tiếp tục pass hoàn toàn (giữ vững hợp đồng không phá vỡ theo Hiến chương).

## Assumptions

- Ngăn xếp kỹ thuật tuân thủ Hiến chương MedBook: Node.js 20, Express 4, PostgreSQL 16, giao diện thuần HTML/CSS/JavaScript (ES module, không framework, không bước build).
- Thông báo cho bệnh nhân được thực hiện trực tiếp trên giao diện ứng dụng web thông qua cơ chế Polling API (`GET /api/my-offers`), không sử dụng dịch vụ SMS/Email bên ngoài để tránh thêm dependency runtime.
- Bác sĩ trong MedBook không có tài khoản đăng nhập và không nhận thông báo hệ thống (theo hiện trạng HT-GAP-21).
- Cơ chế chống trùng lịch khám (`FR-005`) là logic nghiệp vụ mới độc lập thuộc Waiting List, không kế thừa từ luồng đặt lịch hiện hữu (theo hiện trạng HT-GAP-03).
- Thời gian phản hồi đề xuất mặc định là 15 phút, được cấu hình linh động qua biến môi trường `OFFER_TTL_MINUTES`.
- Slot khám bắt đầu trong vòng dưới 30 phút tính từ thời điểm hiện tại sẽ không kích hoạt gửi đề xuất danh sách chờ nhằm đảm bảo tính khả thi cho việc di chuyển của bệnh nhân.
- Mọi phép tính mốc thời gian (Lead time, hết hạn offer) được chuẩn hóa theo múi giờ địa phương UTC+7 để khắc phục sai lệch múi giờ với PostgreSQL theo HT-GAP-23.
