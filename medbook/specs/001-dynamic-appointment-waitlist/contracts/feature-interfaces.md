# Contracts — giao diện đề xuất cho phương án B

**Status:** Draft để review, **không phải API/event đã được phê duyệt**. Nguồn: [spec](../spec.md), [plan](../plan.md), [Human decision B](../../../bai-nop/day2/03-architecture-decision.md). Quyền và outcome của BR-01–24 vẫn `OPEN`; các chỗ đó được ghi `[CẦN XÁC NHẬN]`. Đường dẫn chỉ là tên đề xuất để kiểm tra coverage; không viết code theo chúng trước khi AC/BR được duyệt.

## Quy ước chung

- Giữ nguyên toàn bộ HT-API-01–16: request, response, mã lỗi hiện tại. Không thêm field bắt buộc hoặc thay ý nghĩa endpoint cũ ([context 10 §I](../../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md)).
- Giao diện mới dự kiến dùng xác thực demo hiện hữu, JSON `{data: …}` / `{error: "…"}`, nhưng **owner check tại service** và thông báo lỗi tiếng Việt không lộ SQL/stack. Demo auth không là bảo đảm an toàn production (HT-GAP-12).
- Mã lỗi dưới đây là **đề xuất phân loại**: `400` input không hợp lệ, `401` chưa định danh, `403` thiếu quyền/không sở hữu, `404` không thấy đối tượng được phép biết, `409` trạng thái/slot cạnh tranh, `500` lỗi hệ thống không lộ chi tiết. `404` hay `403` khi truy cập đối tượng người khác `[CẦN XÁC NHẬN: BR-16/18]` theo quyết định privacy. Không áp mã đề xuất này lên endpoint cũ.
- Không có API cho Doctor/Admin, SMS/email hay chuyển appointment cũ trong bản này (BR-17/23/24).

## API mới dự kiến

| Contract đề xuất | Quyền dự kiến | Input | Output quan sát được | Lỗi/điểm còn mở | Trace |
| --- | --- | --- | --- | --- | --- |
| `POST /api/waiting-requests` | Patient tự ghi nhu cầu **nếu** BR-02/16 duyệt; staff ghi hộ `[CẦN XÁC NHẬN]`. | Nhu cầu khám và thông tin consent **theo bộ trường chưa chốt** `[CẦN XÁC NHẬN: BR-02/18]`; patient owner lấy từ danh tính, không nhận tùy ý từ body. | Bản ghi nhu cầu của owner, trạng thái và thời điểm bắt đầu chờ theo BR-05. | `400` dữ liệu thiếu/sai; `403` không có quyền; trùng nhu cầu/cách rời danh sách `[CẦN XÁC NHẬN: BR-02/05/20]`. | US-01; BR-02/05/16/18 |
| `GET /api/my-waiting-requests` | Patient chỉ xem nhu cầu của mình; staff view riêng là Should US-05. | Bộ lọc tùy chọn `[CẦN XÁC NHẬN]`. | Chỉ dữ liệu được phép xem, gồm trạng thái. | `401/403`; dữ liệu y tế/retention `[CẦN XÁC NHẬN: BR-18/21]`. | US-01; BR-16/18/21 |
| `POST /api/slots/{slotId}/coordination-review` | Staff nếu BR-16 duyệt; có thể là thao tác nội bộ thay vì API public `[CẦN XÁC NHẬN]`. | `slotId`, không nhận priority tự gán từ client. | Kết quả yêu cầu xét được ghi nhận hoặc lý do không đủ điều kiện **theo BR-01/03**. Không cam kết offer đã phát hành trong response. | `403/404/409`; trigger tự động hay staff, slot nào đủ điều kiện `[CẦN XÁC NHẬN: BR-01/15/16/19/24]`. | US-06/07; BR-01/03–08/15/16/19/24 |
| `GET /api/my-offers` | Patient chỉ xem offer của mình. | Bộ lọc trạng thái nếu được duyệt. | Offer với thông tin slot, trạng thái, hạn nếu có, đúng mức dữ liệu cho quyết định phản hồi. | `401/403`; lúc nào offer đã đến người nhận, nội dung và hạn `[CẦN XÁC NHẬN: BR-09/10/16–18]`. | US-02/11; BR-09/10/16–18 |
| `POST /api/offers/{offerId}/responses` | Patient owner của offer; staff phản hồi hộ `[CẦN XÁC NHẬN: BR-16]`. | Ý định `accept` hoặc `decline`; có cần xác nhận thêm cho lịch cũ `[CẦN XÁC NHẬN: BR-11/14/23]`. | Kết quả xử lý offer và, **chỉ nếu BR-11 duyệt**, kết quả appointment tương ứng. Không coi accept đồng nghĩa booking mặc định. | `403/404/409`; phản hồi lặp/muộn, offer hết hiệu lực, slot đã bị đặt/khóa, timeout cạnh tranh `[CẦN XÁC NHẬN: BR-09–15/19/20]`. | US-03/04; BR-09–12/14–16/19/20; AC-HT-01/02/03 |

