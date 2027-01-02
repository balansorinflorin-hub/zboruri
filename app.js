// Vânător de Zboruri – pagina web. Datele vin din oferte.json (scris zilnic de căutarea din GitHub Actions).
"use strict";

const LUNI = ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sep", "oct", "noi", "dec"];
const LUNI_LUNGI = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august",
  "septembrie", "octombrie", "noiembrie", "decembrie"];
const ZILE = ["dum", "lun", "mar", "mie", "joi", "vin", "sâm"];
const COMPANII = { W6: "Wizz Air", W4: "Wizz Air Malta", W9: "Wizz Air UK", FR: "Ryanair", H4: "HiSky",
  "9U": "Air Moldova", TK: "Turkish Airlines", PC: "Pegasus", LO: "LOT", OS: "Austrian", RO: "TAROM",
  "5F": "FlyOne", LH: "Lufthansa", AJ: "AJet", A3: "Aegean", FZ: "flydubai", G9: "Air Arabia" };

const TARI = { Italy: "Italia", Poland: "Polonia", Hungary: "Ungaria", Romania: "România", Turkey: "Turcia",
  "Türkiye": "Turcia", Turkiye: "Turcia", Spain: "Spania", Germany: "Germania", France: "Franța", Greece: "Grecia",
  Czechia: "Cehia", "Czech Republic": "Cehia", Slovakia: "Slovacia", "United Kingdom": "Marea Britanie",
  Portugal: "Portugalia", Netherlands: "Olanda", Belgium: "Belgia", Egypt: "Egipt", Cyprus: "Cipru",
  Croatia: "Croația", Montenegro: "Muntenegru", "United Arab Emirates": "Emiratele Arabe Unite",
  Switzerland: "Elveția", Sweden: "Suedia", Norway: "Norvegia", Denmark: "Danemarca", Finland: "Finlanda",
  Ireland: "Irlanda", Lithuania: "Lituania", Latvia: "Letonia", "North Macedonia": "Macedonia de Nord",
  Albania: "Albania", Georgia: "Georgia", Armenia: "Armenia", Azerbaijan: "Azerbaidjan", Morocco: "Maroc",
  Tunisia: "Tunisia", Jordan: "Iordania", Thailand: "Thailanda", Japan: "Japonia", "United States": "SUA",
  Austria: "Austria", Bulgaria: "Bulgaria", Serbia: "Serbia", Israel: "Israel", Malta: "Malta" };
const tara = (c) => TARI[c] || c || "";

const $ = (id) => document.getElementById(id);
const state = { data: null, tab: "all", q: "", region: "", month: "", sort: "price", maxp: 0,
  direct: false, today: false };

// „2027-01-15T13:55:00+02:00” → {d: Date (doar ziua, fără fus orar), t: "13:55"}
function parts(iso) {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(iso);
  if (!m) return null;
  return { d: new Date(+m[1], +m[2] - 1, +m[3]), t: m[4] || "" };
}
const zi = (p) => `${ZILE[p.d.getDay()]} ${p.d.getDate()} ${LUNI[p.d.getMonth()]}`;
const euro = (v) => `${Math.round(v)} €`;
const companie = (a) => (a || "").split(/,\s*/).map((c) => COMPANII[c] || c).join(", ");

function escale(n) {
  if (n == null) return "";
  return n === 0 ? "direct" : n === 1 ? "1 escală" : `${n} escale`;
}

function allOffers() {
  const out = [];
  for (const s of state.data.searches) {
    for (const o of s.offers) out.push(Object.assign({ _search: s }, o));
  }
  return out;
}

function tabOf(o) {
  return o._search.kind === "auto" ? (o.section === "citybreak" ? "citybreak" : "main") : `s${o._search.id}`;
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  let list = allOffers().filter((o) => {
    if (state.tab !== "all" && tabOf(o) !== state.tab) return false;
    if (q && !`${o.city} ${o.country} ${tara(o.country)} ${o.airport}`.toLowerCase().includes(q)) return false;
    if (state.region && o.region !== state.region) return false;
    if (state.month && (o.month || (o.out_dep || "").slice(0, 7)) !== state.month) return false;
    if (state.maxp && o.price > state.maxp) return false;
    if (state.direct && ((o.stops_out || 0) > 0 || (o.stops_in || 0) > 0)) return false;
    if (state.today && !o.latest) return false;
    return true;
  });
  const by = {
    price: (a, b) => a.price - b.price,
    date: (a, b) => (a.out_dep || "").localeCompare(b.out_dep || ""),
    discount: (a, b) => (b.discount || 0) - (a.discount || 0),
  }[state.sort];
  // ofertele din ultima căutare primele, la egalitate
  return list.sort((a, b) => by(a, b) || (b.latest - a.latest));
}

