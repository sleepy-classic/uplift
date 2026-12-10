// Uplift — one dictionary for every word in the interface. English and German
// today; add a language by adding one object below and one button in the header.
// Findings and upgrade changes arrive in English from the edge function, so they
// are translated here by their stable id, never by machine translation.

export const LANGS = ["en", "de"];
const STORE_KEY = "uplift:lang";
const DICT = {
  en: {
    "meta.title": "Uplift — Paste your site. Get a better one.",
    "meta.description": "Uplift checks your website against 12 rules and rebuilds it with the same words and a new design. Four designs, three examples, English and German. Free to look while we are in beta.",
    "a11y.skip": "Skip to content",
    "a11y.home": "Uplift, home",
    "theme.light": "Use the light theme",
    "theme.dark": "Use the dark theme",
    "theme.lightTitle": "Light theme",
    "theme.darkTitle": "Dark theme",
    "lang.label": "Language",
    "lang.en": "English",
    "lang.de": "German",

    "hero.eyebrow": "Website audit · for small shops",
    "hero.title": "Paste your site.<br>Get a <em>better</em> one.",
    "hero.sub": "See what is wrong with your site in 20 seconds. Then see what it could look like.",
    "hero.urlLabel": "Your website address",
    "hero.placeholder": "your-shop.de",
    "hero.button": "Audit my site",
    "hero.note": "Public pages only. No sign-up, no card.",
    "hero.empty": "Add a website address first, for example your-shop.de.",

    "example.eyebrow": "The upgrade",
    "example.title": "Same shop. A calmer page.",
    "example.lede": "Drag the handle. The words stay, the design changes.",
    "example.aria": "Before and after: a sample bakery site",
    "example.before": "Before",
    "example.after": "After",
    "example.demo": "Bäckerei Sommer, Leipzig — a demo",
    "example.sr": "The examples show a dated page and the same page rebuilt with large type, clear times or prices, and one clear action.",
    "example.drag": "Drag to compare",
    "compare.value": "%d percent of the new page is visible",
    "example.hint": "Drag me",

    "designs.eyebrow": "Designs",
    "designs.title": "Pick a look. Watch it land.",
    "designs.lede": "Four directions. Pick one; every example below changes.",
    "designs.quiet": "Quiet",
    "designs.quietNote": "Calm, warm, one light.",
    "designs.editorial": "Editorial",
    "designs.editorialNote": "Big serif, tight grid.",
    "designs.noir": "Noir",
    "designs.noirNote": "Near black, sharp accent.",
    "designs.soft": "Soft",
    "designs.softNote": "Warm light, rounded, gentle.",
    "designs.group": "Demo design",
    "designs.note": "Your choice is saved. Every example follows this direction.",
    "designs.selected": "Selected",
    "filter.label": "How it looks",
    "filter.all": "All",
    "filter.coarse": "Coarse",
    "filter.fine": "Fine",

    "how.eyebrow": "How it works",
    "how.title": "Three steps, no meetings.",
    "how.1": "Paste your address",
    "how.1p": "One public page. No sign-up and no card.",
    "how.2": "Read the audit",
    "how.2p": "A score and the real problems, in plain English.",
    "how.3": "See the upgrade",
    "how.3p": "A calmer, faster page built from your own words. Yours to keep.",

    "price.eyebrow": "Price",
    "price.line": "Free to look. 29 € to keep the code.",
    "price.note": "One page at a time. The audit and the examples are free. While the beta runs, the download is free too.",
    "price.1": "The full audit, with every finding",
    "price.2": "The new page as clean, static HTML and CSS",
    "price.3": "Yours to keep. No lock-in.",

    "wait.eyebrow": "Waitlist",
    "wait.title": "The upgrade is live. More comes next.",
    "wait.lede": "Leave your email. We write once, when the next piece is ready.",
    "wait.label": "Email",
    "wait.placeholder": "you@your-shop.de",
    "wait.button": "Join the waitlist",
    "wait.done": "You are on the list. We write once, and then only when it is ready.",
    "wait.saving": "Saving…",
    "wait.bad": "Check the address. It needs an @ and a dot, like you@your-shop.de.",
    "wait.failed": "We could not save that just now. Try again in a minute.",
    "wait.offline": "No connection to the server. Try again in a minute.",

    "foot.tagline": "Better web pages for small shops.",
    "foot.place": "Leipzig, Germany",
    "foot.legal": "Impressum",
    "foot.privacy": "Datenschutz",
    "foot.version": "Version",
    "foot.what": "What it checks: title, description, language, headings, alt text, form labels, contrast, tap targets, page weight.",
    "foot.status": "Impressum and Datenschutz are placeholders until launch.",
    "foot.demos": "The three demos",
    "foot.explore": "Uplift",
    "foot.discord": "Discord",
    "foot.legalTitle": "Legal",

    "cat.label": "Sections",
    "cat.check": "Check",
    "cat.designs": "Designs",
    "cat.examples": "Before / after",
    "cat.who": "Who it is for",
    "cat.how": "How it works",
    "cat.price": "Price",
    "cat.questions": "Questions",
    "cat.community": "Community",

    "hero.chip1": "12 checks",
    "hero.chip2": "62 → 91 on the sample shop",
    "hero.chip3": "about 10 s",
    "hero.chip1b": "checks",

    "ticker.label": "Uplift facts",
    "ticker.sr": "Facts about Uplift: 12 checks, rules only, about 10 seconds per audit, made in Leipzig, free to look during the beta.",
    "ticker.line": "12 checks on every page · rules only, no model · about 10 seconds per audit · made in Leipzig · free to look while the beta runs · no sign-up, no card ·",
    "ticker.line2": "The upgrade keeps your words · one HTML file, no scripts · 44 px tap targets · readable contrast · every finding in plain words · DE / EN ·",

    "check.eyebrow": "The audit",
    "check.title": "What we look at.",
    "check.lede": "Twelve checks, run on the page itself. No account, no model, no guesswork.",
    "check.1": "Title and length",
    "check.1p": "Tabs and search results show it. Too short wastes space, too long is cut.",
    "check.2": "Meta description",
    "check.2p": "The line under a search result. It decides whether people click.",
    "check.3": "Page language",
    "check.3p": "Screen readers pick the right voice; search engines the right market.",
    "check.4": "Phone viewport",
    "check.4p": "Without it, phones show a desktop page in miniature.",
    "check.5": "One main heading",
    "check.5p": "It tells people and search engines what the page is about.",
    "check.6": "Heading order",
    "check.6p": "A jump from h2 to h4 breaks the outline for screen readers.",
    "check.7": "Image alt text",
    "check.7p": "People who cannot see the image hear what it shows.",
    "check.8": "Form labels",
    "check.8p": "A field without a label is a guess for everyone.",
    "check.9": "Links on the page",
    "check.9p": "No links means no way to prices, contact or other pages.",
    "check.10": "Enough text",
    "check.10p": "A thin page answers few questions, for people and search.",
    "check.11": "Page weight",
    "check.11p": "Large HTML is slow on a phone in a weak network.",
    "check.12": "Content without JavaScript",
    "check.12p": "If the text only appears with scripts, some visitors see nothing.",

    "examples.eyebrow": "Three starts",
    "examples.title": "Same words. New page.",
    "examples.lede": "A shop, a service business and a portfolio. Drag the handle; the design picker restyles all three.",
    "examples.tabs": "Examples",
    "examples.tabShop": "Shop",
    "examples.tabService": "Service",
    "examples.tabPortfolio": "Portfolio",
    "examples.shopTitle": "Bäckerei Sommer, Leipzig — a demo",
    "examples.serviceTitle": "Elektro Meyer, Leipzig — a demo",
    "examples.portfolioTitle": "Nora Feld, Illustration — a demo",
    "examples.frame": "Before and after: a sample page",
    "examples.open": "Open the new site",
    "compare.split": "Side by side",
    "demo.sommer": "Bäckerei Sommer",
    "demo.sommerNote": "Bakery · warm cream",
    "demo.meyer": "Elektro Meyer",
    "demo.meyerNote": "Electrical trade · steel and signal",
    "demo.feld": "Nora Feld",
    "demo.feldNote": "Photography · quiet paper",
    "demo.open": "Open the site",

    "who.eyebrow": "Who it is for",
    "who.title": "Small teams, real pages.",
    "who.lede": "Uplift is made for people who build their own page, or one page for a client.",
    "who.1": "Small shops",
    "who.1p": "Opening hours, one clear action, a page that loads on a phone in the shop.",
    "who.2": "Freelancers",
    "who.2p": "One page that says what you do, for whom, and how to reach you.",
    "who.3": "Agencies",
    "who.3p": "A fast first audit before the kickoff. Your own build process stays yours.",
    "who.4": "Clubs and societies",
    "who.4p": "Dates, a location, a contact. Often maintained by one person.",

    "price.lookTitle": "Look — 0 €",
    "price.look1": "The full audit, with every finding",
    "price.look2": "All four designs and three examples",
    "price.look3": "No account, no card",
    "price.lookCta": "Audit my site",
    "price.keepTitle": "Keep — 29 €",
    "price.keep1": "The new page as one HTML file",
    "price.keep2": "No scripts, no trackers, no lock-in",
    "price.keep3": "Free while the beta runs",
    "price.beta": "Beta price. No checkout yet; the download stays free until launch.",
    "price.keepCta": "Start with an audit",

    "questions.eyebrow": "Questions",
    "questions.title": "Eight real questions.",
    "q.1": "Is it really free?",
    "a.1": "The audit and the examples are free. The code costs 29 €; during the beta the download is free.",
    "q.2": "Do I need an account?",
    "a.2": "No. Paste a public address and read the result. No sign-up, no card.",
    "q.3": "Does Uplift rewrite my text?",
    "a.3": "It keeps your words, links and images. When a title, description or main heading is missing, it writes a plain one.",
    "q.4": "Which pages work?",
    "a.4": "Public HTML pages. Not pages behind a login, and not pages that build all text with scripts.",
    "q.5": "How long does it take?",
    "a.5": "The audit takes about ten seconds. The upgrade about five, and only when you press the button.",
    "q.6": "Do you publish my page?",
    "a.6": "No. Uplift reads the page to check it. The result stays in your browser, and the code is yours to download.",
    "q.7": "Can I use the code anywhere?",
    "a.7": "Yes. It is one HTML file with its own styles. Open it anywhere, or give it to your web person.",
    "q.8": "Does it work in German?",
    "a.8": "Yes. The interface switches between English and German, and the page keeps its own language.",

    "community.eyebrow": "Community",
    "community.title": "Build it in the open.",
    "community.lede": "Questions, findings, or a page you want to show? The Discord is the room for it.",
    "community.cta": "Join the Discord",
    "community.note": "The button opens Discord in a new tab.",

    "result.title": "Your audit — Uplift",
    "result.meta": "The Uplift audit: a score out of 100 and the real problems on your page, in plain English.",
    "result.another": "Check another",
    "result.loading": "Reading your page now. This takes about ten seconds.",
    "result.step1": "Fetching the HTML",
    "result.step2": "Checking the rules",
    "result.step3": "Writing the findings",
    "result.outOf": "out of 100",
    "result.checked": "Checked",
    "result.rulesOnly": "Rules only, no model.",
    "result.findings": "What to fix",
    "result.cleanTitle": "This page passes every check.",
    "result.cleanBody": "Add links, text and labels as your shop grows, and run the audit again.",
    "result.cta": "Show me the better version",
    "result.ctaNote": "Same words, new design. Look at it and keep the code, free.",
    "result.sevHigh": "High — fix this first",
    "result.sevMedium": "Medium — next",
    "result.sevLow": "Low — polish",
    "result.fix": "Fix",
    "result.words": "words",
    "result.links": "links",
    "result.images": "images",
    "result.needsJs": "needs JavaScript",

    "upgrade.eyebrow": "The upgrade",
    "upgrade.title": "The same page, better built",
    "upgrade.lede": "Uplift keeps your words, links, images and form labels, and fixes what the audit found. It builds one HTML file with its own styles.",
    "upgrade.go": "Show me the better version",
    "upgrade.note": "Runs only when you press it. About five seconds, rules only.",
    "upgrade.building": "Building your better page. Same words, new design.",
    "upgrade.error": "We could not build the page just now.",
    "upgrade.retry": "Try again",
    "upgrade.before": "before",
    "upgrade.after": "after",
    "upgrade.sameRules": "The same rules, run on the old page and on the new one.",
    "upgrade.hint": "Left is your page now. Right is the new one.",
    "upgrade.engineRules": "Built by Uplift's rule engine. No model, no key, nothing sent anywhere else.",
    "upgrade.engineModel": "Copy rewritten with a language model. Layout, fixes and checks by Uplift.",
    "upgrade.changed": "What changed",
    "upgrade.download": "Download the code",
    "upgrade.copy": "Copy the code",
    "upgrade.saved": "Saved as index.html.",
    "upgrade.copied": "Copied. The whole page is on your clipboard.",
    "upgrade.copyFail": "Copy did not work in this browser. Use Download instead.",
    "upgrade.fileNote": "One file, no scripts, no trackers. Open it in any browser, or give it to your web person.",
    "upgrade.timeout": "That took too long. The site may be slow right now.",
    "styles.eyebrow": "Your style",
    "styles.title": "Pick a look for your new page",
    "styles.lede": "Tap one. The preview changes at once, and the file you download keeps it.",
    "styles.group": "Page styles",
    "styles.applied": "Style applied",
    "styles.brand": "Your brand",
    "styles.brandNote": "Your own colours, kept.",
    "styles.aurora": "Aurora glass",
    "styles.auroraNote": "Cool glass, mint light.",
    "styles.neon": "Neon grid",
    "styles.neonNote": "Black grid, pink edges.",
    "styles.space": "Deep space",
    "styles.spaceNote": "Deep blue, quiet light.",
    "styles.solar": "Solar flare",
    "styles.solarNote": "Warm orange, late sun.",
    "styles.chrome": "Monochrome chrome",
    "styles.chromeNote": "Silver lines, sharp type.",
    "styles.hologram": "Hologram",
    "styles.hologramNote": "Pale rainbow sheen.",

    "waitResult.title": "Be first when the next piece opens.",

    "error.title": "We could not read that site",
    "error.message": "That site did not answer. It may be offline, slow, or closed to visitors.",
    "error.hint": "Check the address, or try the home page of the site.",
    "error.retry": "Try again",
    "error.start": "Start over",
    "error.noUrl": "No website address was given.",
    "error.noUrlHint": "Paste an address below, or go back and start from the top of the page.",
    "error.other": "Another website address",
    "error.audit": "Audit this site",
    "error.network": "We could not reach the audit service. Check your connection and try again.",
    "error.slow": "The check took too long. That site may be slow right now.",
  },
  de: {
    "meta.title": "Uplift — Seite einfügen. Bessere Seite bekommen.",
    "meta.description": "Uplift prüft Ihre Website mit 12 Regeln und baut sie neu: gleiche Worte, neues Design. Vier Designs, drei Beispiele, Deutsch und Englisch. In der Beta kostenlos ansehen.",
    "a11y.skip": "Zum Inhalt springen",
    "a11y.home": "Uplift, Startseite",
    "theme.light": "Helles Design verwenden",
    "theme.dark": "Dunkles Design verwenden",
    "theme.lightTitle": "Helles Design",
    "theme.darkTitle": "Dunkles Design",
    "lang.label": "Sprache",
    "lang.en": "Englisch",
    "lang.de": "Deutsch",

    "hero.eyebrow": "Website-Prüfung · kleine Läden",
    "hero.title": "Seite einfügen.<br>Eine <em>bessere</em> bekommen.",
    "hero.sub": "Sehen Sie in 20 Sekunden, was an Ihrer Seite nicht stimmt. Und wie sie aussehen könnte.",
    "hero.urlLabel": "Ihre Website-Adresse",
    "hero.placeholder": "ihr-laden.de",
    "hero.button": "Meine Seite prüfen",
    "hero.note": "Nur öffentliche Seiten. Keine Anmeldung, keine Karte.",
    "hero.empty": "Geben Sie zuerst eine Adresse ein, zum Beispiel ihr-laden.de.",

    "example.eyebrow": "Das Upgrade",
    "example.title": "Gleicher Laden. Ruhigere Seite.",
    "example.lede": "Ziehen Sie den Griff. Die Worte bleiben, das Design ändert sich.",
    "example.aria": "Vorher und nachher: eine Beispiel-Bäckerei",
    "example.before": "Vorher",
    "example.after": "Nachher",
    "example.demo": "Bäckerei Sommer, Leipzig — ein Beispiel",
    "example.sr": "Die Beispiele zeigen eine alte Seite und dieselbe Seite neu gebaut: große Schrift, klare Zeiten oder Preise, ein klarer Schritt.",
    "example.drag": "Ziehen zum Vergleichen",
    "compare.value": "%d Prozent der neuen Seite sind sichtbar",
    "example.hint": "Ziehen",

    "designs.eyebrow": "Designs",
    "designs.title": "Wählen Sie einen Look.",
    "designs.lede": "Vier Richtungen. Wählen Sie eine; alle Beispiele unten ändern sich.",
    "designs.quiet": "Ruhig",
    "designs.quietNote": "Ruhig, warm, ein Licht.",
    "designs.editorial": "Editorial",
    "designs.editorialNote": "Große Serife, straffes Raster.",
    "designs.noir": "Noir",
    "designs.noirNote": "Fast schwarz, harter Akzent.",
    "designs.soft": "Sanft",
    "designs.softNote": "Warmes Licht, rund, leise.",
    "designs.group": "Design für das Beispiel",
    "designs.note": "Ihre Wahl wird gespeichert. Jedes Beispiel folgt dieser Richtung.",
    "designs.selected": "Gewählt",
    "filter.label": "Wie es aussieht",
    "filter.all": "Alle",
    "filter.coarse": "Grob",
    "filter.fine": "Fein",

    "how.eyebrow": "So funktioniert es",
    "how.title": "Drei Schritte, keine Termine.",
    "how.1": "Adresse einfügen",
    "how.1p": "Eine öffentliche Seite. Keine Anmeldung, keine Karte.",
    "how.2": "Prüfung lesen",
    "how.2p": "Eine Note und die echten Probleme, in klarer Sprache.",
    "how.3": "Upgrade ansehen",
    "how.3p": "Eine ruhigere, schnellere Seite aus Ihren Worten. Zum Behalten.",

    "price.eyebrow": "Preis",
    "price.line": "Ansehen kostenlos. 29 € für den Code.",
    "price.note": "Eine Seite auf einmal. Prüfung und Beispiele sind kostenlos. Solange die Beta läuft, ist der Download ebenfalls kostenlos.",
    "price.1": "Die volle Prüfung mit allen Befunden",
    "price.2": "Die neue Seite als reines HTML und CSS",
    "price.3": "Zum Behalten. Kein Lock-in.",

    "wait.eyebrow": "Warteliste",
    "wait.title": "Das Upgrade ist da. Mehr kommt.",
    "wait.lede": "Lassen Sie Ihre E-Mail da. Wir schreiben einmal, wenn das nächste Stück fertig ist.",
    "wait.label": "E-Mail",
    "wait.placeholder": "sie@ihr-laden.de",
    "wait.button": "Auf die Warteliste",
    "wait.done": "Sie stehen auf der Liste. Wir schreiben einmal, und dann erst, wenn es so weit ist.",
    "wait.saving": "Wird gespeichert…",
    "wait.bad": "Prüfen Sie die Adresse. Sie braucht ein @ und einen Punkt, wie sie@ihr-laden.de.",
    "wait.failed": "Das konnten wir gerade nicht speichern. Versuchen Sie es in einer Minute noch einmal.",
    "wait.offline": "Keine Verbindung zum Server. Versuchen Sie es in einer Minute noch einmal.",

    "foot.tagline": "Bessere Webseiten für kleine Läden.",
    "foot.place": "Leipzig, Deutschland",
    "foot.legal": "Impressum",
    "foot.privacy": "Datenschutz",
    "foot.version": "Version",
    "foot.what": "Geprüft wird: Titel, Beschreibung, Sprache, Überschriften, Alt-Text, Formular-Labels, Kontrast, Tippziele, Seitengewicht.",
    "foot.status": "Impressum und Datenschutz sind Platzhalter bis zum Start.",
    "foot.demos": "Die drei Demos",
    "foot.explore": "Uplift",
    "foot.discord": "Discord",
    "foot.legalTitle": "Rechtliches",

    "cat.label": "Abschnitte",
    "cat.check": "Prüfung",
    "cat.designs": "Designs",
    "cat.examples": "Vorher / nachher",
    "cat.who": "Für wen",
    "cat.how": "Ablauf",
    "cat.price": "Preis",
    "cat.questions": "Fragen",
    "cat.community": "Community",

    "hero.chip1": "12 Prüfungen",
    "hero.chip2": "62 → 91 im Beispiel-Laden",
    "hero.chip3": "etwa 10 s",
    "hero.chip1b": "Prüfungen",

    "ticker.label": "Fakten zu Uplift",
    "ticker.sr": "Fakten zu Uplift: 12 Prüfungen, nur Regeln, etwa 10 Sekunden pro Prüfung, gemacht in Leipzig, in der Beta kostenlos ansehen.",
    "ticker.line": "12 Prüfungen pro Seite · nur Regeln, kein Modell · etwa 10 Sekunden pro Prüfung · gemacht in Leipzig · in der Beta kostenlos ansehen · keine Anmeldung, keine Karte ·",
    "ticker.line2": "Das Upgrade behält Ihre Worte · eine HTML-Datei, keine Skripte · 44-Pixel-Ziele · lesbarer Kontrast · jeder Befund in klaren Worten · DE / EN ·",

    "check.eyebrow": "Die Prüfung",
    "check.title": "Was wir prüfen.",
    "check.lede": "Zwölf Prüfungen, direkt auf der Seite. Kein Konto, kein Modell, kein Raten.",
    "check.1": "Titel und Länge",
    "check.1p": "Tab und Suchtreffer zeigen ihn. Zu kurz verschenkt Platz, zu lang wird abgeschnitten.",
    "check.2": "Meta-Beschreibung",
    "check.2p": "Die Zeile unter dem Suchtreffer. Sie entscheidet, ob Menschen klicken.",
    "check.3": "Seitensprache",
    "check.3p": "Screenreader wählen die richtige Stimme, Suchmaschinen den richtigen Markt.",
    "check.4": "Telefon-Viewport",
    "check.4p": "Ohne ihn zeigen Telefone die Rechnerseite in klein.",
    "check.5": "Eine Hauptüberschrift",
    "check.5p": "Sie sagt Menschen und Suchmaschinen, worum es geht.",
    "check.6": "Reihenfolge der Überschriften",
    "check.6p": "Ein Sprung von h2 auf h4 bricht die Gliederung für Screenreader.",
    "check.7": "Alt-Text für Bilder",
    "check.7p": "Menschen, die das Bild nicht sehen, hören, was es zeigt.",
    "check.8": "Formular-Labels",
    "check.8p": "Ein Feld ohne Label ist für alle ein Rätsel.",
    "check.9": "Links auf der Seite",
    "check.9p": "Ohne Links gibt es keinen Weg zu Preisen, Kontakt oder anderen Seiten.",
    "check.10": "Genug Text",
    "check.10p": "Eine dünne Seite beantwortet wenige Fragen, für Menschen und Suche.",
    "check.11": "Seitengewicht",
    "check.11p": "Viel HTML ist langsam am Telefon im schwachen Netz.",
    "check.12": "Inhalt ohne JavaScript",
    "check.12p": "Wenn Text nur mit Skripten erscheint, sehen manche Besucher nichts.",

    "examples.eyebrow": "Drei Beispiele",
    "examples.title": "Gleiche Worte. Neue Seite.",
    "examples.lede": "Ein Laden, ein Dienstleister und ein Portfolio. Ziehen Sie den Griff; der Design-Wähler gestaltet alle drei.",
    "examples.tabs": "Beispiele",
    "examples.tabShop": "Laden",
    "examples.tabService": "Service",
    "examples.tabPortfolio": "Portfolio",
    "examples.shopTitle": "Bäckerei Sommer, Leipzig — ein Beispiel",
    "examples.serviceTitle": "Elektro Meyer, Leipzig — ein Beispiel",
    "examples.portfolioTitle": "Nora Feld, Illustration — ein Beispiel",
    "examples.frame": "Vorher und nachher: eine Beispielseite",
    "examples.open": "Die neue Seite öffnen",
    "compare.split": "Nebeneinander",
    "demo.sommer": "Bäckerei Sommer",
    "demo.sommerNote": "Bäckerei · warmes Creme",
    "demo.meyer": "Elektro Meyer",
    "demo.meyerNote": "Handwerk · Stahl und Signal",
    "demo.feld": "Nora Feld",
    "demo.feldNote": "Fotografie · ruhiges Papier",
    "demo.open": "Seite öffnen",

    "who.eyebrow": "Für wen",
    "who.title": "Kleine Teams, echte Seiten.",
    "who.lede": "Uplift ist für Menschen, die ihre Seite selbst bauen, oder eine Seite für einen Kunden.",
    "who.1": "Kleine Läden",
    "who.1p": "Öffnungszeiten, ein klarer Schritt, eine Seite, die am Telefon im Laden lädt.",
    "who.2": "Freelancer",
    "who.2p": "Eine Seite, die sagt, was Sie tun, für wen, und wie man Sie erreicht.",
    "who.3": "Agenturen",
    "who.3p": "Eine schnelle erste Prüfung vor dem Kickoff. Ihr eigener Bauprozess bleibt Ihrer.",
    "who.4": "Vereine",
    "who.4p": "Termine, ein Ort, ein Kontakt. Oft von einer Person gepflegt.",

    "price.lookTitle": "Ansehen — 0 €",
    "price.look1": "Die volle Prüfung mit allen Befunden",
    "price.look2": "Alle vier Designs und drei Beispiele",
    "price.look3": "Kein Konto, keine Karte",
    "price.lookCta": "Meine Seite prüfen",
    "price.keepTitle": "Behalten — 29 €",
    "price.keep1": "Die neue Seite als eine HTML-Datei",
    "price.keep2": "Keine Skripte, keine Tracker, kein Lock-in",
    "price.keep3": "In der Beta kostenlos",
    "price.beta": "Beta-Preis. Noch keine Kasse; der Download bleibt bis zum Start kostenlos.",
    "price.keepCta": "Mit einer Prüfung starten",

    "questions.eyebrow": "Fragen",
    "questions.title": "Acht echte Fragen.",
    "q.1": "Ist es wirklich kostenlos?",
    "a.1": "Prüfung und Beispiele sind kostenlos. Der Code kostet 29 €; in der Beta ist der Download kostenlos.",
    "q.2": "Brauche ich ein Konto?",
    "a.2": "Nein. Öffentliche Adresse einfügen und das Ergebnis lesen. Keine Anmeldung, keine Karte.",
    "q.3": "Schreibt Uplift meinen Text um?",
    "a.3": "Es behält Ihre Worte, Links und Bilder. Fehlt Titel, Beschreibung oder Hauptüberschrift, schreibt es eine schlichte.",
    "q.4": "Welche Seiten funktionieren?",
    "a.4": "Öffentliche HTML-Seiten. Nicht Seiten hinter einem Login und nicht Seiten, die allen Text mit Skripten bauen.",
    "q.5": "Wie lange dauert es?",
    "a.5": "Die Prüfung dauert etwa zehn Sekunden. Das Upgrade etwa fünf, und nur auf Knopfdruck.",
    "q.6": "Veröffentlichen Sie meine Seite?",
    "a.6": "Nein. Uplift liest die Seite zum Prüfen. Das Ergebnis bleibt im Browser, den Code laden Sie herunter.",
    "q.7": "Kann ich den Code überall nutzen?",
    "a.7": "Ja. Es ist eine HTML-Datei mit eigenen Styles. Überall öffnen oder Ihrer Web-Person geben.",
    "q.8": "Funktioniert es auf Deutsch?",
    "a.8": "Ja. Die Oberfläche wechselt zwischen Englisch und Deutsch, und die Seite behält ihre Sprache.",

    "community.eyebrow": "Community",
    "community.title": "Offen gebaut.",
    "community.lede": "Fragen, Befunde oder eine Seite zum Zeigen? Der Discord ist der Raum dafür.",
    "community.cta": "Zum Discord",
    "community.note": "Der Knopf öffnet Discord in einem neuen Tab.",

    "result.title": "Ihre Prüfung — Uplift",
    "result.meta": "Die Uplift-Prüfung: eine Note von 100 und die echten Probleme Ihrer Seite, in klarer Sprache.",
    "result.another": "Andere Seite prüfen",
    "result.loading": "Wir lesen Ihre Seite. Das dauert etwa zehn Sekunden.",
    "result.step1": "HTML laden",
    "result.step2": "Regeln prüfen",
    "result.step3": "Befunde schreiben",
    "result.outOf": "von 100",
    "result.checked": "Geprüft am",
    "result.rulesOnly": "Nur Regeln, kein Modell.",
    "result.findings": "Was zu tun ist",
    "result.cleanTitle": "Diese Seite besteht jede Prüfung.",
    "result.cleanBody": "Fügen Sie Links, Text und Labels hinzu, wenn Ihr Laden wächst, und prüfen Sie erneut.",
    "result.cta": "Zeigen Sie mir die bessere Version",
    "result.ctaNote": "Gleiche Worte, neues Design. Ansehen und Code behalten, kostenlos.",
    "result.sevHigh": "Hoch — zuerst beheben",
    "result.sevMedium": "Mittel — danach",
    "result.sevLow": "Niedrig — Feinschliff",
    "result.fix": "Lösung",
    "result.words": "Wörter",
    "result.links": "Links",
    "result.images": "Bilder",
    "result.needsJs": "braucht JavaScript",

    "upgrade.eyebrow": "Das Upgrade",
    "upgrade.title": "Die gleiche Seite, besser gebaut",
    "upgrade.lede": "Uplift behält Ihre Worte, Links, Bilder und Formular-Labels und behebt, was die Prüfung gefunden hat. Es baut eine HTML-Datei mit eigenen Styles.",
    "upgrade.go": "Zeigen Sie mir die bessere Version",
    "upgrade.note": "Startet nur auf Knopfdruck. Etwa fünf Sekunden, nur Regeln.",
    "upgrade.building": "Wir bauen Ihre bessere Seite. Gleiche Worte, neues Design.",
    "upgrade.error": "Wir konnten die Seite gerade nicht bauen.",
    "upgrade.retry": "Erneut versuchen",
    "upgrade.before": "vorher",
    "upgrade.after": "nachher",
    "upgrade.sameRules": "Dieselben Regeln, auf der alten und der neuen Seite.",
    "upgrade.hint": "Links ist Ihre Seite jetzt. Rechts ist die neue.",
    "upgrade.engineRules": "Gebaut von Uplifts Regelwerk. Kein Modell, kein Schlüssel, nichts wird weitergegeben.",
    "upgrade.engineModel": "Text mit einem Sprachmodell neu geschrieben. Layout, Korrekturen und Prüfungen von Uplift.",
    "upgrade.changed": "Was sich geändert hat",
    "upgrade.download": "Code herunterladen",
    "upgrade.copy": "Code kopieren",
    "upgrade.saved": "Als index.html gespeichert.",
    "upgrade.copied": "Kopiert. Die ganze Seite liegt in der Zwischenablage.",
    "upgrade.copyFail": "Kopieren ging in diesem Browser nicht. Nutzen Sie Herunterladen.",
    "upgrade.fileNote": "Eine Datei, keine Skripte, keine Tracker. In jedem Browser öffnen oder Ihrer Web-Person geben.",
    "upgrade.timeout": "Das hat zu lange gedauert. Die Seite ist vielleicht gerade langsam.",
    "styles.eyebrow": "Ihr Stil",
    "styles.title": "Wählen Sie einen Look für Ihre neue Seite",
    "styles.lede": "Tippen Sie einen an. Die Vorschau ändert sich sofort, und die heruntergeladene Datei behält ihn.",
    "styles.group": "Seitenstile",
    "styles.applied": "Stil angewendet",
    "styles.brand": "Ihre Marke",
    "styles.brandNote": "Ihre eigenen Farben, behalten.",
    "styles.aurora": "Polarlicht-Glas",
    "styles.auroraNote": "Kühles Glas, minzgrünes Licht.",
    "styles.neon": "Neon-Raster",
    "styles.neonNote": "Schwarzes Raster, pinke Kanten.",
    "styles.space": "Tiefer Raum",
    "styles.spaceNote": "Tiefes Blau, ruhiges Licht.",
    "styles.solar": "Sonnenflare",
    "styles.solarNote": "Warmes Orange, späte Sonne.",
    "styles.chrome": "Chrom und Grau",
    "styles.chromeNote": "Silberne Linien, scharfe Schrift.",
    "styles.hologram": "Hologramm",
    "styles.hologramNote": "Zarter Regenbogenschimmer.",

    "waitResult.title": "Seien Sie dabei, wenn das nächste Stück kommt.",

    "error.title": "Wir konnten diese Seite nicht lesen",
    "error.message": "Die Seite hat nicht geantwortet. Vielleicht ist sie offline, langsam oder für Besucher geschlossen.",
    "error.hint": "Prüfen Sie die Adresse oder versuchen Sie die Startseite der Website.",
    "error.retry": "Erneut versuchen",
    "error.start": "Neu starten",
    "error.noUrl": "Es wurde keine Adresse angegeben.",
    "error.noUrlHint": "Fügen Sie unten eine Adresse ein oder gehen Sie zurück zum Anfang.",
    "error.other": "Eine andere Website-Adresse",
    "error.audit": "Diese Seite prüfen",
    "error.network": "Der Prüfdienst war nicht erreichbar. Prüfen Sie die Verbindung und versuchen Sie es erneut.",
    "error.slow": "Die Prüfung hat zu lange gedauert. Die Seite ist vielleicht gerade langsam.",
  },
};

