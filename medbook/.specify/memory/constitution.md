<!--
Sync Impact Report:
- Version change: Initial Draft (0.0.0) → 1.0.0
- List of modified principles:
  - PRINCIPLE_1: Placeholder → I. Không phá hợp đồng đang chạy
  - PRINCIPLE_2: Placeholder → II. Không thêm dependency runtime
  - PRINCIPLE_3: Placeholder → III. Kiến trúc phân lớp, không nhảy tầng
  - PRINCIPLE_4: Placeholder → IV. SQL thuần, tham số hóa, không ORM
  - PRINCIPLE_5: Placeholder → V. Đổi trạng thái đồng thời phải an toàn
  - Added PRINCIPLE_6: VI. Không quy tắc nghiệp vụ nào thiếu mã và nguồn quyết định
  - Added PRINCIPLE_7: VII. Tài liệu trước, code sau
  - Added PRINCIPLE_8: VIII. Kiểm thử từ tiêu chí chấp nhận, không từ code
- Added sections:
  - Technical Constraints (Ràng buộc kỹ thuật bổ sung)
  - Development Workflow & Quality Gates (Quy trình phát triển & Cổng chất lượng)
- Removed sections: None
- Follow-up TODOs: None (All placeholders fully replaced)
-->

# MedBook Constitution

## Core Principles

### I. Không phá hợp đồng đang chạy
16 endpoint hiện có PHẢI giữ nguyên request, response và mã lỗi HTTP. Mọi thay đổi chỉ được phép THÊM endpoint mới, tuyệt đối không sửa đổi hành vi endpoint cũ. 14 test tích hợp hiện có (`tests/api.test.js`) PHẢI luôn luôn xanh (pass); bất kỳ phần việc nào làm gãy 14 test này đều bị coi là chưa hoàn thành, bất kể phần tính năng mới đã hoàn thiện đến đâu.
- **Lý do & Nguồn**: MedBook phục vụ môi trường demo giảng dạy không có hệ thống thử nghiệm độc lập; làm hỏng hệ thống đang chạy sẽ làm gián đoạn buổi học (Nguồn: `K-10`, `HT-API-01…16`).

### II. Không thêm dependency runtime
Hệ thống runtime CHỈ ĐƯỢC PHÉP sử dụng `express` và `pg`. Việc bổ sung bất kỳ thư viện runtime nào khác — kể cả cho mục đích tiện ích — là một thay đổi quyết định kiến trúc nghiêm trọng, phải được lập hồ sơ giải thích rõ ràng và được phê duyệt chính thức, không được tự ý quyết định ở phạm vi task nhỏ.
- **Lý do & Nguồn**: Dự án cam kết khởi chạy toàn bộ chỉ bằng một lệnh duy nhất `docker compose up`, không có bước build phức tạp và không duy trì ma trận tương thích phụ thuộc (Nguồn: `K-08`, `K-09`).

### III. Kiến trúc phân lớp, không nhảy tầng
Tuân thủ nghiêm ngặt mô hình luồng dữ liệu một chiều: `Route → Service → Repository`.
- **Route**: Chỉ tiếp nhận request HTTP, kiểm tra sơ bộ định dạng dữ liệu đầu vào, gọi service tương ứng và trả về HTTP response. Route TUYỆT ĐỐI KHÔNG viết SQL hay chứa luật nghiệp vụ.
- **Service**: Nơi duy nhất chứa toàn bộ luật nghiệp vụ và quản lý giao dịch dữ liệu (transactions). Service KHÔNG đụng đến đối tượng request/response của HTTP. Service KHÔNG được phép gọi service khác — chỉ được gọi xuống repository nhằm ngăn chặn phụ thuộc vòng.
- **Repository**: Chỉ chứa câu lệnh SQL thuần được tham số hóa. Repository TUYỆT ĐỐI KHÔNG quyết định mã trạng thái HTTP hay chứa luật nghiệp vụ.
- **Lý do & Nguồn**: 4 endpoint cũ gọi trực tiếp repository từ route là sai lệch kỹ thuật đã ghi nhận từ trước, không được xem là khuôn mẫu để nhân rộng (Nguồn: `K-06`, `HT-GAP-20`).

### IV. SQL thuần, tham số hóa, không ORM
Mọi câu lệnh SQL tương tác với cơ sở dữ liệu PHẢI sử dụng tham số hóa (`$1, $2, …`). Hành vi nối chuỗi chứa dữ liệu người dùng trực tiếp vào câu lệnh SQL sẽ bị từ chối ngay lập tức khi rà soát mà không có ngoại lệ. Nghiêm cấm đưa bất kỳ thư viện ORM hoặc Query Builder nào vào dự án.
- **Lý do & Nguồn**: Đảm bảo sự đơn giản, minh bạch phục vụ mục tiêu đào tạo, đồng thời triệt tiêu nguy cơ xuất hiện lớp trừu tượng che giấu lỗ hổng tiêm mã SQL (SQL Injection) (Nguồn: `K-01`).

