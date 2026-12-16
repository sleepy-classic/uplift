// Uplift — the words for the "Found by Google" block on the result page.
//
// The checks themselves run in shared/audit.js. This file only names their
// results in the visitor's language. No line promises a place in Google's
// results; every line says what the page gives Google.

const WORDING = {
  en: {
    heading: "Found by Google",
    lede: "Five checks on what this page gives Google. Each result is pass, fail or cannot tell.",
    note: "Google says there is no way to pay for a better local ranking.",
    pass: "Pass.",
    fail: "Fix this.",
    cannot: "Cannot tell.",
    next: "Check this:",
    join: " and ",
    rules: {
      "nap-plain-text": {
        title: "Name, address and phone as plain text",
        pass: "The page gives Google your name, address and phone as normal text, not only inside a picture.",
        fail: "Plain text on the page is missing: {missing}. Google reads text, not words inside a photo.",
        fix: "Write your business name, address and phone as plain text on the page, so Google can read them.",
        cannot: "Uplift cannot read the page text well enough to judge this.",
        cannotFix: "Open the page and check your name, address and phone appear as plain text, not only in an image.",
        parts: { name: "name", address: "address", phone: "phone" },
      },
      "service-headings": {
        title: "One clear heading for each service",
        pass: "The page gives Google clear headings for its services, not one long bullet list of everything.",
        fail: "The page puts {count} services in one long bullet list, so Google sees one block instead of a heading for each service.",
        fix: "Give each service its own short heading, for example <h2>Haircut</h2>, so Google can read each offer as its own topic.",
        cannot: "Uplift cannot tell from the HTML whether every service has its own heading.",
        cannotFix: "Open the page and check each service has its own short heading, not one long list.",
      },
      "localbusiness-schema": {
        title: "LocalBusiness structured data",
        pass: "The page gives Google LocalBusiness data with the specific type {type}, and the name and address match the text on the page.",
        fail: "The page does not give Google complete LocalBusiness data. It needs the most specific type (Restaurant, HairSalon, Plumber, Dentist or Store), the name and the address, and marked-up details must also appear on the page.",
        fix: "Add or fix LocalBusiness structured data with the most specific type, your name and your address. Mark up only what the page also shows, so Google can compare it with the visible text.",
        cannot: "The page has structured data that could not be read, so Uplift cannot tell what business details it gives Google.",
        cannotFix: "Check the page with Google's Rich Results Test, and check the business details in your Google Business Profile at business.google.com.",
      },
      "real-photo": {
        title: "A real photo of the business or its work",
        pass: "The page gives Google a photo that looks like your own business or work, not a stock or generated image.",
        fail: "The page gives Google only stock or generated images, or no usable photo of the business or its work.",
        fix: "Add one clear photo you took of the business, your team or your work, with short alt text, so Google and visitors see the real place.",
        cannot: "The page has a photo Uplift cannot judge from the HTML alone.",
        cannotFix: "Open the page and check the photo shows your own business or work, not a stock or generated image.",
      },
      "town-clone-pages": {
        title: "No town-name clone pages",
        pass: "This page does not link to a set of town-name pages with the same words swapped, so Google sees a normal location page.",
        fail: "The site links to {count} pages with the same pattern and only the town name changed. Google calls doorway pages like this abuse.",
        fix: "Keep one real page for your location, or give each location page its own address, staff and photos, so Google sees distinct pages.",
        cannot: "The site links to two similar place pages, so Uplift cannot tell whether the words repeat.",
        cannotFix: "Open both pages and check each has real details for that place, not the same words with the town changed.",
      },
    },
  },
  de: {
    heading: "Von Google gefunden",
    lede: "Fünf Prüfungen dazu, was diese Seite Google gibt. Jedes Ergebnis heißt bestanden, Fehler oder nicht erkennbar.",
    note: "Google sagt: Für ein besseres lokales Ranking kann man nicht bezahlen.",
    pass: "Bestanden.",
    fail: "So beheben Sie das:",
    cannot: "Nicht erkennbar.",
    next: "Prüfen Sie das:",
    join: " und ",
    rules: {
      "nap-plain-text": {
        title: "Name, Adresse und Telefon als Klartext",
        pass: "Die Seite gibt Google Ihren Namen, Ihre Adresse und Ihre Telefonnummer als normalen Text, nicht nur in einem Bild.",
        fail: "Im Klartext der Seite fehlt: {missing}. Google liest Text, keine Wörter in einem Foto.",
        fix: "Schreiben Sie Firmenname, Adresse und Telefon als Klartext auf die Seite, damit Google sie lesen kann.",
        cannot: "Uplift kann den Seitentext nicht gut genug lesen, um das zu beurteilen.",
        cannotFix: "Öffnen Sie die Seite und prüfen Sie, ob Name, Adresse und Telefon als Klartext erscheinen, nicht nur in einem Bild.",
        parts: { name: "Name", address: "Adresse", phone: "Telefon" },
      },
      "service-headings": {
        title: "Eine klare Überschrift pro Leistung",
        pass: "Die Seite gibt Google klare Überschriften für ihre Leistungen, keine eine lange Aufzählung von allem.",
        fail: "Die Seite steckt {count} Leistungen in eine lange Aufzählung. Google sieht einen Block statt einer Überschrift pro Leistung.",
        fix: "Geben Sie jeder Leistung eine eigene kurze Überschrift, zum Beispiel <h2>Haarschnitt</h2>, damit Google jedes Angebot als eigenes Thema lesen kann.",
        cannot: "Uplift kann im HTML nicht erkennen, ob jede Leistung ihre eigene Überschrift hat.",
        cannotFix: "Öffnen Sie die Seite und prüfen Sie, ob jede Leistung eine eigene kurze Überschrift hat, keine lange Liste.",
      },
      "localbusiness-schema": {
        title: "LocalBusiness-Strukturdaten",
        pass: "Die Seite gibt Google LocalBusiness-Daten mit dem genauen Typ {type}; Name und Adresse passen zum Text auf der Seite.",
        fail: "Die Seite gibt Google keine vollständigen LocalBusiness-Daten. Nötig sind der genaueste Typ (Restaurant, HairSalon, Plumber, Dentist oder Store), Name und Adresse; markierte Angaben müssen auch auf der Seite stehen.",
        fix: "Ergänzen oder korrigieren Sie LocalBusiness-Strukturdaten mit dem genauesten Typ, Ihrem Namen und Ihrer Adresse. Markieren Sie nur, was die Seite auch zeigt, damit Google es mit dem sichtbaren Text vergleichen kann.",
        cannot: "Die Seite enthält Strukturdaten, die sich nicht lesen ließen; Uplift kann nicht sagen, welche Firmendaten sie Google gibt.",
        cannotFix: "Prüfen Sie die Seite mit dem Rich-Results-Test von Google und prüfen Sie die Firmendaten in Ihrem Google Unternehmensprofil unter business.google.com.",
      },
      "real-photo": {
        title: "Ein echtes Foto vom Betrieb oder seiner Arbeit",
        pass: "Die Seite gibt Google ein Foto, das wie Ihr eigener Betrieb oder Ihre eigene Arbeit aussieht, kein Archiv- oder KI-Bild.",
        fail: "Die Seite gibt Google nur Archiv- oder KI-Bilder oder kein brauchbares Foto des Betriebs oder seiner Arbeit.",
        fix: "Fügen Sie ein klares Foto hinzu, das Sie vom Betrieb, Ihrem Team oder Ihrer Arbeit gemacht haben, mit kurzem Alternativtext, damit Google und Besucher den echten Ort sehen.",
        cannot: "Die Seite hat ein Foto, das Uplift allein im HTML nicht beurteilen kann.",
        cannotFix: "Öffnen Sie die Seite und prüfen Sie, ob das Foto Ihren eigenen Betrieb oder Ihre Arbeit zeigt, kein Archiv- oder KI-Bild.",
      },
      "town-clone-pages": {
        title: "Keine Kopien mit wechselnden Ortsnamen",
        pass: "Diese Seite verlinkt keine Reihe von Ortsseiten mit gleichem Text und nur getauschtem Ortsnamen; Google sieht eine normale Standortseite.",
        fail: "Die Website verlinkt {count} Seiten mit demselben Muster, bei denen nur der Ortsname wechselt. Google nennt solche Doorway-Seiten Missbrauch.",
        fix: "Behalten Sie eine echte Seite für Ihren Standort, oder geben Sie jeder Standortseite eigene Adresse, Mitarbeiter und Fotos, damit Google unterschiedliche Seiten sieht.",
        cannot: "Die Website verlinkt zwei ähnliche Ortsseiten; Uplift kann nicht erkennen, ob sich der Text wiederholt.",
        cannotFix: "Öffnen Sie beide Seiten und prüfen Sie, ob jede echte Angaben zu diesem Ort hat, nicht denselben Text mit getauschtem Ortsnamen.",
      },
    },
  },
  es: {
    heading: "Encontrado por Google",
    lede: "Cinco comprobaciones sobre lo que esta página da a Google. Cada resultado es correcto, fallo o no se puede saber.",
    note: "Google dice que no hay forma de pagar por un mejor posicionamiento local.",
    pass: "Correcto.",
    fail: "Corrija esto:",
    cannot: "No se puede saber.",
    next: "Compruebe esto:",
    join: " y ",
    rules: {
      "nap-plain-text": {
        title: "Nombre, dirección y teléfono como texto normal",
        pass: "La página da a Google su nombre, su dirección y su teléfono como texto normal, no solo dentro de una imagen.",
        fail: "Al texto de la página le falta: {missing}. Google lee texto, no palabras dentro de una foto.",
        fix: "Escriba el nombre de su negocio, la dirección y el teléfono como texto normal en la página, para que Google pueda leerlos.",
        cannot: "Uplift no puede leer el texto de la página lo suficiente para juzgarlo.",
        cannotFix: "Abra la página y compruebe que su nombre, dirección y teléfono aparecen como texto normal, no solo dentro de una imagen.",
        parts: { name: "nombre", address: "dirección", phone: "teléfono" },
      },
      "service-headings": {
        title: "Un encabezado claro para cada servicio",
        pass: "La página da a Google encabezados claros para sus servicios, no una lista larga de todo.",
        fail: "La página mete {count} servicios en una lista larga, así que Google ve un solo bloque en lugar de un encabezado para cada servicio.",
        fix: "Dé a cada servicio su propio encabezado corto, por ejemplo <h2>Corte de pelo</h2>, para que Google pueda leer cada oferta como un tema propio.",
        cannot: "Uplift no puede saber desde el HTML si cada servicio tiene su propio encabezado.",
        cannotFix: "Abra la página y compruebe que cada servicio tiene su propio encabezado corto, no una lista larga.",
      },
      "localbusiness-schema": {
        title: "Datos estructurados de LocalBusiness",
        pass: "La página da a Google datos de LocalBusiness con el tipo específico {type}, y el nombre y la dirección coinciden con el texto de la página.",
        fail: "La página no da a Google datos completos de LocalBusiness. Necesita el tipo más específico (Restaurant, HairSalon, Plumber, Dentist o Store), el nombre y la dirección, y los datos marcados también deben aparecer en la página.",
        fix: "Añada o corrija datos estructurados de LocalBusiness con el tipo más específico, su nombre y su dirección. Marque solo lo que la página también muestra, para que Google pueda compararlo con el texto visible.",
        cannot: "La página tiene datos estructurados que no se pudieron leer, así que Uplift no puede saber qué datos del negocio da a Google.",
        cannotFix: "Compruebe la página con la prueba de resultados enriquecidos de Google y revise los datos del negocio en su Perfil de Empresa de Google en business.google.com.",
      },
      "real-photo": {
        title: "Una foto real del negocio o de su trabajo",
        pass: "La página da a Google una foto que parece de su propio negocio o trabajo, no una imagen de banco ni generada.",
        fail: "La página da a Google solo imágenes de banco o generadas, o ninguna foto útil del negocio o de su trabajo.",
        fix: "Añada una foto clara hecha por usted del negocio, su equipo o su trabajo, con texto alternativo corto, para que Google y los visitantes vean el lugar real.",
        cannot: "La página tiene una foto que Uplift no puede juzgar solo desde el HTML.",
        cannotFix: "Abra la página y compruebe que la foto muestra su propio negocio o trabajo, no una imagen de banco ni generada.",
      },
      "town-clone-pages": {
        title: "Sin páginas clonadas con nombres de pueblo",
        pass: "Esta página no enlaza a un conjunto de páginas de localidades con el mismo texto y solo cambia el pueblo, así que Google ve una página de ubicación normal.",
        fail: "El sitio enlaza a {count} páginas con el mismo patrón y solo cambia el nombre del pueblo. Google llama abuso a estas páginas de puerta de entrada.",
        fix: "Mantenga una página real para su ubicación, o dé a cada página de ubicación su propia dirección, personal y fotos, para que Google vea páginas distintas.",
        cannot: "El sitio enlaza a dos páginas similares de lugares, así que Uplift no puede saber si el texto se repite.",
        cannotFix: "Abra ambas páginas y compruebe que cada una tiene datos reales de ese lugar, no el mismo texto con el pueblo cambiado.",
      },
    },
  },
  fr: {
    heading: "Trouvé par Google",
    lede: "Cinq contrôles sur ce que cette page donne à Google. Chaque résultat est réussi, échec ou impossible à savoir.",
    note: "Google indique qu'il n'existe aucun moyen de payer pour un meilleur classement local.",
    pass: "Réussi.",
    fail: "À corriger :",
    cannot: "Impossible à savoir.",
    next: "Vérifiez ceci :",
    join: " et ",
    rules: {
      "nap-plain-text": {
        title: "Nom, adresse et téléphone en texte normal",
        pass: "La page donne à Google votre nom, votre adresse et votre téléphone en texte normal, pas seulement dans une image.",
        fail: "Il manque dans le texte de la page : {missing}. Google lit le texte, pas les mots dans une photo.",
        fix: "Écrivez le nom de votre entreprise, l'adresse et le téléphone en texte normal sur la page, pour que Google puisse les lire.",
        cannot: "Uplift ne peut pas assez lire le texte de la page pour en juger.",
        cannotFix: "Ouvrez la page et vérifiez que votre nom, votre adresse et votre téléphone apparaissent en texte normal, pas seulement dans une image.",
        parts: { name: "nom", address: "adresse", phone: "téléphone" },
      },
      "service-headings": {
        title: "Un titre clair pour chaque service",
        pass: "La page donne à Google des titres clairs pour ses services, pas une seule longue liste de tout.",
        fail: "La page met {count} services dans une seule longue liste, donc Google voit un bloc au lieu d'un titre pour chaque service.",
        fix: "Donnez à chaque service son propre titre court, par exemple <h2>Coupe de cheveux</h2>, pour que Google lise chaque offre comme un sujet distinct.",
        cannot: "Uplift ne peut pas savoir depuis le HTML si chaque service a son propre titre.",
        cannotFix: "Ouvrez la page et vérifiez que chaque service a son propre titre court, pas une seule longue liste.",
      },
      "localbusiness-schema": {
        title: "Données structurées LocalBusiness",
        pass: "La page donne à Google des données LocalBusiness avec le type précis {type}, et le nom et l'adresse correspondent au texte de la page.",
        fail: "La page ne donne pas à Google de données LocalBusiness complètes. Il faut le type le plus précis (Restaurant, HairSalon, Plumber, Dentist ou Store), le nom et l'adresse, et les éléments balisés doivent aussi apparaître sur la page.",
        fix: "Ajoutez ou corrigez les données structurées LocalBusiness avec le type le plus précis, votre nom et votre adresse. Ne balisez que ce que la page montre aussi, pour que Google puisse le comparer au texte visible.",
        cannot: "La page contient des données structurées illisibles, donc Uplift ne peut pas dire quelles données d'entreprise elle donne à Google.",
        cannotFix: "Vérifiez la page avec le test des résultats enrichis de Google et vérifiez les données de l'entreprise dans votre profil Google Business sur business.google.com.",
      },
      "real-photo": {
        title: "Une vraie photo de l'entreprise ou de son travail",
        pass: "La page donne à Google une photo qui ressemble à votre entreprise ou à votre travail, pas une image de banque ou générée.",
        fail: "La page donne à Google seulement des images de banque ou générées, ou aucune photo utile de l'entreprise ou de son travail.",
        fix: "Ajoutez une photo claire prise par vous de l'entreprise, de votre équipe ou de votre travail, avec un court texte alternatif, pour que Google et les visiteurs voient le vrai lieu.",
        cannot: "La page a une photo qu'Uplift ne peut pas juger depuis le HTML seul.",
        cannotFix: "Ouvrez la page et vérifiez que la photo montre votre propre entreprise ou travail, pas une image de banque ou générée.",
      },
      "town-clone-pages": {
        title: "Pas de pages clones avec des noms de ville",
        pass: "Cette page ne renvoie pas à une série de pages de villes avec le même texte et seul le nom de la ville change, donc Google voit une page de lieu normale.",
        fail: "Le site renvoie à {count} pages avec le même modèle et seul le nom de la ville change. Google appelle ces pages de porte d'entrée un abus.",
        fix: "Gardez une vraie page pour votre lieu, ou donnez à chaque page de lieu sa propre adresse, son équipe et ses photos, pour que Google voie des pages distinctes.",
        cannot: "Le site renvoie à deux pages de lieux similaires, donc Uplift ne peut pas savoir si le texte se répète.",
        cannotFix: "Ouvrez les deux pages et vérifiez que chacune a de vrais détails pour ce lieu, pas le même texte avec la ville changée.",
      },
    },
  },
  tr: {
    heading: "Google tarafından bulunma",
    lede: "Bu sayfanın Google'a ne verdiğine dair beş kontrol. Her sonuç geçti, hata veya bilinemez.",
    note: "Google, daha iyi bir yerel sıralama için ödeme yapmanın bir yolu olmadığını söylüyor.",
    pass: "Geçti.",
    fail: "Bunu düzeltin:",
    cannot: "Bilinemez.",
    next: "Şunu kontrol edin:",
    join: " ve ",
    rules: {
      "nap-plain-text": {
        title: "Ad, adres ve telefon düz metin olarak",
        pass: "Sayfa, adınızı, adresinizi ve telefonunuzu yalnızca bir resmin içinde değil, normal metin olarak Google'a veriyor.",
        fail: "Sayfanın düz metninde eksik: {missing}. Google metni okur, fotoğrafın içindeki kelimeleri değil.",
        fix: "İşletme adınızı, adresinizi ve telefonunuzu sayfada düz metin olarak yazın; böylece Google bunları okuyabilir.",
        cannot: "Uplift sayfa metnini bunu değerlendirecek kadar iyi okuyamıyor.",
        cannotFix: "Sayfayı açın ve adınızın, adresinizin ve telefonunuzun yalnızca bir resimde değil, düz metin olarak göründüğünü kontrol edin.",
        parts: { name: "ad", address: "adres", phone: "telefon" },
      },
      "service-headings": {
        title: "Her hizmet için bir net başlık",
        pass: "Sayfa, hizmetleri için tek bir uzun listeye değil, Google'a net başlıklar veriyor.",
        fail: "Sayfa {count} hizmeti tek bir uzun listeye koyuyor; Google her hizmet için başlık yerine tek bir blok görüyor.",
        fix: "Her hizmete kısa bir başlık verin, örneğin <h2>Saç kesimi</h2>; böylece Google her teklifi ayrı bir konu olarak okuyabilir.",
        cannot: "Uplift, HTML'den her hizmetin kendi başlığı olup olmadığını anlayamıyor.",
        cannotFix: "Sayfayı açın ve her hizmetin tek bir uzun liste değil, kendi kısa başlığı olduğunu kontrol edin.",
      },
      "localbusiness-schema": {
        title: "LocalBusiness yapılandırılmış verisi",
        pass: "Sayfa Google'a belirli {type} türüyle LocalBusiness verisi veriyor; ad ve adres sayfadaki metinle eşleşiyor.",
        fail: "Sayfa Google'a eksiksiz LocalBusiness verisi vermiyor. En belirli tür (Restaurant, HairSalon, Plumber, Dentist veya Store), ad ve adres gerekir; işaretlenen bilgiler sayfada da görünmelidir.",
        fix: "LocalBusiness yapılandırılmış verisini en belirli tür, adınız ve adresinizle ekleyin veya düzeltin. Yalnızca sayfanın da gösterdiğini işaretleyin; böylece Google görünür metinle karşılaştırabilir.",
        cannot: "Sayfada okunamayan yapılandırılmış veri var; Uplift Google'a hangi işletme bilgilerini verdiğini söyleyemiyor.",
        cannotFix: "Sayfayı Google'ın Zengin Sonuçlar Testi ile kontrol edin ve işletme bilgilerini business.google.com adresindeki Google İşletme Profilinizde kontrol edin.",
      },
      "real-photo": {
        title: "İşletmenin veya işinin gerçek bir fotoğrafı",
        pass: "Sayfa Google'a stok veya üretilmiş görsel değil, kendi işletmeniz veya işiniz gibi görünen bir fotoğraf veriyor.",
        fail: "Sayfa Google'a yalnızca stok veya üretilmiş görseller ya da işletmenin veya işinin kullanılabilir bir fotoğrafını vermiyor.",
        fix: "İşletmenin, ekibinizin veya işinizin kendi çektiğiniz net bir fotoğrafını kısa alt metinle ekleyin; böylece Google ve ziyaretçiler gerçek yeri görür.",
        cannot: "Sayfada Uplift'in yalnızca HTML'den değerlendiremeyeceği bir fotoğraf var.",
        cannotFix: "Sayfayı açın ve fotoğrafın stok veya üretilmiş görsel değil, kendi işletmenizi veya işinizi gösterdiğini kontrol edin.",
      },
      "town-clone-pages": {
        title: "Şehir adı klon sayfaları yok",
        pass: "Bu sayfa aynı kelimelerle yalnızca şehir adı değişen bir sayfa grubuna bağlantı vermiyor; Google normal bir konum sayfası görüyor.",
        fail: "Site aynı kalıpla yalnızca şehir adının değiştiği {count} sayfaya bağlantı veriyor. Google bu tür kapı sayfalarını kötüye kullanım sayar.",
        fix: "Bulunduğunuz yer için tek bir gerçek sayfa tutun veya her konum sayfasına kendi adresini, ekibini ve fotoğraflarını verin; böylece Google farklı sayfalar görür.",
        cannot: "Site benzer iki yer sayfasına bağlantı veriyor; Uplift metnin tekrarlanıp tekrarlanmadığını söyleyemiyor.",
        cannotFix: "İki sayfayı da açın ve her birinin o yere ait gerçek bilgiler içerdiğini, aynı metni şehir adı değiştirilmiş halde taşımadığını kontrol edin.",
      },
    },
  },
};

