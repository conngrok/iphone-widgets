// Grok Widget module: FamilyWall calendar (Large) — DRAFT, not published.
// Reads the private FamilyWall iCal (ICS) link ONLY from this iPhone's Keychain
// ("grok_familycal_url"). The link and all events stay on the phone; nothing
// personal is in this file or on GitHub. Works offline from the last saved copy.
// Privacy-safe fallback: until the link is saved, it shows the iPhone's own
// subscribed FamilyWall calendar if there is one, otherwise the current
// iPhone "Family" calendar exactly as before.

const SETTINGS = {
  keychainKey: "grok_familycal_url",
  cacheFile: "grok-familycal-cache.ics",
  title: "FAMILYWALL",
  lookaheadDays: 14,
  maxEventsLarge: 7,
  maxEventsMedium: 3,
  maxEventsSmall: 2,
  defaultTimeZone: "Europe/London",
  fetchTimeout: 12,
};

const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DOW = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

// ---------------------------------------------------------------- dates
function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function dayKey(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function dayLabel(d, todayStart) {
  const diff = Math.round((startOfDay(d) - todayStart) / 86400000);
  if (diff <= 0) return "TODAY";
  if (diff === 1) return "TOMORROW";
  return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()];
}
function formatHM(d) { return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
function formatEventTime(ev) {
  if (ev.isAllDay) return "All day";
  const start = formatHM(ev.startDate);
  if (ev.endDate && dayKey(ev.startDate) === dayKey(ev.endDate) && ev.endDate > ev.startDate) {
    return start + "–" + formatHM(ev.endDate);
  }
  return start;
}

// ---------------------------------------------------------------- time zones
function tzParts(date, tz) {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p = {};
  for (const x of f.formatToParts(date)) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second };
}
function tzOffsetMs(date, tz) {
  const p = tzParts(date, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(date.getTime() / 1000) * 1000;
}
// Wall-clock time in tz -> absolute Date (handles GMT/BST correctly).
function zonedToDate(y, m, d, h, mi, s, tz) {
  const guess = Date.UTC(y, m - 1, d, h, mi, s);
  let off;
  try { off = tzOffsetMs(new Date(guess), tz); } catch (e) { return new Date(y, m - 1, d, h, mi, s); }
  let t = guess - off;
  try {
    const off2 = tzOffsetMs(new Date(t), tz);
    if (off2 !== off) t = guess - off2;
  } catch (e) {}
  return new Date(t);
}
// Calendar date of an absolute instant, as seen in tz, returned as a local Date at 00:00.
function dateOnlyInTz(date, tz) {
  try { const p = tzParts(date, tz); return new Date(p.y, p.m - 1, p.d); } catch (e) { return startOfDay(date); }
}

// ---------------------------------------------------------------- ICS parsing
function unfold(text) {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}
function unescapeText(v) {
  return String(v || "").replace(/\\([\\;,nN])/g, (m, c) => (c === "n" || c === "N" ? "\n" : c));
}
function parseLine(line) {
  let inQ = false, idx = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') inQ = !inQ;
    else if (c === ":" && !inQ) { idx = i; break; }
  }
  if (idx < 0) return null;
  const left = line.slice(0, idx), value = line.slice(idx + 1);
  const parts = left.split(";");
  const name = parts[0].toUpperCase();
  const params = {};
  for (const p of parts.slice(1)) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name, params, value };
}
function parseICSDate(prop, defaultTz) {
  const v = prop.value.trim();
  let m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m || (prop.params.VALUE || "").toUpperCase() === "DATE") {
    m = m || v.match(/^(\d{4})(\d{2})(\d{2})/);
    if (!m) return null;
    return { date: new Date(+m[1], +m[2] - 1, +m[3]), allDay: true };
  }
  m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!m) return null;
  const [y, mo, d, h, mi] = [+m[1], +m[2], +m[3], +m[4], +m[5]];
  const s = +(m[6] || 0);
  if (m[7]) return { date: new Date(Date.UTC(y, mo - 1, d, h, mi, s)), allDay: false };
  const tz = prop.params.TZID || defaultTz;
  return { date: zonedToDate(y, mo, d, h, mi, s, tz), allDay: false, tz };
}
function parseDuration(v) {
  const m = String(v).match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  return (((+(m[2] || 0)) * 7 + (+(m[3] || 0))) * 86400 + (+(m[4] || 0)) * 3600 + (+(m[5] || 0)) * 60 + (+(m[6] || 0))) * 1000;
}

