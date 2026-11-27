import * as THREE from 'three';
import { MansionTextureSet } from './textures';
import {
  InteractableDef,
  LevelConfig,
  LevelMapData,
  MonsterId,
  RandomEventType,
} from './types';

export interface DoorObjectHandle {
  id: string;
  pivot: THREE.Group;
  targetAngle: number;
  currentAngle: number;
  x: number;
  z: number;
  isOpen: boolean;
}

export interface FlickerLightHandle {
  light: THREE.PointLight;
  bulbMesh: THREE.Mesh;
  baseIntensity: number;
  phase: number;
  zone: 'mansion' | 'hallway';
}

export interface BuiltWorld {
  root: THREE.Group;
  doors: Map<string, DoorObjectHandle>;
  interactableMeshes: Map<string, THREE.Object3D>;
  raycastTargets: THREE.Object3D[];
  flickerLights: FlickerLightHandle[];
  pendulums: THREE.Object3D[];
  visitorLady: THREE.Group;
  visitorShortMan: THREE.Group;
  guestFigures: THREE.Group[];
  dispose: () => void;
}

export function createLanternModel(): {
  group: THREE.Group;
  flameMesh: THREE.Mesh;
  pointLight: THREE.PointLight;
  spotLight: THREE.SpotLight;
} {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xa67c3b,
    roughness: 0.32,
    metalness: 0.85,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x241d17,
    roughness: 0.55,
    metalness: 0.7,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    emissive: 0xff8c2a,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.55,
    roughness: 0.15,
    depthWrite: false,
  });

  // Base reservoir
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.045, 12), brassMat);
  base.position.y = -0.09;
  group.add(base);

  // Top dome cap
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.055, 12), brassMat);
  cap.position.y = 0.09;
  group.add(cap);

  // Bail handle ring
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 16, Math.PI), darkMetalMat);
  handle.position.y = 0.12;
  group.add(handle);

  // 4 cage guard struts
  const strutGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.16, 6);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const strut = new THREE.Mesh(strutGeo, darkMetalMat);
    strut.position.set(Math.cos(angle) * 0.058, 0, Math.sin(angle) * 0.058);
    group.add(strut);
  }

  // Glass lantern chimney
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.14, 12), glassMat);
  group.add(glass);

  // Inner flame
  const flameMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd180 })
  );
  flameMesh.scale.set(0.8, 1.4, 0.8);
  group.add(flameMesh);

  // Warm lantern illumination
  const pointLight = new THREE.PointLight(0xffb45c, 4.8, 18, 1.5);
  pointLight.position.set(0, 0.02, 0);
  group.add(pointLight);

  const spotLight = new THREE.SpotLight(0xffcb7d, 7.5, 28, Math.PI / 4.2, 0.58, 1.4);
  spotLight.position.set(0, 0.02, 0);
  spotLight.target.position.set(0, -0.1, -6);
  group.add(spotLight);
  group.add(spotLight.target);

  return { group, flameMesh, pointLight, spotLight };
}