// Findings come from shared/audit.js with a stable id. German is short and plain,
// written by hand, never machine-translated.
const FINDINGS_DE = {
  "title-missing": {
    title: "Kein Seitentitel",
    why: "Tabs, Suchtreffer und geteilte Links zeigen keinen Namen. Niemand sieht, was die Seite bietet.",
    fix: "Einen eigenen <title> mit 15 bis 60 Zeichen einfügen.",
  },
  "title-short": {
    title: "Der Seitentitel ist sehr kurz",
    why: "Ein kurzer Titel lässt Platz in Suchtreffern frei. Die Seite wird leichter übersehen.",
    fix: "Nennen Sie Angebot und Ort, zum Beispiel „Bäckerei in Leipzig — täglich frisch“.",
  },
  "title-long": {
    title: "Der Seitentitel ist zu lang",
    why: "Suchmaschinen kürzen lange Titel. Das Ende des Namens ist nie zu sehen.",
    fix: "Den Titel unter 60 Zeichen halten.",
  },
  "description-missing": {
    title: "Keine Meta-Beschreibung",
    why: "Suchmaschinen schreiben selbst eine Zusammenfassung. Die trifft selten, was Sie verkaufen.",
    fix: "Eine <meta name=\"description\"> mit einem klaren Satz von 50 bis 160 Zeichen einfügen.",
  },
  "description-short": {
    title: "Die Meta-Beschreibung ist kurz",
    why: "In Suchtreffern ist Platz für eine bessere Zusammenfassung.",
    fix: "50 bis 160 Zeichen schreiben: Angebot, Ort und ein Vorteil.",
  },
  "description-long": {
    title: "Die Meta-Beschreibung ist zu lang",
    why: "Suchmaschinen kürzen das Ende. Der nützliche Teil kann verschwinden.",
    fix: "Die Beschreibung unter 160 Zeichen halten.",
  },
  "viewport-missing": {
    title: "Kein Viewport-Tag fürs Telefon",
    why: "Telefone zeigen die Seite klein wie am Rechner. Text ist winzig, Knöpfe sind schwer zu treffen.",
    fix: "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> einfügen.",
  },
  "viewport-fixed": {
    title: "Der Viewport setzt die Breite nicht",
    why: "Ohne width=device-width behält die Seite am Telefon die Breite eines Rechners.",
    fix: "width=device-width, initial-scale=1 setzen.",
  },
  "lang-missing": {
    title: "Die Seitensprache fehlt",
    why: "Screenreader lesen deutschen Text vielleicht mit englischer Stimme. Suchmaschinen raten den Markt.",
    fix: "lang=\"de\" (oder Ihre Sprache) am <html>-Tag ergänzen.",
  },
  "images-no-alt": {
    title: "Bilder ohne Alt-Text",
    why: "Menschen, die die Bilder nicht sehen, und Suchmaschinen bekommen keine Beschreibung.",
    fix: "Kurzen Alt-Text für jedes Bild schreiben. Bei Schmuck: alt=\"\".",
  },
  "h1-missing": {
    title: "Keine Hauptüberschrift",
    why: "Besucher und Suchmaschinen sehen nicht auf einen Blick, worum es geht.",
    fix: "Eine <h1> einfügen, die die Seite in klaren Worten nennt.",
  },
  "h1-multiple": {
    title: "Mehrere Hauptüberschriften",
    why: "Mehrere h1 teilen die Seite in konkurrierende Themen.",
    fix: "Eine <h1> behalten, Abschnitte mit <h2> gliedern.",
  },
  "headings-skip": {
    title: "Überschriften springen eine Stufe",
    why: "Screenreader verlieren die Gliederung, wenn eine Überschrift von h2 auf h4 springt.",
    fix: "Überschriften der Reihe nach: h1, dann h2, dann h3.",
  },
  "needs-javascript": {
    title: "Die Seite braucht JavaScript für den Inhalt",
    why: "Manche Besucher und Suchmaschinen sehen eine fast leere Seite.",
    fix: "Den Haupttext und die Links ins HTML schreiben. JavaScript danach.",
  },
  "thin-content": {
    title: "Sehr wenig Text auf der Seite",
    why: "Suchmaschinen sehen eine dünne Seite. Besucher finden wenige Antworten.",
    fix: "Ein paar klare Absätze: Was bieten Sie, wo, und wie erreicht man Sie.",
  },
  "no-links": {
    title: "Keine Links auf der Seite",
    why: "Besucher kommen nicht zu Preisen, Kontakt oder anderen Seiten.",
    fix: "Klare Links zu den Seiten setzen, die Menschen brauchen.",
  },
  "inputs-no-label": {
    title: "Formularfelder ohne Label",
    why: "Niemand weiß, was einzutippen ist — auch Screenreader nicht.",
    fix: "Jedes Feld mit <label for> verbinden oder aria-label setzen.",
  },
  "html-large": {
    title: "Die Seite ist groß",
    why: "Viel HTML heißt längeres Laden, besonders im mobilen Netz.",
    fix: "HTML, CSS und Bilder verkleinern.",
  },
  "html-very-large": {
    title: "Die Seite ist sehr groß",
    why: "Die Datei bremst den ersten Aufbau auf dem Telefon.",
    fix: "Inhalte teilen und Bilder komprimieren.",
  },
};

