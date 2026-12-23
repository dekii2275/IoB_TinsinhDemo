# Báo cáo LaTeX

Thư mục này là bản làm việc cho báo cáo cuối kỳ về lắp ráp bộ gen bằng đồ thị de Bruijn. Nội dung được dựng từ mẫu `main.tex` trong ZIP `deBruijn_report (1).zip`, rồi điền bằng mã nguồn và số liệu đang có trong dự án. Tệp ZIP gốc được giữ nguyên trong `docs/archive/`.

## Nội dung đã đọc trong ZIP

- `main.tex` là khung báo cáo tiếng Việt có trang bìa, mục lục, danh mục hình và bảng, bốn chương chính cùng phần phụ lục. Phần nội dung hầu hết còn chỗ trống.
- `image/HUS.jpg` là ảnh dùng cho trang bìa.
- `doc.bib` chứa tài liệu về vệ sinh tay, rửa tay và nhận dạng cử chỉ. Các mục đó không thuộc đề tài lắp ráp bộ gen, vì vậy bản làm việc dùng `references.bib` với nguồn về đồ thị de Bruijn và genome phiX174.

## Mở và biên dịch trong VS Code

1. Mở thư mục `docs/report` trong VS Code.
2. Cài tiện ích được đề xuất **LaTeX Workshop** của James Yu nếu VS Code chưa có tiện ích này.
3. Cài một bản phân phối LaTeX có `pdflatex` và BibTeX nếu máy chưa có. Bản thảo dùng pdfLaTeX vì mẫu gốc dựa trên mã hóa T5 cho tiếng Việt.
4. Mở `main.tex` rồi chọn lệnh **Build LaTeX project** trong Command Palette hoặc dùng `Ctrl+Alt+B`.
5. PDF và tệp phụ trợ được đặt cạnh `main.tex`.

Bản PDF đã biên dịch để xem hoặc nộp được lưu ở `../../output/pdf/Bao_cao_de_Bruijn.pdf`.

Có thể biên dịch bằng PowerShell từ thư mục này theo đúng thứ tự dưới đây.

```powershell
pdflatex -interaction=nonstopmode -file-line-error main.tex
bibtex main
pdflatex -interaction=nonstopmode -file-line-error main.tex
pdflatex -interaction=nonstopmode -file-line-error main.tex
```

`main.tex` trích dẫn từ `references.bib` bằng BibTeX. Cấu hình LaTeX Workshop gọi pdfLaTeX và BibTeX trực tiếp. Cách này phù hợp với môi trường hiện tại, nơi lệnh `latexmk` không khởi chạy được vì thiếu Perl.

## Dữ liệu và các điểm cần nhóm xác nhận

Các bảng được chép từ `results/metrics.csv` và `results/experiments.json`. Thông tin nhóm, lớp, giảng viên và năm trên bìa được giữ theo mẫu ZIP. Hãy kiểm tra lại các thông tin này trước khi nộp. Báo cáo cũng chủ động nêu giới hạn của mô phỏng, trong đó dữ liệu benchmark không có lỗi và phép thử làm sạch tại lỗi 1% chỉ khôi phục khoảng 10,56% genome fraction.

## Tệp chính

- `main.tex` là bản báo cáo đang làm việc.
- `references.bib` chứa tài liệu tham khảo được dùng trong báo cáo.
- `.vscode/extensions.json` đề xuất tiện ích LaTeX Workshop.
- `.vscode/settings.json` cấu hình chuỗi pdfLaTeX và BibTeX.
