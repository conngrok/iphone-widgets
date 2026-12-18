// Grok Widget module: 1 April Monochrome Dot Countdown (no personal data).
const SETTINGS = {
  title: "1 APRIL",
  subtitleDate: "1 Apr 2027",
  startDate: "2026-12-18",
  targetDate: "2027-04-01",
  arrivedText: "It's 1 April",
};

function parseYMD(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function todayUTC(now) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

function computeProgress(now) {
  const start = parseYMD(SETTINGS.startDate);
  const target = parseYMD(SETTINGS.targetDate);
  const today = todayUTC(now);
  const totalDays = Math.max(1, Math.round((target - start) / 86400000));
  const rawRemaining = Math.round((target - today) / 86400000);
  const remaining = Math.max(0, Math.min(totalDays, rawRemaining));
  const elapsed = totalDays - remaining;
  return { totalDays, remaining, elapsed, rawRemaining };
}

// Opacity for dot index i (0 .. totalDays - 1).
// Remaining days (from index `elapsed` to end) are bright white.
// Passed days (0 .. elapsed - 1) fade away smoothly: recent days dim, older days ghostly.
function dotAlpha(index, elapsed) {
  if (index >= elapsed) return 1.0;
  const age = elapsed - index; // 1 = most recently faded, 2 = day before, etc.
  if (age === 1) return 0.30;
  if (age === 2) return 0.18;
  return 0.09;
}

function renderDotGrid(totalDays, elapsed, cols, width, height) {
  const rows = Math.ceil(totalDays / cols);
  const ctx = new DrawContext();
  ctx.size = new Size(width, height);
  ctx.opaque = false;
  ctx.respectScreenScale = true;

  const cellW = width / cols;
  const cellH = height / rows;
  const dotSize = Math.min(cellW, cellH) * 0.58;
  const offsetX = (cellW - dotSize) / 2;
  const offsetY = (cellH - dotSize) / 2;

  for (let i = 0; i < totalDays; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * cellW + offsetX;
    const y = row * cellH + offsetY;
    const alpha = dotAlpha(i, elapsed);
    ctx.setFillColor(new Color("#FFFFFF", alpha));
    ctx.fillEllipse(new Rect(x, y, dotSize, dotSize));
  }
  return ctx.getImage();
}

async function run() {
  const now = new Date();
  const { totalDays, remaining, elapsed, rawRemaining } = computeProgress(now);
  const family = config.widgetFamily || "medium";
  const isSmall = family === "small";

  const w = new ListWidget();
  const g = new LinearGradient();
  g.colors = [new Color("#09090B"), new Color("#17171B")];
  g.locations = [0, 1];
  g.startPoint = new Point(0, 0);
  g.endPoint = new Point(1, 1);
  w.backgroundGradient = g;
  w.setPadding(isSmall ? 12 : 14, isSmall ? 12 : 16, isSmall ? 12 : 14, isSmall ? 12 : 16);

  const white = new Color("#FFFFFF");
  const muted = new Color("#FFFFFF", 0.55);
  const subtle = new Color("#FFFFFF", 0.35);

  // Header row
  const head = w.addStack();
  head.centerAlignContent();

  if (rawRemaining <= 0) {
    const done = head.addText(SETTINGS.arrivedText);
    done.font = Font.boldSystemFont(isSmall ? 18 : 26);
    done.textColor = white;
  } else {
    const left = head.addStack();
    left.bottomAlignContent();
    const num = left.addText(String(remaining));
    num.font = Font.boldRoundedSystemFont(isSmall ? 30 : 38);
    num.textColor = white;
    left.addSpacer(6);
    const unit = left.addText(remaining === 1 ? "day" : "days");
    unit.font = Font.mediumSystemFont(isSmall ? 13 : 15);
    unit.textColor = muted;
  }

  head.addSpacer();

  if (!isSmall) {
    const right = head.addStack();
    right.layoutVertically();
    const tRow = right.addStack();
    tRow.addSpacer();
    const title = tRow.addText(SETTINGS.title);
    title.font = Font.semiboldSystemFont(13);
    title.textColor = white;

    const sRow = right.addStack();
    sRow.addSpacer();
    const weeks = Math.floor(remaining / 7);
    const remDays = remaining % 7;
    const subStr = rawRemaining <= 0
      ? SETTINGS.subtitleDate
      : (weeks > 0 ? `${weeks}w ${remDays}d · ${SETTINGS.subtitleDate}` : SETTINGS.subtitleDate);
    const sub = sRow.addText(subStr);
    sub.font = Font.mediumSystemFont(11);
    sub.textColor = subtle;
  }

  w.addSpacer(isSmall ? 8 : 10);

  // Dot matrix: 26x4 = 104 exact dots on medium/large, 13x8 = 104 exact dots on small.
  const cols = isSmall ? 13 : 26;
  const gridW = isSmall ? 132 : 298;
  const gridH = isSmall ? 78 : 54;
  const img = renderDotGrid(totalDays, elapsed, cols, gridW, gridH);
  const imgEl = w.addImage(img);
  imgEl.imageSize = new Size(gridW, gridH);
  imgEl.centerAlignImage();

  if (isSmall) {
    w.addSpacer(4);
    const foot = w.addText(SETTINGS.title);
    foot.font = Font.semiboldSystemFont(10);
    foot.textColor = subtle;
    foot.centerAlignText();
  }

  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

  if (config.runsInWidget) Script.setWidget(w);
  else if (isSmall) await w.presentSmall();
  else await w.presentMedium();
  Script.complete();
}

module.exports = { run, _test: { computeProgress, dotAlpha } };