const CHANGES_DE = {
  title: { what: "Neuer Seitentitel", why: "Er erscheint im Tab und in Suchtreffern und nennt die Seite in klaren Worten." },
  description: { what: "Neue Meta-Beschreibung", why: "Suchmaschinen zeigen diese Zeile unter dem Link. Menschen sehen vorher, was sie erwartet." },
  viewport: { what: "Ein Layout fürs Telefon", why: "Die Seite passt auf den Bildschirm. Niemand muss zoomen oder seitwärts scrollen." },
  lang: { what: "Die Seite nennt ihre Sprache", why: "Screenreader nutzen die richtige Stimme, Suchmaschinen kennen den Markt." },
  h1: { what: "Eine klare Hauptüberschrift", why: "Besucher sehen sofort, worum es geht. Die Seite hat ein Thema." },
  headings: { what: "Überschriften in klarer Reihenfolge", why: "Screenreader folgen der Gliederung ohne Sprünge." },
  alt: { what: "Alt-Text auf den Bildern", why: "Menschen, die die Bilder nicht sehen, hören, was sie zeigen." },
  labels: { what: "Labels an den Formularfeldern", why: "Jeder erkennt, was einzutragen ist — mit Screenreader oder Stimme." },
  scripts: { what: "Keine Skripte und keine Tracker", why: "Die neue Seite ist eine HTML-Datei mit eigenem CSS. Sie startet schnell und führt keinen Code aus." },
  model: { what: "Text mit einem Sprachmodell neu geschrieben", why: "Die Worte sind kürzer und leichter zu lesen. Die Bedeutung bleibt." },
  kept: { what: "Ihre Worte und Links bleiben", why: "Uplift ändert das Design. Es erfindet keine Angebote, Preise oder Öffnungszeiten." },
  contrast: { what: "Lesbarer Kontrast und 44-Pixel-Ziele", why: "Text ist bei Tageslicht lesbar. Jeder Link und Knopf ist mit dem Daumen gut zu treffen." },
};

