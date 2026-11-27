import {
  CHAPTERS,
  ChapterDefinition,
  DailyTask,
  InteractableDef,
  LevelConfig,
  LevelMapData,
  MAX_MONSTERS,
  MONSTER_IDENTITIES,
  MonsterId,
  RandomEventType,
  RoomMarker,
  TileType,
  TOTAL_LEVELS,
  EnvironmentZone,
} from './types';

export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function getChapterForLevel(levelNumber: number): ChapterDefinition {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelNumber)));
  return (
    CHAPTERS.find((c) => clamped >= c.startLevel && clamped <= c.endLevel) ??
    CHAPTERS[0]
  );
}

export function pickEventForLevel(levelNumber: number, rand: () => number): RandomEventType {
  // Ensure level 1 has clear baseline or occasional event, and vary across 1,000 levels
  const roll = rand();
  if (levelNumber === 1) return 'NONE';
  if (roll < 0.22) return 'HALLOWEEN';
  if (roll < 0.44) return 'CHRISTMAS';
  if (roll < 0.64) return 'EASTER';
  return 'NONE';
}

export function generateLevelConfig(levelNumber: number): LevelConfig {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelNumber)));
  const chapter = getChapterForLevel(clamped);
  const seed = clamped * 7919 + 104729;
  const rand = mulberry32(seed);

  const event = pickEventForLevel(clamped, rand);
  const chapterFactor = (chapter.index - 1) / 9; // 0..1

  // Select 1..5 monsters procedurally based on level difficulty
  const pool = [...MONSTER_IDENTITIES.map((m) => m.id)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const recCount = Math.min(
    MAX_MONSTERS,
    Math.max(1, 1 + Math.floor(chapterFactor * 4 + rand() * 1.4))
  );

  const guestBehaviors = [
    'Guests inspect the dining room cleanliness strictly before noon.',
    'One guest silently watches the kitchen doorway for fresh meat.',
    'Strange whispers echo near the front foyer before 10:00 AM.',
    'Guests ask tricky questions — remember Rule 1: never say NO.',
    'Security camera 3 experiences intermittent static interference.',
    'A secret treasure chest may be hidden in the dark hallway alcoves.',
  ];

  return {
    levelNumber: clamped,
    chapter,
    seed,
    event,
    recommendedMonsters: pool.slice(0, recCount),
    hallwayBranchCount: 2 + Math.floor(rand() * 3) + Math.floor(chapterFactor * 2),
    hallwayLength: 16 + Math.floor(rand() * 8) + Math.floor(chapterFactor * 6),
    difficultyMultiplier: 1 + chapterFactor * 0.55 + (clamped % 10) * 0.015,
    cameraMalfunctionRate: Math.min(0.45, 0.08 + chapterFactor * 0.28),
    treasureChestCount: 1 + (rand() > 0.45 ? 1 : 0),
    dirtSpotCount: 3 + Math.floor(rand() * 3),
    specialGuestBehavior: guestBehaviors[Math.floor(rand() * guestBehaviors.length)],
  };
}

