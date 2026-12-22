// Grok Widget module: Little Animated Buddy + Cot Alarm silencer (Small 2x2 widget).
// On the Home Screen, the little character shifts pose & mood throughout the day,
// and shows the Cot Alarm status when Home Assistant is linked on this iPhone.
// Tap the widget (Run Script) to silence a ringing Cot Alarm in one tap (the
// monitor itself is never disarmed) and see the buddy wave, bounce, blink & dance!
//
// Privacy: Home Assistant URL(s) and token are read ONLY from this iPhone's
// Scriptable Keychain (keys "grok_ha_urls" and "grok_ha_token"). Nothing
// personal is stored in this public file.

const HA = {
  urlsKey: "grok_ha_urls",
  tokenKey: "grok_ha_token",
  alarmEntity: "input_boolean.cot_alarm_active",
  monitorEntity: "input_boolean.cot_monitor_enabled",
  reasonEntity: "input_text.cot_alarm_reason",
  timeout: 4,
};

// ---------- Poses ----------

function pickPose(now) {
  const hour = now.getHours();
  if (hour >= 23 || hour < 6) {
    return { id: "sleepy", label: "zZz", accent: "#A78BFA", bubble: "zZz" };
  }
  const slot = Math.floor((hour * 60 + now.getMinutes()) / 15) % 5;
  const poses = [
    { id: "wave",  label: "Hey!",   accent: "#38BDF8", bubble: "hi!" },
    { id: "jump",  label: "Yay!",   accent: "#FBBF24", bubble: "★" },
    { id: "dance", label: "Vibe",   accent: "#F472B6", bubble: "♪" },
    { id: "chill", label: "Chill",  accent: "#34D399", bubble: "☕" },
    { id: "heart", label: "Nice!",  accent: "#FB7185", bubble: "♥" },
  ];
  return poses[slot];
}

const ALERT_POSE = { id: "alert", label: "Alert!", accent: "#F87171", bubble: "!" };

// ---------- Home Assistant helpers ----------

function parseUrls(raw) {
  return String(raw || "")
    .split(/[\s,]+/)
    .map(s => s.trim().replace(/\/+$/, ""))
    .filter(s => /^https?:\/\/.+/i.test(s));
}

function kcGet(key) {
  try { return Keychain.contains(key) ? String(Keychain.get(key) || "") : ""; } catch (e) { return ""; }
}

function getHAConfig() {
  const urls = parseUrls(kcGet(HA.urlsKey));
  const token = kcGet(HA.tokenKey).trim();
  return { urls, token, configured: urls.length > 0 && token.length > 0 };
}

async function haCall(base, token, method, path, body) {
  const req = new Request(base + path);
  req.method = method;
  req.timeoutInterval = HA.timeout;
  req.headers = { "Authorization": "Bearer " + token, "Content-Type": "application/json" };
  if (body) req.body = JSON.stringify(body);
  const text = await req.loadString();
  const code = req.response ? req.response.statusCode : 0;
  if (code < 200 || code >= 300) throw new Error("HTTP " + code);
  try { return JSON.parse(text); } catch (e) { return text; }
}

// Try each saved URL in order; returns the first base that answers.
async function findWorkingBase(cfg) {
  for (const base of cfg.urls) {
    try {
      const st = await haCall(base, cfg.token, "GET", "/api/states/" + HA.alarmEntity);
      if (st && typeof st.state === "string") return { base, alarm: st.state };
    } catch (e) { /* try next URL */ }
  }
  return null;
}

async function readState(base, token, entity) {
  try {
    const st = await haCall(base, token, "GET", "/api/states/" + entity);
    return st && typeof st.state === "string" ? st.state : null;
  } catch (e) { return null; }
}

// Full status: { configured, reachable, alarm, monitor, reason, base }
async function getHAStatus(cfg) {
  if (!cfg.configured) return { configured: false, reachable: false };
  const found = await findWorkingBase(cfg);
  if (!found) return { configured: true, reachable: false };
  const [monitor, reason] = await Promise.all([
    readState(found.base, cfg.token, HA.monitorEntity),
    readState(found.base, cfg.token, HA.reasonEntity),
  ]);
  return { configured: true, reachable: true, base: found.base, alarm: found.alarm, monitor, reason: cleanReason(reason) };
}