function parseICS(text, defaultTz) {
  defaultTz = defaultTz || SETTINGS.defaultTimeZone;
  const lines = unfold(text);
  const events = [];
  let cur = null, depth = 0, inVEvent = false;
  let calName = null, calTz = null, inVTimezone = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const p = parseLine(line);
    if (!p) continue;
    if (p.name === "BEGIN") {
      depth++;
      if (p.value.toUpperCase() === "VEVENT") { inVEvent = true; cur = { exdates: [] }; }
      if (p.value.toUpperCase() === "VTIMEZONE") inVTimezone = true;
      continue;
    }
    if (p.name === "END") {
      depth--;
      if (p.value.toUpperCase() === "VEVENT" && cur) { events.push(cur); cur = null; inVEvent = false; }
      if (p.value.toUpperCase() === "VTIMEZONE") inVTimezone = false;
      continue;
    }
    if (inVEvent && cur) {
      switch (p.name) {
        case "DTSTART": cur.dtstart = parseICSDate(p, defaultTz); break;
        case "DTEND": cur.dtend = parseICSDate(p, defaultTz); break;
        case "DURATION": cur.duration = parseDuration(p.value); break;
        case "SUMMARY": cur.summary = unescapeText(p.value); break;
        case "LOCATION": cur.location = unescapeText(p.value); break;
        case "RRULE": cur.rrule = p.value; break;
        case "EXDATE":
          for (const part of p.value.split(",")) {
            const ex = parseICSDate({ value: part, params: p.params }, defaultTz);
            if (ex) cur.exdates.push(ex);
          }
          break;
        case "RECURRENCE-ID": cur.recurrenceId = parseICSDate(p, defaultTz); break;
        case "STATUS": cur.status = p.value.toUpperCase(); break;
        case "UID": cur.uid = p.value; break;
      }
    } else if (!inVTimezone) {
      if (p.name === "X-WR-CALNAME") calName = unescapeText(p.value);
      if (p.name === "X-WR-TIMEZONE") calTz = p.value;
    }
  }
  return { events, calName, calTz, isCalendar: /BEGIN:VCALENDAR/i.test(text) };
}

