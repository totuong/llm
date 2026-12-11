# Đặc tả quản lý mức ưu tiên bệnh nhân

- **Nhánh** `test2`
- **Ngày** 2026-12-11
- **Trạng thái** Đã triển khai

Staff cần xem và cập nhật mức ưu tiên dùng để xếp hạng bệnh nhân trong Waiting List. Tính năng mở rộng [đặc tả Waiting List, BR-02](./waitlist-feature.md#2-frozen-business-rules-br-01--br-08).

## Kịch bản người dùng và kiểm thử

### US-01 · Xem mức ưu tiên của bệnh nhân (P1)

Là Staff, tôi muốn mở trang **Quản lý bệnh nhân** từ sidebar để biết mức ưu tiên hiện tại trước khi chỉnh sửa.

**Kiểm thử độc lập** Đăng nhập bằng tài khoản Staff và mở mục mới.

| AC | Cho trước | Khi | Kết quả |
| --- | --- | --- | --- |
| AC-01 | Có bệnh nhân đã được cấp mức và bệnh nhân chưa được cấp mức | Staff bấm **Quản lý bệnh nhân** | Trình duyệt mở `/patients`. Danh sách hiển thị tên, ID và mức đã lưu của mỗi bệnh nhân. Giá trị `null` hiển thị là **Chưa cấp mức**. |
| AC-02 | Người dùng có vai trò Patient | Mở ứng dụng, truy cập `/patients` hoặc gọi API danh sách | Sidebar của Patient ẩn mục quản lý. Truy cập `/patients` chuyển về trang tổng quan. API trả `403 FORBIDDEN`. |

### US-02 · Cập nhật mức ưu tiên (P1)

Là Staff, tôi muốn cấp hoặc đổi mức của một bệnh nhân để hệ thống xét hồ sơ theo mức đã lưu.

**Kiểm thử độc lập** Chọn một mức khác, bấm **Lưu**, sau đó tải lại danh sách.

| AC | Cho trước | Khi | Kết quả |
| --- | --- | --- | --- |
| AC-03 | Staff chọn một bệnh nhân đã có hồ sơ | Chọn mức 1, 2 hoặc 3 và bấm **Lưu** | Giao diện báo đã lưu. Tải lại vẫn thấy mức mới trên đúng hồ sơ. |
| AC-04 | Hồ sơ chưa được cấp mức và Patient chưa thể ghi danh | Staff cấp một mức hợp lệ | Patient có thể ghi danh nếu đáp ứng các điều kiện khác của Waiting List. |
| AC-05 | Hai bệnh nhân đang chờ và đều đủ điều kiện | Staff đổi mức để thay đổi thứ tự trước khi hệ thống xét slot | Lượt xét tiếp theo dùng mức mới. Các quy tắc phá hòa của BR-02 tiếp tục áp dụng. |
| AC-06 | Đã có đề xuất đang chờ phản hồi | Staff đổi mức ưu tiên | Đề xuất giữ nguyên người nhận, trạng thái và hạn phản hồi. |

### Trường hợp biên

- Danh sách rỗng hiển thị trạng thái trống.
- Thiếu danh tính demo trả `401`. Patient gọi API cập nhật trả `403`.
- ID sai định dạng, dữ liệu thừa, hoặc giá trị mức ngoài ba số nguyên hợp lệ trả `400`.
- ID hợp lệ nhưng bệnh nhân không tồn tại trả `404`.
- Khi lưu thất bại, giao diện hiển thị lỗi và giữ lựa chọn để Staff có thể thử lại.

## Yêu cầu chức năng

- **FR-001** Mục **Quản lý bệnh nhân** trong sidebar Staff dẫn tới trang riêng tại `/patients`. Staff có thể tải lại danh sách trên trang này hoặc quay về các mục của trang tổng quan qua sidebar.
- **FR-002** Staff xem được các hồ sơ bệnh nhân, gồm cả hồ sơ chưa ghi danh Waiting List. Dữ liệu hiển thị giới hạn ở ID, tên và mức ưu tiên.
- **FR-003** Staff có thể lưu từng bệnh nhân với một trong ba mức **1 · Thường**, **2 · Ưu tiên**, **3 · Khẩn cấp**.
- **FR-004** API đọc và ghi bắt buộc xác thực demo và vai trò Staff. Chỉ trường mức ưu tiên được chấp nhận trong yêu cầu cập nhật.
- **FR-005** Mức được lưu trên hồ sơ bệnh nhân và được đọc trực tiếp trong lần kiểm tra ghi danh hoặc xếp hạng tiếp theo. Thay đổi mức không tự tạo lượt điều phối.

### Thực thể chính

**Bệnh nhân** có ID, tên và mức ưu tiên dùng cho Waiting List. Cột hiện có `patients.waitlist_priority` nhận giá trị `1`, `2`, `3` hoặc `NULL` nếu chưa được cấp mức. API cập nhật nhận ba mức đã định.

## Hợp đồng API

Cả hai endpoint yêu cầu header `X-Demo-User-Id`. Yêu cầu `PATCH` dùng `Content-Type: application/json`.

| Method | Đường dẫn | Dữ liệu đầu vào | Phản hồi thành công |
| --- | --- | --- | --- |
| GET | `/api/staff/patients/priorities` | — | `200`, `data` là mảng hồ sơ sắp theo tên rồi ID. |
| PATCH | `/api/staff/patients/:id/priority` | ID nguyên dương trong phạm vi PostgreSQL `integer` và body `{"waitlist_priority": 2}`. | `200`, `data` là hồ sơ đã cập nhật. |

Mỗi hồ sơ trong phản hồi gồm `id`, `name` và `waitlist_priority`. Ví dụ phản hồi cập nhật

```json
{
  "data": { "id": 1, "name": "Nguyễn Minh An", "waitlist_priority": 2 }
}
```

Phản hồi lỗi có cấu trúc `{"error":"…","code":"…"}`.

| HTTP | Mã | Điều kiện |
| --- | --- | --- |
| 400 | `INVALID_INPUT` | ID, body hoặc mức ưu tiên không hợp lệ. |
| 401 | `UNAUTHENTICATED` | Thiếu hoặc sai danh tính demo. |
| 403 | `FORBIDDEN` | Tài khoản được xác thực có vai trò Patient. |
| 404 | `PATIENT_NOT_FOUND` | ID hợp lệ và không tìm thấy hồ sơ khi cập nhật. |

## Tiêu chí thành công

- **SC-001** Staff có thể lưu thay đổi trong ba thao tác khi mở mục quản lý từ sidebar, chọn mức và bấm **Lưu**. Tải lại xác nhận giá trị đã lưu.
- **SC-002** Kiểm thử quyền xác nhận cả hai endpoint trả đúng mã lỗi khi thiếu danh tính hoặc sai vai trò. Yêu cầu cập nhật lỗi giữ nguyên giá trị trong DB.
- **SC-003** Kiểm thử điều phối xác nhận thứ tự ưu tiên thay đổi ở lượt xét tiếp theo và đề xuất đã phát vẫn phản hồi được theo hạn ban đầu.

## Giả định

- Các mức là dữ liệu điều phối demo theo BR-02 của Waiting List.
- Staff chọn một trong ba mức đã định. Trạng thái **Chưa cấp mức** biểu thị dữ liệu hồ sơ hiện có.
- Nếu nhiều Staff cập nhật cùng hồ sơ, lần ghi commit sau cùng xác định mức hiện hành.
