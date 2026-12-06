import * as Astronomy from "astronomy-engine";

export const LIBRARY_INFO = {
  name: "astronomy-engine",
  version: "2.1.19",
  license: "MIT",
  url: "https://github.com/cosinekitty/astronomy",
  notes: [
    "Planetary and lunar positions use VSOP87 / ELP2000-82B geocentric apparent ecliptic coordinates via astronomy-engine (MIT).",
    "Rahu and Ketu use the astronomical Mean Lunar Node formula rather than osculating True Node.",
    "Divisional charts (D2–D60) follow Brihat Parashara Hora Shastra (BPHS) definitions; higher divisions are highly sensitive to birth-time accuracy.",
    "Ashtakavarga uses standard Parashari Bhinnashtakavarga benefic-offset tables across the 7 classical planets and Lagna.",
    "Traditional Tamil Panchang and standard planetary Hora timings are anchored to computed local Sunrise and Sunset.",
  ],
};

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
export const norm360 = (deg) => ((deg % 360) + 360) % 360;

export const AYANAMSA_MODES = {
  lahiri: { id: "lahiri", offset2000: 23.85472, ratePerCentury: 1.39697 },
  kp: { id: "kp", offset2000: 23.75472, ratePerCentury: 1.39697 },
  raman: { id: "raman", offset2000: 22.41667, ratePerCentury: 1.39697 },
  tropical: { id: "tropical", offset2000: 0, ratePerCentury: 0 },
};

export function getAyanamsa(dateObj, mode = "lahiri") {
  const cfg = AYANAMSA_MODES[mode] || AYANAMSA_MODES.lahiri;
  if (cfg.id === "tropical") return 0;
  const jd = dateObj.getTime() / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525.0;
  return cfg.offset2000 + cfg.ratePerCentury * T;
}

export function formatDegMinSec(degInSign) {
  const d = Math.floor(degInSign);
  const mFloat = (degInSign - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60);
  return `${String(d).padStart(2, "0")}° ${String(m).padStart(2, "0")}′ ${String(s === 60 ? 59 : s).padStart(2, "0")}″`;
}

export function parseDateString(dobStr) {
  const text = String(dobStr || "").trim();
  let day, month, year;
  let m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (m) {
    day = Number(m[1]);
    month = Number(m[2]);
    year = Number(m[3]);
  } else {
    m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!m) return null;
    year = Number(m[1]);
    month = Number(m[2]);
    day = Number(m[3]);
  }
  if (year < 1800 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return {
    year,
    month,
    day,
    formatted: `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`,
    iso: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  };
}

export function parseTimeString(timeStr) {
  const text = String(timeStr || "").trim();
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  const second = m[3] ? Number(m[3]) : 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null;
  }
  return {
    hour,
    minute,
    second,
    formatted: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`,
  };
}

export function localPartsToUtcDate({ year, month, day }, { hour, minute, second }, tzHours) {
  const utcMs =
    Date.UTC(year, month - 1, day, hour, minute, second) - (Number(tzHours) || 0) * 3600000;
  return new Date(utcMs);
}

export function formatUtcInTz(utcDate, tzHours) {
  if (!utcDate || Number.isNaN(utcDate.getTime())) return null;
  const shifted = new Date(utcDate.getTime() + (Number(tzHours) || 0) * 3600000);
  const hh = shifted.getUTCHours();
  const mm = shifted.getUTCMinutes();
  const ampm = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return {
    iso: shifted.toISOString().slice(0, 19),
    time24: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`,
    time12: `${String(h12).padStart(2, "0")}:${String(mm).padStart(2, "0")} ${ampm}`,
    date: `${String(shifted.getUTCDate()).padStart(2, "0")}/${String(shifted.getUTCMonth() + 1).padStart(2, "0")}/${shifted.getUTCFullYear()}`,
    utcMs: utcDate.getTime(),
  };
}

const PLANET_BODIES = [
  { code: "Su", id: "sun", body: Astronomy.Body.Sun },
  { code: "Mo", id: "moon", body: Astronomy.Body.Moon },
  { code: "Ma", id: "mars", body: Astronomy.Body.Mars },
  { code: "Me", id: "mercury", body: Astronomy.Body.Mercury },
  { code: "Ju", id: "jupiter", body: Astronomy.Body.Jupiter },
  { code: "Ve", id: "venus", body: Astronomy.Body.Venus },
  { code: "Sa", id: "saturn", body: Astronomy.Body.Saturn },
];

export function getTropicalLon(body, utcDate) {
  const t = Astronomy.MakeTime(utcDate);
  const vec = Astronomy.GeoVector(body, t, true);
  return Astronomy.Ecliptic(vec).elon;
}

export function getMeanRahuTropicalLon(utcDate) {
  const jd = utcDate.getTime() / 86400000 + 2440587.5;
  const d = jd - 2451545.0;
  return norm360(125.04452 - 0.05295376 * d);
}

export function getAscendantTropicalLon(utcDate, latitude, longitude) {
  const t = Astronomy.MakeTime(utcDate);
  const gstHours = Astronomy.SiderealTime(t);
  const lstDeg = norm360(gstHours * 15 + Number(longitude));
  const eps = Astronomy.e_tilt(t).tobl;
  const ramc = lstDeg * DEG;
  const asc = Math.atan2(
    Math.cos(ramc),
    -(Math.sin(ramc) * Math.cos(eps * DEG) + Math.tan(Number(latitude) * DEG) * Math.sin(eps * DEG)),
  ) * RAD;
  return norm360(asc);
}

const NAK_LORDS = [
  "ketu", "venus", "sun", "moon", "mars", "rahu", "jupiter", "saturn", "mercury",
  "ketu", "venus", "sun", "moon", "mars", "rahu", "jupiter", "saturn", "mercury",
  "ketu", "venus", "sun", "moon", "mars", "rahu", "jupiter", "saturn", "mercury",
];

