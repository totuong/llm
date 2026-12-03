# Research — phương án B đã được Human chọn

**Feature:** [spec](./spec.md) · **Quyết định:** [03-architecture-decision §Human decision](../../bai-nop/day2/03-architecture-decision.md) — Human chọn B ngày 2026-12-03. Việc chọn B là quyết định **tổ chức kiến trúc**, không xác nhận BR-01–24 hay AC-US. [02-impact-analysis](../../bai-nop/day2/02-impact-analysis.md) xác định các điểm chạm hiện hữu.

## Liên kết phương án, ma trận và rationale

| Nguồn | Kết luận dùng cho plan |
| --- | --- |
| [03-architecture-alternatives](../../bai-nop/day2/03-architecture-alternatives.md) | A xử lý theo request/staff, không chủ động hết hạn khi vắng request; B điều phối trong app với PostgreSQL giữ state; C tách worker, tăng vận hành. |
| [03-architecture-decision §Trade-off Matrix](../../bai-nop/day2/03-architecture-decision.md) | Trọng số 100%; A 60,4, B 76,4, C 66,0. Điểm là ước lượng có điều kiện, không phải bằng chứng vận hành hay phê duyệt BR. |
| [03-architecture-decision §Independent Review](../../bai-nop/day2/03-architecture-decision.md) | IR-01/02/07 cảnh báo điểm B về concurrency, recovery, rollback chưa được chứng minh; IR-03/04/10 yêu cầu xem cổng và độ nhạy theo BR. |
| [03-architecture-decision §Human decision](../../bai-nop/day2/03-architecture-decision.md) | **B là nguồn bắt buộc**. Không thay bằng A/C dù AI recommendation cũng là B; lý do và trade-off cụ thể của Human chưa được ghi. |

## Quyết định kỹ thuật dùng để lập bản thiết kế có điều kiện

| Quyết định thiết kế của B | Rationale và trace | Alternatives / giới hạn |
| --- | --- | --- |
| PostgreSQL là nguồn state bền cho nhu cầu chờ, offer và công việc đến hạn; timer trong app chỉ đánh thức xử lý. | US-09/10; BR-09/10/13/22 `OPEN`; [03 alternatives — B](../../bai-nop/day2/03-architecture-alternatives.md) mô tả phục hồi sau restart. Không dựa vào timer memory làm nguồn deadline. | A phụ thuộc request; C có worker riêng. Độ trễ phục hồi `[CẦN XÁC NHẬN: BR-22, Operations]`. |
| Ranh giới route → service → repository; bộ điều phối là trách nhiệm trong process app, không là service gọi service khác. | [context 10 §III](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md); US-06/07/11. Entry point request và vòng quét cùng gọi một lớp nghiệp vụ có giao dịch, không tạo vòng phụ thuộc. | Không sao chép bốn read route bỏ qua service hiện hữu. Tên module cuối cùng chưa quyết định. |
| Mọi phép thay đổi slot cùng appointment/offer phải xét dưới giao dịch; chuyển state đơn lẻ có điều kiện; chỉ mục unique hiện hữu vẫn là phòng thủ cuối cho một appointment active/slot. | AC-HT-01/02, HT-BR-07, BR-15/20 `OPEN`, [impact §2](../../bai-nop/day2/02-impact-analysis.md). | Unique hiện hữu **không** bảo vệ offer trùng. Có cần invariant/unique cho offer là `[CẦN XÁC NHẬN: BR-08/09/20]`. |
| Việc đến hạn được quét lại khi app khởi động và định kỳ lúc chạy; lỗi/gián đoạn không được suy thành đã xử lý thành công. | US-09/10; BR-13/22 `OPEN`; IR-02. | Chu kỳ quét, SLA và xử lý khi app/DB tắt `[CẦN XÁC NHẬN]`. Không cam kết đúng X phút. |
| Giữ 16 API cũ và thêm giao diện mới trong phạm vi được duyệt. | [context 10 §I](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md); [impact §3](../../bai-nop/day2/02-impact-analysis.md). | Không đổi payload/mã lỗi hiện hữu để đạt feature. |

## Câu hỏi chưa thể giải bằng research kỹ thuật

- `[CẦN XÁC NHẬN: Q01/BR-23, Owner]` Có chuyển appointment cũ hay chỉ lấp slot trống? Plan chỉ mô tả lấp slot trống; nếu câu trả lời khác, phải mở lại spec/plan.
- `[CẦN XÁC NHẬN: Q06/BR-03–08/14/18, chuyên môn/Privacy]` Eligibility, ưu tiên, đồng hạng, lịch trùng, dữ liệu y tế. Không định nghĩa thuật toán matching.
- `[CẦN XÁC NHẬN: Q08/BR-09/10/13/19/22, Operations]` X, mốc bắt đầu, timezone, timeout và độ trễ chấp nhận khi app tắt. Không đặt timer/SLA tùy ý.
- `[CẦN XÁC NHẬN: BR-11/12/15/16/17/20/21]` Accept là ý định hay booking; decline; slot đổi; quyền; kênh; phản hồi lặp; lịch sử. Các contract và state trong tài liệu sau chỉ là đề xuất có điều kiện.
- `[CẦN XÁC NHẬN: BR-24, Owner]` Demo hay vận hành thật, volume, target. Không có cơ sở định lượng hiệu năng hoặc chọn cấu trúc scale.

**Gate:** Nghiên cứu đủ để lập bản thiết kế B **có điều kiện**, chưa đủ để xem plan là sẵn sàng triển khai. Quy tắc nghiệp vụ OPEN cần được xác nhận trước khi viết AC và task thực hiện; không chạy `/speckit-tasks` hoặc `/speckit-implement` trong bước này.
