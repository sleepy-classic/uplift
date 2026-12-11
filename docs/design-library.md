# Design library

Research report for upgraded customer sites. Two parts of answers:
a general pattern library, and a checklist for each customer industry.

Owner's rule: **take what works, do not copy.** We build our own version of
each pattern. We add nothing about a customer's business that the customer did
not confirm.

---

## 0. How this was made, and what it cannot tell you

**Read for the general library:** awwwards.com/websites/ and godly.website (to
find current award-winning work), then these real pages in full:
stripe.com, linear.app, linear.app/pricing, basecamp.com/pricing,
cal.com/pricing, figma.com/pricing, apple.com/iphone, wise.com, cal.com,
mercury.com, schoene-zaehne-berlin.de, and the two rule sets in
design-system.service.gov.uk/patterns/question-pages/ and
baymard.com/blog/checkout-flow-average-form-fields (Baymard, 2024 benchmark).

**Read for the industry lists:** 46 live German and Austrian business sites,
counted in section 2. Every URL is listed. The counts ("9/9") come from those
pages only.

**Rules used from our own design skills:**
- `impeccable`: the craft floor (hierarchy, spacing rhythm, copy, states).
- `apple-design`: size-specific tracking and leading, one purposeful motion,
  reduced-motion fallback, translucent bars.
- `web-design-guidelines`: labels on inputs, visible focus, real `<button>` and
  `<a>`, `tel:` and `mailto:` links, no `transition: all`, `text-wrap: balance`.

**What I could not check, stated once here:**
- I read page text, not rendered pixels. I could not measure the exact spacing,
  font sizes or contrast of the example sites.
- **No conversion numbers exist for any pattern below.** "Works" here means
  "many good sites do it and the reason holds up", not "we measured a lift".
  There is no made-up data in this file.
- A "sticky" bar or header: the page text shows the elements, not whether they
  stick. Where it matters, the item says "position not confirmed".

---

## 1. General design library — 32 patterns

Format: **what it is** / why it works / one real example.

### First screen

**1. The first headline says what the business is and where it is.**
What: one H1 with the service plus the place, not a slogan.
Why: a visitor from search wants to know in one second that this is the right
kind of business near them.
Example: https://schoene-zaehne-berlin.de/ — "Ihr Zahnarzt in Berlin Mitte –
direkt an der Friedrichstraße".

**2. A product hero uses three or four words.**
What: short claim, big type, no paragraph.
Why: the claim is read at a glance; the detail comes in the subhead or below.
Example: https://www.apple.com/iphone/ — "Hello, hello." / "Pro further."

**3. Two actions in the first screen: the main one and the careful one.**
What: primary button (do the thing now) and secondary (learn more / talk).
Why: the ready visitor converts at once; the unsure visitor is not pushed away.
Example: https://www.apple.com/iphone/ — "Buy" and "Learn more" on each model card.

**4. Show the product, place or result inside the first screen.**
What: a real screenshot, dashboard, room or result — not a stock photo of
people shaking hands.
Why: it answers "what will I get" before the visitor has to scroll.
Example: https://stripe.com/ — a working "Rocket Rides" demo dashboard sits in
the hero.

**5. One line of proof directly under the hero.**
What: a number or a rating, with its source: customers, years, reviews.
Why: it raises trust at the moment of doubt, and it takes one line.
Example: https://linear.app/ — "Powering more than 50,000 companies".
Local version: https://schoene-zaehne-berlin.de/ — "35+ Jahre Erfahrung",
"4,8 Sterne bei Google", "jameda-Note 1,4".

**6. Reach the price or the form with one action from the first screen.**
What: the hero action leads straight to the price page, the booking or the
contact form.
Why: every extra page loses people; the visitor arrived with a task.
Example: https://cal.com/ — the hero offers sign up, sales and pricing links.

### Page structure

**7. Sections follow one fixed order.**
What: what it is → how it works → proof → price → questions → last call.
Why: the visitor's doubts come in that order, so the page answers them in order.
Example: https://stripe.com/ — Modular solutions → Payments/Billing/Connect →
Global scale (numbers) → Built for growth → developers → "Ready to get started?".

