// Sugestii de orașe și aeroporturi pentru câmpurile „De la” / „Spre” + lista exactă a aeroporturilor alese.
// Date: aeroporturi.json (OurAirports, doar aeroporturi cu zboruri regulate), generat de tools/aeroporturi.py.
"use strict";

// Orașe cu mai multe aeroporturi sau scrise altfel în română. q = ce trimitem la Kiwi (nume în engleză).
const ORASE = [
  ["Chișinău", "Chisinau", ["RMO"], "MD", "kishinev"],
  ["București", "Bucharest", ["OTP", "BBU"], "RO", "bucuresti"],
  ["Iași", "Iasi", ["IAS"], "RO"], ["Suceava", "Suceava", ["SCV"], "RO"], ["Cluj-Napoca", "Cluj-Napoca", ["CLJ"], "RO", "cluj"],
  ["Timișoara", "Timisoara", ["TSR"], "RO"], ["Bacău", "Bacau", ["BCM"], "RO"], ["Brașov", "Brasov", ["GHV"], "RO"],
  ["Sibiu", "Sibiu", ["SBZ"], "RO"], ["Constanța", "Constanta", ["CND"], "RO"], ["Târgu Mureș", "Targu Mures", ["TGM"], "RO"],
  ["Craiova", "Craiova", ["CRA"], "RO"], ["Oradea", "Oradea", ["OMR"], "RO"],
  ["Milano", "Milan", ["MXP", "LIN", "BGY"], "IT", "milan"], ["Roma", "Rome", ["FCO", "CIA"], "IT", "rome"],
  ["Veneția", "Venice", ["VCE", "TSF"], "IT", "venezia venice"], ["Napoli", "Naples", ["NAP"], "IT", "naples"],
  ["Bologna", "Bologna", ["BLQ"], "IT"], ["Torino", "Turin", ["TRN"], "IT", "turin"], ["Florența", "Florence", ["FLR", "PSA"], "IT", "firenze florence"],
  ["Londra", "London", ["LHR", "LGW", "STN", "LTN", "LCY", "SEN"], "GB", "london"], ["Paris", "Paris", ["CDG", "ORY", "BVA"], "FR"],
  ["Viena", "Vienna", ["VIE"], "AT", "wien vienna"], ["Budapesta", "Budapest", ["BUD"], "HU", "budapest"],
  ["Varșovia", "Warsaw", ["WAW", "WMI"], "PL", "warszawa warsaw"], ["Cracovia", "Krakow", ["KRK"], "PL", "krakow"],
  ["Praga", "Prague", ["PRG"], "CZ", "prague praha"], ["Berlin", "Berlin", ["BER"], "DE"], ["München", "Munich", ["MUC", "FMM"], "DE", "munich munchen"],
  ["Frankfurt", "Frankfurt", ["FRA", "HHN"], "DE"], ["Barcelona", "Barcelona", ["BCN", "GRO", "REU"], "ES"],
  ["Madrid", "Madrid", ["MAD"], "ES"], ["Atena", "Athens", ["ATH"], "GR", "athens"], ["Salonic", "Thessaloniki", ["SKG"], "GR", "thessaloniki"],
  ["Istanbul", "Istanbul", ["IST", "SAW"], "TR"], ["Antalya", "Antalya", ["AYT"], "TR"], ["Sofia", "Sofia", ["SOF"], "BG"],
  ["Bruxelles", "Brussels", ["BRU", "CRL"], "BE", "brussels"], ["Amsterdam", "Amsterdam", ["AMS", "EIN"], "NL"],
  ["Lisabona", "Lisbon", ["LIS"], "PT", "lisbon"], ["Dubai", "Dubai", ["DXB", "DWC"], "AE"], ["Tel Aviv", "Tel Aviv", ["TLV"], "IL"],
  ["New York", "New York", ["JFK", "EWR", "LGA"], "US"], ["Tokyo", "Tokyo", ["HND", "NRT"], "JP"],
];

const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/ş/g, "s").replace(/ţ/g, "t");
const TARA = (() => {
  let ro, en;
  try { ro = new Intl.DisplayNames(["ro"], { type: "region" }); en = new Intl.DisplayNames(["en"], { type: "region" }); }
  catch (e) { return { ro: (c) => c, en: (c) => c }; }
  return { ro: (c) => { try { return ro.of(c); } catch (e) { return c; } }, en: (c) => { try { return en.of(c); } catch (e) { return c; } } };
})();

const loc = { airports: null, byCode: new Map(), loading: null };

function loadAirports() {
  if (!loc.loading) {
    loc.loading = fetch("aeroporturi.json").then((r) => r.json()).then((list) => {
      loc.airports = list.map(([iata, name, city, cc, size, kw]) => ({ iata, name, city, cc, size,
        hay: fold(`${iata} ${city} ${name} ${kw || ""}`) }));
      for (const a of loc.airports) loc.byCode.set(a.iata, a);
      loc.byCode.set("KIV", loc.byCode.get("RMO"));
      const ccs = [...new Set(loc.airports.map((a) => a.cc))];
      loc.countries = ccs.map((cc) => ({ cc, ro: TARA.ro(cc), en: TARA.en(cc) }))
        .map((c) => Object.assign(c, { hay: fold(`${c.ro} ${c.en}`) }));
    }).catch(() => { loc.airports = []; loc.countries = []; });
  }
  return loc.loading;
}

