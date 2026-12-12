// Uplift — audit findings, upgrade changes and score summaries in Spanish,
// French and Turkish. German stays in i18n.js. Short, plain words.

export const FINDINGS_MORE = {
  es: {
    "title-missing": {
      title: "Falta el título de la página",
      why: "Las pestañas, los resultados de búsqueda y los enlaces compartidos no muestran ningún nombre. Nadie ve qué ofrece la página.",
      fix: "Añade un <title> propio de entre 15 y 60 caracteres.",
    },
    "title-short": {
      title: "El título es muy corto",
      why: "Un título corto deja espacio vacío en los resultados de búsqueda. Es más fácil pasar por alto la página.",
      fix: "Nombra la oferta y el lugar, por ejemplo «Panadería en Leipzig — pan fresco cada día».",
    },
    "title-long": {
      title: "El título es demasiado largo",
      why: "Los buscadores cortan los títulos largos. El final del nombre nunca se ve.",
      fix: "Mantén el título por debajo de 60 caracteres.",
    },
    "description-missing": {
      title: "Falta la meta descripción",
      why: "Los buscadores escriben su propio resumen. Casi nunca dice lo que vendes.",
      fix: "Añade una <meta name=\"description\"> con una frase clara de 50 a 160 caracteres.",
    },
    "description-short": {
      title: "La meta descripción es corta",
      why: "En los resultados de búsqueda cabe un resumen mejor.",
      fix: "Escribe de 50 a 160 caracteres: oferta, lugar y una ventaja.",
    },
    "description-long": {
      title: "La meta descripción es demasiado larga",
      why: "Los buscadores cortan el final. La parte útil puede desaparecer.",
      fix: "Mantén la descripción por debajo de 160 caracteres.",
    },
    "viewport-missing": {
      title: "Falta la etiqueta viewport para el teléfono",
      why: "Los teléfonos muestran la página pequeña, como en un ordenador. El texto es diminuto y los botones son difíciles de pulsar.",
      fix: "Añade <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
    },
    "viewport-fixed": {
      title: "El viewport no fija el ancho",
      why: "Sin width=device-width, la página conserva en el teléfono el ancho de un ordenador.",
      fix: "Pon width=device-width, initial-scale=1.",
    },
    "lang-missing": {
      title: "Falta el idioma de la página",
      why: "Los lectores de pantalla pueden leer el texto con la voz equivocada. Los buscadores adivinan el mercado.",
      fix: "Añade lang=\"es\" (o tu idioma) a la etiqueta <html>.",
    },
    "images-no-alt": {
      title: "Imágenes sin texto alternativo",
      why: "Quien no ve las imágenes y los buscadores no reciben ninguna descripción.",
      fix: "Escribe un alt corto para cada imagen. Si es decorativa: alt=\"\".",
    },
    "h1-missing": {
      title: "Falta el título principal",
      why: "Los visitantes y los buscadores no ven de un vistazo de qué trata la página.",
      fix: "Añade un <h1> que nombre la página con palabras claras.",
    },
    "h1-multiple": {
      title: "Hay varios títulos principales",
      why: "Varios h1 dividen la página en temas que compiten entre sí.",
      fix: "Deja un <h1> y organiza las secciones con <h2>.",
    },
    "headings-skip": {
      title: "Los títulos se saltan un nivel",
      why: "Los lectores de pantalla pierden el orden cuando un título pasa de h2 a h4.",
      fix: "Títulos en orden: h1, luego h2, luego h3.",
    },
    "needs-javascript": {
      title: "La página necesita JavaScript para mostrar el contenido",
      why: "Algunos visitantes y buscadores ven una página casi vacía.",
      fix: "Pon el texto principal y los enlaces en el HTML. JavaScript después.",
    },
    "thin-content": {
      title: "Hay muy poco texto en la página",
      why: "Los buscadores ven una página pobre. Los visitantes encuentran pocas respuestas.",
      fix: "Añade unos párrafos claros: qué ofreces, dónde y cómo contactar.",
    },
    "no-links": {
      title: "No hay enlaces en la página",
      why: "Los visitantes no llegan a precios, contacto u otras páginas.",
      fix: "Pon enlaces claros a las páginas que la gente necesita.",
    },
    "inputs-no-label": {
      title: "Campos del formulario sin etiqueta",
      why: "Nadie sabe qué escribir, tampoco un lector de pantalla.",
      fix: "Une cada campo con <label for> o pon un aria-label.",
    },
    "html-large": {
      title: "La página es grande",
      why: "Mucho HTML significa una carga más lenta, sobre todo en el móvil.",
      fix: "Reduce el HTML, el CSS y las imágenes.",
    },
    "html-very-large": {
      title: "La página es muy grande",
      why: "El archivo frena la primera carga en el teléfono.",
      fix: "Divide el contenido y comprime las imágenes.",
    },
  },
  fr: {
    "title-missing": {
      title: "Le titre de la page manque",
      why: "Les onglets, les résultats de recherche et les liens partagés n'affichent aucun nom. Personne ne voit ce que la page propose.",
      fix: "Ajoutez un <title> propre de 15 à 60 caractères.",
    },
    "title-short": {
      title: "Le titre est très court",
      why: "Un titre court laisse un vide dans les résultats de recherche. La page passe plus facilement inaperçue.",
      fix: "Nommez l'offre et le lieu, par exemple « Boulangerie à Leipzig — pain frais chaque jour ».",
    },
    "title-long": {
      title: "Le titre est trop long",
      why: "Les moteurs de recherche coupent les titres longs. La fin du nom n'apparaît jamais.",
      fix: "Gardez le titre sous 60 caractères.",
    },
    "description-missing": {
      title: "La méta description manque",
      why: "Les moteurs de recherche écrivent leur propre résumé. Il dit rarement ce que vous vendez.",
      fix: "Ajoutez une <meta name=\"description\"> avec une phrase claire de 50 à 160 caractères.",
    },
    "description-short": {
      title: "La méta description est courte",
      why: "Les résultats de recherche ont la place pour un meilleur résumé.",
      fix: "Écrivez de 50 à 160 caractères : offre, lieu et un avantage.",
    },
    "description-long": {
      title: "La méta description est trop longue",
      why: "Les moteurs de recherche coupent la fin. La partie utile peut disparaître.",
      fix: "Gardez la description sous 160 caractères.",
    },
    "viewport-missing": {
      title: "La balise viewport pour le téléphone manque",
      why: "Les téléphones affichent la page en petit, comme sur un ordinateur. Le texte est minuscule et les boutons sont difficiles à toucher.",
      fix: "Ajoutez <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
    },
    "viewport-fixed": {
      title: "Le viewport ne fixe pas la largeur",
      why: "Sans width=device-width, la page garde sur téléphone la largeur d'un ordinateur.",
      fix: "Mettez width=device-width, initial-scale=1.",
    },
    "lang-missing": {
      title: "La langue de la page manque",
      why: "Les lecteurs d'écran peuvent lire le texte avec la mauvaise voix. Les moteurs de recherche devinent le marché.",
      fix: "Ajoutez lang=\"fr\" (ou votre langue) à la balise <html>.",
    },
    "images-no-alt": {
      title: "Images sans texte alternatif",
      why: "Les personnes qui ne voient pas les images et les moteurs de recherche ne reçoivent aucune description.",
      fix: "Écrivez un alt court pour chaque image. Si elle est décorative : alt=\"\".",
    },
    "h1-missing": {
      title: "Le titre principal manque",
      why: "Les visiteurs et les moteurs de recherche ne voient pas tout de suite le sujet de la page.",
      fix: "Ajoutez un <h1> qui nomme la page avec des mots clairs.",
    },
    "h1-multiple": {
      title: "Il y a plusieurs titres principaux",
      why: "Plusieurs h1 divisent la page en sujets concurrents.",
      fix: "Gardez un <h1> et organisez les sections avec <h2>.",
    },
    "headings-skip": {
      title: "Les titres sautent un niveau",
      why: "Les lecteurs d'écran perdent l'ordre quand un titre passe de h2 à h4.",
      fix: "Titres dans l'ordre : h1, puis h2, puis h3.",
    },
    "needs-javascript": {
      title: "La page a besoin de JavaScript pour le contenu",
      why: "Certains visiteurs et moteurs de recherche voient une page presque vide.",
      fix: "Mettez le texte principal et les liens dans le HTML. JavaScript ensuite.",
    },
    "thin-content": {
      title: "Il y a très peu de texte sur la page",
      why: "Les moteurs de recherche voient une page pauvre. Les visiteurs trouvent peu de réponses.",
      fix: "Ajoutez quelques paragraphes clairs : ce que vous offrez, où et comment vous joindre.",
    },
    "no-links": {
      title: "Il n'y a aucun lien sur la page",
      why: "Les visiteurs n'atteignent pas les prix, le contact ou les autres pages.",
      fix: "Mettez des liens clairs vers les pages dont les gens ont besoin.",
    },
    "inputs-no-label": {
      title: "Champs de formulaire sans étiquette",
      why: "Personne ne sait quoi écrire, pas même un lecteur d'écran.",
      fix: "Reliez chaque champ avec <label for> ou mettez un aria-label.",
    },
    "html-large": {
      title: "La page est grande",
      why: "Beaucoup de HTML signifie un chargement plus long, surtout sur mobile.",
      fix: "Réduisez le HTML, le CSS et les images.",
    },
    "html-very-large": {
      title: "La page est très grande",
      why: "Le fichier ralentit le premier affichage sur le téléphone.",
      fix: "Divisez le contenu et compressez les images.",
    },
  },
  tr: {
    "title-missing": {
      title: "Sayfa başlığı yok",
      why: "Sekmeler, arama sonuçları ve paylaşılan bağlantılar bir ad göstermiyor. Sayfanın ne sunduğunu kimse görmüyor.",
      fix: "15 ile 60 karakter arasında kendi <title> etiketini ekleyin.",
    },
    "title-short": {
      title: "Sayfa başlığı çok kısa",
      why: "Kısa başlık arama sonuçlarında boşluk bırakır. Sayfa daha kolay gözden kaçar.",
      fix: "Sunulanı ve yeri yazın, örneğin «Leipzig'te fırın — her gün taze ekmek».",
    },
    "title-long": {
      title: "Sayfa başlığı çok uzun",
      why: "Arama motorları uzun başlıkları keser. Adın sonu hiç görünmez.",
      fix: "Başlığı 60 karakterin altında tutun.",
    },
    "description-missing": {
      title: "Meta açıklama yok",
      why: "Arama motorları kendi özetini yazar. Bu özet nadiren ne sattığınızı anlatır.",
      fix: "50 ile 160 karakter arasında açık bir cümleyle <meta name=\"description\"> ekleyin.",
    },
    "description-short": {
      title: "Meta açıklama kısa",
      why: "Arama sonuçlarında daha iyi bir özet için yer var.",
      fix: "50 ile 160 karakter yazın: sunulan, yer ve bir avantaj.",
    },
    "description-long": {
      title: "Meta açıklama çok uzun",
      why: "Arama motorları sonu keser. Faydalı kısım kaybolabilir.",
      fix: "Açıklamayı 160 karakterin altında tutun.",
    },
    "viewport-missing": {
      title: "Telefon için viewport etiketi yok",
      why: "Telefonlar sayfayı bilgisayardaki gibi küçük gösterir. Yazı minicik, düğmeler zor basılır.",
      fix: "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> ekleyin.",
    },
    "viewport-fixed": {
      title: "Viewport genişliği sabitlemiyor",
      why: "width=device-width olmadan sayfa telefonda bilgisayar genişliğini korur.",
      fix: "width=device-width, initial-scale=1 ayarlayın.",
    },
    "lang-missing": {
      title: "Sayfanın dili yok",
      why: "Ekran okuyucular metni yanlış sesle okuyabilir. Arama motorları pazarı tahmin eder.",
      fix: "<html> etiketine lang=\"tr\" (veya kendi dilinizi) ekleyin.",
    },
    "images-no-alt": {
      title: "Alt metni olmayan görseller",
      why: "Görselleri görmeyen kişiler ve arama motorları hiçbir açıklama almaz.",
      fix: "Her görsel için kısa bir alt yazın. Süs görseliyse: alt=\"\".",
    },
    "h1-missing": {
      title: "Ana başlık yok",
      why: "Ziyaretçiler ve arama motorları sayfanın konusunu bir bakışta görmez.",
      fix: "Sayfayı açık sözcüklerle adlandıran bir <h1> ekleyin.",
    },
    "h1-multiple": {
      title: "Birden çok ana başlık var",
      why: "Birden çok h1 sayfayı birbiriyle yarışan konulara böler.",
      fix: "Bir <h1> bırakın, bölümleri <h2> ile düzenleyin.",
    },
    "headings-skip": {
      title: "Başlıklar bir seviye atlıyor",
      why: "Bir başlık h2'den h4'e atlayınca ekran okuyucular düzeni kaybeder.",
      fix: "Başlıklar sırayla: h1, sonra h2, sonra h3.",
    },
    "needs-javascript": {
      title: "Sayfa içerik için JavaScript istiyor",
      why: "Bazı ziyaretçiler ve arama motorları neredeyse boş bir sayfa görür.",
      fix: "Ana metni ve bağlantıları HTML'e koyun. JavaScript sonra.",
    },
    "thin-content": {
      title: "Sayfada çok az metin var",
      why: "Arama motorları zayıf bir sayfa görür. Ziyaretçiler az yanıt bulur.",
      fix: "Birkaç açık paragraf ekleyin: ne sunuyorsunuz, nerede ve nasıl ulaşılır.",
    },
    "no-links": {
      title: "Sayfada bağlantı yok",
      why: "Ziyaretçiler fiyatlara, iletişime veya diğer sayfalara ulaşamaz.",
      fix: "İnsanların ihtiyaç duyduğu sayfalara açık bağlantılar koyun.",
    },
    "inputs-no-label": {
      title: "Etiketsiz form alanları",
      why: "Ne yazılacağını kimse bilmez, ekran okuyucu da bilmez.",
      fix: "Her alanı <label for> ile bağlayın veya aria-label koyun.",
    },
    "html-large": {
      title: "Sayfa büyük",
      why: "Çok HTML daha uzun yükleme demek, özellikle mobil ağda.",
      fix: "HTML, CSS ve görselleri küçültün.",
    },
    "html-very-large": {
      title: "Sayfa çok büyük",
      why: "Dosya telefonda ilk açılışı yavaşlatır.",
      fix: "İçeriği bölün ve görselleri sıkıştırın.",
    },
  },
};

