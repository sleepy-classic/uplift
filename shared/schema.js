// Uplift — structured data for generated customer pages.
// One LocalBusiness block on the home page only, built from facts the visitor
// can see on the page. No ratings, reviews, FAQPage or HowTo.

function schemaText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

/**
 * Turn a visible address string into a PostalAddress with only the parts shown.
 * e.g. "Lindenstraße 14, 04105 Leipzig" -> streetAddress, postalCode, addressLocality.
 * @returns {object|null}
 */
export function postalAddress(value) {
  const text = schemaText(value);
  if (!text) return null;
  let streetAddress = "";
  let postalCode = "";
  let addressLocality = "";

  const inline = text.match(/^(.+?\s+\d+[a-zA-Z]?)\s+(\d{4,5})\s+(.+)$/);
  if (inline && !text.includes(",")) {
    streetAddress = schemaText(inline[1]);
    postalCode = inline[2];
    addressLocality = schemaText(inline[3]);
  } else {
    for (const raw of text.split(/\s*,\s*/)) {
      const part = schemaText(raw);
      if (!part) continue;
      if (!postalCode) {
        const postalFirst = part.match(/^(\d{4,5})\s+(.+)$/);
        if (postalFirst) {
          postalCode = postalFirst[1];
          addressLocality = schemaText(postalFirst[2]);
          continue;
        }
        const postcodeOnly = part.match(/^(\d{4,5})$/);
        if (postcodeOnly) {
          postalCode = postcodeOnly[1];
          continue;
        }
        const uk = part.match(/^(.+?)\s+([A-Z]{1,2}\d{1,2}[A-Z]?\s?\d[A-Z]{2})$/i);
        if (uk) {
          addressLocality = schemaText(uk[1]);
          postalCode = uk[2].toUpperCase();
          continue;
        }
        const trailing = part.match(/^(.+?)\s+(\d{4,5})$/);
        if (trailing && !/\d/.test(trailing[1])) {
          addressLocality = addressLocality ? `${addressLocality}, ${schemaText(trailing[1])}` : schemaText(trailing[1]);
          postalCode = trailing[2];
          continue;
        }
      }
      if (!streetAddress && /\d/.test(part)) streetAddress = part;
      else if (!addressLocality) addressLocality = part;
      else if (!streetAddress) streetAddress = part;
    }
  }

  if (!streetAddress && !postalCode) return null;
  const out = { "@type": "PostalAddress" };
  if (streetAddress) out.streetAddress = streetAddress;
  if (postalCode) out.postalCode = postalCode;
  if (addressLocality) out.addressLocality = addressLocality;
  return out;
}

function normaliseHours(value) {
  const lines = (Array.isArray(value) ? value : [value])
    .map(schemaText)
    .filter(Boolean)
    .map((line) => line.replace(/[–—−]/g, "-").replace(/\s*-\s*/g, "-").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (!lines.length) return "";
  return lines.length === 1 ? lines[0] : lines;
}

/** JSON that is safe inside a <script> element: no raw closing tag, quotes stay escaped. */
export function scriptJson(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * The single LocalBusiness JSON-LD script for a generated home page.
 * Key order is fixed so output is deterministic.
 */
export function localBusinessJsonLd({ name, address, telephone, openingHours, url } = {}) {
  const cleanName = schemaText(name);
  if (!cleanName) return "";
  const data = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: cleanName,
  };
  const addr = typeof address === "object" && address ? postalAddressFromObject(address) : postalAddress(address);
  if (addr) data.address = addr;
  const phone = schemaText(telephone);
  if (phone) data.telephone = phone;
  const hours = normaliseHours(openingHours);
  if (hours) data.openingHours = hours;
  const link = schemaText(url);
  if (/^https?:\/\//i.test(link)) data.url = link;
  return `<script type="application/ld+json">${scriptJson(data)}</script>`;
}

function postalAddressFromObject(address) {
  const out = { "@type": "PostalAddress" };
  const street = schemaText(address.streetAddress);
  const postal = schemaText(address.postalCode);
  const locality = schemaText(address.addressLocality);
  if (street) out.streetAddress = street;
  if (postal) out.postalCode = postal;
  if (locality) out.addressLocality = locality;
  return Object.keys(out).length > 1 ? out : null;
}