// Ce înseamnă un termen scris de utilizator: [{label, codes:[...]}]
function resolve(term) {
  const t = term.trim();
  if (!t || !loc.airports) return null;
  const f = fold(t);
  if (f === "anywhere" || f === "oriunde") return { label: "Oriunde", codes: [] };
  const a = loc.byCode.get(t.toUpperCase());
  if (a && t.length === 3) return { label: `${a.city}, ${TARA.ro(a.cc)}`, codes: [a.iata] };
  const city = ORASE.find((c) => fold(c[0]) === f || fold(c[1]) === f || (c[4] || "").split(" ").includes(f));
  if (city) return { label: `${city[0]}, ${TARA.ro(city[3])}`, codes: city[2] };
  const country = loc.countries.find((c) => fold(c.ro) === f || fold(c.en) === f);
  if (country) {
    const codes = loc.airports.filter((x) => x.cc === country.cc && x.size >= 2).map((x) => x.iata);
    return { label: `${country.ro} (toată țara)`, codes };
  }
  const byCity = loc.airports.filter((x) => fold(x.city) === f);
  if (byCity.length) return { label: `${byCity[0].city}, ${TARA.ro(byCity[0].cc)}`, codes: byCity.map((x) => x.iata) };
  return { label: `${t} (nerecunoscut, îl caută Kiwi după nume)`, codes: [] };
}

function suggestions(term) {
  const f = fold(term.trim());
  if (f.length < 2 || !loc.airports) return [];
  const out = [];
  for (const c of ORASE) {
    if (fold(c[0]).startsWith(f) || fold(c[1]).startsWith(f) || (c[4] || "").split(" ").some((k) => k.startsWith(f))) {
      out.push({ value: c[2].length === 1 ? c[2][0] : c[1], title: c[0],
        sub: `${TARA.ro(c[3])} · ${c[2].length > 1 ? "toate aeroporturile: " : ""}${c[2].join(", ")}` });
    }
  }
  for (const c of loc.countries) {
    if (fold(c.ro).startsWith(f) || fold(c.en).startsWith(f)) out.push({ value: c.en, title: c.ro, sub: "toată țara" });
  }
  const up = term.trim().toUpperCase();
  const exact = loc.byCode.get(up);
  const hits = loc.airports.filter((a) => a !== exact && a.hay.includes(f))
    .sort((x, y) => (Math.min(y.size, 2) - Math.min(x.size, 2)) ||
      (fold(y.city).startsWith(f) - fold(x.city).startsWith(f)) || (y.size - x.size)).slice(0, 8);
  for (const a of [exact, ...hits].filter(Boolean)) {
    if (out.some((o) => o.value === a.iata)) continue;
    out.push({ value: a.iata, title: `${a.iata} · ${a.city}`, sub: `${a.name}, ${TARA.ro(a.cc)}` });
  }
  return out.slice(0, 10);
}

// Leagă un câmp text: listă de sugestii sub el + rândul cu aeroporturile exacte
function attachPlace(input) {
  if (input._place) return;
  input._place = true;
  input.setAttribute("autocomplete", "off");
  input.setAttribute("autocorrect", "off");
  input.setAttribute("spellcheck", "false");
  const wrap = document.createElement("div"); wrap.className = "place";
  input.replaceWith(wrap); wrap.append(input);
  const list = document.createElement("ul"); list.className = "sugg"; list.hidden = true;
  const info = document.createElement("div"); info.className = "place-info";
  wrap.append(list);
  wrap.parentElement.append(info);

  const parts = () => input.value.split(",");
  const showInfo = () => {
    const terms = parts().map((s) => s.trim()).filter(Boolean);
    info.replaceChildren();
    if (!loc.airports) return;
    for (const t of terms) {
      const r = resolve(t); if (!r) continue;
      const row = document.createElement("div");
      const b = document.createElement("b"); b.textContent = r.label;
      row.append("✈ ", b);
      if (r.codes.length) {
        const shown = r.codes.slice(0, 12).map((c) => {
          const a = loc.byCode.get(c); return a ? `${c} ${a.name}` : c;
        });
        const s = document.createElement("span");
        s.textContent = ` – ${shown.join(" · ")}${r.codes.length > 12 ? ` și încă ${r.codes.length - 12}` : ""}`;
        row.append(s);
      }
      info.append(row);
    }
  };
  const close = () => { list.hidden = true; };
  const render = () => {
    const last = parts().pop();
    const items = suggestions(last);
    list.replaceChildren();
    if (!items.length) return close();
    for (const it of items) {
      const li = document.createElement("li");
      const t = document.createElement("b"); t.textContent = it.title;
      const s = document.createElement("span"); s.textContent = it.sub;
      li.append(t, s);
      li.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const p = parts(); p[p.length - 1] = (p.length > 1 ? " " : "") + it.value;
        input.value = p.join(",");
        close(); showInfo();
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
      list.append(li);
    }
    list.hidden = false;
  };
  input.addEventListener("input", () => { loadAirports().then(() => { render(); showInfo(); }); });
  input.addEventListener("focus", () => loadAirports());
  input.addEventListener("blur", () => setTimeout(close, 150));
  input._showInfo = () => loadAirports().then(showInfo);
  loadAirports().then(showInfo);
}

// Ce trimitem la Kiwi pentru textul scris (fără să fi ales din listă): nume românești/locale → engleză sau cod
function placeForSearch(text) {
  return String(text || "").split(",").map((t) => t.trim()).filter(Boolean).map((t) => {
    if (!loc.airports) return t;
    const f = fold(t);
    if (t.length === 3 && loc.byCode.get(t.toUpperCase())) return t.toUpperCase();
    const city = ORASE.find((c) => fold(c[0]) === f || fold(c[1]) === f || (c[4] || "").split(" ").includes(f));
    if (city) return city[2].length === 1 ? city[2][0] : city[1];
    const country = loc.countries.find((c) => fold(c.ro) === f || fold(c.en) === f);
    if (country) return country.en;
    const byCity = loc.airports.filter((x) => fold(x.city) === f);
    if (byCity.length === 1) return byCity[0].iata;
    return t;
  }).join(", ");
}