// Silence the current alarm only. Never touches the monitor armed toggle.
async function silenceAlarm(cfg, preferredBase) {
  const order = preferredBase ? [preferredBase].concat(cfg.urls.filter(u => u !== preferredBase)) : cfg.urls.slice();
  for (const base of order) {
    try {
      await haCall(base, cfg.token, "POST", "/api/services/input_boolean/turn_off", { entity_id: HA.alarmEntity });
      return { ok: true, base };
    } catch (e) { /* try next URL */ }
  }
  return { ok: false };
}

function cleanReason(r) {
  const s = String(r || "").trim();
  if (!s || /^(unknown|unavailable|none)$/i.test(s)) return "";
  return s.length > 40 ? s.slice(0, 39) + "…" : s;
}

// ---------- Drawing (Home Screen widget) ----------

function addLine(ctx, x1, y1, x2, y2, width, color) {
  const p = new Path();
  p.move(new Point(x1, y1));
  p.addLine(new Point(x2, y2));
  ctx.setStrokeColor(color);
  ctx.setLineWidth(width);
  ctx.addPath(p);
  ctx.strokePath();
}

function drawBuddy(pose) {
  const W = 150, H = 150;
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.opaque = false;
  ctx.respectScreenScale = true;

  const isJump = pose.id === "jump";
  const isDance = pose.id === "dance";
  const isSleep = pose.id === "sleepy";
  const isWave = pose.id === "wave" || pose.id === "alert";
  const isAlert = pose.id === "alert";
  const lift = isJump ? -14 : (isDance ? -5 : 0);
  const cx = W / 2 + (isDance ? 4 : 0);

  // Soft ground shadow
  const shW = isJump ? 34 : 48;
  ctx.setFillColor(new Color("#000000", 0.35));
  ctx.fillEllipse(new Rect(W / 2 - shW / 2, 126, shW, 10));

  // Legs
  const limbColor = new Color("#E2E8F0");
  const hipY = 104 + lift;
  if (isJump) {
    addLine(ctx, cx - 8, hipY, cx - 18, hipY + 14, 6, limbColor);
    addLine(ctx, cx + 8, hipY, cx + 18, hipY + 14, 6, limbColor);
  } else if (isDance) {
    addLine(ctx, cx - 7, hipY, cx - 16, 125 + lift, 6, limbColor);
    addLine(ctx, cx + 7, hipY, cx + 13, 123 + lift, 6, limbColor);
  } else {
    addLine(ctx, cx - 8, hipY, cx - 10, 126 + lift, 6, limbColor);
    addLine(ctx, cx + 8, hipY, cx + 10, 126 + lift, 6, limbColor);
  }

  // Arms
  const shY = 82 + lift;
  if (isWave) {
    addLine(ctx, cx - 16, shY, cx - 28, shY + 14, 6, limbColor);
    addLine(ctx, cx + 16, shY, cx + 33, shY - 18, 6, limbColor);
  } else if (isJump) {
    addLine(ctx, cx - 16, shY, cx - 32, shY - 18, 6, limbColor);
    addLine(ctx, cx + 16, shY, cx + 32, shY - 18, 6, limbColor);
  } else if (isDance) {
    addLine(ctx, cx - 16, shY, cx - 33, shY - 12, 6, limbColor);
    addLine(ctx, cx + 16, shY, cx + 31, shY + 10, 6, limbColor);
  } else if (isSleep) {
    addLine(ctx, cx - 16, shY, cx - 24, shY + 15, 6, limbColor);
    addLine(ctx, cx + 16, shY, cx + 24, shY + 15, 6, limbColor);
  } else {
    addLine(ctx, cx - 16, shY, cx - 29, shY + 11, 6, limbColor);
    addLine(ctx, cx + 16, shY, cx + 29, shY - 4, 6, limbColor);
  }

  // Hoodie body (rounded pill)
  const body = new Path();
  body.addRoundedRect(new Rect(cx - 19, 74 + lift, 38, 34), 14, 14);
  ctx.setFillColor(new Color(pose.accent));
  ctx.addPath(body);
  ctx.fillPath();

  // Subtle hoodie pocket highlight
  const pocket = new Path();
  pocket.addRoundedRect(new Rect(cx - 10, 91 + lift, 20, 10), 5, 5);
  ctx.setFillColor(new Color("#FFFFFF", 0.22));
  ctx.addPath(pocket);
  ctx.fillPath();

  // Head
  const headR = 23;
  const headY = 50 + lift;
  ctx.setFillColor(new Color("#F8FAFC"));
  ctx.fillEllipse(new Rect(cx - headR, headY - headR, headR * 2, headR * 2));

  // Rosy cheeks
  ctx.setFillColor(new Color("#FB7185", 0.35));
  ctx.fillEllipse(new Rect(cx - 16, headY + 3, 7, 4));
  ctx.fillEllipse(new Rect(cx + 9, headY + 3, 7, 4));

  // Eyes & Mouth
  const ink = new Color("#0F172A");
  if (isSleep) {
    addLine(ctx, cx - 11, headY - 1, cx - 4, headY - 1, 2.4, ink);
    addLine(ctx, cx + 4, headY - 1, cx + 11, headY - 1, 2.4, ink);
    ctx.setFillColor(ink);
    ctx.fillEllipse(new Rect(cx - 2.5, headY + 7, 5, 5));
  } else {
    ctx.setFillColor(ink);
    const eyeH = isAlert ? 8 : 6.5;
    ctx.fillEllipse(new Rect(cx - 10, headY - 5 - (isAlert ? 1 : 0), 5.5, eyeH));
    ctx.fillEllipse(new Rect(cx + 4.5, headY - 5 - (isAlert ? 1 : 0), 5.5, eyeH));
    // Tiny eye sparkles
    ctx.setFillColor(new Color("#FFFFFF"));
    ctx.fillEllipse(new Rect(cx - 8.5, headY - 4, 2, 2));
    ctx.fillEllipse(new Rect(cx + 6, headY - 4, 2, 2));
    if (isAlert) {
      // Surprised "o" mouth
      ctx.setFillColor(ink);
      ctx.fillEllipse(new Rect(cx - 3.5, headY + 6, 7, 8));
    } else {
      // Happy smile
      const sm = new Path();
      sm.move(new Point(cx - 6, headY + 7));
      sm.addQuadCurve(new Point(cx + 6, headY + 7), new Point(cx, headY + 13));
      ctx.setStrokeColor(ink);
      ctx.setLineWidth(2.4);
      ctx.addPath(sm);
      ctx.strokePath();
    }
  }

  // Cute floating speech / mood bubble in top-right
  const bx = 104, by = 14;
  const bub = new Path();
  bub.addRoundedRect(new Rect(bx, by, 34, 22), 11, 11);
  ctx.setFillColor(new Color("#FFFFFF", isAlert ? 0.9 : 0.14));
  ctx.addPath(bub);
  ctx.fillPath();
  ctx.setFont(Font.boldSystemFont(12));
  ctx.setTextColor(new Color(isAlert ? "#B91C1C" : pose.accent));
  ctx.setTextAlignedCenter();
  ctx.drawTextInRect(pose.bubble, new Rect(bx, by + 3, 34, 18));

  return ctx.getImage();
}

