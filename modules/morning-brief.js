// ─────────────────────────────────────────────────────────────
//  Morning Brief — Scriptable widget module (generic, public)
//  Weather · Calendar · Bin-day rotation
//
//  This file holds NO personal settings. Location, bin schedule and
//  options are passed in by a small loader script on the phone:
//      await importModule(path).run(CONFIG)
//  It runs entirely on the iPhone. No API keys. No accounts.
// ─────────────────────────────────────────────────────────────

// Generic defaults, used only for keys the loader does not provide.
const DEFAULTS = {
  locationName: "",
  latitude: 54.0,          // generic placeholder; the loader supplies the real location
  longitude: -2.0,
  timezone: "Europe/London",
  locale: "en_GB",
  binSchedule: [],         // e.g. [{ colour: "Blue", label: "Landfill", anchor: "YYYY-MM-DD", everyDays: 14 }]
  binDateOverrides: {},    // e.g. { "YYYY-MM-DD": "YYYY-MM-DD" } to move, or null to cancel
  binRolloverHour: 18,     // after this hour on collection day, show the next collection
  refreshMinutes: 30,
};

// Active settings (filled in by run()).
let CFG = Object.assign({}, DEFAULTS);
let BIN_SCHEDULE = [];
let BIN_DATE_OVERRIDES = {};
let BIN_ROLLOVER_HOUR = DEFAULTS.binRolloverHour;

function applyConfig(userConfig) {
  CFG = Object.assign({}, DEFAULTS, userConfig || {});
  BIN_SCHEDULE = Array.isArray(CFG.binSchedule)
    ? CFG.binSchedule.filter((b) => b && b.colour && /^\d{4}-\d{2}-\d{2}$/.test(String(b.anchor)))
    : [];
  BIN_DATE_OVERRIDES = CFG.binDateOverrides && typeof CFG.binDateOverrides === "object" ? CFG.binDateOverrides : {};
  const r = Number(CFG.binRolloverHour);
  BIN_ROLLOVER_HOUR = isFinite(r) ? r : DEFAULTS.binRolloverHour;
}

function weatherURL() {
  return "https://api.open-meteo.com/v1/forecast?latitude=" + encodeURIComponent(CFG.latitude) +
    "&longitude=" + encodeURIComponent(CFG.longitude) +
    "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m" +
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code" +
    "&timezone=" + encodeURIComponent(CFG.timezone) + "&forecast_days=2";
}
const WEATHER_CACHE = "morning-brief-weather.json";
const WEATHER_TIMEOUT = 8; // seconds

// ── COLOURS ──────────────────────────────────────────────────
const BG        = Color.dynamic(new Color("#F4F6FA"), new Color("#161B26"));
const TEXT      = Color.dynamic(new Color("#111827"), new Color("#F3F4F6"));
const SUBTEXT   = Color.dynamic(new Color("#5B6472"), new Color("#9CA3AF"));
const ACCENT    = Color.dynamic(new Color("#2563EB"), new Color("#60A5FA"));
const DIVIDER   = Color.dynamic(new Color("#D8DEE8"), new Color("#2A3242"));
const BIN_COLOURS = {
  Blue:  Color.dynamic(new Color("#1D5FD1"), new Color("#4C8DFF")),
  Green: Color.dynamic(new Color("#2E7D32"), new Color("#4CAF50")),
  Grey:  Color.dynamic(new Color("#5B6169"), new Color("#A0A7B0")),
  Brown: Color.dynamic(new Color("#7A4E2D"), new Color("#B07A4F")),
};

// ── DATE HELPERS (local calendar days, DST-safe) ─────────────
const DAY_MS = 86400000;
function dayNumber(d) { return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS); }
function parseISODate(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12, 0, 0); }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12, 0, 0); }
function isoOf(d) {
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}
function shortDate(d) {
  const f = new DateFormatter();
  f.locale = CFG.locale;
  f.dateFormat = "EEE d MMM";
  return f.string(d);
}
function hhmm(d) {
  const f = new DateFormatter();
  f.locale = CFG.locale;
  f.dateFormat = "HH:mm";
  return f.string(d);
}

// ── BIN LOGIC ────────────────────────────────────────────────
function occursOn(bin, date) {
  const t = dayNumber(date);
  const a = dayNumber(parseISODate(bin.anchor));
  if (bin.winter) {
    const from = dayNumber(parseISODate(bin.winter.from));
    const until = dayNumber(parseISODate(bin.winter.until));
    if (t >= from && t <= until) return mod(t - a, bin.everyDays) === 0;
    // Outside winter: fortnightly, kept in step with the winter anchor.
    return mod(t - a, bin.summerEveryDays) === 0;
  }
  return mod(t - a, bin.everyDays) === 0;
}
function mod(n, m) { return ((n % m) + m) % m; }

