# Data Model — chỉ các khái niệm bị tác động bởi phương án B

**Nguồn:** [spec](./spec.md), [plan](./plan.md), [impact](../../bai-nop/day2/02-impact-analysis.md), [Human decision B](../../bai-nop/day2/03-architecture-decision.md). Đây là mô hình logic đề xuất để kiểm tra tác động; **không phải migration/schema đã được phê duyệt**. Mọi policy BR-01–24 còn `OPEN`.

## 1. Entity hiện hữu được tham chiếu, không đổi nghĩa

| Entity | Vai trò trong feature | Constraint hiện hữu / giới hạn |
| --- | --- | --- |
| Patient/User | Xác định người có nhu cầu và owner offer; role chỉ `patient`/`staff`. | Không có tài khoản Doctor/Admin; quyền dữ liệu mới `[CẦN XÁC NHẬN: BR-16/18]`. |
| Doctor/Specialization | Thuộc tính bác sĩ/chuyên khoa của slot để xét phù hợp. | Không có mức ưu tiên y tế hoặc policy matching; `[CẦN XÁC NHẬN: BR-03–07]`. |
| Slot | Cơ hội lịch, ngày/giờ và trạng thái `available`/`booked`. | `available` chưa đồng nghĩa đủ điều kiện; timezone/lead time `[CẦN XÁC NHẬN: BR-01/15/19]`. `booked` có thể là lịch hoặc staff chặn. |
| Appointment | Kết quả nếu accept được BR-11 định nghĩa là booking. | Tối đa một appointment active (`booked`/`confirmed`) mỗi slot do unique index; không có invariant patient không trùng giờ. Không mặc định chuyển/hủy lịch cũ (BR-14/23). |

## 2. Entity logic mới tối thiểu cho B

| Entity | Mục đích / quan hệ | Thuộc tính logic cần có | Điểm chưa xác nhận |
| --- | --- | --- | --- |
| Waiting Request | Nhu cầu chờ của một patient; candidate được xét từ nhu cầu này. | Định danh, owner patient, nhu cầu khám, thời điểm bắt đầu chờ, trạng thái, dấu thời gian thay đổi. | Dữ liệu bắt buộc, consent, nhiều nhu cầu/patient, ai tạo/rời, thời hạn lưu `[CẦN XÁC NHẬN: BR-02/05/16/18/21]`. Không tái dùng `appointments.created_at` làm thời gian chờ. |
| Offer | Cơ hội liên kết một waiting request, candidate patient và slot; khác appointment. | Định danh, tham chiếu request/slot/patient, trạng thái hiện hành, thời điểm phát hành, thời hạn nếu có, thời điểm/kết quả phản hồi. | Trạng thái/ý nghĩa “đã nhận”, giữ slot hay không, dữ liệu hiển thị, hạn X, kênh, kết quả accept/decline `[CẦN XÁC NHẬN: BR-09–12/16–20]`. |
| Coordination Work | State bền để bộ điều phối trong app biết slot/offer nào cần xét hoặc đến hạn; không phải broker ngoài. | Định danh công việc, tham chiếu slot/offer liên quan, loại lý do, thời điểm cần xét, trạng thái xử lý/claim, thông tin lần thử đủ để phục hồi. | Sự kiện nào tạo việc, retry và owner lỗi, giới hạn lịch sử, xử lý khi app ngừng `[CẦN XÁC NHẬN: BR-01/13/20–22/24]`. |

**Quan hệ logic:** Patient 1→n Waiting Request; Waiting Request 1→n Offer nếu policy cho nhiều lần mời; Slot 1→n Offer theo lịch sử; Offer có thể dẫn tới tối đa một kết quả appointment **nếu** BR-11 duyệt booking. Coordination Work tham chiếu slot hoặc offer để phục hồi việc, không là nguồn sự thật của appointment. Cardinality về offer đang mở đồng thời `[CẦN XÁC NHẬN: BR-08/09/20]`.

## 3. State transitions đề xuất có điều kiện

| Entity | Chuyển trạng thái cần mô tả | Trigger | Gate nghiệp vụ |
| --- | --- | --- | --- |
| Waiting Request | `đang chờ → rời/hoàn tất/tạm dừng` (tên trạng thái chỉ minh họa) | Patient/staff hoặc kết quả offer | `[CẦN XÁC NHẬN: BR-02/05/11/12/16]`; accept/decline có làm rời danh sách hay không chưa quyết. |
| Offer | `đề xuất → chờ phản hồi → accepted/declined/expired/không còn hợp lệ` (tên và nhánh chỉ minh họa) | Phát hành, phản hồi, hết hạn, slot đổi | `[CẦN XÁC NHẬN: BR-09–13/15/17/19/20]`; không coi “accepted” là appointment đã tạo. |
| Coordination Work | `cần xử lý → đang xử lý → hoàn tất hoặc cần thử lại/can thiệp` | Bộ điều phối claim, commit kết quả, lỗi/restart | Kỹ thuật B đòi state bền; retry, độ trễ, ngưỡng lỗi `[CẦN XÁC NHẬN: BR-20/22]`. |
| Slot/Appointment hiện hữu | Giữ state hiện có; accept chỉ đổi chúng nếu BR-11 yêu cầu booking. | Booking/hủy/confirm | AC-HT-01/02/03, HT-BR-05–10; không thêm trạng thái cũ để biểu diễn offer. |

## 4. Constraint và validation

- **Đã có:** unique partial index một appointment active/slot; foreign key và CHECK trạng thái hiện hữu ([context 04](../../context/boi-canh-chung/04-du-lieu.md)). Không thay hoặc làm yếu invariant này (AC-HT-01).
- **Cần cho cơ chế B:** mỗi chuyển state được bảo vệ bằng điều kiện trạng thái nguồn; claim không cho hai vòng quét kết luận cùng một việc; transaction giữ thay đổi liên quan nhất quán. Hình dạng constraint DB cụ thể chỉ chốt sau khi state/policy được duyệt (BR-09/20/22).
- **Chưa được phép tự đặt:** một offer mở/slot, một offer/patient, giới hạn retry, loại ưu tiên y tế, tie-break, timeout X, timezone, hành vi phản hồi muộn, retention và consent. Tất cả `[CẦN XÁC NHẬN: BR-03–10/14/18–22]`.
- **Privacy:** patient chỉ xem dữ liệu của mình, staff chỉ theo quyền được duyệt; trường dữ liệu nhạy cảm và lịch sử truy cập `[CẦN XÁC NHẬN: BR-16/18/21]`. Không dùng số điện thoại hiện có như phép gửi tin tự động (BR-17).
- **Seed/restart:** dữ liệu mới và dữ liệu người dùng không được seed ghi đè; phải kiểm tra HT-GAP-01/02 trước khi tuyên bố khôi phục được. Test reset hiện hữu xóa sạch dữ liệu mẫu chỉ trong môi trường test, không là quy trình phục hồi production.