### V. Đổi trạng thái đồng thời phải an toàn
- Mọi thao tác thay đổi trạng thái slot (`slots.status`) PHẢI được bọc trong một giao dịch (transaction) và sử dụng khóa mức dòng (row-level lock như `FOR UPDATE`) trước khi đọc và ghi.
- Mọi thao tác chuyển trạng thái đơn lẻ khác PHẢI sử dụng câu lệnh cập nhật có điều kiện (conditional update: chỉ cập nhật khi đúng trạng thái nguồn mong đợi và trả về số dòng/bản ghi đã đổi), tuyệt đối không áp dụng mô hình đọc-rồi-ghi rời rạc.
- Mọi ràng buộc nghiệp vụ mang tính sống còn PHẢI thiết lập chỉ mục duy nhất (`UNIQUE INDEX`) tại cơ sở dữ liệu để làm lớp phòng thủ cuối cùng, không phụ thuộc duy nhất vào kiểm tra logic tại tầng service.
- **Lý do & Nguồn**: Cơ chế cập nhật slot hiện tại kiểm tra rồi ghi qua hai câu lệnh tách rời không nằm trong transaction, tạo ra khe hở tranh chấp đồng thời thật; tuyệt đối không tái diễn lỗi này trong các chức năng mới (Nguồn: `K-04`, `HT-GAP-10`).

### VI. Không quy tắc nghiệp vụ nào thiếu mã và nguồn quyết định
Mọi quy tắc nghiệp vụ (Business Rule) PHẢI có một mã định danh ổn định, nguồn quyết định xác thực (ai quyết định, thời điểm nào, căn cứ vào đâu), và một thành phần chịu trách nhiệm thực thi duy nhất. Mã quy tắc chỉ được cấp một lần duy nhất; nếu bị loại bỏ thì đánh dấu bãi bỏ, không xóa mã hay tái sử dụng.
- Khi phát hiện thiếu thông tin để chốt quy tắc, PHẢI dừng lại, gắn nhãn `[CẦN XÁC NHẬN]`, và nêu rõ: thiếu thông tin gì, vì sao quan trọng, ai có thẩm quyền trả lời — tuyệt đối không được tự ý bịa đặt quy tắc rồi trình bày như đã thống nhất.
- **Lý do & Nguồn**: Tránh nguy cơ tự diễn giải và đặt ra các quy tắc thiếu căn cứ khi yêu cầu còn mơ hồ (ví dụ: thứ tự ưu tiên chọn bệnh nhân), vì một quy tắc tự bịa không ai chịu trách nhiệm là quy tắc không đáng tin cậy (Nguồn: `NT-02`, `NT-03`).

### VII. Tài liệu trước, code sau
Trong quá trình lập trình, nếu phát hiện tài liệu yêu cầu (spec) hoặc tài liệu thiết kế (plan) bị sai lệch hoặc thiếu sót, kỹ sư PHẢI dừng việc viết code lại ngay lập tức. Cần cập nhật tài liệu, thông qua đúng cổng xác nhận quy định trước, sau đó mới tiếp tục chỉnh sửa code theo tài liệu đã duyệt. Tuyệt đối KHÔNG sửa code cho "đúng ý" rồi để tài liệu bị tụt lại phía sau không đồng bộ.
- **Lý do & Nguồn**: Đây là điểm gãy khúc thông tin nghiêm trọng từng làm tăng gấp đôi thời gian rà soát trong thực tế (Nguồn: `NT-05`).

### VIII. Kiểm thử từ tiêu chí chấp nhận, không từ code
Mỗi tiêu chí chấp nhận (Acceptance Criteria - AC) PHẢI có ít nhất một ca kiểm thử (test case) đối chiếu trực tiếp về nó. Ca kiểm thử được thiết kế nhằm chứng minh tiêu chí nghiệp vụ được thỏa mãn, không được viết bằng cách nhìn vào hành vi hiện tại của code rồi chép lại.
- Bất kỳ luồng xử lý nào chạm đến ràng buộc duy nhất tại cơ sở dữ liệu PHẢI có kiểm thử đồng thời (concurrency tests với nhiều yêu cầu gửi cùng thời điểm).
- **Lý do & Nguồn**: 3 trong 16 quy tắc của hệ thống hiện hữu hoàn toàn không có kiểm thử bảo vệ, 9 quy tắc chỉ được bảo vệ một phần — việc "kiểm thử cũ vẫn xanh" là bảo đảm không đầy đủ nếu không chủ động thiết lập kiểm thử chặt chẽ cho chức năng mới (Nguồn: `NT-08`, `09-truy-vet.md`).

## Technical Constraints

- **Công nghệ cố định**:
  - Runtime: Node.js 20.
  - Framework web: Express 4.
  - Cơ sở dữ liệu: PostgreSQL 16.