const DASA_SEQUENCE = ["ketu", "venus", "sun", "moon", "mars", "rahu", "jupiter", "saturn", "mercury"];
const DASA_YEARS = {
  ketu: 7, venus: 20, sun: 6, moon: 10, mars: 7,
  rahu: 18, jupiter: 16, saturn: 19, mercury: 17,
};

const RASI_LORDS = [
  "mars", "venus", "mercury", "moon", "sun", "mercury",
  "venus", "mars", "jupiter", "saturn", "saturn", "jupiter",
];

function nakshatraFromSidereal(sidLon) {
  const span = 360 / 27;
  const exact = norm360(sidLon) / span;
  const index = Math.floor(exact) % 27;
  const frac = exact - Math.floor(exact);
  const pada = Math.floor(frac * 4) + 1;
  return { index, frac, pada, lord: NAK_LORDS[index] };
}

/* ---- Dignity & Combustion ---- */
const EXALTATION_SIGN = { sun: 0, moon: 1, mars: 9, mercury: 5, jupiter: 3, venus: 11, saturn: 6, rahu: 1, ketu: 7 };
const DEBILITATION_SIGN = { sun: 6, moon: 7, mars: 3, mercury: 11, jupiter: 9, venus: 5, saturn: 0, rahu: 7, ketu: 1 };
const OWN_SIGNS = {
  sun: [4], moon: [3], mars: [0, 7], mercury: [2, 5],
  jupiter: [8, 11], venus: [1, 6], saturn: [9, 10], rahu: [10], ketu: [7],
};
const MOOLATRIKONA = {
  sun: { sign: 4, min: 0, max: 20 },
  moon: { sign: 1, min: 3, max: 30 },
  mars: { sign: 0, min: 0, max: 12 },
  mercury: { sign: 5, min: 15, max: 20 },
  jupiter: { sign: 8, min: 0, max: 10 },
  venus: { sign: 6, min: 0, max: 15 },
  saturn: { sign: 10, min: 0, max: 20 },
};

function getDignity(id, rasiIndex, degInSign) {
  if (id === "lagna") return "anchor";
  if (EXALTATION_SIGN[id] === rasiIndex) return "exalted";
  if (DEBILITATION_SIGN[id] === rasiIndex) return "debilitated";
  const mt = MOOLATRIKONA[id];
  if (mt && mt.sign === rasiIndex && degInSign >= mt.min && degInSign <= mt.max) return "moolatrikona";
  if (OWN_SIGNS[id]?.includes(rasiIndex)) return "own";
  return "neutral";
}

function isCombust(id, sidLon, sunSidLon, retrograde) {
  if (id === "sun" || id === "lagna" || id === "rahu" || id === "ketu") return false;
  let diff = Math.abs(norm360(sidLon - sunSidLon));
  if (diff > 180) diff = 360 - diff;
  const orbs = {
    moon: 12,
    mars: 17,
    mercury: retrograde ? 12 : 14,
    jupiter: 11,
    venus: retrograde ? 8 : 10,
    saturn: 15,
  };
  return diff <= (orbs[id] ?? 0);
}

/* ---- Parashari Divisional Charts (D1..D60) ---- */
export const DIVISIONAL_KEYS = [
  "d1", "bhava", "d2", "d3", "d4", "d7", "d9", "d10",
  "d12", "d16", "d20", "d24", "d27", "d30", "d40", "d45", "d60",
];

function computeDivisionSign(sidLon, divKey, lagnaLon = null) {
  const lon = norm360(sidLon);
  const sign = Math.floor(lon / 30); // 0..11
  const deg = lon % 30;
  const isOdd = sign % 2 === 0; // Aries(0) is odd (1st sign)
  const modality = sign % 3; // 0=Movable(Ar,Ca,Li,Cp), 1=Fixed(Ta,Le,Sc,Aq), 2=Dual(Ge,Vi,Sg,Pi)
  const element = sign % 4; // 0=Fire, 1=Earth, 2=Air, 3=Water

  switch (divKey) {
    case "d1":
      return sign;
    case "bhava": {
      if (lagnaLon === null) return sign;
      // Equal-house Bhava Chalit centered +/-15 deg around Lagna longitude
      const start = norm360(lagnaLon - 15);
      const houseOffset = Math.floor(norm360(lon - start) / 30);
      return (Math.floor(lagnaLon / 30) + houseOffset) % 12;
    }
    case "d2": { // Hora (Sun=4 Leo, Moon=3 Cancer)
      const firstHalf = deg < 15;
      return isOdd ? (firstHalf ? 4 : 3) : (firstHalf ? 3 : 4);
    }
    case "d3": { // Drekkana (1, 5, 9)
      const part = Math.floor(deg / 10);
      return (sign + part * 4) % 12;
    }
    case "d4": { // Chaturthamsa (1, 4, 7, 10)
      const part = Math.floor(deg / 7.5);
      return (sign + part * 3) % 12;
    }
    case "d7": { // Saptamsa
      const part = Math.floor(deg / (30 / 7));
      const base = isOdd ? sign : (sign + 6) % 12;
      return (base + part) % 12;
    }
    case "d9": { // Navamsa
      return Math.floor((lon * 9) / 30) % 12;
    }
    case "d10": { // Dasamsa
      const part = Math.floor(deg / 3);
      const base = isOdd ? sign : (sign + 8) % 12;
      return (base + part) % 12;
    }
    case "d12": { // Dwadasamsa
      const part = Math.floor(deg / 2.5);
      return (sign + part) % 12;
    }
    case "d16": { // Shodasamsa
      const part = Math.floor(deg / (30 / 16));
      const base = modality === 0 ? 0 : modality === 1 ? 4 : 8;
      return (base + part) % 12;
    }
    case "d20": { // Vimsamsa
      const part = Math.floor(deg / 1.5);
      const base = modality === 0 ? 0 : modality === 1 ? 8 : 4;
      return (base + part) % 12;
    }
    case "d24": { // Chaturvimsamsa
      const part = Math.floor(deg / 1.25);
      const base = isOdd ? 4 : 3;
      return (base + part) % 12;
    }
    case "d27": { // Saptavimsamsa / Bhamsa
      const part = Math.floor(deg / (30 / 27));
      const base = element === 0 ? 0 : element === 1 ? 3 : element === 2 ? 6 : 9;
      return (base + part) % 12;
    }
    case "d30": { // Trimsamsa (Parashari unequal bounds)
      if (isOdd) {
        if (deg < 5) return 0; // Mars / Aries
        if (deg < 10) return 10; // Saturn / Aquarius
        if (deg < 18) return 8; // Jupiter / Sagittarius
        if (deg < 25) return 2; // Mercury / Gemini
        return 6; // Venus / Libra
      }
      if (deg < 5) return 1; // Venus / Taurus
      if (deg < 12) return 5; // Mercury / Virgo
      if (deg < 20) return 11; // Jupiter / Pisces
      if (deg < 25) return 9; // Saturn / Capricorn
      return 7; // Mars / Scorpio
    }
    case "d40": { // Khavedamsa
      const part = Math.floor(deg / 0.75);
      const base = isOdd ? 0 : 6;
      return (base + part) % 12;
    }
    case "d45": { // Akshavedamsa
      const part = Math.floor(deg / (30 / 45));
      const base = modality === 0 ? 0 : modality === 1 ? 4 : 8;
      return (base + part) % 12;
    }
    case "d60": { // Shashtiamsa
      const part = Math.floor(deg / 0.5);
      return (sign + part) % 12;
    }
    default:
      return sign;
  }
}

