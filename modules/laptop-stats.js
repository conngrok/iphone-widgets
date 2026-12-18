// Grok Widget module: Laptop Stats (Large). 100% generic - no addresses, tokens or personal data.
// The stats URL and secret token live ONLY on the iPhone, in Scriptable's Keychain:
//   grok_laptop_stats_url, grok_laptop_stats_token
// Run this script inside Scriptable to set or change them.

const KC_URL = "grok_laptop_stats_url";
const KC_TOKEN = "grok_laptop_stats_token";
const CACHE_NAME = "grok-laptop-stats-cache.json";

const C = {
  white: () => new Color("#FFFFFF"),
  muted: () => new Color("#FFFFFF", 0.58),
  subtle: () => new Color("#FFFFFF", 0.36),
  track: "#FFFFFF",
  online: "#34D399",
  offline: "#8E8E93",
  warn: "#F5F5F7",
};

// ---------- helpers ----------
function kcGet(key) {
  try { return Keychain.contains(key) ? String(Keychain.get(key) || "").trim() : ""; } catch (e) { return ""; }
}

function wantsReset() {
  const p = String((args && args.widgetParameter) || "").toLowerCase();
  const q = (args && args.queryParameters) || {};
  return p.split(/[\s,]+/).includes("reset") || String(q.reset || "") === "1";
}

function normalizeUrl(u) {
  u = String(u || "").trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  u = u.replace(/\/+$/, "");
  if (!/\/stats$/i.test(u)) u += "/stats";
  return u;
}

function cachePath() {
  const fm = FileManager.local();
  return fm.joinPath(fm.cacheDirectory(), CACHE_NAME);
}

function readCache() {
  try {
    const fm = FileManager.local();
    const p = cachePath();
    if (!fm.fileExists(p)) return null;
    return JSON.parse(fm.readString(p));
  } catch (e) { return null; }
}

function writeCache(data) {
  try { FileManager.local().writeString(cachePath(), JSON.stringify({ savedAt: new Date().toISOString(), data })); } catch (e) {}
}

function hhmm(d) {
  const df = new DateFormatter();
  df.dateFormat = "HH:mm";
  return df.string(d);
}

