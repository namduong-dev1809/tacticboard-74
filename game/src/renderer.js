// Three.js WebGLRenderer, golden afternoon lighting & 2048x2048 soft shadows, wide TV broadcast camera,
// Telstar ball + altitude ground shadow + dotted drop-line, 3D curved chalk shot ribbon, and chalk pass lanes.
import * as THREE from '../vendor/three.module.min.js';
import { PALETTE, PITCH } from './config.js';
import { createSoftShadowTexture, createTelstarTexture } from './textures.js';
import { Stadium3D } from './stadium.js';
import { PlayerRig3D } from './players.js';

export class BroadcastRenderer3D {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.world = world;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#62A2DA');
    this.scene.fog = new THREE.Fog('#DEE6EC', 185, 360);

    // Edge-to-edge golden-hour TV broadcast camera framing BOTH 3D goals 100% cleanly
    this.camera = new THREE.PerspectiveCamera(36.8, 1280 / 800, 0.5, 420);
    this.camPos = new THREE.Vector3(0, 28.0, 64.2);
    this.camTarget = new THREE.Vector3(0, 0.8, -3.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.cameraOverride = null;

    this._buildEnvironmentMap();
    this._setupLighting();
    this.stadium = new Stadium3D(this.scene, world.homeClub, world.awayClub);
    this._buildBall();
    this._buildTacticalOverlays();
    this._buildRain();
    this._lastWeatherId = null;

    this.playerRigs = [];
    this.rebuildPlayerRigs();
    this.resize(window.innerWidth, window.innerHeight);
  }

