// Station 1 (Real 3D Three.js): 纸锥下落比快慢 & 测速度误差实验台 (原书活动 5.2/5.3 + A卷 Q11)
export const S1_CODE = `
const Station1 = (() => {
  let renderer, scene, camera, rig, rafId = 0, disposed = false;
  let coneA, coneB, releaseBar, guideLineA, guideLineB, tipPlaneMesh;
  let stageEl, overlayEl, ctrlEl;
  let lastTs = 0;

  // Cone A: large cone angle (wide & shallow -> high drag, slow, v_avg ≈ 0.75 m/s -> 1.8m takes 2.40s)
  // Cone B: small cone angle (narrow & tall -> low drag, fast, v_avg ≈ 1.50 m/s -> 1.8m takes 1.20s)
  const H_CONE_A = 0.24; // world units (1 unit = 0.25 m? No: let 1.0 m = 2.0 world units! So 1.8 m = 3.6 units)
  // Let scale: 1.0 m = 2.2 world units. Floor y = -2.2. Height h (m) -> y_tip = -2.2 + h * 2.2.
  const SCALE = 2.2;
  const FLOOR_Y = -2.2;
  const A_HEIGHT = 0.30; // physical cone height ~13.6 cm (wide shallow)
  const A_RADIUS = 0.56;
  const B_HEIGHT = 0.62; // physical cone height ~28 cm (narrow tall)
  const B_RADIUS = 0.34;

  const state = {
    heightM: 1.80,       // 0.80 .. 2.00 m
    alignMode: "tip",    // "tip" (图乙, fair) | "rim" (图丙, unfair!)
    speedScale: 1.0,     // 1.0 | 0.4 (slow-mo)
    running: false,
    simT: 0,
    preset: "iso",       // iso | front | floor
    revealed: false
  };

  function getParams() {
    const hA = state.heightM;
    // In rim-aligned mode, Cone A and B rims are at same y = FLOOR_Y + hA*SCALE + A_HEIGHT
    // So Cone B tip starts lower by (B_HEIGHT - A_HEIGHT) / SCALE meters!
    const tipDiffM = (B_HEIGHT - A_HEIGHT) / SCALE; // ~0.145 m
    const hB = state.alignMode === "tip" ? state.heightM : Math.max(0.25, state.heightM - tipDiffM);
    // Terminal-like realistic speed matching Q11 table: at 1.80 m, A takes 2.40 s (vA=0.75 m/s), B takes 1.20 s (vB=1.50 m/s)
    const vA = 0.75;
    const vB = 1.50;
    const tEndA = hA / vA;
    const tEndB = hB / vB;
    return { hA, hB, vA, vB, tEndA, tEndB, tipDiffM };
  }

  function makeVerticalRulerTexture() {
    const c = document.createElement("canvas");
    c.width = 220; c.height = 1800;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, c.width, 0);
    g.addColorStop(0, "#fdf6e3");
    g.addColorStop(1, "#efe2c0");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, c.width - 5, c.height - 5);

    // 0.00 m at bottom (y=1760) to 2.20 m at top (y=40)
    const spanPx = 1720;
    const maxM = 2.20;
    for (let cm = 0; cm <= 220; cm += 5) {
      const y = 1760 - (cm / (maxM * 100)) * spanPx;
      const is20 = cm % 20 === 0;
      const is10 = cm % 10 === 0;
      const len = is20 ? 78 : (is10 ? 54 : 34);
      ctx.strokeStyle = is20 ? "#0f172a" : "#475569";
      ctx.lineWidth = is20 ? 4.5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(c.width, y);
      ctx.lineTo(c.width - len, y);
      ctx.stroke();
      if (is20) {
        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 36px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText((cm / 100).toFixed(1) + "m", 14, y + 12);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    return tex;
  }

  function makeOpenCone(radius, height, colorHex, rimHex) {
    const group = new THREE.Group();
    // Open-ended cone pointing DOWN: Three.js ConeGeometry points UP by default, so rotateX(Math.PI)
    // Better: CylinderGeometry(topRadius=radius, bottomRadius=0.004, height=height, radialSeg=48, 1, openEnded=true)
    const geo = new THREE.CylinderGeometry(radius, 0.006, height, 48, 1, true);
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.55,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = height / 2; // tip sits EXACTLY at group local y = 0!
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Subtle rim ring for crisp silhouette
    const rimGeo = new THREE.TorusGeometry(radius, 0.015, 10, 48);
    const rimMat = new THREE.MeshStandardMaterial({ color: rimHex, roughness: 0.35 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = height;
    group.add(rim);

    // Red tip marker dot right at y=0 (the exact point that touches the floor!)
    const tipDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.2 })
    );
    tipDot.position.y = 0.02;
    group.add(tipDot);

    return group;
  }

  function buildScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5fb);

    const w = stageEl.clientWidth || 720;
    const h = stageEl.clientHeight || 465;
    camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 100);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    stageEl.innerHTML = "";
    stageEl.appendChild(renderer.domElement);

    // Bright daylight studio lighting
    scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.98));
    const key = new THREE.DirectionalLight(0xfffaf0, 0.92);
    key.position.set(5, 9, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -5; key.shadow.camera.right = 5;
    key.shadow.camera.top = 6; key.shadow.camera.bottom = -4;
    scene.add(key);
    const rimL = new THREE.DirectionalLight(0xbae6fd, 0.45);
    rimL.position.set(-6, 4, -5);
    scene.add(rimL);

    // Lab floor mat
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.24, 4.6),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 })
    );
    floor.position.set(0, FLOOR_Y - 0.12, 0);
    floor.receiveShadow = true;
    scene.add(floor);

    // Landing target rings on floor under Cone A (-1.0) and Cone B (+1.0)
    for (const [cx, col] of [[-1.0, 0x0284c7], [1.0, 0xd97706]]) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 0.025, 36),
        new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.16, roughness: 0.8 })
      );
      pad.position.set(cx, FLOOR_Y + 0.012, 0);
      scene.add(pad);
    }

    // Vertical height ruler post at x = -2.35
    const rulerH = 2.20 * SCALE;
    const rulerTex = makeVerticalRulerTexture();
    const sideMat = new THREE.MeshStandardMaterial({ color: 0xe7dec8, roughness: 0.6 });
    const faceMat = new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.4 });
    const rulerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, rulerH, 0.12),
      [sideMat, sideMat, sideMat, sideMat, faceMat, sideMat]
    );
    rulerMesh.position.set(-2.35, FLOOR_Y + rulerH / 2, 0);
    rulerMesh.castShadow = true;
    scene.add(rulerMesh);

    // Cones
    coneA = makeOpenCone(A_RADIUS, A_HEIGHT, 0x38bdf8, 0x0284c7);
    coneB = makeOpenCone(B_RADIUS, B_HEIGHT, 0xfbbf24, 0xd97706);
    scene.add(coneA);
    scene.add(coneB);

    // Horizontal alignment reference bar (translucent laser line showing release alignment!)
    const barGeo = new THREE.CylinderGeometry(0.02, 0.02, 4.5, 16);
    const barMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0xe11d48, emissiveIntensity: 0.25 });
    releaseBar = new THREE.Mesh(barGeo, barMat);
    releaseBar.rotation.z = Math.PI / 2;
    scene.add(releaseBar);

    // Translucent alignment ribbon plane for clarity
    tipPlaneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 0.03),
      new THREE.MeshBasicMaterial({ color: 0xe11d48, side: THREE.DoubleSide })
    );
    scene.add(tipPlaneMesh);

    // OrbitRig
    rig = createOrbitRig(renderer.domElement, camera, {
      theta: 0.34, phi: 1.38, dist: 9.2,
      target: new THREE.Vector3(-0.15, 0.15, 0),
      minDist: 4.5, maxDist: 15
    });

    updateConePositions();
  }

  function updateConePositions() {
    const p = getParams();
    const yStartA = FLOOR_Y + p.hA * SCALE;
    const yStartB = FLOOR_Y + p.hB * SCALE;
    const fallA = Math.min(p.hA, p.vA * state.simT);
    const fallB = Math.min(p.hB, p.vB * state.simT);

    coneA.position.set(-1.0, yStartA - fallA * SCALE, 0);
    coneB.position.set(1.0, yStartB - fallB * SCALE, 0);

    // Alignment bar shows where the alignment plane is at release!
    const refY = state.alignMode === "tip" ? yStartA : (yStartA + A_HEIGHT);
    releaseBar.position.set(-0.2, refY, 0.05);
    tipPlaneMesh.position.set(-0.2, refY, 0.05);
  }

  function projectToOverlay(vec3) {
    const v = vec3.clone().project(camera);
    const w = overlayEl.clientWidth || 720;
    const h = overlayEl.clientHeight || 465;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
  }

  function updatePins() {
    if (!overlayEl || !camera) return;
    const p = getParams();
    const tA = Math.min(state.simT, p.tEndA);
    const tB = Math.min(state.simT, p.tEndB);
    const doneA = state.simT >= p.tEndA - 0.001;
    const doneB = state.simT >= p.tEndB - 0.001;

    const pA = projectToOverlay(new THREE.Vector3(-1.0, coneA.position.y + A_HEIGHT + 0.38, 0));
    const pB = projectToOverlay(new THREE.Vector3(1.0, coneB.position.y + B_HEIGHT + 0.38, 0));
    const pRef = projectToOverlay(new THREE.Vector3(1.95, releaseBar.position.y, 0));

    const alignTxt = state.alignMode === "tip"
      ? "✅ 图乙：锥尖齐平（真实下落高度相同）"
      : "❌ 图丙：锥口齐平（B 锥尖更低，少落 " + (p.tipDiffM * 100).toFixed(0) + " cm！）";

    overlayEl.innerHTML = \`
      <div class="pin pin-blue" style="left:\${pA.x}px;top:\${Math.max(24, pA.y)}px;">A 大锥角 · \${tA.toFixed(2)}s \${doneA ? "🏁" : ""}</div>
      <div class="pin pin-amber" style="left:\${pB.x}px;top:\${Math.max(24, pB.y)}px;">B 小锥角 · \${tB.toFixed(2)}s \${doneB ? "🏁" : ""}</div>
      <div class="pin \${state.alignMode === "tip" ? "pin-dark" : "pin-red"}" style="left:50%;bottom:26px;top:auto;transform:translateX(-50%);">\${alignTxt}</div>
      <div class="pin pin-red" style="left:\${Math.min(overlayEl.clientWidth - 78, Math.max(78, pRef.x))}px;top:\${Math.max(46, pRef.y)}px;">释放基准线</div>
    \`;
  }

  function renderControls() {
    const p = getParams();
    const guessOn = window.LAB_V2 && window.LAB_V2.isGuessMode() && !state.revealed;
    const tA = Math.min(state.simT, p.tEndA);
    const tB = Math.min(state.simT, p.tEndB);

    ctrlEl.innerHTML = \`
      <div class="ctrl-block">
        <div class="ctrl-head"><span>1. 释放对齐方式（破 Q11(2) 乙/丙坑）</span></div>
        <div class="btn-row cols-2">
          <button class="chip-btn \${state.alignMode === "tip" ? "active" : ""}" id="s1-tip">✅ 锥尖对齐（图乙）</button>
          <button class="chip-btn danger \${state.alignMode === "rim" ? "active" : ""}" id="s1-rim">❌ 锥口对齐（图丙）</button>
        </div>
        <div class="mini-tip">提示：落地瞬间是<strong>红色锥尖</strong>先碰地，所以必须量“锥尖到地面”的高度！</div>
      </div>

      <div class="ctrl-block">
        <div class="ctrl-head"><span>2. 释放高度 h</span><span class="val-blue">\${state.heightM.toFixed(2)} m</span></div>
        <input type="range" id="s1-h" min="0.80" max="2.00" step="0.10" value="\${state.heightM}">
        <div class="btn-row cols-3" style="margin-top:6px;">
          <button class="action-btn" id="s1-drop">\${state.running ? "⏸ 暂停" : "▶ 同时释放"}</button>
          <button class="chip-btn \${state.speedScale < 1 ? "warn active" : ""}" id="s1-slow">🐢 0.4× 慢放</button>
          <button class="chip-btn" id="s1-reset">↺ 重置</button>
        </div>
      </div>

      <div class="ctrl-block">
        <div class="ctrl-head"><span>3. 3D 观察机位（也可单指旋转）</span></div>
        <div class="btn-row cols-3">
          <button class="chip-btn \${state.preset === "iso" ? "active" : ""}" id="s1-v-iso">3D 斜视</button>
          <button class="chip-btn \${state.preset === "front" ? "active" : ""}" id="s1-v-front">正视标尺</button>
          <button class="chip-btn \${state.preset === "floor" ? "active" : ""}" id="s1-v-floor">低位看触地</button>
        </div>
      </div>

      <div class="answer-card \${guessOn ? "veiled" : ""}">
        \${guessOn ? \`
          <div class="veil-cover">
            <div class="veil-title">🤔 先猜后验：测速度应选纸锥 A 还是 B？</div>
            <div class="veil-sub">先问金琦：① 释放时对齐锥尖还是锥口？② 选 A 还是 B 测时间误差更小？③ 直接用这两只纸锥研究“锥角影响快慢”有什么漏洞？</div>
            <button class="reveal-btn" id="s1-reveal">揭晓结论与公式</button>
          </div>
        \` : \`
          <div class="formula-line">
            A（大锥角）：h=\${p.hA.toFixed(2)}m, t=\${tA.toFixed(2)}s → v≈0.75 m/s <span class="tag-ok">慢·好计时</span><br>
            B（小锥角）：h=\${p.hB.toFixed(2)}m, t=\${tB.toFixed(2)}s → v≈1.50 m/s <span class="tag-bad">快·误差大</span>
          </div>
          <div class="explain-txt">
            <strong>① 释放对齐：</strong>必须<strong>锥尖齐平（图乙）</strong>，因为着地是锥尖先碰地！<br>
            <strong>② 减小测时误差：</strong>选<strong>大锥角 A</strong>（空气阻力大、下落慢、时间长）+ 适当增大释放高度。<br>
            <strong>③ 终极暗牌（Q11(4)）：</strong>剪去的扇形大小不同 → <strong>两纸锥质量不同</strong>，未控制变量！
          </div>
          <div class="slogan-box">💡 锥尖对齐看触地 · 大角慢落减误差 · 剪去不等质量变</div>
        \`}
      </div>
    \`;

    document.getElementById("s1-tip").onclick = () => { state.alignMode = "tip"; state.running = false; state.simT = 0; updateConePositions(); renderControls(); };
    document.getElementById("s1-rim").onclick = () => { state.alignMode = "rim"; state.running = false; state.simT = 0; updateConePositions(); renderControls(); };
    document.getElementById("s1-h").oninput = (e) => { state.heightM = parseFloat(e.target.value); state.running = false; state.simT = 0; updateConePositions(); renderControls(); };
    document.getElementById("s1-drop").onclick = () => {
      const p2 = getParams();
      if (!state.running && state.simT >= Math.max(p2.tEndA, p2.tEndB) - 0.01) state.simT = 0;
      state.running = !state.running;
      lastTs = performance.now();
      renderControls();
    };
    document.getElementById("s1-slow").onclick = () => { state.speedScale = state.speedScale < 1 ? 1.0 : 0.4; renderControls(); };
    document.getElementById("s1-reset").onclick = () => { state.running = false; state.simT = 0; updateConePositions(); renderControls(); };
    document.getElementById("s1-v-iso").onclick = () => { state.preset = "iso"; rig.flyTo(0.34, 1.38, 9.2, new THREE.Vector3(-0.15, 0.15, 0)); renderControls(); };
    document.getElementById("s1-v-front").onclick = () => { state.preset = "front"; rig.flyTo(0.0, 1.57, 8.8, new THREE.Vector3(-0.35, 0.05, 0)); renderControls(); };
    document.getElementById("s1-v-floor").onclick = () => { state.preset = "floor"; rig.flyTo(0.18, 1.48, 6.2, new THREE.Vector3(0.0, -1.55, 0)); renderControls(); };
    const rev = document.getElementById("s1-reveal");
    if (rev) rev.onclick = () => { state.revealed = true; renderControls(); };
  }

  function tick(ts) {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    if (state.running) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000) * state.speedScale;
      lastTs = ts;
      const p = getParams();
      state.simT += dt;
      const maxT = Math.max(p.tEndA, p.tEndB);
      if (state.simT >= maxT) {
        state.simT = maxT;
        state.running = false;
        renderControls();
      }
      updateConePositions();
    } else {
      lastTs = ts;
    }
    rig.update();
    renderer.render(scene, camera);
    updatePins();
  }

  return {
    mount(stageCard, ctrlCard) {
      disposed = false;
      ctrlEl = ctrlCard;
      stageCard.innerHTML = \`
        <div class="stage-topbar">
          <span class="pill-tag tag-3d">真 3D 实验室 · 单指旋转 / 双指缩放</span>
          <span class="stage-sub">原书活动 5.2/5.3 · Q11 纸锥释放对齐与测速误差</span>
        </div>
        <div class="canvas-wrap-3d" id="s1-3d"></div>
        <div class="pin-layer" id="s1-pins"></div>
      \`;
      stageEl = document.getElementById("s1-3d");
      overlayEl = document.getElementById("s1-pins");
      buildScene();
      renderControls();
      lastTs = performance.now();
      tick(lastTs);
    },
    unmount() {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (renderer) renderer.dispose();
    },
    setState(patch) { Object.assign(state, patch); updateConePositions(); renderControls(); },
    onResize() {
      if (!renderer || !stageEl) return;
      const w = stageEl.clientWidth || 720, h = stageEl.clientHeight || 465;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
  };
})();
`;