**8. Every section repeats one block shape: heading, one sentence, one link.**
What: a small, identical unit for each topic.
Why: the page can grow without becoming a wall of text; scanning stays easy.
Example: https://stripe.com/ — "Payments / Accept and optimize payments,
globally / Start with Payments", repeated for each product.

**9. Each section ends with a next step.**
What: the same one or two buttons again at the end of a block.
Why: a visitor who is convinced halfway must not scroll back up.
Example: https://mercury.com/ — "Open account" / "Contact sales" after several
sections and again in the footer block.

**10. Small navigation, specific names, one booking button.**
What: five or six items plus one highlighted action.
Why: specific labels ("Leistungen", "Team", "Kontakt") predict the content;
fewer items means fewer wrong clicks.
Example: https://schoene-zaehne-berlin.de/ — Praxis, Leistungen, Zweitmeinung,
Fachartikel, Kontakt, plus "TERMIN VEREINBAREN".

**11. A question block at the bottom, in the customer's words.**
What: six to ten real questions, each answered in two or three sentences.
Why: it removes the last doubts, and those questions are what people also type
into search.
Example: https://cal.com/ — a long FAQ (what it is, what it costs, what is
included) below pricing.

### Type and spacing

**12. Two type roles only: display and body.**
What: a large display size for headings and one body size; hierarchy from
weight, not from many sizes.
Why: fewer sizes read as one system, and the eye finds the heading fast.
Rule source: `apple-design` (build hierarchy from weight + size + leading as a
set). Example: https://www.apple.com/iphone/ — section headings and one body
size, nothing between.

**13. Big display text gets tighter tracking and tighter leading.**
What: negative letter-spacing and line-height near 1.05 on large headings;
body at normal spacing and about 1.5 leading.
Why: large letters look too far apart and too airy with body settings.
Rule source: `apple-design` — `font-size: clamp(2rem, 5vw, 4rem);
line-height: 1.05; letter-spacing: -0.02em`. Example: https://www.apple.com/iphone/.

**14. Long text sits in a narrow column, not across the page.**
What: body copy in about two thirds of the width.
Why: shorter lines are easier to track back to the next line.
Example: https://design-system.service.gov.uk/patterns/question-pages/ — the
pattern uses `govuk-grid-column-two-thirds` for the question and the help text.

**15. Spacing groups related items and separates sections.**
What: small gaps inside a group, clearly bigger gaps between blocks.
Why: proximity is what tells the visitor which things belong together.
Rule source: `apple-design` ("proximity implies relationship"); `impeccable`
(spacing rhythm). Example: https://mercury.com/ — feature rows with one heading,
one sentence, one link, then a large break before the next topic.

**16. Numbers are set in a form that lines up.**
What: tabular numbers for prices, fees and tables.
Why: columns of figures that do not line up are hard to compare.
Rule source: `web-design-guidelines` (`font-variant-numeric: tabular-nums`).
Example: https://wise.com/ — the send-money box shows amount, rate and
"Total fees 5.47 USD" as a stacked set of figures.

**17. One sentence per block.**
What: a card or feature block holds a heading and one sentence, and a link if
there is more.
Why: people scan; the second sentence is usually not read, and it hides the point.
Example: https://wise.com/ — "Lock in exactly what your recipient will get for
up to 24 hours. If the rate drops, you won't lose out."

### Price

**18. A price is a number, a unit, and what it includes.**
What: "$12 per user/month", "billed yearly", plus three or four included items.
Why: a number without its unit cannot be judged, and people look for the catch.
Example: https://cal.com/pricing — "$12 per user/month (billed yearly; $16
billed monthly)".

**19. Where the work varies, show "from" prices with the reason.**
What: "ab 60 €" plus the shortest condition, or a small price table by length.
Why: a fixed number would be a promise we cannot keep; a range still answers
the question.
Examples: https://i-love-hair.com/ — "Föhnen 35 €", "colour ab 60 €";
https://praxisinnenstadt.at/ — Physio "30 min 70 € / 45 min 100 € / 60 min 120 €".

**20. Say which option you recommend, in words.**
What: a plain label on one plan, not only a coloured border.
Why: the visitor does not have to compare four columns to choose.
Example: https://basecamp.com/pricing — "Pro – Not sure? Start here" and
"Pro Plus – The sweet spot".
Note: linear.app/pricing, cal.com/pricing and figma.com/pricing show no
"recommended" label in their page text — the emphasis is only visual, so treat
that as not confirmed.

