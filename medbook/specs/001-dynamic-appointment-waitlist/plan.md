# Implementation Plan: Dynamic Appointment Rescheduling & Waiting List Management

**Branch:** `001-dynamic-appointment-waitlist` (tên do setup-plan trả về; không xác nhận Git branch hiện tại) · **Date:** 2026-12-03 · **Spec:** [spec.md](./spec.md)  
**Human architecture decision:** B — điều phối trong process ứng dụng, PostgreSQL giữ state bền ([decision](../../bai-nop/day2/03-architecture-decision.md)). **Status:** Design draft có điều kiện, chưa sẵn sàng triển khai vì BR-01–24 và AC-US còn OPEN.

## Summary

Thiết kế đúng B: request và vòng xử lý định kỳ **trong cùng app process** chia sẻ nghiệp vụ điều phối; PostgreSQL giữ nhu cầu chờ, offer, hạn và việc chưa hoàn tất. Vòng định kỳ chỉ tìm việc đến hạn và đánh thức xử lý; restart có thể đọc lại state bền. Tương tác slot/appointment hiện hữu qua các ranh giới giao dịch được kiểm soát, giữ nguyên hợp đồng 16 endpoint. Không thêm worker, broker hoặc dependency runtime. Chi tiết nghiệp vụ chỉ được hoàn tất sau khi BR được Human xác nhận; xem [research](./research.md), [impact](../../bai-nop/day2/02-impact-analysis.md).

## Technical Context

| Mục | Giá trị / nguồn |
| --- | --- |
| Language/Version | Node.js 20; JavaScript CommonJS backend, ES module frontend — [context 10](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md). |
| Dependencies | Express 4, `pg`; không thêm runtime dependency. |
| Storage | PostgreSQL 16 là nguồn state bền; [data-model](./data-model.md) mô tả entity cần thêm ở mức thiết kế. |
| Testing | 14 integration test hiện hữu phải xanh; AC-US mới phải có test riêng, gồm concurrent accept/booking/timeout và restart theo [context 10 §VIII](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md). |
| Platform | App web demo một process app + PostgreSQL; backend route/service/repository và HTML/CSS/JS thuần. |
| Performance/scale | `[CẦN XÁC NHẬN: BR-24, Q17/Q18]` volume, SLO, thời gian tới offer; không tự đặt con số. |
| Time semantics | `[CẦN XÁC NHẬN: BR-10/19]` timezone, X, mốc bắt đầu; không dùng giờ máy client làm chuẩn nghiệp vụ. |
| Scope | US-01/02/03/04/06/07/09/10/11 Must có điều kiện; US-05/08 Should; US-06/07/03 chọn vòng AC đầu; AC-US chưa có. |

## Constitution Check

[constitution.md](../../.specify/memory/constitution.md) là template chưa ratify, không có quy tắc điền sẵn. Dùng [context 10](../../context/boi-canh-chung/10-nguyen-tac-va-rang-buoc.md) làm constraint có nội dung. **Gate trước nghiên cứu và sau thiết kế:**

| Nguyên tắc | Kế hoạch B | Trạng thái sau thiết kế |
| --- | --- | --- |
| I — 16 contract/14 test cũ | Contract mới tách biệt; không sửa request/response/error endpoint cũ. | Thiết kế phù hợp; thực thi/test chưa kiểm chứng. |
| II — chỉ Express + pg | Timer/điều phối nằm trong app và PostgreSQL; không broker/worker/dependency mới. | Thiết kế phù hợp. |
| III/IV — lớp và SQL | Route chỉ HTTP; service giữ rule/giao dịch; repository chứa SQL tham số; service không gọi service khác. | Thiết kế phù hợp; chi tiết code chưa kiểm chứng. |
| V — đồng thời | Đề xuất transaction, khóa slot và chuyển state có điều kiện; unique index appointment hiện hữu giữ nguyên. | **Chưa qua cổng kiểm chứng**: BR-20, kiểm thử race và khe hở HT-GAP-10. |
| VI/VII — nguồn quyết định trước code | Mọi policy chưa duyệt đánh `[CẦN XÁC NHẬN]`; không viết code. | Phù hợp cho plan; **chưa qua gate triển khai** do BR-01–24 OPEN. |
| VIII — test từ AC | [quickstart](./quickstart.md) nêu scenario, không coi là AC phê duyệt. | **Chưa qua gate triển khai**: AC-US và test tương ứng chưa có. |
| Quyền sở hữu, privacy, lỗi | Owner check tại service; contract mới không lộ lỗi kỹ thuật. | **Chưa qua cổng kiểm chứng**: BR-16/18 và test authorization/privacy. |
| Seed/restart | State mới không được seed ghi đè; khởi động quét bù; HT-GAP-01/02 phải được đánh giá. | **Chưa qua cổng kiểm chứng** bằng test restart. |

