# Kum Havuzu

Tarayıcıda sıfır runtime bağımlılığıyla çalışan piksel fizik ve termodinamik simülatörü (falling sand). Etkileşimler tek tek ezberlenmiş malzeme çifti kuralları yerine ısı iletimi, gizli ısı (faz geçiş platosu), yoğunluk farkı ve oksijen sınırlı yanma modelinden kendiliğinden çıkar.

## Çalışan Özellikler

- **16 malzeme ve araçlar:** Taş, tahta, metal, buz, kum, barut, kül, su, yağ, lav, buhar, duman, ateş ve sürekli üreten kaynak hücresi; ayrıca silgi, bölgesel ısıtma (`+`) ve soğutma (`-`) fırçaları.
- **Isı iletimi ve gizli ısı:** Her hücre kendi sıcaklığını ve gizli ısısını (`Float32Array`) taşır. Komşu hücreler arasında çift yönlü ısı akısı hesaplanır; kaynayan su 100 °C platosunda enerji biriktirip buhara, buz 0 °C'de suya, soğuyan lav 1000 °C'de taşa dönüşür.
- **Oksijen sınırlı yanma ve yoğunluk fiziği:** Tahta ve yağ yalnızca açık havadan difüze olan oksijen varsa yanar; kapalı metal haznede oksijen tükenince alev kendiliğinden söner. Su yağdan ağır olduğu için yanan yağın altına çöker.
- **32×32 chunk uyku sistemi:** Hem hareket hem de ısı geçişi yalnızca aktif ve ısıl dengede olmayan bölgeleri işler. Motor görünümünde uyanık kirli dikdörtgenler ve ısıl aktif chunk sınırları canlı izlenebilir.
- **WebGL2 + Bloom çizici:** Akkorlaşan sıcak katılar, lav, alev ve barut patlamasından fırlayan serbest parçacıklar iki geçişli ayrılabilir Gauss bloom ile çizilir; WebGL2 olmayan ortamlarda otomatik `Canvas2D` yedeğine düşer.
- **7 hazır sahne ve URL durumu:** Volkan, Yağ Yangını Deneyi, Su Döngüsü, Isı İletimi Yarışı, Kum Saati, Barut Fitili ve Boş Tuval (`?sahne=conduction&gorunum=isi&adim=120&lang=en`).

## Kurulum ve Doğrulama

Node.js 20+ yeterlidir:

```bash
npm install
npm test
npm run dev
```

Üretim derlemesi için:

```bash
npm run build
npm run preview
```

## Lisans

MIT — Emir Fetolmaz