**21. A full comparison table below the plan cards.**
What: every feature, one row, a yes/no or value per plan.
Why: the person who wants detail gets it without leaving the page.
Example: https://www.figma.com/pricing/ — "Compare all features", and
https://linear.app/pricing — a long feature table under the four cards.

**22. A shop price block keeps five facts together.**
What: price with VAT note, shipping line, delivery time, variant choice,
add-to-cart button — all in one column, in that order.
Why: those are exactly the questions asked before a basket; splitting them adds
steps.
Examples: https://majanashop.de/products/cashmere-longsleeve-basic — "Normaler
Preis €29,90 EUR", "Inkl. Steuern. Versand wird beim Checkout berechnet",
"Sofort lieferbar – In 1-2 Tagen", colour and size, then "In den Warenkorb
legen"; https://diekleinendinge.shop/products/anhanger-glasblume — free shipping
from 60 €, "In 2-4 Werktagen", four trust badges above the price.

### Forms

**23. Ask for the minimum. Eight fields is enough for a checkout.**
What: one name field, no second address line by default, no coupon field in
view, no account before the order.
Why: Baymard's 2024 benchmark found the average checkout has 11.3 fields while
most sites need only 8, and that 18% of users have abandoned because checkout
was too complex.
Source: https://baymard.com/blog/checkout-flow-average-form-fields

**24. A longer form asks one question per page.**
What: one question, a "Continue" button, a "Back" link.
Why: a single question is easy to answer and easy to correct.
Source and example: https://design-system.service.gov.uk/patterns/question-pages/

**25. Mark the optional fields, never the required ones.**
What: "(optional)" in the label; no asterisks.
Why: most fields are required, so marking every one of them is noise.
Source: https://design-system.service.gov.uk/patterns/question-pages/ — "Never
mark mandatory fields with asterisks."

**26. A contact form asks for the job, and takes a photo.**
What: name, one contact way, a service dropdown, a message, and an optional
photo upload.
Why: the trade needs to see the problem to answer with a price; a dropdown sorts
the request before the first call.
Examples: https://reuterdach.de/ — "Reparaturanfrage" with description and photo
upload; https://www.gh-shk.de/ — form with Anliegen dropdown and photo upload
(max 5) plus WhatsApp.

**27. Where a booking tool exists, show real slots, not a form.**
What: an embedded calendar with free times, or a clear button to the tool.
Why: "we will call you back" is a wait; a visible slot is a decision.
Examples: https://cal.com/ (the product itself is the demo);
https://schoene-zaehne-berlin.de/terminvereinbarung/ — "Online-Termin buchen"
from the header, hero and contact block.

### Photos

**28. Real photos of the place and the people, one face per person.**
What: the practice, the workshop, the room; each team member with a portrait and
one line of role.
Why: for local services the photo is the closest thing to a visit; stock photos
signal "we did not bother".
Examples: https://schoene-zaehne-berlin.de/ — each dentist has an own profile
page with role and focus; https://reuterdach.de/ — portrait of the
Dachdeckermeister plus a team photo.
Note: photo *counts* were not confirmable from page text on most sites.

**29. A before/after slider for visible work.**
What: one drag handle between two photos of the same place.
Why: it proves the result in one gesture, and it needs no text.
Examples: https://rucker-elektro.de/ — three case studies with before/after
sliders; https://reuterdach.de/ — before/after slider.

### Phone and the local block

**30. Every phone number is a tap, and on a phone the actions stay in reach.**
What: `tel:` links everywhere, plus a small repeated set of actions — book,
call, write — kept at the bottom of the screen.
Why: over half of local visits come from a phone, where typing a number is the
slowest possible step (NN/g: average mobile session is 72 seconds against 150
on desktop).
Sources: https://www.nngroup.com/articles/mobile-ux/ ;
https://schoene-zaehne-berlin.de/ — "Termin / Anrufen / E-Mail / WhatsApp" as a
link set after the content, with `tel:+4930206138690`.
Position (does it stick?) not confirmed from page text.