export function createMonsterModel(id: MonsterId): THREE.Group {
  const group = new THREE.Group();
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x030304,
    roughness: 0.92,
    metalness: 0.04,
  });

  // Ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  group.add(shadowDisc);

  // Extremely tall, thin legs (1.65m)
  const legGeo = new THREE.CylinderGeometry(0.055, 0.038, 1.65, 8);
  const leftLeg = new THREE.Mesh(legGeo, blackMat);
  leftLeg.position.set(-0.15, 0.825, 0);
  const rightLeg = new THREE.Mesh(legGeo, blackMat);
  rightLeg.position.set(0.15, 0.825, 0);
  group.add(leftLeg, rightLeg);

  // Elongated gaunt torso (1.25m)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.11, 1.25, 10), blackMat);
  torso.position.y = 2.25;
  group.add(torso);

  // Ribbed hunched upper shoulders
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.22), blackMat);
  shoulders.position.y = 2.84;
  group.add(shoulders);

  // Long thin neck & distorted head (total height ~3.35m!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.28, 8), blackMat);
  neck.position.set(0, 2.98, 0.05);
  neck.rotation.x = 0.25;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), blackMat);
  head.scale.set(0.85, 1.35, 0.95);
  head.position.set(0, 3.22, 0.11);
  if (id === 'WHISPERER') head.rotation.z = 0.35;
  if (id === 'BREATHER') head.rotation.x = -0.2;
  group.add(head);

  // Subtle dark-void eye hollows (not glowing neon, barely visible in flashlight beam)
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x161212,
    emissive: 0x260808,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const eyeGeo = new THREE.SphereGeometry(0.02, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.055, 3.25, 0.24);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.055, 3.25, 0.24);
  group.add(eyeL, eyeR);

  // Abnormally long, thin arms hanging down past knees
  const armUpperGeo = new THREE.CylinderGeometry(0.042, 0.032, 1.05, 8);
  const armLowerGeo = new THREE.CylinderGeometry(0.032, 0.018, 1.05, 8);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.31, 2.82, 0);
  const lUpper = new THREE.Mesh(armUpperGeo, blackMat);
  lUpper.position.y = -0.52;
  const lLower = new THREE.Mesh(armLowerGeo, blackMat);
  lLower.position.set(0, -1.48, 0.08);
  lLower.rotation.x = -0.18;
  leftArmPivot.add(lUpper, lLower);
  leftArmPivot.name = 'leftArm';
  group.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.31, 2.82, 0);
  const rUpper = new THREE.Mesh(armUpperGeo, blackMat);
  rUpper.position.y = -0.52;
  const rLower = new THREE.Mesh(armLowerGeo, blackMat);
  rLower.position.set(0, -1.48, 0.08);
  rLower.rotation.x = -0.18;
  rightArmPivot.add(rUpper, rLower);
  rightArmPivot.name = 'rightArm';
  group.add(rightArmPivot);

  // Subtle silhouette traits per Monster Identity
  if (id === 'CLICKER') {
    leftArmPivot.rotation.z = 0.14;
    rightArmPivot.rotation.z = -0.14;
  } else if (id === 'CREAKER') {
    torso.rotation.z = 0.08;
    head.rotation.z = -0.28;
  }

  return group;
}

function createDoorAssembly(
  def: InteractableDef,
  woodMat: THREE.Material,
  brassMat: THREE.Material,
  isHeavyHallwayDoor: boolean
): { group: THREE.Group; pivot: THREE.Group; colliderMesh: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.rotationY ?? 0;

  // Solid frame jambs + lintel (total doorway opening = 2.0m wide x 2.85m high inside 4m tile)
  const jambMat = new THREE.MeshStandardMaterial({
    color: isHeavyHallwayDoor ? 0x2a140d : 0x3b2618,
    roughness: 0.72,
    metalness: 0.1,
  });
  const wallFillMat = new THREE.MeshStandardMaterial({
    color: 0x221c20,
    roughness: 0.9,
  });

  // Side wall stubs so doorway fills the 4m tile cleanly
  const stubL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.8, 0.36), wallFillMat);
  stubL.position.set(-1.5, 1.9, 0);
  const stubR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.8, 0.36), wallFillMat);
  stubR.position.set(1.5, 1.9, 0);
  const transom = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.95, 0.36), wallFillMat);
  transom.position.set(0, 3.325, 0);
  group.add(stubL, stubR, transom);

  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.85, 0.42), jambMat);
  jambL.position.set(-1.0, 1.425, 0);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.85, 0.42), jambMat);
  jambR.position.set(1.0, 1.425, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.16, 0.44), jambMat);
  lintel.position.set(0, 2.88, 0);
  group.add(jambL, jambR, lintel);

  // Hinged door leaf
  const pivot = new THREE.Group();
  pivot.position.set(-0.92, 0, 0);

  const leafMat = isHeavyHallwayDoor
    ? new THREE.MeshStandardMaterial({ color: 0x451214, roughness: 0.48, metalness: 0.2 })
    : woodMat;
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.84, 2.8, 0.1), leafMat);
  leaf.position.set(0.92, 1.4, 0);
  leaf.userData.interactableId = def.id;
  pivot.add(leaf);

  // Molded inset panels
  const panelMat = new THREE.MeshStandardMaterial({
    color: isHeavyHallwayDoor ? 0x2b0a0c : 0x2a1a10,
    roughness: 0.65,
  });
  const topPanel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 0.13), panelMat);
  topPanel.position.set(0.92, 2.05, 0);
  topPanel.userData.interactableId = def.id;
  const botPanel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 0.13), panelMat);
  botPanel.position.set(0.92, 0.78, 0);
  botPanel.userData.interactableId = def.id;
  pivot.add(topPanel, botPanel);

  // Brass handle + keyhole plate
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), brassMat);
  handle.position.set(1.66, 1.15, 0.08);
  handle.userData.interactableId = def.id;
  const handleBack = handle.clone();
  handleBack.position.z = -0.08;
  pivot.add(handle, handleBack);

  group.add(pivot);

  return { group, pivot, colliderMesh: leaf };
}

