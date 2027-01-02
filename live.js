// Vânător de Zboruri – căutare la cerere și căutări programate (prin serverul mic; fără Telegram).
"use strict";

const API = (window.VANATOR_API || "").replace(/\/+$/, "");
const ZILE_UI = ["L", "Ma", "Mi", "J", "V", "S", "D"];          // 0=Luni (ca în aplicația de pe calculator)
const toKiwi = (d) => (d + 1) % 7;                               // Kiwi: 0=Duminică
const fromKiwi = (d) => (d + 6) % 7;
const live = { pw: localStorage.getItem("parola") || "", searches: [], editing: null, timer: null };

async function api(path, opts = {}) {
  const r = await fetch(API + path, {
    ...opts, headers: { "Content-Type": "application/json", "X-Parola": live.pw, ...(opts.headers || {}) },
  });
  let data = null;
  try { data = await r.json(); } catch (e) { /* fără corp */ }
  if (!r.ok) {
    const err = new Error((data && data.error) || `Eroare ${r.status}`);
    err.status = r.status;
    throw err;
  }
  return data;
}

// ------------------------------------------------------------------ formular comun (căutare / programare)

function nextMonths(n = 12) {
  const out = [], d = new Date();
  d.setDate(1);
  for (let i = 0; i < n; i++) {
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    d.setMonth(d.getMonth() + 1);
  }
  return out;
}

function buildForm(form, withSchedule) {
  const months = nextMonths().map((m) => {
    const [y, mm] = m.split("-");
    return `<label><input type="checkbox" name="months" value="${m}"> ${LUNI[+mm - 1]} ${y.slice(2)}</label>`;
  }).join("");
  const days = (name) => ZILE_UI.map((z, i) =>
    `<label><input type="checkbox" name="${name}" value="${i}"> ${z}</label>`).join("");
  form.className = "form";
  form.innerHTML = `
    ${withSchedule ? `<label>Numele căutării <input type="text" name="name" maxlength="80" placeholder="ex. Italia în martie"></label>` : ""}
    <div class="grid2">
      <label>De la <input type="text" name="origin" placeholder="oraș, țară sau cod" autocapitalize="words"></label>
      <label>Spre <input type="text" name="destination" placeholder="oriunde" autocapitalize="words"></label>
    </div>
    <p class="hint">Începe să scrii un oraș, o țară sau un cod (ex. Iași, Milano, Italia, VIE) și alege din listă;
      poți pune mai multe, despărțite prin virgulă. Sub câmp vezi exact aeroporturile căutate. Gol la „Spre” = oriunde.</p>
    <div class="seg">
      <label><input type="radio" name="trip" value="return"> Dus-întors</label>
      <label><input type="radio" name="trip" value="oneway"> Doar dus</label>
    </div>
    <fieldset><legend>Când</legend>
      <div class="seg">
        <label><input type="radio" name="date_mode" value="months"> Luni alese</label>
        <label><input type="radio" name="date_mode" value="fixed"> Între date</label>
        <label><input type="radio" name="date_mode" value="rolling"> Următoarele zile</label>
      </div>
      <div data-mode="months" class="pills">${months}</div>
      <div data-mode="fixed" class="grid2">
        <label>Plecare de la <input type="date" name="date_start"></label>
        <label>până la <input type="date" name="date_end"></label>
      </div>
      <div data-mode="rolling" class="grid2">
        <label>Peste (zile) <input type="number" name="days_from" min="0" max="365"></label>
        <label>până la (zile) <input type="number" name="days_to" min="1" max="365"></label>
      </div>
      <div class="grid2" data-ret>
        <label>Nopți minim <input type="number" name="nights_min" min="0" max="30"></label>
        <label>Nopți maxim <input type="number" name="nights_max" min="0" max="60"></label>
      </div>
      <label>Zile de plecare (nimic bifat = oricare)</label><div class="pills">${days("fly_days")}</div>
      <div data-ret><label>Zile de întoarcere</label><div class="pills">${days("ret_fly_days")}</div></div>
    </fieldset>
    <fieldset><legend>Pasageri și bagaje</legend>
      <div class="grid2">
        <label>Adulți <input type="number" name="adults" min="1" max="9"></label>
        <label>Copii <input type="number" name="children" min="0" max="8"></label>
        <label>Troler (bagaj de mână) <select name="hand_bags"><option value="0">Fără</option><option value="1">Da</option></select></label>
        <label>Bagaje de cală <select name="hold_bags"><option value="0">Fără</option><option value="1">1</option><option value="2">2</option></select></label>
      </div>
    </fieldset>
    <fieldset><legend>Filtre</legend>
      <div class="grid3">
        <label>Escale <select name="max_stops"><option value="-1">Oricâte</option><option value="0">Direct</option>
          <option value="1">Max. 1</option><option value="2">Max. 2</option></select></label>
        <label>Preț maxim € <input type="number" name="max_price" min="0" placeholder="oricât"></label>
        <label>Rezultate <input type="number" name="max_results" min="1" max="50"></label>
      </div>
      <label>Reducere minimă față de prețul obișnuit (%) <input type="number" name="min_discount" min="0" max="95"></label>
      <label class="check"><input type="checkbox" name="one_for_city"> Doar cel mai ieftin zbor pentru fiecare oraș</label>
      <label class="check"><input type="checkbox" name="use_google"> Verifică primele 3 și pe Google Flights</label>
    </fieldset>
    ${withSchedule ? `<fieldset><legend>Program</legend>
      <div class="seg">
        <label><input type="radio" name="sch_type" value="daily"> Zilnic</label>
        <label><input type="radio" name="sch_type" value="weekly"> În anumite zile</label>
        <label><input type="radio" name="sch_type" value="manual"> Doar manual</label>
      </div>
      <div data-sch="weekly" class="pills">${days("sch_days")}</div>
      <label data-sch="time">Ora (Chișinău) <input type="time" name="sch_time"></label>
      <label class="check"><input type="checkbox" name="enabled"> Activă</label>
    </fieldset>` : ""}`;
  const refresh = () => {
    const f = form.elements;
    const mode = f.date_mode.value;
    form.querySelectorAll("[data-mode]").forEach((el) => { el.hidden = el.dataset.mode !== mode; });
    form.querySelectorAll("[data-ret]").forEach((el) => { el.hidden = f.trip.value !== "return"; });
    if (withSchedule) {
      form.querySelector('[data-sch="weekly"]').hidden = f.sch_type.value !== "weekly";
      form.querySelector('[data-sch="time"]').hidden = f.sch_type.value === "manual";
    }
  };
  attachPlace(form.elements.origin);
  attachPlace(form.elements.destination);
  form.addEventListener("change", refresh);
  form._refresh = refresh;
}