/* ---- Graha Drishti (Planetary Aspects) ---- */
function getAspectedHouses(id, houseNum) {
  if (!houseNum) return [];
  const offsets = [7];
  if (id === "mars") offsets.push(4, 8);
  if (id === "jupiter") offsets.push(5, 9);
  if (id === "saturn") offsets.push(3, 10);
  return offsets.map((off) => ((houseNum - 1 + off - 1) % 12) + 1);
}

/* ---- Ashtakavarga (Parashari BPHS Bindu Offsets, 1-based relative houses) ---- */
const BAV_TABLES = {
  sun: {
    sun: [1, 2, 4, 7, 8, 9, 10, 11],
    moon: [3, 6, 10, 11],
    mars: [1, 2, 4, 7, 8, 9, 10, 11],
    mercury: [3, 5, 6, 9, 10, 11, 12],
    jupiter: [5, 6, 9, 11],
    venus: [6, 7, 12],
    saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    lagna: [3, 4, 6, 10, 11, 12],
  },
  moon: {
    sun: [3, 6, 7, 8, 10, 11],
    moon: [1, 3, 6, 7, 10, 11],
    mars: [2, 3, 5, 6, 9, 10, 11],
    mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    jupiter: [1, 4, 7, 8, 10, 11, 12],
    venus: [3, 4, 5, 7, 9, 10, 11],
    saturn: [3, 5, 6, 11],
    lagna: [3, 6, 10, 11],
  },
  mars: {
    sun: [3, 5, 6, 10, 11],
    moon: [3, 6, 11],
    mars: [1, 2, 4, 7, 8, 10, 11],
    mercury: [3, 5, 6, 11],
    jupiter: [6, 10, 11, 12],
    venus: [6, 8, 11, 12],
    saturn: [1, 4, 7, 8, 9, 10, 11],
    lagna: [1, 3, 6, 10, 11],
  },
  mercury: {
    sun: [5, 6, 9, 11, 12],
    moon: [2, 4, 6, 8, 10, 11],
    mars: [1, 2, 4, 7, 8, 9, 10, 11],
    mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    jupiter: [6, 8, 11, 12],
    venus: [1, 2, 3, 4, 5, 8, 9, 11],
    saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  jupiter: {
    sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    moon: [2, 5, 7, 9, 11],
    mars: [1, 2, 4, 7, 8, 10, 11],
    mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    venus: [2, 5, 6, 9, 10, 11],
    saturn: [3, 5, 6, 12],
    lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  venus: {
    sun: [8, 11, 12],
    moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    mars: [3, 5, 6, 9, 11, 12],
    mercury: [3, 5, 6, 9, 11],
    jupiter: [5, 8, 9, 10, 11],
    venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    saturn: [3, 4, 5, 8, 9, 10, 11],
    lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  saturn: {
    sun: [1, 2, 4, 7, 8, 10, 11],
    moon: [3, 6, 11],
    mars: [3, 5, 6, 10, 11, 12],
    mercury: [6, 8, 9, 10, 11, 12],
    jupiter: [5, 6, 11, 12],
    venus: [6, 11, 12],
    saturn: [3, 5, 6, 11],
    lagna: [1, 3, 4, 6, 10, 11],
  },
};

function computeAshtakavarga(bodies) {
  const pos = {};
  for (const b of bodies) pos[b.id] = b.rasiIndex;
  const bav = {};
  const sav = new Array(12).fill(0);
  const contributors = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"];
  if (pos.lagna !== undefined) contributors.push("lagna");

  for (const target of ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"]) {
    const row = new Array(12).fill(0);
    const rules = BAV_TABLES[target];
    for (const ref of contributors) {
      const refSign = pos[ref];
      if (refSign === undefined) continue;
      for (const relHouse of rules[ref]) {
        const signIdx = (refSign + relHouse - 1) % 12;
        row[signIdx] += 1;
        sav[signIdx] += 1;
      }
    }
    bav[target] = row;
  }
  return {
    bav,
    sav,
    includesLagna: pos.lagna !== undefined,
    totalBindus: sav.reduce((a, b) => a + b, 0),
  };
}

/* ---- Vimshottari Dasa & Antardasa Timeline ---- */
const MS_PER_TROPICAL_YEAR = 365.2425 * 86400000;

function addYearsDate(baseDate, years, tzHours) {
  const dt = new Date(baseDate.getTime() + years * MS_PER_TROPICAL_YEAR);
  return formatUtcInTz(dt, tzHours);
}

function buildVimshottariTimeline(birthUtcDate, moonNak, tzHours) {
  const startIdx = DASA_SEQUENCE.indexOf(moonNak.lord);
  const firstTotalYears = DASA_YEARS[moonNak.lord];
  const elapsedFraction = moonNak.frac;
  const startOffsetYears = -elapsedFraction * firstTotalYears;

  const nowMs = Date.now();
  const timeline = [];
  let cursorYears = startOffsetYears;

  for (let i = 0; i < 9; i++) {
    const mahaLord = DASA_SEQUENCE[(startIdx + i) % 9];
    const mahaYears = DASA_YEARS[mahaLord];
    const mahaStart = new Date(birthUtcDate.getTime() + cursorYears * MS_PER_TROPICAL_YEAR);
    const mahaEnd = new Date(birthUtcDate.getTime() + (cursorYears + mahaYears) * MS_PER_TROPICAL_YEAR);

    const antardasas = [];
    let subCursor = cursorYears;
    const subStartIdx = DASA_SEQUENCE.indexOf(mahaLord);
    for (let j = 0; j < 9; j++) {
      const bhuktiLord = DASA_SEQUENCE[(subStartIdx + j) % 9];
      const bhuktiYears = (mahaYears * DASA_YEARS[bhuktiLord]) / 120;
      const subStart = new Date(birthUtcDate.getTime() + subCursor * MS_PER_TROPICAL_YEAR);
      const subEnd = new Date(birthUtcDate.getTime() + (subCursor + bhuktiYears) * MS_PER_TROPICAL_YEAR);
      if (subEnd.getTime() > birthUtcDate.getTime()) {
        const clampedStart = subStart.getTime() < birthUtcDate.getTime() ? birthUtcDate : subStart;
        antardasas.push({
          lord: bhuktiLord,
          start: formatUtcInTz(clampedStart, tzHours),
          end: formatUtcInTz(subEnd, tzHours),
          isCurrent: nowMs >= clampedStart.getTime() && nowMs < subEnd.getTime(),
        });
      }
      subCursor += bhuktiYears;
    }

    const clampedMahaStart = mahaStart.getTime() < birthUtcDate.getTime() ? birthUtcDate : mahaStart;
    timeline.push({
      lord: mahaLord,
      years: mahaYears,
      start: formatUtcInTz(clampedMahaStart, tzHours),
      end: formatUtcInTz(mahaEnd, tzHours),
      isCurrent: nowMs >= clampedMahaStart.getTime() && nowMs < mahaEnd.getTime(),
      antardasas,
    });
    cursorYears += mahaYears;
  }
  return timeline;
}

/* ---- Yogas & Doshas Detection ---- */
function detectYogasAndDoshas(bodies, summary, unknownTime) {
  const byId = Object.fromEntries(bodies.map((b) => [b.id, b]));
  const moon = byId.moon;
  const sun = byId.sun;
  const mars = byId.mars;
  const mercury = byId.mercury;
  const jupiter = byId.jupiter;
  const venus = byId.venus;
  const saturn = byId.saturn;
  const lagna = byId.lagna || null;

  const kendraFrom = (refSign, targetSign) => {
    const diff = ((targetSign - refSign + 12) % 12) + 1;
    return [1, 4, 7, 10].includes(diff);
  };

  const results = [];

  // 1. Gajakesari Yoga
  results.push({
    id: "gajakesari",
    category: "yoga",
    present: kendraFrom(moon.rasiIndex, jupiter.rasiIndex),
    requiresExactTime: false,
  });

  // 2. Budha-Aditya Yoga
  results.push({
    id: "budha_aditya",
    category: "yoga",
    present: sun.rasiIndex === mercury.rasiIndex,
    noteCombust: mercury.combust,
    requiresExactTime: false,
  });

  // 3. Chandra-Mangala Yoga
  const moonMarsDiff = ((mars.rasiIndex - moon.rasiIndex + 12) % 12) + 1;
  results.push({
    id: "chandra_mangala",
    category: "yoga",
    present: moonMarsDiff === 1 || moonMarsDiff === 7,
    requiresExactTime: false,
  });

  // 4. Pancha Mahapurusha Yogas (requires Lagna)
  if (!unknownTime && lagna) {
    const maha = [
      { id: "hamsa", body: jupiter },
      { id: "malavya", body: venus },
      { id: "ruchaka", body: mars },
      { id: "bhadra", body: mercury },
      { id: "sasa", body: saturn },
    ];
    for (const item of maha) {
      const strong = ["exalted", "own", "moolatrikona"].includes(item.body.dignity);
      const inKendra = kendraFrom(lagna.rasiIndex, item.body.rasiIndex);
      results.push({
        id: item.id,
        category: "yoga",
        present: strong && inKendra,
        requiresExactTime: true,
      });
    }
  }

  // 5. Kemadruma check (no planet other than Sun/Rahu/Ketu in 2nd or 12th from Moon)
  const neighbors = [mars, mercury, jupiter, venus, saturn];
  const hasAdjacent = neighbors.some((b) => {
    const diff = (b.rasiIndex - moon.rasiIndex + 12) % 12;
    return diff === 1 || diff === 11;
  });
  results.push({
    id: "kemadruma",
    category: "dosha",
    present: !hasAdjacent,
    cancelledByKendra: !hasAdjacent && neighbors.some((b) => kendraFrom(moon.rasiIndex, b.rasiIndex)),
    requiresExactTime: false,
  });

  // 6. Kuja / Mangala Dosha check (from Moon, and from Lagna if known)
  const kujaHouses = [1, 2, 4, 7, 8, 12];
  const marsFromMoon = ((mars.rasiIndex - moon.rasiIndex + 12) % 12) + 1;
  const marsFromLagna = lagna ? ((mars.rasiIndex - lagna.rasiIndex + 12) % 12) + 1 : null;
  const presentFromMoon = kujaHouses.includes(marsFromMoon);
  const presentFromLagna = marsFromLagna ? kujaHouses.includes(marsFromLagna) : false;
  results.push({
    id: "kuja_dosha",
    category: "dosha",
    present: presentFromMoon || presentFromLagna,
    fromMoonHouse: marsFromMoon,
    fromLagnaHouse: marsFromLagna,
    requiresExactTime: false,
  });

  return results;
}

/* ---- Core Natal Chart Computation ---- */
export function computeChart(input) {
  const dateParts = parseDateString(input.dob);
  if (!dateParts) return { ok: false, errorCode: "INVALID_DATE" };

  const unknownTime = Boolean(input.unknownTime);
  const timeParts = unknownTime ? { hour: 12, minute: 0, second: 0, formatted: "12:00:00" } : parseTimeString(input.btime);
  if (!timeParts) return { ok: false, errorCode: "INVALID_TIME" };

  const lat = Number(input.latitude);
  const lon = Number(input.longitude);
  const tz = Number(input.timezone);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180 || !Number.isFinite(tz)) {
    return { ok: false, errorCode: "INVALID_LOCATION" };
  }

  const ayanamsaMode = AYANAMSA_MODES[input.ayanamsaMode] ? input.ayanamsaMode : "lahiri";
  const utcDate = localPartsToUtcDate(dateParts, timeParts, tz);
  const ayanamsa = getAyanamsa(utcDate, ayanamsaMode);

  const ascTrop = unknownTime ? null : getAscendantTropicalLon(utcDate, lat, lon);
  const ascSid = ascTrop === null ? null : norm360(ascTrop - ayanamsa);
  const lagnaSignIndex = ascSid === null ? null : Math.floor(ascSid / 30);

  const bodies = [];
  if (ascSid !== null) {
    const nak = nakshatraFromSidereal(ascSid);
    const divisions = {};
    for (const dk of DIVISIONAL_KEYS) {
      divisions[dk] = computeDivisionSign(ascSid, dk, ascSid);
    }
    bodies.push({
      code: "Lag",
      id: "lagna",
      longitude: ascSid,
      rasiIndex: lagnaSignIndex,
      house: 1,
      navamsaIndex: divisions.d9,
      divisions,
      degInSign: ascSid % 30,
      degFormatted: formatDegMinSec(ascSid % 30),
      nakshatraIndex: nak.index,
      pada: nak.pada,
      retrograde: false,
      combust: false,
      dignity: "anchor",
      aspects: [],
    });
  }

  const sunTrop = getTropicalLon(Astronomy.Body.Sun, utcDate);
  const sunSid = norm360(sunTrop - ayanamsa);

  const beforeDate = new Date(utcDate.getTime() - 6 * 3600000);
  const afterDate = new Date(utcDate.getTime() + 6 * 3600000);

  for (const p of PLANET_BODIES) {
    const trop = p.id === "sun" ? sunTrop : getTropicalLon(p.body, utcDate);
    const sid = norm360(trop - ayanamsa);
    let retrograde = false;
    if (p.id !== "sun" && p.id !== "moon") {
      const l1 = getTropicalLon(p.body, beforeDate);
      const l2 = getTropicalLon(p.body, afterDate);
      const diff = ((l2 - l1 + 540) % 360) - 180;
      retrograde = diff < 0;
    }
    const rasiIndex = Math.floor(sid / 30);
    const degInSign = sid % 30;
    const nak = nakshatraFromSidereal(sid);
    const house = lagnaSignIndex !== null ? ((rasiIndex - lagnaSignIndex + 12) % 12) + 1 : null;
    const divisions = {};
    for (const dk of DIVISIONAL_KEYS) {
      divisions[dk] = unknownTime && dk !== "d1" ? null : computeDivisionSign(sid, dk, ascSid);
    }

    bodies.push({
      code: p.code,
      id: p.id,
      longitude: sid,
      rasiIndex,
      house,
      navamsaIndex: divisions.d9,
      divisions,
      degInSign,
      degFormatted: formatDegMinSec(degInSign),
      nakshatraIndex: nak.index,
      pada: nak.pada,
      retrograde,
      combust: isCombust(p.id, sid, sunSid, retrograde),
      dignity: getDignity(p.id, rasiIndex, degInSign),
      aspects: getAspectedHouses(p.id, house),
    });
  }

  const rahuTrop = getMeanRahuTropicalLon(utcDate);
  const rahuSid = norm360(rahuTrop - ayanamsa);
  const ketuSid = norm360(rahuSid + 180);

  for (const [id, code, sid] of [["rahu", "Ra", rahuSid], ["ketu", "Ke", ketuSid]]) {
    const rasiIndex = Math.floor(sid / 30);
    const degInSign = sid % 30;
    const nak = nakshatraFromSidereal(sid);
    const house = lagnaSignIndex !== null ? ((rasiIndex - lagnaSignIndex + 12) % 12) + 1 : null;
    const divisions = {};
    for (const dk of DIVISIONAL_KEYS) {
      divisions[dk] = unknownTime && dk !== "d1" ? null : computeDivisionSign(sid, dk, ascSid);
    }
    bodies.push({
      code,
      id,
      longitude: sid,
      rasiIndex,
      house,
      navamsaIndex: divisions.d9,
      divisions,
      degInSign,
      degFormatted: formatDegMinSec(degInSign),
      nakshatraIndex: nak.index,
      pada: nak.pada,
      retrograde: true,
      combust: false,
      dignity: getDignity(id, rasiIndex, degInSign),
      aspects: getAspectedHouses(id, house),
    });
  }

  const sun = bodies.find((b) => b.id === "sun");
  const moon = bodies.find((b) => b.id === "moon");
  const lagna = bodies.find((b) => b.id === "lagna") || null;

  const moonNak = nakshatraFromSidereal(moon.longitude);
  const remYears = DASA_YEARS[moonNak.lord] * (1 - moonNak.frac);
  const dasaYears = Math.floor(remYears);
  const dasaMonths = Math.floor((remYears - dasaYears) * 12);
  const dasaDays = Math.floor(((remYears - dasaYears) * 12 - dasaMonths) * 30);

  const elongation = norm360(moon.longitude - sun.longitude);
  const tithiIndex = Math.floor(elongation / 12);

  // House cusps (whole-sign + equal bhava midpoint when time is known)
  const houses = lagnaSignIndex === null
    ? []
    : Array.from({ length: 12 }, (_, idx) => {
        const houseNum = idx + 1;
        const rasiIndex = (lagnaSignIndex + idx) % 12;
        const cuspLon = norm360(ascSid + idx * 30);
        const occupants = bodies
          .filter((b) => b.id !== "lagna" && b.rasiIndex === rasiIndex)
          .map((b) => b.id);
        return {
          house: houseNum,
          rasiIndex,
          lord: RASI_LORDS[rasiIndex],
          cuspFormatted: formatDegMinSec(cuspLon % 30),
          occupants,
        };
      });

  const summary = {
    lagnaRasiIndex: lagna ? lagna.rasiIndex : null,
    moonRasiIndex: moon.rasiIndex,
    sunRasiIndex: sun.rasiIndex,
    nakshatraIndex: moonNak.index,
    nakshatraPada: moonNak.pada,
    dasaLord: moonNak.lord,
    dasaBalance: { years: dasaYears, months: dasaMonths, days: dasaDays },
    tithiIndex,
    paksha: tithiIndex < 15 ? "shukla" : "krishna",
  };

  const dasaTimeline = buildVimshottariTimeline(utcDate, moonNak, tz);
  const ashtakavarga = computeAshtakavarga(bodies);
  const yogasAndDoshas = detectYogasAndDoshas(bodies, summary, unknownTime);

  return {
    ok: true,
    subject: {
      name: String(input.name || "").trim() || "Chart",
      dob: dateParts.formatted,
      btime: unknownTime ? null : timeParts.formatted,
      unknownTime,
      cityName: String(input.cityName || "").trim(),
      latitude: lat,
      longitude: lon,
      timezone: tz,
      timezoneName: String(input.timezoneName || `UTC${tz >= 0 ? "+" : ""}${tz}`),
    },
    calculation: {
      library: LIBRARY_INFO.name,
      libraryVersion: LIBRARY_INFO.version,
      license: LIBRARY_INFO.license,
      ayanamsaMode,
      ayanamsaDeg: Number(ayanamsa.toFixed(4)),
      ayanamsaFormatted: formatDegMinSec(ayanamsa),
      nodeMode: "mean",
      houseSystem: unknownTime ? "unavailable-without-birth-time" : "whole-sign-and-equal-bhava",
      utcIso: utcDate.toISOString(),
    },
    summary,
    bodies,
    houses,
    dasaTimeline,
    ashtakavarga,
    yogasAndDoshas,
  };
}

/* ---- Transit / Gochara & Personalized Reading ---- */
export function computeTransits({ natalChart, targetDateStr, tzHours = 5.5, ayanamsaMode = "lahiri" }) {
  const dateParts = parseDateString(targetDateStr) || parseDateString(new Date().toISOString().slice(0, 10));
  const utcDate = localPartsToUtcDate(dateParts, { hour: 12, minute: 0, second: 0 }, tzHours);
  const ayanamsa = getAyanamsa(utcDate, ayanamsaMode);

  const beforeDate = new Date(utcDate.getTime() - 6 * 3600000);
  const afterDate = new Date(utcDate.getTime() + 6 * 3600000);

  const moonRasi = natalChart?.summary?.moonRasiIndex ?? null;
  const lagnaRasi = natalChart?.summary?.lagnaRasiIndex ?? null;

  const transits = [];
  for (const p of PLANET_BODIES) {
    const trop = getTropicalLon(p.body, utcDate);
    const sid = norm360(trop - ayanamsa);
    let retrograde = false;
    if (p.id !== "sun" && p.id !== "moon") {
      const l1 = getTropicalLon(p.body, beforeDate);
      const l2 = getTropicalLon(p.body, afterDate);
      retrograde = (((l2 - l1 + 540) % 360) - 180) < 0;
    }
    const rasiIndex = Math.floor(sid / 30);
    const nak = nakshatraFromSidereal(sid);
    transits.push({
      id: p.id,
      code: p.code,
      rasiIndex,
      degFormatted: formatDegMinSec(sid % 30),
      nakshatraIndex: nak.index,
      pada: nak.pada,
      retrograde,
      fromMoonHouse: moonRasi !== null ? ((rasiIndex - moonRasi + 12) % 12) + 1 : null,
      fromLagnaHouse: lagnaRasi !== null ? ((rasiIndex - lagnaRasi + 12) % 12) + 1 : null,
    });
  }

  const rahuSid = norm360(getMeanRahuTropicalLon(utcDate) - ayanamsa);
  const ketuSid = norm360(rahuSid + 180);
  for (const [id, code, sid] of [["rahu", "Ra", rahuSid], ["ketu", "Ke", ketuSid]]) {
    const rasiIndex = Math.floor(sid / 30);
    const nak = nakshatraFromSidereal(sid);
    transits.push({
      id,
      code,
      rasiIndex,
      degFormatted: formatDegMinSec(sid % 30),
      nakshatraIndex: nak.index,
      pada: nak.pada,
      retrograde: true,
      fromMoonHouse: moonRasi !== null ? ((rasiIndex - moonRasi + 12) % 12) + 1 : null,
      fromLagnaHouse: lagnaRasi !== null ? ((rasiIndex - lagnaRasi + 12) % 12) + 1 : null,
    });
  }

  return {
    ok: true,
    date: dateParts.formatted,
    isoDate: dateParts.iso,
    ayanamsaMode,
    moonRasi,
    lagnaRasi,
    transits,
  };
}

/* ---- Panchang & Standard Hora ---- */
function findBoundaryTime(startDate, maxHours, targetValue, valueFn, period = 360) {
  const stepMs = 30 * 60000;
  const endMs = startDate.getTime() + maxHours * 3600000;
  let prevT = startDate.getTime();
  let prevVal = norm360(valueFn(new Date(prevT)) - targetValue);

  for (let t = prevT + stepMs; t <= endMs; t += stepMs) {
    const val = norm360(valueFn(new Date(t)) - targetValue);
    if (prevVal > period * 0.7 && val < period * 0.3) {
      let lo = prevT;
      let hi = t;
      for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) / 2;
        const mVal = norm360(valueFn(new Date(mid)) - targetValue);
        if (mVal > period * 0.5) lo = mid;
        else hi = mid;
      }
      return new Date((lo + hi) / 2);
    }
    prevT = t;
    prevVal = val;
  }
  return null;
}