// ---------------------------------------------------------------- recurrence
function parseRRule(s) {
  const r = {};
  for (const kv of String(s).split(";")) {
    const [k, v] = kv.split("=");
    if (k && v !== undefined) r[k.toUpperCase()] = v;
  }
  return r;
}
function parseUntil(v, tz) {
  const d = parseICSDate({ value: v, params: {} }, tz);
  if (!d) return null;
  // DATE-only UNTIL means end of that day
  return /^\d{8}$/.test(v) ? new Date(d.date.getTime() + 86399999) : d.date;
}
// Returns occurrence START dates (local Date objects) within [winStart, winEnd].
function expandEvent(ev, overrides, winStart, winEnd, defaultTz) {
  if (!ev.dtstart) return [];
  const allDay = ev.dtstart.allDay;
  const tz = ev.dtstart.tz || defaultTz;
  const base = ev.dtstart.date;
  let durMs;
  if (ev.dtend) durMs = ev.dtend.date - base;
  else if (ev.duration != null) durMs = ev.duration;
  else durMs = allDay ? 86400000 : 0;
  if (allDay && durMs < 86400000) durMs = 86400000;

  const mk = (start) => {
    let s = start, e;
    if (allDay) {
      s = startOfDay(start);
      e = new Date(s.getTime() + durMs - 1); // inclusive last moment
      e = addDays(s, Math.max(1, Math.round(durMs / 86400000)));
      e = new Date(e.getTime() - 1);
    } else {
      e = new Date(s.getTime() + durMs);
    }
    return { title: ev.summary || "Untitled event", location: ev.location || "", startDate: s, endDate: e, isAllDay: allDay };
  };
  const overlaps = (o) => (o.isAllDay ? o.endDate >= winStart : o.endDate > winStart) && o.startDate <= winEnd;

  if (!ev.rrule) {
    const o = mk(base);
    return overlaps(o) ? [o] : [];
  }

  const r = parseRRule(ev.rrule);
  const freq = (r.FREQ || "").toUpperCase();
  const interval = Math.max(1, +(r.INTERVAL || 1));
  const count = r.COUNT ? +r.COUNT : null;
  const until = r.UNTIL ? parseUntil(r.UNTIL, tz) : null;
  const wkst = DOW[(r.WKST || "MO").toUpperCase()] ?? 1;
  const exSet = new Set(ev.exdates.map((x) => (allDay ? dayKey(x.date) : String(x.date.getTime()))));
  const ovSet = overrides || new Set();
  const out = [];
  let made = 0;
  const LIMIT = 5000;

  const accept = (d) => {
    made++;
    if (until && d > until) return false;
    const key = allDay ? dayKey(d) : String(d.getTime());
    if (!exSet.has(key) && !ovSet.has(key)) {
      const o = mk(d);
      if (overlaps(o)) out.push(o);
    }
    return true;
  };
  // Keep wall-clock time stable across DST changes.
  const shiftDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  if (freq === "DAILY") {
    for (let i = 0, d = base; i < LIMIT; i++, d = shiftDays(base, i * interval)) {
      if (d > winEnd) break;
      if (!accept(d)) break;
      if (count && made >= count) break;
    }
  } else if (freq === "WEEKLY") {
    let bydays = r.BYDAY ? r.BYDAY.split(",").map((x) => DOW[x.slice(-2).toUpperCase()]).filter((x) => x !== undefined) : [base.getDay()];
    bydays = [...new Set(bydays)];
    const weekStart = shiftDays(startOfDay(base), -((base.getDay() - wkst + 7) % 7));
    let stop = false;
    for (let w = 0; w < LIMIT && !stop; w++) {
      const ws = shiftDays(weekStart, w * interval * 7);
      if (ws > winEnd) break;
      const days = [];
      for (let k = 0; k < 7; k++) {
        const day = shiftDays(ws, k);
        if (bydays.includes(day.getDay())) {
          days.push(new Date(day.getFullYear(), day.getMonth(), day.getDate(), base.getHours(), base.getMinutes(), base.getSeconds()));
        }
      }
      for (const d of days) {
        if (d < base) continue;
        if (!accept(d)) { stop = true; break; }
        if (count && made >= count) { stop = true; break; }
      }
    }
  } else if (freq === "MONTHLY" || freq === "YEARLY") {
    const step = freq === "MONTHLY" ? interval : interval * 12;
    for (let i = 0; i < LIMIT; i++) {
      const anchor = new Date(base.getFullYear(), base.getMonth() + i * step, 1, base.getHours(), base.getMinutes(), base.getSeconds());
      if (anchor > winEnd) break;
      const y = anchor.getFullYear(), m = anchor.getMonth();
      const dim = new Date(y, m + 1, 0).getDate();
      let doms = [];
      if (r.BYMONTHDAY) {
        doms = r.BYMONTHDAY.split(",").map(Number).map((n) => (n < 0 ? dim + n + 1 : n));
      } else if (r.BYDAY) {
        for (const tok of r.BYDAY.split(",")) {
          const mm = tok.match(/^([+-]?\d+)?([A-Z]{2})$/i);
          if (!mm) continue;
          const wd = DOW[mm[2].toUpperCase()];
          const nth = mm[1] ? +mm[1] : 0;
          const hits = [];
          for (let dd = 1; dd <= dim; dd++) if (new Date(y, m, dd).getDay() === wd) hits.push(dd);
          if (nth > 0 && hits[nth - 1]) doms.push(hits[nth - 1]);
          else if (nth < 0 && hits[hits.length + nth]) doms.push(hits[hits.length + nth]);
          else if (nth === 0) doms.push(...hits);
        }
      } else if (freq === "YEARLY" && r.BYMONTH) {
        if (r.BYMONTH.split(",").map(Number).includes(m + 1)) doms = [base.getDate()];
      } else {
        doms = [base.getDate()];
      }
      let stop = false;
      for (const dd of doms.sort((a, b) => a - b)) {
        if (dd < 1 || dd > dim) continue;
        const d = new Date(y, m, dd, base.getHours(), base.getMinutes(), base.getSeconds());
        if (d < base) continue;
        if (!accept(d)) { stop = true; break; }
        if (count && made >= count) { stop = true; break; }
      }
      if (stop) break;
    }
  } else {
    const o = mk(base);
    if (overlaps(o)) out.push(o);
  }
  return out;
}