**31. Hours, address and route in one block.**
What: a short table of opening hours, the street address, and a "Route planen"
link — next to each other.
Why: these three questions are always asked together, and a route link beats a
map that needs a second click.
Example: https://schoene-zaehne-berlin.de/ — "Öffnungszeiten und Standort",
Mo–Do 08.00–20.00, Fr 08.00–18.00, Friedrichstr. 186, "Route planen".

**32. Reviews shown as score + count + source, with two quoted sentences.**
What: "4,7 · 1.260 Google reviews", then real quotes with a first name.
Why: a bare star row is not checkable; the source and the count make it
verifiable, and quotes carry the tone.
Examples: https://www.kymata.de/ — "Google 4,7 / 1.260 Bewertungen" and TheFork
9,5/10; https://www.spreekrone.de/ — "184 Bewertungen"; https://mercury.com/ —
quotes with name and company.

### Motion and finish (rules, no pattern number)

- One purposeful motion per page. Springs for anything the finger can grab;
  `transform` and `opacity` only. Source: `apple-design`.
- Honor `prefers-reduced-motion`: replace movement with a short cross-fade.
  Source: `apple-design`, `web-design-guidelines`.
- Translucent header with `backdrop-filter`, content scrolling under it — not an
  opaque strip that eats the screen. Source: `apple-design`.
- Visible focus ring on every control, real `<button>` for actions and `<a>` for
  navigation, label on every input. Source: `web-design-guidelines`.
- Motion on a customer site must not delay the call button or the price.

---

## 2. Industry checklists

Each list is "what almost every good site of this kind has", from the pages
named. Counts are out of the sites I read for that industry. "n/c" = could not
confirm.

### 2.1 Dentist (Zahnarzt)

**Checked: 9 practices.**
https://www.zzb.de/ · https://schoene-zaehne-berlin.de/ ·
https://www.spreekrone.de/ · https://www.berliner-zahnarzt.de/ ·
https://zahnarztehingen.de/ · https://www.zahnarzt-melchert.de/ ·
https://doc-hey.de/ · https://mohr-smile.de/ · https://philharmoniepraxis.de/

Checklist:
- [ ] Services with plain treatment names, no Latin-only labels — 9/9
- [ ] Team section, named people with a role — 9/9
- [ ] Opening hours with concrete times (not "nach Vereinbarung") — 8/9
- [ ] Impressum and Datenschutz in the footer — 7–8/9 (Impressum not visible on
      doc-hey.de, link n/c on schoene-zaehne-berlin.de)
- [ ] Online appointment booking — 6/9 (Doctolib, Dr. Flex, Dampsoft, own tool)
- [ ] Anfahrt: map embed or route link — 6/9
- [ ] Question block (FAQ) — 4/9
- [ ] Reviews with a score — 3/9
- [ ] Emergency / Notdienst number, with its real hours — 3/9
- [ ] Note on Kasse vs Privat, or a price note — 1/9 (only spreekrone.de answers
      "Behandeln Sie auch Kassenpatienten?")
- [ ] Language switcher — 1/9
- [ ] Team photos — n/c from page text on most sites; each dentist has an own
      profile page on schoene-zaehne-berlin.de

### 2.2 Restaurant and bakery

**Checked: 9 sites — 5 restaurants, 4 bakeries.**
https://mayrestaurant.de/ · https://restaurant-elsa.de/ ·
https://alibey-restaurant.de/ · https://www.kymata.de/ ·
https://waldwirtschaft.de/ · https://cafekustermann.de/ ·
https://herrmax.de/ · https://www.konditorei-lindtner.de/ ·
https://www.backparadies-hornung.de/

Checklist:
- [ ] Street address — 9/9
- [ ] Opening hours — 9/9
- [ ] Phone number on the page — 9/9
- [ ] Story / about section — 9/9
- [ ] Impressum and Datenschutz — 9/9 (Lindtner's footer labels point to the
      wrong pages)
- [ ] Menu or product range online, in any format — 8/9
- [ ] Instagram link — 7/9
- [ ] Food or product photos — 7/9
- [ ] Phone as a `tel:` link — 6/9
- [ ] Online reservation or table request — 6/9
- [ ] Menu as HTML with prices (not a PDF only) — 4/9
- [ ] Menu as PDF — 2/9
- [ ] Address with a map link or embed — 3/9
- [ ] Allergen note — 2/9; no site had a full allergen list
- [ ] Published reviews or rating — 2/9
- [ ] Bakery only: cake order form or cake shop with options — 2/9
      (cafekustermann.de configurator with prices and an image upload;
      herrmax.de shop with sizes and prices)
