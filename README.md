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

## Yönetim paneli

İlk yönetici hesabı için `npm run admin:link` komutunun ürettiği kişisel kurulum bağlantısını açın ve kendi e-posta adresinizi ve parolanızı girin. Hesap oluşturulduktan sonra `/admin` adresinden giriş yapabilirsiniz.

- **Ürünler** bölümünde ürün ekleyebilir, düzenleyebilir, fotoğraf yükleyebilir, ürünü gizleyebilir veya silebilirsiniz.
- **Siparişler** bölümünde siparişleri, ödeme ve teslimat durumunu ve kargo takip numarasını yönetebilirsiniz.
- **Mağaza ayarları** bölümünde iletişimi, kargo ücretini, satış koşullarını ve mağazadaki görselleri değiştirebilir, kendi MP4 tanıtım filminizi yükleyebilirsiniz.

Önizleme üç örnek ürünle başlar. Önizleme siparişleri ödeme almaz, gönderim başlatmaz ve girilen müşteri iletişim bilgilerini saklamaz. Gerçek sipariş almak için örnek ürünleri doğrulayıp kaydedin veya gizleyin. Geçerli satıcı ve iletişim bilgilerini, satış koşullarını, kişisel veriler metnini ve banka bilgilerini eklediğinizde havale/EFT modunu açabilirsiniz. Kartlı ödeme için bir ödeme sağlayıcısı entegrasyonu gerekir.

## Marka ve kaynaklar

Logo dosyaları `public/assets/tahtali-logo.svg` ve `public/assets/tahtali-logo.png` içindedir. Ürün ve atölye görselleri ile 18 saniyelik tanıtım filmi temsili olarak hazırlanmıştır. Yazı tiplerinin lisansları `licenses/` dizinindedir.

Dükkân bağlantısı, telefon numarası ve Instagram bilgisi Uşak Merkez’deki Google Haritalar kaydından alındı. Kapı numarası farklı biçimlerde göründüğü için mağazada mahalle ve sokak gösteriliyor. Bölgedeki haşhaş ezmesi geleneği için Uşak Ticaret ve Sanayi Odasının kaynağı incelendi.

- [Google Haritalar işletme kaydı](https://www.google.com/maps/search/?api=1&query=Tahtal%C4%B1%20Ha%C5%9Fha%C5%9Fc%C4%B1l%C4%B1k%20U%C5%9Fak&query_place_id=ChIJk5_B05x_yBQRn32-WoFOPKE)
- [Uşak Ticaret ve Sanayi Odası](https://usaktso.org/kurumsal/cografi-isaretler/usak-hashas-ezmesi)