export function computePanchang(input) {
  const dateParts = parseDateString(input.date);
  if (!dateParts) return { ok: false, errorCode: "INVALID_DATE" };

  const lat = Number(input.latitude);
  const lon = Number(input.longitude);
  const tz = Number(input.timezone);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(tz)) {
    return { ok: false, errorCode: "INVALID_LOCATION" };
  }

  const obs = new Astronomy.Observer(lat, lon, 0);
  const localMidnightUtc = localPartsToUtcDate(dateParts, { hour: 0, minute: 0, second: 0 }, tz);
  const sunriseRes = Astronomy.SearchRiseSet(Astronomy.Body.Sun, obs, +1, Astronomy.MakeTime(localMidnightUtc), 1.5);
  const sunriseDate = sunriseRes ? sunriseRes.date : localPartsToUtcDate(dateParts, { hour: 6, minute: 0, second: 0 }, tz);
  const sunsetRes = Astronomy.SearchRiseSet(Astronomy.Body.Sun, obs, -1, Astronomy.MakeTime(sunriseDate), 1.2);
  const sunsetDate = sunsetRes ? sunsetRes.date : new Date(sunriseDate.getTime() + 12 * 3600000);
  const nextSunriseRes = Astronomy.SearchRiseSet(Astronomy.Body.Sun, obs, +1, Astronomy.MakeTime(sunsetDate), 1.2);
  const nextSunriseDate = nextSunriseRes ? nextSunriseRes.date : new Date(sunriseDate.getTime() + 24 * 3600000);

  const ayanamsa = getAyanamsa(sunriseDate, "lahiri");
  const sunSidAtRise = norm360(getTropicalLon(Astronomy.Body.Sun, sunriseDate) - ayanamsa);
  const moonSidAtRise = norm360(getTropicalLon(Astronomy.Body.Moon, sunriseDate) - ayanamsa);

  const elong = norm360(moonSidAtRise - sunSidAtRise);
  const tithiIndex = Math.floor(elong / 12);
  const tithiEndTarget = ((tithiIndex + 1) * 12) % 360;
  const tithiEndDate = findBoundaryTime(sunriseDate, 32, tithiEndTarget, (dt) =>
    norm360(getTropicalLon(Astronomy.Body.Moon, dt) - getTropicalLon(Astronomy.Body.Sun, dt)),
  );

  const nakSpan = 360 / 27;
  const nakInfo = nakshatraFromSidereal(moonSidAtRise);
  const nakEndTarget = norm360((nakInfo.index + 1) * nakSpan);
  const nakEndDate = findBoundaryTime(sunriseDate, 32, nakEndTarget, (dt) =>
    norm360(getTropicalLon(Astronomy.Body.Moon, dt) - getAyanamsa(dt, "lahiri")),
  );

  const yogaSum = norm360(sunSidAtRise + moonSidAtRise);
  const yogaIndex = Math.floor(yogaSum / nakSpan) % 27;
  const karanaNumber = Math.floor(elong / 6);

  const shiftedDay = new Date(sunriseDate.getTime() + tz * 3600000);
  const weekday = shiftedDay.getUTCDay();

  const dayDurationMs = sunsetDate.getTime() - sunriseDate.getTime();
  const segMs = dayDurationMs / 8;
  const segmentRange = (seg1Based) => {
    const s = new Date(sunriseDate.getTime() + (seg1Based - 1) * segMs);
    const e = new Date(sunriseDate.getTime() + seg1Based * segMs);
    return {
      start: formatUtcInTz(s, tz),
      end: formatUtcInTz(e, tz),
    };
  };

  const RAHU_SEG = [8, 2, 7, 5, 6, 4, 3];
  const YAMA_SEG = [5, 4, 3, 2, 1, 7, 6];
  const GULIKA_SEG = [7, 6, 5, 4, 3, 2, 1];

  const solarNoonMs = sunriseDate.getTime() + dayDurationMs / 2;
  const muhurtaHalfMs = dayDurationMs / 30;

  return {
    ok: true,
    date: dateParts.formatted,
    weekday,
    location: {
      cityName: String(input.cityName || "").trim(),
      latitude: lat,
      longitude: lon,
      timezone: tz,
      timezoneName: String(input.timezoneName || `UTC${tz >= 0 ? "+" : ""}${tz}`),
    },
    calculation: {
      library: LIBRARY_INFO.name,
      libraryVersion: LIBRARY_INFO.version,
      license: LIBRARY_INFO.license,
      ayanamsaMode: "lahiri",
      ayanamsaDeg: Number(ayanamsa.toFixed(4)),
    },
    sunrise: formatUtcInTz(sunriseDate, tz),
    sunset: formatUtcInTz(sunsetDate, tz),
    nextSunrise: formatUtcInTz(nextSunriseDate, tz),
    tithi: {
      index: tithiIndex,
      paksha: tithiIndex < 15 ? "shukla" : "krishna",
      endsAt: formatUtcInTz(tithiEndDate, tz),
    },
    nakshatra: {
      index: nakInfo.index,
      pada: nakInfo.pada,
      endsAt: formatUtcInTz(nakEndDate, tz),
    },
    yoga: { index: yogaIndex },
    karana: { index: karanaNumber },
    periods: {
      rahuKalam: segmentRange(RAHU_SEG[weekday]),
      yamagandam: segmentRange(YAMA_SEG[weekday]),
      gulikai: segmentRange(GULIKA_SEG[weekday]),
      abhijit: {
        start: formatUtcInTz(new Date(solarNoonMs - muhurtaHalfMs), tz),
        end: formatUtcInTz(new Date(solarNoonMs + muhurtaHalfMs), tz),
        cautionOnWednesday: weekday === 3,
      },
    },
  };
}

