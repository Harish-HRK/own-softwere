(() => {
  "use strict";

  const I18N = window.ASTRO_I18N;
  const CFG = window.ASTRO_SELVAM_CONFIG || {};

  const state = {
    lang: "en",
    route: "home",
    selectedSignIndex: 0,
    horoPeriod: "daily",
    horoMode: "general",
    horoDate: "",
    horoSkyTransits: null,
    libCat: "all",
    libQuery: "",
    chartTab: "d1",
    chartStyle: "south",
    chartZoom: "standard",
    analysisTab: "dasa",
    selectedMahadashaIdx: null,
    transitDate: "",
    lastTransits: null,
    lastChart: null,
    lastPanchang: null,
    lastHora: null,
    lastCompat: null,
    libraryMeta: null,
  };

  const t = (key) => (I18N.ui[state.lang] && I18N.ui[state.lang][key]) || I18N.ui.en[key] || key;
  const pick = (obj) => (obj ? (state.lang === "ta" ? obj.ta : obj.en) : "");
  const escapeHtml = (val) => String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  /* ---- Language Management ---- */
  const initLang = () => {
    const paramLang = new URLSearchParams(window.location.search).get("lang");
    const saved = localStorage.getItem("astro_selvam_lang");
    const chosen = paramLang === "ta" || paramLang === "en"
      ? paramLang
      : saved === "ta" || saved === "en"
        ? saved
        : "en";
    applyLang(chosen, false);
  };

  const applyLang = (lang, persist = true) => {
    state.lang = lang === "ta" ? "ta" : "en";
    document.documentElement.lang = state.lang;
    if (persist) {
      localStorage.setItem("astro_selvam_lang", state.lang);
      const url = new URL(window.location.href);
      url.searchParams.set("lang", state.lang);
      window.history.replaceState({}, "", url.toString());
    }

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang") === state.lang ? "true" : "false");
    });

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key) el.textContent = t(key);
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (key) el.setAttribute("placeholder", t(key));
    });

    renderHomeRasiStrip();
    renderHoroscopeView();
    renderLibraryView();
    renderAboutView();
    if (state.lastChart) renderChartOutput(state.lastChart);
    renderAnalysisView();
    if (state.lastPanchang) renderPanchangOutput(state.lastPanchang);
    if (state.lastHora) renderHoraOutput(state.lastHora);
    if (state.lastCompat) renderCompatOutput(state.lastCompat);
    renderHomeSnapshot();
  };

  /* ---- Routing ---- */
  const VALID_ROUTES = ["home", "chart", "analysis", "horoscope", "panchang", "hora", "compatibility", "library", "about"];

  const navigate = (route, focusMain = false) => {
    const target = VALID_ROUTES.includes(route) ? route : "home";
    state.route = target;

    document.querySelectorAll(".view-panel").forEach((sec) => {
      sec.classList.toggle("is-active", sec.getAttribute("data-view") === target);
    });
    document.querySelectorAll(".nav-link").forEach((link) => {
      if (link.getAttribute("data-route") === target) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    const nav = document.getElementById("main-nav");
    const menuBtn = document.getElementById("menu-toggle");
    if (nav && menuBtn) {
      nav.classList.remove("is-open");
      menuBtn.setAttribute("aria-expanded", "false");
    }

    if (target === "analysis") {
      renderAnalysisView();
      if (state.lastChart && !state.lastTransits) loadAnalysisTransits();
    }
    if (target === "horoscope" && (!state.horoSkyTransits || state.horoSkyTransits.isoDate !== (state.horoDate || todayIsoDate()))) {
      loadHoroscopeSky();
    }
    if (target === "panchang" && !state.lastPanchang) loadPanchang();
    if (target === "hora" && !state.lastHora) loadHora();
    if (target === "about" && !state.libraryMeta) loadLibraryMeta();

    if (focusMain) {
      const main = document.getElementById("main-content");
      if (main) main.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  };

  document.addEventListener("click", (e) => {
    const routeEl = e.target.closest("[data-route]");
    if (!routeEl) return;
    const target = routeEl.getAttribute("data-route");
    if (target) {
      e.preventDefault();
      window.location.hash = `#${target}`;
      navigate(target, true);
    }
  });

  window.addEventListener("hashchange", () => {
    const h = window.location.hash.replace(/^#/, "");
    if (VALID_ROUTES.includes(h)) navigate(h, false);
  });

  const menuToggle = document.getElementById("menu-toggle");
  const mainNav = document.getElementById("main-nav");
  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      const open = mainNav.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyLang(btn.getAttribute("data-lang"), true));
  });

  /* ---- Input Helpers ---- */
  const digitsOnly = (s) => String(s || "").replace(/\D/g, "");

  const bindDobMask = (input) => {
    if (!input) return;
    input.addEventListener("input", () => {
      const d = digitsOnly(input.value).slice(0, 8);
      if (d.length <= 2) input.value = d;
      else if (d.length <= 4) input.value = `${d.slice(0, 2)}/${d.slice(2)}`;
      else input.value = `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
    });
  };

  const validateDob = (str) => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(str || "").trim());
    if (!m) return false;
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = Number(m[3]);
    if (year < 1800 || year > 2100 || month < 1 || month > 12) return false;
    const dt = new Date(year, month - 1, day);
    return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
  };

  const bindTimeWidget = ({ hourEl, minEl, ampmAttr, unknownCheckbox }) => {
    let period = "AM";
    const buttons = Array.from(document.querySelectorAll(`[${ampmAttr}]`));

    const setPeriod = (val) => {
      period = val === "PM" ? "PM" : "AM";
      buttons.forEach((b) => {
        b.setAttribute("aria-checked", b.getAttribute(ampmAttr) === period ? "true" : "false");
      });
    };

    buttons.forEach((b) => {
      b.addEventListener("click", () => setPeriod(b.getAttribute(ampmAttr)));
    });

    [hourEl, minEl].forEach((el) => {
      if (!el) return;
      el.addEventListener("input", () => {
        el.value = digitsOnly(el.value).slice(0, 2);
      });
    });

    const syncDisabled = () => {
      const dis = Boolean(unknownCheckbox && unknownCheckbox.checked);
      if (hourEl) hourEl.disabled = dis;
      if (minEl) minEl.disabled = dis;
      buttons.forEach((b) => { b.disabled = dis; });
    };
    if (unknownCheckbox) {
      unknownCheckbox.addEventListener("change", syncDisabled);
    }

    return {
      getTime: () => {
        if (unknownCheckbox && unknownCheckbox.checked) {
          return { unknownTime: true, btime: null };
        }
        const hRaw = digitsOnly(hourEl.value);
        const mRaw = digitsOnly(minEl.value);
        if (!hRaw || !mRaw) return { error: true };
        let h12 = Number(hRaw);
        const min = Number(mRaw);
        if (h12 === 0) h12 = 12;
        if (h12 < 1 || h12 > 12 || min < 0 || min > 59) return { error: true };
        const h24 = h12 === 12 ? (period === "PM" ? 12 : 0) : (period === "PM" ? h12 + 12 : h12);
        return {
          unknownTime: false,
          btime: `${String(h24).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`,
        };
      },
      reset: () => {
        if (hourEl) hourEl.value = "";
        if (minEl) minEl.value = "";
        if (unknownCheckbox) unknownCheckbox.checked = false;
        setPeriod("AM");
        syncDisabled();
      },
    };
  };

  /* ---- Reusable Place Autocomplete ---- */
  const createPlacePicker = ({ inputEl, dropdownEl, defaultPlace, onSelect }) => {
    let selected = defaultPlace ? { ...defaultPlace } : null;
    let timer = 0;
    let focusedIdx = -1;
    let currentOptions = [];

    const close = () => {
      dropdownEl.hidden = true;
      dropdownEl.innerHTML = "";
      focusedIdx = -1;
      currentOptions = [];
    };

    const choose = (place) => {
      selected = { ...place };
      inputEl.value = place.label;
      close();
      if (onSelect) onSelect(selected);
    };

    const renderList = (places) => {
      dropdownEl.innerHTML = "";
      currentOptions = places;
      focusedIdx = -1;
      if (places.length === 0) {
        const empty = document.createElement("div");
        empty.className = "place-empty";
        empty.textContent = t("placeNotFound");
        dropdownEl.appendChild(empty);
        dropdownEl.hidden = false;
        return;
      }
      places.forEach((p, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "place-option";
        btn.setAttribute("role", "option");
        btn.textContent = p.label;
        btn.addEventListener("click", () => choose(p));
        btn.addEventListener("mouseenter", () => { focusedIdx = idx; });
        dropdownEl.appendChild(btn);
      });
      dropdownEl.hidden = false;
    };

    inputEl.addEventListener("input", () => {
      selected = null;
      const q = inputEl.value.trim();
      window.clearTimeout(timer);
      if (q.length < 2) {
        close();
        return;
      }
      timer = window.setTimeout(async () => {
        try {
          const res = await fetch(`/api/places?q=${encodeURIComponent(q)}`);
          if (!res.ok) return;
          const data = await res.json();
          renderList(Array.isArray(data.places) ? data.places : []);
        } catch {
          close();
        }
      }, 200);
    });

    inputEl.addEventListener("keydown", (e) => {
      if (dropdownEl.hidden || currentOptions.length === 0) return;
      const btns = Array.from(dropdownEl.querySelectorAll(".place-option"));
      if (e.key === "ArrowDown") {
        e.preventDefault();
        focusedIdx = (focusedIdx + 1) % btns.length;
        btns.forEach((b, i) => b.classList.toggle("is-focused", i === focusedIdx));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        focusedIdx = (focusedIdx - 1 + btns.length) % btns.length;
        btns.forEach((b, i) => b.classList.toggle("is-focused", i === focusedIdx));
      } else if (e.key === "Enter" && focusedIdx >= 0) {
        e.preventDefault();
        choose(currentOptions[focusedIdx]);
      } else if (e.key === "Escape") {
        close();
      }
    });

    document.addEventListener("click", (e) => {
      if (!dropdownEl.contains(e.target) && e.target !== inputEl) close();
    });

    return {
      getSelected: () => selected,
      setSelected: (p) => { selected = p ? { ...p } : null; if (p) inputEl.value = p.label; },
      ensureResolved: async () => {
        if (selected) return selected;
        const q = inputEl.value.trim();
        if (q.length < 2) return null;
        try {
          const res = await fetch(`/api/places?q=${encodeURIComponent(q)}`);
          if (!res.ok) return null;
          const data = await res.json();
          if (data.places && data.places.length > 0) {
            choose(data.places[0]);
            return selected;
          }
        } catch {}
        return null;
      },
    };
  };

  const CHENNAI_DEFAULT = {
    id: 1683,
    label: "Chennai, Tamil Nadu, India",
    place_name: "Chennai",
    latitude: 13.0827,
    longitude: 80.2707,
    timezone: 5.5,
    timezone_name: "Asia/Kolkata",
  };

  /* ---- 1. Home Snapshot & Rasi Strip ---- */
  const todayIsoDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  let homeSnapData = null;
  const loadHomeSnapshot = async () => {
    try {
      const d = todayIsoDate();
      const [panRes, horaRes] = await Promise.all([
        fetch(`/api/panchang?date=${encodeURIComponent(d)}&lat=13.0827&lon=80.2707&tz=5.5&city=Chennai`),
        fetch(`/api/hora?date=${encodeURIComponent(d)}&lat=13.0827&lon=80.2707&tz=5.5&city=Chennai`),
      ]);
      const pan = panRes.ok ? await panRes.json() : null;
      const hora = horaRes.ok ? await horaRes.json() : null;
      homeSnapData = { pan, hora };
      renderHomeSnapshot();
    } catch {}
  };

  const renderHomeSnapshot = () => {
    if (!homeSnapData) return;
    const { pan, hora } = homeSnapData;
    if (pan && pan.ok) {
      document.getElementById("snap-sunrise").textContent = pan.sunrise?.time12 || "—";
      document.getElementById("snap-sunset").textContent = pan.sunset?.time12 || "—";
      document.getElementById("snap-tithi").textContent = pick(I18N.tithis[pan.tithi.index]);
      document.getElementById("snap-nakshatra").textContent = pick(I18N.nakshatras[pan.nakshatra.index]);
      document.getElementById("snap-rahu").textContent = `${pan.periods.rahuKalam.start.time12} – ${pan.periods.rahuKalam.end.time12}`;
    }
    if (hora && hora.ok) {
      const cur = hora.horas.find((h) => h.isCurrent) || hora.horas[0];
      document.getElementById("snap-hora").textContent = `${pick(I18N.planets[cur.ruler])} (${cur.start.time12})`;
    }
  };

  const renderHomeRasiStrip = () => {
    const strip = document.getElementById("home-rasi-strip");
    if (!strip) return;
    strip.innerHTML = I18N.signs.map((s, idx) => `
      <button type="button" class="rasi-tile" data-pick-sign="${idx}">
        <img src="${s.img}" alt="" width="56" height="56" loading="lazy">
        <strong>${escapeHtml(pick(s))}</strong>
        <span>${escapeHtml(state.lang === "ta" ? s.rulerTa : s.rulerEn)}</span>
      </button>
    `).join("");

    strip.querySelectorAll("[data-pick-sign]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedSignIndex = Number(btn.getAttribute("data-pick-sign"));
        window.location.hash = "#horoscope";
        navigate("horoscope", true);
        renderHoroscopeView();
      });
    });
  };

  /* ---- 2. Birth Chart / Kundli ---- */
  const chartDobEl = document.getElementById("chart-dob");
  bindDobMask(chartDobEl);

  const chartTimeCtrl = bindTimeWidget({
    hourEl: document.getElementById("chart-hour"),
    minEl: document.getElementById("chart-min"),
    ampmAttr: "data-chart-ampm",
    unknownCheckbox: document.getElementById("chart-unknown-time"),
  });

  const chartManualToggle = document.getElementById("chart-manual-toggle");
  const chartManualFields = document.getElementById("chart-manual-fields");
  const chartLatEl = document.getElementById("chart-lat");
  const chartLonEl = document.getElementById("chart-lon");
  const chartTzEl = document.getElementById("chart-tz");
  const chartPlaceStatus = document.getElementById("chart-place-status");

  if (chartManualToggle && chartManualFields) {
    chartManualToggle.addEventListener("change", () => {
      chartManualFields.hidden = !chartManualToggle.checked;
    });
  }

  const chartPlacePicker = createPlacePicker({
    inputEl: document.getElementById("chart-place"),
    dropdownEl: document.getElementById("chart-place-dropdown"),
    defaultPlace: null,
    onSelect: (p) => {
      chartLatEl.value = p.latitude;
      chartLonEl.value = p.longitude;
      chartTzEl.value = p.timezone;
      if (chartPlaceStatus) {
        chartPlaceStatus.textContent = `${p.label} · ${p.latitude.toFixed(2)}°, ${p.longitude.toFixed(2)}° (UTC${p.timezone >= 0 ? "+" : ""}${p.timezone})`;
      }
    },
  });

  const SOUTH_GRID = [
    11, 0, 1, 2,
    10, -1, -2, 3,
    9, -3, -4, 4,
    8, 7, 6, 5,
  ];

  const NORTH_COORDS = [
    { x: 280, y: 126 }, // House 1 (Top diamond)
    { x: 140, y: 54 },  // House 2 (Top-left upper)
    { x: 68, y: 138 },  // House 3 (Top-left left)
    { x: 142, y: 274 }, // House 4 (Left diamond)
    { x: 68, y: 416 },  // House 5 (Bottom-left left)
    { x: 140, y: 492 }, // House 6 (Bottom-left lower)
    { x: 280, y: 414 }, // House 7 (Bottom diamond)
    { x: 420, y: 492 }, // House 8 (Bottom-right lower)
    { x: 492, y: 416 }, // House 9 (Bottom-right right)
    { x: 418, y: 274 }, // House 10 (Right diamond)
    { x: 492, y: 138 }, // House 11 (Top-right right)
    { x: 420, y: 54 },  // House 12 (Top-right upper)
  ];

  const EAST_SIGN_COORDS = [
    { x: 280, y: 82 },  // 0 Aries (top-center)
    { x: 126, y: 50 },  // 1 Taurus (top-left upper)
    { x: 58, y: 128 },  // 2 Gemini (top-left lower)
    { x: 92, y: 274 },  // 3 Cancer (mid-left)
    { x: 58, y: 424 },  // 4 Leo (bottom-left upper)
    { x: 126, y: 496 }, // 5 Virgo (bottom-left lower)
    { x: 280, y: 462 }, // 6 Libra (bottom-center)
    { x: 434, y: 496 }, // 7 Scorpio (bottom-right lower)
    { x: 502, y: 424 }, // 8 Sagittarius (bottom-right upper)
    { x: 468, y: 274 }, // 9 Capricorn (mid-right)
    { x: 502, y: 128 }, // 10 Aquarius (top-right lower)
    { x: 434, y: 50 },  // 11 Pisces (top-right upper)
  ];

  const getDivisionalSignIndex = (body, mode) => {
    if (mode === "d1") return body.rasiIndex;
    if (body.divisions && Number.isInteger(body.divisions[mode])) return body.divisions[mode];
    return body.rasiIndex;
  };

  const formatPlanetTag = (b) => {
    const isNode = b.id === "rahu" || b.id === "ketu";
    if (state.lang === "ta") {
      const fullTa = pick(I18N.planets[b.id]) || b.code;
      const parts = [fullTa];
      if (b.retrograde && !isNode) parts.push(`(${t("statusRetro")})`);
      if (b.combust) parts.push(t("chartCombustTag"));
      return parts.join(" ");
    }
    const r = b.retrograde && !isNode ? "(R)" : "";
    const c = b.combust ? "(C)" : "";
    return `${b.code}${r}${c}`;
  };

  const formatPlanetTooltip = (b, signIdx) => {
    const name = pick(I18N.planets[b.id]);
    const signName = pick(I18N.signs[Number.isInteger(signIdx) ? signIdx : b.rasiIndex]);
    const isNode = b.id === "rahu" || b.id === "ketu";
    const extras = [];
    if (b.retrograde && !isNode) extras.push(t("statusRetro"));
    if (b.combust) extras.push(t("chartCombustTag").replace(/[()]/g, ""));
    return `${name} — ${signName} ${b.degFormatted}${extras.length ? ` (${extras.join(", ")})` : ""}`;
  };

  const formatAyanamsaDisplay = (mode) => {
    if (state.lang === "ta") {
      const mapTa = { lahiri: "லஹிரி", kp: "கே.பி", raman: "பி.வி. ராமன்", tropical: "சாயனம்" };
      return mapTa[mode] || mode.toUpperCase();
    }
    return String(mode || "").toUpperCase();
  };

  const formatChartSubjectTitle = (chart) => {
    if (chart.subject.name === "Chart") {
      return state.lang === "ta" ? "உங்கள் ஜாதகம்" : "Your Birth Chart";
    }
    return chart.subject.name;
  };

  const renderSvgTagLines = (bodies, x, yStart, signIdx) => {
    if (!bodies.length) return "";
    const perLine = state.lang === "ta" ? 1 : 2;
    const stepY = state.lang === "ta" ? 14 : 15;
    const fontSize = state.lang === "ta" ? 10.5 : 12;
    const lines = [];
    for (let i = 0; i < bodies.length; i += perLine) {
      const group = bodies.slice(i, i + perLine);
      lines.push({
        label: group.map(formatPlanetTag).join(" "),
        tip: group.map((b) => formatPlanetTooltip(b, signIdx)).join(" | "),
        isLagna: group.some((b) => b.id === "lagna"),
      });
    }
    const baseOffset = state.lang === "ta" && bodies.length > 2 ? -((bodies.length - 2) * 6) : 0;
    return lines.map((item, idx) => `
      <text class="svg-planet-text" x="${x}" y="${yStart + baseOffset + idx * stepY}" text-anchor="middle" fill="${item.isLagna ? "#8D5F1A" : "#131C3A"}" font-size="${fontSize}" font-weight="600">
        <title>${escapeHtml(item.tip)}</title>${escapeHtml(item.label)}
      </text>
    `).join("");
  };

  const renderSouthChartHtml = (chart, mode) => {
    const byRasi = Array.from({ length: 12 }, () => []);
    for (const b of chart.bodies) {
      byRasi[getDivisionalSignIndex(b, mode)].push(b);
    }

    const divMeta = I18N.divisionalCharts[mode] || I18N.divisionalCharts.d1;
    const cells = SOUTH_GRID.map((rIdx) => {
      if (rIdx < 0) {
        if (rIdx === -1) {
          return `<div class="rasi-center"><strong>${escapeHtml(formatChartSubjectTitle(chart))}</strong><span>${escapeHtml(pick(divMeta))}<br>${escapeHtml(formatAyanamsaDisplay(chart.calculation.ayanamsaMode))} ${chart.calculation.ayanamsaDeg.toFixed(2)}°</span></div>`;
        }
        return "";
      }
      const sign = I18N.signs[rIdx];
      const signName = pick(sign);
      const cellSummary = byRasi[rIdx].length
        ? `${signName}: ${byRasi[rIdx].map(formatPlanetTag).join(", ")}`
        : `${signName}: ${t("chartEmptyHouse")}`;
      const pills = byRasi[rIdx].map((b) => {
        const tag = formatPlanetTag(b);
        const tip = formatPlanetTooltip(b, rIdx);
        return `<span class="planet-pill ${b.id === "lagna" ? "is-lagna" : ""}" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}">${escapeHtml(tag)}</span>`;
      }).join("");
      const isMoon = mode === "d1" && rIdx === chart.summary.moonRasiIndex;
      return `
        <div class="rasi-cell ${isMoon ? "is-moon" : ""}" aria-label="${escapeHtml(cellSummary)}">
          <span class="rasi-cell-label">${escapeHtml(signName)}</span>
          <div class="rasi-cell-planets">${pills}</div>
        </div>
      `;
    }).join("");

    return `<div class="south-chart-wrap ${state.chartZoom === "large" ? "chart-zoom-large" : ""}" role="region" aria-label="${escapeHtml(`${t("styleSouth")} — ${pick(divMeta)}`)}"><div class="south-chart">${cells}</div></div>`;
  };

  const renderNorthChartSvg = (chart, mode) => {
    const lagnaBody = chart.bodies.find((b) => b.id === "lagna");
    const anchorRasi = lagnaBody
      ? getDivisionalSignIndex(lagnaBody, mode)
      : chart.summary.moonRasiIndex;
    const divMeta = I18N.divisionalCharts[mode] || I18N.divisionalCharts.d1;

    const byHouse = Array.from({ length: 12 }, () => []);
    for (const b of chart.bodies) {
      const sIdx = getDivisionalSignIndex(b, mode);
      const houseIdx = ((sIdx - anchorRasi + 12) % 12);
      byHouse[houseIdx].push(b);
    }

    const labels = NORTH_COORDS.map((pos, hIdx) => {
      const sIdx = (anchorRasi + hIdx) % 12;
      const signNum = sIdx + 1;
      const signName = pick(I18N.signs[sIdx]);
      const bodyMarkup = renderSvgTagLines(byHouse[hIdx], pos.x, pos.y + 12, sIdx);
      const groupAria = `${hIdx + 1} (${signName}): ${byHouse[hIdx].length ? byHouse[hIdx].map(formatPlanetTag).join(", ") : t("chartEmptyHouse")}`;
      return `
        <g role="group" aria-label="${escapeHtml(groupAria)}">
          <title>${escapeHtml(groupAria)}</title>
          <text x="${pos.x}" y="${pos.y - 6}" text-anchor="middle" fill="#8D5F1A" font-size="11" font-weight="700">${signNum}</text>
          ${bodyMarkup}
        </g>
      `;
    }).join("");

    const chartAria = `${t("styleNorth")} — ${pick(divMeta)} (${chart.bodies.map((b) => formatPlanetTooltip(b, getDivisionalSignIndex(b, mode))).join("; ")})`;

    return `
      <div class="chart-svg-wrap ${state.chartZoom === "large" ? "chart-zoom-large" : ""}">
        <svg class="chart-svg" viewBox="0 0 560 560" role="img" aria-label="${escapeHtml(chartAria)}">
          <rect x="4" y="4" width="552" height="552" fill="#FFFDF9" stroke="#8D5F1A" stroke-width="2"/>
          <line x1="4" y1="4" x2="556" y2="556" stroke="#CBBFA8" stroke-width="1.5"/>
          <line x1="556" y1="4" x2="4" y2="556" stroke="#CBBFA8" stroke-width="1.5"/>
          <polygon points="280,4 556,280 280,556 4,280" fill="none" stroke="#8D5F1A" stroke-width="1.8"/>
          ${labels}
        </svg>
      </div>
    `;
  };

  const renderEastChartSvg = (chart, mode) => {
    const byRasi = Array.from({ length: 12 }, () => []);
    for (const b of chart.bodies) {
      byRasi[getDivisionalSignIndex(b, mode)].push(b);
    }
    const divMeta = I18N.divisionalCharts[mode] || I18N.divisionalCharts.d1;

    const labels = EAST_SIGN_COORDS.map((pos, rIdx) => {
      const signLabel = state.lang === "ta"
        ? pick(I18N.signs[rIdx])
        : `${rIdx + 1} · ${I18N.signs[rIdx].en.slice(0, 3)}`;
      const groupAria = `${pick(I18N.signs[rIdx])}: ${byRasi[rIdx].length ? byRasi[rIdx].map(formatPlanetTag).join(", ") : t("chartEmptyHouse")}`;
      return `
        <g role="group" aria-label="${escapeHtml(groupAria)}">
          <title>${escapeHtml(groupAria)}</title>
          <text x="${pos.x}" y="${pos.y - 10}" text-anchor="middle" fill="#8D5F1A" font-size="10.5" font-weight="700">${escapeHtml(signLabel)}</text>
          ${renderSvgTagLines(byRasi[rIdx], pos.x, pos.y + 7, rIdx)}
        </g>
      `;
    }).join("");

    const chartAria = `${t("styleEast")} — ${pick(divMeta)} (${chart.bodies.map((b) => formatPlanetTooltip(b, getDivisionalSignIndex(b, mode))).join("; ")})`;

    return `
      <div class="chart-svg-wrap ${state.chartZoom === "large" ? "chart-zoom-large" : ""}">
        <svg class="chart-svg" viewBox="0 0 560 560" role="img" aria-label="${escapeHtml(chartAria)}">
          <rect x="4" y="4" width="552" height="552" fill="#FFFDF9" stroke="#8D5F1A" stroke-width="2"/>
          <line x1="186" y1="4" x2="186" y2="556" stroke="#8D5F1A" stroke-width="1.5"/>
          <line x1="374" y1="4" x2="374" y2="556" stroke="#8D5F1A" stroke-width="1.5"/>
          <line x1="4" y1="186" x2="556" y2="186" stroke="#8D5F1A" stroke-width="1.5"/>
          <line x1="4" y1="374" x2="556" y2="374" stroke="#8D5F1A" stroke-width="1.5"/>
          <line x1="4" y1="4" x2="186" y2="186" stroke="#CBBFA8" stroke-width="1.3"/>
          <line x1="556" y1="4" x2="374" y2="186" stroke="#CBBFA8" stroke-width="1.3"/>
          <line x1="4" y1="556" x2="186" y2="374" stroke="#CBBFA8" stroke-width="1.3"/>
          <line x1="556" y1="556" x2="374" y2="374" stroke="#CBBFA8" stroke-width="1.3"/>
          <text x="280" y="272" text-anchor="middle" fill="#131C3A" font-size="13.5" font-weight="700">${escapeHtml(state.lang === "ta" ? pick(divMeta) : divMeta.code)}</text>
          <text x="280" y="294" text-anchor="middle" fill="#63697B" font-size="11.5">${escapeHtml(formatAyanamsaDisplay(chart.calculation.ayanamsaMode))}</text>
          ${labels}
        </svg>
      </div>
    `;
  };

  const renderChartVisual = (data, mode, style) => {
    if (style === "north") return renderNorthChartSvg(data, mode);
    if (style === "east") return renderEastChartSvg(data, mode);
    return renderSouthChartHtml(data, mode);
  };

  const renderChartOutput = (data) => {
    const out = document.getElementById("chart-output");
    if (!out || !data || !data.ok) return;

    const unknownTime = Boolean(data.subject.unknownTime);
    if (unknownTime && state.chartTab !== "d1") {
      state.chartTab = "d1";
    }

    const sum = data.summary;
    const unknownNote = unknownTime
      ? `<div class="notice-box is-warn">${escapeHtml(t("chartUnknownBanner"))}</div>`
      : "";

    const lagnaLabel = sum.lagnaRasiIndex !== null
      ? pick(I18N.signs[sum.lagnaRasiIndex])
      : t("summaryUnavailable");
    const moonSign = I18N.signs[sum.moonRasiIndex];
    const sunSign = I18N.signs[sum.sunRasiIndex];
    const nak = I18N.nakshatras[sum.nakshatraIndex];
    const dasaLord = I18N.dasaLords[sum.dasaLord];
    const db = sum.dasaBalance;
    const tithi = I18N.tithis[sum.tithiIndex];

    const divKeys = Object.keys(I18N.divisionalCharts);
    const activeDivMeta = I18N.divisionalCharts[state.chartTab] || I18N.divisionalCharts.d1;
    const divOptions = divKeys.map((k) => {
      const m = I18N.divisionalCharts[k];
      const disabled = unknownTime && m.requiresTime ? "disabled" : "";
      const sel = state.chartTab === k ? "selected" : "";
      return `<option value="${k}" ${sel} ${disabled}>${escapeHtml(pick(m))}</option>`;
    }).join("");

    const rows = data.bodies.map((b) => {
      const pInfo = I18N.planets[b.id];
      const signName = pick(I18N.signs[b.rasiIndex]);
      const d9Name = unknownTime ? "—" : pick(I18N.signs[b.navamsaIndex]);
      const nakName = pick(I18N.nakshatras[b.nakshatraIndex]);
      const dignityText = b.dignity ? pick(I18N.dignity[b.dignity]) : "—";
      const aspectText = b.aspects && b.aspects.length ? b.aspects.join(", ") : "—";
      const motion = b.id === "rahu" || b.id === "ketu"
        ? t("statusNode")
        : b.retrograde
          ? t("statusRetro")
          : t("statusDirect");
      const combustBadge = b.combust ? ` <span class="badge-inline">${escapeHtml(t("chartCombustTag"))}</span>` : "";
      return `
        <tr>
          <td><strong>${escapeHtml(pick(pInfo))}</strong></td>
          <td>${escapeHtml(signName)}</td>
          <td>${b.house !== null && b.house !== undefined ? b.house : "—"}</td>
          <td>${escapeHtml(b.degFormatted)}</td>
          <td>${escapeHtml(nakName)} (${b.pada})</td>
          <td>${escapeHtml(d9Name)}</td>
          <td><span class="dignity-badge is-${escapeHtml(b.dignity || "neutral")}">${escapeHtml(dignityText)}</span></td>
          <td>${escapeHtml(aspectText)}</td>
          <td>${escapeHtml(motion)}${combustBadge}</td>
        </tr>
      `;
    }).join("");

    const housesSection = !unknownTime && Array.isArray(data.houses) && data.houses.length === 12
      ? `
        <h3 style="font-family:var(--font-display);margin:20px 0 8px;">${escapeHtml(t("chartCuspsTitle"))}</h3>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>${escapeHtml(t("chartHouseCol"))}</th>
                <th>${escapeHtml(t("chartCuspCol"))}</th>
                <th>${escapeHtml(t("chartLordCol"))}</th>
                <th>${escapeHtml(t("chartOccupantsCol"))}</th>
              </tr>
            </thead>
            <tbody>
              ${data.houses.map((h) => {
                const occNames = h.occupants && h.occupants.length
                  ? h.occupants.map((id) => pick(I18N.planets[id])).join(", ")
                  : t("chartEmptyHouse");
                return `
                  <tr>
                    <td><strong>${h.house}</strong></td>
                    <td>${escapeHtml(pick(I18N.signs[h.rasiIndex]))} (${escapeHtml(h.cuspFormatted)})</td>
                    <td>${escapeHtml(pick(I18N.planets[h.lord]))}</td>
                    <td>${escapeHtml(occNames)}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      `
      : "";

    const meaningText = state.lang === "ta"
      ? `உங்கள் சந்திர ராசி ${moonSign.ta}, ஜென்ம நட்சத்திரம் ${nak.ta} (${sum.nakshatraPada}-ஆம் பாதம்). சூரியன் ${sunSign.ta} ராசியில் உள்ளார். ${sum.lagnaRasiIndex !== null ? `உங்கள் லக்னம் ${I18N.signs[sum.lagnaRasiIndex].ta} ஆகும்.` : "பிறந்த நேரம் தெரியாததால் லக்னம் கணக்கிடப்படவில்லை."}`
      : `Your Moon resides in ${moonSign.en} (${moonSign.vedicEn}) in the ${nak.en} nakshatra (Pada ${sum.nakshatraPada}), while the Sun is in ${sunSign.en}. ${sum.lagnaRasiIndex !== null ? `Your rising sign (Lagna) is ${I18N.signs[sum.lagnaRasiIndex].en}.` : "Lagna is omitted because exact birth time was marked unknown."}`;

    const chartDisplayName = data.subject.name === "Chart"
      ? (state.lang === "ta" ? "உங்கள் ஜாதகம்" : "Your Birth Chart")
      : data.subject.name;

    const divFocusText = state.lang === "ta" ? activeDivMeta.focusTa : activeDivMeta.focusEn;

    const dasaBalanceText = state.lang === "ta"
      ? `${db.years} ஆ ${db.months} மா ${db.days} நா`
      : `${db.years}y ${db.months}m ${db.days}d`;

    out.innerHTML = `
      <div class="chart-toolbar">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);">${escapeHtml(chartDisplayName)}</h2>
          <div style="font-size:0.86rem;color:var(--ink-500);">
            ${escapeHtml(data.subject.dob)} · ${data.subject.btime ? escapeHtml(data.subject.btime) : escapeHtml(t("summaryUnavailable"))} · ${escapeHtml(data.subject.cityName || `${data.subject.latitude}°, ${data.subject.longitude}°`)}
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <a class="btn btn-brass btn-sm" href="#analysis" data-route="analysis">${escapeHtml(t("chartGoAnalysis"))}</a>
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.print()">${escapeHtml(t("btnPrintChart"))}</button>
        </div>
      </div>

      ${unknownNote}

      <div class="chart-summary-cards">
        <div class="summary-stat"><span>${escapeHtml(t("summaryLagna"))}</span><strong>${escapeHtml(lagnaLabel)}</strong></div>
        <div class="summary-stat"><span>${escapeHtml(t("summaryMoonSign"))}</span><strong>${escapeHtml(pick(moonSign))}</strong></div>
        <div class="summary-stat"><span>${escapeHtml(t("summaryNak"))}</span><strong>${escapeHtml(pick(nak))} (${sum.nakshatraPada})</strong></div>
        <div class="summary-stat"><span>${escapeHtml(t("summaryDasa"))}</span><strong>${escapeHtml(pick(dasaLord))} ${escapeHtml(dasaBalanceText)}</strong></div>
        <div class="summary-stat"><span>${escapeHtml(t("summarySunSign"))}</span><strong>${escapeHtml(pick(sunSign))}</strong></div>
        <div class="summary-stat"><span>${escapeHtml(t("summaryTithi"))}</span><strong>${escapeHtml(pick(tithi))}</strong></div>
      </div>

      <div class="chart-controls-bar">
        <div class="field-group">
          <label>${escapeHtml(t("chartStyleLabel"))}</label>
          <div class="tabs-bar" style="margin:0;">
            <button type="button" class="tab-btn" data-chart-style="south" aria-selected="${state.chartStyle === "south"}">${escapeHtml(t("styleSouth"))}</button>
            <button type="button" class="tab-btn" data-chart-style="north" aria-selected="${state.chartStyle === "north"}">${escapeHtml(t("styleNorth"))}</button>
            <button type="button" class="tab-btn" data-chart-style="east" aria-selected="${state.chartStyle === "east"}">${escapeHtml(t("styleEast"))}</button>
          </div>
        </div>
        <div class="field-group">
          <label for="chart-div-select">${escapeHtml(t("chartDivSelectLabel"))}</label>
          <select id="chart-div-select">${divOptions}</select>
        </div>
        <div class="field-group">
          <label>${escapeHtml(t("chartZoomLabel"))}</label>
          <div class="tabs-bar" style="margin:0;">
            <button type="button" class="tab-btn" data-chart-zoom="standard" aria-selected="${state.chartZoom === "standard"}">${escapeHtml(t("zoomStandard"))}</button>
            <button type="button" class="tab-btn" data-chart-zoom="large" aria-selected="${state.chartZoom === "large"}">${escapeHtml(t("zoomLarge"))}</button>
          </div>
        </div>
      </div>

      <p style="margin:0 0 10px;font-size:0.9rem;color:var(--ink-700);"><strong>${escapeHtml(pick(activeDivMeta))}:</strong> ${escapeHtml(divFocusText)}</p>

      ${activeDivMeta.sensitive ? `<div class="notice-box is-warn" style="margin-bottom:14px;">${escapeHtml(t("chartSensitiveWarn"))}</div>` : ""}
      ${unknownTime ? `<div class="notice-box" style="margin-bottom:14px;">${escapeHtml(t("chartDivLocked"))}</div>` : ""}

      ${renderChartVisual(data, state.chartTab, state.chartStyle)}

      <div class="chart-legend-box">
        <strong>${escapeHtml(t("chartLegendTitle"))}:</strong> ${escapeHtml(t("chartLegendText"))}
      </div>

      <div class="table-scroll" style="margin-top:16px;">
        <table class="data-table">
          <thead>
            <tr>
              <th>${escapeHtml(t("chartTablePlanet"))}</th>
              <th>${escapeHtml(t("chartTableSign"))}</th>
              <th>${escapeHtml(t("chartTableHouse"))}</th>
              <th>${escapeHtml(t("chartTableDeg"))}</th>
              <th>${escapeHtml(t("chartTableNak"))}</th>
              <th>${escapeHtml(t("chartTableD9"))}</th>
              <th>${escapeHtml(t("chartTableDignity"))}</th>
              <th>${escapeHtml(t("chartTableAspects"))}</th>
              <th>${escapeHtml(t("chartTableStatus"))}</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>

      ${housesSection}

      <div class="notice-box" style="margin-top:16px;">
        <strong>${escapeHtml(t("chartMeaningTitle"))}</strong><br>
        ${escapeHtml(meaningText)}
      </div>

      <div class="notice-box" style="margin-bottom:0;">
        <strong>${escapeHtml(t("chartAssumptionsTitle"))}:</strong>
        ${escapeHtml(data.calculation.library)} v${escapeHtml(data.calculation.libraryVersion)} (${escapeHtml(data.calculation.license)} License) ·
        ${escapeHtml(data.calculation.ayanamsaMode.toUpperCase())} (${escapeHtml(data.calculation.ayanamsaFormatted)}) ·
        ${escapeHtml(data.calculation.houseSystem)} · Mean Lunar Nodes.
      </div>
    `;

    out.querySelectorAll("[data-chart-style]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chartStyle = btn.getAttribute("data-chart-style");
        renderChartOutput(state.lastChart);
      });
    });
    out.querySelectorAll("[data-chart-zoom]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chartZoom = btn.getAttribute("data-chart-zoom");
        renderChartOutput(state.lastChart);
      });
    });
    out.querySelector("#chart-div-select")?.addEventListener("change", (e) => {
      state.chartTab = e.target.value;
      renderChartOutput(state.lastChart);
    });
  };

  const chartForm = document.getElementById("chart-form");
  if (chartForm) {
    chartForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const dobErr = document.getElementById("chart-dob-error");
      const timeErr = document.getElementById("chart-time-error");
      const placeErr = document.getElementById("chart-place-error");
      [dobErr, timeErr, placeErr].forEach((el) => { if (el) { el.hidden = true; el.textContent = ""; } });

      const dob = chartDobEl.value.trim();
      if (!validateDob(dob)) {
        dobErr.textContent = t("errInvalidDate");
        dobErr.hidden = false;
        chartDobEl.focus();
        return;
      }

      const timeRes = chartTimeCtrl.getTime();
      if (timeRes.error) {
        timeErr.textContent = t("errInvalidTime");
        timeErr.hidden = false;
        return;
      }

      let place = chartPlacePicker.getSelected();
      if (!place && !chartManualToggle.checked) {
        place = await chartPlacePicker.ensureResolved();
      }

      const lat = Number(place && !chartManualToggle.checked ? place.latitude : chartLatEl.value);
      const lon = Number(place && !chartManualToggle.checked ? place.longitude : chartLonEl.value);
      const tz = Number(place && !chartManualToggle.checked ? place.timezone : chartTzEl.value);

      if (!place && !chartManualToggle.checked) {
        placeErr.textContent = t("errMissingPlace");
        placeErr.hidden = false;
        return;
      }
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180 || !Number.isFinite(tz)) {
        placeErr.textContent = t("errInvalidCoords");
        placeErr.hidden = false;
        return;
      }

      const out = document.getElementById("chart-output");
      out.innerHTML = `<div class="notice-box">${escapeHtml(t("chartLoading"))}</div>`;

      try {
        const res = await fetch("/api/chart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: document.getElementById("chart-name").value.trim(),
            dob,
            btime: timeRes.btime,
            unknownTime: timeRes.unknownTime,
            cityName: (place && place.label) || document.getElementById("chart-place").value.trim() || `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
            latitude: lat,
            longitude: lon,
            timezone: tz,
            timezoneName: (place && place.timezone_name) || `UTC${tz >= 0 ? "+" : ""}${tz}`,
            ayanamsaMode: document.getElementById("chart-ayanamsa").value,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          out.innerHTML = `<div class="notice-box is-error">${escapeHtml(t("errServer"))}</div>`;
          return;
        }
        state.lastChart = data;
        state.lastTransits = null;
        state.selectedMahadashaIdx = null;
        renderChartOutput(data);
        renderAnalysisView();
      } catch {
        out.innerHTML = `<div class="notice-box is-error">${escapeHtml(t("errServer"))}</div>`;
      }
    });

    document.getElementById("chart-reset")?.addEventListener("click", () => {
      document.getElementById("chart-name").value = "";
      chartDobEl.value = "";
      chartTimeCtrl.reset();
      document.getElementById("chart-place").value = "";
      chartPlacePicker.setSelected(null);
      if (chartPlaceStatus) chartPlaceStatus.textContent = "";
      state.lastChart = null;
      state.lastTransits = null;
      state.selectedMahadashaIdx = null;
      renderAnalysisView();
      document.getElementById("chart-output").innerHTML = `
        <h2 style="margin-top:0;font-family:var(--font-display);">${escapeHtml(t("chartEmptyTitle"))}</h2>
        <p style="color:var(--ink-700);">${escapeHtml(t("chartEmptyDesc"))}</p>
      `;
    });
  }

  /* ---- 2B. Predictions & Analysis View ---- */
  const formatIsoShort = (val) => {
    if (!val) return "—";
    if (typeof val === "object") {
      if (val.date) return val.date;
      if (val.iso) return val.iso.slice(0, 10);
    }
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
  };

  const loadAnalysisTransits = async (customIsoDate) => {
    if (!state.lastChart) return;
    const targetDate = customIsoDate || state.transitDate || todayIsoDate();
    state.transitDate = targetDate;
    try {
      const res = await fetch("/api/transits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          natalChart: state.lastChart,
          targetDate,
          timezone: state.lastChart.subject.timezone ?? 5.5,
          ayanamsaMode: state.lastChart.calculation.ayanamsaMode || "lahiri",
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok) {
        state.lastTransits = data;
        renderAnalysisView();
      }
    } catch {}
  };

  const renderAnalysisView = () => {
    const emptyEl = document.getElementById("analysis-empty");
    const workEl = document.getElementById("analysis-workspace");
    const subjectBar = document.getElementById("analysis-subject-bar");
    const contentEl = document.getElementById("analysis-content");
    if (!emptyEl || !workEl || !contentEl) return;

    const chart = state.lastChart;
    if (!chart || !chart.ok) {
      emptyEl.hidden = false;
      workEl.hidden = true;
      return;
    }

    emptyEl.hidden = true;
    workEl.hidden = false;

    const moonSign = I18N.signs[chart.summary.moonRasiIndex];
    const lagnaText = chart.summary.lagnaRasiIndex !== null
      ? pick(I18N.signs[chart.summary.lagnaRasiIndex])
      : t("summaryUnavailable");
    const displayName = chart.subject.name === "Chart"
      ? (state.lang === "ta" ? "உங்கள் ஜாதகம்" : "Your Birth Chart")
      : chart.subject.name;

    subjectBar.innerHTML = `
      <div>
        <strong>${escapeHtml(t("analysisForPrefix"))} ${escapeHtml(displayName)}</strong> ·
        ${escapeHtml(t("summaryMoonSign"))}: ${escapeHtml(pick(moonSign))} ·
        ${escapeHtml(t("summaryLagna"))}: ${escapeHtml(lagnaText)}
      </div>
      <a class="btn btn-secondary btn-sm" href="#chart" data-route="chart">${escapeHtml(t("navChart"))}</a>
    `;

    document.querySelectorAll("[data-analysis-tab]").forEach((btn) => {
      btn.setAttribute("aria-selected", btn.getAttribute("data-analysis-tab") === state.analysisTab ? "true" : "false");
    });

    const tab = state.analysisTab;
    if (tab === "dasa") {
      const timeline = chart.dasaTimeline || [];
      const curIdx = timeline.findIndex((d) => d.isCurrent);
      if (state.selectedMahadashaIdx === null || state.selectedMahadashaIdx >= timeline.length) {
        state.selectedMahadashaIdx = curIdx >= 0 ? curIdx : 0;
      }
      const activeMaha = timeline[state.selectedMahadashaIdx] || timeline[0];

      const mahaButtons = timeline.map((d, idx) => {
        const lordName = pick(I18N.dasaLords[d.lord]);
        const isSel = idx === state.selectedMahadashaIdx;
        const yearsLabel = state.lang === "ta" ? `${d.years} ஆண்டு` : `${d.years}y`;
        return `
          <button type="button" class="dasa-row-btn ${isSel ? "is-selected" : ""}" data-maha-idx="${idx}">
            <span>
              <strong>${escapeHtml(lordName)}</strong> (${escapeHtml(yearsLabel)})
              ${d.isCurrent ? `<span class="badge-inline">${escapeHtml(t("dasaActiveBadge"))}</span>` : ""}
            </span>
            <span style="font-size:0.84rem;color:var(--ink-700);">${formatIsoShort(d.start)} – ${formatIsoShort(d.end)}</span>
          </button>
        `;
      }).join("");

      const antarRows = activeMaha
        ? activeMaha.antardasas.map((a) => `
          <tr class="${a.isCurrent ? "is-current-row" : ""}">
            <td>
              <strong>${escapeHtml(pick(I18N.dasaLords[activeMaha.lord]))} / ${escapeHtml(pick(I18N.dasaLords[a.lord]))}</strong>
              ${a.isCurrent ? `<span class="badge-inline">${escapeHtml(t("dasaActiveBadge"))}</span>` : ""}
            </td>
            <td>${formatIsoShort(a.start)} – ${formatIsoShort(a.end)}</td>
          </tr>
        `).join("")
        : "";

      contentEl.innerHTML = `
        <div class="notice-box" style="margin-bottom:16px;">${escapeHtml(t("dasaSystemNote"))}</div>
        <div class="dasa-grid">
          <div>${mahaButtons}</div>
          <div>
            <h2 style="margin:0 0 10px;font-family:var(--font-display);font-size:1.25rem;">
              ${escapeHtml(t("antardasaTitle"))}: ${activeMaha ? escapeHtml(pick(I18N.dasaLords[activeMaha.lord])) : ""}
            </h2>
            <div class="table-scroll">
              <table class="data-table">
                <thead><tr><th>${escapeHtml(t("dasaLordCol"))}</th><th>${escapeHtml(t("dasaPeriodCol"))}</th></tr></thead>
                <tbody>${antarRows}</tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      contentEl.querySelectorAll("[data-maha-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.selectedMahadashaIdx = Number(btn.getAttribute("data-maha-idx"));
          renderAnalysisView();
        });
      });
    } else if (tab === "transits") {
      const trDate = state.transitDate || todayIsoDate();
      const trData = state.lastTransits;
      const rows = trData && trData.ok
        ? trData.transits.map((tr) => `
          <tr>
            <td><strong>${escapeHtml(pick(I18N.planets[tr.id]))}</strong>${tr.retrograde && tr.id !== "rahu" && tr.id !== "ketu" ? ` (${escapeHtml(t("statusRetro"))})` : ""}</td>
            <td>${escapeHtml(pick(I18N.signs[tr.rasiIndex]))} · ${escapeHtml(tr.degFormatted)} (${escapeHtml(pick(I18N.nakshatras[tr.nakshatraIndex]))} ${tr.pada})</td>
            <td>${tr.fromMoonHouse !== null ? tr.fromMoonHouse : "—"}</td>
            <td>${tr.fromLagnaHouse !== null ? tr.fromLagnaHouse : "—"}</td>
          </tr>
        `).join("")
        : `<tr><td colspan="4">${escapeHtml(t("chartLoading"))}</td></tr>`;

      contentEl.innerHTML = `
        <div class="notice-box">${escapeHtml(t("transitExplain"))}</div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:14px 0;">
          <div class="field-group" style="max-width:220px;">
            <label for="analysis-transit-date">${escapeHtml(t("transitDateLabel"))}</label>
            <input id="analysis-transit-date" type="date" value="${escapeHtml(trDate)}">
          </div>
          <button type="button" class="btn btn-primary" id="btn-load-transits">${escapeHtml(t("btnLoadTransits"))}</button>
        </div>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>${escapeHtml(t("transitColPlanet"))}</th>
                <th>${escapeHtml(t("transitColSign"))}</th>
                <th>${escapeHtml(t("transitColFromMoon"))}</th>
                <th>${escapeHtml(t("transitColFromLagna"))}</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;

      contentEl.querySelector("#btn-load-transits")?.addEventListener("click", () => {
        const val = contentEl.querySelector("#analysis-transit-date")?.value || todayIsoDate();
        loadAnalysisTransits(val);
      });
    } else if (tab === "yogas") {
      const items = chart.yogasAndDoshas || [];
      const cards = items.map((item) => {
        const info = I18N.yogasInfo[item.id] || {};
        const name = state.lang === "ta" ? info.nameTa : info.nameEn;
        const rule = state.lang === "ta" ? info.ruleTa : info.ruleEn;
        const meaning = state.lang === "ta" ? info.meaningTa : info.meaningEn;
        const pillClass = item.present
          ? (item.category === "dosha" ? "is-caution" : "is-ok")
          : "is-muted";
        return `
          <article class="analysis-item-card ${item.present ? "is-present" : ""}">
            <div class="compat-item-head">
              <strong>${escapeHtml(name || item.id)}</strong>
              <span class="status-pill ${pillClass}">${escapeHtml(item.present ? t("yogaPresent") : t("yogaAbsent"))}</span>
            </div>
            <p style="margin:0 0 6px;font-size:0.82rem;color:var(--ink-500);">${escapeHtml(rule || "")}</p>
            <p style="margin:0;font-size:0.88rem;color:var(--ink-700);">${escapeHtml(meaning || "")}</p>
          </article>
        `;
      }).join("");

      contentEl.innerHTML = `
        <div class="notice-box">${escapeHtml(t("yogaSystemNote"))}</div>
        <div class="analysis-cards-grid">${cards}</div>
      `;
    } else if (tab === "ashtakavarga") {
      const av = chart.ashtakavarga;
      const savCells = (av.sav || []).map((score, idx) => `
        <div class="sav-cell ${score >= 28 ? "is-strong" : ""}">
          <span>${escapeHtml(pick(I18N.signs[idx]))}</span>
          <strong>${score}</strong>
        </div>
      `).join("");

      const bavPlanets = Object.keys(av.bav || {});
      const bavRows = bavPlanets.map((pId) => `
        <tr>
          <td><strong>${escapeHtml(pick(I18N.planets[pId]))}</strong></td>
          ${av.bav[pId].map((v) => `<td>${v}</td>`).join("")}
        </tr>
      `).join("");

      contentEl.innerHTML = `
        <div class="notice-box">${escapeHtml(t("ashtakavargaExplain"))}</div>
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
          <h2 style="margin:0;font-family:var(--font-display);font-size:1.25rem;">${escapeHtml(t("ashtakavargaSavLabel"))}</h2>
          <span class="status-pill is-ok">${escapeHtml(t("ashtakavargaTotalLabel"))}: ${av.totalBindus}</span>
        </div>
        <div class="sav-bar">${savCells}</div>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>${escapeHtml(t("chartTablePlanet"))}</th>
                ${I18N.signs.map((s) => `<th>${escapeHtml(state.lang === "ta" ? pick(s) : s.en.slice(0, 3))}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${bavRows}
              <tr>
                <td><strong>${escapeHtml(state.lang === "ta" ? "சர்வ மொத்தம்" : "SAV")}</strong></td>
                ${(av.sav || []).map((v) => `<td><strong>${v}</strong></td>`).join("")}
              </tr>
            </tbody>
          </table>
        </div>
      `;
    } else if (tab === "houses") {
      if (chart.subject.unknownTime || !chart.houses || chart.houses.length === 0) {
        contentEl.innerHTML = `<div class="notice-box is-warn">${escapeHtml(t("housesNeedTime"))}</div>`;
      } else {
        const cards = chart.houses.map((h) => {
          const hm = I18N.housesMeanings[h.house - 1];
          const occNames = h.occupants && h.occupants.length
            ? h.occupants.map((id) => pick(I18N.planets[id])).join(", ")
            : t("chartEmptyHouse");
          return `
            <article class="analysis-item-card is-present">
              <div class="compat-item-head">
                <strong>${escapeHtml(state.lang === "ta" ? hm.nameTa : hm.nameEn)}</strong>
                <span class="status-pill is-muted">${escapeHtml(pick(I18N.signs[h.rasiIndex]))}</span>
              </div>
              <p style="margin:0 0 6px;font-size:0.84rem;color:var(--brass-700);font-weight:600;">
                ${escapeHtml(t("chartLordCol"))}: ${escapeHtml(pick(I18N.planets[h.lord]))} · ${escapeHtml(t("chartOccupantsCol"))}: ${escapeHtml(occNames)}
              </p>
              <p style="margin:0;font-size:0.88rem;color:var(--ink-700);">${escapeHtml(state.lang === "ta" ? hm.descTa : hm.descEn)}</p>
            </article>
          `;
        }).join("");

        contentEl.innerHTML = `
          <div class="notice-box">${escapeHtml(t("housesExplain"))}</div>
          <div class="analysis-cards-grid">${cards}</div>
        `;
      }
    }
  };

  document.querySelectorAll("[data-analysis-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.analysisTab = btn.getAttribute("data-analysis-tab");
      renderAnalysisView();
      if (state.analysisTab === "transits" && state.lastChart && !state.lastTransits) {
        loadAnalysisTransits();
      }
    });
  });

  /* ---- 3. Horoscope View ---- */
  const horoDateEl = document.getElementById("horo-date");
  if (horoDateEl) {
    state.horoDate = todayIsoDate();
    horoDateEl.value = state.horoDate;
  }

  const loadHoroscopeSky = async () => {
    const targetDate = state.horoDate || todayIsoDate();
    try {
      const res = await fetch("/api/transits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          natalChart: state.lastChart || null,
          targetDate,
          timezone: 5.5,
          ayanamsaMode: state.lastChart?.calculation?.ayanamsaMode || "lahiri",
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok) {
        state.horoSkyTransits = data;
        renderHoroscopeView();
      }
    } catch {}
  };

  const renderHoroscopeView = () => {
    const grid = document.getElementById("horo-sign-grid");
    if (!grid) return;

    grid.innerHTML = I18N.signs.map((s, idx) => `
      <button type="button" class="rasi-tile ${idx === state.selectedSignIndex ? "is-selected" : ""}" data-horo-sign="${idx}">
        <img src="${s.img}" alt="" width="56" height="56" loading="lazy">
        <strong>${escapeHtml(pick(s))}</strong>
        <span>${escapeHtml(state.lang === "ta" ? s.rulerTa : s.rulerEn)}</span>
      </button>
    `).join("");

    grid.querySelectorAll("[data-horo-sign]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedSignIndex = Number(btn.getAttribute("data-horo-sign"));
        renderHoroscopeView();
      });
    });

    document.querySelectorAll("[data-horo-mode]").forEach((tab) => {
      tab.setAttribute("aria-selected", tab.getAttribute("data-horo-mode") === state.horoMode ? "true" : "false");
    });

    const sign = I18N.signs[state.selectedSignIndex];
    document.getElementById("horo-sign-title").textContent = pick(sign);
    const elem = state.lang === "ta" ? sign.elementTa : sign.elementEn;
    const ruler = state.lang === "ta" ? sign.rulerTa : sign.rulerEn;
    document.getElementById("horo-sign-meta").textContent = `${t("horoElement")}: ${elem} · ${t("horoRuler")}: ${ruler}`;

    const refIso = state.horoDate || todayIsoDate();
    const refDateObj = new Date(`${refIso}T00:00:00`);
    const formattedDate = Number.isNaN(refDateObj.getTime())
      ? refIso
      : refDateObj.toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" });
    const periodLabel = t(state.horoPeriod === "weekly" ? "horoWeekly" : state.horoPeriod === "monthly" ? "horoMonthly" : "horoDaily");
    document.getElementById("horo-date-context").textContent = `${periodLabel} · ${formattedDate}`;

    const skyEl = document.getElementById("horo-sky-context");
    if (skyEl && state.horoSkyTransits && state.horoSkyTransits.ok) {
      const sunTr = state.horoSkyTransits.transits.find((x) => x.id === "sun");
      const moonTr = state.horoSkyTransits.transits.find((x) => x.id === "moon");
      const jupTr = state.horoSkyTransits.transits.find((x) => x.id === "jupiter");
      if (sunTr && moonTr && jupTr) {
        skyEl.textContent = `${t("horoSkyContext")} ${pick(I18N.planets.sun)}: ${pick(I18N.signs[sunTr.rasiIndex])} · ${pick(I18N.planets.moon)}: ${pick(I18N.signs[moonTr.rasiIndex])} · ${pick(I18N.planets.jupiter)}: ${pick(I18N.signs[jupTr.rasiIndex])}`;
        skyEl.hidden = false;
      }
    }

    const basisEl = document.getElementById("horo-personal-basis");
    const cardsEl = document.getElementById("horo-cards-grid");

    if (state.horoMode === "personal") {
      if (!state.lastChart || !state.lastChart.ok) {
        basisEl.className = "notice-box is-warn";
        basisEl.textContent = t("horoPersonalNeedChart");
        basisEl.hidden = false;
        cardsEl.innerHTML = "";
      } else {
        const chart = state.lastChart;
        const mSign = I18N.signs[chart.summary.moonRasiIndex];
        const lSign = chart.summary.lagnaRasiIndex !== null ? I18N.signs[chart.summary.lagnaRasiIndex] : null;
        const curMaha = (chart.dasaTimeline || []).find((d) => d.isCurrent);
        const mahaLabel = curMaha ? pick(I18N.dasaLords[curMaha.lord]) : pick(I18N.dasaLords[chart.summary.dasaLord]);
        basisEl.className = "notice-box";
        basisEl.textContent = `${t("horoPersonalBasis")} ${pick(mSign)} (${t("summaryMoonSign")}) · ${lSign ? `${pick(lSign)} (${t("summaryLagna")})` : t("summaryUnavailable")} · ${mahaLabel} ${t("tabDasa")}`;
        basisEl.hidden = false;

        const mIdx = chart.summary.moonRasiIndex;
        const transitOffsetNote = (planetId) => {
          const tr = state.horoSkyTransits?.transits?.find((x) => x.id === planetId);
          if (!tr) return "";
          const houseFromMoon = ((tr.rasiIndex - mIdx + 12) % 12) + 1;
          return state.lang === "ta"
            ? ` (உங்கள் சந்திர ராசியிலிருந்து ${houseFromMoon}-ம் இடத்தில் ${pick(I18N.planets[planetId])} சஞ்சாரம்.)`
            : ` (${pick(I18N.planets[planetId])} transits house ${houseFromMoon} from your natal Moon.)`;
        };

        cardsEl.innerHTML = `
          <article class="horo-subcard">
            <h3>${escapeHtml(t("horoCardOutlook"))}</h3>
            <p>${escapeHtml(pick(I18N.guidance[state.horoPeriod][mIdx]))}${escapeHtml(transitOffsetNote("jupiter"))}</p>
          </article>
          <article class="horo-subcard">
            <h3>${escapeHtml(t("horoCardRelationships"))}</h3>
            <p>${escapeHtml(pick(I18N.guidanceDimensions.relationships[mIdx]))}</p>
          </article>
          <article class="horo-subcard">
            <h3>${escapeHtml(t("horoCardWork"))}</h3>
            <p>${escapeHtml(pick(I18N.guidanceDimensions.work[mIdx]))}${escapeHtml(transitOffsetNote("saturn"))}</p>
          </article>
          <article class="horo-subcard">
            <h3>${escapeHtml(t("horoCardWellbeing"))}</h3>
            <p>${escapeHtml(pick(I18N.guidanceDimensions.wellbeing[mIdx]))}</p>
          </article>
        `;
      }
    } else {
      basisEl.hidden = true;
      const idx = state.selectedSignIndex;
      cardsEl.innerHTML = `
        <article class="horo-subcard">
          <h3>${escapeHtml(t("horoCardOutlook"))}</h3>
          <p>${escapeHtml(pick(I18N.guidance[state.horoPeriod][idx]))}</p>
        </article>
        <article class="horo-subcard">
          <h3>${escapeHtml(t("horoCardRelationships"))}</h3>
          <p>${escapeHtml(pick(I18N.guidanceDimensions.relationships[idx]))}</p>
        </article>
        <article class="horo-subcard">
          <h3>${escapeHtml(t("horoCardWork"))}</h3>
          <p>${escapeHtml(pick(I18N.guidanceDimensions.work[idx]))}</p>
        </article>
        <article class="horo-subcard">
          <h3>${escapeHtml(t("horoCardWellbeing"))}</h3>
          <p>${escapeHtml(pick(I18N.guidanceDimensions.wellbeing[idx]))}</p>
        </article>
      `;
    }

    document.querySelectorAll("[data-horo-period]").forEach((tab) => {
      tab.setAttribute("aria-selected", tab.getAttribute("data-horo-period") === state.horoPeriod ? "true" : "false");
    });
  };

  document.querySelectorAll("[data-horo-period]").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.horoPeriod = tab.getAttribute("data-horo-period");
      renderHoroscopeView();
    });
  });

  document.querySelectorAll("[data-horo-mode]").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.horoMode = tab.getAttribute("data-horo-mode");
      if (state.horoMode === "personal" && state.lastChart) {
        state.selectedSignIndex = state.lastChart.summary.moonRasiIndex;
      }
      renderHoroscopeView();
    });
  });

  horoDateEl?.addEventListener("change", () => {
    state.horoDate = horoDateEl.value || todayIsoDate();
    loadHoroscopeSky();
  });

  document.getElementById("horo-date-today")?.addEventListener("click", () => {
    state.horoDate = todayIsoDate();
    if (horoDateEl) horoDateEl.value = state.horoDate;
    loadHoroscopeSky();
  });

  /* ---- 4. Panchang & Muhurta ---- */
  const panDateEl = document.getElementById("pan-date");
  if (panDateEl) panDateEl.value = todayIsoDate();

  const panPlacePicker = createPlacePicker({
    inputEl: document.getElementById("pan-place"),
    dropdownEl: document.getElementById("pan-place-dropdown"),
    defaultPlace: CHENNAI_DEFAULT,
  });

  const loadPanchang = async () => {
    const out = document.getElementById("panchang-output");
    if (!out) return;
    out.innerHTML = `<div class="notice-box">${escapeHtml(t("chartLoading"))}</div>`;
    let p = panPlacePicker.getSelected();
    if (!p) p = await panPlacePicker.ensureResolved();
    if (!p) {
      out.innerHTML = `<div class="notice-box is-error">${escapeHtml(t("errMissingPlace"))}</div>`;
      return;
    }
    try {
      const dateStr = panDateEl.value || todayIsoDate();
      const url = `/api/panchang?date=${encodeURIComponent(dateStr)}&lat=${p.latitude}&lon=${p.longitude}&tz=${p.timezone}&tzName=${encodeURIComponent(p.timezone_name)}&city=${encodeURIComponent(p.label)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        out.innerHTML = `<div class="notice-box is-error">${escapeHtml(t("errServer"))}</div>`;
        return;
      }
      state.lastPanchang = data;
      renderPanchangOutput(data);
    } catch {
      out.innerHTML = `<div class="notice-box is-error">${escapeHtml(t("errServer"))}</div>`;
    }
  };

  const renderPanchangOutput = (data) => {
    const out = document.getElementById("panchang-output");
    if (!out || !data || !data.ok) return;

    const endsLabel = (dt) => (dt ? `${t("lblEndsAt")} ${dt.time12}` : "");
    const range = (r) => `${r.start.time12} – ${r.end.time12}`;

    out.innerHTML = `
      <div class="notice-box">
        <strong>${escapeHtml(t("lblShowingFor"))}</strong> ${escapeHtml(data.location.cityName)}
        (${data.location.latitude.toFixed(2)}°, ${data.location.longitude.toFixed(2)}° · ${escapeHtml(data.location.timezoneName)}) · ${escapeHtml(data.date)}
      </div>

      <div class="panchang-grid">
        <div class="panchang-card"><span>${escapeHtml(t("lblWeekday"))}</span><strong>${escapeHtml(pick(I18N.weekdays[data.weekday]))}</strong></div>
        <div class="panchang-card"><span>${escapeHtml(t("lblSunrise"))}</span><strong>${escapeHtml(data.sunrise.time12)}</strong></div>
        <div class="panchang-card"><span>${escapeHtml(t("lblSunset"))}</span><strong>${escapeHtml(data.sunset.time12)}</strong></div>
        <div class="panchang-card"><span>${escapeHtml(t("lblTithi"))}</span><strong>${escapeHtml(pick(I18N.tithis[data.tithi.index]))}</strong><small>${escapeHtml(endsLabel(data.tithi.endsAt))}</small></div>
        <div class="panchang-card"><span>${escapeHtml(t("lblNakshatra"))}</span><strong>${escapeHtml(pick(I18N.nakshatras[data.nakshatra.index]))} (${data.nakshatra.pada})</strong><small>${escapeHtml(endsLabel(data.nakshatra.endsAt))}</small></div>
        <div class="panchang-card"><span>${escapeHtml(t("lblYoga"))}</span><strong>${escapeHtml(pick(I18N.yogas[data.yoga.index]))}</strong></div>
        <div class="panchang-card"><span>${escapeHtml(t("lblKarana"))}</span><strong>${escapeHtml(pick(I18N.karanas[data.karana.index % I18N.karanas.length]))}</strong></div>
      </div>

      <div class="panchang-grid">
        <div class="panchang-card"><span>${escapeHtml(t("lblRahu"))}</span><strong>${escapeHtml(range(data.periods.rahuKalam))}</strong></div>
        <div class="panchang-card"><span>${escapeHtml(t("lblYama"))}</span><strong>${escapeHtml(range(data.periods.yamagandam))}</strong></div>
        <div class="panchang-card"><span>${escapeHtml(t("lblGulika"))}</span><strong>${escapeHtml(range(data.periods.gulikai))}</strong></div>
        <div class="panchang-card"><span>${escapeHtml(t("lblAbhijit"))}</span><strong>${escapeHtml(range(data.periods.abhijit))}</strong>${data.periods.abhijit.cautionOnWednesday ? `<small>${escapeHtml(t("lblWedCaution"))}</small>` : ""}</div>
      </div>
    `;
  };

  document.getElementById("panchang-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    loadPanchang();
  });

  /* ---- 5. Hora Schedule ---- */
  const horaDateEl = document.getElementById("hora-date");
  if (horaDateEl) horaDateEl.value = todayIsoDate();

  const horaPlacePicker = createPlacePicker({
    inputEl: document.getElementById("hora-place"),
    dropdownEl: document.getElementById("hora-place-dropdown"),
    defaultPlace: CHENNAI_DEFAULT,
  });

  const loadHora = async () => {
    const out = document.getElementById("hora-output");
    if (!out) return;
    out.innerHTML = `<div class="notice-box">${escapeHtml(t("chartLoading"))}</div>`;
    let p = horaPlacePicker.getSelected();
    if (!p) p = await horaPlacePicker.ensureResolved();
    if (!p) {
      out.innerHTML = `<div class="notice-box is-error">${escapeHtml(t("errMissingPlace"))}</div>`;
      return;
    }
    try {
      const dateStr = horaDateEl.value || todayIsoDate();
      const url = `/api/hora?date=${encodeURIComponent(dateStr)}&lat=${p.latitude}&lon=${p.longitude}&tz=${p.timezone}&tzName=${encodeURIComponent(p.timezone_name)}&city=${encodeURIComponent(p.label)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        out.innerHTML = `<div class="notice-box is-error">${escapeHtml(t("errServer"))}</div>`;
        return;
      }
      state.lastHora = data;
      renderHoraOutput(data);
    } catch {
      out.innerHTML = `<div class="notice-box is-error">${escapeHtml(t("errServer"))}</div>`;
    }
  };

  const renderHoraTableRows = (list) => list.map((h) => {
    const pInfo = I18N.planets[h.ruler];
    const toneKey = pInfo.nature === "benefic"
      ? "horaToneBenefic"
      : pInfo.nature === "active"
        ? "horaToneActive"
        : pInfo.nature === "caution"
          ? "horaToneCaution"
          : "horaToneNeutral";
    return `
      <tr class="${h.isCurrent ? "is-current-row" : ""}">
        <td>${h.index}</td>
        <td>
          ${escapeHtml(pick(pInfo))}
          ${h.isCurrent ? `<span class="badge-inline">${escapeHtml(t("horaCurrentBadge"))}</span>` : ""}
        </td>
        <td>${escapeHtml(h.start.time12)} – ${escapeHtml(h.end.time12)}</td>
        <td>${escapeHtml(t(toneKey))}</td>
      </tr>
    `;
  }).join("");

  const renderHoraOutput = (data) => {
    const out = document.getElementById("hora-output");
    if (!out || !data || !data.ok) return;
    const dayHoras = data.horas.filter((h) => h.period === "day");
    const nightHoras = data.horas.filter((h) => h.period === "night");

    out.innerHTML = `
      <div class="notice-box">
        <strong>${escapeHtml(t("lblShowingFor"))}</strong> ${escapeHtml(data.location.cityName)} (${escapeHtml(data.location.timezoneName)}) ·
        ${escapeHtml(t("lblSunrise"))}: ${escapeHtml(data.sunrise.time12)} · ${escapeHtml(t("lblSunset"))}: ${escapeHtml(data.sunset.time12)}
      </div>

      <h2 style="font-family:var(--font-display);margin:16px 0 8px;">${escapeHtml(t("horaDayGroup"))}</h2>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>${escapeHtml(t("horaColIndex"))}</th><th>${escapeHtml(t("horaColPlanet"))}</th><th>${escapeHtml(t("horaColTime"))}</th><th>${escapeHtml(t("horaColTone"))}</th></tr></thead>
          <tbody>${renderHoraTableRows(dayHoras)}</tbody>
        </table>
      </div>

      <h2 style="font-family:var(--font-display);margin:20px 0 8px;">${escapeHtml(t("horaNightGroup"))}</h2>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>${escapeHtml(t("horaColIndex"))}</th><th>${escapeHtml(t("horaColPlanet"))}</th><th>${escapeHtml(t("horaColTime"))}</th><th>${escapeHtml(t("horaColTone"))}</th></tr></thead>
          <tbody>${renderHoraTableRows(nightHoras)}</tbody>
        </table>
      </div>
    `;
  };

  document.getElementById("hora-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    loadHora();
  });

  /* ---- 6. Compatibility ---- */
  const c1Dob = document.getElementById("c1-dob");
  const c2Dob = document.getElementById("c2-dob");
  bindDobMask(c1Dob);
  bindDobMask(c2Dob);

  const c1Time = bindTimeWidget({
    hourEl: document.getElementById("c1-hour"),
    minEl: document.getElementById("c1-min"),
    ampmAttr: "data-c1-ampm",
    unknownCheckbox: document.getElementById("c1-unknown"),
  });
  const c2Time = bindTimeWidget({
    hourEl: document.getElementById("c2-hour"),
    minEl: document.getElementById("c2-min"),
    ampmAttr: "data-c2-ampm",
    unknownCheckbox: document.getElementById("c2-unknown"),
  });

  const c1Place = createPlacePicker({
    inputEl: document.getElementById("c1-place"),
    dropdownEl: document.getElementById("c1-place-dropdown"),
    defaultPlace: CHENNAI_DEFAULT,
  });
  const c2Place = createPlacePicker({
    inputEl: document.getElementById("c2-place"),
    dropdownEl: document.getElementById("c2-place-dropdown"),
    defaultPlace: CHENNAI_DEFAULT,
  });

  const renderCompatOutput = (data) => {
    const out = document.getElementById("compat-output");
    if (!out || !data || !data.ok) return;

    const p1 = data.person1;
    const p2 = data.person2;

    const cards = data.checks.map((c) => {
      const info = I18N.poruthams[c.id];
      const desc = state.lang === "ta" ? info.descTa : info.descEn;
      return `
        <article class="compat-item">
          <div class="compat-item-head">
            <strong>${escapeHtml(pick(info))}</strong>
            <span class="compat-pill ${c.pass ? "is-ok" : "is-warn"}">${escapeHtml(c.pass ? t("compatMatchedStatus") : t("compatAttentionStatus"))}</span>
          </div>
          <p style="margin:0;font-size:0.88rem;color:var(--ink-700);">${escapeHtml(desc)}</p>
        </article>
      `;
    }).join("");

    out.innerHTML = `
      <div class="panel-card">
        <h2 style="margin-top:0;font-family:var(--font-display);">${escapeHtml(t("compatMatched"))}: ${data.matchedCount} / ${data.totalChecks}</h2>
        <p style="color:var(--ink-700);margin-bottom:12px;">
          <strong>${escapeHtml(p1.subject.name)}:</strong> ${escapeHtml(pick(I18N.signs[p1.summary.moonRasiIndex]))} · ${escapeHtml(pick(I18N.nakshatras[p1.summary.nakshatraIndex]))}
          <br>
          <strong>${escapeHtml(p2.subject.name)}:</strong> ${escapeHtml(pick(I18N.signs[p2.summary.moonRasiIndex]))} · ${escapeHtml(pick(I18N.nakshatras[p2.summary.nakshatraIndex]))}
        </p>
        ${data.anyUnknownTime ? `<div class="notice-box is-warn">${escapeHtml(t("compatUnknownNote"))}</div>` : ""}
        <div class="compat-grid">${cards}</div>
      </div>
    `;
  };

  document.getElementById("compat-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("compat-error");
    errEl.hidden = true;

    if (!validateDob(c1Dob.value) || !validateDob(c2Dob.value)) {
      errEl.textContent = t("errInvalidDate");
      errEl.hidden = false;
      return;
    }
    const t1 = c1Time.getTime();
    const t2 = c2Time.getTime();
    if (t1.error || t2.error) {
      errEl.textContent = t("errInvalidTime");
      errEl.hidden = false;
      return;
    }
    const p1 = (await c1Place.ensureResolved()) || c1Place.getSelected();
    const p2 = (await c2Place.ensureResolved()) || c2Place.getSelected();
    if (!p1 || !p2) {
      errEl.textContent = t("errMissingPlace");
      errEl.hidden = false;
      return;
    }

    const out = document.getElementById("compat-output");
    out.innerHTML = `<div class="notice-box">${escapeHtml(t("chartLoading"))}</div>`;

    try {
      const res = await fetch("/api/compatibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          person1: {
            name: document.getElementById("c1-name").value.trim() || t("compatPerson1"),
            dob: c1Dob.value.trim(),
            btime: t1.btime,
            unknownTime: t1.unknownTime,
            latitude: p1.latitude,
            longitude: p1.longitude,
            timezone: p1.timezone,
            cityName: p1.label,
          },
          person2: {
            name: document.getElementById("c2-name").value.trim() || t("compatPerson2"),
            dob: c2Dob.value.trim(),
            btime: t2.btime,
            unknownTime: t2.unknownTime,
            latitude: p2.latitude,
            longitude: p2.longitude,
            timezone: p2.timezone,
            cityName: p2.label,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        out.innerHTML = `<div class="notice-box is-error">${escapeHtml(t("errServer"))}</div>`;
        return;
      }
      state.lastCompat = data;
      renderCompatOutput(data);
    } catch {
      out.innerHTML = `<div class="notice-box is-error">${escapeHtml(t("errServer"))}</div>`;
    }
  });

  /* ---- 7. Learning Library ---- */
  const renderLibraryView = () => {
    const grid = document.getElementById("library-grid");
    if (!grid) return;

    document.querySelectorAll("[data-lib-cat]").forEach((btn) => {
      btn.setAttribute("aria-selected", btn.getAttribute("data-lib-cat") === state.libCat ? "true" : "false");
    });

    const q = state.libQuery.trim().toLowerCase();
    const items = I18N.library.filter((item) => {
      if (state.libCat !== "all" && item.cat !== state.libCat) return false;
      if (!q) return true;
      return `${item.titleEn} ${item.titleTa} ${item.bodyEn} ${item.bodyTa}`.toLowerCase().includes(q);
    });

    if (items.length === 0) {
      grid.innerHTML = `<div class="notice-box">${escapeHtml(t("libEmpty"))}</div>`;
      return;
    }

    grid.innerHTML = items.map((item) => `
      <article class="library-card">
        <h3>${escapeHtml(state.lang === "ta" ? item.titleTa : item.titleEn)}</h3>
        <p>${escapeHtml(state.lang === "ta" ? item.bodyTa : item.bodyEn)}</p>
      </article>
    `).join("");
  };

  document.querySelectorAll("[data-lib-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.libCat = btn.getAttribute("data-lib-cat");
      renderLibraryView();
    });
  });

  document.getElementById("lib-search")?.addEventListener("input", (e) => {
    state.libQuery = e.target.value;
    renderLibraryView();
  });

  /* ---- 8. About, Help & Privacy ---- */
  const loadLibraryMeta = async () => {
    try {
      const res = await fetch("/api/meta");
      if (!res.ok) return;
      state.libraryMeta = await res.json();
      renderAboutView();
    } catch {}
  };

  const renderAboutView = () => {
    const el = document.getElementById("about-library-meta");
    if (el) {
      const lib = state.libraryMeta?.library;
      if (lib) {
        el.innerHTML = `
          <p style="margin:0 0 10px;"><strong>${escapeHtml(lib.name)}</strong> v${escapeHtml(lib.version)} · License: <strong>${escapeHtml(lib.license)}</strong> · <a href="${escapeHtml(lib.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lib.url)}</a></p>
          <ul style="margin:0;padding-left:20px;color:var(--ink-700);">
            ${lib.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}
          </ul>
        `;
      } else {
        el.innerHTML = `<p style="margin:0;color:var(--ink-700);">astronomy-engine v2.1.19 (MIT License)</p>`;
      }
    }

    const contactEl = document.getElementById("about-contact-body");
    if (contactEl) {
      const hasCustomContact = CFG.contactEmail || CFG.contactPhone || CFG.officeAddressEn;
      if (hasCustomContact) {
        contactEl.textContent = [CFG.contactPhone, CFG.contactEmail, state.lang === "ta" ? CFG.officeAddressTa : CFG.officeAddressEn].filter(Boolean).join(" · ");
      } else {
        contactEl.textContent = t("aboutContactEmpty");
      }
    }
  };

  /* ---- Boot ---- */
  initLang();
  const initialHash = window.location.hash.replace(/^#/, "");
  navigate(VALID_ROUTES.includes(initialHash) ? initialHash : "home", false);
  loadHomeSnapshot();
  loadLibraryMeta();
})();