function occurrences(parsed, winStart, winEnd) {
  const defaultTz = parsed.calTz || SETTINGS.defaultTimeZone;
  const masters = parsed.events.filter((e) => !e.recurrenceId);
  const overridesByUid = {};
  const singles = [];
  for (const e of parsed.events) {
    if (!e.recurrenceId) continue;
    const uid = e.uid || "";
    overridesByUid[uid] = overridesByUid[uid] || new Set();
    const rid = e.recurrenceId;
    overridesByUid[uid].add(rid.allDay ? dayKey(rid.date) : String(rid.date.getTime()));
    singles.push(e);
  }
  const out = [];
  for (const e of masters.concat(singles)) {
    if (e.status === "CANCELLED") continue;
    if (e.recurrenceId) {
      // A moved/edited instance: treat as a one-off.
      const copy = Object.assign({}, e, { rrule: null });
      out.push(...expandEvent(copy, null, winStart, winEnd, defaultTz));
    } else {
      out.push(...expandEvent(e, overridesByUid[e.uid || ""], winStart, winEnd, defaultTz));
    }
  }
  return out;
}

// ---------------------------------------------------------------- grouping (same as before)
function prepareGroups(events, now, maxEvents) {
  const todayStart = startOfDay(now);
  const active = events
    .filter((ev) => (ev.isAllDay ? ev.endDate >= todayStart : ev.endDate > now))
    .sort((a, b) => {
      const aDay = dayKey(a.startDate < todayStart ? todayStart : a.startDate);
      const bDay = dayKey(b.startDate < todayStart ? todayStart : b.startDate);
      if (aDay !== bDay) return aDay < bDay ? -1 : 1;
      if (a.isAllDay !== b.isAllDay) return a.isAllDay ? -1 : 1;
      return a.startDate - b.startDate;
    });
  const shown = active.slice(0, maxEvents);
  const hiddenCount = Math.max(0, active.length - shown.length);
  const groups = [];
  const byKey = new Map();
  for (const ev of shown) {
    const displayDate = ev.startDate < todayStart ? todayStart : ev.startDate;
    const key = dayKey(displayDate);
    if (!byKey.has(key)) {
      const g = { key, label: dayLabel(displayDate, todayStart), items: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    byKey.get(key).items.push(ev);
  }
  return { groups, totalCount: active.length, hiddenCount };
}

// ---------------------------------------------------------------- iPhone calendar fallback
function pickCalendars(allCals, keyword) {
  const needle = keyword.trim().toLowerCase();
  return allCals.filter((c) => (c.title || "").toLowerCase().includes(needle));
}
function fromCalendarEvent(ev) {
  return {
    title: ev.title, location: ev.location || "", startDate: ev.startDate, endDate: ev.endDate,
    isAllDay: ev.isAllDay, color: ev.calendar && ev.calendar.color ? ev.calendar.color : null,
  };
}

// ---------------------------------------------------------------- setup (in-app only)
function normalizeUrl(u) {
  u = String(u || "").trim();
  if (/^webcal:\/\//i.test(u)) u = "https://" + u.slice(9);
  return u;
}
async function fetchICS(url) {
  const req = new Request(url);
  req.timeoutInterval = SETTINGS.fetchTimeout;
  const text = await req.loadString();
  const status = req.response ? req.response.statusCode : 200;
  if (status !== 200 || !/BEGIN:VCALENDAR/i.test(text)) throw new Error("bad feed");
  return text;
}
async function setupPrompt() {
  const has = Keychain.contains(SETTINGS.keychainKey);
  const a = new Alert();
  a.title = "FamilyWall calendar link";
  a.message = "In the FamilyWall app: Calendar → gear icon (top right) → tap your main calendar → Generate iCal URL → tap the link to copy it. Then paste it here.\n\nThe link is saved only in this iPhone's Keychain." + (has ? "\n\nA link is already saved." : "");
  a.addTextField("https://… or webcal://…", has ? "" : (Pasteboard.paste() || "").trim().match(/^(https?|webcal):\/\//i) ? Pasteboard.paste().trim() : "");
  a.addAction(has ? "Save new link" : "Save link");
  if (has) a.addDestructiveAction("Remove saved link");
  a.addCancelAction("Cancel");
  const choice = await a.presentAlert();
  if (choice === -1) return null;
  if (has && choice === 1) { Keychain.remove(SETTINGS.keychainKey); return "removed"; }
  const url = normalizeUrl(a.textFieldValue(0));
  if (!/^https:\/\//i.test(url)) {
    const e = new Alert(); e.title = "That doesn't look like a calendar link"; e.message = "Please paste the full iCal link starting with https:// or webcal://."; e.addAction("OK"); await e.presentAlert();
    return null;
  }
  try {
    const text = await fetchICS(url);
    Keychain.set(SETTINGS.keychainKey, url);
    const fm = FileManager.local();
    fm.writeString(fm.joinPath(fm.cacheDirectory(), SETTINGS.cacheFile), text);
    const ok = new Alert(); ok.title = "Saved"; ok.message = "Your FamilyWall calendar is connected. The widget will show it from now on."; ok.addAction("OK"); await ok.presentAlert();
    return "saved";
  } catch (err) {
    const e = new Alert(); e.title = "Couldn't read that calendar"; e.message = "Check the link and your internet connection, then try again."; e.addAction("OK"); await e.presentAlert();
    return null;
  }
}

// ---------------------------------------------------------------- main
async function run(userConfig) {
  const cfg = userConfig || {};
  const now = new Date();
  const todayStart = startOfDay(now);
  const endRange = new Date(addDays(todayStart, SETTINGS.lookaheadDays).getTime() - 1);

  const family = config.widgetFamily || "large";
  const isSmall = family === "small";
  const isMedium = family === "medium";
  const maxEvents = isSmall ? SETTINGS.maxEventsSmall : (isMedium ? SETTINGS.maxEventsMedium : SETTINGS.maxEventsLarge);

  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.cacheDirectory(), SETTINGS.cacheFile);
  let feedUrl = null;
  try { if (Keychain.contains(SETTINGS.keychainKey)) feedUrl = normalizeUrl(Keychain.get(SETTINGS.keychainKey)); } catch (e) {}

  // Tapping the widget runs the script in the app: offer setup there.
  if (!config.runsInWidget && !cfg.__skipPrompt) {
    if (!feedUrl) {
      await setupPrompt();
    } else {
      const a = new Alert();
      a.title = "FamilyWall widget";
      a.message = "Your FamilyWall link is saved on this iPhone.";
      a.addAction("Show preview");
      a.addAction("Change or remove link");
      a.addCancelAction("Cancel");
      const c = await a.presentAlert();
      if (c === -1) { Script.complete(); return; }
      if (c === 1) await setupPrompt();
    }
    try { feedUrl = Keychain.contains(SETTINGS.keychainKey) ? normalizeUrl(Keychain.get(SETTINGS.keychainKey)) : null; } catch (e) {}
  }

  const w = new ListWidget();
  const grad = new LinearGradient();
  grad.colors = [new Color("#09090B"), new Color("#17171B")];
  grad.locations = [0, 1];
  grad.startPoint = new Point(0, 0);
  grad.endPoint = new Point(1, 1);
  w.backgroundGradient = grad;
  w.setPadding(isSmall ? 12 : 16, isSmall ? 12 : 18, isSmall ? 12 : 14, isSmall ? 12 : 18);

  const white = new Color("#FFFFFF");
  const muted = new Color("#FFFFFF", 0.62);
  const subtle = new Color("#FFFFFF", 0.38);
  const cardBg = new Color("#FFFFFF", 0.06);

  let headerTitle = SETTINGS.title;
  let result = { groups: [], totalCount: 0, hiddenCount: 0 };
  let problem = null;     // message shown instead of events
  let footerNote = null;
  let offline = false;
  let events = null;

  if (feedUrl) {
    let text = null;
    try {
      text = await fetchICS(feedUrl);
      fm.writeString(cachePath, text);
    } catch (e) {
      if (fm.fileExists(cachePath)) { text = fm.readString(cachePath); offline = true; }
    }
    if (text) {
      const parsed = parseICS(text, SETTINGS.defaultTimeZone);
      events = occurrences(parsed, addDays(todayStart, -1), endRange);
    } else {
      problem = "Couldn't reach FamilyWall and there's no saved copy yet.";
    }
  } else {
    // No FamilyWall link saved yet: prefer an iPhone-subscribed FamilyWall
    // calendar, else keep showing the iPhone "Family" calendar as before.
    try {
      const all = await Calendar.forEvents();
      let cals = pickCalendars(all, "familywall");
      if (cals.length === 0) {
        cals = pickCalendars(all, cfg.familyCalendarName || "family");
        headerTitle = cals.length ? "FAMILY CALENDAR" : "CALENDAR";
        if (!cals.length) cals = all;
        footerNote = "Tap widget to connect FamilyWall";
      }
      const raw = cals.length ? await CalendarEvent.between(todayStart, addDays(todayStart, SETTINGS.lookaheadDays), cals) : [];
      events = raw.map(fromCalendarEvent);
    } catch (e) {
      problem = "Tap this widget to connect your FamilyWall calendar link.";
    }
  }

  if (events) result = prepareGroups(events, now, maxEvents);

  // Header
  const head = w.addStack();
  head.centerAlignContent();
  const icon = head.addImage(SFSymbol.named("calendar").image);
  icon.imageSize = new Size(15, 15);
  icon.tintColor = white;
  head.addSpacer(7);
  const ht = head.addText(headerTitle);
  ht.font = Font.semiboldSystemFont(13);
  ht.textColor = white;
  ht.lineLimit = 1;
  if (offline) {
    head.addSpacer(6);
    const off = head.addText("OFFLINE");
    off.font = Font.boldSystemFont(9);
    off.textColor = subtle;
  }
  head.addSpacer();
  if (!isSmall) {
    const dt = head.addText(DAYS[now.getDay()] + " " + now.getDate() + " " + MONTHS[now.getMonth()]);
    dt.font = Font.mediumSystemFont(12);
    dt.textColor = subtle;
  }
  w.addSpacer(10);

  if (problem) {
    w.addSpacer();
    const msg = w.addText(problem);
    msg.font = Font.mediumSystemFont(13);
    msg.textColor = muted;
    w.addSpacer();
  } else if (result.groups.length === 0) {
    w.addSpacer();
    const msg = w.addText("Nothing on for the next " + SETTINGS.lookaheadDays + " days");
    msg.font = Font.mediumSystemFont(isSmall ? 12 : 14);
    msg.textColor = muted;
    msg.centerAlignText();
    w.addSpacer();
  } else {
    for (let gi = 0; gi < result.groups.length; gi++) {
      const grp = result.groups[gi];
      if (gi > 0) w.addSpacer(8);
      const gl = w.addText(grp.label);
      gl.font = Font.boldSystemFont(10);
      gl.textColor = grp.label === "TODAY" ? white : subtle;
      w.addSpacer(4);
      for (let ei = 0; ei < grp.items.length; ei++) {
        const ev = grp.items[ei];
        if (ei > 0) w.addSpacer(4);
        const row = w.addStack();
        row.backgroundColor = cardBg;
        row.cornerRadius = 8;
        row.setPadding(6, 9, 6, 9);
        row.centerAlignContent();
        const bar = row.addStack();
        bar.size = new Size(3, isSmall ? 18 : 22);
        bar.cornerRadius = 1.5;
        bar.backgroundColor = ev.color || white;
        row.addSpacer(8);
        const info = row.addStack();
        info.layoutVertically();
        const titleEl = info.addText(ev.title || "Untitled event");
        titleEl.font = Font.semiboldSystemFont(isSmall ? 12 : 13);
        titleEl.textColor = white;
        titleEl.lineLimit = 1;
        if (!isSmall && ev.location) {
          const loc = info.addText(ev.location.split("\n")[0]);
          loc.font = Font.regularSystemFont(10);
          loc.textColor = subtle;
          loc.lineLimit = 1;
        }
        row.addSpacer();
        const timeEl = row.addText(formatEventTime(ev));
        timeEl.font = Font.mediumSystemFont(isSmall ? 10 : 11);
        timeEl.textColor = ev.isAllDay ? subtle : muted;
        timeEl.lineLimit = 1;
      }
    }
    w.addSpacer();
  }

  if (!isSmall) {
    const foot = w.addStack();
    foot.centerAlignContent();
    const noteText = footerNote || (result.hiddenCount > 0
      ? "+" + result.hiddenCount + " more in next " + SETTINGS.lookaheadDays + " days"
      : (offline ? "Offline · showing last saved" : "Next " + SETTINGS.lookaheadDays + " days"));
    const fl = foot.addText(noteText);
    fl.font = Font.mediumSystemFont(10);
    fl.textColor = subtle;
    foot.addSpacer();
    const upd = foot.addText("Updated " + formatHM(now));
    upd.font = Font.mediumSystemFont(10);
    upd.textColor = subtle;
  }

  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  if (config.runsInWidget) Script.setWidget(w);
  else if (isSmall) await w.presentSmall();
  else if (isMedium) await w.presentMedium();
  else await w.presentLarge();
  Script.complete();
}

module.exports = { run, _test: { parseICS, occurrences, prepareGroups, zonedToDate, normalizeUrl } };
