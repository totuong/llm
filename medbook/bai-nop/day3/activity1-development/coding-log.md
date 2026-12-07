# Coding Log — T007 Core Matching & Offer Creation

**Trạng thái: Chưa triển khai — thiếu đặc tả frozen và tiền đề kỹ thuật.** Đây là báo cáo kiểm tra trước coding, không phải báo cáo một task đã hoàn thành. Nguồn task: [task-plan.md](task-plan.md), [development-context.md](development-context.md).

## 1. Coding task đã thực hiện

- Đã kiểm tra T007: nhận `SlotAvailable`, xếp hạng Patient, kiểm tra lịch trùng/offer `pending`, giữ slot và tạo offer trong transaction.
- Đã đối chiếu code hiện tại. [migrate.js](../../../src/db/migrate.js) vẫn chỉ tạo sáu bảng cũ; chưa có waiting list entry, slot offer, hold hoặc event. [appointmentService.js](../../../src/services/appointmentService.js) chưa ghi sự kiện khi hủy; [slotService.js](../../../src/services/slotService.js) chưa ghi sự kiện khi Staff mở slot. Repository tương ứng cũng chưa có.
- Không thể xác nhận Frozen Business Rules, Data Model, API Contract và Component → File Mapping vì `medbook/doc/specs/waitlist-feature.md` không tồn tại trong workspace hoặc lịch sử Git đã kiểm tra. Vì vậy **chưa viết mã nguồn** và **chưa đánh dấu T007 hoàn thành**.

## 2. Danh sách file đã thay đổi/tạo mới

| File | Thao tác |
| --- | --- |
| [coding-log.md](coding-log.md) | Tạo mới để ghi trạng thái và lý do chưa thể triển khai. |
| Mã nguồn MedBook | Không có file nào được sửa hoặc tạo. |

## 3. Business Rules đã hiện thực

**Chưa có.** Không thể gắn các mã frozen `BR-01..BR-08` với code khi đặc tả vắng mặt. Các quy tắc đã duyệt trong [BusinessRules.md](../../day1/BusinessRules.md) liên quan đến T007 là `HT-BR-17` (xếp hạng), `HT-BR-18` (offer 15 phút), `HT-BR-19` (slot tuần tự, một pending/Patient, tránh lịch trùng), `HT-BR-23` (giữ slot), `HT-BR-24` (first-commit-wins), `HT-BR-25` (trigger). Chúng là căn cứ phân tích, **chưa được cài đặt** trong lượt này.

## 4. Giả định kỹ thuật

Không áp dụng giả định kỹ thuật vào mã. [Architecture Blueprint](../../day2/ArchitectureBlueprint.md) có đề xuất tên bảng/file và cơ chế hold, nhưng không phải DDL hoặc mapping đã frozen. Chọn các tên đó để viết code trước khi có mục 4/6 sẽ vượt quá căn cứ và có nguy cơ sai contract. Các tiền đề của T007 là T001 (frozen spec), T002 (schema), T004 (repository), T005 (trigger), T006 (chặn đặt trực tiếp); hiện chưa hoàn tất trong codebase.

## 5. Nội dung còn lại ngoài phạm vi task

- T008 xử lý `Accepted`/`Declined` và Staff can thiệp; T009 timeout scheduler; T010 notification; T011 API; T012/T013 UI. Không thực hiện các task này trong lượt T007.
- Để triển khai T007 đúng yêu cầu, cần cung cấp `doc/specs/waitlist-feature.md` và hoàn tất/cho phép thực hiện các tiền đề T002/T004/T005/T006. Sau đó mới chốt danh sách file theo mục 6, viết service, và kiểm chứng transaction/concurrency bằng test trên DB test riêng.