function createWardrobeOrCloset(
  def: InteractableDef,
  isCloset: boolean,
  brassMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.rotationY ?? 0;

  const wood = new THREE.MeshStandardMaterial({
    color: isCloset ? 0x2e1f16 : 0x422918,
    roughness: 0.7,
    metalness: 0.08,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0x24150c,
    roughness: 0.55,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.35, 0.85), wood);
  body.position.y = 1.175;
  body.userData.interactableId = def.id;
  group.add(body);

  const crown = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 0.94), trim);
  crown.position.y = 2.4;
  crown.userData.interactableId = def.id;
  group.add(crown);

  // Double door vertical seam & brass knobs
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.1, 0.04), trim);
  seam.position.set(0, 1.15, 0.43);
  group.add(seam);

  const knobGeo = new THREE.SphereGeometry(0.035, 8, 8);
  const kL = new THREE.Mesh(knobGeo, brassMat);
  kL.position.set(-0.1, 1.18, 0.46);
  const kR = new THREE.Mesh(knobGeo, brassMat);
  kR.position.set(0.1, 1.18, 0.46);
  group.add(kL, kR);

  return group;
}

function createWoodenBox(def: InteractableDef): THREE.Group {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.rotationY ?? 0;

  const crateMat = new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.88 });
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x3b2615, roughness: 0.82 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.35, 1.25), crateMat);
  box.position.y = 0.675;
  box.userData.interactableId = def.id;
  group.add(box);

  // Corner bracing slats
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 1.3), slatMat);
  frameTop.position.y = 1.31;
  const frameBot = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 1.3), slatMat);
  frameBot.position.y = 0.05;
  group.add(frameTop, frameBot);

  return group;
}

function createGrandfatherClock(
  def: InteractableDef,
  brassMat: THREE.Material
): { group: THREE.Group; pendulum: THREE.Object3D } {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.rotationY ?? 0;

  const mahogany = new THREE.MeshStandardMaterial({ color: 0x381c12, roughness: 0.48 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x181c20,
    roughness: 0.15,
    transparent: true,
    opacity: 0.45,
  });
  const dialMat = new THREE.MeshStandardMaterial({
    color: 0xd8cdb4,
    roughness: 0.6,
    emissive: 0x261d10,
    emissiveIntensity: 0.25,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.55, 0.46), mahogany);
  base.position.y = 0.275;
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.4, 0.38), mahogany);
  trunk.position.y = 1.25;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.44), mahogany);
  hood.position.y = 2.26;
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 8), brassMat);
  finial.position.y = 2.68;
  group.add(base, trunk, hood, finial);

  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.21, 16), dialMat);
  dial.position.set(0, 2.26, 0.23);
  group.add(dial);

  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.95), glass);
  win.position.set(0, 1.25, 0.2);
  group.add(win);

  const pendulum = new THREE.Group();
  pendulum.position.set(0, 1.7, 0.16);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 6), brassMat);
  rod.position.y = -0.32;
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12), brassMat);
  bob.rotation.x = Math.PI / 2;
  bob.position.y = -0.66;
  pendulum.add(rod, bob);
  group.add(pendulum);

  return { group, pendulum };
}

