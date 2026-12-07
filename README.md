# From Fragments to Genome

Video animation khoa học **5 phút**, so sánh **Overlap Graph** và **De Bruijn Graph** trên genome thật **PhiX174 / NC_001422.1**. Gồm 10 cảnh Manim, lời đọc tiếng Việt, phụ đề và chữ trên màn hình bằng tiếng Việt, hiệu ứng zoom chuyển cảnh, hiệu ứng âm thanh và nhạc nền tự tổng hợp.

Mở video hoàn chỉnh tại **`output/From_Fragments_to_Genome_1080p.mp4`**. Video dùng H.264, 1920×1080, 30 fps, âm thanh AAC; phụ đề được hiển thị trực tiếp trong hình. File SRT riêng và một track phụ đề cũng được cung cấp để biên tập.

## Chạy trên Windows / PowerShell

Môi trường đã được tạo ở `.venv`. Không cần activate để chạy:

```powershell
# Dựng lại từ đầu: dữ liệu → thực nghiệm → giọng đọc → video
.\run.ps1 -Task All

# Chỉ dựng video từ dữ liệu và audio đã có
.\run.ps1 -Task Render

# Kiểm thử thuật toán
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Nếu PowerShell chặn file `.ps1`, có thể chạy các lệnh Python trực tiếp bên dưới. Không cần thay đổi execution policy của hệ thống.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts\fetch_reference.py
.\.venv\Scripts\python.exe scripts\run_experiments.py
.\.venv\Scripts\python.exe scripts\build_audio.py
.\.venv\Scripts\python.exe scripts\render_video.py --quality full
.\.venv\Scripts\python.exe scripts\verify_video.py
```

Lần tải thư viện, tải genome và tạo giọng đọc cần Internet. Sau khi có `data/`, `results/` và audio, render video chạy offline. FFmpeg được lấy từ package `imageio-ffmpeg`, không cần cài vào hệ thống; animation không cần LaTeX. Python được sử dụng khi dựng bản này: **3.14**. Các phụ thuộc trực tiếp ở `requirements.txt`; toàn bộ phiên bản của môi trường ở `requirements.lock.txt`.

## Đầu ra và cách chỉnh sửa

| Đường dẫn | Nội dung |
|---|---|
| `output/From_Fragments_to_Genome_1080p.mp4` | Video hoàn chỉnh, 5:00 |
| `output/storyboard.jpg` | 10 ảnh chụp từ video đã ghép |
| `output/poster.jpg`, `output/stills/` | Poster và khung hình kiểm tra |
| `output/subtitles.vi.srt`, `output/subtitles.vi.ass` | Phụ đề để biên tập / render |
| `output/soundtrack.wav` | Giọng đọc và nhạc ambient đã trộn |
| `output/narration.vi.txt`, `output/timeline.json` | Lời đọc và mốc thời gian |
| `output/chapters.ffmetadata` | 10 chương theo timeline |
| `output/video_info.json`, `output/verification.json` | Thông số và kết quả kiểm tra |
| `results/experiments.json`, `results/metrics.csv` | Số liệu thực nghiệm và thông tin môi trường |
| `results/*_contigs.fasta` | Trình tự lắp ráp thực tế |
| `results/graphs/` | Các phần đồ thị thật được hiển thị trong video |
| `data/NC_001422.1.fasta`, `.json` | Genome và nguồn gốc / checksum |
| `assets/original_brief.txt` | Kịch bản gốc bạn cung cấp |
| `output/ghi_chu_do_chinh_xac_khoa_hoc.md` | Giải thích độ chính xác khoa học của các hình minh họa |

Sửa lời đọc trong `genome_demo/story.py`; đổi giọng bằng `build_audio.py --voice vi-VN-NamMinhNeural --force` (mặc định Hoài My). Sửa hình và animation trong `genome_demo/scenes.py`. Các cảnh được render riêng, có thể chạy lại một cảnh:

```powershell
.\.venv\Scripts\python.exe scripts\render_video.py --scenes 4 --force
.\.venv\Scripts\python.exe scripts\render_video.py --skip-render
```

Render nháp nhanh bằng `--quality preview` (960×540, 15 fps). Các file cảnh riêng ở `media/videos/scenes/1080p30/`; có thể đưa vào CapCut hoặc phần mềm dựng khác. Nếu sửa dữ liệu thí nghiệm, hãy render lại tất cả cảnh có số liệu liên quan. Nếu sửa lời đọc, dùng `--force` khi tạo audio để tránh sử dụng bản ghi đã lưu.

