export type Lang = 'tr' | 'en'
export const isLang = (x: unknown): x is Lang => x === 'tr' || x === 'en'

let read = (): Lang => 'tr'
/** Dilin okunacağı yer: arayüzde Vue ref'i, ana süreçte ayar dosyası. */
export const useLang = (f: () => Lang) => { read = f }
export const locale = () => read() === 'en' ? 'en-GB' : 'tr-TR'

let cmd = 'Ctrl+'
/** macOS'ta kısayol ipuçları ⌘ ile yazılır. */
export const useCmd = (label: string) => { cmd = label }

/** Türkçe metin aynı zamanda anahtardır. {s}, n 1 değilse İngilizce çoğul ekidir. */
export function tr(text: string, vars: Record<string, string | number> = {}): string {
  const all: Record<string, string | number> = { s: vars.n === 1 ? '' : 's', ...vars }
  return (read() === 'en' ? EN[text] ?? text : text).replace(/\{(\w+)\}/g, (m, k) => String(all[k] ?? m)).replace('Ctrl+', cmd)
}

export const EN: Record<string, string> = {
  // Süre
  'yarın': 'tomorrow', 'şimdi': 'now', 'birazdan': 'any moment',
  '{n} dk': 'in {n} min', '{n} dk kaldı': 'in {n} min', '{n} dk geçti': '{n} min ago',
  '{n} saat': 'in {n} hour{s}', '{n} saat kaldı': 'in {n} hour{s}', '{n} saat geçti': '{n} hour{s} ago',
  '{n} gün': 'in {n} day{s}', '{n} gün kaldı': 'in {n} day{s}', '{n} gün geçti': '{n} day{s} ago',
  '{n} ay': 'in {n} month{s}', '{n} ay geçti': '{n} month{s} ago',
  '{n} yıl': 'in {n} year{s}', '{n} yıl geçti': '{n} year{s} ago',
  '1 saat': '1 hour', '3 gün': '3 days', '1 hafta': '1 week', '1 ay': '1 month',
  // Önem, sıralama, gruplar
  'Düşük': 'Low', 'Orta': 'Medium', 'Yüksek': 'High', 'Kritik': 'Critical',
  'Hatırlatma: yakından uzağa': 'Reminder: soonest first', 'Hatırlatma: uzaktan yakına': 'Reminder: latest first',
  'Önem: kritikten düşüğe': 'Priority: critical first', 'Eklenme: yeniden eskiye': 'Added: newest first', 'Eklenme: eskiden yeniye': 'Added: oldest first',
  'Ad: A’dan Z’ye': 'Name: A to Z', 'Ad: Z’den A’ya': 'Name: Z to A',
  'Geciken': 'Overdue', 'Bugün': 'Today', 'Yarın': 'Tomorrow', '7 gün içinde': 'Next 7 days', 'Daha sonra': 'Later',
  // Not / yapılacak ayrımı, klasör, link
  'Yapılacaklar': 'To-do', 'Not': 'Note', 'Yapılacak': 'To-do', 'Yeni yapılacak': 'New to-do', 'Tür': 'Type', 'Burada yapılacak bir şey yok.': 'Nothing to do here.',
  'Yapılacaklara taşındı': 'Moved to To-do', 'Notlara taşındı': 'Moved to Notes', 'Nota çevir': 'Turn into a note', 'Yapılacağa çevir': 'Turn into a to-do', 'Tür değiştirme': 'Changing the type',
  'Kopyala: ilk kod bloğu, yoksa bütün not': 'Copy: the first code block, or the whole note', 'Kopyalama': 'Copying',
  'Klasör': 'Folder', 'Yeni klasör': 'New folder', 'Klasör adı': 'Folder name', 'Klasör menüsü': 'Folder menu', 'Klasöre taşı': 'Move to folder', 'Klasörü değiştir': 'Change folder', 'Klasörden çıkar': 'Take out of folder', 'Klasörü kaldır': 'Remove folder',
  'Ara veya yeni: iş/api': 'Find or create: work/api', 'Klasör ara veya yeni klasör yaz': 'Find a folder or type a new one', 'Oluştur: {x}': 'Create: {x}', '{x} içinde yeni klasör': 'New folder in {x}', 'Alt klasör ekle': 'Add subfolder',
  'Bu klasöre not ekle': 'Add note to this folder', '{x} klasörüne not ekle': 'Add note to {x}', 'İçindeki notlar silinmez, bir üst klasöre geçer': 'Its notes are kept and move up one folder', 'Klasör kaldırıldı, notlar silinmedi': 'Folder removed, notes kept',
  'Klasör değiştirme': 'Changing the folder', 'Klasör ekleme': 'Adding the folder', 'Klasör kaldırma': 'Removing the folder',
  'Klasörsüz': 'No folder', 'Klasörleri aç': 'Expand folders', 'Klasörleri kapat': 'Collapse folders', '“{x}” taşındı: {d}': '“{x}” moved to {d}', 'Orada “{x}” adında bir klasör zaten var': 'There is already a folder named “{x}” there',
  'Klasörden çıkarmak için buraya bırak': 'Drop here to take it out of the folder', 'En üste taşı: {x}': 'Move {x} to the top level',
  'Link': 'Link', 'Link ekle': 'Add link', 'Linki düzenle': 'Edit link', 'Linki kaldır': 'Remove link', 'Adres': 'Address', 'Görünüş': 'Display', 'Kısa': 'Short', 'Uzun': 'Long', 'Link kaydetme': 'Saving the link', 'Geçersiz adres': 'Invalid address',
  'Hatırlatmalar': 'Reminders', 'Okundu yap': 'Mark as read', 'Okundu yapma': 'Marking as read', 'Yalnızca geçmiş olanlar; sonrakiler etkilenmez': 'Only past reminders. Later ones are not affected', 'Geçmiş hatırlatmalar okundu yapıldı': 'Past reminders marked as read', 'Başka bir alanda zamanı gelen var': 'Something is due in another workspace',
  // 0.13: hızlı not, tekrar, çöp, sabitleme, hızlı geçiş, çoklu seçim
  'Hızlı not': 'Quick note', 'Aklındakini yaz…': 'What is on your mind?', 'Enter kaydeder, Shift+Enter alt satır, Esc kapatır': 'Enter saves, Shift+Enter adds a line, Esc closes', 'Hızlı not kısayolu': 'Quick note shortcut',
  '{x}, başka programdayken de çalışır': '{x}, works from any program', 'Bu komutu sistem ayarlarında bir kısayola bağla': 'Bind this command to a shortcut in your system settings', 'Bu kısayolu başka bir program kullanıyor': 'Another program uses this shortcut',
  'Tekrarla': 'Repeat', 'Yok': 'None', 'Gün': 'Day', 'Hafta': 'Week', 'Ay': 'Month', 'Her gün': 'Daily', 'Hafta içi': 'Weekdays', 'Her hafta': 'Weekly', 'Her ay': 'Monthly', 'İlk hatırlatma yarın 09:00': 'First reminder tomorrow at 09:00', 'Tekrar değiştirme': 'Changing the repeat', '“{x}” tamam, sıradaki {d}': '“{x}” is done, next on {d}',
  'Çöp kutusu': 'Trash', 'silinmiş alan': 'deleted workspace', 'Çöpte ara': 'Search the trash', 'Son silinenler': 'Recently deleted', 'Son silinenlerin boyu': 'Height of recently deleted', 'Boyunu ayarlamak için yukarı veya aşağı çek': 'Drag up or down to resize', 'Çöp kutusu boş.': 'The trash is empty.', 'Çöpü boşalt': 'Empty trash', 'Geri yükle': 'Restore', 'Geri yükle: {x}': 'Restore: {x}', 'Kalıcı sil': 'Delete forever', 'Kalıcı sil: {x}': 'Delete forever: {x}', 'Kalıcı silinsin mi?': 'Delete forever?',
  'Alan silinsin mi?': 'Delete this workspace?', 'Çöp boşaltılsın mı?': 'Empty the trash?', '{n} kayıt kalıcı silinir, geri alınamaz.': '{n} item{s} will be deleted forever. This cannot be undone.', 'Bu geri alınamaz.': 'This cannot be undone.', '“{x}” geri yüklendi: {d}': '“{x}” restored to {d}',
  'Sabitlenenler': 'Pinned', 'Sabitle': 'Pin', 'Sabitlemeyi kaldır': 'Unpin', 'Sabitleme': 'Pinning',
  'Nota git': 'Go to note', 'Nota git: adından birkaç harf yaz': 'Go to note: type part of its name', 'Son açılanlar': 'Recently opened', 'Bütün alanlarda ada göre arar.': 'Searches names in every workspace.',
  'Seç': 'Select', '{n} seçili': '{n} selected', 'İşlemler': 'Actions', 'Seçimi bırak (Esc)': 'Clear selection (Esc)', 'Toplu işlem': 'The bulk action',
  '{n} kayıt silindi': '{n} item{s} deleted', '{n} kayıt tamamlandı': '{n} item{s} done', '{n} not taşındı: {d}': '{n} note{s} moved to {d}', '{n} kayıt taşındı: {d}': '{n} item{s} moved to {d}',
  // Ana pencere
  'Notlar': 'Notes', 'Yaklaşan hatırlatmalar': 'Upcoming reminders', 'Ara': 'Search', 'Ayarlar': 'Settings', 'Yeni not': 'New note',
  'Yeni not (Ctrl+N)': 'New note (Ctrl+N)', 'Ara (Ctrl+F)': 'Search (Ctrl+F)', 'Ayarlar (Ctrl+,)': 'Settings (Ctrl+,)',
  'Burada henüz not yok.': 'No notes here yet.', 'Bekleyen hatırlatma yok.': 'No upcoming reminders.', 'Eşleşen not yok.': 'No matching notes.', 'Tüm alanlardaki notlarda arar.': 'Searches notes in every workspace.',
  'Sırala': 'Sort', 'Sıralama': 'Sort order', 'Notlarda ara': 'Search notes', 'Tamamlananları da ara': 'Include completed',
  'Tamamlananlar': 'Completed', 'Tamamlandı': 'Done', 'Geri al': 'Undo', 'Tamamlandı, geri al': 'Done, undo',
  'Tamamlandı: {d}': 'Done: {d}', 'Eklendi: {d}': 'Added: {d}', 'Hatırlatma: {d}, {r}': 'Reminder: {d}, {r}', 'Önem: {x}': 'Priority: {x}',
  'Not listesini gizle': 'Hide note list', 'Not listesini göster': 'Show note list',
  'Sekmeyi kapat': 'Close tab', 'Kapat (Ctrl+W)': 'Close (Ctrl+W)', 'İlk sekmeye kaydır': 'Scroll to first tab', 'Son sekmeye kaydır': 'Scroll to last tab',
  'Küçült': 'Minimize', 'Büyüt': 'Maximize', 'Pencereyi kapat': 'Close window',
  'Soldan bir not aç ya da': 'Open a note on the left, or press', 'ile yeni not ekle.': 'to add a new one.',
  'Kapat': 'Close', 'Diğerlerini kapat': 'Close others', 'Sağdakileri kapat': 'Close to the right', 'Soldakileri kapat': 'Close to the left', 'Tümünü kapat': 'Close all',
  'Sekme menüsü': 'Tab menu', 'Öneme göre kapat': 'Close by priority', 'Önem': 'Priority', 'Önemi kaldır': 'Clear priority',
  'Not menüsü': 'Note menu', 'Taşı: {x}': 'Move to: {x}', 'Sil': 'Delete', 'Adsız not': 'Untitled note',
  '“{x}” tamamlandı': '“{x}” is done', '“{x}” silindi': '“{x}” was deleted',
  // Yapılamayan işler
  '{x} yapılamadı.': '{x} failed.', 'Arama': 'Search', 'Notu açma': 'Opening the note', 'Alan değiştirme': 'Switching workspace', 'Sekmeyi kapatma': 'Closing the tab', 'Sekmeleri kapatma': 'Closing tabs',
  'Yenileme': 'Refreshing', 'Kaydetme': 'Saving', 'Tarih değiştirme': 'Changing the date', 'Önem değiştirme': 'Changing the priority', 'Tamamlama': 'Completing', 'Silme': 'Deleting', 'Geri alma': 'Undo', 'Taşıma': 'Moving',
  'Alan ekleme': 'Adding the workspace', 'Yeniden adlandırma': 'Renaming', 'Alan silme': 'Deleting the workspace', 'Ayar': 'Saving the setting', 'Notları okuma': 'Reading notes',
  // Not sayfası
  'Yaz, / ile blok ekle': 'Write, or type / to add a block', 'Blok ekle': 'Add a block', 'Ayırıcı çizgi': 'Divider', 'Not içeriği': 'Note content', 'Kaydedilemedi': 'Could not save', 'Yeniden dene': 'Try again',
  'Bu notta HTML veya resim var, düzenlersen o kısımlar bozulur.': 'This note has HTML or images. Editing will break those parts.', 'Yine de düzenle': 'Edit anyway',
  'Başlıklar': 'Headings', 'Başlıklar panelini aç veya kapat': 'Show or hide headings', 'Notta başlık yok.': 'No headings in this note.',
  'Başlık': 'Title', 'Açıklama': 'Description', 'Kısa açıklama': 'Short description', 'Önemi değiştir': 'Change priority', 'Hatırlatmayı değiştir': 'Change reminder', 'Hatırlat': 'Remind me', '{d} eklendi': 'Added {d}', 'Kaydet': 'Save',
  'Biçim': 'Formatting', 'Başlık 1': 'Heading 1', 'Başlık 2': 'Heading 2', 'Başlık 3': 'Heading 3', 'Kalın (Ctrl+B)': 'Bold (Ctrl+B)', 'İtalik (Ctrl+I)': 'Italic (Ctrl+I)', 'Satır içi kod (Ctrl+E)': 'Inline code (Ctrl+E)',
  'Madde listesi': 'Bullet list', 'Yapılacak listesi': 'To-do list', 'Alıntı': 'Quote', 'Kod bloğu': 'Code block', 'Tablo': 'Table',
  'Kod dili': 'Code language', 'otomatik': 'auto', 'Kopyala': 'Copy', 'Kopyalandı': 'Copied', 'Kopyalanamadı': 'Could not copy',
  // Hatırlatma menüsü
  'Kaç gün sonra': 'Days from now', 'gün sonra hatırlat': 'days', 'Tarih seç': 'Pick a date', 'Geri': 'Back', 'Önceki ay': 'Previous month', 'Sonraki ay': 'Next month', 'Saat': 'Time', 'Kur: {d}': 'Set: {d}', 'Tamam': 'OK', 'Hatırlatmayı kaldır': 'Remove reminder',
  // Çalışma alanları
  'Çalışma alanları': 'Workspaces', 'Çalışma alanı değiştir': 'Switch workspace', 'Alan adı': 'Workspace name', 'Yeni alan adı': 'New workspace name', 'Zamanı gelen not var': 'Has a note that is due',
  '{x} alanını düzenle': 'Edit workspace {x}', '{x} alanını sil': 'Delete workspace {x}', 'İçindeki {n} kayıt da silinir.': 'The {n} item{s} in it will be deleted too.', 'İçinde kayıt yok.': 'It is empty.', 'Vazgeç': 'Cancel', 'Yeniden adlandır': 'Rename', 'İş, Kişisel…': 'Work, Personal…', 'Ekle': 'Add', 'Yeni alan': 'New workspace', 'Genel': 'General',
  // Ayarlar
  'Dil': 'Language', 'Oturum açılınca başlat': 'Start at login', 'Hatırlatmalar için arka planda bekler': 'Waits in the background for reminders',
  'Dışarı aktar': 'Export', 'Bütün veriler tek dosyada': 'All your data in one file', 'Tümünü aktar': 'Export all', 'Seçerek…': 'Choose…', 'Seçerek dışarı aktar': 'Choose what to export', 'Tümünü seç': 'Select all', 'Alanlar: {x}': 'Workspaces: {x}', 'Hiçbir şey seçilmedi': 'Nothing selected', 'secili': 'selected',
  'Başlık veya klasör ara': 'Search titles or folders', '{n} kayıt daha': '{n} more', '{n} seçili kayıt aramanın dışında': '{n} selected item{s} outside the search', '{n} kaydı aktar': 'Export {n} item{s}', 'İçe aktar': 'Import', 'Yedek veya .md dosyası, mevcut notlar silinmez': 'A backup or .md file. Existing notes are kept',
  'Sistem temasını izle': 'Follow system theme', 'Gündüz Açık, gece Koyu': 'Light by day, Dark by night', 'Açık temalar': 'Light themes', 'Koyu temalar': 'Dark themes',
  'Kaydedildi: {x}': 'Saved: {x}', '{n} not eklendi': '{n} note{s} added', '{n} not güncellendi': '{n} note{s} updated', '{n} not zaten vardı': '{n} note{s} already there', 'Dosyada not yok': 'No notes in the file',
  'Açık': 'Light', 'Koyu': 'Dark', 'Nane': 'Mint', 'Sis': 'Mist', 'Beyaz': 'White', 'Kayısı': 'Apricot', 'Şafak': 'Dawn', 'Mürdüm': 'Plum', 'Gece': 'Night', 'Siyah': 'Black', 'Grafit': 'Graphite', 'Ceviz': 'Walnut', 'Solarized koyu': 'Solarized dark',
  // Ana süreç: tepsi, bildirim, dosya pencereleri, hatalar
  '{x} çalışmaya devam ediyor': '{x} is still running', 'Hatırlatmalar için sistem tepsisinde duruyor. Kapatmak için tepsi simgesine sağ tıkla.': 'It stays in the system tray for reminders. Right-click the tray icon to quit.',
  'Notları aç': 'Open notes', 'Çık': 'Quit', '{n} notun zamanı geldi': '{n} notes are due', '+{n} not daha': '+{n} more',
  '{x} yedeği': '{x} backup', 'Notları içe aktar': 'Import notes', '{x} yedeği veya Markdown': '{x} backup or Markdown', 'Notlar açılamadı': 'Could not open notes',
  'Bu not dosyası uygulamanın daha yeni bir sürümüyle oluşturulmuş.': 'This note file was made by a newer version of the app.', 'Not yok: {x}': 'No such note: {x}', 'Çalışma alanı yok': 'No such workspace', 'Geçersiz tarih': 'Invalid date',
  'Ad boş': 'The name is empty', 'Bu adda bir alan var': 'A workspace with this name exists', 'Son alan silinemez': 'The last workspace cannot be deleted',
  'Bu dosya bir not yedeği değil': 'This file is not a notes backup', 'Yedek dosyası bozuk': 'The backup file is damaged',
}
