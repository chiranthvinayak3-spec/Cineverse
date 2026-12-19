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

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.1, 450);
    this.camera.position.set(0, 18, 48);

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
    this.controls.maxPolarAngle = Math.PI / 1.98;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 160;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.panSpeed = 1.25;
    this.controls.zoomSpeed = 1.25;
    this.controls.rotateSpeed = 0.85;
    this.controls.target.set(0, 7.0, 12);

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
    const sOff = this.seatZOffset || 5.5;
    const totalRowsZ = this.layout.screenDistanceMeters + sOff + (this.layout.totalRows * this.layout.rowSpacingMeters);
    const screenY = this.screenCenterY || 9.5;
    this.tourWaypoints = [
      { pos: new THREE.Vector3(0, 3.2, totalRowsZ + 14), target: new THREE.Vector3(0, 2.4, totalRowsZ + 2) }, // Popcorn concourse
      { pos: new THREE.Vector3(-4.2, 2.8, totalRowsZ + 3.5), target: new THREE.Vector3(0, 3.0, totalRowsZ - 3) }, // Entry Gate
      { pos: new THREE.Vector3(0, 3.4, totalRowsZ - 1), target: new THREE.Vector3(0, screenY * 0.72, 0) }, // Top of aisle
      { pos: new THREE.Vector3(0, 4.6, this.layout.screenDistanceMeters + sOff + (this.layout.totalRows * this.layout.rowSpacingMeters) * 0.56), target: new THREE.Vector3(0, screenY * 0.85, -0.35) } // Sweet-spot center seat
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
    ctx.strokeStyle = '#10b981';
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

    const seatZOffset = 10.5; // Generous IMAX GT front buffer so the colossal screen commands the hall
    const totalDepth = layout.screenDistanceMeters + seatZOffset + (layout.totalRows * layout.rowSpacingMeters) + 16.0;
    const imaxWidth = Math.max(layout.screenWidthMeters * 2.15, 42.0); // Massive real-world IMAX GT width
    const screenHeight = imaxWidth / 1.43; // Towering 1.43:1 IMAX GT ratio (~29.4m tall!)
    const screenCenterY = (screenHeight / 2) + 1.0;
    const hallWidth = Math.max(imaxWidth + 14.0, layout.seatsPerRow * layout.seatSpacingMeters + 24.0);
    const hallHeight = screenHeight + 8.5;
    this.imaxWidth = imaxWidth;
    this.screenHeight = screenHeight;
    this.screenCenterY = screenCenterY;
    this.seatZOffset = seatZOffset;

    // 1. Main Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(hallWidth, totalDepth + 4),
      new THREE.MeshStandardMaterial({ color: 0x080b12, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, totalDepth / 2 - 1);
    this.auditoriumGroup.add(floor);

    // 2. Stage Platform
    const stage = new THREE.Mesh(
      new THREE.BoxGeometry(imaxWidth + 2.4, 0.45, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.55 })
    );
    stage.position.set(0, 0.225, 0.8);
    this.auditoriumGroup.add(stage);

    // Stage reflection apron that mirrors dynamic trailer hues
    this.stageGlowMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.14 });
    const stageGlow = new THREE.Mesh(new THREE.PlaneGeometry(imaxWidth + 1.5, 4.2), this.stageGlowMat);
    stageGlow.rotation.x = -Math.PI / 2;
    stageGlow.position.set(0, 0.03, 3.6);
    this.auditoriumGroup.add(stageGlow);

    // 3. Towering IMAX Cinema Screen with dynamic movie canvas texture
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 1024;
    screenCanvas.height = 450;
    const ctx = screenCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 1024, 450);
    grad.addColorStop(0, '#1c1208');
    grad.addColorStop(0.5, '#09090d');
    grad.addColorStop(1, '#2b180a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 450);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = 'bold 44px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(layout.movie.title.toUpperCase(), 512, 210);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '24px Inter, sans-serif';
    ctx.fillText(`${layout.theatreName} • ${layout.screenName}`, 512, 265);

    const screenTex = new THREE.CanvasTexture(screenCanvas);
    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(imaxWidth, screenHeight),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screenMesh.position.set(0, screenCenterY, -0.35);
    this.auditoriumGroup.add(screenMesh);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(imaxWidth + 0.6, screenHeight + 0.6, 0.15),
      new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.5 })
    );
    frame.position.set(0, screenCenterY, -0.45);
    this.auditoriumGroup.add(frame);

    // 3b. Massive Cinema Array Speakers Behind the Projection Screen
    const speakerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 });
    [-11.0, 0, 11.0].forEach(sx => {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 6.2, 1.5), speakerMat);
      spk.position.set(sx, screenCenterY - 1.0, -1.8);
      this.auditoriumGroup.add(spk);
    });

    // 4. Walls & Ceiling (single-sided inward planes so zooming out outside the hall never blocks the view)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 0.9, side: THREE.FrontSide });
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(totalDepth + 4, hallHeight), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-hallWidth / 2, hallHeight / 2, totalDepth / 2 - 1);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(totalDepth + 4, hallHeight), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(hallWidth / 2, hallHeight / 2, totalDepth / 2 - 1);

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(hallWidth, hallHeight), wallMat);
    backWall.rotation.y = Math.PI;
    backWall.position.set(0, hallHeight / 2, totalDepth + 1);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(hallWidth, totalDepth + 4),
      new THREE.MeshStandardMaterial({ color: 0x05070d, roughness: 0.95, side: THREE.FrontSide })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, hallHeight, totalDepth / 2 - 1);
    this.auditoriumGroup.add(leftWall, rightWall, backWall, ceiling);

    // 5. Subtle Warm Step-Edge Aisle Strips (no distracting bright green lines)
    const aisleGeo = new THREE.BoxGeometry(0.06, 0.02, layout.totalRows * layout.rowSpacingMeters + 1);
    this.aisleMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.45 });
    const aisleZ = layout.screenDistanceMeters + seatZOffset + (layout.totalRows * layout.rowSpacingMeters) / 2;
    const aisleLeft = new THREE.Mesh(aisleGeo, this.aisleMat);
    aisleLeft.position.set(-0.45, 0.04, aisleZ);
    const aisleRight = new THREE.Mesh(aisleGeo, this.aisleMat);
    aisleRight.position.set(0.45, 0.04, aisleZ);
    this.auditoriumGroup.add(aisleLeft, aisleRight);

    // 5b. Concentric Red Circular Acoustic Rings on Upper-Left Wall + Ceiling Pinpoint Spotlights
    const ringSpecs = [
      [11, 7.2, 1.35, 0.12], [11, 7.2, 0.78, 0.09],
      [14.5, 8.2, 1.05, 0.11], [14.5, 8.2, 0.55, 0.08],
      [18.0, 6.6, 1.45, 0.13], [18.0, 6.6, 0.88, 0.09],
      [21.5, 7.8, 0.95, 0.10]
    ];
    ringSpecs.forEach(([z, y, r, tube]) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 28), this.materials.ACOUSTIC_RING);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(-hallWidth / 2 + 0.25, y, z);
      this.auditoriumGroup.add(ring);
    });

    const bulbGeo = new THREE.SphereGeometry(0.11, 10, 10);
    this.ceilingBulbs = [];
    for (let bz = 8; bz < totalDepth - 2; bz += 5.5) {
      [-5.5, 0, 5.5].forEach(bx => {
        const bMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.9 });
        const bulb = new THREE.Mesh(bulbGeo, bMat);
        bulb.position.set(bx, hallHeight - 0.15, bz);
        this.ceilingBulbs.push(bMat);
        this.auditoriumGroup.add(bulb);
      });
    }

    // Dolby Atmos Surround Speakers (side walls + overhead ceiling rails)
    const atmosSpkMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.45, roughness: 0.35 });
    const atmosGeo = new THREE.BoxGeometry(0.42, 0.75, 0.48);
    for (let sz = 9; sz < totalDepth - 3; sz += 4.2) {
      const spL = new THREE.Mesh(atmosGeo, atmosSpkMat);
      spL.position.set(-hallWidth / 2 + 0.4, hallHeight * 0.52, sz);
      spL.rotation.z = -0.18;
      const spR = new THREE.Mesh(atmosGeo, atmosSpkMat);
      spR.position.set(hallWidth / 2 - 0.4, hallHeight * 0.52, sz);
      spR.rotation.z = 0.18;
      this.auditoriumGroup.add(spL, spR);
    }
    for (let sz = 11; sz < totalDepth - 4; sz += 6.0) {
      [-3.8, 3.8].forEach(cx => {
        const ovSpk = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.65), atmosSpkMat);
        ovSpk.position.set(cx, hallHeight - 0.35, sz);
        this.auditoriumGroup.add(ovSpk);
      });
    }

    // Rear Projection Booth (clean subtle architectural window, no distracting torch beam cone)
    const booth = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.2, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.5, metalness: 0.4 })
    );
    booth.position.set(0, hallHeight - 2.4, totalDepth + 1.0);
    const boothGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.9),
      new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    boothGlass.position.set(0, hallHeight - 2.4, totalDepth - 0.12);
    this.auditoriumGroup.add(booth, boothGlass);

    // Acoustic Ribbed Side Wall Panels + Large IMAX Wall Logo + Entry/Exit Gates
    const acousticMat = new THREE.MeshStandardMaterial({ color: 0x141b26, roughness: 0.75, metalness: 0.2 });
    for (let z = 3; z < totalDepth - 2; z += 2.6) {
      const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.25, hallHeight - 2, 0.45), acousticMat);
      ribL.position.set(-hallWidth / 2 + 0.18, hallHeight / 2, z);
      const ribR = new THREE.Mesh(new THREE.BoxGeometry(0.25, hallHeight - 2, 0.45), acousticMat);
      ribR.position.set(hallWidth / 2 - 0.18, hallHeight / 2, z);
      this.auditoriumGroup.add(ribL, ribR);
    }

    // Official IMAX® PNG Logo Plaque on Right Wall
    const imaxTex = new THREE.TextureLoader().load('/images/imax-logo.png');
    const imaxPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 3.8),
      new THREE.MeshBasicMaterial({ map: imaxTex, transparent: true })
    );
    imaxPlaque.rotation.y = -Math.PI / 2;
    imaxPlaque.position.set(hallWidth / 2 - 0.35, hallHeight * 0.55, totalDepth * 0.45);
    this.auditoriumGroup.add(imaxPlaque);

    // Entry & Exit Gates + Cinema Mall Concourse Surroundings
    const makeGate = (label, colorHex, xPos, zPos) => {
      const gateFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 3.4, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
      );
      gateFrame.position.set(xPos, 1.7, zPos);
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
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signCanvas) }));
      sign.position.set(xPos, 3.65, zPos - 0.2);
      sign.rotation.y = Math.PI;
      this.auditoriumGroup.add(gateFrame, sign);
    };
    makeGate('ENTRY', '#059669', -hallWidth * 0.28, totalDepth + 0.85);
    makeGate('EXIT', '#dc2626', hallWidth * 0.28, totalDepth + 0.85);

    // Full 360° Spacious Cinema Mall Concourse Surroundings (no cramped black void)
    const mallFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(165, 165),
      new THREE.MeshStandardMaterial({ color: 0x151c28, roughness: 0.35, metalness: 0.25 })
    );
    mallFloor.rotation.x = -Math.PI / 2;
    mallFloor.position.set(0, -0.04, totalDepth * 0.5 + 4);
    this.auditoriumGroup.add(mallFloor);

    // Mall Concession Stand ("POPCORN & SNACKS") & Ticket Kiosks outside rear gates
    const kioskMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.4 });
    const snackCounter = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.3, 2.2), kioskMat);
    snackCounter.position.set(0, 0.65, totalDepth + 12);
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
    const snackSign = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 1.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(snackSignCanvas) }));
    snackSign.position.set(0, 3.8, totalDepth + 12);
    snackSign.rotation.y = Math.PI;
    snackSign.userData = { isSnackStand: true };
    this.snackMeshes = [snackCounter, snackSign];
    this.auditoriumGroup.add(snackCounter, snackSign);

    [-16, -8, 8, 16].forEach(px => {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, hallHeight, 16),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 })
      );
      pillar.position.set(px, hallHeight / 2, totalDepth + 7.5);
      this.auditoriumGroup.add(pillar);
    });

    // Illuminated Movie Poster Lightboxes in the Mall Concourse (replaced dynamically with real movie posters)
    this.posterMeshes = [];
    const posterTitles = ['NOW SHOWING', 'IMAX 3D', 'DOLBY ATMOS'];
    [-11, 0, 11].forEach((px, idx) => {
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 256; pCanvas.height = 360;
      const pctx = pCanvas.getContext('2d');
      pctx.fillStyle = '#0f172a';
      pctx.fillRect(0, 0, 256, 360);
      pctx.strokeStyle = '#10b981';
      pctx.lineWidth = 8;
      pctx.strokeRect(8, 8, 240, 344);
      pctx.fillStyle = '#f8fafc';
      pctx.font = 'bold 28px sans-serif';
      pctx.textAlign = 'center';
      pctx.fillText(posterTitles[idx], 128, 180);
      const posterBox = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 3.2),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pCanvas) })
      );
      posterBox.position.set(px, 2.4, totalDepth + 15.5);
      posterBox.rotation.y = Math.PI;
      const ledFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.42, 3.42, 0.1),
        new THREE.MeshBasicMaterial({ color: 0x10b981 })
      );
      ledFrame.position.set(px, 2.4, totalDepth + 15.58);
      this.posterMeshes.push(posterBox);
      this.auditoriumGroup.add(ledFrame, posterBox);
    });

    // 6. Tiered Steps + A, B, C Row Overlay Markers beside every row
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const rowBounds = new Map();
    for (const s of layout.seats) {
      const sz = s.posZ + seatZOffset;
      if (!rowBounds.has(s.rowLabel)) {
        rowBounds.set(s.rowLabel, { minX: s.posX, maxX: s.posX, y: s.posY, z: sz });
      } else {
        const b = rowBounds.get(s.rowLabel);
        b.minX = Math.min(b.minX, s.posX);
        b.maxX = Math.max(b.maxX, s.posX);
      }
    }

    for (let r = 0; r < layout.totalRows; r++) {
      const isBalcony = layout.totalRows >= 8 && r >= layout.totalRows - 2;
      const stepY = isBalcony ? (0.35 + r * 0.34 + 2.4) : (0.28 + r * 0.34);
      const stepZ = isBalcony ? (layout.screenDistanceMeters + seatZOffset + r * layout.rowSpacingMeters + 1.8)
                              : (layout.screenDistanceMeters + seatZOffset + r * layout.rowSpacingMeters);
      const step = new THREE.Mesh(new THREE.BoxGeometry(hallWidth - 1.4, isBalcony ? 0.5 : stepY, layout.rowSpacingMeters + 0.05), stepMat);
      step.position.set(0, isBalcony ? (stepY - 0.25) : (stepY / 2), stepZ);
      this.auditoriumGroup.add(step);

      // Twin stepped cinema aisles dividing Left Wing | Center Block | Right Wing + amber LED risers
      [-hallWidth * 0.22, hallWidth * 0.22].forEach(ax => {
        const stairLight = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        stairLight.position.set(ax, stepY + 0.02, stepZ - layout.rowSpacingMeters * 0.48);
        this.auditoriumGroup.add(stairLight);
      });

      // Grey carpeted right-side step riser + bright red rectangular step light
      const rightStepX = (hallWidth / 2) - 1.4;
      const carpetStep = new THREE.Mesh(new THREE.BoxGeometry(1.1, isBalcony ? 0.52 : (stepY + 0.02), layout.rowSpacingMeters), this.materials.STEP_CARPET);
      carpetStep.position.set(rightStepX, isBalcony ? (stepY - 0.25) : (stepY / 2), stepZ);
      const redStepLight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.04), this.materials.STEP_LIGHT);
      redStepLight.position.set(rightStepX, stepY - 0.12, stepZ - layout.rowSpacingMeters * 0.5 - 0.02);
      this.auditoriumGroup.add(carpetStep, redStepLight);
    }

    // Balcony Mezzanine Glass Safety Railing & Side Staircases (for real multi-tier cinema feel!)
    if (layout.totalRows >= 8) {
      const balStartRow = layout.totalRows - 2;
      const balY = 0.35 + balStartRow * 0.34 + 2.4;
      const balZ = layout.screenDistanceMeters + seatZOffset + balStartRow * layout.rowSpacingMeters + 1.15;
      const railGlass = new THREE.Mesh(
        new THREE.BoxGeometry(hallWidth - 2.0, 0.95, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.18 })
      );
      railGlass.position.set(0, balY + 0.5, balZ);
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(hallWidth - 1.8, 0.08, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.25 })
      );
      topBar.position.set(0, balY + 1.0, balZ);
      this.auditoriumGroup.add(railGlass, topBar);

      // Left & right balcony access stairs connecting stalls up to balcony deck
      [-hallWidth * 0.42, hallWidth * 0.42].forEach(sx => {
        for (let s = 0; s < 6; s++) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.48), this.materials.STEP_CARPET);
          st.position.set(sx, (balY - 2.2) + s * 0.38, balZ - 2.2 + s * 0.48);
          this.auditoriumGroup.add(st);
        }
      });
    }

    for (const [label, b] of rowBounds.entries()) {
      const leftBadge = this.createRowLabelSprite(label);
      leftBadge.position.set(b.minX - 1.05, b.y + 0.55, b.z);
      const rightBadge = this.createRowLabelSprite(label);
      rightBadge.position.set(b.maxX + 1.05, b.y + 0.55, b.z);
      this.auditoriumGroup.add(leftBadge, rightBadge);
    }

    // 7. Individual 3D Plush Leather Seats (authentic tight bolted cinema rows + balcony elevation!)
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });
    for (const seat of layout.seats) {
      const group = new THREE.Group();
      const curveOffset = (seat.posX * seat.posX) * 0.012; // gentle amphitheatre arc
      group.position.set(seat.posX, seat.posY, seat.posZ + seatZOffset - curveOffset);
      group.rotation.y = -Math.atan2(seat.posX, Math.max(14, seat.posZ + seatZOffset + 6)) * 0.42;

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
      // Distinct plush sizing & gold piping trim for VIP Recliners
      if (seat.category === 'VIP') {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.16), goldTrimMat);
        trim.position.set(0, 0.99, 0.30);
        group.add(trim);
        group.scale.set(1.14, 1.08, 1.16);
      } else if (seat.category === 'PREMIUM') {
        group.scale.set(1.06, 1.03, 1.06);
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
        wcSprite.scale.set(0.62, 0.62, 1);
        wcSprite.position.set(0, frontRow[0].posY + 0.55, frontRow[0].posZ + seatZOffset);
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
    const sOff = this.seatZOffset || 8.0;
    const midZ = this.layout.screenDistanceMeters + sOff + (this.layout.totalRows * this.layout.rowSpacingMeters) * 0.5;
    const lookY = (this.screenCenterY || 9.0) * 0.62;
    this.controls.enabled = true;

    let toPos, toTarget;
    if (preset === 'front') {
      toPos = new THREE.Vector3(0, 13.5, 5.5);
      toTarget = new THREE.Vector3(0, 6.0, midZ + 7);
    } else if (preset === 'top') {
      toPos = new THREE.Vector3(0, 64, midZ + 4);
      toTarget = new THREE.Vector3(0, 2.0, midZ);
    } else if (preset === 'iso') {
      toPos = new THREE.Vector3(44, 30, midZ + 42);
      toTarget = new THREE.Vector3(0, lookY + 2.0, midZ * 0.36);
    } else {
      // Wide grand view framing the massive 42m × 29.4m IMAX GT screen, stalls & balcony
      toPos = new THREE.Vector3(0, 22.0, midZ + 46);
      toTarget = new THREE.Vector3(0, lookY + 2.5, midZ * 0.25);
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
    const sOff = this.seatZOffset || 5.5;
    const curveOffset = (seat.posX * seat.posX) * 0.018;
    const screenY = this.screenCenterY || 9.0;
    this.cameraAnim = {
      fromPos: this.camera.position.clone(),
      // Subtle reclined plush-chair eye point looking slightly upward at the towering IMAX screen
      toPos: new THREE.Vector3(seat.posX, seat.posY + 1.08, seat.posZ + sOff - curveOffset + 0.14),
      fromTarget: this.controls.target.clone(),
      toTarget: new THREE.Vector3(0, screenY * 0.88, -0.35),
      progress: 0,
      lookAtScreen: true
    };
    return this.computeSeatMetrics(seat);
  }

  computeSeatMetrics(seat) {
    const sOff = this.seatZOffset || 5.5;
    const screenY = (this.screenCenterY || 9.0) * 0.88;
    const dz = Math.max(1.0, seat.posZ + sOff + 0.35);
    const dy = screenY - (seat.posY + 1.08);
    const distance = Math.sqrt(seat.posX * seat.posX + dy * dy + dz * dz);
    const angleDeg = Math.atan2(Math.abs(seat.posX), dz) * 180 / Math.PI;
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
    const screenHeight = this.layout.screenWidthMeters * 0.44;
    const div = document.createElement('div');
    div.style.width = '1280px';
    div.style.height = '895px'; // Towering 1.43:1 IMAX GT ratio
    div.style.background = '#000';
    div.style.overflow = 'hidden';
    div.style.position = 'relative';
    const sep = trailerUrl.includes('?') ? '&' : '?';
    const origin = encodeURIComponent(window.location.origin);
    // Sound ON (mute=0) since user clicked the Play Trailer button
    div.innerHTML = `<iframe src="${trailerUrl}${sep}autoplay=1&mute=0&rel=0&controls=0&modestbranding=1&playsinline=1&origin=${origin}" referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;top:50%;left:50%;width:1620px;height:910px;transform:translate(-50%,-50%);border:0;" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;

    const obj = new THREE.CSS3DObject(div);
    obj.position.set(0, this.screenCenterY || 10.6, -0.33);
    const w = this.imaxWidth || 28.0;
    const h = this.screenHeight || (w / 1.43);
    obj.scale.set(w / 1280, h / 895, 1);
    this.cssScene.add(obj);
    this.screenCssObject = obj;
    this.trailerActive = true;

    // Smoothly glide camera to the optimal IMAX sweet-spot center view for theatre-level immersion
    const midZ = this.layout.screenDistanceMeters + (this.seatZOffset || 5.5) + (this.layout.totalRows * this.layout.rowSpacingMeters) * 0.52;
    this.cameraAnim = {
      fromPos: this.camera.position.clone(),
      toPos: new THREE.Vector3(0, 6.2, midZ + 11),
      fromTarget: this.controls.target.clone(),
      toTarget: new THREE.Vector3(0, this.screenCenterY || 9.8, -0.35),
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