const DEFAULTS = { origin: "KIV", destination: "", trip: "return", date_mode: "months", months: [],
  days_from: 1, days_to: 90, date_start: "", date_end: "", nights_min: 2, nights_max: 7, fly_days: [],
  ret_fly_days: [], max_stops: -1, adults: 1, children: 0, hand_bags: 0, hold_bags: 0, max_price: 0,
  min_discount: 0, one_for_city: true, max_results: 20, use_google: false, enabled: true,
  schedule: { type: "daily", time: "09:00", days: [0, 1, 2, 3, 4, 5, 6], hours: 6 } };

function fillForm(form, s) {
  s = { ...DEFAULTS, ...s, schedule: { ...DEFAULTS.schedule, ...(s.schedule || {}) } };
  if (!s.months.length && s.date_mode === "months") s.months = nextMonths(3).slice(1);
  const f = form.elements;
  const set = (n, v) => { if (f[n]) f[n].value = v; };
  ["name", "origin", "date_start", "date_end", "days_from", "days_to", "nights_min", "nights_max", "adults",
    "children", "hand_bags", "hold_bags", "max_stops", "max_results", "min_discount"].forEach((n) => set(n, s[n] ?? ""));
  set("destination", s.destination === "anywhere" ? "" : s.destination);
  set("max_price", s.max_price ? s.max_price : "");
  set("trip", s.trip);
  set("date_mode", s.date_mode);
  const tick = (n, vals) => form.querySelectorAll(`[name="${n}"]`).forEach((c) => { c.checked = vals.includes(Number(c.value)); });
  form.querySelectorAll('[name="months"]').forEach((c) => { c.checked = s.months.includes(c.value); });
  tick("fly_days", s.fly_days.map(fromKiwi));
  tick("ret_fly_days", s.ret_fly_days.map(fromKiwi));
  f.one_for_city.checked = !!s.one_for_city;
  f.use_google.checked = !!s.use_google;
  if (f.sch_type) {
    set("sch_type", s.schedule.type === "interval" ? "daily" : s.schedule.type);
    set("sch_time", s.schedule.time);
    tick("sch_days", s.schedule.days);
    f.enabled.checked = s.enabled !== false;
  }
  form._refresh();
  f.origin._showInfo && f.origin._showInfo();
  f.destination._showInfo && f.destination._showInfo();
}