## Thực nghiệm và phương pháp đo

Cấu hình chuẩn: genome vòng 5.386 nt, read length 100 bp, coverage 30x, 1.616 reads, k=31, seed=42, không có lỗi. Chương trình chạy năm nhóm thí nghiệm trong kịch bản: coverage 5/10/20/30x để benchmark; k=5/11/21/31/51/81; coverage 2/5/10/30/50x; lỗi thay thế 0/0,5/1/2/3%; làm sạch đồ thị ở lỗi 1%.

- **Overlap:** gộp reads giống hệt, xét tất cả cặp có thứ tự, overlap tối thiểu 31 bp; ghép bằng heuristic ưu tiên overlap dài nhất và cho phép thành phần vòng. Không tuyên bố giải tối ưu bài toán Hamilton.
- **De Bruijn:** mỗi k-mer phân biệt là một cạnh; số lần quan sát được giữ làm trọng số hỗ trợ. Xuất các đường đi cực đại không phân nhánh (unitigs), xử lý riêng chu trình. Không duyệt lặp genome theo số lần quan sát k-mer.
- **Làm sạch:** trước hết lọc k-mer theo tần suất, ngưỡng là chỗ trũng đầu tiên của biểu đồ số lần xuất hiện (ở lỗi 1%: ngưỡng 5, tự chọn từ dữ liệu). Sau đó cắt nhánh cụt: nhánh phải ngắn ≤62 cạnh, kết thúc tại đỉnh không hội tụ và có mọi trọng số ≤3. Bong bóng đơn giản có chung điểm đầu/cuối, độ tương đồng chuỗi ≥90%, hỗ trợ trung bình nhánh yếu ≤3 và nhánh mạnh ≥3 lần. Không sử dụng reference để quyết định xóa cạnh. Kết quả có thể chỉ cải thiện một phần.
- **Thời gian:** trung vị của 3 lần chạy xây dựng đồ thị + lắp ráp; loại trừ I/O và đối chiếu. **Bộ nhớ:** đỉnh lượng cấp phát Python bằng `tracemalloc`, đo ở một lượt riêng, đơn vị MiB. Đây không phải toàn bộ RSS và không đo đầy đủ mọi cấp phát native. Animation đồng hồ là phát lại theo tỷ lệ.
- **Đánh giá:** contigs ≥100 bp; căn chỉnh không gap theo mọi vị trí trên genome vòng và cả hai chiều; ngưỡng identity ≥95%. Genome fraction là hợp vị trí reference được căn chỉnh, identity là trung bình theo số base đã căn chỉnh, N50 tính từ độ dài contigs ≥100 bp. Contig vòng được cắt phần lặp ở mối nối. Contig không căn chỉnh được vẫn được tính trong N50 và số contigs; số lượng này được lưu riêng.
- **Hình:** các ví dụ nhỏ được gắn nhãn minh họa. Đồ thị lớn hiển thị phần con liên thông 100 đỉnh từ cạnh thật; bộ đếm là của toàn đồ thị. Hướng cạnh được giản lược ở các hình đồ thị lớn. Capsid mở đầu là sơ đồ hình học, không phải mô hình cấu trúc phân tử.

Đây là bộ cài đặt phục vụ học tập, mô phỏng reads một chiều và lỗi thay thế; chưa xử lý reverse-complement trong input, indel, quality score, paired-end hay genome lớn. Phần đối chiếu ungapped phù hợp mô hình lỗi này, không thay thế công cụ đánh giá chuyên dụng như QUAST. Số đo tốc độ thay đổi theo máy, tải hệ thống và phiên bản thư viện.

## Nguồn

Genome được tải trực tiếp qua [NCBI EFetch](https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=nuccore&id=NC_001422.1&rettype=fasta&retmode=text), kiểm tra accession, chiều dài, alphabet và lưu SHA-256. Xem [bản ghi RefSeq](https://www.ncbi.nlm.nih.gov/nuccore/NC_001422.1). Animation dùng [Manim Community](https://docs.manim.community/en/stable/); lời đọc tạo bằng [edge-tts](https://pypi.org/project/edge-tts/) qua dịch vụ online của Microsoft Edge. Chỉ lời thuyết minh trong dự án được gửi để tổng hợp giọng đọc. Nhạc nền được tổng hợp bằng mã trong dự án, không dùng nhạc hoặc ảnh bên ngoài.