// Returns [{ date: Date, bins: [ {colour,label}, ... ] }, ...] sorted by date,
// starting from today (or tomorrow if today's collection is past rollover).
function upcomingBinDays(now, count) {
  now = now || new Date();
  count = count || 3;
  let start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  if (now.getHours() >= BIN_ROLLOVER_HOUR) start = addDays(start, 1);

  // Build a map of date -> bins for the next ~10 weeks, then apply overrides.
  const byDate = {};
  for (let i = -14; i < 80; i++) {
    const d = addDays(start, i);
    const bins = BIN_SCHEDULE.filter((b) => occursOn(b, d));
    if (bins.length) byDate[isoOf(d)] = bins.map((b) => ({ colour: b.colour, label: b.label }));
  }
  for (const from of Object.keys(BIN_DATE_OVERRIDES)) {
    if (!byDate[from]) continue;
    const moved = byDate[from];
    delete byDate[from];
    const to = BIN_DATE_OVERRIDES[from];
    if (to) byDate[to] = (byDate[to] || []).concat(moved);
  }
  const startISO = isoOf(start);
  return Object.keys(byDate)
    .filter((k) => k >= startISO)
    .sort()
    .slice(0, count)
    .map((k) => ({ date: parseISODate(k), bins: byDate[k] }));
}

function countdownLabel(date, now) {
  const diff = dayNumber(date) - dayNumber(now);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return shortDate(date) + " · " + diff + "d";
}

// ── WEATHER LOGIC ────────────────────────────────────────────
function wmoInfo(code, isNight) {
  const c = Number(code);
  if (c === 0) return { text: "Clear", symbol: isNight ? "moon.stars.fill" : "sun.max.fill", tint: "#F5B301" };
  if (c === 1) return { text: "Mainly clear", symbol: isNight ? "moon.stars.fill" : "sun.max.fill", tint: "#F5B301" };
  if (c === 2) return { text: "Partly cloudy", symbol: isNight ? "cloud.moon.fill" : "cloud.sun.fill", tint: "#8FB8E8" };
  if (c === 3) return { text: "Overcast", symbol: "cloud.fill", tint: "#9AA5B4" };
  if (c === 45 || c === 48) return { text: "Fog", symbol: "cloud.fog.fill", tint: "#9AA5B4" };
  if (c >= 51 && c <= 57) return { text: "Drizzle", symbol: "cloud.drizzle.fill", tint: "#6FA8DC" };
  if (c >= 61 && c <= 67) return { text: "Rain", symbol: "cloud.rain.fill", tint: "#4A90D9" };
  if (c >= 71 && c <= 77) return { text: "Snow", symbol: "cloud.snow.fill", tint: "#A5D8F3" };
  if (c >= 80 && c <= 82) return { text: "Showers", symbol: "cloud.heavyrain.fill", tint: "#4A90D9" };
  if (c === 85 || c === 86) return { text: "Snow showers", symbol: "cloud.snow.fill", tint: "#A5D8F3" };
  if (c >= 95) return { text: "Thunderstorm", symbol: "cloud.bolt.rain.fill", tint: "#7C6FE0" };
  return { text: "—", symbol: "cloud.fill", tint: "#9AA5B4" };
}

async function getWeather() {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.cacheDirectory(), WEATHER_CACHE);
  try {
    const req = new Request(weatherURL());
    req.timeoutInterval = WEATHER_TIMEOUT;
    const json = await req.loadJSON();
    if (!json || !json.current || !json.daily) throw new Error("Unexpected weather response");
    try { fm.writeString(path, JSON.stringify({ saved: Date.now(), data: json })); } catch (e) {}
    return { data: json, cached: false, saved: Date.now() };
  } catch (e) {
    try {
      if (fm.fileExists(path)) {
        const c = JSON.parse(fm.readString(path));
        if (c && c.data) return { data: c.data, cached: true, saved: c.saved };
      }
    } catch (e2) {}
    return { data: null, cached: false, saved: null };
  }
}

// ── CALENDAR LOGIC ───────────────────────────────────────────
async function getCalendar(now) {
  try {
    const today = await CalendarEvent.today([]);
    const upcoming = today
      .filter((e) => e.isAllDay || e.endDate > now)
      .sort((a, b) => (a.isAllDay === b.isAllDay ? a.startDate - b.startDate : a.isAllDay ? -1 : 1));
    if (upcoming.length) return { label: "Today", events: upcoming, denied: false };
    const tomorrow = (await CalendarEvent.tomorrow([]))
      .sort((a, b) => (a.isAllDay === b.isAllDay ? a.startDate - b.startDate : a.isAllDay ? -1 : 1));
    return { label: "Tomorrow", events: tomorrow, denied: false };
  } catch (e) {
    return { label: "Today", events: [], denied: true };
  }
}