- Watch: conflicting hours between pages — mayrestaurant.de, alibey-restaurant.de.

### 2.3 Handwerk (trades)

**Checked: 8 businesses.**
https://rucker-elektro.de/ · https://www.goehring-elektrotechnik.de/ ·
https://www.mackens-sohn.de/ · https://www.gh-shk.de/ · https://reuterdach.de/ ·
https://schreinerei-geling.de/ · https://www.maler-sammer.de/ ·
https://malerinmuenchen.de/

Checklist:
- [ ] Services, each with its own short page — 8/8
- [ ] Contact / Anfrage form with a service dropdown — 8/8
- [ ] "Meisterbetrieb" badge (plus Innung where true) — 8/8
- [ ] Photo upload in the form — 3/8
- [ ] A genuine round-the-clock emergency number — 2/8 (reuterdach.de "24/7",
      mackens-sohn.de "365 Tage bis 22 Uhr"); most "Notdienst" labels mean
      office hours only
- [ ] Online scheduling or a configurator — 2/8
- [ ] Reference projects, 3–6 case studies — most; before/after slider 2/8
- [ ] Service area as named towns, often with one page per town — most
      (malerinmuenchen.de ~24 town pages; goehring-elektrotechnik.de 15)
- [ ] Testimonials with a Google score and count — 5/8
- [ ] Jobs / Ausbildung section — 2/8 explicit
- [ ] Map embed — 1/8 (reuterdach.de interactive service-area map); route links
      elsewhere

### 2.4 Friseur (hairdresser)

**Checked: 4 salons.**
https://i-love-hair.com/ · https://friseure-mit-zeit.de/ ·
https://cut-and-more.de/ · https://alsterschnitt.de/

Checklist:
- [ ] Price list with real numbers and VAT note — 4/4
- [ ] Team with the owner and a role — 4/4
- [ ] Opening hours — 4/4
- [ ] Photo gallery or Instagram embed — 4/4
- [ ] Online booking — 3/4 (friseure-mit-zeit.de is phone-only on purpose)
- [ ] Cancellation rule, and a deposit where services need it — 2/4
- [ ] A "walk in without an appointment" note — 0/4; every site pushes bookings
- [ ] Portfolio work per stylist — n/c on all four

### 2.5 Shop

**Checked: 6 German shops, plus 4 pricing pages.**
Shops: https://diekleinendinge.shop/products/anhanger-glasblume ·
https://2jays.de/products/jeans-linn-straight-leg ·
https://majanashop.de/products/cashmere-longsleeve-basic ·
https://iwearonline.de/products/cord-skort-black ·
https://shop.treibhaus-doebeln.de/produkt/blaumann-solishirt-designed-by-sirom-unisex-longsleeve-beige/ ·
https://creative-depot.de/eigenprodukte/cut-emboss-folder-faehnchen-weihnachten-ii-11-x-15-5-cm
Pricing: https://linear.app/pricing · https://basecamp.com/pricing ·
https://cal.com/pricing · https://www.figma.com/pricing/

Checklist:
- [ ] VAT sentence next to the price — 6/6
- [ ] Shipping line ("zzgl. Versandkosten" or "wird beim Checkout berechnet") — 6/6
- [ ] Delivery time in days — 5/6
- [ ] Variant or size selector, with sold-out marked per variant — 6/6 where
      variants exist
- [ ] Add-to-cart directly below the selector, with a quantity stepper — 6/6
- [ ] Cross-sell row on product or cart page — 5/6
- [ ] Review widget with a score — 2/6
- [ ] Payment-method icons in the footer — 2/6 confirmed (icons are images, so
      the brands are n/c)
- [ ] Returns and Widerruf note — footer link on all; a plain returns sentence on 2
- [ ] Trust badges near the price (handmade, guarantee, free shipping) — 2/6
Not confirmed: cart pages render empty for a reader, so what a *filled* cart
shows was not checked on creative-depot.de (HTTP 403) and treibhaus-doebeln.de.