function createTreasureChest(def: InteractableDef, brassMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);

  const oak = new THREE.MeshStandardMaterial({ color: 0x452815, roughness: 0.68 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 0.56), oak);
  base.position.y = 0.22;
  base.userData.interactableId = def.id;

  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.92, 12, 1, false, 0, Math.PI),
    oak
  );
  lid.rotation.z = Math.PI / 2;
  lid.rotation.y = Math.PI / 2;
  lid.position.y = 0.44;
  lid.userData.interactableId = def.id;

  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.06), brassMat);
  lock.position.set(0, 0.42, 0.29);
  lock.userData.interactableId = def.id;

  group.add(base, lid, lock);
  return group;
}

function createSeatedGuest(x: number, z: number, rotY: number, coatColor: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const coat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.85 });
  const paleSkin = new THREE.MeshStandardMaterial({ color: 0xb8aca0, roughness: 0.7 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.68, 10), coat);
  torso.position.y = 0.95;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), paleSkin);
  head.scale.set(0.9, 1.15, 0.95);
  head.position.y = 1.44;
  const lap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.4), coat);
  lap.position.set(0, 0.56, 0.14);
  g.add(torso, head, lap);
  return g;
}

function createVisitorSilhouette(isLady: boolean): THREE.Group {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({
    color: isLady ? 0x0b090e : 0x161419,
    roughness: 0.85,
  });
  const height = isLady ? 2.15 : 1.18;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(isLady ? 0.18 : 0.16, isLady ? 0.34 : 0.22, height * 0.72, 10),
    darkMat
  );
  body.position.y = (height * 0.72) / 2;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(isLady ? 0.14 : 0.13, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x9b9288, roughness: 0.75 })
  );
  head.position.y = height * 0.82;
  g.add(body, head);

  if (isLady) {
    const veil = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.55, 10),
      new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.95 })
    );
    veil.position.y = height * 0.85;
    g.add(veil);
  } else {
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 10), darkMat);
    hat.position.y = height * 0.94;
    g.add(hat);
  }
  g.visible = false;
  return g;
}

