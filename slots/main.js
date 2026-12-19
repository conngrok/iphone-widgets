// Grok Widget module: Baby Sprog Countdown (100% local, no personal data).
// Home Screen widget shows days left at top + daily changing Fruit/Veg, Animal & Object.
// Tap the widget (Run Script) to open a live animated preview where the 3 characters bounce & wiggle!

const DUE_DATE = "2027-04-13"; // 40w 0d = 280 days
const FULL_TERM_DAYS = 280;

// Weekly size comparisons (Weeks 20 to 40+), each with multiple daily variants.
const WEEKS = {
  20: { cm: "25 cm", wt: "300 g",
    veg: [["🍌","Banana"],["🥭","Small Mango"],["🥕","Big Carrot"]],
    ani: [["🐿️","Chipmunk"],["🐦","Starling"],["🐸","Bullfrog"]],
    obj: [["📱","Large Phone"],["🥫","Soup Tin"],["🪥","Toothbrush"]] },
  21: { cm: "27 cm", wt: "360 g",
    veg: [["🥕","Long Carrot"],["🍌","Large Banana"],["🌶️","Sweet Pepper"]],
    ani: [["🦜","Budgie"],["🐁","Gerbil"],["🐿️","Red Squirrel"]],
    obj: [["🍼","Baby Bottle"],["📒","Paperback"],["👟","Small Shoe"]] },
  22: { cm: "28 cm", wt: "430 g",
    veg: [["🍠","Sweet Potato"],["🥥","Coconut"],["🥒","Cucumber"]],
    ani: [["🦔","Hedgehog"],["🐹","Guinea Pig"],["🐥","Duckling"]],
    obj: [["🥫","Baked Beans Tin"],["🧸","Small Teddy"],["🕶️","Sunglasses Case"]] },
  23: { cm: "29 cm", wt: "500 g",
    veg: [["🥭","Large Mango"],["🍊","Grapefruit"],["🍆","Aubergine"],["🍠","Big Sweet Potato"]],
    ani: [["🦔","Baby Hedgehog"],["🐹","Guinea Pig"],["🐿️","Grey Squirrel"],["🐦","Robin"]],
    obj: [["🍺","Pint Glass"],["🍞","Mini Loaf"],["👟","Trainer"],["🎮","Game Controller"]] },
  24: { cm: "30 cm", wt: "600 g",
    veg: [["🌽","Ear of Corn"],["🍈","Cantaloupe"],["🥦","Big Broccoli"],["🥒","Large Courgette"]],
    ani: [["🐧","Puffin"],["🐢","Box Turtle"],["🦉","Little Owl"],["🐹","Chinchilla"]],
    obj: [["📏","30cm Ruler"],["🧴","Shampoo Bottle"],["🥖","Demi-Baguette"],["📚","Hardback Book"]] },
  25: { cm: "34 cm", wt: "660 g",
    veg: [["🥬","Swede"],["🥦","Cauliflower"],["🍆","Big Aubergine"]],
    ani: [["🦔","Full Hedgehog"],["🦜","Cockatiel"],["🐇","Baby Rabbit"]],
    obj: [["🧤","Boxing Glove"],["🎒","Lunchbox"],["⚽","Mini Football"]] },
  26: { cm: "35 cm", wt: "760 g",
    veg: [["🥬","Spring Onions"],["🥗","Romaine Lettuce"],["🥦","Large Cauliflower"]],
    ani: [["🐿️","Fluffy Squirrel"],["🦆","Mallard Duckling"],["🐱","Tiny Kitten"]],
    obj: [["🥾","Hiking Boot"],["🎩","Top Hat"],["🫖","Teapot"]] },
  27: { cm: "36 cm", wt: "875 g",
    veg: [["🥦","Head of Broccoli"],["🥬","Savoy Cabbage"],["🍈","Small Melon"]],
    ani: [["🦉","Barn Owl"],["🐇","Dwarf Bunny"],["🦝","Baby Raccoon"]],
    obj: [["🎒","Small Backpack"],["🏀","Mini Basketball"],["🍞","Loaf of Bread"]] },
  28: { cm: "37 cm", wt: "1.0 kg",
    veg: [["🍆","Large Aubergine"],["🥥","Big Coconut"],["🥬","Red Cabbage"]],
    ani: [["🦉","Tawny Owl"],["🦆","Teal Duck"],["🐱","Young Kitten"]],
    obj: [["👟","Adult Trainer"],["🎳","Skittle"],["🧃","1L Carton"]] },
  29: { cm: "38 cm", wt: "1.2 kg",
    veg: [["🎃","Butternut Squash"],["🥬","Green Cabbage"],["🍈","Honeydew"]],
    ani: [["🐇","Lop Bunny"],["🦊","Tiny Fox Cub"],["🐧","Fairy Penguin"]],
    obj: [["🍞","Full Bread Loaf"],["👜","Handbag"],["💻","Tablet"]] },
  30: { cm: "40 cm", wt: "1.3 kg",
    veg: [["🥬","Large Cabbage"],["🥒","Marrow"],["🎃","Acorn Squash"]],
    ani: [["🐇","Cottontail Rabbit"],["🦆","Mallard Duck"],["🐶","Chihuahua"]],
    obj: [["🎒","Daypack"],["🏈","American Football"],["🧸","Teddy Bear"]] },
  31: { cm: "41 cm", wt: "1.5 kg",
    veg: [["🥥","Large Coconut"],["🍍","Small Pineapple"],["🥬","Bunch of Celery"]],
    ani: [["🐶","Yorkie Pup"],["🦉","Snowy Owl"],["🦦","Baby Otter"]],
    obj: [["🏉","Mini Rugby Ball"],["💼","Laptop Bag"],["🪴","Houseplant"]] },
  32: { cm: "42 cm", wt: "1.7 kg",
    veg: [["🎃","Large Squash"],["🥬","Napa Cabbage"],["🍈","Cantaloupe"]],
    ani: [["🐶","Pug Puppy"],["🐈","Small Kitten"],["🐧","Little Penguin"]],
    obj: [["🎒","School Bag"],["🎸","Mini Ukulele"],["🍞","Sourdough Loaf"]] },
  33: { cm: "44 cm", wt: "1.9 kg",
    veg: [["🍍","Pineapple"],["🥬","Big Celery"],["🍈","Galia Melon"]],
    ani: [["🦡","Baby Badger"],["🐶","Dachshund Pup"],["🦆","Big Duck"]],
    obj: [["👢","Welly Boot"],["💻","13\" Laptop"],["⚽","Football"]] },
  34: { cm: "45 cm", wt: "2.1 kg",
    veg: [["🍈","Cantaloupe Melon"],["🍍","Large Pineapple"],["🎃","Butternut Squash"]],
    ani: [["🐱","Half-Grown Cat"],["🐶","Pomeranian"],["🦊","Fox Cub"]],
    obj: [["👜","Tote Bag"],["🏀","Basketball"],["🧸","Big Teddy"]] },
  35: { cm: "46 cm", wt: "2.4 kg",
    veg: [["🍈","Honeydew Melon"],["🍍","Jumbo Pineapple"],["🥬","Giant Cabbage"]],
    ani: [["🐶","Beagle Pup"],["🐈","Young Cat"],["🐇","Big Bunny"]],
    obj: [["🥛","2L Milk Jug"],["🏉","Rugby Ball"],["🎒","Full Rucksack"]] },
  36: { cm: "47 cm", wt: "2.6 kg",
    veg: [["🍈","Canary Melon"],["🥬","Romaine Bunch"],["🥭","Papaya"]],
    ani: [["🐶","Corgi Puppy"],["🦊","Red Fox Kit"],["🦭","Tiny Seal Pup"]],
    obj: [["🎳","Bowling Pin"],["🍞","2 Loaves"],["🎸","Ukulele"]] },
  37: { cm: "48 cm", wt: "2.9 kg",
    veg: [["🥬","Swiss Chard"],["🍈","Winter Melon"],["🍉","Mini Watermelon"]],
    ani: [["🐈","House Cat"],["🐶","Spaniel Pup"],["🦦","Young Otter"]],
    obj: [["🏀","Full Basketball"],["🎒","Weekend Bag"],["🧸","Cuddly Bear"]] },
  38: { cm: "49 cm", wt: "3.1 kg",
    veg: [["🎃","Small Pumpkin"],["🍉","Mini Watermelon"],["🥬","Big Leek Bunch"]],
    ani: [["🐶","Frenchie Pup"],["🐈","Fluffy Cat"],["🐨","Baby Koala"]],
    obj: [["🏉","Full Rugby Ball"],["🎸","Soprano Ukulele"],["💼","Briefcase"]] },
  39: { cm: "50 cm", wt: "3.3 kg",
    veg: [["🍉","Watermelon"],["🎃","Pumpkin"],["🍈","Large Honeydew"]],
    ani: [["🐶","Labrador Pup"],["🐈","Grown Cat"],["🐧","Adélie Penguin"]],
    obj: [["🎳","Bowling Pin"],["⚽","Match Football"],["🧸","Large Teddy"]] },
  40: { cm: "51 cm", wt: "3.5 kg",
    veg: [["🍉","Full Watermelon"],["🎃","Medium Pumpkin"],["🍈","Jackfruit"]],
    ani: [["🐶","Newborn Puppy"],["🐈","Small Cat"],["🦊","Young Fox"]],
    obj: [["🏉","Rugby Ball"],["🎸","Concert Ukulele"],["👶","Full-Grown Sprog!"]] },
};

