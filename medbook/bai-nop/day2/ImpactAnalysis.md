# Impact Analysis — Quản lý linh hoạt danh sách chờ

**MedBook · Activity 2 · Bước 1**

Phạm vi: xác định thành phần chịu tác động từ Requirement Context đã được Human phê duyệt; các tên API mới hoặc cấu trúc dữ liệu mới **chưa được xác định** ở bước này. Nguồn: [Business Rules](../day1/BusinessRules.md), [User Stories](../day1/UserStories.md), [Acceptance Criteria](../day1/AcceptanceCriteria.md), [Prioritized Backlog](../day1/PrioritizedBacklog.md), [Requirement Review](../day1/RequirementReview.md), [dữ liệu hiện trạng](../../context/boi-canh-chung/04-du-lieu.md), [API hiện trạng](../../context/boi-canh-chung/05-api.md), [thành phần và luồng](../../context/boi-canh-chung/06-thanh-phan-va-luong.md), [ràng buộc hiện trạng](../../context/boi-canh-chung/07-phi-chuc-nang-va-cau-hinh.md). `current-system-context.md` không hiện diện trong workspace; bộ `context/boi-canh-chung/` là nguồn đối chiếu hiện trạng được tìm thấy.

## 1. Task-specific Context

### User Stories trực tiếp liên quan — Must Have theo Human

| Nhóm luồng | User Stories |
| --- | --- |
| Đầu vào và thông báo offer | `WL-P-01` ghi danh; `WL-P-04` nhận offer kèm hạn; `WL-P-05` chấp nhận/từ chối; `WL-P-07` tránh offer trùng lịch. |
| Điều phối | `WL-Y-01` phát hiện slot trống; `WL-Y-02` xếp hạng; `WL-Y-03` xử lý slot tuần tự; `WL-Y-04` tối đa một offer `pending`/Patient; `WL-Y-05` loại trừ lịch trùng; `WL-Y-06` tạo/gửi offer; `WL-Y-07` hết hạn/chuyển lượt; `WL-Y-08` từ chối phản hồi muộn; `WL-Y-10` chuyển `Accepted` thành appointment. |
| Can thiệp Staff | `WL-S-02` thu hồi offer `pending`; `WL-S-04` gán thủ công slot; `WL-Y-11` áp dụng can thiệp và ghi lý do. |

Thông báo hết hạn/xác nhận và thông báo mở rộng cho Staff/Doctor thuộc `WL-P-06`, `WL-Y-09` **Should Have** theo quyết định Human, dù `HT-BR-20` và một số AC vẫn nêu các sự kiện này. Tạm dừng điều phối từng slot (`WL-S-03`) cũng là **Should Have**; vẫn được ghi nhận là tác động của `HT-BR-21`, không nâng thành Must Have.

### Business Rules và constraints

| Nhóm | Quy tắc / ràng buộc liên quan |
| --- | --- |
| Chọn ứng viên | `HT-BR-17`: ưu tiên y tế Khẩn cấp > Ưu tiên > Thường, phù hợp bác sĩ/chuyên khoa, rồi `created_at` sớm nhất; `HT-BR-19`: xử lý slot tuần tự theo giờ khám gần nhất, tối đa một offer `pending` mỗi Patient, loại trừ lịch `booked`/`confirmed` trùng giờ. |
| Offer và slot | `HT-BR-18`: phản hồi `Accepted`/`Declined`, hạn 15 phút từ lúc tạo và gửi, quá hạn thành `Expired` và chuyển lượt; `HT-BR-23`: tạm khóa slot khi offer `pending`, mở `available` nếu hết ứng viên sau từ chối/hết hạn; `HT-BR-24`: first-commit-wins giữa phản hồi, timeout, can thiệp Staff. |
| Kết quả và kích hoạt | `HT-BR-22`: `Accepted` tạo appointment `booked`, Staff mới xác nhận `confirmed`; `HT-BR-25`: kích hoạt khi hủy appointment giải phóng slot hoặc Staff mở lại slot sang `available`. |
| Can thiệp / thông báo | `HT-BR-21`: Staff thu hồi offer, tạm dừng slot, gán thủ công; mọi can thiệp cần lý do. `HT-BR-20`: in-app/SMS giả lập cho các sự kiện và bên nhận đã nêu; Doctor chỉ là dữ liệu, không có đăng nhập. |
| Giới hạn hiện hành | `HT-BR-02/03`: xác thực demo và hai vai trò `patient`, `staff`; `HT-BR-05/07/08`: chỉ đặt slot `available`, tối đa một appointment hoạt động/slot, cạnh tranh đặt cùng slot chỉ một bên thành công; `HT-BR-09/10/15/16`: hủy giải phóng slot, Staff xác nhận, Staff mở/chặn slot, slot `booked` cũng có thể là slot bị chặn mà không có appointment. |