function addEventDecorations(
  root: THREE.Group,
  map: LevelMapData,
  event: RandomEventType,
  interactables: Map<string, THREE.Object3D>,
  raycastTargets: THREE.Object3D[]
): void {
  if (event === 'NONE') return;

  if (event === 'HALLOWEEN') {
    const pumpkinMat = new THREE.MeshStandardMaterial({
      color: 0xc95a14,
      emissive: 0xff5a00,
      emissiveIntensity: 0.45,
      roughness: 0.65,
    });
    const spots = [
      [map.playerSpawn.x - 2.4, map.playerSpawn.z + 2],
      [map.playerSpawn.x + 2.4, map.playerSpawn.z + 2],
      [map.playerSpawn.x - 1.8, map.playerSpawn.z - 8],
    ];
    for (const [px, pz] of spots) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), pumpkinMat);
      p.scale.set(1.15, 0.85, 1.15);
      p.position.set(px, 0.2, pz);
      root.add(p);
    }
  } else if (event === 'CHRISTMAS') {
    // Dark Victorian Christmas tree in Foyer corner
    const tree = new THREE.Group();
    tree.position.set(map.playerSpawn.x - 4.5, 0, map.playerSpawn.z + 3.5);
    const pine = new THREE.MeshStandardMaterial({ color: 0x112b18, roughness: 0.88 });
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x382012, roughness: 0.9 })
    );
    trunk.position.y = 0.25;
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.2, 10), pine);
    c1.position.y = 1.0;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.0, 10), pine);
    c2.position.y = 1.75;
    const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 10), pine);
    c3.position.y = 2.4;
    tree.add(trunk, c1, c2, c3);
    root.add(tree);
  }

  for (const def of map.interactables) {
    if (def.type === 'christmas_present') {
      const pg = new THREE.Group();
      pg.position.set(def.x, 0, def.z);
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.45, 0.55),
        new THREE.MeshStandardMaterial({ color: 0x8a1c1c, roughness: 0.55 })
      );
      box.position.y = 0.225;
      box.userData.interactableId = def.id;
      const ribbon = new THREE.Mesh(
        new THREE.BoxGeometry(0.57, 0.47, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.6 })
      );
      ribbon.position.y = 0.225;
      ribbon.userData.interactableId = def.id;
      pg.add(box, ribbon);
      root.add(pg);
      interactables.set(def.id, pg);
      raycastTargets.push(box);
    } else if (def.type === 'halloween_sweets') {
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.18, 0.2, 12),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 })
      );
      bowl.position.set(def.x, 0.92, def.z);
      bowl.userData.interactableId = def.id;
      root.add(bowl);
      interactables.set(def.id, bowl);
      raycastTargets.push(bowl);
    } else if (def.type === 'easter_egg') {
      const egg = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 10),
        new THREE.MeshStandardMaterial({
          color: def.label.includes('Golden') ? 0xd9a638 : 0x89a8c9,
          roughness: 0.35,
          metalness: 0.2,
        })
      );
      egg.scale.set(0.85, 1.25, 0.85);
      egg.position.set(def.x, 0.17, def.z);
      egg.userData.interactableId = def.id;
      root.add(egg);
      interactables.set(def.id, egg);
      raycastTargets.push(egg);
    }
  }
}