function parseYMD(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function getSprogState(now) {
  const todayUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const dueUTC = parseYMD(DUE_DATE);
  const daysLeft = Math.max(0, Math.round((dueUTC - todayUTC) / 86400000));
  const daysPregnant = Math.max(0, FULL_TERM_DAYS - daysLeft);
  const week = Math.floor(daysPregnant / 7);
  const dayInWeek = daysPregnant % 7;
  const clampedWeek = Math.max(20, Math.min(40, week));
  const info = WEEKS[clampedWeek];

  // Pick a fresh daily trio using day-of-pregnancy
  const veg = info.veg[daysPregnant % info.veg.length];
  const ani = info.ani[(daysPregnant + 1) % info.ani.length];
  const obj = info.obj[(daysPregnant + 2) % info.obj.length];

  return {
    daysLeft,
    daysPregnant,
    week,
    dayInWeek,
    cm: info.cm,
    wt: info.wt,
    veg: { emoji: veg[0], name: veg[1] },
    ani: { emoji: ani[0], name: ani[1] },
    obj: { emoji: obj[0], name: obj[1] },
  };
}

// Draw a lively tilted emoji sticker with subtle sparkles that shift pose each refresh.
function drawSticker(emoji, poseIndex) {
  const size = 44;
  const ctx = new DrawContext();
  ctx.size = new Size(size, size);
  ctx.opaque = false;
  ctx.respectScreenScale = true;

  const yOffsets = [2, 0, 3, 1];
  const yOff = yOffsets[poseIndex % yOffsets.length];

  // Subtle sparkle dots around the character
  ctx.setFillColor(new Color("#FFD166", 0.55));
  const s1x = (poseIndex % 2 === 0) ? 4 : 36;
  const s1y = (poseIndex % 2 === 0) ? 5 : 7;
  ctx.fillEllipse(new Rect(s1x, s1y, 3.2, 3.2));
  ctx.setFillColor(new Color("#FFFFFF", 0.35));
  const s2x = (poseIndex % 2 === 0) ? 37 : 5;
  const s2y = (poseIndex % 2 === 0) ? 33 : 31;
  ctx.fillEllipse(new Rect(s2x, s2y, 2.4, 2.4));

  ctx.setFont(Font.systemFont(28));
  ctx.setTextAlignedCenter();
  ctx.drawTextInRect(emoji, new Rect(0, 4 + yOff, size, 36));
  return ctx.getImage();
}

function buildAnimatedHTML(s) {
  const headline = s.daysLeft === 0
    ? "Due today!"
    : `${s.daysLeft} ${s.daysLeft === 1 ? "day" : "days"} left`;
  return `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    min-height: 100vh;
    background: linear-gradient(145deg, #0d1018 0%, #1b2133 100%);
    color: #fff;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Rounded", sans-serif;
    display: flex; flex-direction: column; justify-content: center; align-items: center;
    padding: 24px 18px;
  }
  .top { text-align: center; margin-bottom: 24px; }
  .tag { font-size: 13px; letter-spacing: 2px; color: #ffd166; font-weight: 700; text-transform: uppercase; }
  .days { font-size: 46px; font-weight: 800; margin-top: 6px; letter-spacing: -1px; }
  .sub { font-size: 15px; color: rgba(255,255,255,0.65); margin-top: 4px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; width: 100%; max-width: 380px; }
  .card {
    background: rgba(255,255,255,0.07);
    border: 1px solid rgba(255,255,255,0.10);
    border-radius: 18px;
    padding: 18px 8px 16px;
    text-align: center;
  }
  .cat { font-size: 10px; letter-spacing: 1px; color: rgba(255,255,255,0.45); font-weight: 700; text-transform: uppercase; margin-bottom: 10px; }
  .emoji { font-size: 46px; display: inline-block; line-height: 1.1; }
  .b1 { animation: wobble 2.1s ease-in-out infinite; }
  .b2 { animation: hop 1.7s ease-in-out infinite 0.25s; }
  .b3 { animation: sway 2.4s ease-in-out infinite 0.5s; }
  .name { font-size: 13px; font-weight: 600; margin-top: 10px; color: #fff; }
  .foot { margin-top: 22px; font-size: 13px; color: rgba(255,255,255,0.5); }
  @keyframes wobble {
    0%,100% { transform: translateY(0) rotate(-6deg) scale(1); }
    50% { transform: translateY(-9px) rotate(7deg) scale(1.06); }
  }
  @keyframes hop {
    0%,100% { transform: translateY(0) scale(1); }
    40% { transform: translateY(-12px) rotate(-4deg) scale(1.08); }
    65% { transform: translateY(-4px) rotate(4deg) scale(1.02); }
  }
  @keyframes sway {
    0%,100% { transform: translateY(0) rotate(5deg); }
    50% { transform: translateY(-8px) rotate(-7deg) scale(1.05); }
  }
</style>
</head>
<body>
  <div class="top">
    <div class="tag">✨ Baby Sprog ✨</div>
    <div class="days">${headline}</div>
    <div class="sub">Week ${s.week} · Day ${s.dayInWeek} &nbsp;•&nbsp; ~${s.cm} · ~${s.wt}</div>
  </div>
  <div class="grid">
    <div class="card">
      <div class="cat">Fruit / Veg</div>
      <div class="emoji b1">${s.veg.emoji}</div>
      <div class="name">${s.veg.name}</div>
    </div>
    <div class="card">
      <div class="cat">Animal</div>
      <div class="emoji b2">${s.ani.emoji}</div>
      <div class="name">${s.ani.name}</div>
    </div>
    <div class="card">
      <div class="cat">Everyday</div>
      <div class="emoji b3">${s.obj.emoji}</div>
      <div class="name">${s.obj.name}</div>
    </div>
  </div>
  <div class="foot">Due 13 April 2027 • New trio every day</div>
</body>
</html>`;
}

async function run() {
  const now = new Date();
  const s = getSprogState(now);

  // Tapping the widget (When Interacting = Run Script) opens the smooth animated view!
  if (!config.runsInWidget) {
    const wv = new WebView();
    await wv.loadHTML(buildAnimatedHTML(s));
    await wv.present(false);
    Script.complete();
    return;
  }

  const family = config.widgetFamily || "medium";
  const isSmall = family === "small";
  const pose = Math.floor(now.getMinutes() / 15);

  const w = new ListWidget();
  const grad = new LinearGradient();
  grad.colors = [new Color("#10131D"), new Color("#1C2234")];
  grad.locations = [0, 1];
  grad.startPoint = new Point(0, 0);
  grad.endPoint = new Point(1, 1);
  w.backgroundGradient = grad;
  w.setPadding(12, 14, 10, 14);

  const white = new Color("#FFFFFF");
  const gold = new Color("#FFD166");
  const muted = new Color("#FFFFFF", 0.60);
  const subtle = new Color("#FFFFFF", 0.38);
  const cardBg = new Color("#FFFFFF", 0.07);

  // Top header: Baby Sprog + Days Left right at the top
  const head = w.addStack();
  head.centerAlignContent();

  const titleEl = head.addText("BABY SPROG");
  titleEl.font = Font.boldSystemFont(11);
  titleEl.textColor = gold;

  if (!isSmall) {
    head.addSpacer(6);
    const wk = head.addText(`Wk ${s.week}·${s.dayInWeek}d`);
    wk.font = Font.mediumSystemFont(11);
    wk.textColor = subtle;
  }

  head.addSpacer();

  const daysText = s.daysLeft === 0
    ? "Due today!"
    : `${s.daysLeft} ${s.daysLeft === 1 ? "day" : "days"} left`;
  const daysEl = head.addText(daysText);
  daysEl.font = Font.boldRoundedSystemFont(isSmall ? 14 : 17);
  daysEl.textColor = white;

  w.addSpacer(8);

  // Three side-by-side size comparison cards
  const cards = isSmall
    ? [{ cat: "SIZE", item: s.veg, p: pose }]
    : [
        { cat: "VEG / FRUIT", item: s.veg, p: pose },
        { cat: "ANIMAL",      item: s.ani, p: pose + 1 },
        { cat: "EVERYDAY",    item: s.obj, p: pose + 2 },
      ];

  const row = w.addStack();
  row.spacing = 8;

  for (const c of cards) {
    const box = row.addStack();
    box.layoutVertically();
    box.backgroundColor = cardBg;
    box.cornerRadius = 12;
    box.setPadding(7, 6, 7, 6);
    box.centerAlignContent();

    const catEl = box.addText(c.cat);
    catEl.font = Font.boldSystemFont(8);
    catEl.textColor = subtle;
    catEl.centerAlignText();

    box.addSpacer(2);

    const imgWrap = box.addStack();
    imgWrap.addSpacer();
    const imgEl = imgWrap.addImage(drawSticker(c.item.emoji, c.p));
    imgEl.imageSize = new Size(40, 40);
    imgWrap.addSpacer();

    box.addSpacer(2);

    const nameEl = box.addText(c.item.name);
    nameEl.font = Font.semiboldSystemFont(11);
    nameEl.textColor = white;
    nameEl.centerAlignText();
    nameEl.lineLimit = 1;
    nameEl.minimumScaleFactor = 0.75;
  }

  w.addSpacer(6);

  // Subtle footer
  const foot = w.addStack();
  foot.centerAlignContent();
  const sz = foot.addText(`~${s.cm} · ~${s.wt}`);
  sz.font = Font.mediumSystemFont(10);
  sz.textColor = muted;
  foot.addSpacer();
  if (!isSmall) {
    const hint = foot.addText("Due 13 Apr · Tap to animate");
    hint.font = Font.mediumSystemFont(10);
    hint.textColor = subtle;
  }

  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  Script.setWidget(w);
  Script.complete();
}

module.exports = { run, _test: { getSprogState, buildAnimatedHTML } };