### Entities, APIs và thành phần hiện trạng

Sáu bảng PostgreSQL hiện có: `patients`, `users`, `specializations`, `doctors`, `slots`, `appointments`. `patients` chưa có mức ưu tiên y tế; `doctors` liên kết `specializations` nhưng không có tài khoản; `slots` chỉ có `available`/`booked`, ngày và giờ tách rời; `appointments` chỉ có `booked`/`confirmed`/`cancelled`, có `created_at` và unique index cho tối đa một lịch hoạt động/slot. Chưa có dữ liệu waiting list, offer, phản hồi hay thông báo (`RR-M-001`).

API hiện có liên quan: `GET /api/specializations`, `GET /api/doctors`, `GET /api/doctors/:id/slots`, `GET /api/slots/available`, `GET/POST /api/slots`, `PUT /api/slots/:id`, `POST /api/appointments`, `GET /api/my-appointments`, `GET /api/appointments`, `POST /api/appointments/:id/confirm`, `POST /api/appointments/:id/cancel`, cùng `POST /api/demo-login`, `GET /api/me` và header `X-Demo-User-Id`. Chưa có API waiting list, offer, phản hồi, can thiệp hoặc thông báo (`RR-M-002`).

Thành phần có điểm giao: giao diện Patient/Staff, `server.js` và routes, `demoAuth`/`requireRole`, `slotService`/`appointmentService`, repositories cho patient/doctor/slot/appointment và `migrate.js`. Việc đặt/hủy appointment hiện có giao dịch; sửa slot hiện kiểm tra rồi ghi ngoài giao dịch (`HT-GAP-10`). Seed chạy mỗi lần khởi động và có thể ghi đè trạng thái mẫu; các slot không lưu múi giờ, ngày “hôm nay” ở server và trình duyệt có thể lệch.

### Thông tin còn thiếu — Cần xác nhận

- Quyền và vòng đời mục waiting list, dữ liệu bắt buộc, quyền xem/sửa/rút; nguồn và thẩm quyền xác định ưu tiên y tế (`RR-M-001`, `RR-M-009`, `RR-A-007`).
- Slot sát giờ khám, tiêu chí phá hòa khi nhiều slot cùng giờ, trạng thái khi không còn ứng viên, thời điểm kiểm tra lại xung đột (`RR-A-006`, `RR-E-011`, `RR-M-010`, `RR-E-015`, `RR-A-023`).
- Trạng thái sau thu hồi/gán thủ công, quan hệ với offer đang tồn tại, phạm vi audit và thời hạn lưu (`RR-N-021`); chi tiết xử lý slot mất khả dụng sau khi gửi offer (`AC-Y06-05`, `AC-P05-05`).
- Mã lỗi, xử lý thông báo gửi lỗi/trùng, khôi phục timeout sau restart, dữ liệu riêng tư, múi giờ và chỉ tiêu vận hành (`RR-N-018` đến `RR-N-020`, `RR-N-022`, `RR-M-024`).

