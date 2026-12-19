class CineverseAuditorium3D {
  constructor(container, { onSeatClick, onSeatHover, onSnackStandClick }) {
    this.container = container;
    this.onSeatClick = onSeatClick;
    this.onSeatHover = onSeatHover;
    this.onSnackStandClick = onSnackStandClick;
    this.seatGroups = new Map(); // seatId -> { group, cushion, backrest, ring, seatData, baseY, tapTime }
    this.selectableMeshes = [];
    this.snackMeshes = [];
    this.heatmapMode = false;
    this.hoveredSeatId = null;
    this.povMode = false;
    this.webglSupported = this.checkWebGL();
    this.layout = null;
    this.cameraAnim = null;
    this.tourWaypoints = null;
    this.tourIndex = 0;
    this.lightsTarget = 1.0; // 1.0 = ON, 0.0 = dimmed
    this.lightsLevel = 1.0;
    this.posterMeshes = [];
    this.ceilingBulbs = [];
    this.stageGlowMat = null;
    this.clock = new THREE.Clock();

    if (this.webglSupported) {
      this.initThree();
    }
  }

  checkWebGL() {
    try {
      const canvas = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
    } catch {
      return false;
    }
  }

  initThree() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 560;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040608);
    this.scene.fog = new THREE.FogExp2(0x040608, 0.0085);

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.1, 450);
    this.camera.position.set(0, 9.5, 24);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = false;
    this.trailerActive = false;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // CSS3DRenderer for projecting live trailer directly onto the 3D cinema screen
    this.cssScene = new THREE.Scene();
    this.cssRenderer = new THREE.CSS3DRenderer();
    this.cssRenderer.setSize(w, h);
    this.cssRenderer.domElement.style.position = 'absolute';
    this.cssRenderer.domElement.style.top = '0';
    this.cssRenderer.domElement.style.left = '0';
    this.cssRenderer.domElement.style.pointerEvents = 'none';
    this.container.appendChild(this.cssRenderer.domElement);
    this.screenCssObject = null;

    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 1.94;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 95;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.panSpeed = 1.15;
    this.controls.zoomSpeed = 1.2;
    this.controls.rotateSpeed = 0.85;
    this.controls.target.set(0, 5.5, 4);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);

    // Status Materials (plush leather finish: subtle sheen, rich depth)
    this.materials = {
      AVAILABLE: new THREE.MeshStandardMaterial({ color: 0x0f766e, emissive: 0x042f2e, emissiveIntensity: 0.15, roughness: 0.32, metalness: 0.14 }),
      HELD_BY_ME: new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.18 }),
      HELD_BY_OTHER: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.12 }),
      BOOKED: new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0x450a0a, emissiveIntensity: 0.2, roughness: 0.38, metalness: 0.12 }),
      BLOCKED: new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.55 }),
      ARMREST: new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.35, metalness: 0.25 }),
      CENTER_PANEL: new THREE.MeshStandardMaterial({ color: 0x1a1414, roughness: 0.9 }),
      STEP_CARPET: new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.95 }),
      STEP_LIGHT: new THREE.MeshBasicMaterial({ color: 0xff2222 }),
      ACOUSTIC_RING: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65, metalness: 0.15 }),
      RING: new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    };

    // Plush Seat Geometries (cushion, recessed center panel, contoured backrest, headrest, armrests + cup holder)
    this.geometries = {
      cushion: new THREE.BoxGeometry(0.60, 0.18, 0.56),
      centerCushion: new THREE.BoxGeometry(0.36, 0.19, 0.44),
      backrest: new THREE.BoxGeometry(0.58, 0.72, 0.15),
      centerBack: new THREE.BoxGeometry(0.34, 0.52, 0.16),
      headrest: new THREE.BoxGeometry(0.46, 0.20, 0.14),
      armrest: new THREE.BoxGeometry(0.10, 0.24, 0.52),
      cupHolder: new THREE.CylinderGeometry(0.045, 0.045, 0.06, 12),
      ring: new THREE.RingGeometry(0.38, 0.46, 24)
    };

    this.setupLights();
    this.bindEvents();
    this.animate();
  }

  setupLights() {
    this.ambientLight = new THREE.AmbientLight(0xfef2f2, 0.75);
    this.scene.add(this.ambientLight);

    this.screenLight = new THREE.PointLight(0x10b981, 1.5, 36);
    this.screenLight.position.set(0, 4.0, 2.0);
    this.scene.add(this.screenLight);

    this.overheadLight = new THREE.DirectionalLight(0xfff1f2, 0.95);
    this.overheadLight.position.set(6, 18, 14);
    this.scene.add(this.overheadLight);

    this.rimLight = new THREE.PointLight(0xef4444, 1.35, 38);
    this.rimLight.position.set(0, 10, 18);
    this.scene.add(this.rimLight);
  }

  setLightsOn(isOn) {
    this.lightsTarget = isOn ? 1.0 : 0.0;
  }

  loadConcoursePosters(posterUrls) {
    if (!this.webglSupported || !posterUrls || !posterUrls.length || !this.posterMeshes.length) return;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    this.posterMeshes.forEach((mesh, idx) => {
      const url = posterUrls[idx % posterUrls.length];
      if (!url) return;
      loader.load(url, (tex) => {
        mesh.material = new THREE.MeshBasicMaterial({ map: tex });
        mesh.material.needsUpdate = true;
      }, undefined, () => {});
    });
  }

  createSelectedSeatBadge(code) {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(37,99,235,0.92)';
    ctx.beginPath(); ctx.roundRect(6, 6, 148, 52, 16); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#93c5fd'; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(code, 80, 34);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    sp.scale.set(0.68, 0.28, 1);
    return sp;
  }

  startAisleTour() {
    if (!this.webglSupported || !this.layout) return;
    this.povMode = false;
    this.controls.enabled = false;
    const b = this.hallBounds || { backWallZ: 28, midZ: 14, maxSeatY: 5.5, screenCenterY: 7.5 };
    this.tourWaypoints = [
      { pos: new THREE.Vector3(0, 3.0, b.backWallZ + 11), target: new THREE.Vector3(0, 2.2, b.backWallZ + 1.5) }, // Popcorn concourse
      { pos: new THREE.Vector3(-3.2, 2.6, b.backWallZ + 2.8), target: new THREE.Vector3(0, 2.8, b.backWallZ - 3.5) }, // Entry Gate
      { pos: new THREE.Vector3(0, b.maxSeatY + 2.2, b.backWallZ - 1.6), target: new THREE.Vector3(0, b.screenCenterY * 0.72, 0) }, // Top of aisle
      { pos: new THREE.Vector3(0, Math.max(3.6, b.maxSeatY * 0.54), b.midZ + 1.2), target: new THREE.Vector3(0, b.screenCenterY * 0.85, -0.35) } // Sweet-spot center seat
    ];
    this.tourIndex = 0;
    this.cameraAnim = {
      fromPos: this.camera.position.clone(),
      toPos: this.tourWaypoints[0].pos.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: this.tourWaypoints[0].target.clone(),
      progress: 0,
      speed: 0.72
    };
  }

  createRowLabelSprite(rowLabel) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(10, 15, 24, 0.92)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 100, 100, 22);
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 58px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rowLabel, 64, 66);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.72, 0.72, 1);
    return sprite;
  }

  buildAuditorium(layout) {
    this.layout = layout;
    if (!this.webglSupported) {
      this.renderFallback2D(layout);
      return;
    }

    if (this.auditoriumGroup) {
      this.scene.remove(this.auditoriumGroup);
    }
    this.auditoriumGroup = new THREE.Group();
    this.seatGroups.clear();
    this.selectableMeshes = [];

    // Compute exact world coordinates tightly fitted to the actual auditorium seating
    const xSpread = 1.18;
    const zSpread = 1.06;
    const seatZOffset = 3.2;
    this.xSpread = xSpread;
    this.zSpread = zSpread;
    this.seatZOffset = seatZOffset;

    let minSeatX = Infinity, maxSeatX = -Infinity;
    let minSeatZ = Infinity, maxSeatZ = -Infinity;
    let maxSeatY = 0;
    for (const s of layout.seats) {
      const wx = s.posX * xSpread;
      const wz = s.posZ * zSpread + seatZOffset;
      minSeatX = Math.min(minSeatX, wx);
      maxSeatX = Math.max(maxSeatX, wx);
      minSeatZ = Math.min(minSeatZ, wz);
      maxSeatZ = Math.max(maxSeatZ, wz);
      maxSeatY = Math.max(maxSeatY, s.posY);
    }
    if (!Number.isFinite(minSeatX)) {
      minSeatX = -7; maxSeatX = 7; minSeatZ = 8; maxSeatZ = 22; maxSeatY = 4;
    }

    const seatSpanX = maxSeatX - minSeatX;
    const seatMidZ = (minSeatZ + maxSeatZ) / 2;
    const hallWidth = Math.max(seatSpanX + 5.2, 18.5); // Tight realistic wall-to-wall cinema fit
    const backWallZ = maxSeatZ + 4.4;
    const totalDepth = backWallZ + 1.0;
    const imaxWidth = hallWidth - 1.4; // True wall-to-wall IMAX GT screen!
    const screenHeight = imaxWidth / 1.43; // Authentic towering 1.43:1 IMAX GT ratio
    const screenCenterY = (screenHeight / 2) + 0.85;
    const hallHeight = Math.max(screenHeight + 3.0, maxSeatY + 6.5);

    this.imaxWidth = imaxWidth;
    this.screenHeight = screenHeight;
    this.screenCenterY = screenCenterY;
    this.hallBounds = {
      hallWidth, hallHeight, backWallZ, totalDepth,
      minSeatX, maxSeatX, minSeatZ, maxSeatZ, maxSeatY, midZ: seatMidZ, screenCenterY
    };

    // 1. Main Auditorium Floor (tight wall-to-wall dark carpet)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(hallWidth + 0.2, totalDepth + 2),
      new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, totalDepth / 2 - 1);
    this.auditoriumGroup.add(floor);

    // 2. Stage Platform
    const stage = new THREE.Mesh(
      new THREE.BoxGeometry(imaxWidth + 1.2, 0.42, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.5 })
    );
    stage.position.set(0, 0.21, 0.7);
    this.auditoriumGroup.add(stage);

    // Stage reflection apron that mirrors dynamic trailer hues
    this.stageGlowMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.14 });
    const stageGlow = new THREE.Mesh(new THREE.PlaneGeometry(imaxWidth + 0.8, 3.8), this.stageGlowMat);
    stageGlow.rotation.x = -Math.PI / 2;
    stageGlow.position.set(0, 0.03, 3.2);
    this.auditoriumGroup.add(stageGlow);

    // 3. Towering Wall-to-Wall IMAX Cinema Screen with dynamic movie canvas texture
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 1024;
    screenCanvas.height = 716;
    const ctx = screenCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 1024, 716);
    grad.addColorStop(0, '#1c1208');
    grad.addColorStop(0.5, '#09090d');
    grad.addColorStop(1, '#2b180a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 716);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = 'bold 54px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(layout.movie.title.toUpperCase(), 512, 330);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '26px Inter, sans-serif';
    ctx.fillText(`${layout.theatreName} • ${layout.screenName}`, 512, 392);

    const screenTex = new THREE.CanvasTexture(screenCanvas);
    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(imaxWidth, screenHeight),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screenMesh.position.set(0, screenCenterY, -0.35);
    this.auditoriumGroup.add(screenMesh);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(imaxWidth + 0.45, screenHeight + 0.45, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.5 })
    );
    frame.position.set(0, screenCenterY, -0.45);
    this.auditoriumGroup.add(frame);

    // 3b. Cinema Array Speakers Behind the Projection Screen
    const speakerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 });
    [-imaxWidth * 0.28, 0, imaxWidth * 0.28].forEach(sx => {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(2.0, 4.2, 1.1), speakerMat);
      spk.position.set(sx, screenCenterY - 0.8, -1.4);
      this.auditoriumGroup.add(spk);
    });

    // 4. Walls & Ceiling (single-sided inward planes — orbiting outside never blocks the screen!)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 0.9, side: THREE.FrontSide });
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(totalDepth + 2, hallHeight), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-hallWidth / 2, hallHeight / 2, totalDepth / 2 - 1);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(totalDepth + 2, hallHeight), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(hallWidth / 2, hallHeight / 2, totalDepth / 2 - 1);

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(hallWidth, hallHeight), wallMat);
    backWall.rotation.y = Math.PI;
    backWall.position.set(0, hallHeight / 2, backWallZ);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(hallWidth, totalDepth + 2),
      new THREE.MeshStandardMaterial({ color: 0x05070d, roughness: 0.95, side: THREE.FrontSide })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, hallHeight, totalDepth / 2 - 1);
    this.auditoriumGroup.add(leftWall, rightWall, backWall, ceiling);

    // 5. Subtle Warm Step-Edge Center Aisle Strips
    const aisleLen = Math.max(4, maxSeatZ - minSeatZ + 1.5);
    const aisleGeo = new THREE.BoxGeometry(0.05, 0.02, aisleLen);
    this.aisleMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.45 });
    const aisleLeft = new THREE.Mesh(aisleGeo, this.aisleMat);
    aisleLeft.position.set(-0.48, 0.04, seatMidZ);
    const aisleRight = new THREE.Mesh(aisleGeo, this.aisleMat);
    aisleRight.position.set(0.48, 0.04, seatMidZ);
    this.auditoriumGroup.add(aisleLeft, aisleRight);

    // 5b. Concentric Red Circular Acoustic Rings on Left Wall (wall-flush FrontSide group)
    const ringWallGroup = new THREE.Group();
    const ringSpecs = [
      [minSeatZ + 2.0, hallHeight * 0.46, 1.15, 0.09], [minSeatZ + 2.0, hallHeight * 0.46, 0.65, 0.07],
      [seatMidZ, hallHeight * 0.56, 0.95, 0.08], [seatMidZ, hallHeight * 0.56, 0.50, 0.06],
      [maxSeatZ - 2.0, hallHeight * 0.44, 1.25, 0.10], [maxSeatZ - 2.0, hallHeight * 0.44, 0.72, 0.07]
    ];
    ringSpecs.forEach(([z, y, r, tube]) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 28), this.materials.ACOUSTIC_RING);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(-hallWidth / 2 + 0.08, y, z);
      ringWallGroup.add(ring);
    });
    this.auditoriumGroup.add(ringWallGroup);

    // Acoustic Ribbed Side Wall Panels (inward-only PlaneGeometry — ZERO floating bars blocking screen from outside!)
    const acousticRibMat = new THREE.MeshStandardMaterial({ color: 0x1a2232, roughness: 0.75, metalness: 0.15, side: THREE.FrontSide });
    const ribGeo = new THREE.PlaneGeometry(0.32, hallHeight - 1.2);
    for (let z = 2.0; z < backWallZ - 1.2; z += 2.2) {
      const ribL = new THREE.Mesh(ribGeo, acousticRibMat);
      ribL.rotation.y = Math.PI / 2;
      ribL.position.set(-hallWidth / 2 + 0.04, hallHeight / 2, z);
      const ribR = new THREE.Mesh(ribGeo, acousticRibMat);
      ribR.rotation.y = -Math.PI / 2;
      ribR.position.set(hallWidth / 2 - 0.04, hallHeight / 2, z);
      this.auditoriumGroup.add(ribL, ribR);
    }

    // Ceiling Pinpoint Spotlights
    const bulbGeo = new THREE.SphereGeometry(0.10, 10, 10);
    this.ceilingBulbs = [];
    for (let bz = 4.5; bz < backWallZ - 1.5; bz += 4.5) {
      [-hallWidth * 0.25, 0, hallWidth * 0.25].forEach(bx => {
        const bMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.9 });
        const bulb = new THREE.Mesh(bulbGeo, bMat);
        bulb.position.set(bx, hallHeight - 0.14, bz);
        this.ceilingBulbs.push(bMat);
        this.auditoriumGroup.add(bulb);
      });
    }

    // Dolby Atmos Surround Speakers (side walls + overhead ceiling rails)
    const atmosSpkMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.45, roughness: 0.35 });
    const atmosGeo = new THREE.BoxGeometry(0.34, 0.58, 0.40);
    for (let sz = 6.0; sz < backWallZ - 2.0; sz += 4.2) {
      const spL = new THREE.Mesh(atmosGeo, atmosSpkMat);
      spL.position.set(-hallWidth / 2 + 0.22, hallHeight * 0.52, sz);
      spL.rotation.z = -0.18;
      const spR = new THREE.Mesh(atmosGeo, atmosSpkMat);
      spR.position.set(hallWidth / 2 - 0.22, hallHeight * 0.52, sz);
      spR.rotation.z = 0.18;
      this.auditoriumGroup.add(spL, spR);
    }
    for (let sz = 7.0; sz < backWallZ - 2.5; sz += 5.5) {
      [-hallWidth * 0.18, hallWidth * 0.18].forEach(cx => {
        const ovSpk = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.55), atmosSpkMat);
        ovSpk.position.set(cx, hallHeight - 0.3, sz);
        this.auditoriumGroup.add(ovSpk);
      });
    }

    // Rear Projection Booth (clean subtle architectural window, no distracting beam cone)
    const booth = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 1.9, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.5, metalness: 0.4 })
    );
    booth.position.set(0, hallHeight - 2.2, backWallZ + 0.72);
    const boothGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.8),
      new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    boothGlass.position.set(0, hallHeight - 2.2, backWallZ - 0.05);
    this.auditoriumGroup.add(booth, boothGlass);

    // Official IMAX® PNG Logo Plaque on Right Wall (inward facing)
    const imaxTex = new THREE.TextureLoader().load('/images/imax-logo.png');
    const imaxPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 3.0),
      new THREE.MeshBasicMaterial({ map: imaxTex, transparent: true, side: THREE.FrontSide })
    );
    imaxPlaque.rotation.y = -Math.PI / 2;
    imaxPlaque.position.set(hallWidth / 2 - 0.12, hallHeight * 0.54, seatMidZ);
    this.auditoriumGroup.add(imaxPlaque);

    // Entry & Exit Gates + Cinema Mall Concourse Surroundings
    const makeGate = (label, colorHex, xPos, zPos) => {
      const gateFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 3.0, 0.25),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
      );
      gateFrame.position.set(xPos, 1.5, zPos);
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 256; signCanvas.height = 64;
      const sctx = signCanvas.getContext('2d');
      sctx.fillStyle = colorHex;
      sctx.fillRect(0, 0, 256, 64);
      sctx.fillStyle = '#fff';
      sctx.font = 'bold 34px sans-serif';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.fillText(label, 128, 34);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signCanvas) }));
      sign.position.set(xPos, 3.25, zPos - 0.16);
      sign.rotation.y = Math.PI;
      this.auditoriumGroup.add(gateFrame, sign);
    };
    makeGate('ENTRY', '#059669', -hallWidth * 0.30, backWallZ - 0.08);
    makeGate('EXIT', '#dc2626', hallWidth * 0.30, backWallZ - 0.08);

    // Cinema Mall Concourse Surroundings outside the back wall
    const mallFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(hallWidth + 44, 42),
      new THREE.MeshStandardMaterial({ color: 0x121824, roughness: 0.4, metalness: 0.2 })
    );
    mallFloor.rotation.x = -Math.PI / 2;
    mallFloor.position.set(0, -0.05, backWallZ + 18);
    this.auditoriumGroup.add(mallFloor);

    // Mall Concession Stand ("POPCORN & SNACKS") & Ticket Kiosks outside rear gates
    const kioskMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.4 });
    const snackCounter = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.25, 2.0), kioskMat);
    snackCounter.position.set(0, 0.625, backWallZ + 11);
    snackCounter.userData = { isSnackStand: true };
    const snackSignCanvas = document.createElement('canvas');
    snackSignCanvas.width = 512; snackSignCanvas.height = 96;
    const snCtx = snackSignCanvas.getContext('2d');
    snCtx.fillStyle = '#b91c1c';
    snCtx.fillRect(0, 0, 512, 96);
    snCtx.fillStyle = '#fef08a';
    snCtx.font = 'bold 40px sans-serif';
    snCtx.textAlign = 'center';
    snCtx.textBaseline = 'middle';
    snCtx.fillText('POPCORN & SNACKS', 256, 48);
    const snackSign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(snackSignCanvas) }));
    snackSign.position.set(0, 3.6, backWallZ + 11);
    snackSign.rotation.y = Math.PI;
    snackSign.userData = { isSnackStand: true };
    this.snackMeshes = [snackCounter, snackSign];
    this.auditoriumGroup.add(snackCounter, snackSign);

    [-hallWidth * 0.45, -hallWidth * 0.18, hallWidth * 0.18, hallWidth * 0.45].forEach(px => {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, hallHeight * 0.72, 14),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 })
      );
      pillar.position.set(px, hallHeight * 0.36, backWallZ + 6.5);
      this.auditoriumGroup.add(pillar);
    });

    // Illuminated Movie Poster Lightboxes in the Mall Concourse
    this.posterMeshes = [];
    const posterTitles = ['NOW SHOWING', 'IMAX 3D', 'DOLBY ATMOS'];
    [-8, 0, 8].forEach((px, idx) => {
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 256; pCanvas.height = 360;
      const pctx = pCanvas.getContext('2d');
      pctx.fillStyle = '#0f172a';
      pctx.fillRect(0, 0, 256, 360);
      pctx.strokeStyle = '#f59e0b';
      pctx.lineWidth = 8;
      pctx.strokeRect(8, 8, 240, 344);
      pctx.fillStyle = '#f8fafc';
      pctx.font = 'bold 28px sans-serif';
      pctx.textAlign = 'center';
      pctx.fillText(posterTitles[idx], 128, 180);
      const posterBox = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, 3.0),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pCanvas) })
      );
      posterBox.position.set(px, 2.3, backWallZ + 14.5);
      posterBox.rotation.y = Math.PI;
      const ledFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 3.2, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      ledFrame.position.set(px, 2.3, backWallZ + 14.56);
      this.posterMeshes.push(posterBox);
      this.auditoriumGroup.add(ledFrame, posterBox);
    });

    // 6. Tiered Steps + A, B, C Row Overlay Markers tightly fitted wall-to-wall
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
    const rowBounds = new Map();
    for (const s of layout.seats) {
      const wx = s.posX * xSpread;
      const wz = s.posZ * zSpread + seatZOffset;
      if (!rowBounds.has(s.rowLabel)) {
        rowBounds.set(s.rowLabel, { minX: wx, maxX: wx, y: s.posY, z: wz, rowIndex: s.rowIndex });
      } else {
        const b = rowBounds.get(s.rowLabel);
        b.minX = Math.min(b.minX, wx);
        b.maxX = Math.max(b.maxX, wx);
      }
    }

    const rowDepth = layout.rowSpacingMeters * zSpread;
    for (const [, rb] of rowBounds.entries()) {
      const isBalcony = layout.totalRows >= 8 && rb.rowIndex >= layout.totalRows - 2;
      const stepY = rb.y;
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(hallWidth - 0.3, isBalcony ? 0.55 : Math.max(0.28, stepY), rowDepth + 0.08),
        stepMat
      );
      step.position.set(0, isBalcony ? (stepY - 0.275) : (Math.max(0.28, stepY) / 2), rb.z);
      this.auditoriumGroup.add(step);

      // Twin stepped cinema aisles dividing Left Wing | Center Block | Right Wing + amber LED risers
      [-hallWidth * 0.23, hallWidth * 0.23].forEach(ax => {
        const stairLight = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        stairLight.position.set(ax, stepY + 0.02, rb.z - rowDepth * 0.48);
        this.auditoriumGroup.add(stairLight);
      });

      // Grey carpeted right-side step riser + bright red rectangular step light
      const rightStepX = (hallWidth / 2) - 0.72;
      const carpetStep = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, isBalcony ? 0.58 : Math.max(0.3, stepY + 0.02), rowDepth),
        this.materials.STEP_CARPET
      );
      carpetStep.position.set(rightStepX, isBalcony ? (stepY - 0.29) : (Math.max(0.3, stepY + 0.02) / 2), rb.z);
      const redStepLight = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.04), this.materials.STEP_LIGHT);
      redStepLight.position.set(rightStepX, stepY - 0.08, rb.z - rowDepth * 0.5 - 0.02);
      this.auditoriumGroup.add(carpetStep, redStepLight);
    }

    // Balcony Mezzanine Glass Safety Railing & Side Staircases
    if (layout.totalRows >= 8) {
      const balStartRow = layout.totalRows - 2;
      const balSeat = layout.seats.find(s => s.rowIndex === balStartRow);
      if (balSeat) {
        const balY = balSeat.posY;
        const balZ = balSeat.posZ * zSpread + seatZOffset - rowDepth * 0.62;
        const railGlass = new THREE.Mesh(
          new THREE.BoxGeometry(hallWidth - 0.5, 0.85, 0.07),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.16 })
        );
        railGlass.position.set(0, balY + 0.45, balZ);
        const topBar = new THREE.Mesh(
          new THREE.BoxGeometry(hallWidth - 0.4, 0.07, 0.10),
          new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.25 })
        );
        topBar.position.set(0, balY + 0.90, balZ);
        this.auditoriumGroup.add(railGlass, topBar);

        [-hallWidth * 0.44, hallWidth * 0.44].forEach(sx => {
          for (let s = 0; s < 6; s++) {
            const st = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, 0.44), this.materials.STEP_CARPET);
            st.position.set(sx, (balY - 2.1) + s * 0.36, balZ - 1.9 + s * 0.42);
            this.auditoriumGroup.add(st);
          }
        });
      }
    }

    for (const [label, b] of rowBounds.entries()) {
      const leftBadge = this.createRowLabelSprite(label);
      leftBadge.position.set(b.minX - 1.0, b.y + 0.62, b.z);
      const rightBadge = this.createRowLabelSprite(label);
      rightBadge.position.set(b.maxX + 1.0, b.y + 0.62, b.z);
      this.auditoriumGroup.add(leftBadge, rightBadge);
    }

    // 7. Individual Full-Size 3D Plush Leather Seats (wall-to-wall realistic scale!)
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });
    for (const seat of layout.seats) {
      const group = new THREE.Group();
      const wx = seat.posX * xSpread;
      const wz = seat.posZ * zSpread + seatZOffset;
      const curveOffset = (wx * wx) * 0.011; // gentle amphitheatre arc
      group.position.set(wx, seat.posY, wz - curveOffset);
      group.rotation.y = -Math.atan2(wx, Math.max(14, wz + 6)) * 0.38;

      const mat = this.materials[seat.status] || this.materials.AVAILABLE;

      const cushion = new THREE.Mesh(this.geometries.cushion, mat);
      cushion.position.set(0, 0.14, 0);
      cushion.userData = { seatId: seat.id };

      const centerCushion = new THREE.Mesh(this.geometries.centerCushion, this.materials.CENTER_PANEL);
      centerCushion.position.set(0, 0.145, -0.02);
      centerCushion.userData = { seatId: seat.id };

      const backrest = new THREE.Mesh(this.geometries.backrest, mat);
      backrest.position.set(0, 0.48, 0.24);
      backrest.rotation.x = 0.16;
      backrest.userData = { seatId: seat.id };

      const centerBack = new THREE.Mesh(this.geometries.centerBack, this.materials.CENTER_PANEL);
      centerBack.position.set(0, 0.46, 0.23);
      centerBack.rotation.x = 0.16;
      centerBack.userData = { seatId: seat.id };

      const headrest = new THREE.Mesh(this.geometries.headrest, mat);
      headrest.position.set(0, 0.88, 0.30);
      headrest.rotation.x = 0.1;
      headrest.userData = { seatId: seat.id };

      const armL = new THREE.Mesh(this.geometries.armrest, this.materials.ARMREST);
      armL.position.set(-0.33, 0.24, 0.02);
      const armR = new THREE.Mesh(this.geometries.armrest, this.materials.ARMREST);
      armR.position.set(0.33, 0.24, 0.02);
      const cupL = new THREE.Mesh(this.geometries.cupHolder, this.materials.ARMREST);
      cupL.position.set(-0.33, 0.36, -0.20);
      const cupR = new THREE.Mesh(this.geometries.cupHolder, this.materials.ARMREST);
      cupR.position.set(0.33, 0.36, -0.20);

      const ring = new THREE.Mesh(this.geometries.ring, this.materials.RING);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.03, 0);
      ring.visible = seat.status === 'HELD_BY_ME';

      const selBadge = this.createSelectedSeatBadge(seat.seatCode);
      selBadge.position.set(0, 1.32, 0);
      selBadge.visible = seat.status === 'HELD_BY_ME';

      group.add(cushion, centerCushion, backrest, centerBack, headrest, armL, armR, cupL, cupR, ring, selBadge);
      // Lush cinema sizing so seats fill the hall richly with distinct VIP recliners
      if (seat.category === 'VIP') {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.16), goldTrimMat);
        trim.position.set(0, 0.99, 0.30);
        group.add(trim);
        group.scale.set(1.36, 1.28, 1.32);
      } else if (seat.category === 'PREMIUM') {
        group.scale.set(1.29, 1.24, 1.24);
      } else {
        group.scale.set(1.22, 1.18, 1.18);
      }
      this.auditoriumGroup.add(group);

      this.seatGroups.set(seat.id, { group, cushion, backrest, headrest, ring, selBadge, seatData: seat, baseY: seat.posY, tapTime: 0, baseScale: group.scale.clone() });
      this.selectableMeshes.push(cushion, backrest, headrest);
    }

    // Wheelchair-accessible aisle marker badge on front row edge
    if (this.layout.seats.length > 0) {
      const frontRow = this.layout.seats.filter(s => s.rowIndex === 0);
      if (frontRow.length > 0) {
        const wcCanvas = document.createElement('canvas');
        wcCanvas.width = 96; wcCanvas.height = 96;
        const wc = wcCanvas.getContext('2d');
        wc.fillStyle = '#0284c7';
        wc.beginPath(); wc.roundRect(8, 8, 80, 80, 18); wc.fill();
        wc.fillStyle = '#ffffff';
        wc.font = 'bold 52px sans-serif';
        wc.textAlign = 'center'; wc.textBaseline = 'middle';
        wc.fillText('♿', 48, 52);
        const wcSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(wcCanvas), transparent: true }));
        wcSprite.scale.set(0.68, 0.68, 1);
        wcSprite.position.set(0, frontRow[0].posY + 0.58, frontRow[0].posZ * zSpread + seatZOffset);
        this.auditoriumGroup.add(wcSprite);
      }
    }

    this.scene.add(this.auditoriumGroup);
    if (!this.povMode) {
      this.setCameraPreset('reset');
    }
  }

  updateSeatStatuses(seats) {
    if (!this.webglSupported) {
      this.renderFallback2D({ ...this.layout, seats });
      return;
    }
    for (const seat of seats) {
      const entry = this.seatGroups.get(seat.id);
      if (!entry) continue;
      const changed = entry.seatData.status !== seat.status;
      entry.seatData = seat;
      const mat = this.materials[seat.status] || this.materials.AVAILABLE;
      entry.cushion.material = mat;
      entry.backrest.material = mat;
      if (entry.headrest) entry.headrest.material = mat;
      entry.ring.visible = seat.status === 'HELD_BY_ME';
      if (entry.selBadge) entry.selBadge.visible = seat.status === 'HELD_BY_ME';
      if (changed) {
        entry.tapTime = 1.0; // trigger 3D tap bounce animation
      }
    }
  }

  setCameraPreset(preset) {
    if (!this.webglSupported || !this.layout) return;
    this.povMode = false;
    this.tourWaypoints = null;
    const b = this.hallBounds || { hallWidth: 22, hallHeight: 16, backWallZ: 28, midZ: 15, maxSeatY: 5.5, screenCenterY: 7.5 };
    this.controls.enabled = true;

    let toPos, toTarget;
    if (preset === 'front') {
      toPos = new THREE.Vector3(0, 4.2, 4.0);
      toTarget = new THREE.Vector3(0, Math.max(2.6, b.maxSeatY * 0.55), b.midZ + 3.0);
    } else if (preset === 'top') {
      toPos = new THREE.Vector3(0, Math.min(b.hallHeight - 0.6, 26), b.midZ + 2.0);
      toTarget = new THREE.Vector3(0, 1.5, b.midZ);
    } else if (preset === 'iso') {
      // Grand diagonal cinema perspective inside the hall (zero walls/ribs blocking the view)
      toPos = new THREE.Vector3(b.hallWidth * 0.43, Math.min(b.hallHeight - 1.5, b.maxSeatY + 4.2), b.backWallZ - 1.5);
      toTarget = new THREE.Vector3(-1.5, b.screenCenterY * 0.55, 2.5);
    } else {
      // Reset: inside the hall behind the back row/balcony looking squarely over plush seats at the full IMAX GT screen
      toPos = new THREE.Vector3(0, Math.min(b.hallHeight - 1.2, b.maxSeatY + 3.4), b.backWallZ - 1.0);
      toTarget = new THREE.Vector3(0, b.screenCenterY * 0.58, 0.0);
    }

    this.cameraAnim = {
      fromPos: this.camera.position.clone(),
      toPos,
      fromTarget: this.controls.target.clone(),
      toTarget,
      progress: 0
    };
  }

  enterSeatPOV(seat) {
    if (!this.webglSupported) return;
    this.povMode = true;
    this.tourWaypoints = null;
    this.controls.enabled = false;
    const xSp = this.xSpread || 1.18;
    const zSp = this.zSpread || 1.06;
    const sOff = this.seatZOffset || 3.2;
    const wx = seat.posX * xSp;
    const wz = seat.posZ * zSp + sOff;
    const curveOffset = (wx * wx) * 0.011;
    const screenY = this.screenCenterY || 7.5;
    this.cameraAnim = {
      fromPos: this.camera.position.clone(),
      // Subtle reclined plush-chair eye point looking toward the towering wall-to-wall IMAX screen
      toPos: new THREE.Vector3(wx, seat.posY + 1.18, wz - curveOffset + 0.14),
      fromTarget: this.controls.target.clone(),
      toTarget: new THREE.Vector3(0, screenY * 0.88, -0.35),
      progress: 0,
      lookAtScreen: true
    };
    return this.computeSeatMetrics(seat);
  }

  computeSeatMetrics(seat) {
    const xSp = this.xSpread || 1.18;
    const zSp = this.zSpread || 1.06;
    const sOff = this.seatZOffset || 3.2;
    const wx = seat.posX * xSp;
    const wz = seat.posZ * zSp + sOff;
    const screenY = (this.screenCenterY || 7.5) * 0.88;
    const dz = Math.max(1.0, wz + 0.35);
    const dy = screenY - (seat.posY + 1.18);
    const distance = Math.sqrt(wx * wx + dy * dy + dz * dz);
    const angleDeg = Math.atan2(Math.abs(wx), dz) * 180 / Math.PI;
    const headTiltDeg = Math.atan2(dy, dz) * 180 / Math.PI;
    const score = this.computeAcousticScore(seat);
    const tier = score >= 82 ? 'EXCELLENT (Atmos Sweet Spot)' : score >= 62 ? 'GREAT' : 'SIDE VIEW';
    return {
      distanceMeters: Math.round(distance * 10) / 10,
      viewingAngleDeg: Math.round(angleDeg * 10) / 10,
      headTiltDeg: Math.round(headTiltDeg * 10) / 10,
      atmosScore: score,
      tier
    };
  }

  bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.handleHover(e.clientX, e.clientY);
    });

    dom.addEventListener('pointerleave', () => {
      this.hoveredSeatId = null;
      if (this.onSeatHover) this.onSeatHover(null, 0, 0);
    });

    let downPos = { x: 0, y: 0 };
    dom.addEventListener('pointerdown', (e) => { downPos = { x: e.clientX, y: e.clientY }; });
    dom.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6 || this.povMode) return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.selectableMeshes, false);
      if (hits.length > 0 && this.onSeatClick) {
        const seatId = hits[0].object.userData.seatId;
        const entry = this.seatGroups.get(seatId);
        if (entry) {
          entry.tapTime = 1.0; // instant 3D tap feedback
          this.onSeatClick(entry.seatData);
        }
        return;
      }
      if (this.snackMeshes.length > 0 && this.onSnackStandClick) {
        const snackHits = this.raycaster.intersectObjects(this.snackMeshes, false);
        if (snackHits.length > 0) this.onSnackStandClick();
      }
    });

    window.addEventListener('resize', () => {
      if (!this.renderer || !this.container) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (w > 0 && h > 0) {
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
        if (this.cssRenderer) this.cssRenderer.setSize(w, h);
      }
    });
  }

  projectTrailerOnScreen(trailerUrl) {
    if (!this.webglSupported || !this.cssScene || !this.layout) return false;
    this.stopScreenTrailer();
    const div = document.createElement('div');
    div.style.width = '1280px';
    div.style.height = '895px'; // Towering 1.43:1 IMAX GT ratio
    div.style.background = '#000';
    div.style.overflow = 'hidden';
    div.style.position = 'relative';
    const sep = trailerUrl.includes('?') ? '&' : '?';
    // Sound ON (mute=0) since user clicked the Play Trailer button; remove conflicting origin= param
    div.innerHTML = `<iframe src="${trailerUrl}${sep}autoplay=1&mute=0&rel=0&controls=1&modestbranding=1&playsinline=1" referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;top:50%;left:50%;width:1620px;height:910px;transform:translate(-50%,-50%);border:0;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" allowfullscreen></iframe>`;

    const obj = new THREE.CSS3DObject(div);
    obj.position.set(0, this.screenCenterY || 7.5, -0.33);
    const w = this.imaxWidth || 20.0;
    const h = this.screenHeight || (w / 1.43);
    obj.scale.set(w / 1280, h / 895, 1);
    this.cssScene.add(obj);
    this.screenCssObject = obj;
    this.trailerActive = true;

    // Smoothly glide camera to the optimal IMAX sweet-spot center view inside the hall
    const b = this.hallBounds || { midZ: 15, maxSeatY: 5.5, screenCenterY: 7.5 };
    this.cameraAnim = {
      fromPos: this.camera.position.clone(),
      toPos: new THREE.Vector3(0, Math.max(4.4, b.maxSeatY * 0.56), b.midZ + 4.5),
      fromTarget: this.controls.target.clone(),
      toTarget: new THREE.Vector3(0, b.screenCenterY, -0.35),
      progress: 0
    };
    return true;
  }

  stopScreenTrailer() {
    if (this.screenCssObject && this.cssScene) {
      this.cssScene.remove(this.screenCssObject);
      this.screenCssObject = null;
    }
    this.trailerActive = false;
    if (this.screenLight) {
      this.screenLight.color.setHex(0x10b981);
      this.screenLight.intensity = 1.5;
    }
  }

  computeAcousticScore(seat) {
    if (!this.layout) return 75;
    const midZ = this.layout.screenDistanceMeters + (this.layout.totalRows * this.layout.rowSpacingMeters) * 0.62;
    const distFromSweetSpot = Math.hypot(seat.posX * 1.15, (seat.posZ - midZ) * 0.9);
    const raw = Math.max(35, Math.min(100, Math.round(100 - distFromSweetSpot * 4.2)));
    return raw;
  }

  setHeatmapMode(enabled) {
    this.heatmapMode = enabled;
    if (!this.webglSupported) return;
    for (const entry of this.seatGroups.values()) {
      const seat = entry.seatData;
      if (enabled && seat.status === 'AVAILABLE') {
        const score = this.computeAcousticScore(seat);
        const hue = (score - 35) / 65 * 0.42; // amber (35%) -> green (70%) -> cyan (100%)
        const color = new THREE.Color().setHSL(0.08 + hue, 0.85, 0.48);
        const hmMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.35 });
        entry.cushion.material = hmMat;
        entry.backrest.material = hmMat;
        if (entry.headrest) entry.headrest.material = hmMat;
      } else {
        const mat = this.materials[seat.status] || this.materials.AVAILABLE;
        entry.cushion.material = mat;
        entry.backrest.material = mat;
        if (entry.headrest) entry.headrest.material = mat;
      }
    }
  }

  handleHover(clientX, clientY) {
    if (this.povMode) return;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.selectableMeshes, false);

    if (this.hoveredSeatId && (!hits.length || hits[0].object.userData.seatId !== this.hoveredSeatId)) {
      const prev = this.seatGroups.get(this.hoveredSeatId);
      if (prev && prev.baseScale) prev.group.scale.copy(prev.baseScale);
      this.hoveredSeatId = null;
    }

    if (hits.length > 0) {
      const seatId = hits[0].object.userData.seatId;
      const entry = this.seatGroups.get(seatId);
      if (entry) {
        this.hoveredSeatId = seatId;
        if (entry.baseScale) entry.group.scale.set(entry.baseScale.x * 1.1, entry.baseScale.y * 1.1, entry.baseScale.z * 1.1);
        this.renderer.domElement.style.cursor = 'pointer';
        if (this.onSeatHover) this.onSeatHover(entry.seatData, clientX, clientY, this.computeAcousticScore(entry.seatData));
      }
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      if (this.onSeatHover) this.onSeatHover(null, 0, 0);
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Smooth camera fly-to & multi-waypoint Walk-the-Aisle tour animation
    if (this.cameraAnim) {
      const spd = this.cameraAnim.speed || 2.1;
      this.cameraAnim.progress = Math.min(1, this.cameraAnim.progress + dt * spd);
      const t = 1 - Math.pow(1 - this.cameraAnim.progress, 3); // cubic ease-out
      this.camera.position.lerpVectors(this.cameraAnim.fromPos, this.cameraAnim.toPos, t);
      this.controls.target.lerpVectors(this.cameraAnim.fromTarget, this.cameraAnim.toTarget, t);
      if (this.cameraAnim.lookAtScreen) {
        this.camera.lookAt(0, (this.screenCenterY || 9.0) * 0.88, -0.35);
      }
      if (this.cameraAnim.progress >= 1) {
        if (this.tourWaypoints && this.tourIndex < this.tourWaypoints.length - 1) {
          this.tourIndex++;
          const nextWp = this.tourWaypoints[this.tourIndex];
          this.cameraAnim = {
            fromPos: this.camera.position.clone(),
            toPos: nextWp.pos.clone(),
            fromTarget: this.controls.target.clone(),
            toTarget: nextWp.target.clone(),
            progress: 0,
            speed: 0.52
          };
        } else {
          this.cameraAnim = null;
          if (this.tourWaypoints) {
            this.tourWaypoints = null;
            this.controls.enabled = true;
          }
        }
      }
    }

    // Smooth animated house light dimming (~1.5s cinematic fade)
    this.lightsLevel += (this.lightsTarget - this.lightsLevel) * Math.min(1, dt * 1.9);
    if (this.ambientLight) this.ambientLight.intensity = 0.14 + this.lightsLevel * 0.72;
    if (this.overheadLight) this.overheadLight.intensity = 0.12 + this.lightsLevel * 0.92;
    if (this.rimLight) this.rimLight.intensity = 0.35 + this.lightsLevel * 1.1;
    if (this.ceilingBulbs.length) {
      const bulbOpacity = 0.12 + this.lightsLevel * 0.85;
      this.ceilingBulbs.forEach(bm => { bm.opacity = bulbOpacity; });
    }

    // 3D tap bounce & selected seat pulse animations
    for (const entry of this.seatGroups.values()) {
      const targetY = entry.seatData.status === 'HELD_BY_ME' ? entry.baseY + 0.14 : entry.baseY;
      let bounce = 0;
      if (entry.tapTime > 0) {
        entry.tapTime = Math.max(0, entry.tapTime - dt * 3.2);
        bounce = Math.sin(entry.tapTime * Math.PI) * 0.22;
      }
      entry.group.position.y += (targetY + bounce - entry.group.position.y) * Math.min(1, dt * 12);

      if (entry.ring && entry.ring.visible) {
        const s = 1 + Math.sin(elapsed * 4.5) * 0.12;
        entry.ring.scale.set(s, s, 1);
      }
      if (entry.selBadge && entry.selBadge.visible) {
        entry.selBadge.position.y = 1.32 + Math.sin(elapsed * 3.2) * 0.06;
      }
    }

    // Subtle pulsing aisle, screen projection glow & floor mirror reflection
    if (this.aisleMat) {
      this.aisleMat.opacity = 0.65 + Math.sin(elapsed * 2.2) * 0.25;
    }
    if (this.screenLight) {
      if (this.trailerActive) {
        // Dynamic cinematic screen bounce lighting across the plush seats while trailer projects
        const pulse = 2.1 + Math.sin(elapsed * 3.1) * 0.55 + Math.cos(elapsed * 1.9) * 0.3;
        this.screenLight.intensity = pulse;
        const hue = (0.52 + Math.sin(elapsed * 0.45) * 0.08 + 1) % 1;
        this.screenLight.color.setHSL(hue, 0.72, 0.62);
        if (this.stageGlowMat) {
          this.stageGlowMat.color.setHSL(hue, 0.72, 0.55);
          this.stageGlowMat.opacity = 0.28 + Math.sin(elapsed * 2.8) * 0.08;
        }
      } else {
        this.screenLight.intensity = 1.55 + Math.sin(elapsed * 1.7) * 0.2;
        if (this.stageGlowMat) this.stageGlowMat.opacity = 0.12;
      }
    }

    if (this.controls && this.controls.enabled) {
      this.controls.update();
    }
    this.renderer.render(this.scene, this.camera);
    if (this.cssRenderer && this.cssScene) {
      this.cssRenderer.render(this.cssScene, this.camera);
    }
  }

  renderFallback2D(layout) {
    this.container.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'fallback-grid';
    wrapper.innerHTML = `<div style="margin-bottom:1rem;color:#34d399;font-size:0.85rem;">2D Fallback Mode (WebGL unavailable) — SCREEN THIS WAY</div>`;

    const rows = new Map();
    for (const s of layout.seats) {
      if (!rows.has(s.rowLabel)) rows.set(s.rowLabel, []);
      rows.get(s.rowLabel).push(s);
    }

    const colorMap = {
      AVAILABLE: '#10b981',
      HELD_BY_ME: '#3b82f6',
      HELD_BY_OTHER: '#eab308',
      BOOKED: '#ef4444',
      BLOCKED: '#6b7280'
    };

    for (const [label, seats] of rows.entries()) {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'fallback-row';
      rowDiv.innerHTML = `<span style="width:26px;font-weight:800;color:#34d399;">${label}</span>`;
      for (const s of seats) {
        const btn = document.createElement('button');
        btn.className = 'fallback-seat';
        btn.style.background = colorMap[s.status] || '#10b981';
        btn.textContent = s.seatNumber;
        btn.title = `${s.seatCode} (${s.category}) - ₹${s.price}`;
        btn.addEventListener('click', () => this.onSeatClick && this.onSeatClick(s));
        rowDiv.appendChild(btn);
      }
      const rightLbl = document.createElement('span');
      rightLbl.style.cssText = 'width:26px;font-weight:800;color:#34d399;text-align:right;';
      rightLbl.textContent = label;
      rowDiv.appendChild(rightLbl);
      wrapper.appendChild(rowDiv);
    }
    this.container.appendChild(wrapper);
  }
}