- **Giao diện người dùng (Frontend)**: Sử dụng HTML, CSS và JavaScript thuần (Vanilla JS, chuẩn ES module), không sử dụng frontend framework (React, Vue, Angular, v.v.), không có bước biên dịch (build step) hay đóng gói (bundler).
- **Cơ chế xác thực**: Hệ thống sử dụng cơ chế xác thực demo có chủ ý yếu (thông qua header chứa mã định danh người dùng, có thể giả mạo được). Tuyệt đối không thay thế bằng cơ chế xác thực phức tạp khác trong phạm vi bài tập; bù lại, mọi kiểm tra **quyền sở hữu dữ liệu** (ví dụ: "tài nguyên này có thuộc quyền sở hữu của người dùng đang gửi request hay không") PHẢI được thực thi nghiêm ngặt tại tầng service, không được phó mặc vào vai trò (role) hay header HTTP.
- **Xử lý và thông báo lỗi**: Thông báo lỗi trả về cho client PHẢI bằng tiếng Việt, súc tích, dễ hiểu, tuyệt đối không để lộ câu lệnh SQL, tên bảng, cấu trúc schema hay dấu vết kỹ thuật (database error, stack trace).
- **Khởi tạo và nạp dữ liệu mẫu (Seeding)**: Quá trình chạy seed dữ liệu PHẢI đảm bảo tính khả lặp (idempotent — có thể chạy lại nhiều lần mà không phát sinh lỗi), và TUYỆT ĐỐI KHÔNG BAO GIỜ ghi đè hoặc làm mất dữ liệu do người dùng hoặc phiên chạy trước đó đã tạo ra.

## Development Workflow & Quality Gates

Thư mục `context/boi-canh-chung/` là nguồn sự thật duy nhất về hiện trạng hệ thống đang hoạt động và bắt buộc phải được nghiên cứu trước khi thiết kế bất kỳ tính năng nào liên quan đến đặt lịch, hủy lịch hoặc cập nhật trạng thái slot.

Một phần việc hoặc tính năng chỉ được xem là hoàn thành (Definition of Done) khi thỏa mãn toàn bộ các điều kiện sau:
1. Giữ nguyên 16 endpoint cũ và 14 bài kiểm thử tích hợp hiện có (`tests/api.test.js`) đều pass.
2. Không cài đặt thêm bất kỳ dependency runtime nào ngoài `express` và `pg`.
3. Tuân thủ kiến trúc phân tầng: Route không chứa SQL/business logic, Service chứa business logic/transaction và không gọi Service khác, Repository chỉ chứa SQL tham số hóa.
4. Mọi quy tắc nghiệp vụ mới đều được cấp mã định danh, xác định rõ nguồn quyết định, có vị trí triển khai cụ thể và có test case tương ứng.
5. Kiểm tra quyền sở hữu dữ liệu ở tầng service có đầy đủ bài kiểm thử chứng minh.
6. Mọi thao tác thay đổi trạng thái slot và dữ liệu đồng thời được bảo vệ bằng transaction, khóa dòng và unique index, đồng thời có kịch bản kiểm thử đồng thời (concurrency test).
7. Mọi giả định trong quá trình phát triển đều được làm rõ và phê duyệt, không để tồn tại giả định ngầm định; các điểm chưa rõ phải được gắn nhãn `[CẦN XÁC NHẬN]`.

## Governance

Bản Hiến chương này xác lập các nguyên tắc và ràng buộc kỹ thuật có hiệu lực cao nhất trong toàn bộ dự án MedBook, đứng trên mọi tài liệu tham khảo khác khi phát sinh xung đột về các ràng buộc bất biến.

- **Quy trình sửa đổi (Amendment Procedure)**: Bất kỳ đề xuất thay đổi, bổ sung hoặc bãi bỏ nguyên tắc nào đều phải được giải trình lý do rõ ràng, phân tích tác động đầy đủ, được đồng thuận và phê duyệt chính thức trước khi cập nhật vào tài liệu này.
- **Chính sách phiên bản (Versioning Policy)**: Áp dụng Semantic Versioning (MAJOR.MINOR.PATCH):
  - *MAJOR*: Khi có thay đổi mang tính phá vỡ hoặc bãi bỏ các nguyên tắc quản trị cốt lõi.
  - *MINOR*: Khi bổ sung nguyên tắc, ràng buộc kỹ thuật mới hoặc mở rộng hướng dẫn mà không làm vô hiệu hóa các quy tắc hiện tại.
  - *PATCH*: Khi chỉnh sửa lỗi chính tả, chuẩn hóa văn phong hoặc làm rõ câu từ mà không làm thay đổi nội dung ngữ nghĩa.
- **Rà soát và Tuân thủ (Compliance & Review)**: Mọi tài liệu đặc tả yêu cầu (Spec), bản thiết kế kỹ thuật (Plan), bảng phân rã công việc (Tasks) và mã nguồn triển khai (Code) trong chu trình Spec-Kit PHẢI được đối chiếu với các điều khoản trong Hiến chương này. Bất kỳ sự vi phạm nào không có phê duyệt ngoại lệ hợp lệ đều bị từ chối sáp nhập.

**Version**: 1.0.0 | **Ratified**: 2026-09-29 | **Last Amended**: 2026-11-25