**Pricing pages, all 4:** four tiers (free → low → mid → custom); "Contact sales"
as the top-tier action; price with a qualifier (per user/month, billed yearly);
a long feature-comparison table; an FAQ; a customer or logo wall.

### 2.6 Physiotherapie

**Checked: 4 practices.**
https://www.go4physio.at/ · https://coreimpuls.de/ · https://mediphysio.at/ ·
https://praxisinnenstadt.at/

Checklist:
- [ ] Services list — 4/4
- [ ] Team with named therapists and qualifications — 4/4
- [ ] Kasse / privat / Selbstzahler explained — 4/4
- [ ] Note on the doctor's Verordnung (how many units, deadline, approval) — 3/4
- [ ] Prices published — 3/4 (coreimpuls.de: n/c)
- [ ] Online booking with a real calendar — 3/4 (praxisinnenstadt.at uses a
      request form; live availability n/c)
- [ ] First-appointment instructions (what to bring) — 3/4
- [ ] 24-hour cancellation rule — 3/4
- [ ] Reviews with a Google score — 2/4
- Note: coreimpuls.de's own contact form states on the page that it is not
  connected to a server — a real risk to check on any site we build.

### 2.7 Lawyer (Rechtsanwalt)

**Checked: 4 firms.**
https://www.teamanwaelte.at/ · https://rechtsanwalt-wien.com/ ·
https://www.lawandbeyond.at/ · https://ra-nagler.at/

Checklist:
- [ ] Rechtsgebiete as a short list, each with its own page — 4/4
- [ ] Team with names and roles — 4/4
- [ ] Direct contact: form or phone — 4/4
- [ ] Google rating with a count — 3/4, plus named quotes on the same 3
- [ ] Languages listed — 3/4 (teamanwaelte.at 7 languages, ra-nagler.at 5,
      lawandbeyond.at DE/EN); rechtsanwalt-wien.com German only
- [ ] Address with a route or map link — 3/4
- [ ] First-consultation price published — 2/4 (rechtsanwalt-wien.com 400 €/h;
      lawandbeyond.at 240 €/30 min, 360 €/60 min)
- [ ] Cost framework named without a figure (RATG/AHK, Honorarvereinbarung) — 2/4
- [ ] Rechtsschutzversicherung asked in the form — 1/4
- [ ] Lawyer portraits — n/c for every person on every site

### 2.8 Hotel

**Checked: 4 hotels.**
https://www.hotelperschler.at/ · https://www.karntnerhof.com/ ·
https://www.hotelbergwirt.at/ · https://www.plainbruecke.at/

Checklist:
- [ ] Room list with size and features — 4/4
- [ ] Room prices — 3/4 (hotelbergwirt.at: prices only in the booking engine)
- [ ] Booking engine or a dated room request — 3/4 engines, 1/4 request form
- [ ] Room features in detail (beds, bath, air conditioning, WLAN, parking) — 4/4
- [ ] Location with distances and transport — 4/4
- [ ] Breakfast: what, when, whether it is included — 3/4 (plainbruecke.at has
      no breakfast, and says so)
- [ ] Direct-booking advantage, with a number or a promise — 3/4
      (hotelperschler.at: "Booking.com ab 144,– / bei uns direkt ab 134,–")
- [ ] Guest reviews — 2/4 (hotelperschler.at quotes Booking scores)
- [ ] Cancellation terms on the site — 1/4 (plainbruecke.at: 3 days before
      arrival); the others only link their AGB
Not confirmed: the date pickers inside the booking engines were not opened, so
live availability is unchecked.

---

## 3. How to use these answers — the customer questions

Six questions per industry, no more. Five have fixed answers. **One is a free
text box.** Ask them before we design, not during.

### The rule, for every industry

1. **Add only what the customer says yes to.** No service, no certificate, no
   number, no opening hour and no review on the site without a yes or a text
   from the customer.
2. **Never invent a fact about the business.** If the customer does not answer,
   leave the block out. Do not fill the gap.
3. **Use the industry checklist as a question list, not as a content list.** A
   ticked item means "the customer confirmed this"; an unticked item is left out.
