# Quickstart — kiểm chứng critical flow của phương án B

**Trạng thái:** Hướng dẫn kiểm chứng **sau khi BR/AC được Human duyệt và code được viết ở giai đoạn khác**. Không có feature runtime hiện tại; các bước dưới đây chưa thể chạy để chứng minh waiting list/offer. Nguồn [spec](./spec.md), [plan](./plan.md), [contracts](./contracts/feature-interfaces.md), [data-model](./data-model.md).

## Prerequisites và baseline

1. Chốt BR-01–24 liên quan release và AC-US cho story Must, đặc biệt US-06/07/03/09/10/11. Không biến placeholder `[CẦN XÁC NHẬN]` thành expected result ngầm.
2. Dùng cơ sở dữ liệu thử nghiệm **tách biệt dữ liệu người dùng**. Bộ test hiện hữu reset/truncate dữ liệu trước mỗi test; không chạy cơ chế đó trên DB cần giữ.
3. Khi implementation đã có, chạy `npm ci`, `npm run lint`, `npm test` theo [package.json](../../package.json) và cấu hình DB thử nghiệm; 14 test hiện hữu phải xanh. Bản plan này **không chạy** các lệnh đó.
4. Khởi động app theo hướng dẫn dự án sau khi có code; dùng hai danh tính patient khác nhau và một staff demo để kiểm tra quyền/cạnh tranh. Demo auth là cơ chế yếu, không là bằng chứng bảo mật production.

## Các scenario cần kiểm chứng sau implementation

| Scenario | Thao tác kiểm chứng ở mức người dùng/hệ thống | Bằng chứng cần thấy | Trace |
| --- | --- | --- | --- |
| Slot → candidate → offer | Tạo nhu cầu chờ hợp lệ, làm một slot đủ điều kiện trở nên khả dụng bằng trigger được duyệt, theo dõi kết quả chọn/phát hành. | Chỉ candidate đúng policy được xét; offer đúng owner xuất hiện; không suy `available` là đủ điều kiện. Chính sách và dữ liệu test `[CẦN XÁC NHẬN: BR-01–10/16–18]`. | US-01/06/07/11/02; AC-US cần tạo |
| Accept hợp lệ | Owner chấp nhận offer còn hiệu lực khi slot hợp lệ. | Kết quả đúng nghĩa BR-11; nếu tạo appointment, tối đa một active appointment/slot và slot không còn khả dụng; không tự hủy lịch cũ. | US-03; BR-09–11/14/15/20; AC-HT-01/02 |
| Decline → người tiếp | Owner từ chối, app xử lý cơ hội cho candidate kế tiếp nếu policy cho phép. | Kết quả decline và điều phối tiếp đúng BR-12/22; không phát hành lặp sai policy. | US-04/10; BR-07–09/12/20/22 |
| Timeout không có request | Phát hành offer có hạn được duyệt, không gửi request trong khoảng chờ, quan sát vòng quét trong app. | State quá hạn được xử lý và điều phối tiếp theo BR-13; đo trễ so với SLO đã duyệt. X/timezone/ngưỡng trễ `[CẦN XÁC NHẬN: BR-10/13/19/22]`. | US-09/10; BR-10/13/19/22 |
| Restart giữa chờ | Khởi động lại app trước/sau hạn, giữ DB; kiểm tra lại offer và công việc. | State không bị seed ghi đè, không mất việc, không phát hành/booking trùng; quét bù theo BR-22. | US-09/10/11; BR-20/22; HT-GAP-01/02 |
| Cạnh tranh | Hai patient cố nhận cùng slot; accept đồng thời timeout; booking trực tiếp xen giữa; staff sửa slot. | Tối đa một appointment active/slot; phản hồi/thất bại rõ, không lộ SQL; policy offer trùng/phản hồi lặp `[CẦN XÁC NHẬN: BR-15/20]`. | US-03/09/10; AC-HT-01/02; BR-15/20; HT-GAP-10 |
| Quyền và privacy | Patient A xem/phản hồi offer B; staff thử thao tác ngoài quyền; thử dữ liệu nhạy cảm trong lỗi. | Không đọc/đổi dữ liệu người khác; chỉ dữ liệu được duyệt hiển thị; lỗi tiếng Việt không lộ SQL. Cách trả 403/404 `[CẦN XÁC NHẬN: BR-16/18]`. | US-01/02/03/11; AC-HT-03; BR-16/18 |
| Compatibility | Chạy toàn bộ 14 test cũ và so request/response/error của 16 endpoint hiện hữu. | Không đổi hành vi cũ; các test cũ xanh nhưng phải bổ sung test cho khoảng trống liên quan. | Context 10 §I/VIII; HT-API-01–16 |

Mỗi scenario mới phải được nối với AC-US được duyệt rồi mới trở thành pass/fail chính thức. Các thao tác trên là **kế hoạch kiểm chứng**, không là kết quả test đã chạy.
