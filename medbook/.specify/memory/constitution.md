<!--
Sync Impact Report
- Version change: 1.0.0 -> 2.0.0
- Modified principles: business governance added as I-V; existing technical safeguards preserved as inherited constraints.
- Added sections: Business Context and Immutable Constraints; Business Analysis Workflow.
- Removed sections: none; prior technical safeguards are retained in condensed form.
- Follow-up TODOs: waiting-list details remain explicitly marked Cần xác nhận where evidence is insufficient.
-->

# MedBook Constitution

## Core Principles

### I. Tương thích với hai vai trò hiện tại
Mọi thay đổi về yêu cầu nghiệp vụ MUST tương thích với đúng hai vai trò đăng nhập
hiện có: `patient` và `staff`. Bác sĩ MUST được xem là dữ liệu, không phải người
dùng; bác sĩ không đăng nhập và không trực tiếp thao tác trong hệ thống. Không được
tự tạo vai trò đăng nhập thứ ba nếu chưa có quyết định nghiệp vụ được xác nhận.

### II. Chỉ sử dụng quy tắc có căn cứ
Mọi Business Rule MUST có nguồn quyết định hoặc bằng chứng từ hiện trạng MedBook,
yêu cầu đã cung cấp, hoặc quyết định được xác nhận. Không được suy đoán, bổ sung,
hoặc trình bày giả định như quy tắc đã chốt. Thông tin chưa đủ căn cứ MUST được
đánh dấu **Cần xác nhận**, nêu rõ phần còn thiếu và bên cần xác nhận nếu đã biết.

### III. Tài liệu nghiệp vụ trước giải pháp
Trong giai đoạn khám phá yêu cầu, đầu ra MUST chỉ tập trung vào vấn đề nghiệp vụ,
mục tiêu, tác nhân, phạm vi, ràng buộc, giá trị kỳ vọng, tiêu chí thành công,
Business Rule và câu hỏi mở. Không được đề xuất kiến trúc, cơ sở dữ liệu, API,
giao diện, công nghệ, code, hoặc kế hoạch triển khai ở giai đoạn này.

### IV. Bảo toàn bối cảnh hiện trạng
Phân tích MUST phân biệt điều hệ thống đang có, điều hệ thống không có, khoảng trống
đã ghi nhận và yêu cầu mới. Business Rules hiện hành MUST được giữ làm baseline; nếu
waiting list có khả năng mâu thuẫn hoặc mở rộng chúng, khác biệt MUST được nêu để
xác nhận trước khi coi là quy tắc mới.

### V. Truy vết và kiểm soát phạm vi
Mỗi kết luận nghiệp vụ MUST truy vết được về nguồn bối cảnh hoặc câu phát biểu của
người yêu cầu. Mỗi hạng mục MUST được phân loại In Scope, Out of Scope, Constraint,
hoặc **Cần xác nhận**. Không được dùng chi tiết kỹ thuật để suy ra nhu cầu nghiệp
vụ mới hoặc mở rộng waiting list ngoài yêu cầu đã nêu.

## Business Context and Immutable Constraints

- MedBook hiện có sáu bảng: `patients`, `users`, `specializations`, `doctors`,
  `slots`, và `appointments`.
- Các luồng hiện tại được cung cấp qua nhóm API dưới `/api`; tài liệu
  `context/boi-canh-chung/` là nguồn đối chiếu hiện trạng.
- `patient` tìm bác sĩ, xem slot trống, đặt lịch và hủy lịch của mình.
- `staff` xem lịch hẹn, xác nhận hoặc hủy lịch, và quản lý slot trong phạm vi hiện có.
- Bác sĩ chỉ là dữ liệu và không có tài khoản đăng nhập.
- Waiting list hiện chưa có. Thứ tự ưu tiên, mức ưu tiên y tế, thời hạn phản hồi,
  kênh liên hệ, cách xử lý xung đột, trạng thái và quyền quyết định đều là **Cần
  xác nhận** nếu nguồn hiện có chưa chốt.

## Inherited Project Safeguards

Các ràng buộc kỹ thuật đã được phê chuẩn trước đây vẫn có hiệu lực sau khi yêu cầu
nghiệp vụ được xác nhận: không phá vỡ hợp đồng đang chạy; không tự thêm dependency
runtime; giữ phân lớp route/service/repository; dùng SQL tham số hóa, không ORM;
bảo đảm chuyển trạng thái đồng thời an toàn; mỗi Business Rule có mã, nguồn và chủ
thể chịu trách nhiệm; tài liệu đi trước code; và tiêu chí chấp nhận phải có kiểm thử.
Phần này chỉ bảo toàn governance hiện hành, không phải đề xuất giải pháp kỹ thuật
cho waiting list trong giai đoạn khám phá.

## Business Analysis Workflow

Mỗi hoạt động khám phá MUST đọc bối cảnh hiện trạng và yêu cầu đầu vào, sau đó phân
biệt bằng chứng, giả định và câu hỏi mở. Đầu ra MUST được rà soát để không tạo
Business Rule mới ngoài căn cứ đã xác nhận, không đưa giải pháp kỹ thuật vào tài
liệu nghiệp vụ, và không làm thay đổi hai vai trò hoặc địa vị dữ liệu của bác sĩ.
Khi thiếu thông tin, hoạt động phải dừng ở việc ghi nhận **Cần xác nhận**, không tự
quyết thay chủ sở hữu nghiệp vụ.

## Governance

Constitution này là chuẩn ưu tiên cho hoạt động khám phá và đặc tả yêu cầu của
MedBook. Mọi sửa đổi MUST nêu lý do, phần bị ảnh hưởng, nguồn căn cứ và tác động tới
hai vai trò; sửa đổi chỉ hợp lệ sau khi được người có thẩm quyền nghiệp vụ xác nhận.

Phiên bản dùng Semantic Versioning: MAJOR cho thay đổi phá vỡ hoặc loại bỏ nguyên
tắc; MINOR cho nguyên tắc hoặc ràng buộc mới; PATCH cho làm rõ không đổi ý nghĩa.
Mọi tài liệu, review và hoạt động mới MUST kiểm tra vai trò, nguồn Business Rule,
nhãn **Cần xác nhận**, truy vết và ranh giới khám phá nghiệp vụ.

**Version**: 2.0.0 | **Ratified**: 2026-09-29 | **Last Amended**: 2026-12-05
