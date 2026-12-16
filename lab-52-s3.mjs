// Station 3 (Bright 2D Direct Finger-Drag Physics Canvas): 高铁穿隧道建模台 (A卷 Q12(1)(2))
export const S3_CODE = `
const Station3 = (() => {
  let canvas, ctrlEl;
  let rafId = 0, lastTs = 0, disposed = false;
  let dragging = false;

  const state = {
    mode: "pass",      // "pass" (完全通过 L隧+L车) | "inside" (全部在内 L隧-L车)
    tunnelLen: 2100,   // m
    trainLen: 300,     // m
    speedMs: 60,       // m/s (216 km/h)
    prog: 0.0,         // 0..1
    playing: false,
    revealed: false
  };

  function getMath() {
    const sDist = state.mode === "pass" ? (state.tunnelLen + state.trainLen) : Math.max(200, state.tunnelLen - state.trainLen);
    const tTotal = sDist / state.speedMs;
    const tNow = state.prog * tTotal;
    // Coordinate system: tunnel spans x = [0, tunnelLen]
    // In "pass" mode: train HEAD starts at x = 0 (entering), ends at x = tunnelLen + trainLen (tail exits)
    // In "inside" mode: train HEAD starts at x = trainLen (tail just entered), ends at x = tunnelLen (head just exits)
    const headStart = state.mode === "pass" ? 0 : state.trainLen;
    const headNow = headStart + state.prog * sDist;
    const tailNow = headNow - state.trainLen;
    return { sDist, tTotal, tNow, headStart, headNow, tailNow };
  }

  function draw() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = canvas.clientWidth || 720, H = canvas.clientHeight || 455;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    const m = getMath();
    // Map world x in [-trainLen - 120, tunnelLen + trainLen + 120] to canvas [36, W - 36]
    const wMin = -state.trainLen - 150;
    const wMax = state.tunnelLen + state.trainLen + 150;
    const toX = (wx) => 36 + ((wx - wMin) / (wMax - wMin)) * (W - 72);

    // Title banner inside canvas
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 14.5px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "left";
    const modeTitle = state.mode === "pass"
      ? "模式①：完全通过隧道（车头进洞 → 车尾出洞，手指可直接左右拖高铁！）"
      : "模式②：全部在隧道内（车尾刚进洞 → 车头刚出洞，手指可直接左右拖高铁！）";
    ctx.fillText(modeTitle, 16, 26);

    // Mountain / Tunnel cross-section
    const trackY = 205;
    const tx0 = toX(0), tx1 = toX(state.tunnelLen);
    const tunW = tx1 - tx0;

    // Sky & ground backdrop
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(14, 42, W - 28, 200);

    // Mountain arch silhouette over tunnel (translucent X-ray view so train is visible inside!)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tx0 - 38, trackY + 14);
    ctx.quadraticCurveTo(tx0 + tunW * 0.25, 58, tx0 + tunW * 0.5, 54);
    ctx.quadraticCurveTo(tx0 + tunW * 0.75, 58, tx1 + 38, trackY + 14);
    ctx.closePath();
    ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Tunnel X-ray cut tube
    ctx.fillStyle = "rgba(226, 232, 240, 0.75)";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(tx0, trackY - 42, tunW, 56, 4);
    ctx.fill();
    ctx.stroke();

    // Tunnel portals vertical dashed lines
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx0, 74); ctx.lineTo(tx0, 355);
    ctx.moveTo(tx1, 74); ctx.lineTo(tx1, 355);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#334155";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("洞口左（0 m）", tx0, 68);
    ctx.fillText(\`洞口右（\${state.tunnelLen} m）\`, tx1, 68);
    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(\`隧道全长 L隧 = \${state.tunnelLen} m\`, (tx0 + tx1) / 2, trackY - 52);

    // Railway track
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(22, trackY + 14); ctx.lineTo(W - 22, trackY + 14);
    ctx.stroke();

    // Ghost start & end silhouettes of train (for crystal-clear geometric comparison!)
    const drawGhostTrain = (headWorldX, label) => {
      const gx0 = toX(headWorldX - state.trainLen), gx1 = toX(headWorldX);
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.fillStyle = "rgba(2, 132, 199, 0.10)";
      ctx.strokeStyle = "rgba(2, 132, 199, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(gx0, trackY - 24, gx1 - gx0, 34, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#64748b";
      ctx.font = "bold 10.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(label, (gx0 + gx1) / 2, trackY + 31);
    };
    drawGhostTrain(m.headStart, "起点姿态");
    drawGhostTrain(m.headStart + m.sDist, "终点姿态");

    // Live Train body
    const hx = toX(m.headNow), tx = toX(m.tailNow);
    const trW = Math.max(24, hx - tx);
    ctx.fillStyle = "#0284c7";
    ctx.strokeStyle = "#0369a1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(tx, trackY - 24, trW, 34, [4, 14, 4, 4]);
    ctx.fill();
    ctx.stroke();

    // Train windows stripe
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(tx + 5, trackY - 17, Math.max(8, trW - 14), 10);

    // RED dot = Train HEAD (the single reference point!) & BLUE dot = Train TAIL
    ctx.beginPath(); ctx.arc(hx, trackY - 7, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#e11d48"; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();

    ctx.beginPath(); ctx.arc(tx, trackY - 7, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a"; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();

    ctx.fillStyle = "#e11d48";
    ctx.font = "bold 11.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("🔴 车头", hx, trackY - 30);
    ctx.fillStyle = "#0f172a";
    ctx.fillText("⚫ 车尾", tx, trackY - 30);

    // === GEOMETRIC SEGMENT BREAKDOWN BELOW TRACK (The heart of "画图建模"!) ===
    const gy1 = 278;
    const xHeadStart = toX(m.headStart);
    const xHeadEnd = toX(m.headStart + m.sDist);
    const colMain = state.mode === "pass" ? "#e11d48" : "#059669";

    // Full path bracket of the RED HEAD DOT
    ctx.strokeStyle = colMain;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xHeadStart, gy1); ctx.lineTo(xHeadEnd, gy1);
    ctx.moveTo(xHeadStart, gy1 - 8); ctx.lineTo(xHeadStart, gy1 + 8);
    ctx.moveTo(xHeadEnd, gy1 - 8); ctx.lineTo(xHeadEnd, gy1 + 8);
    ctx.stroke();

    // Live progress highlight bar along head path
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(xHeadStart, gy1); ctx.lineTo(hx, gy1);
    ctx.stroke();

    ctx.fillStyle = colMain;
    ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    const eqTxt = state.mode === "pass"
      ? \`🔴 车头走过的总路程 s₁ = L隧 + L车 = \${state.tunnelLen} + \${state.trainLen} = \${m.sDist} m\`
      : \`🔴 车头走过的总路程 s₂ = L隧 − L车 = \${state.tunnelLen} − \${state.trainLen} = \${m.sDist} m\`;
    ctx.fillText(eqTxt, (xHeadStart + xHeadEnd) / 2, gy1 + 26);

    // Sub-segments showing Tunnel vs Train length clearly
    const gy2 = 342;
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx0, gy2); ctx.lineTo(tx1, gy2);
    ctx.moveTo(tx0, gy2 - 6); ctx.lineTo(tx0, gy2 + 6);
    ctx.moveTo(tx1, gy2 - 6); ctx.lineTo(tx1, gy2 + 6);
    ctx.stroke();
    ctx.fillStyle = "#475569";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(\`L隧 = \${state.tunnelLen} m\`, (tx0 + tx1) / 2, gy2 + 19);

    if (state.mode === "pass") {
      // Extra +L车 segment to the right of tunnel
      ctx.strokeStyle = "#0284c7";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tx1, gy2); ctx.lineTo(xHeadEnd, gy2);
      ctx.moveTo(xHeadEnd, gy2 - 6); ctx.lineTo(xHeadEnd, gy2 + 6);
      ctx.stroke();
      ctx.fillStyle = "#0284c7";
      ctx.fillText(\`+L车=\${state.trainLen}m\`, (tx1 + xHeadEnd) / 2, gy2 + 19);
    } else {
      // Excluded -L车 segment at start of tunnel
      ctx.strokeStyle = "#e11d48";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tx0, gy2); ctx.lineTo(xHeadStart, gy2);
      ctx.moveTo(xHeadStart, gy2 - 6); ctx.lineTo(xHeadStart, gy2 + 6);
      ctx.stroke();
      ctx.fillStyle = "#e11d48";
      ctx.fillText(\`−L车=\${state.trainLen}m\`, (tx0 + xHeadStart) / 2, gy2 + 19);
    }

    // Live stopwatch readout bar at bottom
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.roundRect(16, H - 56, W - 32, 42, 10); ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 13.5px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      \`⏱ t = \${m.tNow.toFixed(1)} s / \${m.tTotal.toFixed(1)} s　｜　已走路程 = \${(m.sDist * state.prog).toFixed(0)} m　｜　v = \${state.speedMs} m/s (\${(state.speedMs * 3.6).toFixed(0)} km/h)\`,
      W / 2, H - 30
    );
  }

  function bindDrag() {
    const setFromClientX = (clientX) => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const m = getMath();
      const wMin = -state.trainLen - 150, wMax = state.tunnelLen + state.trainLen + 150;
      const toX = (wx) => 36 + ((wx - wMin) / (wMax - wMin)) * (rect.width - 72);
      const x0 = toX(m.headStart), x1 = toX(m.headStart + m.sDist);
      state.prog = Math.max(0, Math.min(1, (x - x0) / Math.max(10, x1 - x0)));
      state.playing = false;
      draw();
      renderControls();
    };
    canvas.addEventListener("pointerdown", (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); setFromClientX(e.clientX); });
    canvas.addEventListener("pointermove", (e) => { if (dragging) setFromClientX(e.clientX); });
    const stop = () => { dragging = false; };
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);
  }

  function renderControls() {
    const m = getMath();
    const guessOn = window.LAB_V2 && window.LAB_V2.isGuessMode() && !state.revealed;
    ctrlEl.innerHTML = \`
      <div class="ctrl-block">
        <div class="ctrl-head"><span>1. 切换过隧道模型（破 Q12(1)(2)）</span></div>
        <div class="btn-row cols-2">
          <button class="chip-btn \${state.mode === "pass" ? "danger active" : ""}" id="s3-pass">① 完全通过（+车长）</button>
          <button class="chip-btn \${state.mode === "inside" ? "active" : ""}" id="s3-in">② 全部在内（−车长）</button>
        </div>
      </div>

      <div class="ctrl-block">
        <div class="ctrl-head"><span>2. 拖动时间轴（或直拽画面高铁）</span><span class="val-blue">\${m.tNow.toFixed(1)} s</span></div>
        <input type="range" id="s3-prog" min="0" max="1" step="0.005" value="\${state.prog}">
        <div class="btn-row cols-3" style="margin-top:6px;">
          <button class="action-btn" id="s3-play">\${state.playing ? "⏸ 暂停" : "▶ 自动行驶"}</button>
          <button class="chip-btn" id="s3-end">⏭ 直接看终点</button>
          <button class="chip-btn" id="s3-rst">↺ 起点</button>
        </div>
      </div>

      <div class="ctrl-block">
        <div class="ctrl-head"><span>3. 改变车长 L车（体验为什么不能忽略）</span><span class="val-amber">\${state.trainLen} m</span></div>
        <input type="range" id="s3-lcar" min="100" max="600" step="50" value="\${state.trainLen}">
        <div class="mini-tip">当前 A 卷原题参数：L隧 = 2100 m，L车 = 300 m，v = 60 m/s（216 km/h）。</div>
      </div>

      <div class="answer-card \${guessOn ? "veiled" : ""}">
        \${guessOn ? \`
          <div class="veil-cover">
            <div class="veil-title">🤔 先猜后验：盯着红色车头，它走了多远？</div>
            <div class="veil-sub">让金琦直接用手把高铁从起点拖到终点，再说出路程是 L隧、L隧+L车，还是 L隧−L车！</div>
            <button class="reveal-btn" id="s3-rev">揭晓公式与时间</button>
          </div>
        \` : \`
          <div class="formula-line">
            s = \${state.mode === "pass" ? "L隧 + L车" : "L隧 − L车"} = \${m.sDist} m<br>
            t = s / v = \${m.sDist} / \${state.speedMs} = \${m.tTotal.toFixed(1)} s <span class="tag-ok">\${state.mode === "pass" ? "完全通过" : "全部在内"}</span>
          </div>
          <div class="explain-txt">
            <strong>画图建模绝招：</strong>把整列高铁简化成<strong>红点（车头）</strong>，标出“开始计时的车头位置”和“结束计时的车头位置”，两红点间距就是真实路程！
          </div>
          <div class="slogan-box">💡 盯死红点画线段 · 完全通过加车长 · 全部在内减车长</div>
        \`}
      </div>
    \`;

    document.getElementById("s3-pass").onclick = () => { state.mode = "pass"; state.prog = 0; state.playing = false; draw(); renderControls(); };
    document.getElementById("s3-in").onclick = () => { state.mode = "inside"; state.prog = 0; state.playing = false; draw(); renderControls(); };
    document.getElementById("s3-prog").oninput = (e) => { state.prog = parseFloat(e.target.value); state.playing = false; draw(); renderControls(); };
    document.getElementById("s3-play").onclick = () => { if (state.prog >= 0.99) state.prog = 0; state.playing = !state.playing; lastTs = performance.now(); renderControls(); };
    document.getElementById("s3-end").onclick = () => { state.prog = 1; state.playing = false; draw(); renderControls(); };
    document.getElementById("s3-rst").onclick = () => { state.prog = 0; state.playing = false; draw(); renderControls(); };
    document.getElementById("s3-lcar").oninput = (e) => { state.trainLen = Number(e.target.value); draw(); renderControls(); };
    const rev = document.getElementById("s3-rev");
    if (rev) rev.onclick = () => { state.revealed = true; renderControls(); };
  }

  function tick(ts) {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    if (state.playing) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      state.prog += dt / 5.0;
      if (state.prog >= 1) { state.prog = 1; state.playing = false; renderControls(); }
      draw();
    }
    lastTs = ts;
  }

  return {
    mount(stageCard, ctrlCard) {
      disposed = false; ctrlEl = ctrlCard;
      stageCard.innerHTML = \`
        <div class="stage-topbar">
          <span class="pill-tag tag-2d">亮色 2D 拖拽建模 · 手指左右拖高铁</span>
          <span class="stage-sub">A 卷 Q12(1)(2) · 完全通过 vs 全部在隧道内</span>
        </div>
        <canvas class="canvas-2d interactive-canvas" id="s3-cv" style="flex:1;min-height:455px;"></canvas>
      \`;
      canvas = document.getElementById("s3-cv");
      bindDrag();
      draw(); renderControls();
      lastTs = performance.now();
      tick(lastTs);
    },
    unmount() { disposed = true; cancelAnimationFrame(rafId); },
    setState(patch) { Object.assign(state, patch); draw(); renderControls(); },
    onResize() { draw(); }
  };
})();
`;
