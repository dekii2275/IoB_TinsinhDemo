# Ghi chú độ chính xác khoa học

Tài liệu này giải thích từng hình trong chuỗi zoom mở đầu video: hình nào đúng với thực tế, hình nào được đơn giản hóa và vì sao. Có thể dùng cho phần thuyết trình, báo cáo hoặc khi trả lời câu hỏi.

## 1. Nhân vật và phòng thí nghiệm

- **Nhân vật và phòng thí nghiệm** được dựng bằng AI theo phong cách gần ảnh chụp, có ánh sáng tự nhiên, áo blouse, kính bảo hộ và găng tay. Đây **không phải chân dung Frederick Sanger**, ảnh tư liệu lịch sử hay ảnh chụp một thí nghiệm thật. Trên màn hình ghi "Ảnh minh họa tạo bằng AI".
- **Kính hiển vi** là kính hiển vi quang học đứng, có thị kính đôi, vật kính, bàn mẫu và nguồn sáng phía dưới. Chú thích chỉ rõ thị kính, vật kính và vị trí lam kính chứa mẫu. Điểm chuyển cảnh bám theo vị trí thị kính trên ảnh khi zoom.
- **Mẫu** đặt trên lam kính phẳng dưới vật kính; tay đeo găng điều chỉnh núm lấy nét. Phần chỉ dẫn bên trái tóm tắt thao tác đặt mẫu và lấy nét. Hình dựng chỉ minh họa thao tác, không xác nhận một mức phóng đại hoặc một cấu hình thiết bị cụ thể.
- **Bố cục mới** bỏ màn hình cột A/C/G/T trang trí, dành diện tích cho thao tác quan sát mẫu. Không gán thước mét cho phối cảnh ảnh; các huy hiệu tỉ lệ chỉ xuất hiện ở các cảnh vi mô tiếp theo.

## 2. Vi khuẩn E. coli dưới kính hiển vi quang học

