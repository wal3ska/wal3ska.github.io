# BİL214 çalışma atölyesi

Bir tanıtım sayfası yerine doğrudan çalışma masası: solda kaynaklarına göre sorular, ortada soru ve örnekleri, sağda düzenlenebilir kod ve çıktı. Serbest laboratuvarda soru panelinin yerini canlı dosya ağacı alır.

- Renkler: kâğıt beyazı #ffffff, çalışma zemini #edf1f7, mürekkep #25324b, kobalt #3558d4, başarı yeşili #16806a, uyarı #a66b12.
- Yazı: Segoe UI başlık ve açıklamalar; Consolas kod, dosya yolu ve terminal. Başlıklarda 24/20, metinde 14/16, kodda 14 piksel.
- Yerleşim: sola hizalı, pencereyi dolduran araç; 248px navigasyon, esnek soru alanı ve daha geniş kod alanı. Dar ekranda paneller dikey, navigasyon açılır.
- Ayırt edici öğe: mavi karelerden türetilmiş küçük BİL214 simgesi ve dosya yolu boyunca devam eden aktif mavi çizgi. Dekoratif kartlar ve kapak görselleri yok.
- İnceleme: klasik karanlık terminal açılışından vazgeçildi. Uzun süre PDF ve kod karşılaştırmaya uygun açık renk çalışma masası seçildi. Renk, yalnızca etkin seçimi ve test sonucunu taşır.

Kaynak metinler İngilizce olarak korunur; görev özeti, arayüz ve test açıklamaları Türkçedir. Özgün PDF her sorudan açılır. Otomatik sonuçlar çalışma davranışını ölçer; akademik biçim ve karmaşıklık koşulları ayrıca belirtilir.

## Koyu tema

Mevcut çalışma masası düzeni ve yazı sistemi korunur. Gece paleti: zemin
`#101725`, paneller `#182235`, yükseltilmiş alanlar `#202e45`, metin
`#e0e8f5`, ikincil metin `#a4b4cc`, mavi vurgu `#91adff`. Başarı ve hata
renkleri koyu yüzeylerde okunacak şekilde açılır. Kod editörü, satır numaraları,
seçimler, terminal, dosya ağacı ve diyaloglar aynı paleti kullanır.

Üst çubuktaki ay/güneş düğmesi anında geçiş sağlar; kod editörü yeniden
oluşturulmaz. İlk açılışta sistem tercihi izlenir, kullanıcının seçimi
sonraki ziyaretlerde korunur. Yükleme sırasında beyaz parlama önlenir.
Salt siyah bir terminal yerine mevcut mavi kimliğin gece karşılığı seçildi;
düzen veya içerik hiyerarşisi değişmez.

## Cevap anahtarı

Soru panelinin altındaki tek bir düğme, o sorunun çözümünü mevcut diyalog
penceresinde açar. Çözümler ilk görünümde kapalıdır. Pencere soru kimliğini,
testlerden geçen örnek çözümü ve kopyalama düğmesini gösterir. Mevcut yazı,
mavi vurgu ve açık/koyu tema renkleri kullanılır; kod alanı mobilde kaydırılır.
Öğrencinin editördeki taslağı ve ilerlemesi bu görünümden etkilenmez.

## Final çalışma alanı

Final arşivi varsayılan kapsamdır: Exercises 3–7 ve Lecture Notes 7–13,
15–20. Önceki dönem soruları ve Bash laboratuvarı erişilebilir kalır.
Final konu haritası doğrudan ilgili notlara ve soru gruplarına gider.

Mevcut beyaz / kobalt ve lacivert koyu palet korunur: #ffffff, #edf1f7,
#25324b, #3558d4, #101725, #182235. Segoe UI açıklama ve başlıklarda;
Consolas kodda, en az 15 px. Büyük slogan alanı kaldırılır; kazanılan alan
editöre verilir. Metin sola hizalı, kod satırları yatay kaydırılabilir.

    Soru listesi düğmesi | Final / tüm sorular | Önceki / sonraki
    Soru ve örnekler     │        Geniş kod editörü
    bağımsız kaydırma    │        giriş / çalıştır / kontrol et
                        │        Açılır çıktı ve test paneli

Soru listesi varsayılan olarak kapalı bir çekmece; iki ana panelin genişliği
sürüklenebilir ve klavyeyle ayarlanabilir. Kod alanı ekranın yaklaşık üçte
ikisini alır. Editörü büyüt düğmesi ve küçültülebilen çıktı paneli uzun
çözümlere alan açar. Mobilde soru / kod sekmeleri kaydırma yükünü azaltır.
Görsel inceleme: LeetCode referansına uygun araç yoğunluğu tercih edildi;
tanıtım başlığı ve üç sürekli sütun, kod yazma alanını daralttığı için çıkarıldı.