const words = (lang = "en") => WORDING[lang] || WORDING.en;

function joinList(items, w) {
  const list = items.filter(Boolean);
  if (list.length <= 1) return list[0] || "";
  return `${list.slice(0, -1).join(", ")}${w.join || " and "}${list[list.length - 1]}`;
}

function fill(template, check, w, rule) {
  const parts = (Array.isArray(check?.missing) ? check.missing : []).map((part) => rule.parts?.[part] || part);
  return String(template || "")
    .replace("{missing}", joinList(parts, w))
    .replace("{count}", String(check?.count ?? ""))
    .replace("{type}", String(check?.type || "LocalBusiness"));
}

/** Draw the "Found by Google" group on the result page. */
export function renderFoundBox(box, group, lang = "en") {
  if (!box) return;
  if (!group || !Array.isArray(group.checks) || !group.checks.length) {
    box.hidden = true;
    return;
  }
  const w = words(lang);
  const failed = group.checks.filter((entry) => entry.status === "fail").length;

  const head = document.createElement("h3");
  head.className = "severity-head";
  const dot = document.createElement("span");
  dot.className = "severity-head__dot";
  dot.setAttribute("aria-hidden", "true");
  const name = document.createElement("span");
  name.textContent = w.heading;
  const count = document.createElement("span");
  count.className = "severity-head__count";
  count.textContent = String(failed);
  head.append(dot, name, count);

  const intro = document.createElement("p");
  intro.className = "finding__why";
  intro.textContent = w.lede;

  const cards = document.createElement("div");
  cards.style.display = "grid";
  cards.style.gap = "12px";

  for (const check of group.checks) {
    const status = ["pass", "fail", "cannot-tell"].includes(check.status) ? check.status : "fail";
    const rule = w.rules?.[check.id] || {};
    const card = document.createElement("article");
    card.className = "finding";
    card.dataset.severity = status === "fail" ? "high" : status === "cannot-tell" ? "medium" : "low";
    card.dataset.check = check.id || "";

    const top = document.createElement("div");
    top.className = "finding__top";
    const cardDot = document.createElement("span");
    cardDot.className = "finding__dot";
    cardDot.setAttribute("aria-hidden", "true");
    const title = document.createElement("h4");
    title.className = "finding__title";
    const statusWord = status === "pass" ? w.pass : status === "fail" ? w.fail : w.cannot;
    title.textContent = `${rule.title || check.title || ""} — ${statusWord}`;
    top.append(cardDot, title);
    card.append(top);

    const whyKey = status === "cannot-tell" ? "cannot" : status;
    const whyTemplate = rule[whyKey] || check.why || "";
    if (whyTemplate) {
      const why = document.createElement("p");
      why.className = "finding__why";
      why.textContent = fill(whyTemplate, check, w, rule);
      card.append(why);
    }
    if (status !== "pass") {
      const line = document.createElement("p");
      line.className = "finding__fix";
      if (status === "cannot-tell") {
        const label = document.createElement("b");
        label.textContent = `${w.next} `;
        line.append(label, document.createTextNode(fill(rule.cannotFix || check.fix || "", check, w, rule)));
      } else {
        const label = document.createElement("b");
        label.textContent = `${w.fail} `;
        line.append(label, document.createTextNode(fill(rule.fix || check.fix || "", check, w, rule)));
      }
      card.append(line);
    }
    cards.append(card);
  }

  const children = [head, intro, cards];
  if (group.note) {
    const note = document.createElement("p");
    note.className = "finding__why small";
    note.textContent = w.note || group.note;
    children.push(note);
  }
  box.replaceChildren(...children);
  box.hidden = false;
  box.dataset.state = failed ? "fail" : "pass";
}

export function foundWords(lang = "en") {
  return words(lang);
}

export const FOUND_BY_GOOGLE_WORDING = WORDING;