**Kết luận Constitution Check:** Không thấy vi phạm chủ ý trong bản thiết kế B. Các gate chưa qua là **thiếu quyết định nghiệp vụ và bằng chứng kiểm thử**, không phải được AI miễn trừ. Không chuyển plan thành task/implementation khi các gate đó còn mở.

## Component boundary

```text
Browser patient/staff
  → API routes mới (HTTP/role)
  → nghiệp vụ điều phối trong app process (policy + transaction + owner check)
  → repositories (SQL tham số) → PostgreSQL state bền
                            ↑
App process: vòng quét đến hạn ─┘
Existing appointment/slot flows → dữ liệu slot/appointment dùng chung
```

- **Reuse:** `demoAuth`/role middleware, slot và appointment repository, invariant `one_active_appointment_per_slot`, UI patient/staff, format lỗi hiện hữu. Reuse không cấp quyền waiting list/offer tự động (US-01/02/03/11; BR-16).
- **Extend có kiểm soát:** điểm tạo/mở slot và hủy appointment hiện hữu chỉ khi BR-01 xác nhận trigger; giữ contract cũ. Vùng `slotService.updateSlot` đang có HT-GAP-10, không coi hành vi hiện tại là mẫu an toàn.
- **New trong app:** ranh giới nghiệp vụ điều phối, state/repository cho nhu cầu chờ, offer và việc đến hạn; vòng quét cùng app process. Không có process worker/queue bên ngoài. Trách nhiệm cụ thể của staff so với tự động là `[CẦN XÁC NHẬN: BR-16/22]`.
- **Frontend:** chỉ hiển thị/thao tác theo quyền được duyệt; UI Should US-05/08 không được kéo vào Must. Không giả định SMS/email/Doctor login (BR-17/24).

## Integration points và luồng

| Luồng | Điểm hiện hữu / trình tự ở mức thiết kế | Trace và ngoại lệ |
| --- | --- | --- |
| Nhu cầu chờ | Patient hoặc staff theo quyền được duyệt ghi nhu cầu; không dùng `appointments.created_at` làm thời gian chờ. | US-01; BR-02/05/16/18 `[CẦN XÁC NHẬN]`. Thiếu/không hợp lệ → kết quả cần chốt. |
| Slot cần xét | Hủy lịch F-2 trả slot `available`; staff tạo/mở slot F-4 là nguồn tiềm năng. Sau khi state bền, bộ điều phối đánh giá eligibility theo rule được duyệt. | US-06; BR-01/15/19/24 `[CẦN XÁC NHẬN]`. Slot quá khứ/bị chặn/đã chiếm → không suy là đủ điều kiện. |
| Chọn candidate → offer | Bộ điều phối đọc nhu cầu hợp lệ, áp policy đã duyệt, ghi offer/việc đến hạn; patient chỉ thấy offer của mình. | US-07/11/02; BR-03–10/16–18/20 `[CẦN XÁC NHẬN]`. Không có candidate/đồng hạng/thiếu dữ liệu → policy mở. |
| Accept/decline | Request patient được kiểm owner, offer/hạn/slot; cập nhật state theo kết quả BR-11/12. Nếu accept tạo appointment, phải giữ AC-HT-01/02. | US-03/04; BR-09–12/14–16/19/20 `[CẦN XÁC NHẬN]`. Phản hồi muộn/lặp/slot đổi → kết quả mở. |
| Timeout/điều phối tiếp | Vòng quét tìm offer đến hạn trong PostgreSQL; cùng nghiệp vụ xử lý chuyển trạng thái có điều kiện; sau đó xét candidate tiếp nếu BR cho phép. | US-09/10; BR-07–10/12/13/15/19/20/22 `[CẦN XÁC NHẬN]`. App tắt → xử lý bù sau restart, không cam kết chính xác X. |
| Restart/lỗi | App khởi động kiểm state chưa hoàn tất; seed không được làm đổi state người dùng; việc lỗi cần còn khả năng kiểm tra/khôi phục. | US-09/10; BR-20/22; HT-GAP-01/02 `[CẦN XÁC NHẬN: SLA/owner recovery]`. |