4. **Numbers need a source and a date.** A review score is quoted with platform
   and count, and only if the customer agrees to it now. A price gets "Stand:
   <month year>" or no price at all.
5. **What we may always write from the checklist:** labels (Leistungen, Team,
   Kontakt, Öffnungszeiten) and the plain descriptions the customer gave us.
6. **Mark unknowns as unknowns.** If something is unclear, it does not go on the
   page. "Not stated" is better than a guess.

### Dentist

1. Do you take new patients? [Yes / No]
2. Which treatments do you offer? [multi-select from a list we show]
3. Do you have an online booking tool? [Doctolib / another tool / no]
4. Shall we show a Kasse/Privat note? [Kasse only / Privat only / both]
5. Do you have an emergency number we may show, and in which hours? [Yes, with
   hours / No]
6. **Free text: what should a new patient know before the first visit?**

### Restaurant and bakery

1. Do you take reservations? [Online tool / phone only / no reservations]
2. How shall the menu appear? [HTML page with prices / PDF / both / not yet]
3. Do you take cake or platter orders? [Yes / No]
4. Which diets and allergens must the site mention? [multi-select: vegan,
   vegetarian, gluten-free, nuts, none]
5. Which branch, hours and phone number shall we show? [list we confirm back]
6. **Free text: what do guests praise most, in their words?**

### Handwerk

1. Which services do you offer? [multi-select from a list we show]
2. Do you have an emergency line to publish, and in which hours? [24/7 / limited
   hours / none]
3. Do you have photos of your own finished work? [Yes / No]
4. Do you give a fixed price or a Kostenvoranschlag? [Festpreis / Voranschlag /
   price on site visit]
5. Which towns do you serve? [list we confirm back]
6. **Free text: which questions do customers ask on the phone most?**

### Friseur

1. Shall we publish prices? [All prices / "ab" prices only / no prices]
2. How do customers book? [Online tool / phone only / walk-in only]
3. May we show the team with photos? [Yes, with consent / names only / no team
   page]
4. Do you take walk-ins without an appointment? [Yes / No]
5. Shall we show your cancellation or deposit rule? [Yes / No]
6. **Free text: what makes your salon different, in your words?**

### Shop

1. Do you already have a shop, and which system? [Shopify / Shopware / Woo /
   other / not yet]
2. What does shipping cost, and from which order value is it free? [numbers +
   currency]
3. What delivery time may we state? [number of working days]
4. What return window do you give? [14 days / 30 days / other]
5. Which payment methods do you accept? [multi-select]
6. **Free text: which product questions come up most before an order?**

### Physiotherapie

1. Do you treat Kasse patients, private patients, or both? [Kasse / privat /
   both]
2. Shall we explain the doctor's Verordnung? [Yes, with my details / No]
3. Shall we publish prices? [All / "ab" prices / no prices]
4. Do you have online booking with live slots? [Yes, tool name / request form /
   phone only]
5. Shall we add a first-appointment note? [Yes / No]
6. **Free text: what should a patient bring or know for the first appointment?**

### Lawyer

1. Which areas of law do you work in? [multi-select from a list we show]
2. Shall we publish a first-consultation price? [Yes, amount / hourly rate only /
   no price]
3. Do you ask about Rechtsschutzversicherung in the contact form? [Yes / No]
4. Which languages do you advise in? [multi-select]
5. May we show the team with photos? [Yes, with consent / names only / no team
   page]
6. **Free text: what do clients ask most before the first meeting?**

### Hotel

1. Shall we show room prices on the site? [Yes, "ab" prices / no, engine only]
2. How do guests book? [Our engine / booking request / phone]
3. Which direct-booking advantage may we state? [exact wording from customer /
   none]
4. Is breakfast included? [Included / optional, price per person / none]
5. Which cancellation terms may we show on the site? [text from customer / link
   to AGB only]
6. **Free text: what should a first-time guest know about the house?**

---

## 4. Open items

- Sticky vs static header and call bar: not confirmed on any example (page text
  only).
- No pattern in this file has a measured effect. If the owner wants proof, we
  measure our own builds: call taps, booking starts, form completions.
- Photo counts and payment-logo brands are image data and stayed unconfirmed.
- The dentist "Privat/Kasse" note is rare (1/9), so it is an open decision for
  the owner, not an industry standard.
