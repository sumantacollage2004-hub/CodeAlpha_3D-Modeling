/**
 * PISTON ENGINE — 3D MODEL VIEWER
 * Three.js r128 | PBR Materials | Custom Geometry
 */

(function () {
  'use strict';

  /* ─── State ──────────────────────────────────────────────── */
  let scene, camera, renderer, clock;
  let pistonGroup, crankGroup, rodGroup, cylinderGroup, ringsGroup;
  let ambientLight, dirLight1, dirLight2, rimLight;
  let isAnimating   = false;
  let isWireframe   = false;
  let isExploded    = false;
  let explodeT      = 0;
  let crankAngle    = 0;
  let frameCount    = 0;
  let fpsTime       = performance.now();
  let currentTheme  = 'steel';
  let orbitActive   = false;
  let orbitStart    = { x: 0, y: 0 };
  let orbitRot      = { x: 0.4, y: 0.5 };
  let panActive     = false;
  let panStart      = { x: 0, y: 0 };
  let panOffset     = new THREE.Vector3();
  let zoomDist      = 6;
  let fov           = 45;
  let targetRot     = { x: 0.4, y: 0.5 };
  let allMeshes     = [];
  let highlightPart = null;

  const THEMES = {
    steel:  { color: 0x8fa0b0, roughness: 0.35, metalness: 0.85 },
    copper: { color: 0xb87333, roughness: 0.40, metalness: 0.90 },
    carbon: { color: 0x2a2a2a, roughness: 0.20, metalness: 0.95 },
    chrome: { color: 0xd4d8e0, roughness: 0.10, metalness: 1.00 },
    gold:   { color: 0xcfb53b, roughness: 0.30, metalness: 0.95 },
  };

  /* ─── Loader ─────────────────────────────────────────────── */
  const loaderEl  = document.getElementById('loader');
  const loaderBar = document.getElementById('loaderBar');
  const loaderTxt = document.getElementById('loaderText');

  function setLoader(pct, txt) {
    loaderBar.style.width = pct + '%';
    loaderTxt.textContent = txt;
  }

  /* ─── Init ───────────────────────────────────────────────── */
  function init() {
    setLoader(10, 'CREATING SCENE…');

    /* Scene */
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0d10);
    scene.fog = new THREE.FogExp2(0x0b0d10, 0.045);

    clock = new THREE.Clock();

    /* Renderer */
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
    renderer.outputEncoding    = THREE.sRGBEncoding;
    renderer.toneMapping       = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.4;
    document.getElementById('canvas-container').appendChild(renderer.domElement);

    setLoader(25, 'SETTING UP CAMERA…');

    /* Camera */
    camera = new THREE.PerspectiveCamera(fov, window.innerWidth / window.innerHeight, 0.05, 100);
    updateCamera();

    /* Crosshair */
    const ch = document.createElement('div');
    ch.id = 'crosshair';
    document.querySelector('.hud-overlay').appendChild(ch);

    setLoader(40, 'BUILDING GEOMETRY…');

    /* Lighting */
    buildLighting();

    setLoader(55, 'ASSEMBLING PARTS…');

    /* Ground grid */
    buildGrid();

    /* Engine parts */
    buildCylinder();
    buildPiston();
    buildRings();
    buildWristPin();
    buildConnectingRod();
    buildCrankshaft();
    buildBolts();

    setLoader(75, 'APPLYING MATERIALS…');

    /* Count polys */
    let totalTri = 0;
    scene.traverse(obj => {
      if (obj.isMesh && obj.geometry) {
        const idx = obj.geometry.index;
        totalTri += idx ? idx.count / 3 : obj.geometry.attributes.position.count / 3;
      }
    });
    document.getElementById('polyCount').textContent = Math.round(totalTri).toLocaleString();

    setLoader(90, 'INITIALISING EVENTS…');

    /* Events */
    bindEvents();

    setLoader(100, 'READY');

    setTimeout(() => {
      loaderEl.classList.add('hidden');
      animate();
    }, 500);
  }

  /* ─── Lighting ───────────────────────────────────────────── */
  function buildLighting() {
    ambientLight = new THREE.AmbientLight(0x2a3550, 1.2);
    scene.add(ambientLight);

    dirLight1 = new THREE.DirectionalLight(0xfff0e0, 1.8);
    dirLight1.position.set(5, 8, 4);
    dirLight1.castShadow = true;
    dirLight1.shadow.mapSize.set(2048, 2048);
    dirLight1.shadow.camera.near = 0.5;
    dirLight1.shadow.camera.far  = 30;
    dirLight1.shadow.camera.left = dirLight1.shadow.camera.bottom = -8;
    dirLight1.shadow.camera.right = dirLight1.shadow.camera.top   = 8;
    dirLight1.shadow.bias = -0.001;
    scene.add(dirLight1);

    dirLight2 = new THREE.DirectionalLight(0x5080ff, 0.6);
    dirLight2.position.set(-4, 2, -3);
    scene.add(dirLight2);

    rimLight = new THREE.PointLight(0x3af0c8, 1.0, 12);
    rimLight.position.set(-3, 1, 3);
    scene.add(rimLight);

    /* Subtle fill from below */
    const fillLight = new THREE.PointLight(0x1a2a40, 0.8, 10);
    fillLight.position.set(0, -3, 0);
    scene.add(fillLight);
  }

  /* ─── Grid ───────────────────────────────────────────────── */
  function buildGrid() {
    const size = 20, divs = 40;
    const grid = new THREE.GridHelper(size, divs, 0x1a2a3a, 0x111820);
    grid.position.y = -2.8;
    scene.add(grid);

    /* Reflection plane */
    const planeGeo = new THREE.PlaneGeometry(20, 20);
    const planeMat = new THREE.MeshStandardMaterial({
      color: 0x0d1520, roughness: 0.85, metalness: 0.1,
      transparent: true, opacity: 0.7
    });
    const plane = new THREE.Mesh(planeGeo, planeMat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -2.82;
    plane.receiveShadow = true;
    scene.add(plane);
  }

  /* ─── Materials ──────────────────────────────────────────── */
  function makeMat(opts) {
    return new THREE.MeshStandardMaterial({
      color:     opts.color     ?? 0x8fa0b0,
      roughness: opts.roughness ?? 0.4,
      metalness: opts.metalness ?? 0.8,
      envMapIntensity: 1.2,
    });
  }

  /* ─── Cylinder ───────────────────────────────────────────── */
  function buildCylinder() {
    cylinderGroup = new THREE.Group();
    cylinderGroup.userData.basePosY = 0;

    /* Outer wall */
    const wallOuter = new THREE.CylinderGeometry(0.80, 0.85, 3.6, 48, 1, false);
    const wallInner = new THREE.CylinderGeometry(0.62, 0.62, 3.7, 48, 1, true);

    const wallMat = makeMat({ color: 0x5a6a7a, roughness: 0.55, metalness: 0.7 });
    const wallMesh = new THREE.Mesh(wallOuter, wallMat);
    wallMesh.castShadow = wallMesh.receiveShadow = true;
    cylinderGroup.add(wallMesh);

    /* Bore liner (inner visible surface) */
    const boreGeo  = new THREE.CylinderGeometry(0.63, 0.63, 3.6, 48, 1, true);
    const boreMat  = makeMat({ color: 0x3a4a5a, roughness: 0.15, metalness: 0.95 });
    const boreMesh = new THREE.Mesh(boreGeo, boreMat);
    cylinderGroup.add(boreMesh);

    /* Cooling fins (8 fins) */
    const finMat = makeMat({ color: 0x4a5a6a, roughness: 0.6, metalness: 0.65 });
    for (let i = 0; i < 8; i++) {
      const finGeo  = new THREE.CylinderGeometry(0.98 - i * 0.01, 0.98 - i * 0.01, 0.08, 48);
      const finMesh = new THREE.Mesh(finGeo, finMat);
      finMesh.position.y = -1.6 + i * 0.42;
      finMesh.castShadow = true;
      cylinderGroup.add(finMesh);
    }

    /* Head / top cap */
    const headGeo  = new THREE.CylinderGeometry(0.85, 0.85, 0.3, 48);
    const headMat  = makeMat({ color: 0x485868, roughness: 0.45, metalness: 0.8 });
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.position.y = 1.95;
    headMesh.castShadow = true;
    cylinderGroup.add(headMesh);

    /* Spark plug boss */
    const spGeo  = new THREE.CylinderGeometry(0.12, 0.12, 0.35, 16);
    const spMesh = new THREE.Mesh(spGeo, makeMat({ color: 0x8aa0b8, roughness: 0.3, metalness: 0.9 }));
    spMesh.position.set(0.55, 2.1, 0);
    spMesh.rotation.z = Math.PI / 4;
    cylinderGroup.add(spMesh);

    allMeshes.push(wallMesh, boreMesh, headMesh, spMesh);
    scene.add(cylinderGroup);
  }

  /* ─── Piston ─────────────────────────────────────────────── */
  function buildPiston() {
    pistonGroup = new THREE.Group();
    pistonGroup.userData.basePosY = 0;

    const mat = makeMat({ color: 0x9ab0c8, roughness: 0.3, metalness: 0.85 });

    /* Body */
    const bodyGeo  = new THREE.CylinderGeometry(0.60, 0.60, 0.85, 48);
    const bodyMesh = new THREE.Mesh(bodyGeo, mat);
    bodyMesh.castShadow = true;
    pistonGroup.add(bodyMesh);

    /* Crown (slightly domed) */
    const crownGeo  = new THREE.SphereGeometry(0.61, 48, 12, 0, Math.PI * 2, 0, 0.18);
    const crownMesh = new THREE.Mesh(crownGeo, makeMat({ color: 0xb0c4d8, roughness: 0.2, metalness: 0.9 }));
    crownMesh.position.y = 0.42;
    pistonGroup.add(crownMesh);

    /* Ring grooves (visual indents) */
    const grooveMat = makeMat({ color: 0x2a3540, roughness: 0.8, metalness: 0.3 });
    [-0.10, 0.18, 0.38].forEach(y => {
      const gGeo  = new THREE.CylinderGeometry(0.59, 0.59, 0.045, 48);
      const gMesh = new THREE.Mesh(gGeo, grooveMat);
      gMesh.position.y = y;
      pistonGroup.add(gMesh);
    });

    /* Skirt cutouts (side pin bosses) */
    const bossMat = makeMat({ color: 0x7a8a9a, roughness: 0.4, metalness: 0.8 });
    [-1, 1].forEach(side => {
      const bossGeo  = new THREE.CylinderGeometry(0.14, 0.14, 0.8, 24);
      const bossMesh = new THREE.Mesh(bossGeo, bossMat);
      bossMesh.rotation.z = Math.PI / 2;
      bossMesh.position.set(side * 0.46, -0.1, 0);
      pistonGroup.add(bossMesh);
    });

    pistonGroup.position.y = 0.8;
    allMeshes.push(bodyMesh, crownMesh);
    scene.add(pistonGroup);
  }

  /* ─── Rings ──────────────────────────────────────────────── */
  function buildRings() {
    ringsGroup = new THREE.Group();

    const ringMat = makeMat({ color: 0x303840, roughness: 0.5, metalness: 0.7 });
    const gapMat  = makeMat({ color: 0x1a2228, roughness: 0.9, metalness: 0.1 });

    [-0.10, 0.18, 0.38].forEach((y, i) => {
      /* Ring torus */
      const rGeo  = new THREE.TorusGeometry(0.612, 0.018, 12, 96);
      const rMesh = new THREE.Mesh(rGeo, ringMat);
      rMesh.rotation.x = Math.PI / 2;
      rMesh.position.y = y + 0.8;

      /* End-gap: tiny box cutting the torus */
      const gapGeo  = new THREE.BoxGeometry(0.06, 0.05, 0.06);
      const gapMesh = new THREE.Mesh(gapGeo, gapMat);
      gapMesh.position.set(0.612, y + 0.8, 0);
      gapMesh.rotation.y = i * (Math.PI / 6);

      allMeshes.push(rMesh);
      ringsGroup.add(rMesh, gapMesh);
    });

    scene.add(ringsGroup);
  }

  /* ─── Wrist Pin ──────────────────────────────────────────── */
  function buildWristPin() {
    const pinGeo  = new THREE.CylinderGeometry(0.09, 0.09, 1.1, 24);
    const pinMat  = makeMat({ color: 0xd0d8e0, roughness: 0.15, metalness: 1.0 });
    const pinMesh = new THREE.Mesh(pinGeo, pinMat);
    pinMesh.rotation.z = Math.PI / 2;
    pinMesh.position.y = 0.7;
    pinMesh.castShadow = true;
    allMeshes.push(pinMesh);
    scene.add(pinMesh);
  }

  /* ─── Connecting Rod ─────────────────────────────────────── */
  function buildConnectingRod() {
    rodGroup = new THREE.Group();
    rodGroup.userData.basePosY = 0;

    const rodMat = makeMat({ color: 0x6a7a8a, roughness: 0.4, metalness: 0.88 });

    /* Shank (I-beam cross-section approximated) */
    const shankGeo  = new THREE.BoxGeometry(0.12, 1.8, 0.32);
    const shankMesh = new THREE.Mesh(shankGeo, rodMat);
    shankMesh.position.y = -0.3;
    rodGroup.add(shankMesh);

    /* Flanges */
    const fGeo = new THREE.BoxGeometry(0.28, 1.8, 0.06);
    [-0.13, 0.13].forEach(x => {
      const fMesh = new THREE.Mesh(fGeo, rodMat);
      fMesh.position.set(x, -0.3, 0);
      rodGroup.add(fMesh);
    });

    /* Small end (wrist pin eye) */
    const smallEndGeo  = new THREE.TorusGeometry(0.22, 0.065, 16, 32);
    const smallEndMesh = new THREE.Mesh(smallEndGeo, rodMat);
    smallEndMesh.rotation.x = Math.PI / 2;
    smallEndMesh.position.y = 0.68;
    rodGroup.add(smallEndMesh);

    /* Big end (crank pin eye) */
    const bigEndGeo  = new THREE.TorusGeometry(0.30, 0.09, 16, 32);
    const bigEndMesh = new THREE.Mesh(bigEndGeo, rodMat);
    bigEndGeo.rotateX(Math.PI / 2);
    bigEndMesh.position.y = -1.38;
    rodGroup.add(bigEndMesh);

    /* Rod bolts */
    const boltMat = makeMat({ color: 0xc0c8d0, roughness: 0.2, metalness: 0.95 });
    [-0.22, 0.22].forEach(x => {
      const bGeo  = new THREE.CylinderGeometry(0.04, 0.04, 0.45, 12);
      const bMesh = new THREE.Mesh(bGeo, boltMat);
      bMesh.position.set(x, -1.38, 0);
      rodGroup.add(bMesh);
    });

    rodGroup.position.y = -0.3;
    allMeshes.push(shankMesh, smallEndMesh, bigEndMesh);
    scene.add(rodGroup);
  }

  /* ─── Crankshaft ─────────────────────────────────────────── */
  function buildCrankshaft() {
    crankGroup = new THREE.Group();
    crankGroup.userData.basePosY = 0;

    const crankMat = makeMat({ color: 0x4a5a6a, roughness: 0.38, metalness: 0.9 });
    const journalMat = makeMat({ color: 0x7a8a9a, roughness: 0.15, metalness: 0.98 });

    /* Main journal */
    const mainJGeo  = new THREE.CylinderGeometry(0.22, 0.22, 2.2, 32);
    const mainJMesh = new THREE.Mesh(mainJGeo, journalMat);
    mainJMesh.rotation.z = Math.PI / 2;
    crankGroup.add(mainJMesh);

    /* Crank throw webs */
    const webGeo = new THREE.BoxGeometry(0.18, 0.55, 0.45);
    [[-0.5, 0], [0.5, 0]].forEach(([x]) => {
      const wMesh = new THREE.Mesh(webGeo, crankMat);
      wMesh.position.set(x, -0.28, 0);
      crankGroup.add(wMesh);
    });

    /* Crank pin */
    const cpGeo  = new THREE.CylinderGeometry(0.16, 0.16, 0.90, 32);
    const cpMesh = new THREE.Mesh(cpGeo, journalMat);
    cpMesh.rotation.z = Math.PI / 2;
    cpMesh.position.y = -0.56;
    crankGroup.add(cpMesh);

    /* Counterweights */
    const cwMat = makeMat({ color: 0x3a4a58, roughness: 0.55, metalness: 0.8 });
    [[-0.5, 0.3], [0.5, 0.3]].forEach(([x, y]) => {
      const cwGeo  = new THREE.CylinderGeometry(0.38, 0.38, 0.4, 12, 1, false, 0, Math.PI);
      const cwMesh = new THREE.Mesh(cwGeo, cwMat);
      cwMesh.position.set(x, y, 0);
      cwMesh.rotation.z = Math.PI / 2;
      crankGroup.add(cwMesh);
    });

    crankGroup.position.y = -2.15;
    allMeshes.push(mainJMesh, cpMesh);
    scene.add(crankGroup);
  }

  /* ─── Bolts ──────────────────────────────────────────────── */
  function buildBolts() {
    const boltMat  = makeMat({ color: 0xb0b8c0, roughness: 0.2, metalness: 0.95 });
    const headMat  = makeMat({ color: 0x9aa5b0, roughness: 0.3, metalness: 0.9 });
    const positions = [
      [0.75, 1.92,  0.45], [-0.75, 1.92,  0.45],
      [0.75, 1.92, -0.45], [-0.75, 1.92, -0.45],
    ];
    positions.forEach(([x, y, z]) => {
      const shaftGeo  = new THREE.CylinderGeometry(0.04, 0.04, 0.5, 10);
      const shaftMesh = new THREE.Mesh(shaftGeo, boltMat);
      shaftMesh.position.set(x, y, z);

      const hexGeo  = new THREE.CylinderGeometry(0.07, 0.07, 0.08, 6);
      const hexMesh = new THREE.Mesh(hexGeo, headMat);
      hexMesh.position.set(x, y + 0.29, z);

      allMeshes.push(shaftMesh, hexMesh);
      scene.add(shaftMesh, hexMesh);
    });
  }

  /* ─── Camera update ──────────────────────────────────────── */
  function updateCamera() {
    const r = zoomDist;
    const x = r * Math.sin(orbitRot.y) * Math.cos(orbitRot.x);
    const y = r * Math.sin(orbitRot.x);
    const z = r * Math.cos(orbitRot.y) * Math.cos(orbitRot.x);
    camera.position.set(x + panOffset.x, y + panOffset.y, z + panOffset.z);
    camera.lookAt(panOffset.x, panOffset.y, panOffset.z);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  /* ─── Animation / Physics ────────────────────────────────── */
  function updatePistonKinematics(dt) {
    if (!isAnimating) return;

    crankAngle += dt * 3.5; // rad/s → ~33 rpm
    if (crankAngle > Math.PI * 2) crankAngle -= Math.PI * 2;

    const R = 0.56;   // crank radius
    const L = 1.75;   // rod length
    const sinA = Math.sin(crankAngle);
    const cosA = Math.cos(crankAngle);
    const ratio = R / L;

    // Slider-crank: piston displacement (approx)
    const pistonY = R * cosA + Math.sqrt(L * L - R * R * sinA * sinA);
    const pistonBase = -0.1;

    pistonGroup.position.y = pistonBase + pistonY;
    ringsGroup.position.y  = pistonBase + pistonY - 0.8 + 0.8; // keep with piston

    // Rod angle
    const rodAngle = Math.asin((R * sinA) / L);
    rodGroup.position.y = pistonBase + pistonY - 0.68 - (L * Math.cos(rodAngle) / 2) + 0.38;
    rodGroup.rotation.z = rodAngle;

    // Crank rotation
    crankGroup.rotation.z = -crankAngle;

    // Telemetry
    const deg = Math.round((crankAngle * 180 / Math.PI) % 360);
    document.getElementById('crankAngle').textContent = String(deg).padStart(3, '0') + '°';
    const normalized = pistonY / (R + L);
    const pos = normalized > 0.9 ? 'TDC' : normalized < 0.1 ? 'BDC' : (normalized * 100).toFixed(0) + '%';
    document.getElementById('pistonPos').textContent = pos;
  }

  /* ─── Explode ────────────────────────────────────────────── */
  const EXPLODE_TARGETS = () => ({
    cylinder: cylinderGroup,
    piston:   pistonGroup,
    rod:      rodGroup,
    crank:    crankGroup,
  });

  function updateExplode(dt) {
    if (isExploded)  explodeT = Math.min(1, explodeT + dt * 1.5);
    else             explodeT = Math.max(0, explodeT - dt * 1.5);

    const t = smoothstep(0, 1, explodeT);
    cylinderGroup.position.y = t * 1.8;
    pistonGroup.position.y   = 0.8 + t * 0.9;
    ringsGroup.position.y    = 0 + t * 0.9;
    rodGroup.position.y      = -0.3 - t * 0.7;
    crankGroup.position.y    = -2.15 - t * 1.2;
  }

  function smoothstep(min, max, x) {
    x = Math.max(0, Math.min(1, (x - min) / (max - min)));
    return x * x * (3 - 2 * x);
  }

  /* ─── Apply Material Theme ───────────────────────────────── */
  function applyTheme(theme) {
    currentTheme = theme;
    const cfg = THEMES[theme];
    allMeshes.forEach(mesh => {
      if (mesh.material) {
        mesh.material.color.setHex(cfg.color);
        mesh.material.roughness = cfg.roughness;
        mesh.material.metalness = cfg.metalness;
        mesh.material.needsUpdate = true;
      }
    });
    document.getElementById('renderMode').textContent = theme.toUpperCase() + ' PBR';
  }

  /* ─── Render loop ────────────────────────────────────────── */
  function animate() {
    requestAnimationFrame(animate);

    const dt    = clock.getDelta();
    const elapsed = clock.getElapsedTime();

    /* Smooth orbit */
    orbitRot.x += (targetRot.x - orbitRot.x) * 0.08;
    orbitRot.y += (targetRot.y - orbitRot.y) * 0.08;
    updateCamera();

    /* Auto-rotate when idle */
    if (!orbitActive && !panActive) {
      targetRot.y += dt * 0.15;
    }

    /* Rim light orbit */
    rimLight.position.x = Math.sin(elapsed * 0.4) * 3;
    rimLight.position.z = Math.cos(elapsed * 0.4) * 3;

    updatePistonKinematics(dt);
    if (!isAnimating) updateExplode(dt);
    else { explodeT = 0; }

    renderer.render(scene, camera);

    /* FPS */
    frameCount++;
    const now = performance.now();
    if (now - fpsTime > 1000) {
      document.getElementById('fpsCounter').textContent = Math.round(frameCount * 1000 / (now - fpsTime));
      frameCount = 0;
      fpsTime = now;
    }
  }

  /* ─── Events ─────────────────────────────────────────────── */
  function bindEvents() {

    /* Resize */
    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    /* Mouse orbit */
    const canvas = renderer.domElement;
    canvas.addEventListener('mousedown', e => {
      if (e.button === 0) {
        orbitActive = true;
        orbitStart = { x: e.clientX, y: e.clientY };
      } else if (e.button === 2) {
        panActive = true;
        panStart = { x: e.clientX, y: e.clientY };
      }
    });
    window.addEventListener('mouseup', () => { orbitActive = false; panActive = false; });
    window.addEventListener('mousemove', e => {
      if (orbitActive) {
        const dx = (e.clientX - orbitStart.x) * 0.005;
        const dy = (e.clientY - orbitStart.y) * 0.005;
        targetRot.y += dx;
        targetRot.x += dy;
        targetRot.x = Math.max(-1.2, Math.min(1.2, targetRot.x));
        orbitStart = { x: e.clientX, y: e.clientY };
      }
      if (panActive) {
        const dx = (e.clientX - panStart.x) * 0.005;
        const dy = (e.clientY - panStart.y) * 0.005;
        panOffset.x -= dx;
        panOffset.y += dy;
        panStart = { x: e.clientX, y: e.clientY };
      }
    });

    /* Touch orbit */
    let lastTouch = null;
    canvas.addEventListener('touchstart', e => {
      if (e.touches.length === 1) {
        orbitActive = true;
        orbitStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        lastTouch = orbitStart;
      }
    });
    canvas.addEventListener('touchend', () => { orbitActive = false; });
    canvas.addEventListener('touchmove', e => {
      if (orbitActive && e.touches.length === 1) {
        const dx = (e.touches[0].clientX - orbitStart.x) * 0.005;
        const dy = (e.touches[0].clientY - orbitStart.y) * 0.005;
        targetRot.y += dx;
        targetRot.x += dy;
        targetRot.x = Math.max(-1.2, Math.min(1.2, targetRot.x));
        orbitStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    });

    /* Zoom */
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      zoomDist = Math.max(2, Math.min(18, zoomDist + e.deltaY * 0.01));
    }, { passive: false });

    /* Context menu */
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    /* Buttons */
    document.getElementById('btnAnimate').addEventListener('click', () => {
      isAnimating = !isAnimating;
      document.getElementById('btnAnimate').classList.toggle('active-btn', isAnimating);
      document.getElementById('btnAnimate').textContent = isAnimating ? 'STOP' : 'ANIMATE';
    });

    document.getElementById('btnWireframe').addEventListener('click', () => {
      isWireframe = !isWireframe;
      document.getElementById('btnWireframe').classList.toggle('active-btn', isWireframe);
      scene.traverse(obj => {
        if (obj.isMesh) obj.material.wireframe = isWireframe;
      });
      document.getElementById('renderMode').textContent = isWireframe ? 'WIREFRAME' : currentTheme.toUpperCase() + ' PBR';
    });

    document.getElementById('btnExplode').addEventListener('click', () => {
      if (isAnimating) {
        isAnimating = false;
        document.getElementById('btnAnimate').classList.remove('active-btn');
        document.getElementById('btnAnimate').textContent = 'ANIMATE';
      }
      isExploded = !isExploded;
      document.getElementById('btnExplode').classList.toggle('active-btn', isExploded);
    });

    document.getElementById('btnReset').addEventListener('click', () => {
      targetRot = { x: 0.4, y: 0.5 };
      panOffset.set(0, 0, 0);
      zoomDist = 6;
      fov = 45;
      document.getElementById('fovSlider').value = 45;
      document.getElementById('fovVal').textContent = '45°';
    });

    /* Light slider */
    document.getElementById('lightSlider').addEventListener('input', function () {
      const v = parseFloat(this.value);
      document.getElementById('lightVal').textContent = v.toFixed(1);
      dirLight1.intensity = v * 1.2;
      dirLight2.intensity = v * 0.4;
      ambientLight.intensity = v * 0.8;
    });

    /* Env rotation slider */
    document.getElementById('envSlider').addEventListener('input', function () {
      const deg = parseInt(this.value);
      document.getElementById('envVal').textContent = deg + '°';
      dirLight1.position.x = Math.sin(deg * Math.PI / 180) * 5;
      dirLight1.position.z = Math.cos(deg * Math.PI / 180) * 4;
    });

    /* FOV slider */
    document.getElementById('fovSlider').addEventListener('input', function () {
      fov = parseInt(this.value);
      document.getElementById('fovVal').textContent = fov + '°';
    });

    /* Material swatches */
    document.querySelectorAll('.swatch').forEach(s => {
      s.addEventListener('click', function () {
        document.querySelectorAll('.swatch').forEach(x => x.classList.remove('active'));
        this.classList.add('active');
        applyTheme(this.dataset.theme);
      });
    });

    /* Component list highlight */
    document.querySelectorAll('.comp-item').forEach(item => {
      item.addEventListener('click', function () {
        document.querySelectorAll('.comp-item').forEach(x => x.classList.remove('active'));
        this.classList.add('active');
      });
    });
  }

  /* ─── Bootstrap ──────────────────────────────────────────── */
  window.addEventListener('DOMContentLoaded', () => {
    /* Fake loading progress */
    let progress = 0;
    const steps = [
      [500,  'INITIALISING RENDERER…', 10],
      [800,  'COMPILING SHADERS…',     30],
      [1100, 'BUILDING GEOMETRY…',     55],
      [1400, 'ASSEMBLING PARTS…',      75],
      [1700, 'APPLYING MATERIALS…',    90],
    ];
    steps.forEach(([delay, msg, pct]) => {
      setTimeout(() => setLoader(pct, msg), delay);
    });
    setTimeout(init, 1800);
  });

})();