function clampPct(v) {
  const n = Number(v);
  if (!isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function fmtGb(v) {
  const n = Number(v);
  if (!isFinite(n)) return "–";
  return n >= 100 ? String(Math.round(n)) : n.toFixed(1);
}

function bg() {
  const g = new LinearGradient();
  g.colors = [new Color("#09090B"), new Color("#16161B")];
  g.locations = [0, 1];
  g.startPoint = new Point(0, 0);
  g.endPoint = new Point(1, 1);
  return g;
}

function symbol(name, size, color) {
  try {
    const s = SFSymbol.named(name);
    if (!s) return null;
    s.applyFont(Font.semiboldSystemFont(size));
    return s.image;
  } catch (e) { return null; }
}

function addSymbol(stack, name, size, color) {
  const img = symbol(name, size);
  if (!img) return null;
  const el = stack.addImage(img);
  el.imageSize = new Size(size, size);
  el.tintColor = color;
  return el;
}

// Rounded progress bar drawn with DrawContext.
function barImage(percent, width, height, fill) {
  const ctx = new DrawContext();
  ctx.size = new Size(width, height);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  const r = height / 2;
  const track = new Path();
  track.addRoundedRect(new Rect(0, 0, width, height), r, r);
  ctx.addPath(track);
  ctx.setFillColor(new Color(C.track, 0.13));
  ctx.fillPath();
  const p = clampPct(percent);
  if (p > 0) {
    const fw = Math.max(height, (width * p) / 100);
    const fg = new Path();
    fg.addRoundedRect(new Rect(0, 0, fw, height), r, r);
    ctx.addPath(fg);
    // High usage dims slightly less than full white would; keep monochrome.
    ctx.setFillColor(new Color(fill || "#FFFFFF", p >= 90 ? 0.7 : 1));
    ctx.fillPath();
  }
  return ctx.getImage();
}

function dotImage(colorHex, size) {
  const ctx = new DrawContext();
  ctx.size = new Size(size, size);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  ctx.setFillColor(new Color(colorHex));
  ctx.fillEllipse(new Rect(0, 0, size, size));
  return ctx.getImage();
}

// ---------- setup ----------
async function promptSetup() {
  const a = new Alert();
  a.title = "Connect Laptop Stats";
  a.message = "Paste the Stats URL and Secret Token from setup-info.txt on your laptop. They are saved only in this iPhone's Keychain.";
  a.addTextField("Stats URL", kcGet(KC_URL));
  a.addSecureTextField("Secret Token", "");
  a.addAction("Save");
  a.addCancelAction("Cancel");
  const idx = await a.presentAlert();
  if (idx !== 0) return false;
  const url = normalizeUrl(a.textFieldValue(0));
  const token = String(a.textFieldValue(1) || "").trim();
  if (!url || !token) return false;
  Keychain.set(KC_URL, url);
  Keychain.set(KC_TOKEN, token);
  return true;
}

// ---------- fetch ----------
async function fetchStats(url, token) {
  const req = new Request(url);
  req.headers = { Authorization: "Bearer " + token, Accept: "application/json" };
  req.timeoutInterval = 8;
  const text = await req.loadString();
  const status = req.response ? req.response.statusCode : 200;
  if (status !== 200) throw new Error("HTTP " + status);
  const data = JSON.parse(text);
  if (!data || typeof data !== "object" || !data.cpu) throw new Error("bad payload");
  return data;
}

// ---------- rendering ----------
function baseWidget() {
  const w = new ListWidget();
  w.backgroundGradient = bg();
  return w;
}

function messageCard(title, line, hint) {
  const w = baseWidget();
  w.setPadding(18, 18, 18, 18);
  w.addSpacer();
  const row = w.addStack();
  row.centerAlignContent();
  addSymbol(row, "laptopcomputer", 22, C.white());
  row.addSpacer(8);
  const t = row.addText(title);
  t.font = Font.boldSystemFont(18);
  t.textColor = C.white();
  w.addSpacer(8);
  const l = w.addText(line);
  l.font = Font.mediumSystemFont(14);
  l.textColor = C.muted();
  if (hint) {
    w.addSpacer(4);
    const h = w.addText(hint);
    h.font = Font.systemFont(12);
    h.textColor = C.subtle();
  }
  w.addSpacer();
  return w;
}

function header(w, online, large) {
  const head = w.addStack();
  head.centerAlignContent();
  addSymbol(head, "laptopcomputer", large ? 20 : 17, C.white());
  head.addSpacer(8);
  const title = head.addText("LAPTOP");
  title.font = Font.boldSystemFont(large ? 16 : 14);
  title.textColor = C.white();
  head.addSpacer();

  const pill = head.addStack();
  pill.centerAlignContent();
  pill.setPadding(4, 9, 4, 8);
  pill.backgroundColor = new Color("#FFFFFF", 0.08);
  pill.cornerRadius = 10;
  const dot = pill.addImage(dotImage(online ? C.online : C.offline, 8));
  dot.imageSize = new Size(8, 8);
  pill.addSpacer(6);
  const st = pill.addText(online ? "Online" : "Offline");
  st.font = Font.semiboldSystemFont(11);
  st.textColor = online ? C.white() : C.muted();
  return head;
}

function metric(parent, opts) {
  // opts: { label, value, detail, percent, icon, width, large }
  const card = parent.addStack();
  card.layoutVertically();
  card.setPadding(opts.large ? 10 : 8, 12, opts.large ? 10 : 8, 12);
  card.backgroundColor = new Color("#FFFFFF", 0.05);
  card.cornerRadius = 14;

  const top = card.addStack();
  top.centerAlignContent();
  if (opts.icon) {
    addSymbol(top, opts.icon, 12, C.muted());
    top.addSpacer(5);
  }
  const lab = top.addText(opts.label);
  lab.font = Font.semiboldSystemFont(11);
  lab.textColor = C.muted();
  top.addSpacer();
  if (opts.detail) {
    const d = top.addText(opts.detail);
    d.font = Font.systemFont(11);
    d.textColor = C.subtle();
    d.lineLimit = 1;
    top.addSpacer(8);
  }
  const val = top.addText(opts.value);
  val.font = Font.boldRoundedSystemFont(opts.large ? 20 : 17);
  val.textColor = C.white();

  card.addSpacer(opts.large ? 8 : 6);
  const bh = opts.large ? 7 : 6;
  const img = card.addImage(barImage(opts.percent, opts.width, bh));
  img.imageSize = new Size(opts.width, bh);
  return card;
}

function pickDisk(disks) {
  if (!Array.isArray(disks) || !disks.length) return null;
  return disks.find((d) => String(d.mount || "").toUpperCase().startsWith("C")) || disks[0];
}

function renderStats(data, online, lastSeen, family) {
  const large = family !== "medium" && family !== "small";
  const w = baseWidget();
  w.setPadding(large ? 16 : 12, large ? 16 : 14, large ? 14 : 12, large ? 16 : 14);

  header(w, online, large);
  w.addSpacer(large ? 12 : 8);

  const innerW = large ? 300 : 300;
  const colGap = 10;
  const cardW = Math.floor((innerW - colGap) / 2) - 24; // bar width inside card padding

  const cpu = data.cpu || {};
  const ram = data.ram || {};
  const bat = data.battery;
  const disk = pickDisk(data.disks);

  const items = [
    { label: "CPU", icon: "cpu", value: clampPct(cpu.percent) + "%", percent: cpu.percent },
    {
      label: "RAM", icon: "memorychip", value: clampPct(ram.percent) + "%", percent: ram.percent,
      detail: ram.totalGb != null ? fmtGb(ram.usedGb) + " / " + fmtGb(ram.totalGb) + " GB" : "",
    },
  ];
  if (bat && bat.percent != null) {
    const charging = !!bat.pluggedIn;
    items.push({
      label: "BATTERY", icon: charging ? "bolt.fill" : "battery.100",
      value: clampPct(bat.percent) + "%", percent: bat.percent,
      detail: charging ? (bat.status && /charg/i.test(bat.status) && !/charged/i.test(bat.status) ? "Charging" : "Plugged in") : "On battery",
    });
  } else {
    items.push({ label: "BATTERY", icon: "battery.0", value: "–", percent: 0, detail: "Unavailable" });
  }
  if (disk) {
    items.push({
      label: "STORAGE " + String(disk.mount || "C:").toUpperCase(), icon: "internaldrive",
      value: clampPct(disk.percent) + "%", percent: disk.percent,
      detail: fmtGb(disk.freeGb) + " GB free of " + fmtGb(disk.totalGb) + " GB",
    });
  } else {
    items.push({ label: "STORAGE", icon: "internaldrive", value: "–", percent: 0 });
  }

  if (family === "small") {
    for (const it of items) {
      metric(w, Object.assign({}, it, { width: 120, large: false }));
      w.addSpacer(6);
    }
  } else {
    for (let i = 0; i < items.length; i += 2) {
      const row = w.addStack();
      row.layoutHorizontally();
      const a = row.addStack();
      a.layoutVertically();
      metric(a, Object.assign({}, items[i], { width: cardW, large }));
      row.addSpacer(colGap);
      const b = row.addStack();
      b.layoutVertically();
      if (items[i + 1]) metric(b, Object.assign({}, items[i + 1], { width: cardW, large }));
      w.addSpacer(large ? 10 : 8);
    }
  }

  w.addSpacer();
  const foot = w.addStack();
  foot.centerAlignContent();
  const parts = [];
  if (data.uptimeText) parts.push("Up " + data.uptimeText);
  if (data.gpu && data.gpu.tempC != null) parts.push("GPU " + Math.round(data.gpu.tempC) + "°C");
  const left = foot.addText(parts.join("  ·  "));
  left.font = Font.mediumSystemFont(11);
  left.textColor = C.subtle();
  foot.addSpacer();
  const rightText = online
    ? "Updated " + hhmm(new Date())
    : "Last seen " + hhmm(lastSeen || new Date());
  const right = foot.addText(rightText);
  right.font = Font.mediumSystemFont(11);
  right.textColor = C.subtle();
  return w;
}

// ---------- main ----------
async function run() {
  const family = config.widgetFamily || "large";
  let url = kcGet(KC_URL);
  let token = kcGet(KC_TOKEN);
  const inApp = !config.runsInWidget;

  if (inApp && (wantsReset() || !url || !token)) {
    await promptSetup();
    url = kcGet(KC_URL);
    token = kcGet(KC_TOKEN);
  } else if (!inApp && wantsReset()) {
    try { Keychain.remove(KC_URL); Keychain.remove(KC_TOKEN); } catch (e) {}
    url = ""; token = "";
  }

  let w;
  if (!url || !token) {
    w = messageCard("Laptop Stats", "Tap once to connect", "Then paste the URL and token from your laptop.");
  } else {
    let data = null;
    let online = false;
    try {
      data = await fetchStats(url, token);
      online = true;
      writeCache(data);
    } catch (e) {
      const cached = readCache();
      if (cached && cached.data) {
        w = renderStats(cached.data, false, new Date(cached.savedAt), family);
      } else {
        w = messageCard("Laptop Stats", "Laptop offline", "No stats received yet. Check Tailscale is on.");
      }
    }
    if (online) w = renderStats(data, true, null, family);
  }

  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  if (config.runsInWidget) Script.setWidget(w);
  else if (family === "medium") await w.presentMedium();
  else if (family === "small") await w.presentSmall();
  else await w.presentLarge();
  Script.complete();
}

module.exports = {
  run,
  _test: { normalizeUrl, clampPct, fmtGb, pickDisk, hhmm },
};