export function buildWorldScene(
  map: LevelMapData,
  config: LevelConfig,
  textures: MansionTextureSet
): BuiltWorld {
  const root = new THREE.Group();
  const doors = new Map<string, DoorObjectHandle>();
  const interactableMeshes = new Map<string, THREE.Object3D>();
  const raycastTargets: THREE.Object3D[] = [];
  const flickerLights: FlickerLightHandle[] = [];
  const pendulums: THREE.Object3D[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const ts = map.tileSize;
  const wallH = 3.8;

  // Materials
  const mansionFloorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodFloorMap,
    bumpMap: textures.woodFloorBump,
    bumpScale: 0.04,
    roughness: 0.72,
    metalness: 0.05,
  });
  const hallwayCarpetMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.carpetMap,
    bumpMap: textures.carpetBump,
    bumpScale: 0.05,
    roughness: 0.9,
    metalness: 0.02,
  });
  const mansionWallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.wallpaperMap,
    bumpMap: textures.wallpaperBump,
    bumpScale: 0.03,
    roughness: 0.82,
    metalness: 0.04,
  });
  const hallwayWallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.hallwayWallMap,
    bumpMap: textures.wallpaperBump,
    bumpScale: 0.04,
    roughness: 0.78,
    metalness: 0.06,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.ceilingMap,
    roughness: 0.88,
  });
  const doorWoodMat = new THREE.MeshStandardMaterial({
    color: 0x4a2c18,
    roughness: 0.65,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb38a42,
    bumpMap: textures.brassBump,
    bumpScale: 0.015,
    roughness: 0.28,
    metalness: 0.88,
  });
  disposableMats.push(
    mansionFloorMat,
    hallwayCarpetMat,
    mansionWallMat,
    hallwayWallMat,
    ceilingMat,
    doorWoodMat,
    brassMat
  );

  // Count floor & wall instances
  const mansionFloorCoords: Array<[number, number]> = [];
  const hallwayFloorCoords: Array<[number, number]> = [];
  const mansionWallCoords: Array<[number, number]> = [];
  const hallwayWallCoords: Array<[number, number]> = [];

  for (let gz = 0; gz < map.gridHeight; gz++) {
    for (let gx = 0; gx < map.gridWidth; gx++) {
      const tile = map.grid[gz][gx];
      const zone = map.zoneGrid[gz][gx];
      if (tile !== 0) {
        if (zone === 'hallway') hallwayFloorCoords.push([gx, gz]);
        else mansionFloorCoords.push([gx, gz]);
      } else {
        // Only build wall cubes adjacent to walkable tiles to save geometry & fillrate!
        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        let adjHallway = false;
        let adjMansion = false;
        for (const [dx, dz] of dirs) {
          const nx = gx + dx;
          const nz = gz + dz;
          if (nx >= 0 && nz >= 0 && nx < map.gridWidth && nz < map.gridHeight) {
            if (map.grid[nz][nx] !== 0) {
              if (map.zoneGrid[nz][nx] === 'hallway' || nx >= 16) adjHallway = true;
              else adjMansion = true;
            }
          }
        }
        if (adjHallway) hallwayWallCoords.push([gx, gz]);
        else if (adjMansion) mansionWallCoords.push([gx, gz]);
      }
    }
  }

  const floorGeo = new THREE.BoxGeometry(ts, 0.2, ts);
  const wallGeo = new THREE.BoxGeometry(ts, wallH, ts);
  disposableGeos.push(floorGeo, wallGeo);

  const dummy = new THREE.Object3D();

  const buildInstanced = (
    coords: Array<[number, number]>,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    yPos: number,
    receiveShadow = true
  ) => {
    if (coords.length === 0) return;
    const im = new THREE.InstancedMesh(geo, mat, coords.length);
    im.receiveShadow = receiveShadow;
    for (let i = 0; i < coords.length; i++) {
      const [gx, gz] = coords[i];
      dummy.position.set((gx + 0.5) * ts, yPos, (gz + 0.5) * ts);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.computeBoundingSphere();
    root.add(im);
  };

  buildInstanced(mansionFloorCoords, floorGeo, mansionFloorMat, -0.1, true);
  buildInstanced(hallwayFloorCoords, floorGeo, hallwayCarpetMat, -0.1, true);
  buildInstanced([...mansionFloorCoords, ...hallwayFloorCoords], floorGeo, ceilingMat, wallH + 0.1, false);
  buildInstanced(mansionWallCoords, wallGeo, mansionWallMat, wallH / 2, true);
  buildInstanced(hallwayWallCoords, wallGeo, hallwayWallMat, wallH / 2, true);

  // Subtle flickering ceiling/wall sconces (keep <= 6 active lights for fast rendering!)
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd89e,
    emissive: 0xff9f38,
    emissiveIntensity: 0.9,
  });
  disposableMats.push(bulbMat);

  const lightPlacements: Array<{ x: number; z: number; zone: 'mansion' | 'hallway'; intensity: number }> = [
    { x: map.playerSpawn.x, z: map.playerSpawn.z - 2, zone: 'mansion', intensity: 3.6 },
    { x: 34, z: 48, zone: 'mansion', intensity: 3.2 }, // Main Corridor mid sconce (visible from spawn & title tour)
    { x: 14, z: 28, zone: 'mansion', intensity: 2.8 }, // Dining Room
    { x: 14, z: 66, zone: 'mansion', intensity: 2.6 }, // Kitchen
    { x: 52, z: 64, zone: 'mansion', intensity: 2.4 }, // Security Office
    { x: 66, z: 46, zone: 'hallway', intensity: 1.6 }, // Hallway Entrance
  ];
  for (let i = 0; i < lightPlacements.length; i++) {
    const lp = lightPlacements[i];
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), bulbMat);
    bulb.position.set(lp.x, wallH - 0.18, lp.z);
    root.add(bulb);

    const pt = new THREE.PointLight(
      lp.zone === 'hallway' ? 0xff9248 : 0xffca82,
      lp.intensity,
      lp.zone === 'hallway' ? 14 : 22,
      1.5
    );
    pt.position.set(lp.x, wallH - 0.35, lp.z);
    root.add(pt);
    flickerLights.push({
      light: pt,
      bulbMesh: bulb,
      baseIntensity: lp.intensity,
      phase: i * 1.9,
      zone: lp.zone,
    });
  }

  // Mansion Grand Foyer Runner Carpet & Wall Pillars for spatial landmarks
  const foyerCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.025, 42),
    hallwayCarpetMat
  );
  foyerCarpet.position.set(34, 0.015, 52);
  root.add(foyerCarpet);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x261710, roughness: 0.72 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x6b4f26, roughness: 0.38, metalness: 0.7 });
  const canvasDarkMat = new THREE.MeshStandardMaterial({ color: 0x18131a, roughness: 0.85 });
  disposableMats.push(pillarMat, frameMat, canvasDarkMat);

  for (let pz = 34; pz <= 76; pz += 12) {
    for (const px of [28.15, 39.85]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, wallH, 0.42), pillarMat);
      pillar.position.set(px, wallH / 2, pz);
      root.add(pillar);
    }
  }
  for (const pz of [38, 62]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 1.05), frameMat);
    frame.position.set(28.08, 2.05, pz);
    const portrait = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.12, 0.84), canvasDarkMat);
    portrait.position.set(28.09, 2.05, pz);
    root.add(frame, portrait);
  }

  // Interactables & Furniture
  const guestFigures: THREE.Group[] = [];

  for (const def of map.interactables) {
    if (def.type === 'door' || def.type === 'front_door' || def.type === 'hallway_door') {
      const doorObj = createDoorAssembly(
        def,
        doorWoodMat,
        brassMat,
        def.type === 'hallway_door'
      );
      root.add(doorObj.group);
      doors.set(def.id, {
        id: def.id,
        pivot: doorObj.pivot,
        targetAngle: 0,
        currentAngle: 0,
        x: def.x,
        z: def.z,
        isOpen: false,
      });
      interactableMeshes.set(def.id, doorObj.group);
      raycastTargets.push(doorObj.colliderMesh);
    } else if (def.type === 'hiding_wardrobe' || def.type === 'hiding_closet') {
      const w = createWardrobeOrCloset(def, def.type === 'hiding_closet', brassMat);
      root.add(w);
      interactableMeshes.set(def.id, w);
      raycastTargets.push(w.children[0]);
    } else if (def.type === 'hiding_box') {
      const b = createWoodenBox(def);
      root.add(b);
      interactableMeshes.set(def.id, b);
      raycastTargets.push(b.children[0]);
    } else if (def.type === 'grandfather_clock') {
      const clk = createGrandfatherClock(def, brassMat);
      root.add(clk.group);
      pendulums.push(clk.pendulum);
      interactableMeshes.set(def.id, clk.group);
    } else if (def.type === 'treasure_chest') {
      const chest = createTreasureChest(def, brassMat);
      root.add(chest);
      interactableMeshes.set(def.id, chest);
      raycastTargets.push(chest.children[0]);
    } else if (def.type === 'dirt') {
      const dirt = new THREE.Mesh(
        new THREE.CircleGeometry(0.62, 12),
        new THREE.MeshStandardMaterial({ color: 0x1a1510, roughness: 0.95 })
      );
      dirt.rotation.x = -Math.PI / 2;
      dirt.position.set(def.x, 0.02, def.z);
      dirt.userData.interactableId = def.id;
      root.add(dirt);
      interactableMeshes.set(def.id, dirt);
      raycastTargets.push(dirt);
    } else if (def.type === 'ritual_spot') {
      const ritualGrp = new THREE.Group();
      ritualGrp.position.set(def.x, 0.025, def.z);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.92, 24),
        new THREE.MeshBasicMaterial({ color: 0x8f2424, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      const stain = new THREE.Mesh(
        new THREE.CircleGeometry(0.72, 16),
        new THREE.MeshStandardMaterial({ color: 0x160b0c, roughness: 0.95 })
      );
      stain.rotation.x = -Math.PI / 2;
      stain.userData.interactableId = def.id;
      ritualGrp.add(ring, stain);
      root.add(ritualGrp);
      interactableMeshes.set(def.id, ritualGrp);
      raycastTargets.push(stain);
    } else if (def.type === 'dining_table') {
      const tableGrp = new THREE.Group();
      tableGrp.position.set(def.x, 0, def.z);
      const oak = new THREE.MeshStandardMaterial({ color: 0x3b2114, roughness: 0.55 });
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.5), oak);
      top.position.y = 0.84;
      top.userData.interactableId = def.id;
      tableGrp.add(top);
      for (const [lx, lz] of [
        [-1.2, -0.6],
        [1.2, -0.6],
        [-1.2, 0.6],
        [1.2, 0.6],
      ]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.82, 8), oak);
        leg.position.set(lx, 0.41, lz);
        tableGrp.add(leg);
      }
      // Raw meat platter
      const platter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.24, 0.04, 12),
        new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.6, roughness: 0.3 })
      );
      platter.position.set(0, 0.92, 0);
      const meatChunk = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x7c1919, roughness: 0.5 })
      );
      meatChunk.scale.set(1.2, 0.6, 0.9);
      meatChunk.position.set(0, 0.96, 0);
      tableGrp.add(platter, meatChunk);
      root.add(tableGrp);

      // 3 Seated Guests around the table
      const g1 = createSeatedGuest(def.x - 1.75, def.z, Math.PI / 2, 0x1d1d24);
      const g2 = createSeatedGuest(def.x + 1.75, def.z, -Math.PI / 2, 0x291a1d);
      const g3 = createSeatedGuest(def.x, def.z - 1.15, 0, 0x17201e);
      root.add(g1, g2, g3);
      guestFigures.push(g1, g2, g3);

      interactableMeshes.set(def.id, tableGrp);
      raycastTargets.push(top);
    } else if (def.type === 'raw_meat_fridge') {
      const fridgeGrp = new THREE.Group();
      fridgeGrp.position.set(def.x, 0, def.z);
      const steel = new THREE.MeshStandardMaterial({ color: 0x52565e, metalness: 0.65, roughness: 0.38 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.05, 0.85), steel);
      box.position.y = 1.025;
      box.userData.interactableId = def.id;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.08), brassMat);
      handle.position.set(0.36, 1.15, 0.44);
      fridgeGrp.add(box, handle);
      root.add(fridgeGrp);
      interactableMeshes.set(def.id, fridgeGrp);
      raycastTargets.push(box);
    } else if (def.type === 'cctv_terminal') {
      const deskGrp = new THREE.Group();
      deskGrp.position.set(def.x, 0, def.z);
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.78, 0.85), doorWoodMat);
      desk.position.y = 0.39;
      desk.userData.interactableId = def.id;
      const crtMat = new THREE.MeshStandardMaterial({
        color: 0x1b2b22,
        emissive: 0x1d4b31,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.48, 0.42), crtMat);
      monitor.position.set(0, 1.04, 0);
      monitor.userData.interactableId = def.id;
      deskGrp.add(desk, monitor);
      root.add(deskGrp);
      interactableMeshes.set(def.id, deskGrp);
      raycastTargets.push(monitor, desk);
    }
  }

  // Event decorations
  addEventDecorations(root, map, config.event, interactableMeshes, raycastTargets);

  // Doorstep visitors outside Front Door (south side of front_door)
  const frontDoorDef = map.interactables.find((i) => i.id === 'front_door');
  const visitorLady = createVisitorSilhouette(true);
  const visitorShortMan = createVisitorSilhouette(false);
  if (frontDoorDef) {
    visitorLady.position.set(frontDoorDef.x, 0, frontDoorDef.z - 1.3);
    visitorShortMan.position.set(frontDoorDef.x - 0.8, 0, frontDoorDef.z - 1.2);
  }
  root.add(visitorLady, visitorShortMan);

  return {
    root,
    doors,
    interactableMeshes,
    raycastTargets,
    flickerLights,
    pendulums,
    visitorLady,
    visitorShortMan,
    guestFigures,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
