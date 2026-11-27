import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { audioEngine } from '../game/audio';
import { buildLevelMap, generateLevelConfig } from '../game/levels';
import { getZoneAtWorldPos, isWalkableAt } from '../game/rules';
import { createMansionTextures } from '../game/textures';
import {
  AbilityId,
  EnvironmentZone,
  GameScreenState,
  GameSettings,
  InteractableDef,
  LevelMapData,
  MidnightRitualStage,
  MonsterId,
} from '../game/types';
import { BuiltWorld, buildWorldScene, createLanternModel, createMonsterModel } from '../game/worldBuilder';

export interface MobileInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward is -1 or +1 normalized)
  sprint: boolean;
  sneak: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
}

export interface LiveSimSnapshot {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  zone: EnvironmentZone;
  currentRoomName: string;
  exploredTiles: Set<string>;
  nearbyInteractable: InteractableDef | null;
  nearestMonsterDist: number;
  nearestMonsterBearingRad: number;
  lanternOn: boolean;
  lanternFuel: number;
  isHiding: boolean;
  isCrouching: boolean;
  noiseLevel: number; // 0..1
  distanceWalkedInHallway: number;
}

interface MonsterRuntime {
  id: MonsterId;
  mesh: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  targetIdx: number;
  chasing: boolean;
  soundCooldown: number;
  walkPhase: number;
}

export interface GameCanvasHandle {
  toggleLantern: () => void;
  triggerInteract: () => void;
  toggleCrouch: () => void;
  toggleHide: () => void;
  openDoor: (id: string, open: boolean) => void;
  markInteractableDone: (id: string) => void;
  resetForLevel: (levelNumber: number) => void;
}

interface GameCanvasProps {
  levelNumber: number;
  screenState: GameScreenState;
  settings: GameSettings;
  selectedMonsters: MonsterId[];
  ritualStage: MidnightRitualStage;
  isMidnightDarkness: boolean;
  activeCctvIndex: number | null;
  abilities: AbilityId[];
  doorstepVisitorType: 'LADY' | 'SHORT_MAN' | 'TRICK_OR_TREATERS' | null;
  mobileInputRef: React.MutableRefObject<MobileInputState>;
  canvasHandleRef: React.MutableRefObject<GameCanvasHandle | null>;
  onSnapshotUpdate: (snap: LiveSimSnapshot) => void;
  onInteract: (def: InteractableDef) => void;
  onMonsterCatch: (monsterId: MonsterId) => void;
  onLeftHallwayDuringSurvival: () => void;
  onTimeTick: (realDeltaSec: number, sneakingSec: number, darknessSec: number) => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  levelNumber,
  screenState,
  settings,
  selectedMonsters,
  ritualStage,
  isMidnightDarkness,
  activeCctvIndex,
  abilities,
  doorstepVisitorType,
  mobileInputRef,
  canvasHandleRef,
  onSnapshotUpdate,
  onInteract,
  onMonsterCatch,
  onLeftHallwayDuringSurvival,
  onTimeTick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Store reactive props in refs so WebGLRenderer mounts once and never resets!
  const propsRef = useRef({
    levelNumber,
    screenState,
    settings,
    selectedMonsters,
    ritualStage,
    isMidnightDarkness,
    activeCctvIndex,
    abilities,
    doorstepVisitorType,
    onSnapshotUpdate,
    onInteract,
    onMonsterCatch,
    onLeftHallwayDuringSurvival,
    onTimeTick,
  });
  propsRef.current = {
    levelNumber,
    screenState,
    settings,
    selectedMonsters,
    ritualStage,
    isMidnightDarkness,
    activeCctvIndex,
    abilities,
    doorstepVisitorType,
    onSnapshotUpdate,
    onInteract,
    onMonsterCatch,
    onLeftHallwayDuringSurvival,
    onTimeTick,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Detect software WebGL (SwiftShader / llvmpipe / WARP)
    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = false;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070608);
    const fog = new THREE.FogExp2(0x070608, 0.068);
    scene.fog = fog;

