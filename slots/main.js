// Grok Widget module: Christmas Countdown (generic, no personal data).
const SETTINGS = {
  title: "Christmas",
  month: 12, // 1-12
  day: 25,
  symbol: "gift.fill",
  todayText: "Merry Christmas! 🎄",
};

function nextTarget(now) {
  let t = new Date(now.getFullYear(), SETTINGS.month - 1, SETTINGS.day);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (t < today) t = new Date(now.getFullYear() + 1, SETTINGS.month - 1, SETTINGS.day);
  return t;
}

function daysBetween(a, b) {
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / 86400000);
}

async function run() {
  const now = new Date();
  const target = nextTarget(now);
  const days = daysBetween(now, target);
  const family = config.widgetFamily || "medium";

  const w = new ListWidget();
  const g = new LinearGradient();
  g.colors = [new Color("#7a1020"), new Color("#0f3d2a")];
  g.locations = [0, 1];
  g.startPoint = new Point(0, 0);
  g.endPoint = new Point(1, 1);
  w.backgroundGradient = g;
  w.setPadding(14, 16, 14, 16);
  const white = Color.white();
  const soft = new Color("#ffffff", 0.75);

  const head = w.addStack();
  head.centerAlignContent();
  const icon = head.addImage(SFSymbol.named(SETTINGS.symbol).image);
  icon.imageSize = new Size(16, 16);
  icon.tintColor = new Color("#ffd166");
  head.addSpacer(6);
  const ht = head.addText(SETTINGS.title.toUpperCase());
  ht.font = Font.semiboldSystemFont(12);
  ht.textColor = soft;
  head.addSpacer();
  if (family !== "small") {
    const df = new DateFormatter();
    df.dateFormat = "EEE d MMM yyyy";
    const dt = head.addText(df.string(target));
    dt.font = Font.mediumSystemFont(12);
    dt.textColor = soft;
  }

  w.addSpacer();

  if (days === 0) {
    const t = w.addText(SETTINGS.todayText);
    t.font = Font.boldSystemFont(family === "small" ? 20 : 28);
    t.textColor = white;
    t.minimumScaleFactor = 0.5;
  } else {
    const row = w.addStack();
    row.bottomAlignContent();
    const n = row.addText(String(days));
    n.font = Font.boldRoundedSystemFont(family === "small" ? 46 : 58);
    n.textColor = white;
    row.addSpacer(8);
    const lbl = row.addText(days === 1 ? "sleep to go!" : (family === "small" ? "days" : "sleeps to go"));
    lbl.font = Font.semiboldSystemFont(family === "small" ? 14 : 18);
    lbl.textColor = soft;
    if (family !== "small") {
      w.addSpacer(4);
      const weeks = Math.floor(days / 7), rem = days % 7;
      const sub = w.addText(weeks > 0 ? `${weeks} week${weeks > 1 ? "s" : ""}${rem ? ` and ${rem} day${rem > 1 ? "s" : ""}` : ""}` : `${days} day${days > 1 ? "s" : ""} left`);
      sub.font = Font.mediumSystemFont(13);
      sub.textColor = soft;
    }
  }

  w.addSpacer();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 1);
  w.refreshAfterDate = tomorrow;

  if (config.runsInWidget) Script.setWidget(w);
  else if (family === "small") await w.presentSmall();
  else await w.presentMedium();
  Script.complete();
}

module.exports = { run, _test: { nextTarget, daysBetween } };
