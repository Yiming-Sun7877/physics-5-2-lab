// Station 4 (Bright 2D Interactive Dual-Scene): Q12(3) 高铁驶向山崖鸣笛回声 & Q5 百米听枪声计时
export const S4_CODE = `
const Station4 = (() => {
  let canvas, ctrlEl;
  let rafId = 0, lastTs = 0, disposed = false;

  const state = {
    sceneMode: "echo",  // "echo" (Q12(3) 高铁鸣笛回声) | "sprint" (Q5 百米听枪声计时)
    // Echo params (A卷 Q12(3) exact!)
    vTrain: 60,         // m/s
    vSound: 340,        // m/s
    tEcho: 4.0,         // s -> d_horn = (340+60)*4/2 = 800 m, d_hear = (340-60)*4/2 = 560 m
    tCur: 0.0,          // 0..tEcho (or 0..1.0 s for sprint)
    playing: false,
    revealed: false
  };

  function getEchoMath() {
    const sCar = state.vTrain * state.tEcho;       // 240 m
    const sSnd = state.vSound * state.tEcho;       // 1360 m
    const dHorn = (sSnd + sCar) / 2;               // 800 m
    const dHear = (sSnd - sCar) / 2;               // 560 m
    const tHitCliff = dHorn / state.vSound;        // 800 / 340 = 2.353 s
    return { sCar, sSnd, dHorn, dHear, tHitCliff };
  }

  function drawEcho(ctx, W, H) {
    const m = getEchoMath();
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 14.5px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("情景① Q12(3)：高铁驶向山崖鸣笛（t = 0 鸣笛，t = 4.0 s 车头收到回声）", 16, 26);

    // World x: 0 = horn position A, dHorn (800 m) = cliff wall
    const xL = 62, xCliff = W - 64;
    const toX = (wx) => xL + (wx / m.dHorn) * (xCliff - xL);
    const trackY = 178;

    // Backdrop
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(14, 40, W - 28, 175);

    // Cliff silhouette on right
    ctx.fillStyle = "#94a3b8";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(xCliff, trackY + 20);
    ctx.lineTo(xCliff, 52);
    ctx.lineTo(W - 20, 62);
    ctx.lineTo(W - 20, trackY + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("山", xCliff + 22, 112);
    ctx.fillText("崖", xCliff + 22, 134);

    // Track line
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(26, trackY + 18); ctx.lineTo(xCliff, trackY + 18);
    ctx.stroke();

    // Key position markers A (horn) and B (hear echo)
    const xA = toX(0), xB = toX(m.sCar);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(xA, 60); ctx.lineTo(xA, 365); ctx.stroke();
    ctx.strokeStyle = "#e11d48";
    ctx.beginPath(); ctx.moveTo(xB, 60); ctx.lineTo(xB, 365); ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#0284c7";
    ctx.font = "bold 11.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("A 鸣笛点", xA, 55);
    ctx.fillStyle = "#e11d48";
    ctx.fillText("B 听到回声点", xB, 55);

    // Current train head x
    const curTrainX = state.vTrain * state.tCur;
    const txHead = toX(curTrainX);
    // Draw train body (scaled neatly behind head)
    const drawLen = 58;
    ctx.fillStyle = "#0284c7";
    ctx.strokeStyle = "#0369a1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(txHead - drawLen, trackY - 14, drawLen, 28, [4, 12, 4, 4]);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath(); ctx.arc(txHead, trackY, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#e11d48"; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();

    // Sound wave path & wavefront animation!
    const sndOutY = 104, sndBackY = 132;
    // Outgoing sound ray (0 -> min(tCur, tHitCliff))
    const outDist = Math.min(m.dHorn, state.vSound * state.tCur);
    const xOut = toX(outDist);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(xA, sndOutY); ctx.lineTo(xOut, sndOutY); ctx.stroke();

    if (state.tCur <= m.tHitCliff) {
      // Rightward wavefront arcs
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(xOut - k * 9, sndOutY, 10 + k * 4, -0.55, 0.55);
        ctx.strokeStyle = k === 0 ? "#d97706" : "rgba(245, 158, 11, 0.45)";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.fillStyle = "#b45309";
      ctx.font = "bold 11.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🔊 声波冲向山崖 →", Math.max(xA + 55, xOut - 48), sndOutY - 14);
    } else {
      // Reflected sound ray (cliff -> leftward back to car!)
      const backTime = state.tCur - m.tHitCliff;
      const backDist = Math.min(m.dHear, state.vSound * backTime);
      const xBack = toX(m.dHorn - backDist);
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(xCliff, sndOutY); ctx.lineTo(xCliff, sndBackY); ctx.lineTo(xBack, sndBackY);
      ctx.stroke();
      // Leftward wavefront arcs
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(xBack + k * 9, sndBackY, 10 + k * 4, Math.PI - 0.55, Math.PI + 0.55);
        ctx.strokeStyle = k === 0 ? "#e11d48" : "rgba(225, 29, 72, 0.45)";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.fillStyle = "#be123c";
      ctx.font = "bold 11.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("← 🔊 回声反射折返！", Math.min(xCliff - 65, xBack + 55), sndBackY - 12);
    }

    // === GEOMETRIC LINE SEGMENTS BELOW ===
    // 1. s_car (A -> B)
    const y1 = 248;
    ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xA, y1); ctx.lineTo(xB, y1);
    ctx.moveTo(xA, y1 - 6); ctx.lineTo(xA, y1 + 6);
    ctx.moveTo(xB, y1 - 6); ctx.lineTo(xB, y1 + 6);
    ctx.stroke();
    ctx.fillStyle = "#0369a1"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(\`s车 = \${m.sCar.toFixed(0)} m\`, (xA + xB) / 2, y1 + 19);

    // 2. TARGET d_hear (B -> Cliff)
    ctx.strokeStyle = "#e11d48"; ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(xB, y1); ctx.lineTo(xCliff, y1);
    ctx.moveTo(xCliff, y1 - 6); ctx.lineTo(xCliff, y1 + 6);
    ctx.stroke();
    ctx.fillStyle = "#be123c"; ctx.font = "bold 13px sans-serif";
    ctx.fillText(\`🎯 听到回声时距山崖 d听 = (s声 − s车)/2 = \${m.dHear.toFixed(0)} m\`, (xB + xCliff) / 2, y1 + 19);

    // 3. Full d_horn (A -> Cliff) for trap contrast
    const y2 = 305;
    ctx.strokeStyle = "#64748b"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xA, y2); ctx.lineTo(xCliff, y2);
    ctx.moveTo(xA, y2 - 6); ctx.lineTo(xA, y2 + 6);
    ctx.moveTo(xCliff, y2 - 6); ctx.lineTo(xCliff, y2 + 6);
    ctx.stroke();
    ctx.fillStyle = "#475569"; ctx.font = "bold 12px sans-serif";
    ctx.fillText(\`对照坑：鸣笛时距山崖 d鸣 = (s声 + s车)/2 = \${m.dHorn.toFixed(0)} m（本题不是问这个！）\`, (xA + xCliff) / 2, y2 + 19);

    // Live telemetry bar
    const curSnd = state.vSound * state.tCur;
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.roundRect(16, H - 56, W - 32, 42, 10); ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 13px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      \`⏱ t = \${state.tCur.toFixed(2)} s / \${state.tEcho.toFixed(1)} s　｜　高铁前进 \${curTrainX.toFixed(0)} m　｜　声波已走 \${curSnd.toFixed(0)} m\`,
      W / 2, H - 30
    );
  }

  function drawSprint(ctx, W, H) {
    // 100 m sprint: t in [0, 0.50 s] zoomed! Sound reaches 100 m at t = 100/340 = 0.294 s.
    const tSoundArr = 100 / 340; // 0.2941 s
    const tMax = 0.50;
    const tNow = Math.min(tMax, state.tCur);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 14.5px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("情景② Q5：百米赛跑终点计时员“听枪声” vs “看白烟”慢放拆解", 16, 26);

    const x0 = 64, x100 = W - 68, trackY = 195;
    const toX = (m) => x0 + (m / 100) * (x100 - x0);

    // Track lane
    ctx.fillStyle = "#fef2f2";
    ctx.strokeStyle = "#fca5a5";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x0 - 14, trackY - 26, (x100 - x0) + 28, 52, 10); ctx.fill(); ctx.stroke();

    // Start & Finish lines
    ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x0, trackY - 36); ctx.lineTo(x0, trackY + 36);
    ctx.moveTo(x100, trackY - 36); ctx.lineTo(x100, trackY + 36);
    ctx.stroke();

    ctx.fillStyle = "#0f172a"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("起点 0 m（发令枪）", x0, trackY + 52);
    ctx.fillText("终点 100 m（计时员）", x100, trackY + 52);

    // Light flash (instant at t > 0!)
    if (tNow > 0.001) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "#0284c7";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0, trackY - 70); ctx.lineTo(x100, trackY - 70); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#0284c7";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText("⚡ 光（白烟）：t = 0.000 s 瞬间到达终点！看烟计时员立刻按表！", (x0 + x100) / 2, trackY - 82);
    }

    // Sound wave propagating at 340 m/s
    const sndM = Math.min(100, 340 * tNow);
    const xSnd = toX(sndM);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, trackY - 40); ctx.lineTo(xSnd, trackY - 40); ctx.stroke();
    ctx.beginPath(); ctx.arc(xSnd, trackY - 40, 8, -0.7, 0.7);
    ctx.strokeStyle = "#d97706"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#b45309";
    ctx.font = "bold 11.5px sans-serif";
    ctx.fillText(\`🔊 枪声已传 \${sndM.toFixed(1)} m\`, Math.max(x0 + 60, Math.min(x100 - 60, xSnd)), trackY - 50);

    // Runner accelerating at ~10 m/s
    const runM = 10 * tNow;
    const xRun = toX(runM);
    ctx.beginPath(); ctx.arc(xRun, trackY, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#059669"; ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 11px sans-serif"; ctx.fillText("跑", xRun, trackY + 4);

    // Dual stopwatches comparison card inside canvas
    const tSmokeWatch = tNow;
    const tSoundWatch = Math.max(0, tNow - tSoundArr);
    const cy = 285;
    const drawWatch = (x, w, title, val, sub, bg, bd, col) => {
      ctx.fillStyle = bg; ctx.strokeStyle = bd; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x, cy, w, 86, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#334155"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(title, x + w / 2, cy + 22);
      ctx.fillStyle = col; ctx.font = "bold 22px ui-monospace, Consolas, monospace";
      ctx.fillText(val, x + w / 2, cy + 52);
      ctx.fillStyle = "#64748b"; ctx.font = "bold 11px sans-serif";
      ctx.fillText(sub, x + w / 2, cy + 74);
    };
    const bw = (W - 60) / 2;
    drawWatch(20, bw, "👀 看白烟计时（真实成绩）", tSmokeWatch.toFixed(3) + " s", "t = 0.000 s 立刻开始计时", "#dcfce7", "#059669", "#047857");
    drawWatch(40 + bw, bw, "👂 听枪声计时（偏快错表）", tSoundWatch.toFixed(3) + " s", tNow < tSoundArr ? "声音还没到！停表还没按！" : "已白白少记 0.294 s（成绩偏快！）", "#ffe4e6", "#e11d48", "#be123c");

    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.roundRect(16, H - 56, W - 32, 42, 10); ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 13px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(\`⏱ 真实已过 t = \${tNow.toFixed(3)} s　｜　声音跑完 100 m 需 100/340 ≈ 0.294 s\`, W / 2, H - 30);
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
    if (state.sceneMode === "echo") drawEcho(ctx, W, H);
    else drawSprint(ctx, W, H);
  }

  function renderControls() {
    const m = getEchoMath();
    const isEcho = state.sceneMode === "echo";
    const tMax = isEcho ? state.tEcho : 0.50;
    const guessOn = window.LAB_V2 && window.LAB_V2.isGuessMode() && !state.revealed;

    ctrlEl.innerHTML = \`
      <div class="ctrl-block">
        <div class="ctrl-head"><span>1. 切换声速暗牌情景</span></div>
        <div class="btn-row cols-2">
          <button class="chip-btn \${isEcho ? "active" : ""}" id="s4-echo">① Q12(3) 高铁鸣笛回声</button>
          <button class="chip-btn \${!isEcho ? "danger active" : ""}" id="s4-sprint">② Q5 百米听枪声</button>
        </div>
      </div>

      <div class="ctrl-block">
        <div class="ctrl-head"><span>2. 拖动时间轴（逐步慢放声波）</span><span class="val-blue">\${state.tCur.toFixed(2)} s</span></div>
        <input type="range" id="s4-t" min="0" max="\${tMax}" step="\${isEcho ? 0.04 : 0.005}" value="\${Math.min(tMax, state.tCur)}">
        <div class="btn-row cols-3" style="margin-top:6px;">
          <button class="action-btn" id="s4-play">\${state.playing ? "⏸ 暂停" : "▶ 慢放演示"}</button>
          <button class="chip-btn" id="s4-key">\${isEcho ? "💥 撞崖瞬间" : "🔔 声到终点"}</button>
          <button class="chip-btn" id="s4-end">⏭ 终点态</button>
        </div>
      </div>

      \${isEcho ? \`
        <div class="ctrl-block">
          <div class="ctrl-head"><span>3. 高铁车速 v车（默认 A 卷 60 m/s）</span><span class="val-amber">\${state.vTrain} m/s</span></div>
          <input type="range" id="s4-v" min="0" max="100" step="10" value="\${state.vTrain}">
          <div class="mini-tip">试把车速拉到 <strong>0 m/s</strong>（静止鸣笛），对比运动鸣笛时 d鸣 与 d听 为什么裂成两个数！</div>
        </div>
      \` : \`
        <div class="ctrl-block">
          <div class="ctrl-head"><span>💡 极端数字法秒破 Q5 反转坑</span></div>
          <div class="mini-tip">把 0.29 s 夸大成 <strong>3 s</strong>：运动员真跑了 10 s，计时员晚 3 s 才按表，表上只显示 7 s → <strong>少记了、成绩偏快</strong>！</div>
        </div>
      \`}

      <div class="answer-card \${guessOn ? "veiled" : ""}">
        \${guessOn ? \`
          <div class="veil-cover">
            <div class="veil-title">🤔 先猜后验：\${isEcho ? "听到回声时距山崖是 800 m 还是 560 m？" : "听枪声计时会让成绩多记还是少记？"}</div>
            <div class="veil-sub">\${isEcho ? "拖到终点态看下方红线和灰线：问“听到回声时”该用加还是减？" : "拖到 0.294 s 看两块停表读数差！"}</div>
            <button class="reveal-btn" id="s4-rev">揭晓精确结论</button>
          </div>
        \` : (isEcho ? \`
          <div class="formula-line">
            s车 = \${state.vTrain}×4 = \${m.sCar} m；s声 = 340×4 = \${m.sSnd} m<br>
            d听 = (s声 − s车)/2 = \${m.dHear.toFixed(0)} m <span class="tag-ok">Q12(3)正解</span>
          </div>
          <div class="explain-txt">
            <strong>防坑核查：</strong><br>
            • 鸣笛时距山崖：d鸣 = (s声 + s车)/2 = <strong>\${m.dHorn.toFixed(0)} m</strong>；<br>
            • <span class="bad">听到回声时距山崖</span>：d听 = (s声 − s车)/2 = <strong>\${m.dHear.toFixed(0)} m</strong>！
          </div>
          <div class="slogan-box">💡 迎崖鸣笛画双线 · 鸣笛用加 · 听回声用减</div>
        \` : \`
          <div class="formula-line">
            t延迟 = 100 m / 340 m/s ≈ 0.294 s <span class="tag-bad">晚按表</span><br>
            记录时间 = 真实时间 − 0.29 s <span class="tag-ok">少记·成绩偏快</span>
          </div>
          <div class="explain-txt">
            光速极快几乎 0 秒到达，声音要跑 0.29 s。听枪声才按表等于<strong>晚启动了 0.29 s</strong>，漏记了起步阶段 → <strong>少记约 0.29 s，运动员成绩看起来偏快</strong>！
          </div>
          <div class="slogan-box">💡 听声晚按表 · 读数必偏少 · 赛跑时间少 = 成绩偏快</div>
        \`)}
      </div>
    \`;

    document.getElementById("s4-echo").onclick = () => { state.sceneMode = "echo"; state.tCur = 0; state.playing = false; draw(); renderControls(); };
    document.getElementById("s4-sprint").onclick = () => { state.sceneMode = "sprint"; state.tCur = 0; state.playing = false; draw(); renderControls(); };
    document.getElementById("s4-t").oninput = (e) => { state.tCur = parseFloat(e.target.value); state.playing = false; draw(); renderControls(); };
    document.getElementById("s4-play").onclick = () => { if (state.tCur >= tMax - 0.005) state.tCur = 0; state.playing = !state.playing; lastTs = performance.now(); renderControls(); };
    document.getElementById("s4-key").onclick = () => { state.playing = false; state.tCur = isEcho ? m.tHitCliff : (100 / 340); draw(); renderControls(); };
    document.getElementById("s4-end").onclick = () => { state.playing = false; state.tCur = tMax; draw(); renderControls(); };
    const vEl = document.getElementById("s4-v");
    if (vEl) vEl.oninput = (e) => { state.vTrain = Number(e.target.value); draw(); renderControls(); };
    const rev = document.getElementById("s4-rev");
    if (rev) rev.onclick = () => { state.revealed = true; renderControls(); };
  }

  function tick(ts) {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    if (state.playing) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      const isEcho = state.sceneMode === "echo";
      const tMax = isEcho ? state.tEcho : 0.50;
      state.tCur += (dt / 5.0) * tMax;
      if (state.tCur >= tMax) { state.tCur = tMax; state.playing = false; renderControls(); }
      draw();
    }
    lastTs = ts;
  }

  return {
    mount(stageCard, ctrlCard) {
      disposed = false; ctrlEl = ctrlCard;
      stageCard.innerHTML = \`
        <div class="stage-topbar">
          <span class="pill-tag tag-2d">亮色 2D 动态声波建模 · 慢放拆解</span>
          <span class="stage-sub">A 卷 Q12(3) 高铁鸣笛回声 & Q5 百米听枪声计时</span>
        </div>
        <canvas class="canvas-2d" id="s4-cv" style="flex:1;min-height:455px;"></canvas>
      \`;
      canvas = document.getElementById("s4-cv");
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