function bookLabel(o) {
  const s = (o.source || "").toLowerCase();
  if (s.includes("kiwi")) return "Rezervă pe Kiwi";
  if (s.includes("aviasales")) return "Vezi pe Aviasales";
  if (s.includes("google")) return "Vezi pe Google";
  return "Rezervă";
}

function shareText(o) {
  const out = parts(o.out_dep), back = parts(o.in_dep);
  let t = `✈️ ${o.from_city || "Chișinău"} → ${o.city} (${tara(o.country)}) – ${euro(o.price)}`;
  if (out) t += `\n📅 ${zi(out)}` + (back ? ` – ${zi(back)}` : "");
  return t;
}

function card(o) {
  const el = $("card-tpl").content.firstElementChild.cloneNode(true);
  const q = (sel) => el.querySelector(sel);
  if (!o.latest) el.classList.add("old-run");
  q(".city").textContent = o.city;
  q(".country").textContent = [tara(o.country), o._search.kind !== "auto" ? o._search.name : ""]
    .filter(Boolean).join(" · ");
  q(".now").textContent = euro(o.price);
  if (o.normal && o.normal > o.price) {
    const s = document.createElement("s"); s.textContent = euro(o.normal);
    q(".old").append("de obicei ", s);
  }
  if (o.discount >= 1) q(".badge").textContent = `−${Math.round(o.discount)}%`;

  const out = parts(o.out_dep), back = parts(o.in_dep);
  let d = out ? `${zi(out)}${out.t ? " " + out.t : ""}` : "";
  if (back) d += ` → ${zi(back)}${back.t ? " " + back.t : ""}`;
  if (o.nights) d += ` · ${o.nights} ${o.nights === 1 ? "noapte" : "nopți"}`;
  q(".dates").textContent = d || "Date flexibile";

  const meta = [];
  if (o.from_airport && o.airport) meta.push(`${o.from_airport} → ${o.airport}`);
  const st = [escale(o.stops_out), back ? escale(o.stops_in) : ""].filter(Boolean);
  if (st.length) meta.push(st[0] === st[1] ? st[0] : st.join(" / "));
  if (o.airlines) meta.push(companie(o.airlines));
  q(".meta").textContent = meta.join(" · ");

  if (o.wizz_member_price) {
    const w = q(".wizz");
    w.hidden = false;
    w.textContent = `Cu WIZZ Discount Club: ~${euro(o.wizz_member_price)} (estimare)`;
  }
  const conf = q(".conf");
  conf.textContent = (o.confidence || o.source || "").replace(/\s*·\s*cu WIZZ.*$/, "");
  if (!o.latest && o.seen) {
    const s = parts(o.seen);
    const span = document.createElement("span");
    span.className = "seen";
    span.textContent = ` · găsit pe ${s.d.getDate()} ${LUNI[s.d.getMonth()]}, poate s-a schimbat`;
    conf.append(span);
  }

  const book = q(".book");
  const first = o.url || Object.values(o.links || {})[0];
  if (first) {
    book.href = first;
    book.textContent = o.url ? bookLabel(o) : "Caută biletul";
  } else book.remove();

  q(".share").addEventListener("click", async () => {
    const text = shareText(o), url = o.url || (o.links && o.links["Google Flights"]) || location.href;
    try {
      if (navigator.share) await navigator.share({ title: `Zbor ${o.city}`, text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); alert("Copiat – lipește-l unde vrei."); }
    } catch (e) { /* utilizatorul a renunțat */ }
  });

  const links = q(".links");
  for (const [name, url] of Object.entries(o.links || {})) {
    const a = document.createElement("a");
    a.href = url; a.target = "_blank"; a.rel = "noopener"; a.textContent = name;
    links.append(a);
  }
  if (!links.children.length) q(".compare").remove();
  return el;
}