const SUMMARIES_DE = [
  { min: 80, text: "Die Seite steht gut da. Ein paar kleine Schritte machen sie noch besser." },
  { min: 55, text: "Die Grundlage ist da. Die wichtigsten Punkte kosten nur eine Stunde." },
  { min: 0, text: "Ein Problem kostet gerade Besucher. Beheben Sie zuerst den obersten Punkt." },
];

let current = "en";

export function getLang() {
  return current;
}

export function t(key) {
  return DICT[current]?.[key] ?? DICT.en[key] ?? key;
}

/** Used by the tests: every UI key must exist in every language. */
export function hasKey(key) {
  return LANGS.every((lang) => typeof DICT[lang][key] === "string" && DICT[lang][key].length > 0);
}

function normalize(value) {
  const two = String(value || "").toLowerCase().slice(0, 2);
  return LANGS.includes(two) ? two : "en";
}

export function langFromLocation() {
  const param = new URLSearchParams(window.location.search).get("lang");
  if (param) return normalize(param);
  try {
    const stored = localStorage.getItem(STORE_KEY);
    if (stored) return normalize(stored);
  } catch {
    /* private mode */
  }
  const docLang = document.documentElement.getAttribute("lang");
  return normalize(docLang);
}

function applyAttributes(root) {
  for (const node of root.querySelectorAll("[data-i18n-attr]")) {
    for (const pair of node.getAttribute("data-i18n-attr").split(";")) {
      const [attr, key] = pair.split(":").map((part) => part && part.trim());
      if (attr && key) node.setAttribute(attr, t(key));
    }
  }
}