// ── UI HELPERS ───────────────────────────────────────────────
function symbolImage(name, pointSize) {
  const s = SFSymbol.named(name) || SFSymbol.named("questionmark.circle");
  if (s) { s.applyFont(Font.systemFont(pointSize)); return s.image; }
  return null;
}
function addSymbol(stack, name, size, colour) {
  const img = symbolImage(name, size);
  if (!img) return null;
  const el = stack.addImage(img);
  el.imageSize = new Size(size + 2, size + 2);
  if (colour) el.tintColor = colour;
  return el;
}
function addText(stack, text, font, colour, maxLines) {
  const t = stack.addText(String(text));
  t.font = font;
  t.textColor = colour || TEXT;
  t.lineLimit = maxLines || 1;
  t.minimumScaleFactor = 0.8;
  return t;
}
function greeting(now) {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}
function sectionTitle(stack, symbol, title) {
  const row = stack.addStack();
  row.centerAlignContent();
  addSymbol(row, symbol, 10, ACCENT);
  row.addSpacer(4);
  addText(row, title.toUpperCase(), Font.boldSystemFont(10), ACCENT);
}

// ── BUILD WIDGET ─────────────────────────────────────────────
async function buildWidget() {
  const now = new Date();
  const family = config.widgetFamily || "medium";
  const isSmall = family === "small";
  const isLarge = family === "large" || family === "extraLarge";

  const [weather, cal] = await Promise.all([getWeather(), getCalendar(now)]);
  const binDays = upcomingBinDays(now, isLarge ? 4 : 2);

  const w = new ListWidget();
  w.backgroundColor = BG;
  w.setPadding(12, 14, 12, 14);
  const mins = Number(CFG.refreshMinutes) > 0 ? Number(CFG.refreshMinutes) : 30;
  w.refreshAfterDate = new Date(Date.now() + mins * 60 * 1000);
  w.url = "calshow:";

  // Header
  const header = w.addStack();
  header.centerAlignContent();
  const left = header.addStack();
  left.layoutVertically();
  addText(left, greeting(now), Font.boldSystemFont(isSmall ? 14 : 16), TEXT);
  addText(left, shortDate(now), Font.mediumSystemFont(11), SUBTEXT);

  header.addSpacer();

  const right = header.addStack();
  right.layoutVertically();
  if (weather.data) {
    const cur = weather.data.current;
    const daily = weather.data.daily;
    const night = now.getHours() < 7 || now.getHours() >= 19;
    const info = wmoInfo(cur.weather_code, night);
    const top = right.addStack();
    top.centerAlignContent();
    top.addSpacer();
    addSymbol(top, info.symbol, 16, new Color(info.tint));
    top.addSpacer(5);
    addText(top, Math.round(cur.temperature_2m) + "°", Font.semiboldSystemFont(isSmall ? 18 : 20), TEXT);
    const rain = daily.precipitation_probability_max ? daily.precipitation_probability_max[0] : null;
    const bits = [];
    if (!isSmall) bits.push(info.text);
    if (rain !== null && rain !== undefined) bits.push("Rain " + Math.round(rain) + "%");
    bits.push("H " + Math.round(daily.temperature_2m_max[0]) + "° L " + Math.round(daily.temperature_2m_min[0]) + "°");
    const sub = right.addStack();
    sub.addSpacer();
    let subText = bits.join(" · ");
    if (weather.cached) subText = "⟲ " + subText;
    addText(sub, subText, Font.mediumSystemFont(10), SUBTEXT);
  } else {
    const top = right.addStack();
    top.addSpacer();
    addSymbol(top, "wifi.slash", 14, SUBTEXT);
    top.addSpacer(4);
    addText(top, "Weather unavailable", Font.mediumSystemFont(11), SUBTEXT);
  }

  w.addSpacer(8);
  const line = w.addStack();
  line.backgroundColor = DIVIDER;
  line.size = new Size(0, 1);
  w.addSpacer(8);

  if (isSmall) {
    // Small: just the next bin collection + next event
    drawBins(w, binDays.slice(0, 1), now, true);
    w.addSpacer(6);
    drawCalendar(w, cal, now, 1);
    w.addSpacer();
    return w;
  }

  // Body: two columns
  const body = w.addStack();
  const colCal = body.addStack();
  colCal.layoutVertically();
  colCal.size = new Size(isLarge ? 0 : 168, 0);
  drawCalendar(colCal, cal, now, isLarge ? 6 : 3);

  body.addSpacer(10);
  const sep = body.addStack();
  sep.backgroundColor = DIVIDER;
  sep.size = new Size(1, 0);

  body.addSpacer(10);
  const colBin = body.addStack();
  colBin.layoutVertically();
  drawBins(colBin, binDays, now, false);

  w.addSpacer();
  return w;
}

