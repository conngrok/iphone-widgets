// Grok Widget module: Little Animated Buddy (Small 2x2 widget, no personal data).
// On the Home Screen, the little character shifts pose & mood throughout the day.
// Tap the widget (Run Script) to see them actually wave, bounce, blink & dance!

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
  const isWave = pose.id === "wave";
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
    ctx.fillEllipse(new Rect(cx - 10, headY - 5, 5.5, 6.5));
    ctx.fillEllipse(new Rect(cx + 4.5, headY - 5, 5.5, 6.5));
    // Tiny eye sparkles
    ctx.setFillColor(new Color("#FFFFFF"));
    ctx.fillEllipse(new Rect(cx - 8.5, headY - 4, 2, 2));
    ctx.fillEllipse(new Rect(cx + 6, headY - 4, 2, 2));
    // Happy smile
    const sm = new Path();
    sm.move(new Point(cx - 6, headY + 7));
    sm.addQuadCurve(new Point(cx + 6, headY + 7), new Point(cx, headY + 13));
    ctx.setStrokeColor(ink);
    ctx.setLineWidth(2.4);
    ctx.addPath(sm);
    ctx.strokePath();
  }

  // Cute floating speech / mood bubble in top-right
  const bx = 104, by = 14;
  const bub = new Path();
  bub.addRoundedRect(new Rect(bx, by, 34, 22), 11, 11);
  ctx.setFillColor(new Color("#FFFFFF", 0.14));
  ctx.addPath(bub);
  ctx.fillPath();
  ctx.setFont(Font.boldSystemFont(12));
  ctx.setTextColor(new Color(pose.accent));
  ctx.setTextAlignedCenter();
  ctx.drawTextInRect(pose.bubble, new Rect(bx, by + 3, 34, 18));

  return ctx.getImage();
}

