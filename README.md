# Tahtalı Haşhaşcılık

Uşak’taki dükkânın hikâyesini, ürünlerini ve taş değirmen geleneğini anlatan Türkçe mağaza. Ürün kataloğu, sepet, sipariş ekranı ve parola korumalı yönetim paneli içerir.

## Çalıştırma

Node.js 24 gerekir. Aşağıdaki komutlar mağazayı 3000 numaralı portta çalıştırır.

```sh
npm ci
npm run build
npm start
```

Geliştirme için `npm run dev` kullanılır. `.env.example` dosyasındaki değişkenler isteğe bağlıdır. Canlı ortamda `PUBLIC_ORIGIN` mağazanın HTTPS adresi, `STORE_DIR` kalıcı depolama dizini olmalıdır. Uygulama SQLite veritabanını ve yüklenen medyayı bu dizinde tutar. Varsayılan dizin `.store` olup bu dizin düzenli olarak yedeklenmelidir. Birden fazla sunucu örneği gerekiyorsa depolama altyapısının yeniden yapılandırılması gerekir.

## Cloudflare Workers

Cloudflare Workers Builds’te kök dizin depo köküdür. Build command alanında `npm run build`, Deploy command alanında `npx wrangler deploy` kullanılır. `wrangler.jsonc` hem Vite çıktısını hem mağazanın API’sini yayınlar. İlk dağıtımda SQLite tabanlı Durable Object depolaması hazırlanır ve örnek katalog ilk istekte oluşturulur. Ürünler, siparişler, yönetici hesabı ve yüklemeler Cloudflare’da saklanır. Yerel Node.js kurulumu kendi `.store` dizinini kullanır.

Cloudflare’da ilk yönetici hesabı için Worker’ın **Settings → Variables and Secrets** bölümüne `ADMIN_SETUP_KEY` adında bir **Secret** ekleyin. En az 32 rastgele URL uyumlu karakter kullanın. Mağaza adresinin sonuna `/admin#kurulum=` ve anahtarınızı ekleyerek kurulum formunu açın. Formda kendi e-posta adresinizi ve parolanızı belirledikten sonra `/admin` adresinden giriş yapabilirsiniz. Özel alan adı kullanıyorsanız `PUBLIC_ORIGIN` metin değişkenini o adresle güncelleyin.

Worker’ı yerelde denemek için `npm run build` ardından `npx wrangler dev --local` çalıştırılır. Yerel kurulum anahtarı gerekiyorsa `.dev.vars` dosyasında belirtilebilir.

## Yönetim paneli

Node.js kurulumunda ilk yönetici hesabı için `npm run admin:link` komutunun ürettiği kişisel kurulum bağlantısını açın ve kendi e-posta adresinizi ve parolanızı girin. Hesap oluşturulduktan sonra `/admin` adresinden giriş yapabilirsiniz.

- **Ürünler** bölümünde ürün ekleyebilir, düzenleyebilir, fotoğraf yükleyebilir, ürünü gizleyebilir veya silebilirsiniz.
- **Siparişler** bölümünde siparişleri, ödeme ve teslimat durumunu ve kargo takip numarasını yönetebilirsiniz.
- **Mağaza ayarları** bölümünde iletişimi, kargo ücretini, satış koşullarını ve mağazadaki görselleri değiştirebilir, kendi MP4 tanıtım filminizi yükleyebilirsiniz.

Yeni mağazada üç örnek haşhaş ezmesi ve 18 yeni katalog ürünü bulunur. Yeni katalog kayıtları mevcut mağazalara da bir kez eklenir. Önizleme siparişleri ödeme almaz, gönderim başlatmaz ve girilen müşteri iletişim bilgilerini saklamaz. Yeni katalog ürünleri fiyat ve stok bilgisi girilene kadar iletişim seçeneğiyle gösterilir. Satışa açmak için yönetim panelinde ürünü düzenleyin, satışa açma kutusunu işaretleyin, gramaj, fiyat, stok ve içeriği girip kaydedin. Gerçek sipariş almak için örnek ürünleri doğrulayıp kaydedin veya gizleyin. Geçerli satıcı ve iletişim bilgilerini, satış koşullarını, kişisel veriler metnini ve banka bilgilerini eklediğinizde havale/EFT modunu açabilirsiniz. Kartlı ödeme için bir ödeme sağlayıcısı entegrasyonu gerekir.

## Marka ve kaynaklar

Logo dosyaları `public/assets/tahtali-logo.svg` ve `public/assets/tahtali-logo.png` içindedir. Ürün ve atölye görselleri ile 18 saniyelik tanıtım filmi temsili olarak hazırlanmıştır. Yazı tiplerinin lisansları `licenses/` dizinindedir.

Dükkân bağlantısı, telefon numarası ve Instagram bilgisi Uşak Merkez’deki Google Haritalar kaydından alındı. Kapı numarası farklı biçimlerde göründüğü için mağazada mahalle ve sokak gösteriliyor. Bölgedeki haşhaş ezmesi geleneği için Uşak Ticaret ve Sanayi Odasının kaynağı incelendi.

- [Google Haritalar işletme kaydı](https://www.google.com/maps/search/?api=1&query=Tahtal%C4%B1%20Ha%C5%9Fha%C5%9Fc%C4%B1l%C4%B1k%20U%C5%9Fak&query_place_id=ChIJk5_B05x_yBQRn32-WoFOPKE)
- [Uşak Ticaret ve Sanayi Odası](https://usaktso.org/kurumsal/cografi-isaretler/usak-hashas-ezmesi)