function drawCalendar(stack, cal, now, max) {
  sectionTitle(stack, "calendar", cal.label === "Tomorrow" ? "Calendar · Tomorrow" : "Calendar");
  stack.addSpacer(4);
  if (cal.denied) {
    addText(stack, "Allow Calendar access in Scriptable settings", Font.mediumSystemFont(11), SUBTEXT, 3);
    return;
  }
  if (!cal.events.length) {
    addText(stack, "Nothing scheduled", Font.mediumSystemFont(12), SUBTEXT);
    addText(stack, "Enjoy your day", Font.systemFont(10), SUBTEXT);
    return;
  }
  cal.events.slice(0, max).forEach((e, i) => {
    if (i > 0) stack.addSpacer(4);
    const row = stack.addStack();
    row.centerAlignContent();
    const bar = row.addStack();
    let c = ACCENT;
    try { if (e.calendar && e.calendar.color) c = e.calendar.color; } catch (err) {}
    bar.backgroundColor = c;
    bar.size = new Size(3, 24);
    bar.cornerRadius = 1.5;
    row.addSpacer(6);
    const col = row.addStack();
    col.layoutVertically();
    addText(col, e.title || "(No title)", Font.semiboldSystemFont(12), TEXT);
    let when;
    if (e.isAllDay) when = "All day";
    else if (cal.label !== "Tomorrow" && e.startDate <= now) when = "Now · until " + hhmm(e.endDate);
    else when = hhmm(e.startDate) + " – " + hhmm(e.endDate);
    addText(col, when, Font.mediumSystemFont(10), SUBTEXT);
  });
  if (cal.events.length > max) {
    stack.addSpacer(3);
    addText(stack, "+" + (cal.events.length - max) + " more", Font.mediumSystemFont(10), SUBTEXT);
  }
}

function drawBins(stack, days, now, compact) {
  sectionTitle(stack, "trash.fill", "Bin day");
  stack.addSpacer(4);
  if (!days.length) {
    addText(stack, BIN_SCHEDULE.length ? "No collections found" : "Add your bin dates in the loader", Font.mediumSystemFont(11), SUBTEXT, 2);
    return;
  }
  days.forEach((day, i) => {
    if (i > 0) stack.addSpacer(compact ? 3 : 6);
    const isNext = i === 0;
    const soon = dayNumber(day.date) - dayNumber(now) <= 1;
    day.bins.forEach((b, j) => {
      if (j > 0) stack.addSpacer(2);
      const row = stack.addStack();
      row.centerAlignContent();
      addSymbol(row, "circle.fill", isNext ? 11 : 8, BIN_COLOURS[b.colour] || SUBTEXT);
      row.addSpacer(5);
      addText(row, b.colour + (isNext && !compact ? " bin" : ""),
        isNext ? Font.boldSystemFont(13) : Font.mediumSystemFont(11),
        isNext ? TEXT : SUBTEXT);
    });
    const first = day.bins[0];
    if (isNext && first && day.bins.length === 1) addText(stack, first.label, Font.systemFont(10), SUBTEXT);
    if (isNext && day.bins.length > 1) addText(stack, day.bins.map((b) => b.label).join(" + "), Font.systemFont(10), SUBTEXT);
    const cd = countdownLabel(day.date, now);
    // Highlight the next collection when it's today or tomorrow.
    addText(stack, cd,
      isNext ? Font.semiboldSystemFont(11) : Font.systemFont(10),
      isNext && soon ? new Color("#F59E0B") : SUBTEXT);
  });
}

// ── ENTRY POINT ──────────────────────────────────────────────
// Called by the loader: await importModule(cachedPath).run(CONFIG)
async function run(userConfig) {
  applyConfig(userConfig);
  let widget;
  try {
    widget = await buildWidget();
  } catch (e) {
    widget = new ListWidget();
    widget.backgroundColor = BG;
    addText(widget, "Morning Brief error", Font.boldSystemFont(14), TEXT);
    addText(widget, String(e && e.message ? e.message : e), Font.systemFont(11), SUBTEXT, 4);
  }
  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentMedium();
    Script.setWidget(widget);
  }
  Script.complete();
  return widget;
}

module.exports = { run, _test: { applyConfig, upcomingBinDays, countdownLabel, wmoInfo, weatherURL } };
