-- OPTIONAL REVIEW SCRIPT (KHÔNG tự động chạy theo quy tắc không sửa dữ liệu cũ khi chưa duyệt)
-- Rà soát A6 trên bảng ai_training_rules: chuẩn hóa xưng hô "em – bác", đổi "em Tú"/"anh Tú Audio hỗ trợ" thành "đội kỹ thuật Tú Audio" / "nhân viên Tú Audio".
-- Chạy thủ công sau khi duyệt:

UPDATE ai_training_rules
SET suggested_response = REPLACE(
  REPLACE(
    REPLACE(suggested_response, 'anh Tú Audio hỗ trợ', 'đội kỹ thuật Tú Audio hỗ trợ'),
    'em Tú và anh em',
    'đội kỹ thuật Tú Audio'
  ),
  'em Tú',
  'nhân viên Tú Audio'
)
WHERE suggested_response LIKE '%anh Tú Audio hỗ trợ%'
   OR suggested_response LIKE '%em Tú%';
