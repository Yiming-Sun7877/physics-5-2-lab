import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { S1_CODE } from "./lab-52-s1.mjs";
import { S2_CODE } from "./lab-52-s2.mjs";
import { S3_CODE } from "./lab-52-s3.mjs";
import { S4_CODE } from "./lab-52-s4.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="5.2速度实验室">
<title>5.2 速度 · 亮色 2D+3D 物理交互实验室（金琦专属）</title>
<style>
:root {
  --bg: #f3f6fb;
  --card: #ffffff;
  --soft: #f8fafc;
  --border: #dde5f0;
  --text: #0f172a;
  --muted: #64748b;
  --blue: #0284c7;
  --blue-bg: #e0f2fe;
  --amber: #d97706;
  --amber-bg: #fef3c7;
  --red: #e11d48;
  --red-bg: #ffe4e6;
  --green: #059669;
  --green-bg: #dcfce7;
}
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
html, body {
  margin: 0; padding: 0;
  background: var(--bg); color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
  touch-action: manipulation; overscroll-behavior: none;
}
.app {
  max-width: 1180px; margin: 0 auto;
  padding: max(12px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
  display: flex; flex-direction: column; gap: 11px; min-height: 100dvh;
}
.topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.brand { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.badge {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 5px 12px; border-radius: 999px;
  background: #0f172a; color: #ffffff;
  font-size: 12px; font-weight: 800; letter-spacing: 0.03em;
}
.title { margin: 0; font-size: 18px; font-weight: 800; color: var(--text); }
.guess-toggle {
  appearance: none; display: inline-flex; align-items: center; gap: 8px;
  padding: 8px 14px; min-height: 40px; border-radius: 999px;
  border: 1.5px solid var(--border); background: var(--card); color: var(--text);
  font-size: 13px; font-weight: 800; cursor: pointer;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05); transition: all 150ms ease;
}
.guess-toggle.on { background: #fef3c7; border-color: #f59e0b; color: #92400e; }
.tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
@media (max-width: 780px) { .tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.tab-btn {
  appearance: none; border: 1.5px solid var(--border); background: var(--card); color: var(--muted);
  border-radius: 13px; padding: 10px 10px; min-height: 50px;
  font-size: 13.5px; font-weight: 800; cursor: pointer; transition: all 150ms ease;
  text-align: center; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
}
.tab-btn small { display: block; font-size: 11px; font-weight: 600; margin-top: 2px; opacity: 0.85; }
.tab-btn.active {
  background: linear-gradient(180deg, #0284c7 0%, #0369a1 100%);
  border-color: #0284c7; color: #ffffff;
  box-shadow: 0 6px 16px rgba(2, 132, 199, 0.28);
}
.workspace {
  display: grid; grid-template-columns: minmax(0, 1.62fr) minmax(305px, 0.92fr);
  gap: 13px; align-items: stretch; flex: 1;
}
@media (max-width: 920px) { .workspace { grid-template-columns: 1fr; } }
.stage-card {
  position: relative; background: var(--card); border: 1.5px solid var(--border);
  border-radius: 18px; padding: 12px; display: flex; flex-direction: column; gap: 8px;
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.06); overflow: hidden; min-height: 510px;
}
.stage-topbar { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 0 2px; }
.pill-tag { font-size: 11.5px; font-weight: 800; padding: 4px 10px; border-radius: 999px; }
.tag-3d { background: #e0f2fe; color: #0369a1; }
.tag-2d { background: #dcfce7; color: #047857; }
.stage-sub { font-size: 12.5px; font-weight: 700; color: var(--muted); }
.canvas-wrap-3d {
  position: relative; width: 100%; flex: 1; min-height: 455px; border-radius: 12px;
  overflow: hidden; background: #f1f5fb; border: 1px solid #e2e8f0;
  touch-action: none; cursor: grab;
}
.canvas-wrap-3d:active { cursor: grabbing; }
.pin-layer { position: absolute; inset: 46px 12px 12px 12px; pointer-events: none; overflow: hidden; }
.pin {
  position: absolute; transform: translate(-50%, -50%);
  padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 800;
  white-space: nowrap; box-shadow: 0 3px 10px rgba(15, 23, 42, 0.16);
}
.pin-blue { background: #0284c7; color: #fff; }
.pin-red { background: #e11d48; color: #fff; }
.pin-dark { background: #0f172a; color: #fff; font-size: 12px; padding: 4px 11px; }
.pin-amber { background: #fef3c7; color: #92400e; border: 1.5px solid #f59e0b; }
.stack-2d { display: grid; grid-template-rows: 1fr 1fr; gap: 10px; flex: 1; min-height: 460px; }
.canvas-2d { width: 100%; height: 100%; display: block; border-radius: 12px; border: 1px solid #e2e8f0; background: #ffffff; }
.interactive-canvas { touch-action: none; cursor: ew-resize; }
.ctrl-card {
  background: var(--card); border: 1.5px solid var(--border); border-radius: 18px; padding: 14px;
  display: flex; flex-direction: column; gap: 12px; box-shadow: 0 10px 28px rgba(15, 23, 42, 0.06);
}
.ctrl-block { background: var(--soft); border: 1px solid var(--border); border-radius: 13px; padding: 11px 12px; }
.ctrl-head { display: flex; justify-content: space-between; align-items: center; font-size: 13px; font-weight: 800; color: #1e293b; margin-bottom: 8px; }
.val-blue { color: var(--blue); }
.val-amber { color: var(--amber); }
.val-red { color: var(--red); }
input[type="range"] { width: 100%; height: 30px; accent-color: var(--blue); cursor: pointer; }
.mini-tip { font-size: 11.5px; color: var(--muted); line-height: 1.45; margin-top: 4px; }
.btn-row { display: grid; gap: 7px; }
.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.chip-btn {
  appearance: none; border: 1.5px solid var(--border); background: #ffffff; color: #334155;
  border-radius: 10px; padding: 8px 6px; min-height: 42px; font-size: 12px; font-weight: 800;
  cursor: pointer; transition: all 140ms ease;
}
.chip-btn.active { background: #e0f2fe; border-color: #0284c7; color: #0369a1; }
.chip-btn.warn.active { background: #fef3c7; border-color: #d97706; color: #92400e; }
.chip-btn.danger.active { background: #ffe4e6; border-color: #e11d48; color: #be123c; }
.action-btn {
  appearance: none; width: 100%; border: none; background: #0f172a; color: #ffffff;
  border-radius: 10px; padding: 10px 10px; min-height: 42px; font-size: 12.5px; font-weight: 800; cursor: pointer;
}
.action-btn:active { opacity: 0.85; }
.answer-card {
  background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 13px; padding: 12px 13px;
  flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 8px;
}
.answer-card.veiled { background: #fffbeb; border: 1.5px dashed #f59e0b; }
.veil-cover { text-align: center; padding: 8px 4px; }
.veil-title { font-size: 14px; font-weight: 800; color: #92400e; margin-bottom: 6px; }
.veil-sub { font-size: 12.5px; color: #78350f; line-height: 1.5; margin-bottom: 12px; }
.reveal-btn {
  appearance: none; border: none; background: #f59e0b; color: #ffffff;
  font-size: 13.5px; font-weight: 800; padding: 10px 18px; min-height: 42px;
  border-radius: 999px; cursor: pointer; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.32);
}
.formula-line {
  font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: 13px; font-weight: 800;
  color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0;
  padding: 8px 10px; border-radius: 9px; line-height: 1.48;
}
.tag-ok { display: inline-block; padding: 2px 7px; border-radius: 6px; background: var(--green-bg); color: var(--green); font-size: 11px; margin-left: 4px; }
.tag-bad { display: inline-block; padding: 2px 7px; border-radius: 6px; background: var(--red-bg); color: var(--red); font-size: 11px; margin-left: 4px; }
.explain-txt { font-size: 12.8px; line-height: 1.58; color: #334155; }
.explain-txt strong { color: #0f172a; }
.explain-txt .bad { color: var(--red); font-weight: 800; }
.slogan-box {
  margin-top: 6px; background: #0f172a; color: #fde047; font-weight: 800; font-size: 12.5px;
  text-align: center; padding: 8px 10px; border-radius: 9px;
}
</style>
</head>
<body>
<div class="app">
  <div class="topbar">
    <div class="brand">
      <span class="badge">● 金琦专属 · 八上物理 5.2</span>
      <h1 class="title">速度 · 2D+3D 互动物理实验室</h1>
    </div>
    <button class="guess-toggle" id="guess-btn">🎓 先猜后验模式：关闭</button>
  </div>

  <div class="tabs" role="tablist">
    <button class="tab-btn active" data-tab="1">① 3D 纸锥测速<small>锥尖对齐 · 误差与控变</small></button>
    <button class="tab-btn" data-tab="2">② 速度表 & 区间测速<small>换算桥 + 苏州沪宁高速</small></button>
    <button class="tab-btn" data-tab="3">③ 高铁穿隧道<small>直拽高铁 · 加/减车长</small></button>
    <button class="tab-btn" data-tab="4">④ 鸣笛回声 & 听枪声<small>双声波动态线段拆解</small></button>
  </div>

  <div class="workspace">
    <div class="stage-card" id="stage-card"></div>
    <div class="ctrl-card" id="ctrl-card"></div>
  </div>
</div>

<script src="./three.min.js"></script>
<script>
function createOrbitRig(domEl, camera, opts) {
  const cur = { theta: opts.theta, phi: opts.phi, dist: opts.dist, target: opts.target.clone() };
  const goal = { theta: opts.theta, phi: opts.phi, dist: opts.dist, target: opts.target.clone() };
  const minDist = opts.minDist || 4, maxDist = opts.maxDist || 18;
  const pointers = new Map();
  let lastPinch = 0;

  domEl.addEventListener("pointerdown", (e) => {
    domEl.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastPinch = 0;
  });
  domEl.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      goal.theta -= dx * 0.0085;
      goal.phi = Math.max(0.18, Math.min(Math.PI - 0.18, goal.phi - dy * 0.0085));
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinch > 0) goal.dist = Math.max(minDist, Math.min(maxDist, goal.dist * (lastPinch / Math.max(d, 10))));
      lastPinch = d;
    }
  });
  const endPtr = (e) => { pointers.delete(e.pointerId); lastPinch = 0; };
  domEl.addEventListener("pointerup", endPtr);
  domEl.addEventListener("pointercancel", endPtr);
  domEl.addEventListener("wheel", (e) => {
    e.preventDefault();
    goal.dist = Math.max(minDist, Math.min(maxDist, goal.dist + e.deltaY * 0.008));
  }, { passive: false });

  function apply() {
    const sinP = Math.sin(cur.phi);
    camera.position.set(
      cur.target.x + cur.dist * sinP * Math.sin(cur.theta),
      cur.target.y + cur.dist * Math.cos(cur.phi),
      cur.target.z + cur.dist * sinP * Math.cos(cur.theta)
    );
    camera.lookAt(cur.target);
  }
  apply();
  return {
    flyTo(theta, phi, dist, target) { goal.theta = theta; goal.phi = phi; goal.dist = dist; if (target) goal.target.copy(target); },
    update() {
      const k = 0.14;
      cur.theta += (goal.theta - cur.theta) * k;
      cur.phi += (goal.phi - cur.phi) * k;
      cur.dist += (goal.dist - cur.dist) * k;
      cur.target.lerp(goal.target, k);
      apply();
    }
  };
}

${S1_CODE}
${S2_CODE}
${S3_CODE}
${S4_CODE}

const LAB_V2 = (() => {
  const stageCard = document.getElementById("stage-card");
  const ctrlCard = document.getElementById("ctrl-card");
  const guessBtn = document.getElementById("guess-btn");
  const tabBtns = [...document.querySelectorAll(".tab-btn")];
  const stations = { 1: Station1, 2: Station2, 3: Station3, 4: Station4 };

  let activeId = 1;
  let guessMode = false;

  function switchTo(id) {
    if (stations[activeId]) stations[activeId].unmount();
    activeId = id;
    tabBtns.forEach(b => b.classList.toggle("active", Number(b.dataset.tab) === id));
    stations[id].mount(stageCard, ctrlCard);
  }

  tabBtns.forEach(b => b.onclick = () => switchTo(Number(b.dataset.tab)));
  guessBtn.onclick = () => {
    guessMode = !guessMode;
    guessBtn.classList.toggle("on", guessMode);
    guessBtn.textContent = guessMode ? "🎓 先猜后验模式：已开启（隐藏结论）" : "🎓 先猜后验模式：关闭";
    if (stations[activeId]) stations[activeId].setState({ revealed: false });
  };

  window.addEventListener("resize", () => {
    if (stations[activeId] && stations[activeId].onResize) stations[activeId].onResize();
  });

  window.LAB_V2 = {
    isGuessMode: () => guessMode,
    setGuessMode: (v) => { guessMode = !!v; guessBtn.classList.toggle("on", guessMode); guessBtn.textContent = guessMode ? "🎓 先猜后验模式：已开启（隐藏结论）" : "🎓 先猜后验模式：关闭"; if (stations[activeId]) stations[activeId].setState({ revealed: false }); },
    switchTo,
    getStation: () => stations[activeId]
  };

  switchTo(1);
  return window.LAB_V2;
})();
</script>
</body>
</html>
`;

const outPath = join(HERE, "index.html");
writeFileSync(outPath, html, "utf8");
console.log("Built 5.2 Lab:", outPath, `(${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
