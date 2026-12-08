// Articulated 3D footballers (head, sculpted hair, collared numbered jersey torso, shorts, articulated legs/arms),
// dynamic sprinting/kicking/diving-keeper/celebration poses, plus 3D turf stamina arcs & golden press rings.
import * as THREE from '../vendor/three.module.min.js';
import { createJerseyTexture, createSoftShadowTexture } from './textures.js';

const SKIN_TONES = ['#F5CFAF', '#E9BA94', '#D9A37A', '#C38860', '#F7D7BA', '#D2986F', '#EEBE9B'];
const HAIR_TONES = ['#D8AD5C', '#7A4E28', '#3D2B1F', '#B68342', '#5C3A21', '#E3C06E', '#4B3322'];

function createDashedRing(innerR, outerR, segments, color) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dashCount = segments;
  const arcStep = (Math.PI * 2) / dashCount;
  for (let i = 0; i < dashCount; i++) {
    const geo = new THREE.RingGeometry(innerR, outerR, 4, 1, i * arcStep, arcStep * 0.56);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);
  }
  return group;
}

export class PlayerRig3D {
  constructor(playerData, club, index) {
    this.data = playerData;
    this.root = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    this.bodyGroup.scale.set(1.28, 1.28, 1.28);
    this.root.add(this.bodyGroup);

    const isGK = playerData.role === 'GK';
    const primary = isGK ? club.keeperPrimary : club.primary;
    const shortsColor = isGK ? club.keeperShorts : club.shorts;
    const socksColor = isGK ? '#18221B' : club.socks;
    const jerseyTex = createJerseyTexture(primary, club.secondary, club.collar, playerData.num);

    const skinMat = new THREE.MeshStandardMaterial({
      color: SKIN_TONES[(index + (playerData.team === 0 ? 0 : 3)) % SKIN_TONES.length],
      roughness: 0.62,
      metalness: 0.0,
      envMapIntensity: 0.65,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: HAIR_TONES[(index * 2 + playerData.team) % HAIR_TONES.length],
      roughness: 0.88,
    });
    const jerseyMat = new THREE.MeshStandardMaterial({
      map: jerseyTex,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.55,
    });
    const shortsMat = new THREE.MeshStandardMaterial({ color: shortsColor, roughness: 0.86, envMapIntensity: 0.55 });
    const socksMat = new THREE.MeshStandardMaterial({ color: socksColor, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: club.collar || '#FCFBF5', roughness: 0.78 });
    const bootMat = new THREE.MeshStandardMaterial({ color: '#141715', roughness: 0.28, metalness: 0.08, envMapIntensity: 1.5 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: '#FAF8F0', roughness: 0.55 });

    // Soft feathered Gaussian AO contact shadow under boots
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 2.35),
      new THREE.MeshBasicMaterial({ map: createSoftShadowTexture(), transparent: true, opacity: 0.75, depthWrite: false }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.025;
    this.root.add(contactShadow);

    // 1. Torso (hero stylized broadcast proportions)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.39, 0.96, 14), jerseyMat);
    torso.position.y = 1.62;
    torso.scale.set(1.14, 1.0, 0.78);
    torso.castShadow = true;
    this.bodyGroup.add(torso);
    this.torso = torso;

    // Collared shoulder yoke
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.3, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: club.collar, roughness: 0.75 }),
    );
    collar.position.y = 2.1;
    this.bodyGroup.add(collar);

    // 2. Neck, Head & sculpted 1974 hair
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 8), skinMat);
    neck.position.y = 2.18;
    this.bodyGroup.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.y = 2.44;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    // Sculpted 1974 fuller hair cap + back hair sweep
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.315, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat,
    );
    hairTop.position.set(0, 0.03, -0.02);
    hairTop.castShadow = true;
    headGroup.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.24), hairMat);
    hairBack.position.set(0, -0.06, -0.18);
    headGroup.add(hairBack);
    this.bodyGroup.add(headGroup);
    this.headGroup = headGroup;

    // 3. Pelvis / Shorts hip block
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.48), shortsMat);
    pelvis.position.y = 1.05;
    pelvis.castShadow = true;
    this.bodyGroup.add(pelvis);

    // 4. Articulated Left & Right Legs
    const buildLeg = (xOffset) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 1.02, 0);

      const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.34, 10), shortsMat);
      shortLeg.position.y = -0.16;
      shortLeg.castShadow = true;
      pivot.add(shortLeg);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.24, 8), skinMat);
      thigh.position.y = -0.42;
      pivot.add(thigh);

      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.11, 0.42, 8), socksMat);
      sock.position.y = -0.72;
      sock.castShadow = true;
      pivot.add(sock);

      // Classic 1974 double sock turnover stripe
      const sockBand = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.128, 0.075, 8), trimMat);
      sockBand.position.y = -0.55;
      pivot.add(sockBand);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.4), bootMat);
      boot.position.set(0, -0.95, 0.08);
      boot.castShadow = true;
      pivot.add(boot);

      // Glossy 1974 leather boot white side-stripe accent
      const bootStripe = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.045, 0.16), trimMat);
      bootStripe.position.set(0, -0.94, 0.06);
      pivot.add(bootStripe);

      this.bodyGroup.add(pivot);
      return pivot;
    };
    this.leftLeg = buildLeg(-0.22);
    this.rightLeg = buildLeg(0.22);

    // 5. Articulated Left & Right Arms
    const buildArm = (xOffset) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 1.98, 0);

      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.36, 8), new THREE.MeshStandardMaterial({ color: primary, roughness: 0.88 }));
      sleeve.position.y = -0.18;
      sleeve.castShadow = true;
      pivot.add(sleeve);

      // Classic 1974 white sleeve cuff
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.124, 0.122, 0.055, 8), trimMat);
      cuff.position.y = -0.34;
      pivot.add(cuff);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.4, 8), skinMat);
      forearm.position.y = -0.52;
      forearm.castShadow = true;
      pivot.add(forearm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(isGK ? 0.13 : 0.095, 8, 6), isGK ? gloveMat : skinMat);
      hand.position.y = -0.74;
      pivot.add(hand);

      this.bodyGroup.add(pivot);
      return pivot;
    };
    this.leftArm = buildArm(-0.56);
    this.rightArm = buildArm(0.56);

    // 6. Turf-level Stamina Arc Ring (glowing chalk ring around feet)
    this.staminaRingGroup = new THREE.Group();
    this.staminaRingGroup.position.y = 0.04;
    this.staminaBg = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.12, 24),
      new THREE.MeshBasicMaterial({ color: '#18221B', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.staminaBg.rotation.x = -Math.PI / 2;
    this.staminaRingGroup.add(this.staminaBg);

    this.staminaMat = new THREE.MeshBasicMaterial({
      color: '#FCFBF5',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.staminaArc = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.15, 24, 1, 0, Math.PI * 2), this.staminaMat);
    this.staminaArc.rotation.x = -Math.PI / 2;
    this.staminaArc.position.y = 0.008;
    this.staminaRingGroup.add(this.staminaArc);
    this.root.add(this.staminaRingGroup);

    // Active controlled player highlight ring + forward chevron
    this.activeMarker = new THREE.Group();
    this.activeMarker.position.y = 0.055;
    const outerGlow = new THREE.Mesh(
      new THREE.RingGeometry(1.24, 1.44, 28),
      new THREE.MeshBasicMaterial({ color: '#FCFBF5', transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }),
    );
    outerGlow.rotation.x = -Math.PI / 2;
    this.activeMarker.add(outerGlow);
    this.activeMarker.visible = false;
    this.root.add(this.activeMarker);

    // Golden dashed HIGH PRESS trigger ring
    this.pressRing = createDashedRing(1.55, 1.85, 14, '#F4C430');
    this.pressRing.position.y = 0.05;
    this.pressRing.visible = false;
    this.root.add(this.pressRing);

    this._lastStaminaBucket = -1;
  }

  update(p, isControlled, timeSec) {
    this.root.position.set(p.x, 0, p.z);
    this.bodyGroup.rotation.set(0, p.facing, 0);
    this.bodyGroup.position.set(0, 0, 0);

    const speed = Math.hypot(p.vx, p.vz);
    const runAmp = Math.min(1, speed / 9.5);

    if (p.diveTimer > 0) {
      // Horizontal full-stretch diving goalkeeper!
      const diveSign = p.diveDir >= 0 ? 1 : -1;
      const arcH = Math.sin(Math.min(1, p.diveProgress) * Math.PI) * 1.15 + 0.55;
      this.bodyGroup.position.y = arcH;
      this.bodyGroup.rotation.set(0, p.facing, diveSign * 1.38);
      this.leftArm.rotation.set(-2.75, 0, -0.18);
      this.rightArm.rotation.set(-2.75, 0, 0.18);
      this.leftLeg.rotation.set(0.35, 0, 0);
      this.rightLeg.rotation.set(-0.22, 0, 0);
    } else if (p.sprawled) {
      // Goalkeeper sprawled on turf after goal
      this.bodyGroup.position.y = 0.34;
      this.bodyGroup.rotation.set(0, p.facing, 1.48);
      this.leftArm.rotation.set(-1.9, 0, -0.35);
      this.rightArm.rotation.set(-1.5, 0, 0.25);
      this.leftLeg.rotation.set(0.25, 0, 0);
      this.rightLeg.rotation.set(-0.15, 0, 0);
    } else if (p.celebrating) {
      // Raised-arms celebratory leap
      const jump = Math.abs(Math.sin(timeSec * 7.5 + p.num)) * 0.65;
      this.bodyGroup.position.y = jump;
      this.bodyGroup.rotation.x = -0.1;
      this.leftArm.rotation.set(-2.75, 0, -0.35);
      this.rightArm.rotation.set(-2.75, 0, 0.35);
      this.leftLeg.rotation.set(0.25 * Math.sin(timeSec * 7.5), 0, 0);
      this.rightLeg.rotation.set(-0.25 * Math.sin(timeSec * 7.5), 0, 0);
    } else if (p.dejected) {
      // Losing team subdued hands-on-hips posture
      this.bodyGroup.rotation.x = 0.08;
      this.headGroup.rotation.x = 0.28;
      this.leftArm.rotation.set(0.18, 0, 0.56);
      this.rightArm.rotation.set(0.18, 0, -0.56);
      this.leftLeg.rotation.set(0, 0, 0);
      this.rightLeg.rotation.set(0, 0, 0);
    } else if (p.applauding) {
      // Full-time applauding crowd
      this.headGroup.rotation.x = 0;
      const clap = Math.sin(timeSec * 9 + p.num) * 0.25;
      this.leftArm.rotation.set(-1.9, 0.45 + clap, -0.2);
      this.rightArm.rotation.set(-1.9, -0.45 - clap, 0.2);
      this.leftLeg.rotation.set(0, 0, 0);
      this.rightLeg.rotation.set(0, 0, 0);
    } else {
      this.headGroup.rotation.x = 0;
      // Athletic sprinting / dribbling / kicking stride
      const stride = Math.sin(p.animPhase) * 0.95 * runAmp;
      this.bodyGroup.rotation.x = 0.18 * runAmp;
      this.bodyGroup.position.y = Math.abs(Math.cos(p.animPhase)) * 0.14 * runAmp;

      if (p.kickTimer > 0) {
        const kickSwing = Math.sin(p.kickTimer * Math.PI * 3.5);
        this.rightLeg.rotation.set(-1.15 * Math.max(0.2, kickSwing), 0, 0);
        this.leftLeg.rotation.set(0.35, 0, 0);
        this.leftArm.rotation.set(-0.85, 0, -0.25);
        this.rightArm.rotation.set(0.65, 0, 0.2);
      } else {
        this.leftLeg.rotation.set(stride, 0, 0);
        this.rightLeg.rotation.set(-stride, 0, 0);
        this.leftArm.rotation.set(-stride * 0.78, 0, -0.14);
        this.rightArm.rotation.set(stride * 0.78, 0, 0.14);
      }
    }

    // Update stamina arc geometry only when quantized bucket changes
    const stam = Math.max(0.06, Math.min(1, p.stamina));
    const bucket = Math.round(stam * 24);
    if (bucket !== this._lastStaminaBucket) {
      this._lastStaminaBucket = bucket;
      this.staminaArc.geometry.dispose();
      this.staminaArc.geometry = new THREE.RingGeometry(0.96, 1.15, 24, 1, 0, Math.PI * 2 * (bucket / 24));
      if (stam > 0.62) this.staminaMat.color.set('#E6F9E8');
      else if (stam > 0.34) this.staminaMat.color.set('#F4C430');
      else this.staminaMat.color.set('#E04A2B');
    }

    // Active indicator & pressing ring
    this.activeMarker.visible = isControlled;
    if (isControlled) {
      const pulse = 1 + Math.sin(timeSec * 6) * 0.06;
      this.activeMarker.scale.set(pulse, pulse, 1);
    }

    this.pressRing.visible = Boolean(p.isPressing);
    if (p.isPressing) {
      this.pressRing.rotation.y = timeSec * 1.4;
    }
  }
}
