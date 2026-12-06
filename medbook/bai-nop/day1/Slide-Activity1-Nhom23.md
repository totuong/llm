# Activity 1 — Quản lý linh hoạt danh sách chờ MedBook

> **Nhóm 23** · Tô Duy Tường — 20252043M · Hoàng Hải Nam — 20252022M · Phạm Nhật Minh — 20252033M
>
> **Thời lượng đề xuất:** 5:00 phút · **7 slide**

---

## Slide 1 — Trang bìa

**Quản lý linh hoạt danh sách chờ**  
*Dynamic Appointment Rescheduling & Waiting List Management — MedBook*

- **Nhóm 23**
- Tô Duy Tường — **20252043M**
- Hoàng Hải Nam — **20252022M**
- Phạm Nhật Minh — **20252033M**

**Speaker Notes — 0:25**

> Xin chào, chúng em là Nhóm 23. Activity 1 tập trung làm rõ yêu cầu cho tính năng tự động lấp slot khám bị trống bằng danh sách chờ của MedBook.

---

## Slide 2 — 1. Business Problem

- **Business Goal:** Tự động chọn bệnh nhân phù hợp, gửi offer và chuyển lượt để lấp slot vừa trống.
- **Pain Point 1:** Staff phải gọi/nhắn từng bệnh nhân trong waiting list.
- **Pain Point 2:** Chưa có cơ chế chọn ứng viên, theo dõi offer và timeout.
- **Stakeholders:** Patient · Medical Staff · Hospital/Business Owner · Doctor *(chỉ nhận thông báo)*.

**Speaker Notes — 0:45**

> Vấn đề cốt lõi là slot trống sau khi hủy lịch đang bị trả về trạng thái available, còn việc tìm người phù hợp vẫn làm thủ công. Mục tiêu là tận dụng slot tốt hơn, giảm tải cho Staff và tạo cơ hội cho Patient đang chờ. Doctor chỉ là bên nhận thông báo, không phải actor thao tác.

---

## Slide 3 — 2. Requirement Clarification

### 3 câu hỏi quan trọng và quyết định đã chốt

1. **Xếp hạng khi nhiều bệnh nhân phù hợp?**  
   Ưu tiên y tế → đúng bác sĩ/chuyên khoa → `created_at` sớm nhất.
2. **Offer chờ phản hồi bao lâu?**  
   15 phút từ lúc tạo/gửi; `Accepted`/`Declined`; quá hạn → `Expired` và chuyển lượt.
3. **Nhiều slot hoặc xung đột lịch xử lý thế nào?**  
   Slot gần nhất xử lý trước; mỗi Patient tối đa 1 `pending`; loại lịch `booked`/`confirmed` bị trùng.

### Human decisions bổ sung

- Accept → tạo appointment `booked`, Staff mới xác nhận `confirmed`.
- Giữ slot trong 15 phút; **first-commit-wins** khi cạnh tranh.
- Trigger khi appointment bị hủy hoặc Staff mở lại slot `available`.

**Open Questions còn lại:** Quyền/vòng đời waiting list; nguồn dữ liệu ưu tiên y tế; slot sát giờ khám; reliability notification; privacy/audit.

**Speaker Notes — 0:50**

> Ba điểm làm rõ quan trọng nhất là cách xếp hạng, thời hạn offer và xử lý đồng thời nhiều slot hoặc lịch trùng. Nhóm đã chốt thêm bốn nguyên tắc vận hành: Accept tạo booked, slot được giữ trong thời gian pending, thao tác hợp lệ commit trước được ưu tiên, và trigger được xác định rõ. Một số vấn đề về quyền, dữ liệu và phi chức năng vẫn để mở cho Activity 2.

---

## Slide 4 — 3. Requirement Package

### 3 User Stories ưu tiên nhất

- **WL-Y-06:** System tạo và gửi offer 15 phút cho Patient phù hợp.
- **WL-P-05:** Patient chấp nhận hoặc từ chối offer.
- **WL-Y-07:** System hết hạn offer và chuyển lượt.

### Acceptance Criteria minh họa — WL-Y-06

| Tình huống | Given | When | Then |
|---|---|---|---|
| Happy Path | Slot trống, Patient đủ điều kiện | System xếp hạng | Tạo `pending`, hạn 15 phút, gửi offer |
| Từ chối | Offer `pending` còn hạn | Patient gửi `Declined` | Ghi nhận từ chối, chuyển Patient kế tiếp |
| Timeout | Offer `pending` quá 15 phút | Không có phản hồi | Chuyển `Expired`, chuyển lượt |