  _buildEnvironmentMap() {
    // Procedural golden-hour IBL sky/sun/turf environment map so goalposts, leather ball & jerseys catch real reflections
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0.0, '#2B68B8');
    g.addColorStop(0.35, '#78B6E8');
    g.addColorStop(0.49, '#FCE3B2');
    g.addColorStop(0.54, '#E8C58E');
    g.addColorStop(0.65, '#3A7446');
    g.addColorStop(1.0, '#1D4226');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);

    // Warm golden sun disc in upper-west sky for crisp specular highlights
    const sunGrad = ctx.createRadialGradient(54, 42, 2, 54, 42, 28);
    sunGrad.addColorStop(0, 'rgba(255, 252, 235, 1.0)');
    sunGrad.addColorStop(0.3, 'rgba(255, 224, 150, 0.85)');
    sunGrad.addColorStop(1, 'rgba(255, 210, 130, 0.0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(20, 10, 70, 70);

    const eqTex = new THREE.CanvasTexture(c);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    eqTex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(eqTex).texture;
    eqTex.dispose();
    pmrem.dispose();
  }

  _setupLighting() {
    // Lower cinematic 28-deg golden-hour sun casting long, dramatic, soft 2048x2048 shadows across the grass
    const sun = new THREE.DirectionalLight('#FFD994', 3.35);
    sun.position.set(-56, 32, 26);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 14;
    sun.shadow.camera.far = 175;
    const d = 46;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = 34;
    sun.shadow.camera.bottom = -34;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.038;
    sun.shadow.radius = 2.6;
    this.sunLight = sun;
    this.scene.add(sun);

    // Cool cerulean sky + deep emerald turf bounce hemisphere light
    const hemi = new THREE.HemisphereLight('#A8D5FF', '#285A34', 1.18);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    // Warm golden backlight rim from east end separating players & goal nets from the stands
    const rim = new THREE.DirectionalLight('#FFC675', 0.92);
    rim.position.set(50, 22, -30);
    this.rimLight = rim;
    this.scene.add(rim);

    // Focused overhead stadium floodlight pool for FLOODLIT NIGHT & NIGHT RAIN (keeps pitch glowing while stands fall into twilight)
    const floodSpot = new THREE.SpotLight('#EBF4FF', 0, 125, Math.PI * 0.34, 0.72, 0.75);
    floodSpot.position.set(0, 46, 8);
    floodSpot.target.position.set(0, 0, 0);
    this.floodSpot = floodSpot;
    this.scene.add(floodSpot);
    this.scene.add(floodSpot.target);
  }

  _buildRain() {
    // 480 diagonal 3D rain streaks rendered via InstancedMesh for NIGHT RAIN atmosphere
    const count = 480;
    const geo = new THREE.CylinderGeometry(0.022, 0.022, 2.35, 4);
    const mat = new THREE.MeshBasicMaterial({
      color: '#D8EEFF',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainInst = new THREE.InstancedMesh(geo, mat, count);
    this.rainInst.visible = false;
    this.rainDummy = new THREE.Object3D();
    this.rainDrops = Array.from({ length: count }, (_, i) => ({
      x: ((i * 73.13) % 86) - 43,
      y: ((i * 19.37) % 26) + 1.5,
      z: ((i * 41.79) % 58) - 29,
      speed: 24 + (i % 7) * 2.2,
    }));
    this.scene.add(this.rainInst);

    // 96 delicate wet-turf rain-splash micro-ripples on the pitch surface during NIGHT RAIN
    const splashCount = 96;
    const splashGeo = new THREE.RingGeometry(0.075, 0.11, 12);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      color: '#D6ECFF',
      transparent: true,
      opacity: 0.20,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rainSplashInst = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
    this.rainSplashInst.visible = false;
    this.rainSplashes = Array.from({ length: splashCount }, (_, i) => ({
      x: ((i * 47.29) % 66) - 33,
      z: ((i * 29.71) % 42) - 21,
      phase: (i * 0.37) % 1,
    }));
    this.scene.add(this.rainSplashInst);
  }

  _applyWeatherIfChanged() {
    const preset = this.world.weather;
    if (!preset || preset.id === this._lastWeatherId) return;
    this._lastWeatherId = preset.id;

    this.scene.background.set(preset.skyColor);
    this.scene.fog.color.set(preset.fogColor);
    this.scene.fog.near = preset.fogNear;
    this.scene.fog.far = preset.fogFar;
    this.renderer.toneMappingExposure = preset.exposure;

    this.sunLight.color.set(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.sunLight.position.set(preset.sunPos[0], preset.sunPos[1], preset.sunPos[2]);

    this.hemiLight.color.set(preset.hemiSky);
    this.hemiLight.groundColor.set(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;

    this.rimLight.color.set(preset.rimColor);
    this.rimLight.intensity = preset.rimIntensity;
    if (this.floodSpot) {
      this.floodSpot.intensity = preset.floodSpotIntensity ?? 0;
    }

    this.stadium.applyWeather(preset);
    if (this.rainInst) this.rainInst.visible = preset.rainIntensity > 0;
    if (this.rainSplashInst) this.rainSplashInst.visible = preset.rainIntensity > 0;
  }

  _updateRain(dt) {
    const preset = this.world.weather;
    if (!this.rainInst || !preset || preset.rainIntensity <= 0) return;
    for (let i = 0; i < this.rainDrops.length; i++) {
      const d = this.rainDrops[i];
      d.y -= d.speed * dt;
      d.x += 4.2 * dt;
      if (d.y < 0.5) {
        d.y = 27.5;
        d.x = ((i * 73.13 + this.world.timeSec * 11) % 86) - 43;
      }
      this.rainDummy.position.set(d.x, d.y, d.z);
      this.rainDummy.rotation.set(0, 0, -0.18);
      this.rainDummy.scale.set(1, 1, 1);
      this.rainDummy.updateMatrix();
      this.rainInst.setMatrixAt(i, this.rainDummy.matrix);
    }
    this.rainInst.instanceMatrix.needsUpdate = true;

    if (this.rainSplashInst) {
      for (let i = 0; i < this.rainSplashes.length; i++) {
        const s = this.rainSplashes[i];
        s.phase = (s.phase + dt * 2.6) % 1;
        const scale = 0.45 + s.phase * 0.72;
        this.rainDummy.position.set(s.x, 0.035, s.z);
        this.rainDummy.rotation.set(0, 0, 0);
        this.rainDummy.scale.set(scale, 1, scale);
        this.rainDummy.updateMatrix();
        this.rainSplashInst.setMatrixAt(i, this.rainDummy.matrix);
      }
      this.rainSplashInst.instanceMatrix.needsUpdate = true;
    }
  }

  _buildBall() {
    const tex = createTelstarTexture();
    const geo = new THREE.SphereGeometry(PITCH.ballRadius * 1.22, 28, 22);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.34,
      metalness: 0.05,
      envMapIntensity: 1.25,
    });
    this.ballMesh = new THREE.Mesh(geo, mat);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    // Feathered optical penumbra ground shadow projected beneath ball (widens & softens with altitude)
    this.ballShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH.ballRadius * 3.1, PITCH.ballRadius * 3.1),
      new THREE.MeshBasicMaterial({
        map: createSoftShadowTexture(),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.032;
    this.scene.add(this.ballShadow);

    // Altitude shadow halo + golden outer target reticle on the turf when ball is airborne (Rematch/RL clarity!)
    this.ballAltitudeRing = new THREE.Group();
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(PITCH.ballRadius * 1.15, PITCH.ballRadius * 1.48, 22),
      new THREE.MeshBasicMaterial({
        color: '#FCFBF5',
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    innerRing.rotation.x = -Math.PI / 2;
    this.ballAltitudeRing.add(innerRing);

    const outerReticle = new THREE.Mesh(
      new THREE.RingGeometry(PITCH.ballRadius * 1.82, PITCH.ballRadius * 2.08, 24),
      new THREE.MeshBasicMaterial({
        color: '#F4C430',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    outerReticle.rotation.x = -Math.PI / 2;
    this.ballAltitudeRing.add(outerReticle);

    this.ballAltitudeRing.position.y = 0.038;
    this.ballAltitudeRing.visible = false;
    this.scene.add(this.ballAltitudeRing);

    // Vertical dotted chalk drop-line from airborne ball to its ground shadow
    const dropGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 1, 0),
    ]);
    const dropMat = new THREE.LineDashedMaterial({
      color: '#FCFBF5',
      dashSize: 0.38,
      gapSize: 0.28,
      transparent: true,
      opacity: 0.9,
    });
    this.altitudeDropLine = new THREE.Line(dropGeo, dropMat);
    this.altitudeDropLine.visible = false;
    this.scene.add(this.altitudeDropLine);
  }

  _buildTacticalOverlays() {
    // 1. 3D curved chalk trajectory ribbon for rising shots
    this.shotRibbonGeo = new THREE.BufferGeometry();
    this.shotRibbonMat = new THREE.MeshBasicMaterial({
      color: '#FFFDF5',
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shotRibbonMesh = new THREE.Mesh(this.shotRibbonGeo, this.shotRibbonMat);
    this.shotRibbonMesh.visible = false;
    this.scene.add(this.shotRibbonMesh);

    // Core bright ribbon centerline
    this.shotCoreMat = new THREE.LineBasicMaterial({ color: '#F4C430', transparent: true, opacity: 0.95 });
    this.shotCoreLine = new THREE.Line(new THREE.BufferGeometry(), this.shotCoreMat);
    this.shotCoreLine.visible = false;
    this.scene.add(this.shotCoreLine);

    // 2. Dashed chalk pass-lane arrow (live preview to target receiver)
    this.passLaneGroup = new THREE.Group();
    this.passLaneGroup.position.y = 0.06;
    this.passLaneGroup.visible = false;
    this.scene.add(this.passLaneGroup);

    // 3. Pass-chain chalk buildup web (up to 5 recent passes)
    this.chainGroup = new THREE.Group();
    this.chainGroup.position.y = 0.055;
    this.scene.add(this.chainGroup);

    // 3b. Physical PRESS TRAP shadow wedges projected on the turf from pressing defenders toward the ball
    this.pressTrapGroup = new THREE.Group();
    this.pressTrapGroup.position.y = 0.044;
    this.scene.add(this.pressTrapGroup);

    // 4. Subtle turf-dust puffs under sprinting boots
    const dustCount = 48;
    const dustGeo = new THREE.SphereGeometry(0.18, 6, 5);
    const dustMat = new THREE.MeshBasicMaterial({
      color: '#E7DEC8',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.dustInst = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    this.dustItems = Array.from({ length: dustCount }, () => ({
      x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0,
    }));
    this.dustCursor = 0;
    this.dustDummy = new THREE.Object3D();
    this.scene.add(this.dustInst);
  }

  rebuildPlayerRigs() {
    for (const rig of this.playerRigs) {
      this.scene.remove(rig.root);
    }
    this.playerRigs = this.world.players.map((p, idx) => {
      const club = p.team === 0 ? this.world.homeClub : this.world.awayClub;
      const rig = new PlayerRig3D(p, club, idx);
      this.scene.add(rig.root);
      return rig;
    });
    this.stadium.recolorFans(this.world.homeClub, this.world.awayClub);
  }

  resize(width, height) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _updateShotRibbon(trail) {
    if (!trail || trail.length < 2) {
      this.shotRibbonMesh.visible = false;
      this.shotCoreLine.visible = false;
      return;
    }

    const n = trail.length;
    const positions = new Float32Array(n * 2 * 3);
    const indices = [];
    const corePts = [];

    for (let i = 0; i < n; i++) {
      const pt = trail[i];
      const t = i / (n - 1);
      const halfW = 0.12 + t * 0.46;
      // Ribbon vertical/tilted spread so it reads boldly from broadcast camera
      positions[i * 6 + 0] = pt.x;
      positions[i * 6 + 1] = pt.y + halfW * 0.65;
      positions[i * 6 + 2] = pt.z - halfW * 0.45;

      positions[i * 6 + 3] = pt.x;
      positions[i * 6 + 4] = Math.max(0.06, pt.y - halfW * 0.65);
      positions[i * 6 + 5] = pt.z + halfW * 0.45;

      corePts.push(new THREE.Vector3(pt.x, pt.y, pt.z));

      if (i < n - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    this.shotRibbonGeo.dispose();
    this.shotRibbonGeo = new THREE.BufferGeometry();
    this.shotRibbonGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.shotRibbonGeo.setIndex(indices);
    this.shotRibbonMesh.geometry = this.shotRibbonGeo;
    this.shotRibbonMesh.visible = true;

    this.shotCoreLine.geometry.dispose();
    this.shotCoreLine.geometry = new THREE.BufferGeometry().setFromPoints(corePts);
    this.shotCoreLine.visible = true;
  }

  _rebuildDashedChalkArrow(group, fromX, fromZ, toX, toZ, color = '#FCFBF5', width = 0.24) {
    while (group.children.length > 0) {
      const child = group.children.pop();
      child.geometry?.dispose();
    }
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.0) return;

    const nx = dx / dist;
    const nz = dz / dist;
    const angle = Math.atan2(dx, dz);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const dashLen = 1.25;
    const gapLen = 0.85;
    for (let d = 1.6; d < dist - 2.1; d += dashLen + gapLen) {
      const segLen = Math.min(dashLen, dist - 2.1 - d);
      if (segLen <= 0.2) break;
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(width, segLen), mat);
      seg.rotation.x = -Math.PI / 2;
      seg.rotation.z = angle;
      seg.position.set(fromX + nx * (d + segLen / 2), 0, fromZ + nz * (d + segLen / 2));
      group.add(seg);
    }

    // Chalk arrowhead near target
    const headShape = new THREE.Shape();
    headShape.moveTo(0, 1.15);
    headShape.lineTo(-0.78, -0.58);
    headShape.lineTo(0.78, -0.58);
    headShape.closePath();
    const head = new THREE.Mesh(new THREE.ShapeGeometry(headShape), mat);
    head.rotation.x = -Math.PI / 2;
    head.rotation.z = angle;
    head.position.set(toX - nx * 1.75, 0.008, toZ - nz * 1.75);
    group.add(head);
  }

  _updateChainWeb(segments) {
    while (this.chainGroup.children.length > 0) {
      const child = this.chainGroup.children.pop();
      child.geometry?.dispose();
    }
    if (!segments || segments.length === 0) return;

    const lineMat = new THREE.MeshBasicMaterial({
      color: '#FFFDF5',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nodeMat = new THREE.MeshBasicMaterial({
      color: '#F4C430',
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const headShape = new THREE.Shape();
    headShape.moveTo(0, 0.95);
    headShape.lineTo(-0.62, -0.48);
    headShape.lineTo(0.62, -0.48);
    headShape.closePath();

    for (const seg of segments) {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) continue;
      const nx = dx / dist;
      const nz = dz / dist;
      const angle = Math.atan2(dx, dz);

      const dashLen = 1.45;
      const gapLen = 0.7;
      for (let d = 0.7; d < dist - 2.0; d += dashLen + gapLen) {
        const len = Math.min(dashLen, dist - 2.0 - d);
        if (len <= 0.2) break;
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.36, len), lineMat);
        strip.rotation.x = -Math.PI / 2;
        strip.rotation.z = angle;
        strip.position.set(seg.x1 + nx * (d + len / 2), 0, seg.z1 + nz * (d + len / 2));
        this.chainGroup.add(strip);
      }

      // 3D chalk arrowhead pointing pass direction
      const head = new THREE.Mesh(new THREE.ShapeGeometry(headShape), nodeMat);
      head.rotation.x = -Math.PI / 2;
      head.rotation.z = angle;
      head.position.set(seg.x2 - nx * 1.55, 0.008, seg.z2 - nz * 1.55);
      this.chainGroup.add(head);

      // Chalk node circle at pass origin
      const node = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.78, 18), nodeMat);
      node.rotation.x = -Math.PI / 2;
      node.position.set(seg.x1, 0.006, seg.z1);
      this.chainGroup.add(node);
    }
  }

  _updatePressTraps() {
    while (this.pressTrapGroup.children.length > 0) {
      const child = this.pressTrapGroup.children.pop();
      child.geometry?.dispose();
    }
    if (this.world.phase !== 'play') return;

    const b = this.world.ball;
    const pressers = this.world.players.filter((p) => p.isPressing);
    if (pressers.length === 0) return;

    const coneMat = new THREE.MeshBasicMaterial({
      color: '#F4C430',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const edgeMat = new THREE.MeshBasicMaterial({
      color: '#E04A2B',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    for (const p of pressers) {
      const dx = b.x - p.x;
      const dz = b.z - p.z;
      const dist = Math.min(9.5, Math.max(3.5, Math.hypot(dx, dz)));
      const angle = Math.atan2(dx, dz);
      const halfSpread = 2.6;

      // Sweeping triangular press-trap shadow wedge on the turf pointing straight toward the ball/carrier
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(-halfSpread, -dist);
      shape.lineTo(halfSpread, -dist);
      shape.closePath();

      const wedge = new THREE.Mesh(new THREE.ShapeGeometry(shape), coneMat);
      wedge.rotation.x = -Math.PI / 2;
      wedge.rotation.z = angle;
      wedge.position.set(p.x, 0, p.z);
      this.pressTrapGroup.add(wedge);

      // Outer crimson pressure arc edge facing the ball
      const arc = new THREE.Mesh(new THREE.RingGeometry(dist - 0.24, dist, 14, 1, -0.34, 0.68), edgeMat);
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = angle - Math.PI / 2;
      arc.position.set(p.x, 0.004, p.z);
      this.pressTrapGroup.add(arc);
    }
  }

  _updateDust(dt) {
    // Emit subtle turf dust behind sprinting players
    for (const p of this.world.players) {
      const spd = Math.hypot(p.vx, p.vz);
      if (spd > 8.6 && Math.random() < 0.22) {
        const item = this.dustItems[this.dustCursor];
        this.dustCursor = (this.dustCursor + 1) % this.dustItems.length;
        item.x = p.x - (p.vx / spd) * 0.5 + (Math.random() - 0.5) * 0.3;
        item.y = 0.16;
        item.z = p.z - (p.vz / spd) * 0.5 + (Math.random() - 0.5) * 0.3;
        item.vx = -p.vx * 0.12;
        item.vy = 0.9 + Math.random() * 0.6;
        item.vz = -p.vz * 0.12;
        item.life = 0.45;
      }
    }

    for (let i = 0; i < this.dustItems.length; i++) {
      const d = this.dustItems[i];
      if (d.life > 0) {
        d.life -= dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        const s = Math.max(0.01, d.life * 2.1);
        this.dustDummy.position.set(d.x, d.y, d.z);
        this.dustDummy.scale.set(s, s * 0.7, s);
      } else {
        this.dustDummy.position.set(0, -10, 0);
        this.dustDummy.scale.set(0.001, 0.001, 0.001);
      }
      this.dustDummy.updateMatrix();
      this.dustInst.setMatrixAt(i, this.dustDummy.matrix);
    }
    this.dustInst.instanceMatrix.needsUpdate = true;
  }

  render(dt) {
    // Process world visual events
    while (this.world.events.length > 0) {
      const ev = this.world.events.shift();
      if (ev.type === 'clubsChanged') {
        this.rebuildPlayerRigs();
      } else if (ev.type === 'goalNetBulge') {
        this.stadium.triggerGoalNetBulge(ev.side, ev.impactY, ev.impactZ, 1.25);
      } else if (ev.type === 'celebration') {
        this.stadium.triggerCelebration(1.0, ev.side);
      }
    }

    // Apply dynamic weather & update stadium animations (flags, net bulge, leaping crowd, confetti)
    this._applyWeatherIfChanged();
    this.stadium.update(dt, this.world.timeSec);
    this._updateRain(dt);

    // Update 14 articulated 3D players
    for (let i = 0; i < this.world.players.length; i++) {
      const p = this.world.players[i];
      const rig = this.playerRigs[i];
      if (rig) {
        rig.update(p, this.world.phase === 'play' && p.id === this.world.controlledPlayerId, this.world.timeSec);
      }
    }

    // Update Telstar ball + altitude ground shadow + vertical dotted drop-line
    const b = this.world.ball;
    this.ballMesh.position.set(b.x, b.y, b.z);
    this.ballMesh.rotation.set(b.rotX, 0, b.rotZ);

    const altitude = Math.max(0, b.y - PITCH.ballRadius);
    this.ballShadow.position.set(b.x, 0.032, b.z);
    const shadowScale = Math.max(0.55, 1.0 - altitude * 0.065);
    this.ballShadow.scale.set(shadowScale, shadowScale, 1);
    this.ballShadow.material.opacity = Math.max(0.28, 0.58 - altitude * 0.045);

    if (altitude > 0.35) {
      this.ballAltitudeRing.visible = true;
      this.ballAltitudeRing.position.set(b.x, 0.038, b.z);
      this.altitudeDropLine.visible = true;
      const posAttr = this.altitudeDropLine.geometry.attributes.position;
      posAttr.setXYZ(0, b.x, 0.05, b.z);
      posAttr.setXYZ(1, b.x, b.y - PITCH.ballRadius * 0.8, b.z);
      posAttr.needsUpdate = true;
      this.altitudeDropLine.computeLineDistances();
    } else {
      this.ballAltitudeRing.visible = false;
      this.altitudeDropLine.visible = false;
    }

    // Update 3D curved chalk shot ribbon
    this._updateShotRibbon(b.trail);

    // Update chalk pass-lane arrow preview
    if (this.world.passLanePreview) {
      const pl = this.world.passLanePreview;
      this.passLaneGroup.visible = true;
      this._rebuildDashedChalkArrow(this.passLaneGroup, pl.fromX, pl.fromZ, pl.toX, pl.toZ, '#FFFDF5', 0.36);
    } else {
      this.passLaneGroup.visible = false;
    }

    // Update chalk pass-chain buildup web
    this._updateChainWeb(this.world.passChain.segments);

    // Update physical PRESS TRAP shadow cones on the turf
    this._updatePressTraps();

    // Update turf dust
    this._updateDust(dt);

    // Broadcast camera: wide view framing BOTH goals & terraces edge-to-edge, subtle follow during play
    if (this.cameraOverride) {
      this.camera.position.copy(this.cameraOverride.pos);
      this.camera.lookAt(this.cameraOverride.target);
    } else if (this.world.phase === 'goal' && this.world.lastGoal) {
      // Automatic FC26-style Goal Pro-Cam swooping behind the scorer toward the bulging net & erupting stand
      const dir = this.world.lastGoal.team === 0 ? 1 : -1;
      const desiredPos = new THREE.Vector3(dir * 15.0, 9.6, 22.8);
      const desiredTarget = new THREE.Vector3(dir * 31.5, 2.5, -1.8);
      this.camPos.lerp(desiredPos, Math.min(1, dt * 4.5));
      this.camTarget.lerp(desiredTarget, Math.min(1, dt * 5.0));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
    } else if (this.world.proLock.enabled && this.world.proLock.proCamera) {
      // FC26-style behind-the-player Pro-Cam tracking the locked footballer toward the attacking goal
      const locked = this.world.proLock.getLockedPlayer(this.world);
      const px = locked ? locked.x : b.x;
      const pz = locked ? locked.z : b.z;
      const desiredPos = new THREE.Vector3(px - 16.5, 9.8, pz + 7.5);
      const desiredTarget = new THREE.Vector3(Math.min(PITCH.halfL, px + 14), 1.8, pz * 0.45);
      this.camPos.lerp(desiredPos, Math.min(1, dt * 5.0));
      this.camTarget.lerp(desiredTarget, Math.min(1, dt * 5.5));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
    } else {
      const followX = Math.max(-5.5, Math.min(5.5, b.x * 0.16));
      const followZ = Math.max(-2.5, Math.min(2.5, b.z * 0.1));
      const desiredPos = new THREE.Vector3(followX, 27.6, 62.6 + followZ * 0.4);
      const desiredTarget = new THREE.Vector3(followX * 0.55, 0.8, -3.2 + followZ * 0.45);
      this.camPos.lerp(desiredPos, Math.min(1, dt * 3.5));
      this.camTarget.lerp(desiredTarget, Math.min(1, dt * 4.0));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