function setGradient(w, c1, c2) {
  const grad = new LinearGradient();
  grad.colors = [new Color(c1), new Color(c2)];
  grad.locations = [0, 1];
  grad.startPoint = new Point(0, 0);
  grad.endPoint = new Point(1, 1);
  w.backgroundGradient = grad;
}

// ---------- Animated page (tap view) ----------

function escHTML(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function buildAnimatedHTML(pose, banner) {
  const b = banner || { text: "", kind: "hidden" };
  const tpl = "<!doctype html>\n<html>\n<head>\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<style>\n  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }\n  body {\n    min-height: 100vh;\n    background: linear-gradient(150deg, #0d1018 0%, #1b2234 100%);\n    color: #fff;\n    font-family: -apple-system, BlinkMacSystemFont, \"SF Pro Rounded\", sans-serif;\n    display: flex; flex-direction: column; justify-content: center; align-items: center;\n    padding: 24px;\n    transition: background .4s ease;\n  }\n  body.alert { background: linear-gradient(150deg, #3B0B14 0%, #6B1222 100%); }\n  .banner {\n    max-width: 340px; width: 100%;\n    text-align: center; font-size: 15px; font-weight: 600;\n    padding: 11px 16px; border-radius: 14px; margin-bottom: 18px;\n    background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.12);\n  }\n  .banner.hidden { display: none; }\n  .banner.good { background: rgba(34,197,94,0.18); border-color: rgba(74,222,128,0.55); color: #86EFAC; }\n  .banner.calm { color: #CBD5E1; font-weight: 500; }\n  .banner.warn { background: rgba(245,158,11,0.16); border-color: rgba(251,191,36,0.5); color: #FCD34D; }\n  .banner.bad  { background: rgba(239,68,68,0.18); border-color: rgba(248,113,113,0.55); color: #FCA5A5; }\n  .banner.alert{ background: rgba(255,255,255,0.92); color: #991B1B; border-color: transparent; }\n  .stage { width: 220px; height: 220px; display: flex; justify-content: center; align-items: center; }\n  svg { width: 210px; height: 210px; overflow: visible; }\n  .buddy { transform-origin: 100px 150px; animation: bounce 1.35s ease-in-out infinite; }\n  .arm-r { transform-origin: 118px 104px; animation: wave 0.7s ease-in-out infinite; }\n  .arm-l { transform-origin: 82px 104px; animation: swayL 1.35s ease-in-out infinite; }\n  .eyes { transform-origin: 100px 66px; animation: blink 3.8s infinite; }\n  .shadow { transform-origin: 100px 168px; animation: sh 1.35s ease-in-out infinite; }\n  .bubble { animation: floatB 1.6s ease-in-out infinite; }\n\n  body.dance .buddy { animation: danceBody 0.55s ease-in-out infinite alternate; }\n  body.dance .arm-r { animation: danceArmR 0.55s ease-in-out infinite alternate; }\n  body.dance .arm-l { animation: danceArmL 0.55s ease-in-out infinite alternate; }\n  body.jump .buddy { animation: bigJump 0.8s cubic-bezier(.3,.7,.4,1) infinite; }\n  body.jump .shadow { animation: bigSh 0.8s cubic-bezier(.3,.7,.4,1) infinite; }\n\n  @keyframes bounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }\n  @keyframes sh { 0%,100%{transform:scaleX(1);opacity:.38} 50%{transform:scaleX(.78);opacity:.22} }\n  @keyframes wave { 0%,100%{transform:rotate(-18deg)} 50%{transform:rotate(24deg)} }\n  @keyframes swayL { 0%,100%{transform:rotate(5deg)} 50%{transform:rotate(-10deg)} }\n  @keyframes blink { 0%,92%,100%{transform:scaleY(1)} 96%{transform:scaleY(.1)} }\n  @keyframes floatB { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }\n  @keyframes danceBody { 0%{transform:translate(-6px,0) rotate(-6deg)} 100%{transform:translate(6px,-8px) rotate(6deg)} }\n  @keyframes danceArmR { 0%{transform:rotate(-45deg)} 100%{transform:rotate(35deg)} }\n  @keyframes danceArmL { 0%{transform:rotate(45deg)} 100%{transform:rotate(-35deg)} }\n  @keyframes bigJump { 0%,100%{transform:translateY(0) scaleY(.94)} 45%{transform:translateY(-30px) scaleY(1.05)} }\n  @keyframes bigSh { 0%,100%{transform:scaleX(1);opacity:.38} 45%{transform:scaleX(.55);opacity:.15} }\n\n  .btns { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 26px; max-width: 340px; }\n  .btns.ha { margin-top: 12px; }\n  button {\n    background: rgba(255,255,255,0.1);\n    border: 1px solid rgba(255,255,255,0.16);\n    color: #fff; font-size: 14px; font-weight: 600;\n    padding: 10px 16px; border-radius: 999px;\n    font-family: inherit;\n  }\n  button.active { background: @@ACCENT@@; color: #0b0e16; border-color: transparent; }\n  button.silence { background: #DC2626; border-color: transparent; }\n  button.setup { color: #CBD5E1; }\n</style>\n</head>\n<body class=\"wave\">\n  <div id=\"banner\" class=\"banner @@BKIND@@\">@@BTEXT@@</div>\n  <div class=\"stage\">\n    <svg viewBox=\"0 0 200 200\">\n      <ellipse class=\"shadow\" cx=\"100\" cy=\"168\" rx=\"32\" ry=\"7\" fill=\"#000\"/>\n      <g class=\"buddy\">\n        <!-- Legs -->\n        <line x1=\"90\" y1=\"136\" x2=\"87\" y2=\"164\" stroke=\"#E2E8F0\" stroke-width=\"8\" stroke-linecap=\"round\"/>\n        <line x1=\"110\" y1=\"136\" x2=\"113\" y2=\"164\" stroke=\"#E2E8F0\" stroke-width=\"8\" stroke-linecap=\"round\"/>\n        <!-- Arms -->\n        <g class=\"arm-l\"><line x1=\"80\" y1=\"104\" x2=\"60\" y2=\"124\" stroke=\"#E2E8F0\" stroke-width=\"8\" stroke-linecap=\"round\"/></g>\n        <g class=\"arm-r\"><line x1=\"120\" y1=\"104\" x2=\"146\" y2=\"76\" stroke=\"#E2E8F0\" stroke-width=\"8\" stroke-linecap=\"round\"/></g>\n        <!-- Hoodie -->\n        <rect id=\"hoodie\" x=\"75\" y=\"94\" width=\"50\" height=\"46\" rx=\"18\" fill=\"@@ACCENT@@\"/>\n        <rect x=\"86\" y=\"117\" width=\"28\" height=\"13\" rx=\"6\" fill=\"#fff\" opacity=\"0.24\"/>\n        <!-- Head -->\n        <circle cx=\"100\" cy=\"66\" r=\"29\" fill=\"#F8FAFC\"/>\n        <ellipse cx=\"81\" cy=\"71\" rx=\"5\" ry=\"3\" fill=\"#FB7185\" opacity=\"0.4\"/>\n        <ellipse cx=\"119\" cy=\"71\" rx=\"5\" ry=\"3\" fill=\"#FB7185\" opacity=\"0.4\"/>\n        <g class=\"eyes\">\n          <ellipse cx=\"89\" cy=\"63\" rx=\"3.8\" ry=\"4.5\" fill=\"#0F172A\"/>\n          <ellipse cx=\"111\" cy=\"63\" rx=\"3.8\" ry=\"4.5\" fill=\"#0F172A\"/>\n          <circle cx=\"90.5\" cy=\"61.5\" r=\"1.3\" fill=\"#fff\"/>\n          <circle cx=\"112.5\" cy=\"61.5\" r=\"1.3\" fill=\"#fff\"/>\n        </g>\n        <path d=\"M92 75 Q100 83 108 75\" stroke=\"#0F172A\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/>\n      </g>\n      <g class=\"bubble\">\n        <rect x=\"136\" y=\"18\" width=\"44\" height=\"28\" rx=\"14\" fill=\"#fff\" opacity=\"0.14\"/>\n        <text id=\"bub\" x=\"158\" y=\"37\" text-anchor=\"middle\" fill=\"@@ACCENT@@\" font-size=\"14\" font-weight=\"700\">@@BUBBLE@@</text>\n      </g>\n    </svg>\n  </div>\n  <div class=\"btns\">\n    <button class=\"active\" onclick=\"setMode('wave','hi!',this)\">Wave</button>\n    <button onclick=\"setMode('dance','♪',this)\">Dance</button>\n    <button onclick=\"setMode('jump','★',this)\">Jump</button>\n  </div>\n  <div class=\"btns ha\">\n    <button class=\"silence\" onclick=\"location.href='buddy://silence'\">Silence Now</button>\n    <button class=\"setup\" onclick=\"location.href='buddy://setup'\">HA Setup</button>\n  </div>\n  <script>\n    function setMode(m, txt, btn) {\n      document.body.className = m;\n      document.getElementById('bub').textContent = txt;\n      document.querySelectorAll('.btns button').forEach(b => b.classList.remove('active'));\n      btn.classList.add('active');\n    }\n    function setBanner(text, kind) {\n      var el = document.getElementById('banner');\n      el.textContent = text || '';\n      el.className = 'banner ' + (kind || 'calm');\n      document.body.className = (kind === 'alert') ? 'alert' : 'wave';\n    }\n  <\\/script>\n</body>\n</html>";
  return tpl
    .split("@@ACCENT@@").join(escHTML(pose.accent))
    .split("@@BUBBLE@@").join(escHTML(pose.bubble))
    .split("@@BKIND@@").join(escHTML(b.kind || "hidden"))
    .split("@@BTEXT@@").join(escHTML(b.text));
}

function bannerJS(text, kind) {
  // JSON.stringify produces a safe JS string literal; also escape "<" so nothing can close a tag.
  const t = JSON.stringify(String(text || "")).replace(/</g, "\\u003c");
  const k = JSON.stringify(String(kind || "calm"));
  return "setBanner(" + t + ", " + k + "); true;";
}

function calmBanner(status) {
  if (!status.configured) return { text: "Home Assistant not set up · tap HA Setup", kind: "warn" };
  if (!status.reachable) return { text: "Couldn't reach Home Assistant", kind: "bad" };
  if (status.alarm === "on") return { text: "Alarm ringing" + (status.reason ? " · " + status.reason : "") + " · tap Silence Now", kind: "alert" };
  if (status.monitor === "off") return { text: "All calm · Monitor paused", kind: "warn" };
  if (status.monitor === "on") return { text: "All calm · Monitor armed", kind: "calm" };
  return { text: "All calm", kind: "calm" };
}

// ---------- Setup alert ----------

// Returns "saved" | "cleared" | "buddy" | "cancel"
async function showSetupAlert(firstTime) {
  const cfg = getHAConfig();
  const a = new Alert();
  a.title = "Cot Alarm · Home Assistant";
  a.message = (firstTime
    ? "Link Home Assistant so one tap on your buddy silences a ringing Cot Alarm (the monitor stays armed).\n\n"
    : "") +
    "Enter your Home Assistant URL(s), comma-separated (tried in order), and a Long-Lived Access Token. " +
    "These are saved only in this iPhone's Keychain." +
    (cfg.configured ? "\n\nLeave the token blank to keep the saved one." : "");
  a.addTextField("Home Assistant URL(s), comma-separated", cfg.urls.join(", "));
  a.addSecureTextField(cfg.token ? "Token (blank = keep saved)" : "Long-Lived Access Token", "");
  a.addAction("Save & Test");
  if (firstTime) a.addAction("Just Open Buddy");
  else if (cfg.configured) a.addDestructiveAction("Clear HA Settings");
  a.addCancelAction("Cancel");
  const idx = await a.presentAlert();
  if (idx === -1) return "cancel";
  if (idx === 1) {
    if (firstTime) return "buddy";
    if (cfg.configured) {
      try { Keychain.remove(HA.urlsKey); } catch (e) {}
      try { Keychain.remove(HA.tokenKey); } catch (e) {}
      return "cleared";
    }
    return "cancel";
  }
  const urls = parseUrls(a.textFieldValue(0));
  const typed = String(a.textFieldValue(1) || "").trim();
  const token = typed || cfg.token;
  if (!urls.length || !token) {
    const e = new Alert();
    e.title = "Missing details";
    e.message = "Please enter at least one URL starting with http:// or https:// and a token.";
    e.addAction("OK");
    await e.presentAlert();
    return "cancel";
  }
  Keychain.set(HA.urlsKey, urls.join(", "));
  Keychain.set(HA.tokenKey, token);
  return "saved";
}

// ---------- Tap view ----------

async function openBuddy(pose, banner) {
  const wv = new WebView();
  let busy = false;
  wv.shouldAllowRequest = (request) => {
    const url = String(request && request.url || "");
    if (url.indexOf("buddy://silence") === 0) {
      if (!busy) { busy = true; handleSilence(wv).catch(() => {}).then(() => { busy = false; }); }
      return false;
    }
    if (url.indexOf("buddy://setup") === 0) {
      if (!busy) { busy = true; handleSetup(wv).catch(() => {}).then(() => { busy = false; }); }
      return false;
    }
    return true;
  };
  await wv.loadHTML(buildAnimatedHTML(pose, banner));
  await wv.present(false);
}

async function setWVBanner(wv, text, kind) {
  try { await wv.evaluateJavaScript(bannerJS(text, kind), false); } catch (e) {}
}

async function handleSilence(wv) {
  const cfg = getHAConfig();
  if (!cfg.configured) {
    await setWVBanner(wv, "Home Assistant not set up · tap HA Setup", "warn");
    return;
  }
  await setWVBanner(wv, "Silencing…", "calm");
  const res = await silenceAlarm(cfg);
  if (!res.ok) { await setWVBanner(wv, "Couldn't reach Home Assistant", "bad"); return; }
  const monitor = await readState(res.base, cfg.token, HA.monitorEntity);
  await setWVBanner(wv, monitor === "off" ? "Alarm silenced ✓ — Monitor is paused" : "Alarm silenced ✓ — Monitor still armed", "good");
}

async function handleSetup(wv) {
  const result = await showSetupAlert(false);
  if (result === "cancel") return;
  if (result === "cleared") { await setWVBanner(wv, "Home Assistant settings cleared", "warn"); return; }
  const status = await getHAStatus(getHAConfig());
  const b = calmBanner(status);
  await setWVBanner(wv, status.reachable ? "Saved ✓ · " + b.text : b.text, status.reachable ? "good" : b.kind);
}

async function runTapped(pose) {
  let cfg = getHAConfig();

  if (!cfg.configured) {
    const result = await showSetupAlert(true);
    if (result === "cancel") { Script.complete(); return; }
    if (result === "buddy") { await openBuddy(pose, { text: "", kind: "hidden" }); Script.complete(); return; }
    const status = await getHAStatus(getHAConfig());
    const b = calmBanner(status);
    await openBuddy(pose, status.reachable ? { text: "Saved ✓ · " + b.text, kind: "good" } : b);
    Script.complete();
    return;
  }

  const status = await getHAStatus(cfg);
  if (status.reachable && status.alarm === "on") {
    // One-tap silence: fire immediately, no confirmation.
    const res = await silenceAlarm(cfg, status.base);
    if (res.ok) {
      const monitor = status.monitor != null ? status.monitor : await readState(res.base, cfg.token, HA.monitorEntity);
      await openBuddy(pose, { text: monitor === "off" ? "Alarm silenced ✓ — Monitor is paused" : "Alarm silenced ✓ — Monitor still armed", kind: "good" });
    } else {
      await openBuddy(pose, { text: "Couldn't silence · couldn't reach Home Assistant", kind: "bad" });
    }
    Script.complete();
    return;
  }

  await openBuddy(pose, calmBanner(status));
  Script.complete();
}

// ---------- Home Screen widget ----------

async function runWidget(pose) {
  const cfg = getHAConfig();
  const status = await getHAStatus(cfg);
  const ringing = status.reachable && status.alarm === "on";

  const w = new ListWidget();
  w.setPadding(6, 6, 6, 6);

  if (ringing) {
    setGradient(w, "#3B0B14", "#6B1222");
    w.addSpacer();
    const img = w.addImage(drawBuddy(ALERT_POSE));
    img.imageSize = new Size(92, 92);
    img.centerAlignImage();
    w.addSpacer(4);

    const reason = w.addText(status.reason ? status.reason : "ALARM RINGING");
    reason.font = Font.boldSystemFont(11);
    reason.textColor = new Color("#FECACA");
    reason.centerAlignText();
    reason.lineLimit = 1;
    reason.minimumScaleFactor = 0.7;
    w.addSpacer(4);

    const row = w.addStack();
    row.addSpacer();
    const pill = row.addStack();
    pill.backgroundColor = new Color("#FFFFFF", 0.95);
    pill.cornerRadius = 10;
    pill.setPadding(4, 9, 4, 9);
    const pt = pill.addText("TAP TO SILENCE");
    pt.font = Font.boldSystemFont(11);
    pt.textColor = new Color("#991B1B");
    pt.lineLimit = 1;
    pt.minimumScaleFactor = 0.7;
    row.addSpacer();
    w.addSpacer();
  } else {
    setGradient(w, "#0E1018", "#1B2030");
    w.addSpacer();
    const img = w.addImage(drawBuddy(pose));
    img.imageSize = new Size(118, 118);
    img.centerAlignImage();
    w.addSpacer(3);

    let text, color;
    if (!status.configured) { text = "Tap to set up"; color = "#94A3B8"; }
    else if (!status.reachable) { text = pose.label; color = pose.accent; }
    else if (status.monitor === "on") { text = "● Armed"; color = "#34D399"; }
    else if (status.monitor === "off") { text = "● Paused"; color = "#FBBF24"; }
    else { text = pose.label; color = pose.accent; }
    const st = w.addText(text);
    st.font = Font.semiboldSystemFont(11);
    st.textColor = new Color(color);
    st.centerAlignText();
    st.lineLimit = 1;
    w.addSpacer();
  }

  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  Script.setWidget(w);
  Script.complete();
}

async function run() {
  const pose = pickPose(new Date());
  if (!config.runsInWidget) {
    await runTapped(pose);
    return;
  }
  await runWidget(pose);
}

module.exports = { run, _test: { pickPose, buildAnimatedHTML, parseUrls, cleanReason, calmBanner, bannerJS, getHAStatus, silenceAlarm, runWidget, runTapped } };