export function generateDailyTasks(config: LevelConfig): DailyTask[] {
  const rand = mulberry32(config.seed + 313);
  const tasks: DailyTask[] = [
    {
      id: 'task_clean_house',
      label: `Clean ${config.dirtSpotCount} dirt spots across the mansion`,
      category: 'cleaning',
      completed: false,
      targetZone: 'mansion',
      roomHint: 'Dining Room, Kitchen & Bedrooms',
    },
    {
      id: 'task_meat_supply',
      label: 'Check kitchen raw-meat supply & serve dining guests',
      category: 'guest',
      completed: false,
      targetZone: 'mansion',
      roomHint: 'Kitchen -> Dining Room',
    },
    {
      id: 'task_cctv',
      label: 'Monitor the CCTV security cameras for anomalies',
      category: 'security',
      completed: false,
      targetZone: 'mansion',
      roomHint: 'Security Office',
    },
  ];

  // Add varied procedural tasks per level
  const extraCleaning = [
    'Inspect the Guest Room & clear floor grime',
    'Sweep the Storage Room entrance',
    'Organize the Foyer before visitors arrive',
  ];
  const extraPrep = [
    'Test lantern light & inspect hiding wardrobes in the Hallway',
    'Check the Front Entrance door for visitors',
  ];

  tasks.push({
    id: 'task_extra_clean',
    label: extraCleaning[Math.floor(rand() * extraCleaning.length)],
    category: 'cleaning',
    completed: false,
    targetZone: 'mansion',
    roomHint: 'Mansion Wing',
  });

  tasks.push({
    id: 'task_prep_door',
    label: extraPrep[Math.floor(rand() * extraPrep.length)],
    category: 'preparation',
    completed: false,
    targetZone: 'mansion',
    roomHint: 'Foyer / Hallway Door',
  });

  if (config.event === 'HALLOWEEN') {
    tasks.push({
      id: 'task_event_halloween',
      label: 'Halloween: Collect sweets in Kitchen for trick-or-treaters',
      category: 'event',
      completed: false,
      targetZone: 'mansion',
      roomHint: 'Kitchen -> Front Door',
    });
  } else if (config.event === 'CHRISTMAS') {
    tasks.push({
      id: 'task_event_christmas',
      label: 'Christmas: Leave all wrapped presents unopened (DO NOT OPEN)',
      category: 'event',
      completed: true,
      targetZone: 'mansion',
      roomHint: 'Mansion Rooms',
    });
  } else if (config.event === 'EASTER') {
    tasks.push({
      id: 'task_event_easter',
      label: 'Easter: Discover hidden painted Easter eggs around the mansion',
      category: 'event',
      completed: false,
      targetZone: 'mansion',
      roomHint: 'Mansion & Hidden Rooms',
    });
  }

  tasks.push({
    id: 'task_midnight_ritual',
    label: 'At 12:00 AM: Enter Dark Hallway, clean spot, hold lantern & summon',
    category: 'preparation',
    completed: false,
    targetZone: 'hallway',
    roomHint: 'The Special Dark Hallway',
  });

  return tasks;
}

/**
 * Builds a deterministic, guaranteed-connected 3D grid map containing:
 * 1) The Large Mansion (West/South section: Foyer, Main Corridor, Dining Room, Kitchen,
 *    Bedrooms, Guest Room, Storage Room, Security Office, Hidden Secret Room).
 * 2) The Special Dark Hallway (East/North wing separated by the Heavy Hallway Door,
 *    featuring long red-carpeted corridors, branching passages, hiding spots, grandfather clocks,
 *    treasure chests, and the designated midnight ritual spot).
 *
 * Tile size = 4 meters so corridors are >= 4-8m wide and spacious in first person.
 */