- *Escherichia coli* là trực khuẩn (hình que), dài khoảng **1–2 µm**, rộng khoảng **0,5–1 µm**. Video ghi "dài khoảng 2 µm".
- Màu hồng là màu của vi khuẩn **Gram âm** sau khi nhuộm Gram (E. coli là Gram âm, bắt màu thuốc nhuộm phụ safranin). Đây **không phải ảnh chụp**: hình được tính bằng mô hình quang học đơn giản trong `backend/genome_demo/video/microscopy.py` (thuốc nhuộm hấp thụ ánh sáng theo định luật Beer–Lambert, ánh sáng nền không đều, vài tế bào lệch tiêu cự nên mờ, vụn thuốc nhuộm, nhiễu cảm biến) và lưu thành ảnh `assets/ecoli_brightfield_s3.png`. Có tế bào đang phân đôi (eo ở giữa), tế bào nằm nối đuôi nhau và nằm thành cụm; các tế bào không chồng lên nhau.
- Các vùng màu loang bên trong que chỉ minh họa sự không đồng đều của thuốc nhuộm, **không phải ADN, ribosome hay các lớp màng đã được phân giải**. Cảnh quang học không vẽ chi tiết phân tử hoặc roi/lông nhỏ; cấu trúc giải thích xuất hiện riêng trong sơ đồ cắt lớp tiếp theo.
- Huy hiệu mới **"TRƯỜNG NHÌN ≈ 12 µm"** mô tả đường kính vùng tròn quan sát, thay cho ước lượng chiều rộng toàn khung. Hệ số quy đổi là bán kính hình / 6 µm; thước **2 µm** bên trong vùng tròn dùng cùng hệ số với kích thước tế bào. Các tế bào được dựng dài 1,4–2,8 µm (tế bào đang phân đôi 2,4–3,0 µm), rộng 0,55–0,75 µm.
- Tiêu bản nhuộm Gram đã cố định nên vi khuẩn **không bơi hoặc tự xoay**. Hiệu ứng nhấn nhẹ chỉ hướng sự chú ý, không biểu diễn chuyển động sống.
- Nguồn đối chiếu: [ảnh nhuộm Gram E. coli — MSD Manual](https://www.msdmanuals.com/professional/multimedia/image/gram-stain-escherichia-coli), [giới hạn phân giải quang học — NCBI Bookshelf](https://www.ncbi.nlm.nih.gov/sites/books/NBK26880/).

## 3. Giới hạn phân giải: vì sao phải đổi sang kính hiển vi điện tử

- Kính hiển vi quang học bị giới hạn bởi nhiễu xạ ánh sáng (giới hạn Abbe, d ≈ λ / 2NA). Với ánh sáng nhìn thấy và vật kính tốt nhất, giới hạn này vào khoảng **200 nm**.
- φX174 chỉ rộng khoảng **25–30 nm** (video dùng 25 nm), nhỏ hơn giới hạn đó khoảng 8 lần. Vì vậy **không thể nhìn thấy φX174 bằng kính hiển vi quang học**.
- Kính hiển vi điện tử dùng chùm electron có bước sóng rất ngắn, nên phân giải được **dưới 1 nm**.
- Thanh so sánh trong video được vẽ **đúng tỉ lệ**: vạch 25 nm dài bằng 1/8 vạch 200 nm.

## 4. Thực khuẩn thể φX174 bám trên vi khuẩn

- φX174 lây nhiễm E. coli bằng cách bám vào lớp lipopolysaccharide (LPS) trên màng ngoài của vi khuẩn. Hình các hạt virus "đáp" xuống bề mặt tế bào là đúng về mặt khái niệm.
- Cảnh ghi **"E. coli, hình cắt dọc"**, có chú thích màng ngoài, thành peptidoglycan, màng sinh chất, vùng nhân (ADN), ribosome và roi. Đây là sơ đồ giải thích cấu trúc; **không phải ảnh SEM thấy xuyên vào tế bào**.
- Chi tiết trong sơ đồ: màng ngoài và màng sinh chất vẽ dạng lớp kép (hai nét và hàng đầu phospholipid); lớp peptidoglycan mỏng nằm giữa; nhiều lông (fimbriae) ngắn quanh bề mặt; roi (flagella) mọc ở nhiều vị trí (kiểu chu mao của E. coli) và bị khung hình cắt; vùng nhân là một sợi ADN dài rối cuộn trong vùng nhạt màu, không có màng bao; ribosome gồm tiểu phần lớn và nhỏ, ít hơn trong vùng nhân, có vài chuỗi polysome (nhiều ribosome cùng đọc một mRNA). Sợi ADN là đường đi ngẫu nhiên quy ước, không mô tả trình tự hay cấu trúc thật của nhiễm sắc thể.
- **Các chỗ được đơn giản hóa** (có ghi chú trên màn hình):
  - **Kích thước:** nếu vẽ đúng tỉ lệ, φX174 chỉ dài bằng khoảng 1/80 chiều dài vi khuẩn và sẽ gần như không thấy được. Video vẽ to hơn để người xem nhận ra.
  - **Màu sắc:** màu của các lớp vỏ và nội chất là quy ước để phân biệt cấu trúc, không phải màu từ ảnh hiển vi.
  - **Độ dày lớp vỏ, chi tiết bề mặt và ribosome:** được phóng đại để dễ đọc. Thứ tự lớp vỏ đúng từ ngoài vào trong: màng ngoài → lớp peptidoglycan mỏng trong khoang chu chất → màng sinh chất. Khoang chu chất không được tách thành nhãn riêng trong sơ đồ gọn này.
- Nguồn cấu trúc vỏ Gram âm: [NCBI Bookshelf — Eubacteria](https://www.ncbi.nlm.nih.gov/books/NBK579948/), [OpenStax — Structure of Prokaryotes](https://openstax.org/books/biology-2e/pages/22-2-structure-of-prokaryotes-bacteria-and-archaea).

## 5. Vỏ capsid và các protein

- φX174 thuộc họ *Microviridae*: virus **không có vỏ bọc lipid, không có đuôi**, capsid hình **khối 20 mặt** (đối xứng T = 1).
- Thành phần protein trên màn hình:

| Protein | Số bản sao | Vai trò |
|---|---|---|
| **F** | 60 | Protein vỏ chính, ghép thành 20 mặt của capsid |
| **G** | 60 (12 nhóm × 5) | Tạo 12 **gai** ở 12 đỉnh (trục đối xứng bậc 5) |
| **H** | khoảng 12 | "Protein dẫn đường", tạo ống đưa ADN vào tế bào khi lây nhiễm |
| **J** | 60 | Protein nhỏ nằm bên trong, liên kết và nén ADN trong vỏ |

- **Hình vẽ là sơ đồ, không phải mô hình nguyên tử.** Mỗi mặt tam giác được chia thành 3 tiểu phần, tổng cộng 60 tiểu phần ứng với 60 protein F (đối xứng T = 1). Mỗi đỉnh có một gai gồm 5 thùy, ứng với 5 protein G; gai ở mặt sau nằm sau vỏ. Hình dạng từng tiểu phần là quy ước, không theo cấu trúc tinh thể.
- Thước "≈ 25 nm" được vẽ dài bằng đường kính khối 20 mặt trên hình. Huy hiệu "KHUNG HÌNH ≈ 100 nm" tính theo tỉ lệ đó.

## 6. Bộ gen: vòng ADN mạch đơn

- Bộ gen φX174 là **ADN mạch đơn, dạng vòng**, dài **5.386 nucleotide** (NCBI RefSeq **NC_001422.1**, dữ liệu dự án tải trực tiếp từ NCBI và kiểm tra SHA-256).
- Bộ gen có **11 gen**, trong đó nhiều gen **chồng lên nhau**, tức là cùng một đoạn ADN mã hóa cho hai protein theo hai khung đọc khác nhau. Gen chồng lấp được phát hiện lần đầu chính trên φX174.
- Vòng ADN trong video là **một mạch** khung đường–phosphat duy nhất, với **120 base** chĩa vào trong và **không bắt cặp** (vì là mạch đơn). Mỗi base lấy màu của một vị trí cách đều nhau (khoảng mỗi 44 base) trong trình tự thật. Vòng không hiển thị đủ 5.386 base.
- **Vòng màu bên ngoài là bản đồ gen thật**, lấy tọa độ từ bảng đặc điểm (feature table) của NC_001422.1 trên NCBI, theo tên chữ cái kinh điển của các gen:

  | Gen | Tọa độ (nt) | Protein / vai trò |
  |---|---|---|
  | A | 3981–5386, 1–136 (vắt qua điểm nối vòng) | khởi đầu sao chép ADN |
  | B | 5075–5386, 1–51 | hỗ trợ lắp ráp vỏ |
  | K | 51–221 | protein K |
  | C | 133–393 | đóng gói ADN (terminase) |
  | D | 390–848 | khung lắp ráp vỏ |
  | E | 568–843 (nằm trong D, khác khung đọc) | ly giải tế bào chủ |
  | J | 848–964 | nén ADN trong vỏ |
  | F | 1001–2284 | protein vỏ chính |
  | G | 2395–2922 | protein gai |
  | H | 2931–3917 | protein dẫn ADN vào tế bào |

  - Các gen chồng lên gen khác (B, K, E) được đặt ở **vòng thứ hai** để dễ nhìn.
  - Gen A* (bắt đầu ở 4497, nằm trong gen A, cùng khung đọc) không được vẽ riêng.
  - Vị trí 1 nằm ở đỉnh vòng; số thứ tự tăng theo chiều kim đồng hồ.

## 6b. Máy giải trình tự (cảnh 2)

- Máy trong video là **máy chung chung tự vẽ**, không mô phỏng sản phẩm của hãng nào. Màn hình ghi rõ "hình minh họa".
- Ba bước minh họa nguyên lý **giải trình tự bằng tổng hợp** (kiểu Illumina):
  1. **Cắt nhỏ ADN**: ADN được cắt thành mảnh dài vài trăm nucleotide rồi gắn thêm đoạn nối (adapter). Video không vẽ adapter. Thực tế, ADN mạch đơn của φX174 được chuyển thành ADN mạch kép trước bước này; video cũng lược bỏ chi tiết đó.
  2. **Nhân bản thành cụm**: mỗi mảnh bám lên flow cell và được nhân bản tại chỗ (bridge amplification) thành một cụm khoảng một nghìn bản sao giống nhau. Nhờ vậy tín hiệu huỳnh quang đủ mạnh để camera ghi lại.
  3. **Đọc từng base**: mỗi chu kỳ gắn thêm đúng một nucleotide mang chất phát huỳnh quang và nhóm chặn có thể gỡ bỏ (reversible terminator). Máy chụp ảnh, màu cho biết base, rồi gỡ nhóm chặn để sang chu kỳ sau.
- Video dùng **4 màu** cho 4 base. Một số dòng máy mới dùng 2 màu kết hợp; nguyên lý vẫn giống nhau.
- Các chữ cái hiện ra ở bảng "Đoạn đọc đang hình thành" là base đầu tiên của **đoạn đọc mô phỏng thật** trong bộ dữ liệu của dự án.
- Màu các cụm còn lại và số cụm trên flow cell là minh họa. Flow cell thật có hàng triệu đến hàng tỷ cụm.
- Từ phần "đầu ra" trở đi, video chuyển sang **mô phỏng trên máy tính**: 1.616 đoạn đọc dài 100 nt, độ phủ 30x, seed 42. Các đoạn đọc này không được tạo từ máy giải trình tự thật.

## 7. Năm 1977 và bản gel Sanger

- Sanger và cộng sự công bố trình tự hoàn chỉnh của φX174 trên tạp chí *Nature* năm 1977 (*Nucleotide sequence of bacteriophage φX174 DNA*). Đây là **bộ gen ADN đầu tiên** được giải trình tự trọn vẹn.
  - Bộ gen đầu tiên nói chung là của thực khuẩn thể ARN MS2 (Fiers và cộng sự, 1976). Vì vậy video nói "bộ gen **ADN** đầu tiên".
- Công bố năm 1977 báo chiều dài là **5.375 nucleotide**. Con số **5.386** là kết quả đã được hiệu chỉnh về sau và là con số dùng trong RefSeq hiện nay.
- **Bản gel trong video minh họa nguyên lý chung** của phương pháp Sanger: bốn làn A, C, G, T; đoạn ADN càng ngắn chạy càng xa, nên trình tự được **đọc từ dưới lên**.
  - Các vạch trên gel đúng là 30 base đầu tiên của NC_001422.1, xếp từ dưới lên.
  - Cần lưu ý: trình tự φX174 năm 1977 chủ yếu được xác định bằng phương pháp "plus and minus" của Sanger. Phương pháp kết thúc chuỗi (dideoxy) với gel bốn làn quen thuộc được công bố cuối năm 1977. Bản gel vì vậy là hình minh họa nguyên lý, không phải bản sao gel gốc.
- **"Ngày nay: mẫu đối chứng"**: thư viện PhiX (PhiX Control) thường được trộn vào các lượt chạy trên máy giải trình tự Illumina để hiệu chỉnh và theo dõi chất lượng.

## 8. Thang "KHUNG HÌNH" ở góc phải

| Mức zoom | Huy hiệu | Cách ước lượng |
|---|---|---|
| Phòng thí nghiệm | Không gán thước đo | Phối cảnh dựng AI, chú thích loại kính và thao tác |
| Kính hiển vi quang học | TRƯỜNG NHÌN ≈ 12 µm | Đường kính vùng tròn; thước 2 µm và tế bào dùng chung hệ số quy đổi |
| Một vi khuẩn | ≈ 3 µm | Tế bào dài khoảng 2 µm chiếm phần lớn khung |
| Một hạt φX174 | ≈ 100 nm | Capsid khoảng 25 nm trên hình |
| Vòng ADN | 5.386 nt | Đơn vị chuyển từ độ dài sang số nucleotide |

Các giá trị này là ước lượng bậc độ lớn để người xem cảm nhận mức phóng đại, không phải số đo chính xác.

## 9. Mạch câu chuyện cảnh 3–10: con số và cách nói

- **"Hai triệu cặp cần so sánh" (cảnh 3).** Sau khi gộp các đoạn đọc giống hệt nhau còn 1.415 đoạn khác nhau. Chương trình xét mọi cặp có thứ tự: 1.415 × 1.414 = 2.000.810 cặp. Ma trận ô vuông trên màn hình là sơ đồ: mỗi ô đại diện cho khoảng 2.600 cặp, đường chéo (so một đoạn với chính nó) được bỏ trống.
- **"Đỉnh nào cũng rẽ nhánh".** Trong đồ thị chồng lấp thật, cả 1.415 / 1.415 đỉnh đều có nhiều hơn một cạnh vào hoặc ra (chồng lấp tối thiểu 31 bp).
- **"Năm 2001, Pevzner và cộng sự" (cảnh 4).** Pevzner, Tang và Waterman, *An Eulerian path approach to DNA fragment assembly*, PNAS 98(17), 2001. Ý tưởng dùng đồ thị De Bruijn đã có từ trước trong bài toán giải trình tự bằng lai (Pevzner, 1989). Năm 2001 là lúc nó được đưa vào lắp ráp các đoạn đọc.
- **"Hơn một trăm mười ba nghìn lần quan sát".** 1.616 đoạn đọc × (100 − 31 + 1) = 113.120 k-mer. Chúng gộp lại thành 5.386 cạnh phân biệt, với 0 đỉnh rẽ nhánh.
- **Cuộc đua (cảnh 5).**
  - Vạch đích dùng thời gian đo thật ở độ phủ 30x, trung vị 3 lần chạy, gồm dựng đồ thị và lắp ráp, không tính I/O: De Bruijn 74,3 ms, chồng lấp 1.044,6 ms, tức chậm gấp khoảng 14,1 lần.
  - Chuyển động trên màn hình là bản phát lại theo tỉ lệ thời gian.
  - Ở độ phủ 5x, đồ thị chồng lấp thực sự nhanh hơn (27,7 ms so với 34,6 ms). Video nói rõ điều này thay vì giấu đi.
  - "Gấp đôi số đoạn đọc thì gấp bốn số cặp" là tính chất của phép đếm cặp (n²), không phải số đo thời gian.
- **Núm vặn k (cảnh 6).** k = 5: 0 contig. k = 31: 1 contig, 100%. k = 81: đồ thị tách thành 5 thành phần, 5 contig (vẫn phủ 100% bộ gen nhưng bị đứt).
- **"Chỉ chín phần trăm bộ gen còn ráp được" (cảnh 7).** Con số 9,28% đo ở mức lỗi 1%, trước khi làm sạch.
- **Cao trào (cảnh 9).**
  - Dùng dữ liệu chuẩn 0% lỗi.
  - Contig De Bruijn dài 5.386 nt, khớp 100% với NC_001422.1 khi cho phép xoay điểm bắt đầu trên bộ gen vòng.
  - Hình contig "uốn thành vòng" là minh họa việc bộ gen dạng vòng. Thuật toán không tự uốn chuỗi.
  - Vòng gen hiện ra dùng đúng tọa độ ở mục 6.
- **"Sanger mất nhiều năm" (cảnh 10).** Nhóm của Sanger làm việc với φX174 trong nhiều năm trước công bố năm 1977. Video không đưa ra con số năm cụ thể.
  - "Chưa đến một phần mười giây" là thời gian lắp ráp De Bruijn đo được (74,3 ms) trên máy tính của dự án, với 1.616 đoạn đọc mô phỏng.
  - Không bao gồm thời gian giải trình tự trong phòng thí nghiệm.

## 10. Âm thanh

- Mọi hiệu ứng âm thanh (tiếng vút khi zoom, tiếng tách mỗi chu kỳ, tiếng chuông khi về đích, hợp âm khi vòng gen khép lại) và nhạc nền đều được tổng hợp bằng code trong `backend/scripts/build_audio.py`. Không dùng mẫu âm thanh có bản quyền.
- Nhạc nền dùng giọng La thứ cho phần đặt vấn đề và chuyển dần sang Đô trưởng ở cao trào.


## Các chú thích đã chuyển từ màn hình vào đây

Để màn hình gọn, các ghi chú phương pháp sau không còn hiển thị trong video. Nội dung vẫn đúng và có thể dùng khi trả lời câu hỏi:

- **Cảnh 2:** mô phỏng đoạn đọc trên một mạch ADN, chưa có lỗi đọc, seed 42; các đoạn đọc trong hình chồng đoạn không vẽ đúng tỉ lệ; vị trí gốc của đoạn đọc được giữ riêng chỉ để kiểm chứng, thuật toán không dùng. Máy giải trình tự và flow cell là hình minh họa nguyên lý, không phải một sản phẩm cụ thể.
- **Cảnh 3:** đồ thị chồng lấp đã gộp các đoạn đọc trùng nhau, chồng lấp tối thiểu 31 bp; sơ đồ cung là phần con 100 đỉnh của đồ thị thật, độ dày cung tỉ lệ với độ dài chồng lấp; việc ghép dùng heuristic tham lam, không giải tối ưu bài toán đường Hamilton.
- **Cảnh 4:** mỗi k-mer phân biệt là một cạnh; số lần quan sát là trọng số hỗ trợ, không phải số bản sao trong bộ gen. Đồ thị hiển thị phần con 100 đỉnh từ cạnh thật.
- **Cảnh 5:** thời gian là trung vị của 3 lần chạy, gồm dựng đồ thị và lắp ráp, không tính I/O; đồng hồ là bản phát lại theo tỉ lệ. Bộ nhớ là đỉnh cấp phát Python đo bằng `tracemalloc`.
- **Cảnh 6–7:** số liệu tính trên toàn đồ thị; hình chỉ hiển thị 100 đỉnh liên thông; cùng vị trí đọc, seed 42, k = 31, độ phủ 30x; contig tính từ 100 bp.
- **Cảnh 8:** ngưỡng lọc là chỗ trũng đầu tiên của biểu đồ tần suất k-mer, chọn từ dữ liệu, không dùng bộ gen tham chiếu. Sơ đồ nhánh cụt và bong bóng có trọng số minh họa.
- **Cảnh 9:** đối chiếu trên bộ gen vòng, cả hai chiều, cho phép xoay điểm bắt đầu; vòng gen dùng tọa độ NCBI.
