// Uplift — one real number per finding, and the source named once.
//
// Every number here comes from a published 2026 study. Nothing is estimated.
// A check with no published number gets no sentence, and the source line says
// so. Keep the wording a fact: "83.9% of home pages had ...", never "most".

const SOURCE = {
  en: "Numbers: WebAIM Million, February 2026 (1,000,000 home pages); We.Inc, September 2026 (1,173 US small-business home pages); OakFox, November 2026 (96 UK small-business home pages). Two checks have no published number yet.",
  de: "Zahlen: WebAIM Million, Februar 2026 (1.000.000 Startseiten); We.Inc, September 2026 (1.173 Startseiten kleiner US-Unternehmen); OakFox, November 2026 (96 Startseiten kleiner britischer Unternehmen). Für zwei Prüfungen gibt es noch keine veröffentlichte Zahl.",
  es: "Cifras: WebAIM Million, febrero de 2026 (1.000.000 de portadas); We.Inc, septiembre de 2026 (1.173 portadas de pequeñas empresas de EE. UU.); OakFox, noviembre de 2026 (96 portadas de pequeñas empresas del Reino Unido). Dos comprobaciones aún no tienen cifra publicada.",
  fr: "Chiffres : WebAIM Million, février 2026 (1 000 000 de pages d'accueil) ; We.Inc, septembre 2026 (1 173 pages d'accueil de petites entreprises américaines) ; OakFox, novembre 2026 (96 pages d'accueil de petites entreprises britanniques). Deux contrôles n'ont pas encore de chiffre publié.",
  tr: "Sayılar: WebAIM Million, Şubat 2026 (1.000.000 ana sayfa); We.Inc, Eylül 2026 (1.173 ABD küçük işletme ana sayfası); OakFox, Kasım 2026 (96 İngiltere küçük işletme ana sayfası). İki kontrolün henüz yayımlanmış sayısı yok.",
};

const STATS = {
  contrast: {
    en: "In a 2026 study of 1,000,000 home pages, 83.9% had text with too little contrast.",
    de: "In einer Studie von 2026 über 1.000.000 Startseiten hatten 83,9% Text mit zu wenig Kontrast.",
    es: "En un estudio de 2026 sobre 1.000.000 de portadas, el 83,9% tenía texto con muy poco contraste.",
    fr: "Dans une étude de 2026 sur 1 000 000 de pages d'accueil, 83,9 % avaient un texte au contraste trop faible.",
    tr: "2026'da 1.000.000 ana sayfa üzerine yapılan bir çalışmada %83,9'unun metin kontrastı çok düşüktü.",
  },
  alt: {
    en: "In a 2026 study of 1,000,000 home pages, 53.1% had images with no alt text.",
    de: "In einer Studie von 2026 über 1.000.000 Startseiten hatten 53,1% Bilder ohne Alternativtext.",
    es: "En un estudio de 2026 sobre 1.000.000 de portadas, el 53,1% tenía imágenes sin texto alternativo.",
    fr: "Dans une étude de 2026 sur 1 000 000 de pages d'accueil, 53,1 % avaient des images sans texte alternatif.",
    tr: "2026'da 1.000.000 ana sayfa üzerine yapılan bir çalışmada %53,1'inin görsellerinde alt metin yoktu.",
  },
  label: {
    en: "In a 2026 study of 1,000,000 home pages, 51% had form fields with no label.",
    de: "In einer Studie von 2026 über 1.000.000 Startseiten hatten 51% Formularfelder ohne Beschriftung.",
    es: "En un estudio de 2026 sobre 1.000.000 de portadas, el 51% tenía campos de formulario sin etiqueta.",
    fr: "Dans une étude de 2026 sur 1 000 000 de pages d'accueil, 51 % avaient des champs de formulaire sans étiquette.",
    tr: "2026'da 1.000.000 ana sayfa üzerine yapılan bir çalışmada %51'inin form alanlarında etiket yoktu.",
  },
  viewport: {
    en: "In a 2026 study of 1,173 small-business home pages, 7% had no mobile viewport setting.",
    de: "In einer Studie von 2026 über 1.173 Startseiten kleiner Unternehmen hatten 7% keine Einstellung für die Handybreite.",
    es: "En un estudio de 2026 sobre 1.173 portadas de pequeñas empresas, el 7% no tenía ajuste de ancho para el móvil.",
    fr: "Dans une étude de 2026 sur 1 173 pages d'accueil de petites entreprises, 7 % n'avaient pas de réglage de largeur pour mobile.",
    tr: "2026'da 1.173 küçük işletme ana sayfası üzerine yapılan bir çalışmada %7'sinde mobil görünüm ayarı yoktu.",
  },
  tap: {
    en: "In a 2026 study of 96 small-business home pages, 22% had tap targets smaller than 24 by 24 pixels.",
    de: "In einer Studie von 2026 über 96 Startseiten kleiner Unternehmen hatten 22% Tippflächen kleiner als 24 mal 24 Pixel.",
    es: "En un estudio de 2026 sobre 96 portadas de pequeñas empresas, el 22% tenía zonas táctiles menores de 24 por 24 píxeles.",
    fr: "Dans une étude de 2026 sur 96 pages d'accueil de petites entreprises, 22 % avaient des zones tactiles plus petites que 24 sur 24 pixels.",
    tr: "2026'da 96 küçük işletme ana sayfası üzerine yapılan bir çalışmada %22'sinde dokunma alanı 24 x 24 pikselden küçüktü.",
  },
  images: {
    en: "In a 2026 study of 96 small-business home pages, 44% rated E or F for carbon, mostly because of oversized images.",
    de: "In einer Studie von 2026 über 96 Startseiten kleiner Unternehmen wurden 44% mit E oder F für CO2 bewertet, meist wegen zu großer Bilder.",
    es: "En un estudio de 2026 sobre 96 portadas de pequeñas empresas, el 44% obtuvo E o F en carbono, sobre todo por imágenes demasiado grandes.",
    fr: "Dans une étude de 2026 sur 96 pages d'accueil de petites entreprises, 44 % ont reçu E ou F en carbone, surtout à cause d'images trop lourdes.",
    tr: "2026'da 96 küçük işletme ana sayfası üzerine yapılan bir çalışmada %44'ü karbon notunda E veya F aldı; bunun başlıca nedeni aşırı büyük görsellerdi.",
  },
  html: {
    en: "In a 2026 study of 1,173 small-business home pages, 15% sent more than 500 KB of HTML before images.",
    de: "In einer Studie von 2026 über 1.173 Startseiten kleiner Unternehmen schickten 15% mehr als 500 KB HTML vor den Bildern.",
    es: "En un estudio de 2026 sobre 1.173 portadas de pequeñas empresas, el 15% envió más de 500 KB de HTML antes de las imágenes.",
    fr: "Dans une étude de 2026 sur 1 173 pages d'accueil de petites entreprises, 15 % envoyaient plus de 500 Ko de HTML avant les images.",
    tr: "2026'da 1.173 küçük işletme ana sayfası üzerine yapılan bir çalışmada %15'i görsellerden önce 500 KB'tan fazla HTML gönderdi.",
  },
};

/** The one number for a check, or "" when no study measured it. */
export function statFor(id, lang = "en") {
  const entry = STATS[id];
  if (!entry) return "";
  return entry[lang] || entry.en;
}

/** The source line, shown once under a list of findings. */
export function statsSource(lang = "en") {
  return SOURCE[lang] || SOURCE.en;
}

export const STAT_IDS = Object.keys(STATS);
