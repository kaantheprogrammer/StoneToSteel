# Stone to Steel

Tarayıcıda oynanan, takım tabanlı 3D strateji oyunu. Köyünü kurar, başarımları tamamlayıp Taş Çağı'ndan Sanayi Çağı'na ilerler ve düşman takımların köy merkezlerini yıkarsın.

## Çalıştırma

Node.js 20.19 ya da üstü gerekir.

```
npm install
npm run build
npm start
```

Tarayıcıda `http://localhost:3000` aç. Aynı ağdaki arkadaşların, sunucu açılırken yazdırılan ağ adresinden girebilir. Farklı port için `PORT` ortam değişkenini kullan.

Geliştirirken `npm run dev` yeterli: istemci değişiklikleri anında yansır, sunucu değişikliği için yeniden başlat.

## Kurallar

- 2-8 oyuncu, 2-4 takım. Boş yerlere üç zorlukta bot eklenir.
- Herkes eşit kaynak ve askerle, dönel simetrik bir adada başlar.
- Takım arkadaşları birbirine zarar veremez, görüşlerini paylaşır ve kaynak gönderebilir.
- Her çağın 5 başarımından 3'ü tamamlanınca, bedeli ödeyip sonraki çağa geçilir. Var olan birlikler ve yapılar o anda gelişir.
- Köy merkezi yıkılan oyuncu elenir, ayakta kalan son takım kazanır.
- Bağlantısı kopan oyuncunun köyünü 15 saniye sonra bot devralır; oyuncu dönünce kontrol geri verilir.

## Saldırı ve ağır silahlar

- Sağdaki listede düşmanın yanındaki kılıca bas: seçili askerler, seçim yoksa bütün ordu o köye yürür.
- Ya da asker seç (`V` hepsini seçer), düşmana, yapısına veya köyünün yakınına sağ tıkla.
- Oyun başındaki barış süresinde verilen saldırı emri unutulmaz; barış bitince uygulanır.

| Silah | Çağ | Özellik |
| --- | --- | --- |
| Mancınık | II-VI | Kulelerin menzili dışından yapı yıkar |
| Top | IV-VI | Yapıya ve zırhlıya yüksek hasar |
| Füze | V-VI | En uzun menzil, salvo ve geniş patlama alanı |

Köy merkezi ve kale ağır silahlara dirençlidir. Ağır silahlar yakın dövüşte zayıftır, yanlarına asker kat.

## Grafik kalitesi

Ana menüden ya da oyunda sağ üstteki ayar düğmesinden seçilir. Otomatikte oyun, kare hızına göre kaliteyi kendisi düşürür.

## Dosya düzeni

| Yer | İçerik |
| --- | --- |
| `shared/config.js` | Çağlar, başarımlar, yapılar, birlikler, bedeller. **Denge ayarı için tek dosya.** |
| `shared/map.js` | Harita üretimi ve yapı yerleştirme kuralları |
| `server/game.js` | Oyun simülasyonu; bütün kararlar sunucuda verilir |
| `server/path.js` | Yol bulma |
| `server/bot.js` | Bot davranışı |
| `server/rooms.js`, `sync.js` | Odalar, bağlantı, oyuncuya yalnızca gördüğünü gönderme |
| `client/src/render/` | 3D modeller, gölgelendiriciler, efektler (modeller kodla üretilir) |
| `client/public/doku/` | Yüzey dokuları; [Poly Haven](https://polyhaven.com) kaynaklı, CC0 |
| `client/src/hud.js`, `menu.js`, `input.js` | Arayüz ve kontroller |

## Test ve denge

```
npm test                                # kural testleri
node tools/sim.js 1 0,0,1,1 orta 40     # botları ekransız oynatır: tohum, takımlar, zorluk, azami dakika
node tools/check-models.mjs             # bütün 3D modelleri denetler
```

Adresin sonuna `#test` eklenirse konsolda `oyun` nesnesi açılır.
