"""Five-minute narration. Vietnamese voice, subtitles and on-screen text.

Order: the puzzle (1,616 shuffled pieces) and φX174 -> sequencing produces short reads -> overlap graph
-> De Bruijn graph -> runtime -> choice of k -> sequencing errors -> cleaning
-> the puzzle solved -> summary and hand-off to the live web demo. The narration is written as a plain lecture
voice; method caveats live in output/ghi_chu_do_chinh_xac_khoa_hoc.md."""
DURATIONS = [39, 42, 30, 33, 28, 20, 28, 30, 32, 18]
TITLES = ["φX174: BỘ GEN ADN ĐẦU TIÊN", "GIẢI TRÌNH TỰ: TỪ ADN ĐẾN ĐOẠN ĐỌC", "THUẬT TOÁN 1: ĐỒ THỊ CHỒNG LẤP",
          "THUẬT TOÁN 2: ĐỒ THỊ DE BRUIJN", "SO SÁNH THỜI GIAN CHẠY", "ẢNH HƯỞNG CỦA ĐỘ DÀI k",
          "ẢNH HƯỞNG CỦA LỖI ĐỌC", "LỌC LỖI VÀ LÀM SẠCH ĐỒ THỊ", "KẾT QUẢ LẮP RÁP", "TỪ 1977 ĐẾN NAY"]

NARRATION = [
    "Một nghìn sáu trăm mười sáu mảnh ADN ngắn, bị xáo trộn hoàn toàn. "
    "Không mảnh nào cho biết nó nằm ở đâu. "
    "Làm sao ghép chúng lại thành một bộ gen? "
    "Các mảnh này đến từ Phi X một bảy bốn, một virus nhỏ bám trên vi khuẩn E coli, rộng chỉ khoảng hai mươi lăm nanômét. "
    "Bên trong vỏ là một vòng ADN mạch đơn dài năm nghìn ba trăm tám mươi sáu nuclêôtit. "
    "Năm 1977, nhóm của Frederick Sanger đọc trọn bộ gen này, bộ gen ADN đầu tiên được giải trình tự.",

    "Vì sao lại là những mảnh vụn? "
    "Vì máy giải trình tự không đọc bộ gen một mạch từ đầu đến cuối. "
    "Mẫu ADN được cắt thành mảnh ngắn, rồi gắn lên một tấm kính gọi là flow cell. "
    "Mỗi mảnh được nhân bản tại chỗ thành một cụm. "
    "Ở mỗi chu kỳ, máy gắn thêm một nuclêôtit phát huỳnh quang rồi chụp ảnh; màu của cụm cho biết base tiếp theo. "
    "Chúng tôi mô phỏng quá trình này: một nghìn sáu trăm mười sáu đoạn đọc dài một trăm nuclêôtit, độ phủ ba mươi lần. "
    "Xáo trộn lên, ta có đúng câu đố ban đầu. "
    "Có hai cách để giải: so từng cặp mảnh, hoặc cắt mỗi mảnh thành những đoạn ngắn hơn.",

    "Cách trực tiếp nhất là so từng cặp đoạn đọc: nếu phần cuối đoạn này trùng với phần đầu đoạn kia, ta nối chúng lại. "
    "Với ba đoạn, việc này rất đơn giản. "
    "Nhưng dữ liệu có một nghìn bốn trăm mười lăm đoạn khác nhau, tức khoảng hai triệu cặp phải so sánh. "
    "Đồ thị chồng lấp thu được có hơn hai mươi lăm nghìn cạnh, và đỉnh nào cũng có nhiều hướng đi tiếp. "
    "Chương trình dùng chiến lược tham lam: ở mỗi bước, chọn chồng lấp dài nhất.",

    "Năm 2001, Pevzner, Tang và Waterman đề xuất dùng đồ thị De Bruijn. "
    "Thay vì so các đoạn đọc với nhau, ta cắt mỗi đoạn thành các chuỗi con dài k, gọi là k mer. "
    "Mỗi k mer là một cạnh, nối tiền tố với hậu tố của nó. "
    "Các k mer giống nhau rơi vào cùng một cạnh, nên không phải so từng cặp. "
    "Với k bằng ba mươi mốt, hơn một trăm mười ba nghìn k mer được thu gọn còn năm nghìn ba trăm tám mươi sáu cạnh, không có đỉnh rẽ nhánh nào.",

    "Bây giờ đo thời gian chạy, trên cùng bộ đoạn đọc và cùng một máy tính. "
    "De Bruijn chạy xong trong khoảng bảy mươi tư mili giây. "
    "Đồ thị chồng lấp mất hơn một giây, chậm hơn khoảng mười bốn lần. "
    "Ở độ phủ thấp thì ngược lại, đồ thị chồng lấp nhanh hơn một chút. "
    "Nhưng khi số đoạn đọc tăng gấp đôi, số cặp cần so tăng gấp bốn, nên chênh lệch ngày càng lớn.",

    "Với De Bruijn, độ dài k ảnh hưởng mạnh đến kết quả. "
    "K bằng năm thì quá ngắn, đồ thị rối và không tạo được contig nào. "
    "K bằng ba mươi mốt cho đúng một contig. "
    "K bằng tám mươi mốt thì quá dài, đồ thị bị đứt thành năm mảnh.",

    "Trên thực tế, máy giải trình tự có đọc sai. "
    "Một base sai có thể tạo ra tới ba mươi mốt k mer không có trong bộ gen. "
    "Với một phần trăm lỗi, số đỉnh tăng từ khoảng năm nghìn lên gần ba mươi lăm nghìn, và chỉ ráp được chín phần trăm bộ gen. "
    "Với ba phần trăm lỗi, đồ thị có hơn bảy mươi hai nghìn đỉnh và rất nhiều nhánh rẽ.",

    "Để tách k mer lỗi, ta đếm số lần mỗi k mer xuất hiện. "
    "K mer đúng thường xuất hiện từ khoảng mười lăm lần trở lên; k mer lỗi phần lớn chỉ một hoặc hai lần. "
    "Ngưỡng được đặt ở chỗ trũng của biểu đồ, là năm lần, và các k mer hiếm hơn bị loại. "
    "Sau đó cắt nhánh cụt và gộp các bong bóng. "
    "Với một phần trăm lỗi, phần bộ gen ráp được tăng từ chín lên một trăm phần trăm, trong một contig duy nhất.",

    "Đây là lời giải của câu đố. "
    "Trên dữ liệu không lỗi, con đường duy nhất qua đồ thị De Bruijn cho ra một contig dài năm nghìn ba trăm tám mươi sáu nuclêôtit. "
    "So với bộ gen tham chiếu, contig khớp hoàn toàn. "
    "Nối hai đầu lại, ta được bộ gen vòng, với các gen của Phi X ở đúng vị trí. "
    "Đồ thị chồng lấp cũng cho kết quả giống hệt, nhưng chậm hơn.",

    "Năm 1977, nhóm của Sanger mất nhiều năm để đọc bộ gen này. "
    "Ngày nay, máy tính giải câu đố này trong chưa đến một phần mười giây. "
    "Và bây giờ, đến lượt các bạn thử."
]

# edge-tts speaking rate per scene: slower for story beats, faster for the race.
RATES = ["+0%", "+0%", "+0%", "+0%", "+6%", "+0%", "+0%", "+0%", "-5%", "-5%"]