function readForm(form) {
  const f = form.elements;
  const num = (n, d = 0) => { const v = parseFloat(f[n].value); return Number.isFinite(v) ? v : d; };
  const checked = (n) => [...form.querySelectorAll(`[name="${n}"]:checked`)].map((c) => c.value);
  const s = {
    origin: placeForSearch(f.origin.value) || "KIV", destination: placeForSearch(f.destination.value) || "anywhere",
    trip: f.trip.value || "return", date_mode: f.date_mode.value || "months", months: checked("months"),
    date_start: f.date_start.value, date_end: f.date_end.value || f.date_start.value,
    days_from: num("days_from", 1), days_to: num("days_to", 90), nights_min: num("nights_min", 2),
    nights_max: num("nights_max", 7), fly_days: checked("fly_days").map((d) => toKiwi(+d)),
    ret_fly_days: checked("ret_fly_days").map((d) => toKiwi(+d)), max_stops: num("max_stops", -1),
    adults: num("adults", 1), children: num("children", 0), hand_bags: num("hand_bags"), hold_bags: num("hold_bags"),
    max_price: num("max_price"), min_discount: num("min_discount"), max_results: num("max_results", 20),
    one_for_city: f.one_for_city.checked, use_google: f.use_google.checked,
  };
  if (f.name) {
    s.name = f.name.value.trim() || `${s.origin} → ${s.destination === "anywhere" ? "oriunde" : s.destination}`;
    s.enabled = f.enabled.checked;
    s.schedule = { type: f.sch_type.value || "daily", time: f.sch_time.value || "09:00",
      days: checked("sch_days").map(Number), hours: 6 };
    if (s.schedule.type === "weekly" && !s.schedule.days.length) s.schedule.days = [0, 1, 2, 3, 4, 5, 6];
  }
  return s;
}

function validate(s) {
  if (s.date_mode === "months" && !s.months.length) return "Alege cel puțin o lună.";
  if (s.date_mode === "fixed" && !s.date_start) return "Alege data de plecare.";
  return "";
}

// ------------------------------------------------------------------ autentificare și secțiuni

function showView(name) {
  document.querySelectorAll("#views button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === name)));
  const shown = name !== "oferte" && !live.ok ? "cauta" : name;     // fără parolă: formularul de intrare
  for (const v of ["oferte", "cauta", "programate"]) $(`view-${v}`).hidden = v !== shown;
  if (name === "programate" && live.ok) loadSearches();
  window.scrollTo(0, 0);
}

function showQuota(used, limit) {
  $("quota").textContent = `Căutarea durează de obicei 1–3 minute. Azi: ${used} din ${limit} căutări.`;
}

async function login(pw) {
  live.pw = pw;
  const r = await api("/api/login", { method: "POST" });
  localStorage.setItem("parola", pw);
  live.ok = true;
  $("login").hidden = true;
  $("search-panel").hidden = false;
  showQuota(r.used, r.limit);
}

function needLogin(msg) {
  live.ok = false;
  $("login").hidden = false;
  $("search-panel").hidden = true;
  $("login-err").textContent = msg || "";
}

// ------------------------------------------------------------------ căutare la cerere

function showResults(r, box) {
  box.replaceChildren();
  const fake = { kind: "live", name: "" };
  const offers = (r.offers || []).map((o) => Object.assign({ _search: fake, latest: true }, o));
  if (!offers.length) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = r.status === "error" ? "Căutarea n-a reușit (sursele nu au răspuns). Mai încearcă o dată."
      : "N-am găsit zboruri pentru aceste criterii. Încearcă alte date sau mai multe nopți.";
    box.append(p);
    return;
  }
  offers.sort((a, b) => a.price - b.price).forEach((o) => box.append(card(o)));
}