    // Mandatory studio environment reflection via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.28;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      propsRef.current.settings.fov,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.08,
      70
    );
    camera.rotation.order = 'YXZ';
    scene.add(camera);

    // Warm/cool ambient hemisphere fill (dark atmospheric horror balance)
    const hemiLight = new THREE.HemisphereLight(0x52617d, 0x241712, 0.36);
    scene.add(hemiLight);

    // Handheld Maid's Brass Lantern attached to camera
    const lanternRig = createLanternModel();
    lanternRig.group.position.set(0.32, -0.24, -0.45);
    camera.add(lanternRig.group);

    // Procedural textures
    const textures = createMansionTextures(
      isSoftwareGl ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy())
    );

    // Mutable simulation state
    let currentMap: LevelMapData = buildLevelMap(propsRef.current.levelNumber);
    let currentConfig = generateLevelConfig(propsRef.current.levelNumber);
    let builtWorld: BuiltWorld | null = null;

    const playerState = {
      x: currentMap.playerSpawn.x,
      z: currentMap.playerSpawn.z,
      y: 1.65,
      yaw: currentMap.playerSpawn.yaw,
      pitch: 0,
      crouch: false,
      hidingInId: null as string | null,
      preHideX: 0,
      preHideZ: 0,
      lanternOn: true,
      lanternFuel: 100,
      bobPhase: 0,
      stepDist: 0,
      hallwayWalked: 0,
      exploredTiles: new Set<string>(),
      nearbyInteractable: null as InteractableDef | null,
      wasInHallwayDuringSurvival: false,
    };

    const activeMonsters: MonsterRuntime[] = [];
    const monsterContainer = new THREE.Group();
    scene.add(monsterContainer);

    const rebuildLevel = (lvl: number) => {
      if (builtWorld) {
        scene.remove(builtWorld.root);
        builtWorld.dispose();
        builtWorld = null;
      }
      while (monsterContainer.children.length > 0) {
        monsterContainer.remove(monsterContainer.children[0]);
      }
      activeMonsters.length = 0;

      currentConfig = generateLevelConfig(lvl);
      currentMap = buildLevelMap(lvl);
      builtWorld = buildWorldScene(currentMap, currentConfig, textures);
      scene.add(builtWorld.root);

      playerState.x = currentMap.playerSpawn.x;
      playerState.z = currentMap.playerSpawn.z;
      playerState.y = 1.65;
      playerState.yaw = currentMap.playerSpawn.yaw;
      playerState.pitch = 0;
      playerState.crouch = false;
      playerState.hidingInId = null;
      playerState.lanternOn = true;
      playerState.lanternFuel = 100;
      playerState.hallwayWalked = 0;
      playerState.exploredTiles = new Set<string>();
      playerState.wasInHallwayDuringSurvival = false;
    };

    rebuildLevel(propsRef.current.levelNumber);

    const spawnMonsters = () => {
      while (monsterContainer.children.length > 0) {
        monsterContainer.remove(monsterContainer.children[0]);
      }
      activeMonsters.length = 0;
      const ids = propsRef.current.selectedMonsters;
      const patrols = currentMap.monsterPatrolPoints;
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        const mesh = createMonsterModel(id);
        const pt = patrols[(i * 2 + 1) % patrols.length];
        mesh.position.set(pt.x, 0, pt.z);
        monsterContainer.add(mesh);
        activeMonsters.push({
          id,
          mesh,
          x: pt.x,
          z: pt.z,
          yaw: 0,
          targetIdx: (i * 2 + 2) % patrols.length,
          chasing: false,
          soundCooldown: 0.6 + i * 0.4,
          walkPhase: i * 1.3,
        });
      }
    };

    // Input tracking
    const keysPressed = new Set<string>();
    const justPressed = new Set<string>();
    let isDraggingLook = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (!keysPressed.has(e.code)) {
        justPressed.add(e.code);
      }
      keysPressed.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.delete(e.code);
    };
    const clearInputs = () => {
      keysPressed.clear();
      justPressed.clear();
      isDraggingLook = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      audioEngine.unlock();
      if (propsRef.current.screenState !== 'playing') return;
      if (propsRef.current.activeCctvIndex !== null) return;
      isDraggingLook = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (propsRef.current.screenState !== 'playing') return;
      if (propsRef.current.activeCctvIndex !== null) return;
      const sens = 0.0024 * propsRef.current.settings.cameraSensitivity;
      if (document.pointerLockElement === renderer.domElement) {
        playerState.yaw -= e.movementX * sens;
        playerState.pitch = THREE.MathUtils.clamp(
          playerState.pitch - e.movementY * sens,
          -1.25,
          1.25
        );
      } else if (isDraggingLook) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        playerState.yaw -= dx * sens * 1.4;
        playerState.pitch = THREE.MathUtils.clamp(
          playerState.pitch - dy * sens * 1.4,
          -1.25,
          1.25
        );
      }
    };

    const onPointerUp = () => {
      isDraggingLook = false;
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.fov = propsRef.current.settings.fov;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    // Action helpers exposed to HUD / Mobile Controls
    const doToggleLantern = () => {
      playerState.lanternOn = !playerState.lanternOn;
      audioEngine.playSfx('lantern');
    };

    const doToggleCrouch = () => {
      if (playerState.hidingInId) return;
      playerState.crouch = !playerState.crouch;
    };

    const doToggleHide = () => {
      if (playerState.hidingInId) {
        // Exit hiding spot
        playerState.x = playerState.preHideX;
        playerState.z = playerState.preHideZ;
        playerState.hidingInId = null;
        audioEngine.playSfx('door');
        return;
      }
      // Find nearby hiding spot
      const near = findNearestInteractable(currentMap, playerState.x, playerState.z, 3.2);
      if (
        near &&
        (near.type === 'hiding_wardrobe' ||
          near.type === 'hiding_closet' ||
          near.type === 'hiding_box')
      ) {
        playerState.preHideX = playerState.x;
        playerState.preHideZ = playerState.z;
        playerState.x = near.x;
        playerState.z = near.z;
        playerState.hidingInId = near.id;
        playerState.lanternOn = false;
        audioEngine.playSfx('door');
      }
    };

    const doInteract = () => {
      if (playerState.hidingInId) {
        doToggleHide();
        return;
      }
      const near = findNearestInteractable(currentMap, playerState.x, playerState.z, 3.1);
      if (!near) return;
      if (
        near.type === 'hiding_wardrobe' ||
        near.type === 'hiding_closet' ||
        near.type === 'hiding_box'
      ) {
        doToggleHide();
        return;
      }
      if (near.type === 'door' && builtWorld) {
        const d = builtWorld.doors.get(near.id);
        if (d) {
          d.isOpen = !d.isOpen;
          d.targetAngle = d.isOpen ? Math.PI * 0.48 : 0;
          near.isOpen = d.isOpen;
          audioEngine.playSfx('door');
        }
      }
      propsRef.current.onInteract(near);
    };

    canvasHandleRef.current = {
      toggleLantern: doToggleLantern,
      triggerInteract: doInteract,
      toggleCrouch: doToggleCrouch,
      toggleHide: doToggleHide,
      openDoor: (id: string, open: boolean) => {
        const d = builtWorld?.doors.get(id);
        if (d) {
          d.isOpen = open;
          d.targetAngle = open ? Math.PI * 0.48 : 0;
        }
        const def = currentMap.interactables.find((i) => i.id === id);
        if (def) def.isOpen = open;
      },
      markInteractableDone: (id: string) => {
        const def = currentMap.interactables.find((i) => i.id === id);
        if (def) def.completed = true;
        const obj = builtWorld?.interactableMeshes.get(id);
        if (obj && (def?.type === 'dirt' || def?.type === 'easter_egg' || def?.type === 'christmas_present')) {
          obj.visible = false;
        }
      },
      resetForLevel: (lvl: number) => {
        rebuildLevel(lvl);
      },
    };

    function findNearestInteractable(
      map: LevelMapData,
      px: number,
      pz: number,
      maxDist: number
    ): InteractableDef | null {
      let best: InteractableDef | null = null;
      let bestDistSq = maxDist * maxDist;
      for (const item of map.interactables) {
        if (item.completed && (item.type === 'dirt' || item.type === 'easter_egg' || item.type === 'treasure_chest')) {
          continue;
        }
        if (item.type === 'grandfather_clock') continue;
        const dx = item.x - px;
        const dz = item.z - pz;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = item;
        }
      }
      return best;
    }

    // Scratch vectors outside loop (zero GC!)
    const _forward = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _toMonster = new THREE.Vector3();
    const _camForward = new THREE.Vector3();

    let lastTime = performance.now();
    let frameId = 0;
    let hudEmitTimer = 0;
    let clockTickTimer = 0;
    let monstersSpawnedForNight = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsedSec = now / 1000;

      const {
        screenState: state,
        settings: cfg,
        ritualStage: ritual,
        isMidnightDarkness: midnightDark,
        activeCctvIndex: cctvIdx,
        abilities: unlockedAbilities,
        doorstepVisitorType: visitorType,
      } = propsRef.current;

      // Update FOV if changed
      if (Math.abs(camera.fov - cfg.fov) > 0.5) {
        camera.fov = cfg.fov;
        camera.updateProjectionMatrix();
      }

      // Animate doors & grandfather clock pendulums
      if (builtWorld) {
        builtWorld.doors.forEach((d) => {
          d.currentAngle = THREE.MathUtils.damp(d.currentAngle, d.targetAngle, 9, dt);
          d.pivot.rotation.y = d.currentAngle;
        });
        for (const p of builtWorld.pendulums) {
          p.rotation.z = Math.sin(elapsedSec * 2.1) * 0.24;
        }
        // Flickering ceiling lights + darkness at midnight
        const darkMul = midnightDark ? 0.22 : 1.0;
        for (const fl of builtWorld.flickerLights) {
          const flick =
            Math.sin(elapsedSec * 7.3 + fl.phase) * 0.14 +
            (Math.sin(elapsedSec * 23 + fl.phase) > 0.92 ? -0.45 : 0);
          fl.light.intensity = Math.max(
            0.05,
            fl.baseIntensity * darkMul * (fl.zone === 'hallway' ? 0.65 + flick : 0.95 + flick * 0.3)
          );
        }
        // Doorstep visitor visibility
        builtWorld.visitorLady.visible = visitorType === 'LADY';
        builtWorld.visitorShortMan.visible = visitorType === 'SHORT_MAN';
      }

      // Fog & ambient darkness based on zone and night
      const currentZone = getZoneAtWorldPos(currentMap, playerState.x, playerState.z);
      const targetFog =
        state === 'title'
          ? 0.042
          : currentZone === 'hallway'
            ? currentConfig.chapter.fogDensity * 1.45
            : midnightDark
              ? currentConfig.chapter.fogDensity * 1.35
              : currentConfig.chapter.fogDensity * 0.82;
      fog.density = THREE.MathUtils.damp(fog.density, targetFog, 4, dt);

      const hasDarkVision = unlockedAbilities.includes('DARK_VISION');
      hemiLight.intensity =
        currentZone === 'hallway'
          ? hasDarkVision
            ? 0.22
            : 0.08
          : midnightDark
            ? hasDarkVision
              ? 0.26
              : 0.14
            : 0.44;

      // Lantern lighting & fuel
      if (playerState.lanternOn && state === 'playing') {
        playerState.lanternFuel = Math.max(8, playerState.lanternFuel - dt * 0.12);
      }
      const lanternPulse = 1 + Math.sin(elapsedSec * 11) * 0.04;
      lanternRig.group.visible = state !== 'title' && cctvIdx === null && !playerState.hidingInId;
      lanternRig.pointLight.intensity = playerState.lanternOn ? 4.8 * lanternPulse : 0;
      lanternRig.spotLight.intensity = playerState.lanternOn ? 8.2 * lanternPulse : 0;
      lanternRig.flameMesh.visible = playerState.lanternOn;

      // Spawn/despawn midnight monsters
      if (ritual === 'SURVIVAL_ACTIVE' && !monstersSpawnedForNight) {
        monstersSpawnedForNight = true;
        spawnMonsters();
      } else if (ritual !== 'SURVIVAL_ACTIVE' && monstersSpawnedForNight) {
        monstersSpawnedForNight = false;
        while (monsterContainer.children.length > 0) {
          monsterContainer.remove(monsterContainer.children[0]);
        }
        activeMonsters.length = 0;
      }

      if (state === 'title') {
        // Atmospheric Live World Camera Tour along Mansion Corridor
        camera.position.set(
          currentMap.playerSpawn.x + Math.sin(elapsedSec * 0.25) * 0.65,
          1.75 + Math.sin(elapsedSec * 0.5) * 0.06,
          currentMap.playerSpawn.z - 2 - (elapsedSec * 0.45) % 10
        );
        camera.rotation.set(-0.04, Math.sin(elapsedSec * 0.18) * 0.18, 0);
      } else if (cctvIdx !== null && currentMap.cameraFeedTargets[cctvIdx]) {
        // Live CCTV Camera Feed View!
        const feed = currentMap.cameraFeedTargets[cctvIdx];
        camera.position.set(feed.x, feed.y, feed.z);
        camera.lookAt(feed.lookX, 1.1, feed.lookZ);
      } else if (state === 'playing') {
        // --- ACTIVE FIRST-PERSON SIMULATION ---
        if (justPressed.has('KeyF')) doToggleLantern();
        if (justPressed.has('KeyE')) doInteract();
        if (justPressed.has('KeyC')) doToggleCrouch();
        if (justPressed.has('KeyH')) doToggleHide();
        justPressed.clear();

        // Mobile look delta
        const mIn = mobileInputRef.current;
        if (Math.abs(mIn.lookDeltaX) > 0.001 || Math.abs(mIn.lookDeltaY) > 0.001) {
          const sens = 0.0032 * cfg.cameraSensitivity;
          playerState.yaw -= mIn.lookDeltaX * sens;
          playerState.pitch = THREE.MathUtils.clamp(
            playerState.pitch - mIn.lookDeltaY * sens,
            -1.25,
            1.25
          );
          mIn.lookDeltaX = 0;
          mIn.lookDeltaY = 0;
        }

        // Compute movement vector
        let moveForward = 0;
        let moveStrafe = 0;
        if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) moveForward += 1;
        if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) moveForward -= 1;
        if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) moveStrafe += 1;
        if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) moveStrafe -= 1;

        moveForward -= mIn.moveY;
        moveStrafe += mIn.moveX;

        const isSprinting =
          !playerState.crouch &&
          (keysPressed.has('ShiftLeft') || keysPressed.has('ShiftRight') || mIn.sprint);
        const isSneaking =
          keysPressed.has('ControlLeft') || keysPressed.has('AltLeft') || mIn.sneak || playerState.crouch;

        let speed = 4.2 * cfg.movementSensitivity;
        if (isSprinting) speed *= 1.65;
        else if (isSneaking) speed *= 0.56;

        let currentNoise = 0.08;
        if (!playerState.hidingInId && (Math.abs(moveForward) > 0.05 || Math.abs(moveStrafe) > 0.05)) {
          _forward.set(-Math.sin(playerState.yaw), 0, -Math.cos(playerState.yaw));
          _right.set(Math.cos(playerState.yaw), 0, -Math.sin(playerState.yaw));

          const len = Math.hypot(moveForward, moveStrafe);
          const nf = moveForward / Math.max(1, len);
          const ns = moveStrafe / Math.max(1, len);

          const vx = (_forward.x * nf + _right.x * ns) * speed * dt;
          const vz = (_forward.z * nf + _right.z * ns) * speed * dt;

          const closedDoors: Array<{ x: number; z: number }> = [];
          builtWorld?.doors.forEach((d) => {
            if (!d.isOpen) closedDoors.push({ x: d.x, z: d.z });
          });

          const nextX = playerState.x + vx;
          const nextZ = playerState.z + vz;

          const movedX = isWalkableAt(currentMap, nextX, playerState.z, 0.42, closedDoors);
          if (movedX) playerState.x = nextX;
          const movedZ = isWalkableAt(currentMap, playerState.x, nextZ, 0.42, closedDoors);
          if (movedZ) playerState.z = nextZ;

          const distMoved = Math.hypot(movedX ? vx : 0, movedZ ? vz : 0);
          playerState.stepDist += distMoved;
          if (currentZone === 'hallway') {
            playerState.hallwayWalked += distMoved;
          }

          if (playerState.stepDist > (isSprinting ? 1.35 : 1.75)) {
            playerState.stepDist = 0;
            audioEngine.playSfx(isSneaking ? 'sneak_step' : 'footstep');
          }

          playerState.bobPhase += distMoved * (isSprinting ? 2.8 : 2.1);

          const silentMul = unlockedAbilities.includes('SILENT_STEPS') ? 0.65 : 1.0;
          currentNoise = (isSprinting ? 1.0 : isSneaking ? 0.16 : 0.52) * silentMul;
        }

        // Update explored minimap tiles (inside mansion only)
        if (currentZone === 'mansion') {
          const pgx = Math.floor(playerState.x / currentMap.tileSize);
          const pgz = Math.floor(playerState.z / currentMap.tileSize);
          const radius = unlockedAbilities.includes('EXPLORER') ? 2 : 1;
          for (let dz = -radius; dz <= radius; dz++) {
            for (let dx = -radius; dx <= radius; dx++) {
              playerState.exploredTiles.add(`${pgx + dx},${pgz + dz}`);
            }
          }
        }

        // Check if player fled Special Dark Hallway during Midnight Survival -> Salt Circle!
        if (ritual === 'SURVIVAL_ACTIVE') {
          if (currentZone === 'hallway') {
            playerState.wasInHallwayDuringSurvival = true;
          } else if (playerState.wasInHallwayDuringSurvival && currentZone === 'mansion') {
            playerState.wasInHallwayDuringSurvival = false;
            propsRef.current.onLeftHallwayDuringSurvival();
          }
        }

        // Update camera height & smooth headbob
        const targetY = playerState.hidingInId ? 1.15 : playerState.crouch ? 1.05 : 1.65;
        playerState.y = THREE.MathUtils.damp(playerState.y, targetY, 10, dt);
        const bobOffset = !playerState.hidingInId ? Math.sin(playerState.bobPhase) * 0.045 : 0;

        camera.position.set(playerState.x, playerState.y + bobOffset, playerState.z);
        camera.rotation.set(playerState.pitch, playerState.yaw, 0);

        // Subtle lantern sway
        lanternRig.group.position.y = -0.24 + Math.sin(playerState.bobPhase * 0.5) * 0.015;
        lanternRig.group.rotation.z = Math.cos(playerState.bobPhase * 0.5) * 0.04;

        // Tick clock & ability progress
        const sneakingDelta = isSneaking && !playerState.hidingInId ? dt : 0;
        const darkDelta = !playerState.lanternOn && !playerState.hidingInId ? dt : 0;
        propsRef.current.onTimeTick(dt, sneakingDelta, darkDelta);

        // Grandfather clock subtle tick
        clockTickTimer += dt;
        if (clockTickTimer >= 1.2 && currentZone === 'hallway') {
          clockTickTimer = 0;
          audioEngine.playSfx('clock_tick');
        }

        // Update Monsters AI & Spatial Audio
        let nearestMonsterDist = 999;
        let nearestMonsterBearing = 0;
        const hearRadius = 6 + currentNoise * 22;

        _camForward.set(-Math.sin(playerState.yaw), 0, -Math.cos(playerState.yaw));

        for (const m of activeMonsters) {
          const dx = playerState.x - m.x;
          const dz = playerState.z - m.z;
          const dist = Math.hypot(dx, dz);

          if (dist < nearestMonsterDist) {
            nearestMonsterDist = dist;
            _toMonster.set(dx, 0, dz).normalize();
            nearestMonsterBearing = Math.atan2(_toMonster.x, _toMonster.z) - playerState.yaw;
          }

          // Detect player if not hiding and within hearing radius
          const canHear = !playerState.hidingInId && dist <= hearRadius && currentZone === 'hallway';
          m.chasing = canHear;

          let targetX: number;
          let targetZ: number;
          if (m.chasing) {
            targetX = playerState.x;
            targetZ = playerState.z;
          } else {
            const pt = currentMap.monsterPatrolPoints[m.targetIdx];
            targetX = pt.x;
            targetZ = pt.z;
            if (Math.hypot(targetX - m.x, targetZ - m.z) < 1.2) {
              m.targetIdx = (m.targetIdx + 1) % currentMap.monsterPatrolPoints.length;
            }
          }

          const moveSpeed = (m.chasing ? 5.6 : 2.3) * currentConfig.difficultyMultiplier;
          const dirX = targetX - m.x;
          const dirZ = targetZ - m.z;
          const dLen = Math.hypot(dirX, dirZ) || 1;
          const stepX = (dirX / dLen) * moveSpeed * dt;
          const stepZ = (dirZ / dLen) * moveSpeed * dt;

          if (isWalkableAt(currentMap, m.x + stepX, m.z, 0.35)) m.x += stepX;
          if (isWalkableAt(currentMap, m.x, m.z + stepZ, 0.35)) m.z += stepZ;

          m.yaw = Math.atan2(dirX, dirZ);
          m.walkPhase += moveSpeed * dt * 2.2;
          m.mesh.position.set(m.x, 0, m.z);
          m.mesh.rotation.y = m.yaw;

          // Eerie limb sway
          const lArm = m.mesh.getObjectByName('leftArm');
          const rArm = m.mesh.getObjectByName('rightArm');
          if (lArm && rArm) {
            lArm.rotation.x = Math.sin(m.walkPhase) * 0.35;
            rArm.rotation.x = -Math.sin(m.walkPhase) * 0.35;
          }

          // Spatialized monster sound identity
          m.soundCooldown -= dt;
          if (m.soundCooldown <= 0) {
            m.soundCooldown = dist < 8 ? 0.75 : dist < 16 ? 1.25 : 2.1;
            const stereoRight = _right.set(Math.cos(playerState.yaw), 0, -Math.sin(playerState.yaw));
            const toM = _toMonster.set(m.x - playerState.x, 0, m.z - playerState.z).normalize();
            const pan = THREE.MathUtils.clamp(stereoRight.dot(toM), -1, 1);
            audioEngine.playMonsterIdentityPulse(m.id, dist, pan);
          }

          // Catch check
          if (!playerState.hidingInId && dist < 1.15) {
            audioEngine.playSfx('jumpscare');
            propsRef.current.onMonsterCatch(m.id);
          }
        }

        // Emit HUD snapshot at <= 10 Hz
        hudEmitTimer += dt;
        if (hudEmitTimer >= 0.1) {
          hudEmitTimer = 0;
          playerState.nearbyInteractable = findNearestInteractable(
            currentMap,
            playerState.x,
            playerState.z,
            3.1
          );
          const gx = playerState.x / currentMap.tileSize;
          const gz = playerState.z / currentMap.tileSize;
          const room = currentMap.rooms.find(
            (r) => gx >= r.gridX && gx <= r.gridX + r.width && gz >= r.gridZ && gz <= r.gridZ + r.height
          );
          propsRef.current.onSnapshotUpdate({
            playerX: playerState.x,
            playerZ: playerState.z,
            playerYaw: playerState.yaw,
            zone: currentZone,
            currentRoomName: room ? room.name : currentZone === 'hallway' ? 'The Special Dark Hallway' : 'Mansion Corridor',
            exploredTiles: new Set(playerState.exploredTiles),
            nearbyInteractable: playerState.nearbyInteractable,
            nearestMonsterDist,
            nearestMonsterBearingRad: nearestMonsterBearing,
            lanternOn: playerState.lanternOn,
            lanternFuel: playerState.lanternFuel,
            isHiding: Boolean(playerState.hidingInId),
            isCrouching: playerState.crouch,
            noiseLevel: currentNoise,
            distanceWalkedInHallway: playerState.hallwayWalked,
          });
        }
      } else {
        // Intro / Paused / Victory / GameOver static atmospheric frame
        camera.position.set(playerState.x, playerState.y, playerState.z);
        camera.rotation.set(playerState.pitch, playerState.yaw, 0);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (builtWorld) builtWorld.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="game-canvas-mount"
      className="fixed inset-0 w-full h-full bg-[#070608]"
      onClick={() => {
        // Allow optional pointer lock on desktop canvas clicks during active play
        if (propsRef.current.screenState === 'playing' && propsRef.current.activeCctvIndex === null) {
          const canvas = mountRef.current?.querySelector('canvas');
          if (canvas && !('ontouchstart' in window) && document.pointerLockElement !== canvas) {
            canvas.requestPointerLock?.();
          }
        }
      }}
    />
  );
};