export const CHANGES_MORE = {
  es: {
    title: { what: "Nuevo título de página", why: "Aparece en la pestaña y en los resultados de búsqueda, y nombra la página con palabras claras." },
    description: { what: "Nueva meta descripción", why: "Los buscadores muestran esta línea bajo el enlace. La gente ve antes qué le espera." },
    viewport: { what: "Un diseño para el teléfono", why: "La página cabe en la pantalla. Nadie tiene que ampliar ni desplazarse de lado." },
    lang: { what: "La página dice su idioma", why: "Los lectores de pantalla usan la voz correcta y los buscadores conocen el mercado." },
    h1: { what: "Un título principal claro", why: "Los visitantes ven enseguida de qué trata. La página tiene un tema." },
    headings: { what: "Títulos en orden claro", why: "Los lectores de pantalla siguen la estructura sin saltos." },
    alt: { what: "Texto alternativo en las imágenes", why: "Quien no ve las imágenes oye qué muestran." },
    labels: { what: "Etiquetas en los campos del formulario", why: "Todos saben qué escribir, con lector de pantalla o con voz." },
    scripts: { what: "Sin scripts y sin rastreadores", why: "La nueva página es un archivo HTML con su propio CSS. Arranca rápido y no ejecuta código." },
    model: { what: "Texto reescrito con un modelo de lenguaje", why: "Las palabras son más cortas y fáciles de leer. El significado no cambia." },
    kept: { what: "Tus palabras y enlaces se quedan", why: "Uplift cambia el diseño. No inventa ofertas, precios ni horarios." },
    contrast: { what: "Contraste legible y objetivos de 44 píxeles", why: "El texto se lee a la luz del día. Cada enlace y botón se pulsa bien con el pulgar." },
  },
  fr: {
    title: { what: "Nouveau titre de page", why: "Il apparaît dans l'onglet et les résultats de recherche, et nomme la page avec des mots clairs." },
    description: { what: "Nouvelle méta description", why: "Les moteurs de recherche affichent cette ligne sous le lien. Les gens voient avant ce qui les attend." },
    viewport: { what: "Une mise en page pour le téléphone", why: "La page tient dans l'écran. Personne n'a besoin de zoomer ni de faire défiler sur le côté." },
    lang: { what: "La page dit sa langue", why: "Les lecteurs d'écran utilisent la bonne voix et les moteurs de recherche connaissent le marché." },
    h1: { what: "Un titre principal clair", why: "Les visiteurs voient tout de suite le sujet. La page a un thème." },
    headings: { what: "Des titres dans un ordre clair", why: "Les lecteurs d'écran suivent la structure sans saut." },
    alt: { what: "Texte alternatif sur les images", why: "Les personnes qui ne voient pas les images entendent ce qu'elles montrent." },
    labels: { what: "Des étiquettes sur les champs du formulaire", why: "Chacun sait quoi écrire, avec un lecteur d'écran ou à la voix." },
    scripts: { what: "Aucun script et aucun traceur", why: "La nouvelle page est un fichier HTML avec son propre CSS. Elle démarre vite et n'exécute aucun code." },
    model: { what: "Texte réécrit avec un modèle de langue", why: "Les mots sont plus courts et plus faciles à lire. Le sens reste." },
    kept: { what: "Vos mots et vos liens restent", why: "Uplift change le design. Il n'invente ni offres, ni prix, ni horaires." },
    contrast: { what: "Contraste lisible et cibles de 44 pixels", why: "Le texte se lit en plein jour. Chaque lien et bouton se touche bien avec le pouce." },
  },
  tr: {
    title: { what: "Yeni sayfa başlığı", why: "Sekmede ve arama sonuçlarında görünür, sayfayı açık sözcüklerle adlandırır." },
    description: { what: "Yeni meta açıklama", why: "Arama motorları bu satırı bağlantının altında gösterir. İnsanlar neyle karşılaşacağını önceden görür." },
    viewport: { what: "Telefon için düzen", why: "Sayfa ekrana sığar. Kimse yakınlaştırmak veya yana kaydırmak zorunda kalmaz." },
    lang: { what: "Sayfa dilini söyler", why: "Ekran okuyucular doğru sesi kullanır, arama motorları pazarı bilir." },
    h1: { what: "Açık bir ana başlık", why: "Ziyaretçiler konuyu hemen görür. Sayfanın bir konusu olur." },
    headings: { what: "Başlıklar açık sırayla", why: "Ekran okuyucular düzeni atlamadan izler." },
    alt: { what: "Görsellerde alt metin", why: "Görselleri görmeyen kişiler ne gösterdiklerini duyar." },
    labels: { what: "Form alanlarında etiket", why: "Herkes ne yazacağını bilir, ekran okuyucuyla veya sesle." },
    scripts: { what: "Betik yok, izleyici yok", why: "Yeni sayfa kendi CSS'i olan bir HTML dosyasıdır. Hızlı açılır ve kod çalıştırmaz." },
    model: { what: "Metin bir dil modeliyle yeniden yazıldı", why: "Sözcükler daha kısa ve okunması daha kolay. Anlam aynı kalır." },
    kept: { what: "Sizin sözcükleriniz ve bağlantılarınız kalır", why: "Uplift tasarımı değiştirir. Teklif, fiyat veya çalışma saati uydurmaz." },
    contrast: { what: "Okunur kontrast ve 44 piksel hedefler", why: "Metin gün ışığında okunur. Her bağlantı ve düğme başparmakla iyi basılır." },
  },
};

export const SUMMARIES_MORE = {
  es: [
    { min: 80, text: "La página está bien. Unos pasos pequeños la hacen aún mejor." },
    { min: 55, text: "La base está. Los puntos principales cuestan solo una hora." },
    { min: 0, text: "Un problema cuesta visitantes ahora mismo. Arregla primero el punto de arriba." },
  ],
  fr: [
    { min: 80, text: "La page est bien. Quelques petits pas la rendent encore meilleure." },
    { min: 55, text: "La base est là. Les points principaux ne prennent qu'une heure." },
    { min: 0, text: "Un problème coûte des visiteurs maintenant. Corrigez d'abord le point du haut." },
  ],
  tr: [
    { min: 80, text: "Sayfa iyi durumda. Birkaç küçük adım onu daha da iyi yapar." },
    { min: 55, text: "Temel var. Önemli noktalar yalnızca bir saat sürer." },
    { min: 0, text: "Bir sorun şu anda ziyaretçi kaybettiriyor. Önce en üstteki noktayı düzeltin." },
  ],
};