export function applyTranslations(root = document) {
  for (const node of root.querySelectorAll("[data-i18n]")) {
    node.textContent = t(node.getAttribute("data-i18n"));
  }
  for (const node of root.querySelectorAll("[data-i18n-html]")) {
    node.innerHTML = t(node.getAttribute("data-i18n-html"));
  }
  applyAttributes(root);
  document.documentElement.lang = current;
  const titleKey = root === document ? document.querySelector("meta[name='uplift-title']")?.getAttribute("content") : null;
  if (titleKey) document.title = t(titleKey);
  const meta = document.querySelector("meta[name='uplift-description']");
  if (meta) meta.setAttribute("content", t(meta.getAttribute("content")));
}

export function setLang(lang, options = {}) {
  const next = normalize(lang);
  if (next === current && !options.force) return current;
  current = next;
  try {
    localStorage.setItem(STORE_KEY, next);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  if (options.updateUrl !== false) {
    const url = new URL(window.location.href);
    url.searchParams.set("lang", next);
    window.history.replaceState(null, "", url);
  }
  applyTranslations(document);
  for (const button of document.querySelectorAll("[data-lang-switch]")) {
    const active = button.getAttribute("data-lang-switch") === next;
    button.setAttribute("aria-pressed", active ? "true" : "false");
  }
  document.dispatchEvent(new CustomEvent("uplift:lang", { detail: { lang: next } }));
  return next;
}

export function initLanguage() {
  current = langFromLocation();
  try {
    localStorage.setItem(STORE_KEY, current);
  } catch {
    /* private mode */
  }
  applyTranslations(document);
  for (const button of document.querySelectorAll("[data-lang-switch]")) {
    button.setAttribute("aria-pressed", button.getAttribute("data-lang-switch") === current ? "true" : "false");
    button.addEventListener("click", () => setLang(button.getAttribute("data-lang-switch")));
  }
  return current;
}

/** Translate one finding from the audit function. */
export function findingText(finding) {
  if (current === "en") return finding;
  const de = FINDINGS_DE[finding.id];
  return de ? { ...finding, ...de } : finding;
}

/** Translate one upgrade change. English text comes from the function. */
export function changeText(change) {
  if (current === "en") return change;
  const de = CHANGES_DE[change.id];
  return de ? { ...change, ...de } : change;
}

/** A short score summary in the active language. */
export function summaryText(data, lang = current) {
  const score = Number(data?.score) || 0;
  if (lang === "en") return data?.summary || "";
  return SUMMARIES_DE.find((entry) => score >= entry.min)?.text || "";
}

export function severityLabels(lang = current) {
  return [
    { key: "high", label: lang === "de" ? "Hoch — zuerst beheben" : "High — fix this first" },
    { key: "medium", label: lang === "de" ? "Mittel — danach" : "Medium — next" },
    { key: "low", label: lang === "de" ? "Niedrig — Feinschliff" : "Low — polish" },
  ];
}

export function dateLocale(lang = current) {
  return lang === "de" ? "de-DE" : "en-GB";
}

export function numberLocale(lang = current) {
  return lang === "de" ? "de-DE" : "en-GB";
}