export function buildLevelMap(levelNumber: number): LevelMapData {
  const config = generateLevelConfig(levelNumber);
  const rand = mulberry32(config.seed + 997);

  const gridWidth = 30;
  const gridHeight = 28;
  const tileSize = 4;

  const grid: TileType[][] = Array.from({ length: gridHeight }, () =>
    Array<TileType>(gridWidth).fill(0)
  );
  const zoneGrid: EnvironmentZone[][] = Array.from({ length: gridHeight }, () =>
    Array<EnvironmentZone>(gridWidth).fill('mansion')
  );

  const carveRect = (
    x: number,
    z: number,
    w: number,
    h: number,
    tile: TileType,
    zone: EnvironmentZone
  ) => {
    for (let gz = z; gz < z + h; gz++) {
      for (let gx = x; gx < x + w; gx++) {
        if (gz >= 1 && gz < gridHeight - 1 && gx >= 1 && gx < gridWidth - 1) {
          grid[gz][gx] = tile;
          zoneGrid[gz][gx] = zone;
        }
      }
    }
  };

  // --- 1. MANSION LAYOUT (x: 1..15, z: 1..25) ---
  // Grand Foyer (south center of mansion)
  carveRect(6, 19, 5, 5, 1, 'mansion');
  // Main Mansion Spine Corridor (2 tiles wide = 8m wide!)
  carveRect(7, 5, 3, 14, 1, 'mansion');
  // Cross Corridor
  carveRect(2, 11, 13, 2, 1, 'mansion');

  // Dining Room (West upper)
  carveRect(2, 5, 4, 5, 1, 'mansion');
  grid[7][6] = 3; // Doorway from corridor to Dining Room

  // Kitchen (West middle-lower)
  carveRect(2, 14, 4, 5, 1, 'mansion');
  grid[15][6] = 3; // Doorway to Kitchen
  grid[10][3] = 3; // Connecting door Dining <-> Kitchen

  // Master Bedroom (North-West)
  carveRect(2, 1, 5, 3, 1, 'mansion');
  grid[4][4] = 3;

  // Guest Room (East-North of mansion)
  carveRect(11, 5, 4, 4, 1, 'mansion');
  grid[7][10] = 3;

  // Security Camera Office (East-Mid of mansion)
  carveRect(11, 14, 4, 4, 1, 'mansion');
  grid[15][10] = 3;

  // Storage Room (South-East of mansion)
  carveRect(11, 19, 4, 4, 1, 'mansion');
  grid[20][10] = 3;

  // Hidden Secret Room (North-Center behind Storage/Bedroom variation per level)
  const secretShift = Math.floor(rand() * 3);
  carveRect(8 + secretShift, 1, 3, 3, 1, 'mansion');
  grid[4][8 + secretShift] = 3;

  // --- 2. SPECIAL DARK HALLWAY (x: 16..28, z: 1..25) ---
  // Threshold connecting Mansion Cross Corridor (x=14,z=11..12) to Special Hallway
  grid[11][15] = 3; // Heavy Hallway Doorway!
  zoneGrid[11][15] = 'hallway';

  // Long Primary Dark Hallway (2 tiles wide = 8m wide, running north-south + branches)
  carveRect(16, 3, 2, 20, 2, 'hallway');

  // Procedural branching wings in the Special Dark Hallway based on level
  const branchZs = [4, 9, 15, 20];
  const branchOffsets = branchZs.map((bz, idx) => ({
    z: Math.max(2, Math.min(23, bz + (idx % 2 === 0 ? 0 : Math.floor(rand() * 2)))),
    len: 5 + Math.floor(rand() * 5),
  }));

  for (const b of branchOffsets) {
    carveRect(18, b.z, b.len, 2, 2, 'hallway');
  }

  // East connecting loop corridor so player can outmaneuver monsters around loops!
  carveRect(25, 4, 2, 18, 2, 'hallway');
  // Connect top and bottom branches all the way to x=26
  carveRect(18, 4, 8, 2, 2, 'hallway');
  carveRect(18, 15, 8, 2, 2, 'hallway');
  carveRect(18, 21, 8, 2, 2, 'hallway');

  // Dark Alcoves / Side Chambers off the hallway for wardrobes & treasure chests
  carveRect(20, 7, 3, 3, 2, 'hallway');
  grid[6][21] = 3; // Doorway into alcove 1

  carveRect(20, 17, 3, 3, 2, 'hallway');
  grid[16][21] = 3; // Doorway into alcove 2

  const toWorld = (gx: number, gz: number) => ({
    x: (gx + 0.5) * tileSize,
    z: (gz + 0.5) * tileSize,
  });

  const rooms: RoomMarker[] = [
    { id: 'foyer', name: 'Grand Foyer', zone: 'mansion', gridX: 6, gridZ: 19, width: 5, height: 5 },
    { id: 'corridor', name: 'Main Corridor', zone: 'mansion', gridX: 7, gridZ: 5, width: 3, height: 14 },
    { id: 'dining', name: 'Dining Room', zone: 'mansion', gridX: 2, gridZ: 5, width: 4, height: 5 },
    { id: 'kitchen', name: 'Kitchen', zone: 'mansion', gridX: 2, gridZ: 14, width: 4, height: 5 },
    { id: 'bedroom', name: 'Master Bedroom', zone: 'mansion', gridX: 2, gridZ: 1, width: 5, height: 3 },
    { id: 'guest_room', name: 'Guest Quarters', zone: 'mansion', gridX: 11, gridZ: 5, width: 4, height: 4 },
    { id: 'security', name: 'Security Office', zone: 'mansion', gridX: 11, gridZ: 14, width: 4, height: 4 },
    { id: 'storage', name: 'Storage Room', zone: 'mansion', gridX: 11, gridZ: 19, width: 4, height: 4 },
    { id: 'secret_room', name: 'Hidden Chamber', zone: 'mansion', gridX: 8 + secretShift, gridZ: 1, width: 3, height: 3, isSecret: true },
    { id: 'dark_hallway', name: 'The Special Dark Hallway', zone: 'hallway', gridX: 16, gridZ: 3, width: 11, height: 20 },
  ];

  // Interactables
  const interactables: InteractableDef[] = [];

  // Front Entrance Door (Foyer south wall)
  const frontPos = toWorld(8, 23.6);
  interactables.push({
    id: 'front_door',
    type: 'front_door',
    label: 'Front Mansion Door',
    zone: 'mansion',
    x: frontPos.x,
    z: frontPos.z,
    rotationY: 0,
    roomId: 'foyer',
    isOpen: false,
  });

  // Heavy Brass Door into Special Dark Hallway
  const hallDoorPos = toWorld(15, 11);
  interactables.push({
    id: 'hallway_door',
    type: 'hallway_door',
    label: 'Special Dark Hallway Door',
    zone: 'mansion',
    x: hallDoorPos.x,
    z: hallDoorPos.z,
    rotationY: Math.PI / 2,
    roomId: 'corridor',
    isOpen: false,
  });

  // Interior Mansion Doors
  const interiorDoors: Array<{ id: string; label: string; gx: number; gz: number; rot: number; room: string }> = [
    { id: 'door_dining', label: 'Dining Room Door', gx: 6, gz: 7, rot: Math.PI / 2, room: 'dining' },
    { id: 'door_kitchen', label: 'Kitchen Door', gx: 6, gz: 15, rot: Math.PI / 2, room: 'kitchen' },
    { id: 'door_guest', label: 'Guest Room Door', gx: 10, gz: 7, rot: Math.PI / 2, room: 'guest_room' },
    { id: 'door_security', label: 'Security Office Door', gx: 10, gz: 15, rot: Math.PI / 2, room: 'security' },
    { id: 'door_storage', label: 'Storage Door', gx: 10, gz: 20, rot: Math.PI / 2, room: 'storage' },
    { id: 'door_bedroom', label: 'Master Bedroom Door', gx: 4, gz: 4, rot: 0, room: 'bedroom' },
    { id: 'door_secret', label: 'Hidden Chamber Door', gx: 8 + secretShift, gz: 4, rot: 0, room: 'secret_room' },
  ];
  for (const d of interiorDoors) {
    const p = toWorld(d.gx, d.gz);
    interactables.push({
      id: d.id,
      type: 'door',
      label: d.label,
      zone: 'mansion',
      x: p.x,
      z: p.z,
      rotationY: d.rot,
      roomId: d.room,
      isOpen: false,
    });
  }

  // Hallway mysterious doors
  const hDoor1 = toWorld(21, 6);
  interactables.push({
    id: 'hall_door_alcove1',
    type: 'door',
    label: 'Mysterious Oak Door',
    zone: 'hallway',
    x: hDoor1.x,
    z: hDoor1.z,
    rotationY: 0,
    isOpen: false,
  });
  const hDoor2 = toWorld(21, 16);
  interactables.push({
    id: 'hall_door_alcove2',
    type: 'door',
    label: 'Old Hallway Door',
    zone: 'hallway',
    x: hDoor2.x,
    z: hDoor2.z,
    rotationY: 0,
    isOpen: false,
  });

  // Dining Table & Guests
  const diningPos = toWorld(3.5, 7);
  interactables.push({
    id: 'dining_table',
    type: 'dining_table',
    label: 'Dining Table (Serve Guests / Talk)',
    zone: 'mansion',
    x: diningPos.x,
    z: diningPos.z,
    roomId: 'dining',
  });

  // Kitchen Raw Meat Supply
  const meatPos = toWorld(3, 16.5);
  interactables.push({
    id: 'raw_meat_fridge',
    type: 'raw_meat_fridge',
    label: 'Raw Meat Supply Locker',
    zone: 'mansion',
    x: meatPos.x,
    z: meatPos.z,
    roomId: 'kitchen',
  });

  // Security CCTV Terminal
  const cctvPos = toWorld(13, 16);
  interactables.push({
    id: 'cctv_terminal',
    type: 'cctv_terminal',
    label: 'Security Camera Monitor',
    zone: 'mansion',
    x: cctvPos.x,
    z: cctvPos.z,
    roomId: 'security',
  });

  // Dirt Spots in Mansion
  const dirtCandidates = [
    { gx: 4, gz: 8, room: 'dining' },
    { gx: 4, gz: 15, room: 'kitchen' },
    { gx: 8, gz: 10, room: 'corridor' },
    { gx: 12, gz: 7, room: 'guest_room' },
    { gx: 3, gz: 2, room: 'bedroom' },
    { gx: 12, gz: 21, room: 'storage' },
  ];
  for (let i = 0; i < Math.min(config.dirtSpotCount, dirtCandidates.length); i++) {
    const dc = dirtCandidates[(i + (levelNumber % dirtCandidates.length)) % dirtCandidates.length];
    const p = toWorld(dc.gx, dc.gz);
    interactables.push({
      id: `dirt_${i}`,
      type: 'dirt',
      label: 'Floor Dirt / Grime (Clean)',
      zone: 'mansion',
      x: p.x,
      z: p.z,
      roomId: dc.room,
      completed: false,
    });
  }

  // Designated Midnight Ritual Cleaning Spot inside Special Dark Hallway
  const ritualPos = toWorld(16.5, 11.5);
  interactables.push({
    id: 'ritual_spot',
    type: 'ritual_spot',
    label: 'Designated Midnight Hallway Spot',
    zone: 'hallway',
    x: ritualPos.x,
    z: ritualPos.z,
    completed: false,
  });

  // Hiding Places (Wardrobes, Closets, Old Wooden Boxes) inside Special Dark Hallway & Mansion
  const hidingSpots: Array<{ id: string; type: 'hiding_wardrobe' | 'hiding_closet' | 'hiding_box'; label: string; zone: EnvironmentZone; gx: number; gz: number; rot: number }> = [
    { id: 'hide_hall_1', type: 'hiding_wardrobe', label: 'Old Wooden Wardrobe', zone: 'hallway', gx: 16.2, gz: 5.5, rot: Math.PI / 2 },
    { id: 'hide_hall_2', type: 'hiding_closet', label: 'Dark Hallway Closet', zone: 'hallway', gx: 17.5, gz: 17.5, rot: -Math.PI / 2 },
    { id: 'hide_hall_3', type: 'hiding_box', label: 'Old Wooden Box', zone: 'hallway', gx: 22.5, gz: 4.5, rot: 0 },
    { id: 'hide_hall_4', type: 'hiding_wardrobe', label: 'Carved Wardrobe', zone: 'hallway', gx: 25.3, gz: 11, rot: -Math.PI / 2 },
    { id: 'hide_hall_5', type: 'hiding_box', label: 'Tall Storage Crate', zone: 'hallway', gx: 21.5, gz: 18.5, rot: 0 },
    { id: 'hide_mansion_1', type: 'hiding_wardrobe', label: 'Bedroom Wardrobe', zone: 'mansion', gx: 2.5, gz: 1.5, rot: 0 },
    { id: 'hide_mansion_2', type: 'hiding_closet', label: 'Storage Closet', zone: 'mansion', gx: 13.8, gz: 21.5, rot: -Math.PI / 2 },
  ];
  for (const h of hidingSpots) {
    const p = toWorld(h.gx, h.gz);
    interactables.push({
      id: h.id,
      type: h.type,
      label: h.label,
      zone: h.zone,
      x: p.x,
      z: p.z,
      rotationY: h.rot,
    });
  }

  // Grandfather Clocks in the Special Dark Hallway
  const clock1 = toWorld(16.2, 8.2);
  const clock2 = toWorld(25.3, 18.5);
  interactables.push(
    { id: 'clock_1', type: 'grandfather_clock', label: 'Antique Grandfather Clock', zone: 'hallway', x: clock1.x, z: clock1.z, rotationY: Math.PI / 2 },
    { id: 'clock_2', type: 'grandfather_clock', label: 'Antique Grandfather Clock', zone: 'hallway', x: clock2.x, z: clock2.z, rotationY: -Math.PI / 2 }
  );

  // Rare Treasure Chests (Secret Room & Deep Dark Hallway)
  const chestSecret = toWorld(9 + secretShift, 1.8);
  interactables.push({
    id: 'chest_secret',
    type: 'treasure_chest',
    label: 'Rare Mansion Treasure Chest',
    zone: 'mansion',
    x: chestSecret.x,
    z: chestSecret.z,
    roomId: 'secret_room',
    completed: false,
  });

  if (config.treasureChestCount > 1 || levelNumber % 2 === 0) {
    const chestHall = toWorld(21.5, 8.2);
    interactables.push({
      id: 'chest_hallway',
      type: 'treasure_chest',
      label: 'Rare Hallway Treasure Chest',
      zone: 'hallway',
      x: chestHall.x,
      z: chestHall.z,
      completed: false,
    });
  }

  // Event-specific interactive objects
  if (config.event === 'HALLOWEEN') {
    const sweetsPos = toWorld(4.5, 17.5);
    interactables.push({
      id: 'halloween_sweets',
      type: 'halloween_sweets',
      label: 'Bowl of Halloween Sweets',
      zone: 'mansion',
      x: sweetsPos.x,
      z: sweetsPos.z,
      roomId: 'kitchen',
      completed: false,
    });
  } else if (config.event === 'CHRISTMAS') {
    const p1 = toWorld(8.5, 20.5);
    const p2 = toWorld(12.5, 6.5);
    interactables.push(
      { id: 'xmas_present_1', type: 'christmas_present', label: 'Wrapped Christmas Present (DO NOT OPEN)', zone: 'mansion', x: p1.x, z: p1.z, completed: false },
      { id: 'xmas_present_2', type: 'christmas_present', label: 'Wrapped Christmas Present (DO NOT OPEN)', zone: 'mansion', x: p2.x, z: p2.z, completed: false }
    );
  } else if (config.event === 'EASTER') {
    const e1 = toWorld(3.5, 2.2);
    const e2 = toWorld(13.5, 20.5);
    const e3 = toWorld(21.5, 17.8);
    interactables.push(
      { id: 'easter_egg_1', type: 'easter_egg', label: 'Painted Easter Egg', zone: 'mansion', x: e1.x, z: e1.z, completed: false },
      { id: 'easter_egg_2', type: 'easter_egg', label: 'Painted Easter Egg', zone: 'mansion', x: e2.x, z: e2.z, completed: false },
      { id: 'easter_egg_3', type: 'easter_egg', label: 'Golden Easter Egg', zone: 'hallway', x: e3.x, z: e3.z, completed: false }
    );
  }

  // Spawn player in Grand Foyer facing North down the wide Main Corridor (never facing a wall!)
  const spawnWorld = toWorld(8, 21);
  const hallwayEntry = toWorld(16.5, 11.5);
  const mansionReturnEntry = toWorld(14, 11.5);

  const monsterPatrolPoints = [
    toWorld(16.5, 4.5),
    toWorld(25.5, 4.5),
    toWorld(25.5, 15.5),
    toWorld(25.5, 21.5),
    toWorld(16.5, 21.5),
    toWorld(21.5, 15.5),
    toWorld(16.5, 11.5),
  ];

  const cameraFeedTargets = [
    {
      id: 'cam_foyer',
      name: 'CAM 01 · Front Entrance & Foyer',
      x: toWorld(6.5, 19.5).x,
      y: 3.1,
      z: toWorld(6.5, 19.5).z,
      lookX: frontPos.x,
      lookZ: frontPos.z,
      zone: 'mansion' as EnvironmentZone,
    },
    {
      id: 'cam_dining',
      name: 'CAM 02 · Dining Room',
      x: toWorld(2.3, 5.3).x,
      y: 3.1,
      z: toWorld(2.3, 5.3).z,
      lookX: diningPos.x,
      lookZ: diningPos.z,
      zone: 'mansion' as EnvironmentZone,
    },
    {
      id: 'cam_corridor',
      name: 'CAM 03 · Main Corridor',
      x: toWorld(8, 5.3).x,
      y: 3.1,
      z: toWorld(8, 5.3).z,
      lookX: toWorld(8, 16).x,
      lookZ: toWorld(8, 16).z,
      zone: 'mansion' as EnvironmentZone,
    },
    {
      id: 'cam_kitchen',
      name: 'CAM 04 · Kitchen',
      x: toWorld(5.5, 14.3).x,
      y: 3.1,
      z: toWorld(5.5, 14.3).z,
      lookX: meatPos.x,
      lookZ: meatPos.z,
      zone: 'mansion' as EnvironmentZone,
    },
    {
      id: 'cam_hallway',
      name: 'CAM 05 · Special Hallway Threshold',
      x: toWorld(16.2, 3.5).x,
      y: 3.1,
      z: toWorld(16.2, 3.5).z,
      lookX: ritualPos.x,
      lookZ: ritualPos.z,
      zone: 'hallway' as EnvironmentZone,
    },
  ];

  return {
    gridWidth,
    gridHeight,
    tileSize,
    grid,
    zoneGrid,
    rooms,
    interactables,
    playerSpawn: { x: spawnWorld.x, z: spawnWorld.z, yaw: 0 }, // yaw=0 looks toward -Z (North down corridor)
    hallwayEntry,
    mansionReturnEntry,
    monsterPatrolPoints,
    ritualSpot: ritualPos,
    cameraFeedTargets,
  };
}