## Transaction boundary, concurrency, retry/idempotency

- **Biên giao dịch:** tạo hoặc thay đổi offer/việc đến hạn và trạng thái liên quan phải nhất quán; khi nhánh accept dẫn tới booking, đọc/khóa slot, kiểm `available`, thay slot và tạo appointment trong cùng giao dịch như invariant hiện hữu (US-03; HT-BR-05–08; BR-11/15/20). Chưa kết luận accept luôn tạo booking.
- **Thứ tự khóa cho luồng mới:** khi cùng thao tác cần slot và offer, dùng một thứ tự thống nhất **slot → offer → appointment mới** để giảm deadlock. F-2 hiện khóa appointment cũ trước slot; nếu BR-23 sau này đưa chuyển lịch cũ vào scope, cần xem lại toàn bộ lock order. Bộ quét phải phát hiện offer đến hạn trước rồi khóa theo cùng thứ tự; không giữ khóa trong lúc gửi thông báo ngoài DB. Đây là quyết định kỹ thuật đề xuất, cần kiểm chứng bằng test đồng thời.
- **Chuyển state:** claim/expire/accept cần điều kiện trạng thái nguồn và kết quả quan sát được, không đọc rồi ghi tự do; nhiều timer/instance không được cùng kết luận thắng (BR-20; context 10 §V). Unique index hiện tại chỉ bảo vệ appointment, không bảo vệ hai offer cùng slot; `[CẦN XÁC NHẬN: BR-08/09/20]` liệu có invariant một offer mở trên slot.
- **Retry/idempotency:** retry không được làm mất dấu kết quả đã commit hoặc phát hành offer/booking trùng. Cách trả kết quả cho phản hồi lặp, retry sau lỗi mạng, giao việc lặp và thất bại liên lạc là `[CẦN XÁC NHẬN: BR-17/20/22]`. Kỹ thuật có thể dùng identity/state bền và chuyển trạng thái có điều kiện; chưa chọn key hay số lần retry.
- **Recovery:** app quét bù việc đến hạn sau khởi động và định kỳ, không dựa vào timer in-memory; trạng thái chưa giải quyết phải còn trong PostgreSQL. Nếu app/DB tắt, xử lý sẽ trễ; giới hạn trễ, trách nhiệm manual fallback và thông báo patient là `[CẦN XÁC NHẬN: BR-13/17/22]`. HT-GAP-01/02 về seed là rủi ro cần xử lý trước triển khai.

## Compatibility và quyền

- Không thay request/response/error của HT-API-01–16; contract feature mới nằm trong [contracts](./contracts/). Không đổi ý nghĩa `booked`/`confirmed`/`cancelled` hoặc `available`/`booked` của dữ liệu cũ. US-03 không mặc định hủy/chuyển appointment cũ (BR-23).
- Patient chỉ được thao tác dữ liệu của mình theo owner check tại service; staff có quyền cụ thể nào đối với waiting list/offer còn `[CẦN XÁC NHẬN: BR-16/18]`. Demo auth giả mạo được (HT-GAP-12), nên không tuyên bố tính bảo mật production.
- Lỗi của hợp đồng mới bằng tiếng Việt, không lộ SQL/stack; không thay mã lỗi endpoint cũ. Giữ 14 test cũ và thêm test từ AC-US sau khi được duyệt, gồm race và quyền.

## Project Structure

```text
specs/001-dynamic-appointment-waitlist/
├── spec.md
├── research.md
├── plan.md
├── data-model.md
├── contracts/
└── quickstart.md

server.js                  # app entry và startup hiện hữu; điểm khởi động quét dự kiến
src/routes/                # các route hiện hữu; contract mới là phần bổ sung
src/services/              # luật/giao dịch và điều phối trong app process
src/repositories/          # SQL tham số hóa
src/db/                    # PostgreSQL migration/seed hiện hữu
public/                    # patient/staff UI hiện hữu
tests/                    # integration tests hiện hữu
```

**Structure Decision:** Một ứng dụng hiện hữu; B thêm trách nhiệm điều phối trong process và dữ liệu bền. Cây trên mô tả vùng chịu tác động, **không** ấn định tên module/file mới. 

## Complexity Tracking

Không có ngoại lệ constraint được chấp thuận. Mọi policy còn OPEN được liệt kê với `[CẦN XÁC NHẬN]`; không dùng bảng này để hợp thức hóa vi phạm.

