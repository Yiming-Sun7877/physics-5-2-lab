// Station 2 (Bright 2D Interactive): 速度表双单位换算桥 & 沪宁高速区间测速沙盘 (原书 p.132/134 + A卷 Q2/Q8)
export const S2_CODE = `
const Station2 = (() => {
  let cTop, cBot, ctrlEl;
  let rafId = 0, lastTs = 0, disposed = false;
  let draggingDial = false;

  const state = {
    speedKmh: 90,          // 0..240 km/h (Q8 default 90 km/h = 25 m/s)
    // Interval speed trap (Suzhou -> Shanghai 70 km, limit 120 km/h)
    scenario: "suzhou70",  // "suzhou70" (70km in 30min -> 140km/h over!) | "mixed" (first half 160, second half 96 -> avg 120!) | "safe90" (45km at 90km/h -> 30min)
    prog: 0,               // 0..1 along highway
    playing: false,
    revealed: false
  };

  function getTrapSpec() {
    if (state.scenario === "suzhou70") {
      return {
        title: "原书 p.134 苏州→上海区间测速（70 km，限速 120 km/h）",
        distKm: 70, limitKmh: 120,
        tTotalMin: 30, // 9:00 -> 9:30
        v1Kmh: 140, v2Kmh: 140,
        avgKmh: 140,
        startClock: "09:00", endClock: "09:30",
        over: true,
        note: "30 min = 0.5 h，区间平均速度 v = 70 / 0.5 = 140 km/h > 120 km/h → 必罚超速！"
      };
    }
    if (state.scenario === "mixed") {
      // First 35 km at 160 km/h (13.125 min), second 35 km at 96 km/h (21.875 min) -> total 35 min -> avg 120 km/h!
      return {
        title: "暗牌演练：前半程飙到 160 km/h，后半程踩刹车降到 96 km/h（70 km）",
        distKm: 70, limitKmh: 120,
        tTotalMin: 35,
        v1Kmh: 160, v2Kmh: 96,
        avgKmh: 120,
        startClock: "09:00", endClock: "09:35",
        over: false,
        note: "区间测速只看总路程÷总时间：v平均 = 70 / (35/60) = 120 km/h（未超区间均速，但前半程瞬时超速仍危险！注意：绝不是 (160+96)/2=128！）"
      };
    }
    return {
      title: "A 卷 Q8 沪宁高速：距苏州 45 km，保持 90 km/h 匀速行驶",
      distKm: 45, limitKmh: 120,
      tTotalMin: 30,
      v1Kmh: 90, v2Kmh: 90,
      avgKmh: 90,
      startClock: "10:00", endClock: "10:30",
      over: false,
      note: "配套常用单位直接算：t = 45 km / 90 km/h = 0.5 h = 30 min（防坑：题目最后问的是 min 不是 h！）"
    };
  }

  function drawTop() {
    if (!cTop) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cTop.clientWidth || 720, H = cTop.clientHeight || 225;
    cTop.width = Math.round(W * dpr); cTop.height = Math.round(H * dpr);
    const ctx = cTop.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 13.5px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("① 汽车速度表 & 单位换算桥（手指可直接在表盘上拨动指针！）", 14, 22);

    // Speedometer on left
    const cx = Math.min(165, W * 0.25), cy = H * 0.57, r = Math.min(82, H * 0.38);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#334155";
    ctx.stroke();

    // Red overspeed arc > 120 km/h
    const ang0 = (135 * Math.PI) / 180;
    const ang120 = ((135 + 135) * Math.PI) / 180;
    const ang240 = ((135 + 270) * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 3, ang120, ang240);
    ctx.strokeStyle = "rgba(225, 29, 72, 0.22)";
    ctx.lineWidth = 10;
    ctx.stroke();

    for (let v = 0; v <= 240; v += 10) {
      const a = ((135 + (v / 240) * 270) * Math.PI) / 180;
      const maj = v % 20 === 0;
      const r1 = r - 2, r2 = r - (maj ? 13 : 8);
      ctx.beginPath();
      ctx.moveTo(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a));
      ctx.lineTo(cx + r2 * Math.cos(a), cy + r2 * Math.sin(a));
      ctx.strokeStyle = v > 120 ? "#e11d48" : "#0f172a";
      ctx.lineWidth = maj ? 2.2 : 1.1;
      ctx.stroke();
      if (v % 40 === 0) {
        const rl = r - 25;
        ctx.fillStyle = v > 120 ? "#be123c" : "#1e293b";
        ctx.font = "bold 10.5px Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(String(v), cx + rl * Math.cos(a), cy + rl * Math.sin(a) + 4);
      }
    }

    // Needle
    const pa = ((135 + (state.speedKmh / 240) * 270) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx - 12 * Math.cos(pa), cy - 12 * Math.sin(pa));
    ctx.lineTo(cx + (r - 14) * Math.cos(pa), cy + (r - 14) * Math.sin(pa));
    ctx.strokeStyle = "#e11d48";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();

    ctx.fillStyle = "#0284c7";
    ctx.font = "bold 13px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(Math.round(state.speedKmh) + " km/h", cx, cy + r * 0.56);
    ctx.restore();

    // Right side: Live 3-unit conversion bridge cards
    const bx = cx + r + 32;
    const bw = Math.max(220, W - bx - 16);
    const vKmh = state.speedKmh;
    const vMs = vKmh / 3.6;
    const vKmMin = vKmh / 60;

    // Top bridge: km/h <-> m/s
    const drawBox = (x, y, w, h, label, val, bg, border, col) => {
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(label, x + w / 2, y + 19);
      ctx.fillStyle = col;
      ctx.font = "bold 19px ui-monospace, Consolas, monospace";
      ctx.fillText(val, x + w / 2, y + 44);
    };

    const cardW = (bw - 68) / 2;
    drawBox(bx, 42, cardW, 58, "常用单位（速度表）", vKmh.toFixed(0) + " km/h", "#e0f2fe", "#0284c7", "#0369a1");
    drawBox(bx + cardW + 68, 42, cardW, 58, "国际单位（SI）", vMs.toFixed(1) + " m/s", "#dcfce7", "#059669", "#047857");

    // Bidirectional arrows between boxes
    const ax1 = bx + cardW + 6, ax2 = bx + cardW + 62;
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 11.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("÷ 3.6 →", (ax1 + ax2) / 2, 64);
    ctx.fillText("← × 3.6", (ax1 + ax2) / 2, 86);

    // Bottom trap card: km/min & cm/s (breaks Q2 rain swift trap!)
    const by2 = 114;
    ctx.fillStyle = "#fffbeb";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(bx, by2, bw, 84, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#92400e";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("⚡ 同等速度的“伪装马甲”（专破 Q2 换算暗牌）：", bx + 12, by2 + 22);
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 13.5px ui-monospace, Consolas, monospace";
    ctx.fillText(\`• \${vKmMin.toFixed(2)} km/min    • \${(vMs * 100).toFixed(0)} cm/s\`, bx + 12, by2 + 48);
    ctx.fillStyle = "#b45309";
    ctx.font = "bold 11.5px sans-serif";
    ctx.fillText("记忆锚点：36 km/h = 10 m/s ｜ 72 = 20 ｜ 90 = 25 ｜ 108 = 30", bx + 12, by2 + 71);
  }

  function drawBottom() {
    if (!cBot) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cBot.clientWidth || 720, H = cBot.clientHeight || 225;
    cBot.width = Math.round(W * dpr); cBot.height = Math.round(H * dpr);
    const ctx = cBot.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    const spec = getTrapSpec();
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 13.5px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("② " + spec.title, 14, 22);

    const xL = 56, xR = W - 56, roadY = 122;
    const roadW = xR - xL;

    // Highway asphalt
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath(); ctx.roundRect(xL - 18, roadY - 22, roadW + 36, 44, 8); ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Dashed centerline
    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(xL - 10, roadY); ctx.lineTo(xR + 10, roadY); ctx.stroke();
    ctx.restore();

    // Start & End Gantry Cameras
    for (const [gx, lbl, clk] of [[xL, "起点抓拍", spec.startClock], [xR, "终点抓拍", spec.endClock]]) {
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gx, roadY - 22); ctx.lineTo(gx, roadY - 62); ctx.stroke();
      ctx.fillStyle = "#0284c7";
      ctx.beginPath(); ctx.roundRect(gx - 34, roadY - 78, 68, 22, 5); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(lbl, gx, roadY - 63);
      ctx.fillStyle = "#334155";
      ctx.font = "bold 11.5px ui-monospace, monospace";
      ctx.fillText(clk, gx, roadY + 38);
    }

    // Limit sign in center top (raised cleanly above car speed pill)
    ctx.beginPath();
    ctx.arc((xL + xR) / 2, roadY - 68, 17, 0, Math.PI * 2);
    ctx.fillStyle = "#fff"; ctx.fill();
    ctx.lineWidth = 3.8; ctx.strokeStyle = "#e11d48"; ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 11.5px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(spec.limitKmh), (xL + xR) / 2, roadY - 64);

    // Distance bracket below
    ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(xL, roadY + 52); ctx.lineTo(xR, roadY + 52); ctx.stroke();
    ctx.fillStyle = "#0369a1";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(\`区间总路程 s = \${spec.distKm} km　｜　总用时 t = \${spec.tTotalMin} min = \${(spec.tTotalMin / 60).toFixed(2)} h\`, (xL + xR) / 2, roadY + 70);

    // Compute car position based on time progress state.prog (0..1)
    let fracDist = state.prog;
    let curV = spec.v1Kmh;
    if (state.scenario === "mixed") {
      // Half distance (35km) at 160 takes 13.125/35 = 0.375 of total time!
      const tSplit = 13.125 / 35.0;
      if (state.prog <= tSplit) {
        fracDist = (state.prog / tSplit) * 0.5;
        curV = 160;
      } else {
        fracDist = 0.5 + ((state.prog - tSplit) / (1 - tSplit)) * 0.5;
        curV = 96;
      }
      // Midpoint marker
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#d97706";
      ctx.beginPath(); ctx.moveTo((xL + xR) / 2, roadY - 26); ctx.lineTo((xL + xR) / 2, roadY + 26); ctx.stroke();
      ctx.restore();
    }

    const carX = xL + fracDist * roadW;
    // Draw car
    ctx.fillStyle = curV > spec.limitKmh ? "#e11d48" : "#0284c7";
    ctx.beginPath(); ctx.roundRect(carX - 20, roadY - 12, 40, 22, 6); ctx.fill();
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(carX + 4, roadY - 9, 10, 16);
    // Live speed bubble above car
    ctx.fillStyle = curV > spec.limitKmh ? "#ffe4e6" : "#e0f2fe";
    ctx.strokeStyle = curV > spec.limitKmh ? "#e11d48" : "#0284c7";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(carX - 42, roadY - 38, 84, 20, 99); ctx.fill(); ctx.stroke();
    ctx.fillStyle = curV > spec.limitKmh ? "#be123c" : "#0369a1";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(curV + " km/h", carX, roadY - 24);
  }

  function bindDialDrag() {
    const updateFromEvt = (e) => {
      const rect = cTop.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      const cx = Math.min(165, rect.width * 0.25), cy = rect.height * 0.57;
      let deg = (Math.atan2(y - cy, x - cx) * 180) / Math.PI; // -180..180
      if (deg < 0) deg += 360;
      // Map 135..405 (wraps past 360 to 45)
      let rel = deg - 135;
      if (rel < -45) rel += 360;
      rel = Math.max(0, Math.min(270, rel));
      state.speedKmh = Math.round((rel / 270) * 240 / 5) * 5;
      drawTop();
      renderControls();
    };
    cTop.addEventListener("pointerdown", (e) => {
      const rect = cTop.getBoundingClientRect();
      const cx = Math.min(165, rect.width * 0.25);
      if (e.clientX - rect.left < cx + 100) {
        draggingDial = true;
        cTop.setPointerCapture(e.pointerId);
        updateFromEvt(e);
      }
    });
    cTop.addEventListener("pointermove", (e) => { if (draggingDial) updateFromEvt(e); });
    const stop = () => { draggingDial = false; };
    cTop.addEventListener("pointerup", stop);
    cTop.addEventListener("pointercancel", stop);
  }

  function renderControls() {
    const spec = getTrapSpec();
    const guessOn = window.LAB_V2 && window.LAB_V2.isGuessMode() && !state.revealed;
    ctrlEl.innerHTML = \`
      <div class="ctrl-block">
        <div class="ctrl-head"><span>1. 速度表快速预设（A 卷真题数值）</span><span class="val-blue">\${state.speedKmh} km/h</span></div>
        <input type="range" id="s2-spd" min="0" max="240" step="2" value="\${state.speedKmh}">
        <div class="btn-row cols-2" style="margin-top:6px;">
          <button class="chip-btn \${state.speedKmh === 90 ? "active" : ""}" id="s2-p90">Q8: 90 km/h (25 m/s)</button>
          <button class="chip-btn \${state.speedKmh === 108 ? "active" : ""}" id="s2-p108">Q2: 108 km/h (30 m/s)</button>
          <button class="chip-btn \${state.speedKmh === 144 ? "active" : ""}" id="s2-p144">Q2雨燕: 2.4 km/min</button>
          <button class="chip-btn \${state.speedKmh === 72 ? "active" : ""}" id="s2-p72">Q4大巴: 72 km/h</button>
        </div>
      </div>

      <div class="ctrl-block">
        <div class="ctrl-head"><span>2. 沪宁高速区间测速演练</span></div>
        <div class="btn-row cols-3">
          <button class="chip-btn \${state.scenario === "suzhou70" ? "danger active" : ""}" id="s2-sc1">苏州70km</button>
          <button class="chip-btn \${state.scenario === "mixed" ? "warn active" : ""}" id="s2-sc2">先飙后刹</button>
          <button class="chip-btn \${state.scenario === "safe90" ? "active" : ""}" id="s2-sc3">Q8:45km</button>
        </div>
        <div class="btn-row cols-2" style="margin-top:7px;">
          <button class="action-btn" id="s2-play">\${state.playing ? "⏸ 暂停发车" : "▶ 发车抓拍"}</button>
          <button class="chip-btn" id="s2-rst">↺ 回到起点</button>
        </div>
      </div>

      <div class="answer-card \${guessOn ? "veiled" : ""}">
        \${guessOn ? \`
          <div class="veil-cover">
            <div class="veil-title">🤔 先猜后验：这辆车会被区间测速罚款吗？</div>
            <div class="veil-sub">特别是切到“先飙 160 后刹 96”时，先让金琦猜平均速度是不是 (160+96)÷2 = 128 km/h！</div>
            <button class="reveal-btn" id="s2-rev">揭晓精确算式</button>
          </div>
        \` : \`
          <div class="formula-line">
            v平均 = s总 / t总 = \${spec.distKm} km / \${(spec.tTotalMin/60).toFixed(2)} h = \${spec.avgKmh} km/h
            \${spec.over ? '<span class="tag-bad">超速处罚</span>' : '<span class="tag-ok">未超均速</span>'}
          </div>
          <div class="explain-txt">\${spec.note}</div>
          <div class="slogan-box">💡 换算记住 ÷3.6 · 均速死守 s总 ÷ t总（绝不是速度相加÷2）</div>
        \`}
      </div>
    \`;

    document.getElementById("s2-spd").oninput = (e) => { state.speedKmh = Number(e.target.value); drawTop(); renderControls(); };
    document.getElementById("s2-p90").onclick = () => { state.speedKmh = 90; drawTop(); renderControls(); };
    document.getElementById("s2-p108").onclick = () => { state.speedKmh = 108; drawTop(); renderControls(); };
    document.getElementById("s2-p144").onclick = () => { state.speedKmh = 144; drawTop(); renderControls(); };
    document.getElementById("s2-p72").onclick = () => { state.speedKmh = 72; drawTop(); renderControls(); };
    document.getElementById("s2-sc1").onclick = () => { state.scenario = "suzhou70"; state.prog = 0; state.playing = false; drawBottom(); renderControls(); };
    document.getElementById("s2-sc2").onclick = () => { state.scenario = "mixed"; state.prog = 0; state.playing = false; drawBottom(); renderControls(); };
    document.getElementById("s2-sc3").onclick = () => { state.scenario = "safe90"; state.speedKmh = 90; state.prog = 0; state.playing = false; drawTop(); drawBottom(); renderControls(); };
    document.getElementById("s2-play").onclick = () => { if (state.prog >= 0.99) state.prog = 0; state.playing = !state.playing; lastTs = performance.now(); renderControls(); };
    document.getElementById("s2-rst").onclick = () => { state.playing = false; state.prog = 0; drawBottom(); renderControls(); };
    const rev = document.getElementById("s2-rev");
    if (rev) rev.onclick = () => { state.revealed = true; renderControls(); };
  }

  function tick(ts) {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    if (state.playing) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      state.prog += dt / 5.5;
      if (state.prog >= 1) { state.prog = 1; state.playing = false; renderControls(); }
      drawBottom();
    }
    lastTs = ts;
  }

  return {
    mount(stageCard, ctrlCard) {
      disposed = false; ctrlEl = ctrlCard;
      stageCard.innerHTML = \`
        <div class="stage-topbar">
          <span class="pill-tag tag-2d">亮色 2D 交互 · 拨指针 + 发车抓拍</span>
          <span class="stage-sub">原书 p.132/134 · 单位换算桥 & 沪宁高速区间测速</span>
        </div>
        <div class="stack-2d">
          <canvas class="canvas-2d interactive-canvas" id="s2-top"></canvas>
          <canvas class="canvas-2d" id="s2-bot"></canvas>
        </div>
      \`;
      cTop = document.getElementById("s2-top");
      cBot = document.getElementById("s2-bot");
      bindDialDrag();
      drawTop(); drawBottom(); renderControls();
      lastTs = performance.now();
      tick(lastTs);
    },
    unmount() { disposed = true; cancelAnimationFrame(rafId); },
    setState(patch) { Object.assign(state, patch); drawTop(); drawBottom(); renderControls(); },
    onResize() { drawTop(); drawBottom(); }
  };
})();
`;
