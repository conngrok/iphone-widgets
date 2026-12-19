// Grok Widget module: Family Calendar (100% local iOS Calendar, no personal data in repo).
const SETTINGS = {
  matchKeyword: "family",
  lookaheadDays: 14,
  maxEventsLarge: 7,
  maxEventsMedium: 3,
  maxEventsSmall: 2,
};

const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function dayKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function dayLabel(d, todayStart) {
  const diff = Math.round((startOfDay(d) - todayStart) / 86400000);
  if (diff <= 0) return "TODAY";
  if (diff === 1) return "TOMORROW";
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

function formatHM(d) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatEventTime(ev) {
  if (ev.isAllDay) return "All day";
  const start = formatHM(ev.startDate);
  if (!ev.endDate) return start;
  const sameDay = dayKey(ev.startDate) === dayKey(ev.endDate);
  if (sameDay && ev.endDate > ev.startDate) {
    return `${start}–${formatHM(ev.endDate)}`;
  }
  return start;
}

function prepareGroups(events, now, maxEvents) {
  const todayStart = startOfDay(now);
  const active = events
    .filter((ev) => {
      if (ev.isAllDay) return ev.endDate >= todayStart;
      return ev.endDate > now;
    })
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

function pickCalendars(allCals, customName) {
  const needle = (customName || SETTINGS.matchKeyword).trim().toLowerCase();
  const matched = allCals.filter((c) => (c.title || "").toLowerCase().includes(needle));
  if (matched.length > 0) {
    return {
      calendars: matched,
      title: matched.length === 1 ? matched[0].title : "Family",
      matchedFamily: true,
    };
  }
  return {
    calendars: allCals,
    title: "Calendar",
    matchedFamily: false,
  };
}

async function run(userConfig) {
  const cfg = userConfig || {};
  const now = new Date();
  const todayStart = startOfDay(now);
  const endRange = new Date(todayStart.getTime() + SETTINGS.lookaheadDays * 86400000);

  const family = config.widgetFamily || "large";
  const isSmall = family === "small";
  const isMedium = family === "medium";
  const maxEvents = isSmall ? SETTINGS.maxEventsSmall : (isMedium ? SETTINGS.maxEventsMedium : SETTINGS.maxEventsLarge);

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

  let headerTitle = "FAMILY CALENDAR";
  let matchedFamily = true;
  let result = { groups: [], totalCount: 0, hiddenCount: 0 };
  let permError = false;

  try {
    const allCals = await Calendar.forEvents();
    const picked = pickCalendars(allCals, cfg.familyCalendarName);
    matchedFamily = picked.matchedFamily;
    headerTitle = picked.title.toUpperCase();
    const rawEvents = picked.calendars.length > 0
      ? await CalendarEvent.between(todayStart, endRange, picked.calendars)
      : [];
    result = prepareGroups(rawEvents, now, maxEvents);
  } catch (e) {
    permError = true;
  }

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
  head.addSpacer();
  if (!isSmall) {
    const dateStr = `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
    const dt = head.addText(dateStr);
    dt.font = Font.mediumSystemFont(12);
    dt.textColor = subtle;
  }

  w.addSpacer(10);

  if (permError) {
    w.addSpacer();
    const msg = w.addText("Allow Calendar access in Scriptable to show your Family calendar.");
    msg.font = Font.mediumSystemFont(13);
    msg.textColor = muted;
    w.addSpacer();
  } else if (result.groups.length === 0) {
    w.addSpacer();
    const msg = w.addText(`Nothing on for the next ${SETTINGS.lookaheadDays} days`);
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

        // Subtle left accent bar
        const bar = row.addStack();
        bar.size = new Size(3, isSmall ? 18 : 22);
        bar.cornerRadius = 1.5;
        bar.backgroundColor = (ev.calendar && ev.calendar.color) ? ev.calendar.color : white;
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

  // Footer
  if (!isSmall) {
    const foot = w.addStack();
    foot.centerAlignContent();
    const noteText = !matchedFamily
      ? "No 'Family' calendar found — showing all"
      : (result.hiddenCount > 0
          ? `+${result.hiddenCount} more in next ${SETTINGS.lookaheadDays} days`
          : `Next ${SETTINGS.lookaheadDays} days`);
    const fl = foot.addText(noteText);
    fl.font = Font.mediumSystemFont(10);
    fl.textColor = subtle;
    foot.addSpacer();
    const upd = foot.addText(`Updated ${formatHM(now)}`);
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

module.exports = { run, _test: { prepareGroups, pickCalendars, formatEventTime } };