`GET` staff cho danh sách chờ/offer là **Should** US-05/08, có thể thêm contract sau khi BR-16/18/21 xác nhận quyền và trường hiển thị. Bước phát hành offer US-11 có thể được kích hoạt bởi bộ điều phối sau review, nhưng ai có thẩm quyền phê duyệt từng offer, lúc nào được xem là “phát hành” và kênh tới patient `[CẦN XÁC NHẬN: BR-09/16/17/22; Q-US-01]`. Vì vậy chưa đóng băng endpoint phát hành riêng.

## Tín hiệu nội bộ và kết quả quan sát

Các mục dưới đây là **tên sự kiện logic**, không phải event bus, broker hoặc contract liên hệ thống. State bền ở PostgreSQL là nguồn sự thật; vòng quét trong app chỉ đánh thức xử lý. Không được phát tín hiệu và coi là thành công nếu thay đổi state chưa commit.

| Tín hiệu logic | Điều kiện phát sinh dự kiến | State/kết quả cần quan sát | Quyền/ngoại lệ | Trace |
| --- | --- | --- | --- | --- |
| `SlotNeedsReview` | Slot chuyển thành có thể xét theo nguồn BR-01. | Việc xét được ghi bền hoặc xác định không đủ điều kiện. | Nguồn hủy/tạo/mở và giờ slot `[CẦN XÁC NHẬN: BR-01/15/19/24]`. | US-06; BR-01/15/19/24 |
| `CandidateSelected` | Policy matching được duyệt trả candidate. | Offer có thể được phát hành cho đúng người; không mặc định giữ slot. | Không candidate/đồng hạng/dữ liệu thiếu `[CẦN XÁC NHẬN: BR-03–08/14/18]`. | US-07/11; BR-03–09 |
| `OfferDue` | Hạn được định nghĩa theo BR-10/19 đã đến. | Chuyển state có điều kiện; nếu hợp lệ có thể xét người tiếp theo. | App tắt, accept đồng thời, retry `[CẦN XÁC NHẬN: BR-13/20/22]`. | US-09/10; BR-10/13/19/20/22 |
| `OfferResponded` | Owner gửi accept/decline hợp lệ. | Kết quả chỉ được ghi một lần theo policy; appointment nếu BR-11 yêu cầu. | Phản hồi lặp/muộn, notification thất bại `[CẦN XÁC NHẬN: BR-11/12/17/20]`. | US-03/04/10; BR-11/12/17/20 |

## Contract gates trước khi hiện thực

1. Human xác nhận BR-01–24 trong phạm vi release, nhất là quyền BR-16/18, lifecycle BR-09–13, timeout BR-10/19/22 và accept BR-11/20.
2. AC-US cho US-06/07/03 và các story Must liên quan có Given–When–Then quan sát được; sau đó mới chốt field, status và error của API/event.
3. Kiểm chứng race accept/timeout/booking và quyền truy cập offer người khác; giữ AC-HT-01/02/03, 16 contract cũ và 14 test hiện hữu.