**Speaker Notes — 1:00**

> Ba story này tạo thành một vòng lặp hoàn chỉnh: chọn và gửi offer, nhận quyết định của Patient, rồi xử lý timeout. Bảng minh họa ba tình huống chính của story gửi offer. Các acceptance criteria đầy đủ trong package còn bao phủ exception dữ liệu/trạng thái và conflict slot không còn khả dụng hoặc Patient bị trùng lịch.

---

## Slide 5 — 4. Requirement Review

### 3 gaps quan trọng nhất và cách Nhóm 23 xử lý

1. **Thiếu dữ liệu/API cho waiting list, offer, notification**  
   → Ghi nhận là phạm vi thiết kế tiếp theo; chưa tự chốt schema/API.
2. **Xung đột trạng thái `Accepted` – `booked`/`confirmed` và giữ slot**  
   → Chốt `HT-BR-22/23`: Accept tạo `booked`; slot được giữ trong 15 phút.
3. **Concurrency giữa Patient, timeout và Staff**  
   → Chốt `HT-BR-24`: first-commit-wins; thao tác đến sau bị từ chối rõ ràng.

**Còn cần xử lý:** Reliability thông báo/timer, privacy, audit và chỉ tiêu đo hiệu quả.

**Speaker Notes — 0:50**

> Review cho thấy rủi ro lớn nhất không chỉ nằm ở chức năng mới mà còn ở dữ liệu, trạng thái và xử lý đồng thời. Nhóm không tự đoán thiết kế database/API, mà chuyển phần đó sang Activity 2. Các mâu thuẫn nghiệp vụ chính đã được Human quyết định và ghi thành các rule mới.

---

## Slide 6 — 5. Prioritized Backlog — MVP

### Must Have

**Patient:** `WL-P-01`, `WL-P-04`, `WL-P-05`, `WL-P-07`  
**Medical Staff:** `WL-S-02`, `WL-S-04`  
**System:** `WL-Y-01` → `WL-Y-08`, `WL-Y-10`, `WL-Y-11`

> Tổng cộng **16 Must Have** cho vòng lặp MVP: đăng ký chờ → chọn → offer → phản hồi/timeout → chuyển lượt.

### Human điều chỉnh khác AI

- **WL-S-02:** `Should Have` → **`Must Have`**.
- **Lý do:** Staff cần quyền hủy/thu hồi offer như cơ chế dự phòng an toàn trong tình huống khẩn cấp.

**Speaker Notes — 0:45**

> Backlog MVP ưu tiên các story trực tiếp tạo nên vòng điều phối và các ràng buộc an toàn. Nhóm đã nâng WL-S-02 từ Should lên Must vì hệ thống cần một đường dự phòng do Staff kiểm soát ngay từ phiên bản đầu. Các thông báo mở rộng và audit chi tiết được giữ ở mức thấp hơn để tập trung vào core flow.

---

## Slide 7 — Thảo luận Human–AI Collaboration

### 1. AI hỗ trợ tốt nhất ở bước nào? Vì sao?

- **Requirement Review & Acceptance Criteria:** AI nhanh chóng hệ thống hóa tài liệu, phát hiện gap, conflict, edge case và chuyển thành kịch bản kiểm thử.
- AI đặc biệt hữu ích khi đối chiếu nhiều nguồn: Business Rules ↔ User Stories ↔ API/Database hiện trạng.

### 2. Bước nào bắt buộc Human phải quyết định?

- Các trade-off nghiệp vụ: ưu tiên bệnh nhân, giữ slot, xử lý `Accepted`, quyền Staff và mức chấp nhận rủi ro.
- Các vấn đề ảnh hưởng bệnh nhân/bệnh viện: privacy, notification, concurrency và trách nhiệm vận hành.

**Speaker Notes — 0:25**

> AI mạnh ở việc tổng hợp, phát hiện thiếu sót và tạo các trường hợp kiểm thử có hệ thống. Nhưng Human phải quyết định các trade-off ảnh hưởng trực tiếp đến chính sách bệnh viện, quyền bệnh nhân, an toàn vận hành và trách nhiệm khi có xung đột.

---

## Thông điệp kết luận

> Nhóm 23 đã biến một yêu cầu nghiệp vụ còn mơ hồ thành một Requirement Package có rule, story, acceptance criteria, review gap và backlog MVP; đồng thời giữ rõ ranh giới giữa đề xuất của AI và quyết định nghiệp vụ của Human.

