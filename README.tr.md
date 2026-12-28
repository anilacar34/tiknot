<p align="center"><img src="build/icon.svg" width="96" alt=""></p>
<h1 align="center">Tiknot</h1>
<p align="center"><b>Tick it, done.</b><br>Masaüstün için hatırlatmalı kısa notlar.</p>
<p align="center"><a href="https://tiknot.onlinecs.org">Site</a> · <a href="README.md">English</a></p>

![Açık temayla Tiknot](docs/light.png)

Tiknot, her maddesinin içine gerçek bir not yazabildiğin bir yapılacaklar listesi. Başlık, önem ve hatırlatma ver, içine istediğin kadar yaz, bitince tikle.

## Özellikler

- **Yapılacaklar ve notlar yan yana:** bitecek işler bir listede, elde tutulacak notlar öbüründe. Notlar klasörlenir ve tek tıkla kopyalanır.
- **Hatırlatma:** bir saat sonra, yarın, istediğin kadar gün sonra ya da belirli bir tarihte. Her gün, hafta içi, her hafta ya da her ay tekrarlanabilir. Tiknot açıkken veya sistem tepsisinde beklerken masaüstü bildirimi olarak gelir.
- **Dört önem derecesi:** düşük, orta, yüksek, kritik. Her birinin kartta, sekmede ve not sayfasında kendi rengi var.
- **Sade editör:** başlık, yapılacaklar listesi, tablo, alıntı ve renklendirilmiş kod bloğu. Markdown kısayolları yazarken çalışır.
- **Hızlı not:** `tiknot --quick` nerede olursan ol küçük bir pencere açar. Sistem ayarlarından bir kısayola bağla (Windows ve macOS'ta Ayarlar'dan açılır).
- **Sabitleme, çoklu seçim, çöp kutusu:** notları üstte tut, birçoğuna tek işlem yap, sildiğini geri getir.
- **Link:** Jira görevi ya da herhangi bir sayfa eklenir, `PROJ-123` diye kısa ya da tam adresiyle görünür.
- **Çalışma alanları ve sekmeler:** iş ile kişisel notlar ayrı durur, her alanın açık sekmeleri kendine ait.
- **Arama:** bütün alanlarda arar. Tamamlananlar sen istemedikçe çıkmaz.
- **20 tema:** 8 açık, 12 koyu, istersen sistemi izler.
- **Türkçe ve İngilizce.**
- **Yerel:** hesap yok, eşitleme yok. Notların bilgisayarında tek dosyada durur.

| Yaklaşan hatırlatmalar | Temalar |
| --- | --- |
| ![Günlere göre yaklaşan hatırlatmalar](docs/reminders.png) | ![Ayarlardaki tema seçimi](docs/themes.png) |

![Koyu temayla Tiknot](docs/dark.png)

## Kurulum

| Sistem | Dosya | İlk açılış |
| --- | --- | --- |
| Linux | [tiknot-linux-x64.AppImage](https://github.com/anilacar34/tiknot/releases/latest/download/tiknot-linux-x64.AppImage) | Dosyaya `chmod +x` ile çalıştırma izni ver, sonra aç |
| Windows 10 ve 11 | [tiknot-windows-x64.exe](https://github.com/anilacar34/tiknot/releases/latest/download/tiknot-windows-x64.exe) | "Windows bilgisayarınızı korudu" → **Ek bilgi** → **Yine de çalıştır** |
| macOS (Intel ve Apple silicon) | [tiknot-macos.dmg](https://github.com/anilacar34/tiknot/releases/latest/download/tiknot-macos.dmg) | Sistem Ayarları → Gizlilik ve Güvenlik → **Yine de Aç** |

Tiknot ücretli geliştirici sertifikasıyla imzalı değil, Windows ve macOS ilk açılışta bu yüzden sorar. Her dosyayı GitHub bu kaynaktan derler ve yayınlamadan önce çalıştırıp dener; sağlama toplamları [SHA256SUMS](https://github.com/anilacar34/tiknot/releases/latest/download/SHA256SUMS) dosyasında. macOS'ta aşağıdaki kısayollarda `Ctrl` yerine `Cmd` kullan (sekme değiştirme `Ctrl` `Tab` olarak kalır).

## Kısayollar

| Tuşlar | İş |
| --- | --- |
| `Ctrl` `N` | Yeni not |
| `Ctrl` `S` | Yeni notu kaydet |
| `Ctrl` `F` | Ara |
| `Ctrl` `P` | Adıyla nota git |
| `Ctrl` tık, `Shift` tık | Birden çok not seç |
| `/` | Yazarken blok ekle |
| `Ctrl` `W` | Sekmeyi kapat |
| `Ctrl` `Tab` | Sonraki sekme (`Shift` ile önceki) |
| `Ctrl` `\` | Not listesini göster veya gizle |
| `Ctrl` `,` | Ayarlar |

Diğer işler için nota veya sekmeye sağ tıkla.

## Verilerin

Notlar `notes.db` adlı SQLite dosyasında durur: Linux'ta `~/.config/Tiknot`, Windows'ta `%APPDATA%\Tiknot`, macOS'ta `~/Library/Application Support/Tiknot`. Uygulamayı güncellemek bu dosyaya dokunmaz. **Ayarlar → Dışarı aktar** her şeyi ya da yalnızca seçtiğin yapılacakları, notları ve klasörleri tek dosyaya kaydeder. **İçe aktar** bu dosyayı veya bir Markdown (`.md`) dosyasını okur, var olan notlarını silmez.

## Geliştirme

[Node.js](https://nodejs.org) 24.15 veya daha yenisi gerekir.

```bash
npm install
npm run dev        # canlı yenilemeyle çalıştır
npm test           # birim testleri
npm run typecheck
npm run dist       # sisteminin paketini dist/ klasörüne derle
```

Electron, Vue 3, TypeScript ve TipTap ile yazıldı. Arayüz metinleri `src/shared/i18n.ts` dosyasında: Türkçe metin anahtardır, İngilizcesi eksikse test hata verir.

## Lisans

[MIT](LICENSE). Uygulamayla gelen Baloo 2 ve Comic Relief yazı tipleri SIL Open Font License altındadır, bkz. [licenses](licenses).