const CHALDEAN_ORDER = ["saturn", "jupiter", "mars", "sun", "venus", "mercury", "moon"];
const WEEKDAY_RULER = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"];

export function computeHora(input) {
  const panchang = computePanchang(input);
  if (!panchang.ok) return panchang;

  const sunriseMs = panchang.sunrise.utcMs;
  const sunsetMs = panchang.sunset.utcMs;
  const nextSunriseMs = panchang.nextSunrise.utcMs;
  const tz = panchang.location.timezone;

  const dayHoraMs = (sunsetMs - sunriseMs) / 12;
  const nightHoraMs = (nextSunriseMs - sunsetMs) / 12;

  const dayRuler = WEEKDAY_RULER[panchang.weekday];
  const startIdx = CHALDEAN_ORDER.indexOf(dayRuler);
  const nowMs = Date.now();

  const horas = [];
  for (let i = 0; i < 24; i++) {
    const isDay = i < 12;
    const startMs = isDay ? sunriseMs + i * dayHoraMs : sunsetMs + (i - 12) * nightHoraMs;
    const endMs = isDay ? sunriseMs + (i + 1) * dayHoraMs : sunsetMs + (i - 11) * nightHoraMs;
    const ruler = CHALDEAN_ORDER[(startIdx + i) % 7];
    horas.push({
      index: i + 1,
      period: isDay ? "day" : "night",
      ruler,
      start: formatUtcInTz(new Date(startMs), tz),
      end: formatUtcInTz(new Date(endMs), tz),
      isCurrent: nowMs >= startMs && nowMs < endMs,
    });
  }

  return {
    ok: true,
    date: panchang.date,
    weekday: panchang.weekday,
    dayRuler,
    location: panchang.location,
    sunrise: panchang.sunrise,
    sunset: panchang.sunset,
    horas,
  };
}