function render() {
  const list = $("list");
  list.replaceChildren();
  const items = filtered();
  if (!items.length) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = allOffers().length ? "Nicio ofertă cu aceste filtre. Încearcă să lărgești prețul sau luna."
      : "Încă nu sunt oferte. Revino după căutarea de dimineață.";
    list.append(p);
    return;
  }
  const frag = document.createDocumentFragment();
  items.forEach((o) => frag.append(card(o)));
  list.append(frag);
}

function buildTabs() {
  const all = allOffers();
  const count = (t) => all.filter((o) => t === "all" || tabOf(o) === t).length;
  const tabs = [["all", "Toate"]];
  if (all.some((o) => tabOf(o) === "main")) tabs.push(["main", "Oferte zilnice"]);
  if (all.some((o) => tabOf(o) === "citybreak")) tabs.push(["citybreak", "City break"]);
  for (const s of state.data.searches) if (s.kind !== "auto" && s.offers.length) tabs.push([`s${s.id}`, s.name]);
  const nav = $("tabs");
  nav.replaceChildren();
  if (tabs.length < 3) { nav.hidden = true; return; }
  for (const [id, label] of tabs) {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-pressed", String(state.tab === id));
    b.append(label);
    const n = document.createElement("span"); n.className = "n"; n.textContent = count(id);
    b.append(n);
    b.addEventListener("click", () => { state.tab = id; buildTabs(); render(); });
    nav.append(b);
  }
}

function buildFilters() {
  const all = allOffers();
  const regions = new Map(), months = new Set();
  for (const o of all) {
    if (o.region) regions.set(o.region, o.region_name || o.region);
    const m = o.month || (o.out_dep || "").slice(0, 7);
    if (m) months.add(m);
  }
  for (const [k, v] of regions) $("region").add(new Option(v, k));
  for (const m of [...months].sort()) {
    const [y, mm] = m.split("-");
    $("month").add(new Option(`${LUNI_LUNGI[+mm - 1]} ${y}`, m));
  }
  const max = Math.max(50, ...all.map((o) => o.price));
  const top = Math.ceil(max / 10) * 10;
  $("maxp").max = top; $("maxp").value = top;
  const showMax = () => { $("maxp-v").textContent = +$("maxp").value >= top ? "oricât" : euro(+$("maxp").value); };
  showMax();

  const on = (id, ev, fn) => $(id).addEventListener(ev, () => { fn($(id)); render(); });
  on("q", "input", (e) => { state.q = e.value; });
  on("region", "change", (e) => { state.region = e.value; });
  on("month", "change", (e) => { state.month = e.value; });
  on("sort", "change", (e) => { state.sort = e.value; });
  on("maxp", "input", (e) => { state.maxp = +e.value >= top ? 0 : +e.value; showMax(); });
  on("direct", "change", (e) => { state.direct = e.checked; });
  on("today", "change", (e) => { state.today = e.checked; });
}

function showUpdated() {
  const times = state.data.searches.map((s) => s.updated).filter(Boolean).sort();
  const last = parts(times[times.length - 1] || state.data.generated);
  $("updated").textContent = last
    ? `Actualizat ${zi(last)}${last.t ? ", ora " + last.t : ""} · din ${state.data.origin === "KIV" ? "Chișinău" : state.data.origin}`
    : "Zboruri ieftine din Chișinău";
}

function installHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  if (!ios || standalone || localStorage.getItem("install-ascuns")) return;
  $("install").hidden = false;
  $("install-close").addEventListener("click", () => {
    $("install").hidden = true; localStorage.setItem("install-ascuns", "1");
  });
}

async function main() {
  installHint();
  if (matchMedia("(min-width: 700px)").matches) $("more").open = true;
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  try {
    const r = await fetch(`oferte.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    state.data = await r.json();
  } catch (e) {
    $("updated").textContent = "Nu am putut încărca ofertele. Verifică internetul și reîncearcă.";
    return;
  }
  showUpdated();
  buildTabs();
  buildFilters();
  render();
}
main();