## 2. Impact Analysis Matrix

**Quy ước mức độ:** High = chạm vào trạng thái/nhất quán của luồng cốt lõi hoặc dữ liệu chưa có; Medium = thay đổi giao diện, quyền hoặc vận hành gắn với luồng; Low = chỉ dùng lại khả năng hiện hành. `New` biểu thị capability hiện chưa có, không ấn định thiết kế hay tên endpoint. Cột API/Database chỉ nêu API hiện có và dữ liệu liên quan; “API mới: Cần xác nhận” là khoảng trống hợp đồng.

| Requirement / US / AC | Module / Component bị ảnh hưởng | Loại thay đổi (Reuse / Extend / New) | API / Database liên quan | Mức độ ảnh hưởng (High / Medium / Low) | Ghi chú truy vết |
| --- | --- | --- | --- | --- | --- |
| `WL-P-01` ghi danh | Patient UI, xác thực/phân quyền, nghiệp vụ và dữ liệu danh sách chờ | New | `patients`, `users`, `doctors`, `specializations`; API mới: Cần xác nhận | High | `RR-M-001/002/009`; dữ liệu và quyền ghi danh Cần xác nhận. |
| `WL-Y-01`, `HT-BR-25` kích hoạt khi slot trống | `appointmentService.cancelAppointment`, `slotService.updateSlot`, luồng điều phối | Extend / New | `POST /api/appointments/:id/cancel`, `PUT /api/slots/:id`; `appointments`, `slots` | High | Trigger đã chốt tại `RR-A-005`; tạo slot mới không thuộc trigger đã duyệt. |
| `WL-Y-02`, `HT-BR-17` xếp hạng | Nghiệp vụ chọn ứng viên, dữ liệu Patient/Doctor/Specialization và mục chờ | New / Extend | `patients`, `doctors`, `specializations`; dữ liệu waiting list: Cần xác nhận | High | `RR-A-007`: nguồn và quyền xác định ưu tiên y tế Cần xác nhận. |
| `WL-Y-03`, `HT-BR-19` xử lý slot tuần tự | Nghiệp vụ điều phối và truy vấn slot | New / Extend | `slots` (ngày, giờ bắt đầu); API mới: Cần xác nhận | High | `RR-E-011`, `RR-A-023`: phá hòa và định nghĩa giờ gần nhất Cần xác nhận. |
| `WL-Y-04`, `HT-BR-19/24` một offer `pending` mỗi Patient | Nghiệp vụ offer, kiểm soát cạnh tranh, dữ liệu offer | New | `patients`, dữ liệu offer: Cần xác nhận | High | `RR-N-017` đã giải quyết nguyên tắc first-commit-wins, chưa ấn định cơ chế. |
| `WL-P-07`, `WL-Y-05`, `AC-Y06-05`, `HT-BR-19` loại trừ lịch trùng | Nghiệp vụ chọn ứng viên, truy vấn appointment/slot | Extend / New | `appointments`, `slots`, `POST /api/appointments` | High | `RR-C-008`: phạm vi quy tắc đối với đặt lịch thường Cần xác nhận. |
| `WL-Y-06`, `WL-P-04`, `AC-Y06-01`, `HT-BR-18/20/23` tạo, gửi, giữ slot | Nghiệp vụ offer, thông báo, trạng thái slot, Patient UI | New / Extend | `slots`; dữ liệu offer/thông báo và API mới: Cần xác nhận | High | Slot tạm khóa đã chốt `RR-C-004`; giao hàng thông báo lỗi `RR-N-018` Cần xác nhận. |
| `WL-P-05`, `AC-P05-01/02/03`, `HT-BR-18/24` phản hồi | Patient UI, xác thực quyền sở hữu, nghiệp vụ offer | New | Dữ liệu offer; API mới: Cần xác nhận | High | Chỉ `Accepted`/`Declined`; mã lỗi, trạng thái bất thường Cần xác nhận. |
| `WL-Y-10`, `HT-BR-22`, `AC-P05-01` chấp nhận thành lịch | Nghiệp vụ appointment/slot, truy vấn appointment, Staff UI xác nhận | Extend | `appointments`, `slots`, `POST /api/appointments/:id/confirm` | High | `RR-C-003` đã giải quyết: tạo `booked`, Staff xác nhận; giữ invariant một lịch hoạt động/slot. |
| `WL-Y-07`, `AC-Y07-01/04`, `HT-BR-18/23` hết hạn, chuyển lượt | Nghiệp vụ offer/điều phối, trạng thái slot, thông báo | New / Extend | `slots`, dữ liệu offer/thông báo; API mới: Cần xác nhận | High | `RR-N-019`: khôi phục sau restart và tránh xử lý lặp Cần xác nhận; thông báo hết hạn là `Should Have` theo backlog. |
| `WL-Y-08`, `AC-P05-04`, `AC-Y07-03`, `HT-BR-24` phản hồi muộn/cạnh tranh | Nghiệp vụ phản hồi, timeout và can thiệp Staff | New | Dữ liệu offer/slot; API mới: Cần xác nhận | High | `RR-N-016`, `RR-E-012/013` đã chốt first-commit-wins; chi tiết lỗi Cần xác nhận. |
| `WL-S-02`, `WL-Y-11`, `HT-BR-21/24` thu hồi offer | Staff UI, phân quyền, nghiệp vụ offer và ghi lý do | New | `users` (`staff`), dữ liệu offer/lý do; API mới: Cần xác nhận | High | Trạng thái sau thu hồi, thông báo và phạm vi audit Cần xác nhận (`RR-N-021`). |
| `WL-S-04`, `WL-Y-11`, `HT-BR-21/24` gán thủ công | Staff UI, phân quyền, nghiệp vụ slot/appointment, ghi lý do | New / Extend | `slots`, `appointments`, `users`, `patients`; API mới: Cần xác nhận | High | Cần xác nhận kết quả khi có offer đang `pending`, lịch trùng và trạng thái appointment; first-commit-wins đã chốt. |
| `HT-BR-20`, `AC-Y06-01`, `AC-Y06-04`, `AC-Y07-04` thông báo | Patient UI, Staff UI, dữ liệu Doctor, khả năng gửi in-app/SMS giả lập | New | Dữ liệu thông báo/API mới: Cần xác nhận; `patients`, `doctors`, `users` | Medium | Offer ban đầu là Must Have; thông báo hết hạn/xác nhận và cho Staff/Doctor là Should Have. `RR-N-018/020` Cần xác nhận. |
| `HT-BR-02/03`, `RR-M-009` quyền truy cập | `demoAuth`, `requireRole`, Patient/Staff UI, nghiệp vụ sở hữu dữ liệu | Extend | `users`, `patients`, `GET /api/me`, header `X-Demo-User-Id` | Medium | Chỉ hai vai trò hiện có; ma trận quyền waiting list/offer Cần xác nhận. |
| `HT-BR-05/07/09/15/16/23` slot khi hủy, chặn/mở và đặt trực tiếp | Nghiệp vụ slot/appointment, truy vấn slot, giao diện đặt lịch | Extend | `POST /api/appointments`, `POST /api/appointments/:id/cancel`, `PUT /api/slots/:id`; `slots`, `appointments` | High | Slot `booked` có thể bị Staff chặn; slot có offer `pending` không cho đặt trực tiếp. `HT-GAP-10` là rủi ro hiện trạng liên quan cạnh tranh. |

Các dòng `New` chỉ xác định **vùng tác động**. Tên endpoint, bảng, cột, cơ chế khóa và cách gửi thông báo thuộc bước thiết kế sau khi các mục “Cần xác nhận” được quyết định.
