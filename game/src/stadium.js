// 3D 1974 sunlit broadcast stadium: pitch, 4-sided terraces, canopy, towers, ad-boards, waving flags,
// two 3D goals with vertex-deformable diamond-mesh nets, 2,600+ animated InstancedMesh fans, and 450 3D confetti quads.
import * as THREE from '../vendor/three.module.min.js';
import { AD_BOARDS, PALETTE, PITCH, createRng } from './config.js';
import {
  createAdBoardTexture,
  createBeamGradientTexture,
  createConcreteTexture,
  createFloodlightHaloTexture,
  createNetTexture,
  createPitchBumpMap,
  createPitchRoughnessMap,
  createPitchTexture,
  createPitchWetRoughnessMap,
} from './textures.js';

export class Stadium3D {
  constructor(scene, homeClub, awayClub) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.flags = [];
    this.standFlags = [];
    this.beamMats = [];
    this.haloMats = [];
    this.skyMesh = null;
    this.pitchMat = null;
    this.nets = {};
    this.fans = null;
    this.confetti = null;
    this.celebrationWave = 0;
    this.confettiActive = 0;

    this._buildSkyDome();
    this._buildPitchAndApron();
    this._buildAdBoards();
    this._buildGoals();
    this._buildCornerFlags();
    this._buildTerracesAndCanopy();
    this._buildStandFlagsAndBanners(homeClub, awayClub);
    this._buildPylonTowers();
    this._buildSpectators(homeClub, awayClub);
    this._buildConfetti(homeClub, awayClub);
  }

  _buildSkyDome() {
    const makeSkyTex = (mode) => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      if (mode === 'golden') {
        g.addColorStop(0.0, '#1B52A0');
        g.addColorStop(0.30, '#4B91D2');
        g.addColorStop(0.50, '#9EC8EA');
        g.addColorStop(0.64, '#EBDDC2');
        g.addColorStop(0.74, '#FAD092');
        g.addColorStop(1.0, '#CBBFA8');
      } else if (mode === 'night') {
        g.addColorStop(0.0, '#040B18');
        g.addColorStop(0.38, '#0A1932');
        g.addColorStop(0.66, '#14294A');
        g.addColorStop(0.82, '#1B355C');
        g.addColorStop(1.0, '#0E1C30');
      } else {
        g.addColorStop(0.0, '#050C18');
        g.addColorStop(0.36, '#0C1A2E');
        g.addColorStop(0.66, '#182C46');
        g.addColorStop(0.84, '#243B58');
        g.addColorStop(1.0, '#122034');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);

      if (mode === 'golden') {
        // Warm golden-hour sun bloom on west horizon + sunlit cirrus wisps
        const sunG = ctx.createRadialGradient(110, 152, 4, 110, 152, 72);
        sunG.addColorStop(0, 'rgba(255, 245, 205, 0.72)');
        sunG.addColorStop(0.4, 'rgba(255, 212, 138, 0.28)');
        sunG.addColorStop(1, 'rgba(255, 212, 138, 0)');
        ctx.fillStyle = sunG;
        ctx.fillRect(20, 70, 180, 150);

        ctx.fillStyle = 'rgba(255, 251, 242, 0.44)';
        const clouds = [
          [75, 116, 52, 10], [160, 104, 68, 12], [295, 112, 62, 11],
          [410, 106, 70, 12], [220, 126, 48, 8], [468, 124, 42, 8],
        ];
        for (const [cx, cy, rx, ry] of clouds) {
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'night') {
        // Crisp European Cup night stars + faint stadium horizon glow
        const rng = createRng(7402);
        for (let i = 0; i < 140; i++) {
          const sx = rng() * 512;
          const sy = rng() * 128;
          const a = 0.25 + rng() * 0.65;
          ctx.fillStyle = `rgba(225, 238, 255, ${a.toFixed(2)})`;
          ctx.fillRect(sx, sy, rng() > 0.82 ? 2 : 1.2, rng() > 0.82 ? 2 : 1.2);
        }
      } else {
        // Stormy low rain-cloud deck catching distant stadium light
        const clouds = [
          [60, 96, 84, 18], [185, 88, 96, 20], [320, 94, 90, 19],
          [450, 90, 88, 18], [120, 118, 76, 15], [385, 116, 82, 15],
        ];
        for (const [cx, cy, rx, ry] of clouds) {
          ctx.fillStyle = 'rgba(34, 54, 82, 0.55)';
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Subtle distant parkland treeline silhouette along horizon
      ctx.fillStyle = mode === 'golden' ? '#5D7B5E' : '#0B1828';
      for (let x = 0; x < 512; x += 12) {
        const h = 6 + ((x * 17) % 9);
        ctx.beginPath();
        ctx.arc(x, 166, h, Math.PI, 0);
        ctx.fill();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    this.skyTextures = {
      golden: makeSkyTex('golden'),
      night: makeSkyTex('night'),
      rain: makeSkyTex('rain'),
    };
    const skyGeo = new THREE.SphereGeometry(260, 28, 16);
    const skyMat = new THREE.MeshBasicMaterial({ map: this.skyTextures.golden, side: THREE.BackSide, depthWrite: false });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh = sky;
    this.root.add(sky);
  }

  _buildPitchAndApron() {
    // Outer stadium floor slab (lush dark-emerald perimeter grass instead of dead beige concrete)
    const baseGeo = new THREE.PlaneGeometry(175, 130);
    const baseMat = new THREE.MeshStandardMaterial({ color: '#215B34', roughness: 0.92, metalness: 0.0 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.04;
    base.receiveShadow = true;
    this.root.add(base);

    // Warm 1974 terracotta perimeter track framing the grass apron
    const trackMat = new THREE.MeshStandardMaterial({ color: '#9C5D43', roughness: 0.92 });
    const trackSlab = new THREE.Mesh(new THREE.PlaneGeometry(82, 55.5), trackMat);
    trackSlab.rotation.x = -Math.PI / 2;
    trackSlab.position.y = -0.015;
    trackSlab.receiveShadow = true;
    this.root.add(trackSlab);

    // Textured pitch (margin matches textures.js: 96px on 2048 => ~68 / (1856/2048) = 75.04, 64px on 1024 => 44 / (896/1024) = 50.28)
    const pitchW = PITCH.length * (2048 / (2048 - 192));
    const pitchD = PITCH.width * (1024 / (1024 - 128));
    const pitchTex = createPitchTexture();
    this.pitchDryRough = createPitchRoughnessMap();
    this.pitchWetRough = createPitchWetRoughnessMap();
    const pitchBump = createPitchBumpMap();
    const pitchGeo = new THREE.PlaneGeometry(pitchW, pitchD);
    const pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughnessMap: this.pitchDryRough,
      bumpMap: pitchBump,
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.78,
    });
    this.pitchMat = pitchMat;
    const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.position.y = 0;
    pitchMesh.receiveShadow = true;
    this.root.add(pitchMesh);
  }

  _buildAdBoards() {
    const boardTextures = AD_BOARDS.map((b) => createAdBoardTexture(b.text, b.bg, b.fg, b.accent));
    const backMat = new THREE.MeshStandardMaterial({ color: '#2B332C', roughness: 0.85 });

    // North touchline ad-boards (facing south toward camera)
    const northCount = 12;
    const boardW = 6.2;
    const boardH = 1.35;
    const startX = -((northCount - 1) * boardW) / 2;
    for (let i = 0; i < northCount; i++) {
      const tex = boardTextures[i % boardTextures.length];
      const frontMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(boardW - 0.12, boardH, 0.24),
        [backMat, backMat, backMat, backMat, frontMat, backMat],
      );
      mesh.position.set(startX + i * boardW, boardH / 2, -24.8);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }

    // West & East behind-goal ad-boards
    const sideCount = 7;
    const sideW = 6.2;
    const sideStartZ = -((sideCount - 1) * sideW) / 2;
    for (const side of [-1, 1]) {
      for (let i = 0; i < sideCount; i++) {
        const tex = boardTextures[(i + (side === 1 ? 2 : 0)) % boardTextures.length];
        const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
        const mats = side === -1
          ? [faceMat, backMat, backMat, backMat, backMat, backMat]
          : [backMat, faceMat, backMat, backMat, backMat, backMat];
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, boardH, sideW - 0.12), mats);
        mesh.position.set(side * 37.8, boardH / 2, sideStartZ + i * sideW);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.root.add(mesh);
      }
    }
  }

  _buildGoals() {
    const postMat = new THREE.MeshStandardMaterial({ color: '#FDFBF7', roughness: 0.22, metalness: 0.32, envMapIntensity: 1.4 });
    const stanchionMat = new THREE.MeshStandardMaterial({ color: '#B8C2BC', roughness: 0.35, metalness: 0.55, envMapIntensity: 1.2 });
    const netTex = createNetTexture();
    const netMat = new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      roughness: 0.75,
      alphaTest: 0.12,
    });

    const gW = PITCH.goalWidth;
    const gH = PITCH.goalHeight;
    const gD = PITCH.goalDepth;
    const postR = 0.14;

    for (const side of [-1, 1]) {
      const group = new THREE.Group();
      const goalX = side * PITCH.halfL;
      const backX = goalX + side * gD;

      // Two upright posts
      for (const zSign of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, gH, 14), postMat);
        post.position.set(goalX, gH / 2, zSign * (gW / 2));
        post.castShadow = true;
        group.add(post);

        // Angled back stanchion
        const stGeo = new THREE.CylinderGeometry(0.075, 0.075, Math.hypot(gD, gH), 10);
        const st = new THREE.Mesh(stGeo, stanchionMat);
        st.position.set((goalX + backX) / 2, gH / 2, zSign * (gW / 2));
        st.rotation.z = side * Math.atan2(gD, gH);
        st.castShadow = true;
        group.add(st);

        // Ground back bar
        const groundBar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, gD, 8), stanchionMat);
        groundBar.rotation.z = Math.PI / 2;
        groundBar.position.set((goalX + backX) / 2, 0.08, zSign * (gW / 2));
        group.add(groundBar);
      }

      // Crossbar
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, gW + postR * 2, 14), postMat);
      crossbar.rotation.x = Math.PI / 2;
      crossbar.position.set(goalX, gH, 0);
      crossbar.castShadow = true;
      group.add(crossbar);

      // Top back support bar
      const backTop = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, gW, 10), stanchionMat);
      backTop.rotation.x = Math.PI / 2;
      backTop.position.set(backX - side * 0.35, gH - 0.15, 0);
      group.add(backTop);

      // Vertex-deformable back net mesh
      const backNetGeo = new THREE.PlaneGeometry(gW, gH, 16, 8);
      const basePos = new Float32Array(backNetGeo.attributes.position.array);
      const backNet = new THREE.Mesh(backNetGeo, netMat);
      backNet.position.set(backX, gH / 2, 0);
      backNet.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
      group.add(backNet);

      // Side nets & roof net
      for (const zSign of [-1, 1]) {
        const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(gD, gH, 4, 4), netMat);
        sideNet.position.set((goalX + backX) / 2, gH / 2, zSign * (gW / 2));
        group.add(sideNet);
      }
      const roofNet = new THREE.Mesh(new THREE.PlaneGeometry(gD, gW, 4, 8), netMat);
      roofNet.rotation.x = Math.PI / 2;
      roofNet.position.set((goalX + backX) / 2, gH - 0.05, 0);
      group.add(roofNet);

      // Golden-white impact shock-ring when ball smashes into net
      const impactGroup = new THREE.Group();
      const ringA = new THREE.Mesh(
        new THREE.RingGeometry(0.62, 0.96, 20),
        new THREE.MeshBasicMaterial({ color: '#FFFDF5', transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
      );
      const ringB = new THREE.Mesh(
        new THREE.RingGeometry(1.18, 1.44, 20),
        new THREE.MeshBasicMaterial({ color: '#F4C430', transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
      );
      impactGroup.add(ringA, ringB);
      impactGroup.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
      impactGroup.visible = false;
      group.add(impactGroup);

      this.nets[side] = {
        mesh: backNet,
        geo: backNetGeo,
        basePos,
        impactGroup,
        bulge: 0,
        impactY: gH * 0.55,
        impactZ: 0,
        phase: 0,
      };

      this.root.add(group);
    }
  }

  triggerGoalNetBulge(side, impactY = 1.6, impactZ = 0, strength = 1.15) {
    const net = this.nets[side];
    if (!net) return;
    net.bulge = Math.max(net.bulge, strength);
    net.impactY = Math.max(0.4, Math.min(PITCH.goalHeight - 0.2, impactY));
    net.impactZ = Math.max(-PITCH.goalHalfW + 0.4, Math.min(PITCH.goalHalfW - 0.4, impactZ));
    net.phase = 0;
  }

  _buildCornerFlags() {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#FAF8F2', roughness: 0.4 });
    const flagMat = new THREE.MeshStandardMaterial({
      color: '#E04A2B',
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const corners = [
      [-PITCH.halfL, -PITCH.halfW],
      [PITCH.halfL, -PITCH.halfW],
      [PITCH.halfL, PITCH.halfW],
      [-PITCH.halfL, PITCH.halfW],
    ];
    for (const [cx, cz] of corners) {
      const g = new THREE.Group();
      g.position.set(cx, 0, cz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 8), poleMat);
      pole.position.y = 0.95;
      pole.castShadow = true;
      g.add(pole);

      const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.48, 4, 1), flagMat);
      pennant.position.set(0.43, 1.66, 0);
      g.add(pennant);
      this.flags.push(pennant);
      this.root.add(g);
    }
  }

  _buildTerracesAndCanopy() {
    const concreteTex = createConcreteTexture();
    const concreteMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.9 });
    const wallMat = new THREE.MeshStandardMaterial({ color: '#DDD6C6', roughness: 0.85 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#27352B', roughness: 0.6, metalness: 0.3 });

    // North main grandstand (12 stepped concrete rows)
    const northRows = 12;
    const northWidth = 86;
    for (let r = 0; r < northRows; r++) {
      const stepH = 1.05;
      const stepD = 1.45;
      const y = 0.7 + r * stepH;
      const z = -26.8 - r * stepD;
      const step = new THREE.Mesh(new THREE.BoxGeometry(northWidth, stepH + 0.5, stepD + 0.1), concreteMat);
      step.position.set(0, y / 2, z);
      step.receiveShadow = true;
      step.castShadow = true;
      this.root.add(step);
    }
    // North back wall
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(northWidth, 16, 1.4), wallMat);
    northWall.position.set(0, 8, -26.8 - northRows * 1.45 - 0.5);
    northWall.receiveShadow = true;
    this.root.add(northWall);

    // Iconic 1974 cantilevered stadium roof canopy over North grandstand
    const canopyMat = new THREE.MeshStandardMaterial({
      color: PALETTE.canopy,
      roughness: 0.55,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(northWidth + 4, 0.45, 19.5), canopyMat);
    canopy.position.set(0, 17.8, -34.2);
    canopy.rotation.x = 0.12;
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    this.root.add(canopy);

    // Canopy front fascia trim stripe & architectural top roof ribs
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(northWidth + 4.2, 0.85, 0.45),
      new THREE.MeshStandardMaterial({ color: '#2B6E41', roughness: 0.6 }),
    );
    fascia.position.set(0, 16.65, -24.5);
    this.root.add(fascia);

    const roofSeamMat = new THREE.MeshStandardMaterial({ color: '#B7B0A0', roughness: 0.7 });
    for (let x = -40; x <= 40; x += 8) {
      const topRib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.25, 19.3), roofSeamMat);
      topRib.position.set(x, 18.08, -34.2);
      topRib.rotation.x = 0.12;
      this.root.add(topRib);
    }

    // Steel canopy support ribs
    for (let x = -38; x <= 38; x += 12.6) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 19.2), railMat);
      rib.position.set(x, 17.4, -34.2);
      rib.rotation.x = 0.12;
      this.root.add(rib);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 17.5, 10), railMat);
      pillar.position.set(x, 8.75, -43.2);
      this.root.add(pillar);
    }

    // Corner low terrace walls + vintage 1974 forest-green corner banner boards closing the stadium corners
    const cornerBoardTexL = createAdBoardTexture("MUNICH '74", '#1E4D2F', '#F6F1E7', '#F0B429');
    const cornerBoardTexR = createAdBoardTexture("CUP FINAL '74", '#1E4D2F', '#F6F1E7', '#E04A2B');
    for (const side of [-1, 1]) {
      const lowWall = new THREE.Mesh(new THREE.BoxGeometry(11, 4.2, 11), wallMat);
      lowWall.position.set(side * 45.5, 2.1, -33.5);
      lowWall.rotation.y = side * Math.PI * 0.25;
      lowWall.receiveShadow = true;
      this.root.add(lowWall);

      const boardMat = new THREE.MeshStandardMaterial({
        map: side === -1 ? cornerBoardTexL : cornerBoardTexR,
        roughness: 0.65,
      });
      const cornerSign = new THREE.Mesh(
        new THREE.BoxGeometry(10.8, 2.4, 0.45),
        [railMat, railMat, railMat, railMat, boardMat, railMat],
      );
      cornerSign.position.set(side * 42.8, 5.5, -30.5);
      cornerSign.rotation.y = -side * Math.PI * 0.22;
      cornerSign.castShadow = true;
      this.root.add(cornerSign);
    }

    // West & East behind-goal terraced stands (8 rows each)
    const endRows = 8;
    const endSpan = 56;
    for (const side of [-1, 1]) {
      for (let r = 0; r < endRows; r++) {
        const stepH = 1.0;
        const stepD = 1.45;
        const y = 0.65 + r * stepH;
        const x = side * (39.6 + r * stepD);
        const step = new THREE.Mesh(new THREE.BoxGeometry(stepD + 0.1, stepH + 0.5, endSpan), concreteMat);
        step.position.set(x, y / 2, -2);
        step.receiveShadow = true;
        step.castShadow = true;
        this.root.add(step);
      }
      const endWallX = side * (39.6 + endRows * 1.45 + 0.4);
      const endWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11, endSpan), wallMat);
      endWall.position.set(endWallX, 5.5, -2);
      endWall.receiveShadow = true;
      this.root.add(endWall);

      // Forest-green 1974 perimeter cap + architectural concrete pilasters breaking up the end wall
      const endCap = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.72, endSpan + 0.4),
        new THREE.MeshStandardMaterial({ color: '#2B6E41', roughness: 0.65 }),
      );
      endCap.position.set(endWallX, 11.2, -2);
      this.root.add(endCap);
      for (let z = -26; z <= 22; z += 8) {
        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(1.85, 11.0, 0.75), railMat);
        pilaster.position.set(endWallX - side * 0.15, 5.5, z);
        this.root.add(pilaster);
      }
    }

    // South near-side touchline technical benches (coaches/subs) + vintage 1974 broadcast tripod cameras
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(86, 0.95, 0.6), wallMat);
    southWall.position.set(0, 0.48, 25.8);
    this.root.add(southWall);

    const benchColors = ['#E04A2B', '#1D4E89'];
    const skinMat = new THREE.MeshStandardMaterial({ color: '#E8BC96', roughness: 0.8 });
    for (let b = 0; b < 2; b++) {
      const side = b === 0 ? -1 : 1;
      const bx = side * 15.5;
      const bz = 24.4;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.55, 1.0), railMat);
      bench.position.set(bx, 0.35, bz);
      bench.castShadow = true;
      this.root.add(bench);

      const jacketMat = new THREE.MeshStandardMaterial({ color: benchColors[b], roughness: 0.8 });
      for (let s = -2; s <= 2; s++) {
        const subBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.78, 0.42), jacketMat);
        subBody.position.set(bx + s * 1.15, 0.82, bz);
        subBody.castShadow = true;
        this.root.add(subBody);
        const subHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), skinMat);
        subHead.position.set(bx + s * 1.15, 1.38, bz);
        this.root.add(subHead);
      }
    }

    // Two vintage 1974 broadcast tripod cameras along near touchline
    const camMat = new THREE.MeshStandardMaterial({ color: '#242A26', roughness: 0.5, metalness: 0.4 });
    for (const cx of [-4.8, 4.8]) {
      const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.35, 1.15, 6), railMat);
      tripod.position.set(cx, 0.58, 24.5);
      this.root.add(tripod);
      const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.92), camMat);
      camBody.position.set(cx, 1.28, 24.4);
      camBody.castShadow = true;
      this.root.add(camBody);
    }

    for (const side of [-1, 1]) {
      const dugout = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.4, 1.6), canopyMat);
      dugout.position.set(side * 12, 0.72, -26.0);
      dugout.castShadow = true;
      this.root.add(dugout);
    }
  }

  _buildStandFlagsAndBanners(homeClub, awayClub) {
    // 1. Editorial 1974 terrace fascia banners hung along the upper North stand
    const isLight = (hex) => hex.toUpperCase() === '#F3EFE6' || hex.toUpperCase() === '#EBB926';
    const homeTex = createAdBoardTexture(homeClub.name, homeClub.primary, isLight(homeClub.primary) ? '#18221B' : '#FCFBF5', '#18221B');
    const midTex = createAdBoardTexture("CUP FINAL '74", '#18221B', '#F6F1E7', '#F0B429');
    const awayTex = createAdBoardTexture(awayClub.name, awayClub.primary, isLight(awayClub.primary) ? '#18221B' : '#FCFBF5', '#F0B429');

    this.homeBannerMat = new THREE.MeshStandardMaterial({ map: homeTex, roughness: 0.72, side: THREE.DoubleSide });
    this.awayBannerMat = new THREE.MeshStandardMaterial({ map: awayTex, roughness: 0.72, side: THREE.DoubleSide });
    const midBannerMat = new THREE.MeshStandardMaterial({ map: midTex, roughness: 0.72, side: THREE.DoubleSide });

    const bannerSpecs = [
      { x: -24, mat: this.homeBannerMat },
      { x: 0, mat: midBannerMat },
      { x: 24, mat: this.awayBannerMat },
    ];
    for (const b of bannerSpecs) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 1.85), b.mat);
      mesh.position.set(b.x, 7.6, -33.0);
      this.root.add(mesh);
    }

    // 2. 16 animated 3D waving team flags rising above the North & behind-goal stands
    const poleMat = new THREE.MeshStandardMaterial({ color: '#F6F1E7', roughness: 0.55, metalness: 0.15 });
    this.homeFlagMat = new THREE.MeshStandardMaterial({ color: homeClub.primary, roughness: 0.65, side: THREE.DoubleSide });
    this.awayFlagMat = new THREE.MeshStandardMaterial({ color: awayClub.primary, roughness: 0.65, side: THREE.DoubleSide });
    const homeMat = this.homeFlagMat;
    const awayMat = this.awayFlagMat;
    const goldMat = new THREE.MeshStandardMaterial({ color: '#F0B429', roughness: 0.6, side: THREE.DoubleSide });

    const placements = [
      // North terrace (left = Oranje home end, right = Azurri away end)
      { x: -34, y: 11.4, z: -38.5, mat: homeMat, rotY: 0 },
      { x: -26, y: 9.2, z: -35.6, mat: goldMat, rotY: 0.1 },
      { x: -18, y: 12.2, z: -40.0, mat: homeMat, rotY: -0.1 },
      { x: -9, y: 10.2, z: -37.0, mat: homeMat, rotY: 0.05 },
      { x: 9, y: 10.2, z: -37.0, mat: awayMat, rotY: -0.05 },
      { x: 18, y: 12.2, z: -40.0, mat: awayMat, rotY: 0.1 },
      { x: 26, y: 9.2, z: -35.6, mat: goldMat, rotY: -0.1 },
      { x: 34, y: 11.4, z: -38.5, mat: awayMat, rotY: 0 },
      // West & East behind-goal stands (clearly visible in Shot 2 Goal Camera!)
      { x: -46.0, y: 8.2, z: -14, mat: homeMat, rotY: Math.PI / 2 },
      { x: -47.5, y: 9.2, z: 0, mat: goldMat, rotY: Math.PI / 2 },
      { x: -46.0, y: 8.2, z: 14, mat: homeMat, rotY: Math.PI / 2 },
      { x: 45.8, y: 8.0, z: -15, mat: homeMat, rotY: -Math.PI / 2 },
      { x: 47.4, y: 9.4, z: -6, mat: goldMat, rotY: -Math.PI / 2 },
      { x: 45.8, y: 8.2, z: 4, mat: homeMat, rotY: -Math.PI / 2 },
      { x: 47.4, y: 9.2, z: 13, mat: awayMat, rotY: -Math.PI / 2 },
      { x: 44.5, y: 6.8, z: -1, mat: awayMat, rotY: -Math.PI / 2 },
    ];

    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const group = new THREE.Group();
      group.position.set(p.x, p.y, p.z);
      group.rotation.y = p.rotY;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 6), poleMat);
      pole.position.y = 2.3;
      group.add(pole);

      const clothGeo = new THREE.PlaneGeometry(2.8, 1.55, 6, 1);
      clothGeo.translate(1.4, 0, 0);
      const cloth = new THREE.Mesh(clothGeo, p.mat);
      cloth.position.set(0, 3.85, 0);
      group.add(cloth);

      this.root.add(group);
      this.standFlags.push({ group, cloth, clothGeo, baseRotY: p.rotY, phase: i * 0.85 });
    }
  }

  _buildPylonTowers() {
    const steelMat = new THREE.MeshStandardMaterial({ color: '#58625C', roughness: 0.55, metalness: 0.45 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#2B332E', roughness: 0.5, metalness: 0.3 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#FFF7E0' });

    // 4 tall steel-lattice stadium pylons with visible 1974 multi-bulb lamp banks framing the skyline
    const positions = [
      [-43.5, -32.5],
      [43.5, -32.5],
      [-48, 22],
      [48, 22],
    ];
    for (const [px, pz] of positions) {
      const tower = new THREE.Group();
      tower.position.set(px, 0, pz);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.82, 19.0, 8), steelMat);
      mast.position.y = 9.5;
      tower.add(mast);

      for (let h = 5; h <= 15; h += 5) {
        const ring = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 1.5), steelMat);
        ring.position.y = h;
        tower.add(ring);
      }

      const bankGroup = new THREE.Group();
      bankGroup.position.y = 19.6;
      bankGroup.lookAt(0, 4, 0);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.2, 0.55), headMat);
      bankGroup.add(frame);
      // 4x6 glowing floodlight lamp bank array
      for (let r = -1.5; r <= 1.5; r += 1) {
        for (let c = -2.5; c <= 2.5; c += 1) {
          const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.56), bulbMat);
          bulb.position.set(c * 0.82, r * 0.70, 0.3);
          bankGroup.add(bulb);
        }
      }
      // Feathered optical bloom halo around floodlight bank
      const haloTex = createFloodlightHaloTexture();
      const haloMat = new THREE.MeshBasicMaterial({
        map: haloTex,
        color: '#FFE8AD',
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.haloMats.push(haloMat);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), haloMat);
      halo.position.set(0, 0, 0.45);
      bankGroup.add(halo);
      // Soft smooth-fading volumetric floodlight beam angling down toward pitch (never clips canopy)
      const beamAlphaTex = createBeamGradientTexture();
      const beamMat = new THREE.MeshBasicMaterial({
        color: '#FFE8B0',
        alphaMap: beamAlphaTex,
        transparent: true,
        opacity: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.beamMats.push(beamMat);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 6.2, 22, 16, 1, true), beamMat);
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(0, -0.4, 11.4);
      bankGroup.add(beam);
      tower.add(bankGroup);

      this.root.add(tower);
    }
  }

  _buildSpectators(homeClub, awayClub) {
    const rng = createRng(197407);
    const placements = [];

    // North stand: 12 rows x ~115 fans = ~1,380 fans
    for (let r = 0; r < 12; r++) {
      const y = 1.05 + r * 1.05;
      const z = -26.8 - r * 1.45;
      for (let x = -41.5; x <= 41.5; x += 0.72) {
        if (rng() < 0.08) continue;
        placements.push({
          x: x + (rng() - 0.5) * 0.28,
          y,
          z: z + (rng() - 0.5) * 0.24,
          rotY: (rng() - 0.5) * 0.35,
          phase: rng() * Math.PI * 2,
          waveX: x,
          teamBias: x < 0 ? 0.68 : 0.32,
          hasScarf: rng() < 0.42,
        });
      }
    }

    // West & East stands: 8 rows x ~78 fans x 2 = ~1,248 fans (total ~2,628 spectators!)
    for (const side of [-1, 1]) {
      for (let r = 0; r < 8; r++) {
        const y = 1.0 + r * 1.0;
        const x = side * (39.6 + r * 1.45);
        for (let z = -28.5; z <= 24.5; z += 0.68) {
          if (rng() < 0.07) continue;
          placements.push({
            x: x + (rng() - 0.5) * 0.24,
            y,
            z: z + (rng() - 0.5) * 0.24,
            rotY: side === -1 ? Math.PI / 2 : -Math.PI / 2,
            phase: rng() * Math.PI * 2,
            waveX: x,
            teamBias: side === -1 ? 0.78 : 0.22,
            hasScarf: rng() < 0.46,
          });
        }
      }
    }

    const count = placements.length;
    const bodyGeo = new THREE.BoxGeometry(0.46, 0.72, 0.32);
    const headGeo = new THREE.SphereGeometry(0.18, 7, 6);
    const scarfGeo = new THREE.BoxGeometry(0.76, 0.14, 0.12);

    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.0 });
    const headMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.0 });
    const scarfMat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.0 });

    const bodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
    const headInst = new THREE.InstancedMesh(headGeo, headMat, count);
    const scarfInst = new THREE.InstancedMesh(scarfGeo, scarfMat, count);

    const neutralPalette = ['#F6F1E7', '#D9B675', '#4B5A50', '#C45A47', '#3B6E8C', '#7F6B53'];
    const skinTones = ['#F1C6A3', '#E4B18C', '#D19972', '#B77D58', '#8D5B3E'];
    const cHome = new THREE.Color(homeClub.primary);
    const cAway = new THREE.Color(awayClub.primary);
    const cGold = new THREE.Color('#F0B429');
    const cCream = new THREE.Color('#F6F1E7');
    const tmpColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const p = placements[i];
      const pick = rng();
      if (pick < p.teamBias * 0.65) tmpColor.copy(cHome);
      else if (pick < 0.76) tmpColor.copy(cAway);
      else tmpColor.set(neutralPalette[Math.floor(rng() * neutralPalette.length)]);
      bodyInst.setColorAt(i, tmpColor);

      tmpColor.set(skinTones[Math.floor(rng() * skinTones.length)]);
      headInst.setColorAt(i, tmpColor);

      if (p.hasScarf) {
        const sc = rng();
        if (sc < 0.45) tmpColor.copy(cHome);
        else if (sc < 0.78) tmpColor.copy(cAway);
        else if (sc < 0.9) tmpColor.copy(cGold);
        else tmpColor.copy(cCream);
      } else {
        tmpColor.copy(cCream);
      }
      scarfInst.setColorAt(i, tmpColor);
    }

    bodyInst.instanceColor.needsUpdate = true;
    headInst.instanceColor.needsUpdate = true;
    scarfInst.instanceColor.needsUpdate = true;

    this.root.add(bodyInst);
    this.root.add(headInst);
    this.root.add(scarfInst);

    this.fans = {
      count,
      placements,
      bodyInst,
      headInst,
      scarfInst,
      dummy: new THREE.Object3D(),
      homeClub,
      awayClub,
    };

    this._updateSpectators(0, 0);
  }

  applyWeather(preset) {
    if (this.skyMesh && this.skyTextures) {
      this.skyMesh.visible = true;
      this.skyMesh.material.map = this.skyTextures[preset.id] || this.skyTextures.golden;
      this.skyMesh.material.needsUpdate = true;
    }
    if (this.pitchMat) {
      this.pitchMat.roughness = preset.pitchRoughness;
      this.pitchMat.envMapIntensity = preset.pitchEnvIntensity;
      this.pitchMat.roughnessMap = preset.id === 'rain' ? this.pitchWetRough : this.pitchDryRough;
      this.pitchMat.needsUpdate = true;
    }
    const coolNight = preset.id !== 'golden';
    for (const m of this.beamMats) {
      m.opacity = preset.beamOpacity;
      m.color.set(coolNight ? '#CFE6FF' : '#FFE8B0');
    }
    for (const m of this.haloMats) {
      m.opacity = preset.haloOpacity;
      m.color.set(coolNight ? '#DCEEFF' : '#FFE8AD');
    }
  }

  recolorFans(homeClub, awayClub) {
    const isLight = (hex) => hex.toUpperCase() === '#F3EFE6' || hex.toUpperCase() === '#EBB926';
    if (this.homeFlagMat) this.homeFlagMat.color.set(homeClub.primary);
    if (this.awayFlagMat) this.awayFlagMat.color.set(awayClub.primary);
    if (this.homeBannerMat) {
      this.homeBannerMat.map?.dispose();
      this.homeBannerMat.map = createAdBoardTexture(homeClub.name, homeClub.primary, isLight(homeClub.primary) ? '#18221B' : '#FCFBF5', '#18221B');
      this.homeBannerMat.needsUpdate = true;
    }
    if (this.awayBannerMat) {
      this.awayBannerMat.map?.dispose();
      this.awayBannerMat.map = createAdBoardTexture(awayClub.name, awayClub.primary, isLight(awayClub.primary) ? '#18221B' : '#FCFBF5', '#F0B429');
      this.awayBannerMat.needsUpdate = true;
    }
    if (!this.fans) return;
    const rng = createRng(197407);
    const { count, placements, bodyInst, scarfInst } = this.fans;
    const neutralPalette = ['#F6F1E7', '#D9B675', '#4B5A50', '#C45A47', '#3B6E8C', '#7F6B53'];
    const cHome = new THREE.Color(homeClub.primary);
    const cAway = new THREE.Color(awayClub.primary);
    const cGold = new THREE.Color('#F0B429');
    const cCream = new THREE.Color('#F6F1E7');
    const tmpColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const p = placements[i];
      const pick = rng();
      if (pick < p.teamBias * 0.65) tmpColor.copy(cHome);
      else if (pick < 0.76) tmpColor.copy(cAway);
      else tmpColor.set(neutralPalette[Math.floor(rng() * neutralPalette.length)]);
      bodyInst.setColorAt(i, tmpColor);

      if (p.hasScarf) {
        const sc = rng();
        if (sc < 0.45) tmpColor.copy(cHome);
        else if (sc < 0.78) tmpColor.copy(cAway);
        else if (sc < 0.9) tmpColor.copy(cGold);
        else tmpColor.copy(cCream);
      } else {
        tmpColor.copy(cCream);
      }
      scarfInst.setColorAt(i, tmpColor);
    }
    bodyInst.instanceColor.needsUpdate = true;
    scarfInst.instanceColor.needsUpdate = true;
  }

  _buildConfetti(homeClub, awayClub) {
    const count = 460;
    const geo = new THREE.PlaneGeometry(0.65, 0.34);
    const mat = new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.5,
      metalness: 0.05,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    inst.frustumCulled = false;

    const rng = createRng(7474);
    const items = [];
    const colors = [
      new THREE.Color(homeClub.primary),
      new THREE.Color('#F6F1E7'),
      new THREE.Color('#F0B429'),
      new THREE.Color(awayClub.primary),
    ];

    for (let i = 0; i < count; i++) {
      inst.setColorAt(i, colors[i % colors.length]);
      items.push({
        x: (rng() - 0.5) * 82,
        y: 2 + rng() * 19,
        z: -28 + rng() * 50,
        vx: (rng() - 0.5) * 4.5,
        vy: -(1.8 + rng() * 2.8),
        vz: (rng() - 0.5) * 3.5,
        rx: rng() * Math.PI * 2,
        ry: rng() * Math.PI * 2,
        rz: rng() * Math.PI * 2,
        vrx: (rng() - 0.5) * 7,
        vry: (rng() - 0.5) * 7,
      });
    }
    inst.instanceColor.needsUpdate = true;
    inst.visible = false;
    this.root.add(inst);

    this.confetti = {
      count,
      inst,
      items,
      dummy: new THREE.Object3D(),
    };
  }

  triggerCelebration(strength = 1.0, burstSide = 1) {
    this.celebrationWave = Math.max(this.celebrationWave, strength);
    this.confettiActive = Math.max(this.confettiActive, 3.6);
    if (!this.confetti) return;
    const rng = createRng(Math.floor(Math.abs(burstSide * 997 + performance.now()) % 100000) || 42);
    for (const c of this.confetti.items) {
      // Concentrate celebratory paper confetti over pitch & attacking end
      c.x = burstSide * 10 + (rng() - 0.5) * 76;
      c.y = 4 + rng() * 19;
      c.z = -24 + rng() * 44;
    }
    this.confetti.inst.visible = true;
  }

  setDeterministicCelebration(timeSec, burstSide = 1) {
    this.celebrationWave = 1.0;
    this.confettiActive = 3.0;
    if (!this.confetti) return;
    const rng = createRng(197499);
    const { items, inst, dummy } = this.confetti;
    inst.visible = true;
    for (let i = 0; i < items.length; i++) {
      const c = items[i];
      c.x = burstSide * 8 + (rng() - 0.5) * 74;
      c.y = 2.5 + rng() * 16.5;
      c.z = -25 + rng() * 45;
      c.rx = rng() * Math.PI * 2 + timeSec * 2;
      c.ry = rng() * Math.PI * 2 + timeSec * 3;
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(c.rx, c.ry, c.rz);
      dummy.scale.set(1.15, 1.15, 1.15);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this._updateSpectators(timeSec, 1.0);
  }

  _updateSpectators(timeSec, energy) {
    if (!this.fans) return;
    const { count, placements, bodyInst, headInst, scarfInst, dummy } = this.fans;
    for (let i = 0; i < count; i++) {
      const p = placements[i];
      const idleBob = Math.sin(timeSec * 2.4 + p.phase) * 0.04;
      const waveJump = energy > 0.01
        ? Math.abs(Math.sin(timeSec * 6.5 + p.waveX * 0.18 + p.phase * 0.5)) * 0.72 * energy
        : 0;
      const y = p.y + idleBob + waveJump;

      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bodyInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, y + 0.52, p.z);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);

      if (p.hasScarf && (energy > 0.15 || (i % 7 === 0))) {
        const scarfLift = energy > 0.15 ? 0.92 + waveJump * 0.35 : 0.78;
        dummy.position.set(p.x, y + scarfLift, p.z);
        dummy.rotation.set(0, p.rotY, Math.sin(timeSec * 8 + p.phase) * 0.25);
        dummy.scale.set(1, 1, 1);
      } else {
        dummy.position.set(p.x, -50, p.z);
        dummy.scale.set(0.001, 0.001, 0.001);
      }
      dummy.updateMatrix();
      scarfInst.setMatrixAt(i, dummy.matrix);
    }
    bodyInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    scarfInst.instanceMatrix.needsUpdate = true;
  }

  update(dt, timeSec) {
    // Waving corner flags
    for (let i = 0; i < this.flags.length; i++) {
      this.flags[i].rotation.y = Math.sin(timeSec * 4.5 + i * 1.4) * 0.32;
    }

    // Animated 3D team flags waving in the stands (faster surge during goal celebrations)
    const flagSpeed = 4.2 + this.celebrationWave * 4.5;
    const flagAmp = 0.28 + this.celebrationWave * 0.22;
    for (const f of this.standFlags) {
      f.cloth.rotation.y = Math.sin(timeSec * flagSpeed + f.phase) * flagAmp;
      f.group.rotation.z = Math.sin(timeSec * (flagSpeed * 0.6) + f.phase) * (0.08 + this.celebrationWave * 0.14);
    }

    // Vertex-deformable goal net ripple & bulge
    for (const side of [-1, 1]) {
      const net = this.nets[side];
      if (!net) continue;
      if (net.bulge > 0.005) {
        net.phase += dt * 11;
        const pos = net.geo.attributes.position;
        const base = net.basePos;
        const damp = net.bulge;
        for (let i = 0; i < pos.count; i++) {
          const bx = base[i * 3];     // along goal width (Z)
          const by = base[i * 3 + 1]; // along goal height (Y)
          const worldZ = side === 1 ? bx : -bx;
          const worldY = by + PITCH.goalHeight / 2;
          const dist = Math.hypot(worldZ - net.impactZ, worldY - net.impactY);
          const falloff = Math.exp(-dist * dist * 0.09);
          // Pin outer edges to goal frame
          const edgeZ = 1 - Math.pow(Math.abs(bx) / (PITCH.goalWidth / 2), 4);
          const edgeY = 1 - Math.pow(Math.abs(by) / (PITCH.goalHeight / 2), 4);
          const mask = Math.max(0, edgeZ * edgeY);
          const ripple = 1 + Math.sin(net.phase - dist * 1.4) * 0.24;
          const outBulge = -damp * 2.65 * falloff * mask * ripple;
          pos.setZ(i, outBulge);
        }
        pos.needsUpdate = true;
        net.geo.computeVertexNormals();
        if (net.impactGroup) {
          net.impactGroup.visible = damp > 0.25;
          net.impactGroup.position.set(side * (PITCH.halfL + PITCH.goalDepth - 0.15), net.impactY, net.impactZ);
          const s = 0.85 + Math.min(0.6, damp * 0.35);
          net.impactGroup.scale.set(s, s, 1);
        }
        net.bulge = Math.max(0, net.bulge - dt * 0.42);
      } else if (net.impactGroup) {
        net.impactGroup.visible = false;
      }
    }

    // Crowd wave & confetti update
    if (this.celebrationWave > 0) {
      this.celebrationWave = Math.max(0, this.celebrationWave - dt * 0.34);
    }
    this._updateSpectators(timeSec, this.celebrationWave);

    if (this.confetti && this.confettiActive > 0) {
      this.confettiActive = Math.max(0, this.confettiActive - dt);
      const { items, inst, dummy } = this.confetti;
      inst.visible = this.confettiActive > 0.01;
      for (let i = 0; i < items.length; i++) {
        const c = items[i];
        c.x += (c.vx + Math.sin(timeSec * 3 + i) * 1.2) * dt;
        c.y += c.vy * dt;
        c.z += (c.vz + Math.cos(timeSec * 2.6 + i) * 1.0) * dt;
        if (c.y < 0.2) c.y = 18.5;
        c.rx += c.vrx * dt;
        c.ry += c.vry * dt;
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(c.rx, c.ry, c.rz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }
}