/* ---- Compatibility ---- */
const YONI_INDEX = [
  0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1,
];
const GANA_GROUP = [
  0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0,
];
const RAJJU_GROUP = [
  0, 1, 2, 3, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 3, 2, 1, 0,
];

export function computeCompatibility({ person1, person2 }) {
  const c1 = computeChart(person1);
  if (!c1.ok) return { ok: false, errorCode: c1.errorCode, who: 1 };
  const c2 = computeChart(person2);
  if (!c2.ok) return { ok: false, errorCode: c2.errorCode, who: 2 };

  const n1 = c1.summary.nakshatraIndex;
  const n2 = c2.summary.nakshatraIndex;
  const r1 = c1.summary.moonRasiIndex;
  const r2 = c2.summary.moonRasiIndex;

  const starCount = ((n1 - n2 + 27) % 27) + 1;
  const rasiCount = ((r1 - r2 + 12) % 12) + 1;

  const dina = ![2, 4, 6, 8, 9, 11, 13, 15, 17, 19, 20, 22, 24, 26].includes(starCount);
  const gana = GANA_GROUP[n1] === GANA_GROUP[n2] || (GANA_GROUP[n1] === 0 && GANA_GROUP[n2] === 1) || (GANA_GROUP[n1] === 1 && GANA_GROUP[n2] === 0);
  const mahendra = [4, 7, 10, 13, 16, 19, 22, 25].includes(starCount);
  const sthreeDeergha = starCount >= 13;
  const yoni = YONI_INDEX[n1] === YONI_INDEX[n2] || Math.abs(YONI_INDEX[n1] - YONI_INDEX[n2]) <= 3;
  const rasi = [1, 7, 9, 10, 11, 12].includes(rasiCount);
  const lord1 = RASI_LORDS[r1];
  const lord2 = RASI_LORDS[r2];
  const rasiAdhipathi = lord1 === lord2 || !((lord1 === "sun" && lord2 === "saturn") || (lord1 === "saturn" && lord2 === "sun"));
  const rajju = RAJJU_GROUP[n1] !== RAJJU_GROUP[n2];
  const vedhai = Math.abs(n1 - n2) !== 13;

  const checks = [
    { id: "dina", pass: dina },
    { id: "gana", pass: gana },
    { id: "mahendra", pass: mahendra },
    { id: "sthree_deergha", pass: sthreeDeergha },
    { id: "yoni", pass: yoni },
    { id: "rasi", pass: rasi },
    { id: "rasi_adhipathi", pass: rasiAdhipathi },
    { id: "rajju", pass: rajju },
    { id: "vedhai", pass: vedhai },
  ];

  return {
    ok: true,
    person1: c1,
    person2: c2,
    checks,
    matchedCount: checks.filter((c) => c.pass).length,
    totalChecks: checks.length,
    anyUnknownTime: c1.subject.unknownTime || c2.subject.unknownTime,
  };
}
