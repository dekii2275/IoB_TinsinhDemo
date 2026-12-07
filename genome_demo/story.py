"""Five-minute narration. Vietnamese voice, subtitles and on-screen text.

Arc: hook (1977) -> problem (fragments) -> naive attempt (overlap) ->
twist (De Bruijn) -> race -> villain (errors) -> rescue -> climax -> callback.
Method caveats live in on-screen notes and output/ghi_chu_do_chinh_xac_khoa_hoc.md."""
DURATIONS = [39, 42, 30, 33, 28, 20, 28, 30, 32, 18]
TITLES = ["BỘ GEN ĐẦU TIÊN", "ĐẬP VỠ BỘ GEN", "ĐỒ THỊ CHỒNG LẤP", "ĐỒ THỊ DE BRUIJN",
          "CUỘC ĐUA THUẬT TOÁN", "NÚM VẶN k", "KHI LỖI XUẤT HIỆN",
          "LÀM SẠCH ĐỒ THỊ", "GHÉP LẠI BỘ GEN", "TỪ 1977 ĐẾN HÔM NAY"]

NARRATION = [
    "Dưới kính hiển vi quang học, nhà khoa học quan sát vi khuẩn E coli. "
    "Muốn thấy những gì nhỏ hơn khoảng hai trăm nanômét, phải chuyển sang kính hiển vi điện tử. "
    "Bám trên vi khuẩn là thực khuẩn thể Phi X một bảy bốn, rộng chỉ khoảng hai mươi lăm nanômét. "
    "Vỏ của nó gồm sáu mươi protein F và mười hai gai protein G. "
    "Bên trong là một vòng ADN mạch đơn, dài năm nghìn ba trăm tám mươi sáu nuclêôtit. "
    "Năm 1977, Frederick Sanger đọc trọn vẹn bộ gen này, bộ gen ADN đầu tiên trong lịch sử. "
    "Hôm nay, ta đọc lại nó bằng thuật toán đồ thị.",

    "Nhưng máy giải trình tự không đọc một mạch từ đầu đến cuối. "
    "Mẫu ADN được nạp vào máy, cắt thành những mảnh ngắn, rồi gắn lên một tấm kính gọi là flow cell. "
    "Mỗi mảnh được nhân bản tại chỗ thành một cụm. "
    "Ở mỗi chu kỳ, máy gắn thêm một nuclêôtit phát huỳnh quang và chụp ảnh; màu sắc cho biết base tiếp theo. "
    "Kết quả là hàng nghìn đoạn đọc ngắn, không kèm vị trí. "
    "Ta mô phỏng điều đó trên máy tính: một nghìn sáu trăm mười sáu đoạn đọc dài một trăm nuclêôtit, độ phủ ba mươi lần. "
    "Rồi xáo trộn tất cả, chỉ còn lại những chuỗi ký tự rời rạc. "
    "Vậy, làm sao ghép chúng lại thành bộ gen ban đầu?",

    "Cách tự nhiên nhất là so từng cặp đoạn đọc: nếu đuôi đoạn này trùng với đầu đoạn kia, hãy nối chúng lại. "
    "Với ba đoạn, việc đó thật dễ. "
    "Nhưng ở đây có một nghìn bốn trăm mười lăm đoạn khác nhau, tức là hai triệu cặp cần so sánh. "
    "Đồ thị thu được có hơn hai mươi lăm nghìn cạnh, và đỉnh nào cũng rẽ nhánh. "
    "Thuật toán phải chọn tham lam từng bước để tìm đường đi.",

    "Năm 2001, Pevzner và cộng sự đề xuất một cách nhìn khác. "
    "Đừng so các đoạn đọc với nhau. "
    "Hãy cắt mỗi đoạn thành những chuỗi con dài k, gọi là k mer. "
    "Mỗi k mer là một cạnh, nối tiền tố với hậu tố của nó. "
    "Những k mer giống nhau tự gộp lại, không cần so cặp nào. "
    "Với k bằng ba mươi mốt, hơn một trăm mười ba nghìn lần quan sát gộp lại thành năm nghìn ba trăm tám mươi sáu cạnh, không còn một chỗ rẽ nhánh nào.",

    "Giờ là cuộc đua. Cùng bộ gen, cùng đoạn đọc, cùng một máy tính. "
    "De Bruijn về đích sau khoảng bảy mươi tư mili giây. "
    "Đồ thị chồng lấp mất hơn một giây, chậm gấp mười bốn lần. "
    "Điều thú vị là ở độ phủ thấp, đồ thị chồng lấp lại nhanh hơn. "
    "Nhưng mỗi khi số đoạn đọc tăng gấp đôi, số cặp cần so tăng gấp bốn, và khoảng cách cứ thế doãng ra.",

    "De Bruijn còn có một núm vặn: độ dài k. "
    "K bằng năm thì quá ngắn, mọi thứ rối thành một búi, không ráp được contig nào. "
    "K bằng ba mươi mốt gỡ rối hoàn toàn. "
    "Còn k bằng tám mươi mốt thì quá dài, đồ thị đứt làm năm mảnh.",

    "Nhưng máy giải trình tự không hoàn hảo. "
    "Chỉ một base đọc sai cũng sinh ra tới ba mươi mốt k mer giả. "
    "Với một phần trăm lỗi, đồ thị phình từ năm nghìn lên gần ba mươi lăm nghìn đỉnh, và chỉ chín phần trăm bộ gen còn ráp được. "
    "Ba phần trăm lỗi: hơn bảy mươi hai nghìn đỉnh, chằng chịt nhánh rẽ. "
    "Bộ gen bị chôn vùi.",

    "May thay, lỗi để lại dấu vết. Hãy đếm xem mỗi k mer xuất hiện bao nhiêu lần. "
    "K mer đúng được đọc lại khoảng mười lăm lần trở lên; k mer do lỗi thường chỉ xuất hiện một, hai lần. "
    "Ta đặt ngưỡng ở chỗ trũng giữa hai đỉnh, là năm lần, và bỏ các k mer hiếm hơn. "
    "Rồi cắt nốt nhánh cụt và bong bóng còn sót. "
    "Với một phần trăm lỗi, tỷ lệ khôi phục tăng từ chín lên một trăm phần trăm, trong một contig duy nhất.",

    "Giờ là lúc ghép lại. "
    "Đi theo con đường duy nhất qua đồ thị, De Bruijn thu được một contig dài năm nghìn ba trăm tám mươi sáu nuclêôtit. "
    "Đặt nó cạnh bộ gen gốc: khớp từng base, một trăm phần trăm. "
    "Uốn lại, vòng gen khép kín, và từng gen của Phi X trở về đúng chỗ. "
    "Đồ thị chồng lấp cũng tới đích với cùng kết quả, chỉ là chậm hơn.",

    "Năm 1977, nhóm của Sanger mất nhiều năm để đọc bộ gen này. "
    "Hôm nay, từ một nghìn sáu trăm mảnh ghép, máy tính dựng lại nó trong chưa đến một phần mười giây. "
    "Từ những mảnh ghép, đến một bộ gen."
]

# edge-tts speaking rate per scene: slower for story beats, faster for the race.
RATES = ["+0%", "+0%", "+0%", "+0%", "+6%", "+0%", "+0%", "+0%", "-5%", "-5%"]
