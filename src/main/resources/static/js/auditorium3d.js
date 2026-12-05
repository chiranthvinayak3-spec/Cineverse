class CineverseAuditorium3D {
  constructor(container, { onSeatClick, onSeatHover }) {
    this.container = container;
    this.onSeatClick = onSeatClick;
    this.onSeatHover = onSeatHover;
    this.seatGroups = new Map(); // seatId -> { group, seatData, statusKey }
    this.selectableMeshes = [];
    this.hoveredSeatId = null;
    this.povMode = false;
    this.webglSupported = this.checkWebGL();
    this.layout = null;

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
    this.scene.background = new THREE.Color(0x05070d);
    this.scene.fog = new THREE.FogExp2(0x05070d, 0.018);

    this.camera = new THREE.PerspectiveCamera(52, w / h, 0.1, 120);
    this.camera.position.set(0, 10.5, 22);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = false;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2.02;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 38;
    this.controls.target.set(0, 2.2, 8);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);

    // Status Materials (pooled for performance)
    this.materials = {
      AVAILABLE: new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.45, metalness: 0.15 }),
      HELD_BY_ME: new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8, emissiveIntensity: 0.45, roughness: 0.35 }),
      HELD_BY_OTHER: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 }),
      BOOKED: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 }),
      BLOCKED: new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.7 }),
      ARMREST: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.3 })
    };

    // Shared Seat Geometries (optimized for student laptops)
    this.geometries = {
      cushion: new THREE.BoxGeometry(0.56, 0.14, 0.52),
      backrest: new THREE.BoxGeometry(0.56, 0.58, 0.12),
      armrest: new THREE.BoxGeometry(0.08, 0.22, 0.48)
    };

    this.setupLights();
    this.bindEvents();
    this.animate();
  }

  setupLights() {
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.55);
    this.scene.add(ambient);

    const screenLight = new THREE.PointLight(0x60a5fa, 1.5, 35);
    screenLight.position.set(0, 4.0, 2.0);
    this.scene.add(screenLight);

    const overhead = new THREE.DirectionalLight(0xe0e7ff, 0.75);
    overhead.position.set(6, 16, 12);
    this.scene.add(overhead);

    const rimViolet = new THREE.PointLight(0x8b5cf6, 0.9, 30);
    rimViolet.position.set(0, 9, 18);
    this.scene.add(rimViolet);
  }

  buildAuditorium(layout) {
    this.layout = layout;
    if (!this.webglSupported) {
      this.renderFallback2D(layout);
      return;
    }

    // Clear previous dynamic objects
    if (this.auditoriumGroup) {
      this.scene.remove(this.auditoriumGroup);
    }
    this.auditoriumGroup = new THREE.Group();
    this.seatGroups.clear();
    this.selectableMeshes = [];

    const totalDepth = layout.screenDistanceMeters + (layout.totalRows * layout.rowSpacingMeters) + 4.5;
    const hallWidth = Math.max(layout.screenWidthMeters + 4, layout.seatsPerRow * layout.seatSpacingMeters + 6);
    const hallHeight = 10.5;

    // 1. Main Floor
    const floorGeo = new THREE.PlaneGeometry(hallWidth, totalDepth + 4);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.85 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, totalDepth / 2 - 1);
    this.auditoriumGroup.add(floor);

    // 2. Stage Platform
    const stageGeo = new THREE.BoxGeometry(layout.screenWidthMeters + 2.4, 0.45, 2.6);
    const stageMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.position.set(0, 0.225, 0.8);
    this.auditoriumGroup.add(stage);

    // 3. Cinema Screen with dynamic movie canvas texture
    const screenHeight = layout.screenWidthMeters * 0.44;
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 1024;
    screenCanvas.height = 450;
    const ctx = screenCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 1024, 450);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e3a8a');
    grad.addColorStop(1, '#311042');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 450);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 44px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(layout.movie.title.toUpperCase(), 512, 210);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '24px Inter, sans-serif';
    ctx.fillText(`${layout.theatreName} • ${layout.screenName}`, 512, 265);

    const screenTex = new THREE.CanvasTexture(screenCanvas);
    const screenGeo = new THREE.PlaneGeometry(layout.screenWidthMeters, screenHeight);
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.set(0, 3.2, -0.35);
    this.auditoriumGroup.add(screenMesh);

    // Screen Frame
    const frameGeo = new THREE.BoxGeometry(layout.screenWidthMeters + 0.5, screenHeight + 0.5, 0.15);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.5 });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.set(0, 3.2, -0.45);
    this.auditoriumGroup.add(frame);

    // 4. Walls & Ceiling
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x0d111c, roughness: 0.9 });
    const sideWallGeo = new THREE.BoxGeometry(0.3, hallHeight, totalDepth + 4);

    const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
    leftWall.position.set(-hallWidth / 2, hallHeight / 2, totalDepth / 2 - 1);
    this.auditoriumGroup.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo, wallMat);
    rightWall.position.set(hallWidth / 2, hallHeight / 2, totalDepth / 2 - 1);
    this.auditoriumGroup.add(rightWall);

    const backWallGeo = new THREE.BoxGeometry(hallWidth, hallHeight, 0.3);
    const backWall = new THREE.Mesh(backWallGeo, wallMat);
    backWall.position.set(0, hallHeight / 2, totalDepth + 1);
    this.auditoriumGroup.add(backWall);

    const ceilingGeo = new THREE.PlaneGeometry(hallWidth, totalDepth + 4);
    const ceiling = new THREE.Mesh(ceilingGeo, new THREE.MeshStandardMaterial({ color: 0x070910, roughness: 0.95 }));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, hallHeight, totalDepth / 2 - 1);
    this.auditoriumGroup.add(ceiling);

    // 5. Glowing Aisle Floor Strips
    const aisleGeo = new THREE.BoxGeometry(0.1, 0.03, layout.totalRows * layout.rowSpacingMeters + 1);
    const aisleMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
    const aisleLeft = new THREE.Mesh(aisleGeo, aisleMat);
    aisleLeft.position.set(-0.45, 0.04, layout.screenDistanceMeters + (layout.totalRows * layout.rowSpacingMeters) / 2);
    const aisleRight = new THREE.Mesh(aisleGeo, aisleMat);
    aisleRight.position.set(0.45, 0.04, layout.screenDistanceMeters + (layout.totalRows * layout.rowSpacingMeters) / 2);
    this.auditoriumGroup.add(aisleLeft, aisleRight);

    // 6. Tiered Steps & Individual 3D Seats
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x131926, roughness: 0.85 });
    for (let r = 0; r < layout.totalRows; r++) {
      const stepY = 0.25 + r * 0.28;
      const stepZ = layout.screenDistanceMeters + r * layout.rowSpacingMeters;
      const stepGeo = new THREE.BoxGeometry(hallWidth - 1.5, stepY, layout.rowSpacingMeters);
      const step = new THREE.Mesh(stepGeo, stepMat);
      step.position.set(0, stepY / 2, stepZ);
      this.auditoriumGroup.add(step);
    }

    for (const seat of layout.seats) {
      const group = new THREE.Group();
      group.position.set(seat.posX, seat.posY, seat.posZ);

      const mat = this.materials[seat.status] || this.materials.AVAILABLE;

      const cushion = new THREE.Mesh(this.geometries.cushion, mat);
      cushion.position.set(0, 0.12, 0);
      cushion.userData = { seatId: seat.id };

      const backrest = new THREE.Mesh(this.geometries.backrest, mat);
      backrest.position.set(0, 0.42, 0.22);
      backrest.rotation.x = 0.14;
      backrest.userData = { seatId: seat.id };

      const armL = new THREE.Mesh(this.geometries.armrest, this.materials.ARMREST);
      armL.position.set(-0.31, 0.22, 0.02);
      const armR = new THREE.Mesh(this.geometries.armrest, this.materials.ARMREST);
      armR.position.set(0.31, 0.22, 0.02);

      group.add(cushion, backrest, armL, armR);
      this.auditoriumGroup.add(group);

      this.seatGroups.set(seat.id, { group, cushion, backrest, seatData: seat, baseY: seat.posY });
      this.selectableMeshes.push(cushion, backrest);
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
      entry.seatData = seat;
      const mat = this.materials[seat.status] || this.materials.AVAILABLE;
      entry.cushion.material = mat;
      entry.backrest.material = mat;
      // Subtle lift animation for seats selected by current user
      entry.group.position.y = seat.status === 'HELD_BY_ME' ? entry.baseY + 0.14 : entry.baseY;
    }
  }

  setCameraPreset(preset) {
    if (!this.webglSupported || !this.layout) return;
    this.povMode = false;
    const midZ = this.layout.screenDistanceMeters + (this.layout.totalRows * this.layout.rowSpacingMeters) * 0.5;
    this.controls.enabled = true;

    if (preset === 'front') {
      this.camera.position.set(0, 5.5, 2.5);
      this.controls.target.set(0, 2.0, midZ + 2);
    } else if (preset === 'top') {
      this.camera.position.set(0, 24, midZ);
      this.controls.target.set(0, 1.0, midZ);
    } else if (preset === 'iso') {
      this.camera.position.set(14, 11, midZ + 11);
      this.controls.target.set(0, 2.0, midZ - 2);
    } else {
      // reset
      this.camera.position.set(0, 9.5, midZ + 13);
      this.controls.target.set(0, 2.2, midZ - 3);
    }
    this.controls.update();
  }

  enterSeatPOV(seat) {
    if (!this.webglSupported) return;
    this.povMode = true;
    this.controls.enabled = false;
    this.camera.position.set(seat.posX, seat.posY + 1.05, seat.posZ);
    this.camera.lookAt(0, 3.2, -0.35);
    return this.computeSeatMetrics(seat);
  }

  computeSeatMetrics(seat) {
    const dz = Math.max(1.0, seat.posZ + 0.35);
    const dy = 3.2 - (seat.posY + 1.05);
    const distance = Math.sqrt(seat.posX * seat.posX + dy * dy + dz * dz);
    const angleDeg = Math.degrees ? Math.degrees(Math.atan2(Math.abs(seat.posX), dz)) : (Math.atan2(Math.abs(seat.posX), dz) * 180 / Math.PI);
    return {
      distanceMeters: Math.round(distance * 10) / 10,
      viewingAngleDeg: Math.round(angleDeg * 10) / 10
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
      if (dist > 6 || this.povMode) return; // Ignore orbit drags
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.selectableMeshes, false);
      if (hits.length > 0 && this.onSeatClick) {
        const seatId = hits[0].object.userData.seatId;
        const entry = this.seatGroups.get(seatId);
        if (entry) this.onSeatClick(entry.seatData);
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
      }
    });
  }

  handleHover(clientX, clientY) {
    if (this.povMode) return;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.selectableMeshes, false);

    if (this.hoveredSeatId && (!hits.length || hits[0].object.userData.seatId !== this.hoveredSeatId)) {
      const prev = this.seatGroups.get(this.hoveredSeatId);
      if (prev) prev.group.scale.set(1, 1, 1);
      this.hoveredSeatId = null;
    }

    if (hits.length > 0) {
      const seatId = hits[0].object.userData.seatId;
      const entry = this.seatGroups.get(seatId);
      if (entry) {
        this.hoveredSeatId = seatId;
        entry.group.scale.set(1.08, 1.08, 1.08);
        this.renderer.domElement.style.cursor = 'pointer';
        if (this.onSeatHover) this.onSeatHover(entry.seatData, clientX, clientY);
      }
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      if (this.onSeatHover) this.onSeatHover(null, 0, 0);
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    if (this.controls && this.controls.enabled) {
      this.controls.update();
    }
    this.renderer.render(this.scene, this.camera);
  }

  renderFallback2D(layout) {
    this.container.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'fallback-grid';
    wrapper.innerHTML = `<div style="margin-bottom:1rem;color:#93c5fd;font-size:0.85rem;">2D Fallback Mode (WebGL unavailable) — SCREEN THIS WAY</div>`;

    const rows = new Map();
    for (const s of layout.seats) {
      if (!rows.has(s.rowLabel)) rows.set(s.rowLabel, []);
      rows.get(s.rowLabel).push(s);
    }

    const colorMap = {
      AVAILABLE: '#22c55e',
      HELD_BY_ME: '#3b82f6',
      HELD_BY_OTHER: '#eab308',
      BOOKED: '#ef4444',
      BLOCKED: '#6b7280'
    };

    for (const [label, seats] of rows.entries()) {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'fallback-row';
      rowDiv.innerHTML = `<span style="width:24px;font-weight:700;color:var(--text-secondary);">${label}</span>`;
      for (const s of seats) {
        const btn = document.createElement('button');
        btn.className = 'fallback-seat';
        btn.style.background = colorMap[s.status] || '#22c55e';
        btn.textContent = s.seatNumber;
        btn.title = `${s.seatCode} (${s.category}) - ₹${s.price}`;
        btn.addEventListener('click', () => this.onSeatClick && this.onSeatClick(s));
        rowDiv.appendChild(btn);
      }
      wrapper.appendChild(rowDiv);
    }
    this.container.appendChild(wrapper);
  }
}