async function runSearch(s) {
  const err = validate(s);
  const job = $("job");
  job.hidden = false;
  if (err) { job.textContent = err; return; }
  clearInterval(live.timer);
  $("go").disabled = true;
  $("results").replaceChildren();
  job.innerHTML = '<span class="spin"></span><span id="job-text">Pornesc căutarea…</span>';
  try {
    const r = await api("/api/search", { method: "POST", body: JSON.stringify({ search: s }) });
    showQuota(r.used, r.limit);
    const t0 = Date.now();
    live.timer = setInterval(async () => {
      const sec = Math.round((Date.now() - t0) / 1000);
      $("job-text").textContent = `Caut în Kiwi, Aviasales și Google Flights… ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
      if (sec % 5) return;
      try {
        const j = await api(`/api/job/${r.id}`);
        if (j.status === "running" && sec < 900) return;
        clearInterval(live.timer);
        $("go").disabled = false;
        job.textContent = j.status === "running" ? "Căutarea durează prea mult. Încearcă din nou mai târziu."
          : `Gata: ${(j.offers || []).length === 1 ? "1 rezultat" : `${(j.offers || []).length} rezultate`}.`;
        showResults(j, $("results"));
      } catch (e) { /* încă nu e scris; reîncerc */ }
    }, 1000);
  } catch (e) {
    $("go").disabled = false;
    if (e.status === 401) return needLogin("Parola nu mai e valabilă.");
    job.textContent = e.message;
  }
}

// ------------------------------------------------------------------ căutări programate

function schedText(s) {
  const sch = s.schedule || {};
  if (sch.type === "manual") return "Doar manual";
  if (sch.type === "weekly" && (sch.days || []).length < 7) return `${(sch.days || []).map((d) => ZILE_UI[d]).join(", ")} la ${sch.time}`;
  return `Zilnic la ${sch.time || "09:00"}`;
}

function describe(s) {
  const dest = s.destination === "anywhere" ? "oriunde" : s.destination;
  let when = "";
  if (s.date_mode === "months") when = (s.months || []).map((m) => LUNI[+m.slice(5) - 1]).join(", ");
  else if (s.date_mode === "fixed") when = `${s.date_start} – ${s.date_end}`;
  else when = `peste ${s.days_from}–${s.days_to} zile`;
  const n = s.trip === "return" ? ` · ${s.nights_min}–${s.nights_max} nopți` : " · doar dus";
  return `${s.origin} → ${dest} · ${when}${n}${s.max_price ? ` · max ${s.max_price} €` : ""}`;
}

function renderSearches() {
  const box = $("sched-list");
  box.replaceChildren();
  if (!live.searches.length) {
    const p = document.createElement("p"); p.className = "muted";
    p.textContent = "Nu ai încă nicio căutare programată.";
    box.append(p);
  }
  live.searches.forEach((s, i) => {
    const el = document.createElement("div");
    el.className = "sched" + (s.enabled === false ? " off" : "");
    const h = document.createElement("h3"); h.textContent = s.name;
    const d = document.createElement("p"); d.className = "muted"; d.style.margin = 0; d.textContent = describe(s);
    const w = document.createElement("p"); w.className = "hint"; w.style.margin = 0;
    w.textContent = (s.enabled === false ? "Oprită · " : "") + schedText(s);
    const row = document.createElement("div"); row.className = "row2";
    const btn = (label, fn, cls = "") => {
      const b = document.createElement("button"); b.type = "button"; b.className = `btn ${cls}`;
      b.textContent = label; b.addEventListener("click", fn); row.append(b);
    };
    btn("Rulează acum", () => { showView("cauta"); fillForm($("search-form"), s); runSearch(readForm($("search-form"))); });
    btn("Editează", () => editSearch(i));
    btn("Șterge", async () => {
      if (!confirm(`Ștergi căutarea „${s.name}”?`)) return;
      live.searches.splice(i, 1); await saveSearches();
    }, "danger");
    el.append(h, d, w, row);
    box.append(el);
  });
}

async function loadSearches() {
  try { live.searches = await api("/api/searches"); renderSearches(); }
  catch (e) { if (e.status === 401) { needLogin("Parola nu mai e valabilă."); showView("cauta"); } }
}

async function saveSearches() {
  live.searches = await api("/api/searches", { method: "PUT", body: JSON.stringify({ searches: live.searches }) });
  renderSearches();
}

function editSearch(i) {
  live.editing = i;
  $("sched-title").textContent = i == null ? "Căutare programată nouă" : "Editează căutarea";
  fillForm($("sched-form"), i == null ? { name: "" } : live.searches[i]);
  $("sched-panel").hidden = true;
  $("sched-edit").hidden = false;
  window.scrollTo(0, 0);
}

function closeEdit() { $("sched-edit").hidden = true; $("sched-panel").hidden = false; }

// ------------------------------------------------------------------ pornire

function startLive() {
  if (!API) return;
  $("views").hidden = false;
  document.querySelectorAll("#views button").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));
  buildForm($("search-form"), false);
  fillForm($("search-form"), {});
  buildForm($("sched-form"), true);
  $("go").addEventListener("click", () => runSearch(readForm($("search-form"))));
  $("login-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try { await login($("pw").value); } catch (e) { needLogin(e.status === 401 ? "Parolă greșită." : e.message); }
  });
  $("sched-new").addEventListener("click", () => editSearch(null));
  $("sched-cancel").addEventListener("click", closeEdit);
  $("sched-save").addEventListener("click", async () => {
    const s = readForm($("sched-form"));
    const err = validate(s);
    if (err) { alert(err); return; }
    const old = live.editing == null ? {} : live.searches[live.editing];
    const next = { ...old, ...s };
    if (live.editing == null) live.searches.push(next); else live.searches[live.editing] = next;
    try { await saveSearches(); closeEdit(); } catch (e) { alert(e.message); }
  });
  if (live.pw) login(live.pw).catch(() => needLogin()); else needLogin();
}
startLive();