function buildAnimatedHTML(pose) {
  return `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    min-height: 100vh;
    background: linear-gradient(150deg, #0d1018 0%, #1b2234 100%);
    color: #fff;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Rounded", sans-serif;
    display: flex; flex-direction: column; justify-content: center; align-items: center;
    padding: 24px;
  }
  .stage { width: 220px; height: 220px; display: flex; justify-content: center; align-items: center; }
  svg { width: 210px; height: 210px; overflow: visible; }
  .buddy { transform-origin: 100px 150px; animation: bounce 1.35s ease-in-out infinite; }
  .arm-r { transform-origin: 118px 104px; animation: wave 0.7s ease-in-out infinite; }
  .arm-l { transform-origin: 82px 104px; animation: swayL 1.35s ease-in-out infinite; }
  .eyes { transform-origin: 100px 66px; animation: blink 3.8s infinite; }
  .shadow { transform-origin: 100px 168px; animation: sh 1.35s ease-in-out infinite; }
  .bubble { animation: floatB 1.6s ease-in-out infinite; }

  body.dance .buddy { animation: danceBody 0.55s ease-in-out infinite alternate; }
  body.dance .arm-r { animation: danceArmR 0.55s ease-in-out infinite alternate; }
  body.dance .arm-l { animation: danceArmL 0.55s ease-in-out infinite alternate; }
  body.jump .buddy { animation: bigJump 0.8s cubic-bezier(.3,.7,.4,1) infinite; }
  body.jump .shadow { animation: bigSh 0.8s cubic-bezier(.3,.7,.4,1) infinite; }

  @keyframes bounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
  @keyframes sh { 0%,100%{transform:scaleX(1);opacity:.38} 50%{transform:scaleX(.78);opacity:.22} }
  @keyframes wave { 0%,100%{transform:rotate(-18deg)} 50%{transform:rotate(24deg)} }
  @keyframes swayL { 0%,100%{transform:rotate(5deg)} 50%{transform:rotate(-10deg)} }
  @keyframes blink { 0%,92%,100%{transform:scaleY(1)} 96%{transform:scaleY(.1)} }
  @keyframes floatB { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
  @keyframes danceBody { 0%{transform:translate(-6px,0) rotate(-6deg)} 100%{transform:translate(6px,-8px) rotate(6deg)} }
  @keyframes danceArmR { 0%{transform:rotate(-45deg)} 100%{transform:rotate(35deg)} }
  @keyframes danceArmL { 0%{transform:rotate(45deg)} 100%{transform:rotate(-35deg)} }
  @keyframes bigJump { 0%,100%{transform:translateY(0) scaleY(.94)} 45%{transform:translateY(-30px) scaleY(1.05)} }
  @keyframes bigSh { 0%,100%{transform:scaleX(1);opacity:.38} 45%{transform:scaleX(.55);opacity:.15} }

  .btns { display: flex; gap: 10px; margin-top: 26px; }
  button {
    background: rgba(255,255,255,0.1);
    border: 1px solid rgba(255,255,255,0.16);
    color: #fff; font-size: 14px; font-weight: 600;
    padding: 10px 16px; border-radius: 999px;
  }
  button.active { background: ${pose.accent}; color: #0b0e16; border-color: transparent; }
</style>
</head>
<body class="wave">
  <div class="stage">
    <svg viewBox="0 0 200 200">
      <ellipse class="shadow" cx="100" cy="168" rx="32" ry="7" fill="#000"/>
      <g class="buddy">
        <!-- Legs -->
        <line x1="90" y1="136" x2="87" y2="164" stroke="#E2E8F0" stroke-width="8" stroke-linecap="round"/>
        <line x1="110" y1="136" x2="113" y2="164" stroke="#E2E8F0" stroke-width="8" stroke-linecap="round"/>
        <!-- Arms -->
        <g class="arm-l"><line x1="80" y1="104" x2="60" y2="124" stroke="#E2E8F0" stroke-width="8" stroke-linecap="round"/></g>
        <g class="arm-r"><line x1="120" y1="104" x2="146" y2="76" stroke="#E2E8F0" stroke-width="8" stroke-linecap="round"/></g>
        <!-- Hoodie -->
        <rect x="75" y="94" width="50" height="46" rx="18" fill="${pose.accent}"/>
        <rect x="86" y="117" width="28" height="13" rx="6" fill="#fff" opacity="0.24"/>
        <!-- Head -->
        <circle cx="100" cy="66" r="29" fill="#F8FAFC"/>
        <ellipse cx="81" cy="71" rx="5" ry="3" fill="#FB7185" opacity="0.4"/>
        <ellipse cx="119" cy="71" rx="5" ry="3" fill="#FB7185" opacity="0.4"/>
        <g class="eyes">
          <ellipse cx="89" cy="63" rx="3.8" ry="4.5" fill="#0F172A"/>
          <ellipse cx="111" cy="63" rx="3.8" ry="4.5" fill="#0F172A"/>
          <circle cx="90.5" cy="61.5" r="1.3" fill="#fff"/>
          <circle cx="112.5" cy="61.5" r="1.3" fill="#fff"/>
        </g>
        <path d="M92 75 Q100 83 108 75" stroke="#0F172A" stroke-width="3" fill="none" stroke-linecap="round"/>
      </g>
      <g class="bubble">
        <rect x="136" y="18" width="44" height="28" rx="14" fill="#fff" opacity="0.14"/>
        <text id="bub" x="158" y="37" text-anchor="middle" fill="${pose.accent}" font-size="14" font-weight="700">${pose.bubble}</text>
      </g>
    </svg>
  </div>
  <div class="btns">
    <button class="active" onclick="setMode('wave','hi!',this)">Wave</button>
    <button onclick="setMode('dance','♪',this)">Dance</button>
    <button onclick="setMode('jump','★',this)">Jump</button>
  </div>
  <script>
    function setMode(m, txt, btn) {
      document.body.className = m;
      document.getElementById('bub').textContent = txt;
      document.querySelectorAll('button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    }
  </script>
</body>
</html>`;
}

async function run() {
  const now = new Date();
  const pose = pickPose(now);

  if (!config.runsInWidget) {
    const wv = new WebView();
    await wv.loadHTML(buildAnimatedHTML(pose));
    await wv.present(false);
    Script.complete();
    return;
  }

  const w = new ListWidget();
  const grad = new LinearGradient();
  grad.colors = [new Color("#0E1018"), new Color("#1B2030")];
  grad.locations = [0, 1];
  grad.startPoint = new Point(0, 0);
  grad.endPoint = new Point(1, 1);
  w.backgroundGradient = grad;
  w.setPadding(4, 4, 4, 4);

  const img = w.addImage(drawBuddy(pose));
  img.imageSize = new Size(146, 146);
  img.centerAlignImage();

  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  Script.setWidget(w);
  Script.complete();
}

module.exports = { run, _test: { pickPose, buildAnimatedHTML } };
