// Uplift — merge the owner copy into a demo's built-in copy.
// Pure functions: tests and the browser use the same mapping.
const MAP = {
  sommer: {
    tagline: "hero.lede",
    about: "story.p1",
    hours: ["hours.note", "foot.hours"],
    phone: "call",
    address: "map.addr",
  },
  meyer: {
    tagline: "hero.lede",
    about: "services.lede",
    hours: ["contact.hours"],
    phone: "foot.phone",
    address: "contact.address",
  },
  feld: {
    tagline: "hero.lede",
    about: "about.p1",
    hours: [],
    phone: "book.phone",
    address: "book.studio",
  },
};

export function mergeDemoCopy(baseCopy, saved, slug) {
  const map = MAP[slug] || MAP.sommer;
  const copy = {
    de: { ...(baseCopy?.de || {}) },
    en: { ...(baseCopy?.en || {}) },
  };
  const owner = { de: {}, en: {} };
  const items = { de: null, en: null };
  if (!saved || typeof saved !== "object") return { copy, owner, items };

  for (const lang of ["de", "en"]) {
    const source = saved[lang];
    if (!source || typeof source !== "object") continue;
    if (typeof source.tagline === "string" && source.tagline) copy[lang][map.tagline] = source.tagline;
    if (typeof source.about === "string" && source.about) copy[lang][map.about] = source.about;
    for (const key of map.hours || []) {
      if (typeof source.hours === "string" && source.hours) copy[lang][key] = source.hours;
    }
    if (typeof source.phone === "string" && source.phone) copy[lang][map.phone] = source.phone;
    if (typeof source.address === "string" && source.address) copy[lang][map.address] = source.address;
    owner[lang] = {
      name: typeof source.name === "string" ? source.name : "",
      hours: typeof source.hours === "string" ? source.hours : "",
      phone: typeof source.phone === "string" ? source.phone : "",
    };
    if (Array.isArray(source.items)) {
      items[lang] = source.items
        .map((item) => ({
          title: String(item?.title || ""),
          note: String(item?.note || ""),
          price: String(item?.price || ""),
        }))
        .filter((item) => item.title || item.note || item.price);
    }
  }
  return { copy, owner, items };
}

export function demoFromPath(pathname) {
  const parts = String(pathname || "").split("/").filter(Boolean);
  for (const part of parts) if (part === "sommer" || part === "meyer" || part === "feld") return part;
  return "";
}
