export type GameScreenState =
  | 'title'
  | 'intro'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'gameover';

export type EnvironmentZone = 'mansion' | 'hallway';

export type RandomEventType = 'NONE' | 'HALLOWEEN' | 'CHRISTMAS' | 'EASTER';

export type MonsterId = 'BREATHER' | 'CLICKER' | 'WALKER' | 'WHISPERER' | 'CREAKER';

export interface MonsterIdentity {
  id: MonsterId;
  name: string;
  soundDescription: string;
  baseSpeed: number;
  hearingMultiplier: number;
  pitchHz: number;
}

export const MONSTER_IDENTITIES: MonsterIdentity[] = [
  {
    id: 'BREATHER',
    name: 'The Breather',
    soundDescription: 'Makes strange heavy breathing noises',
    baseSpeed: 3.6,
    hearingMultiplier: 1.0,
    pitchHz: 110,
  },
  {
    id: 'CLICKER',
    name: 'The Clicker',
    soundDescription: 'Makes repeated sharp clicking sounds',
    baseSpeed: 4.1,
    hearingMultiplier: 1.2,
    pitchHz: 880,
  },
  {
    id: 'WALKER',
    name: 'The Walker',
    soundDescription: 'Makes unusual approaching footsteps',
    baseSpeed: 3.9,
    hearingMultiplier: 1.05,
    pitchHz: 75,
  },
  {
    id: 'WHISPERER',
    name: 'The Whisperer',
    soundDescription: 'Makes distorted whispering sounds',
    baseSpeed: 4.3,
    hearingMultiplier: 1.15,
    pitchHz: 420,
  },
  {
    id: 'CREAKER',
    name: 'The Creaker',
    soundDescription: 'Makes strange wooden creaking noises',
    baseSpeed: 3.8,
    hearingMultiplier: 1.1,
    pitchHz: 195,
  },
];

export const MAX_MONSTERS = 5;
export const TOTAL_LEVELS = 1000;

// 3 real-life minutes = 1 in-game hour => 180 real seconds = 60 in-game minutes => 3 real seconds = 1 in-game minute
export const REAL_SECONDS_PER_INGAME_HOUR = 180;
export const REAL_SECONDS_PER_INGAME_MINUTE = 3;
export const INGAME_MINUTES_PER_DAY = 24 * 60; // 1440 in-game minutes = 72 real minutes

export interface HouseRule {
  number: number;
  title: string;
  spokenText: string;
  summary: string;
}

export const HOUSE_RULES: HouseRule[] = [
  {
    number: 1,
    title: 'NEVER SAY NO',
    spokenText:
      'Rule One: Never say no. Never say no to the house, its requests, or its instructions.',
    summary: 'Never say NO to the house requests or instructions.',
  },
  {
    number: 2,
    title: 'ALWAYS CLEAN THE HOUSE',
    spokenText:
      'Rule Two: Always clean the house. Complete every assigned cleaning duty before the hour grows late.',
    summary: 'Maintain the mansion and complete all assigned cleaning tasks.',
  },
  {
    number: 3,
    title: 'ALWAYS WATCH THE SECURITY CAMERAS',
    spokenText:
      'Rule Three: Always watch the security cameras. Monitor every corridor and pay attention to unusual activity.',
    summary: 'Regularly monitor the CCTV security cameras for anomalies.',
  },
  {
    number: 4,
    title: 'THE LADY AT THE DOORSTEP',
    spokenText:
      'Rule Four: The Lady at the doorstep. If a Lady comes to the doorstep and knocks, do not open the door. If she comes and does not knock, open the door. Never ever look her in the eyes.',
    summary: 'Knocks = Do NOT open. Silent = Open. NEVER look her in the eyes.',
  },
  {
    number: 5,
    title: 'THE MIDNIGHT HALLWAY',
    spokenText:
      'Rule Five: The midnight hallway. At exactly twelve A.M., go to the special hallway, clean the designated area, hold your lantern, and say: I summon, I summon. Then walk and survive until four A.M.',
    summary: 'At 12:00 AM enter the Dark Hallway, clean, hold lantern, chant & survive till 4:00 AM.',
  },
  {
    number: 6,
    title: 'THE GUESTS LOVE RAW MEAT',
    spokenText:
      'Rule Six: The guests love raw meat. Always keep the meat supply ready and serve the guests raw meat, or they will grow hostile.',
    summary: 'Maintain raw meat supply and serve it to the dining guests.',
  },
];

export interface ChapterDefinition {
  index: number;
  startLevel: number;
  endLevel: number;
  title: string;
  subtitle: string;
  fogDensity: number;
  ambientTint: string;
}

export const CHAPTERS: ChapterDefinition[] = [
  { index: 1, startLevel: 1, endLevel: 100, title: 'THE FORGOTTEN CORRIDORS', subtitle: 'Dusty halls where the first maids vanished', fogDensity: 0.055, ambientTint: '#121016' },
  { index: 2, startLevel: 101, endLevel: 200, title: 'THE ABANDONED WING', subtitle: 'Locked guest quarters and cold hearths', fogDensity: 0.06, ambientTint: '#101218' },
  { index: 3, startLevel: 201, endLevel: 300, title: 'THE ENDLESS ROOMS', subtitle: 'Doors that rearrange behind your footsteps', fogDensity: 0.065, ambientTint: '#141014' },
  { index: 4, startLevel: 301, endLevel: 400, title: 'THE BROKEN LIGHTS', subtitle: 'Flickering sconces and failing cameras', fogDensity: 0.072, ambientTint: '#0d0e12' },
  { index: 5, startLevel: 401, endLevel: 500, title: 'THE UNDERGROUND', subtitle: 'Damp stone cellars beneath the dining room', fogDensity: 0.078, ambientTint: '#0c100f' },
  { index: 6, startLevel: 501, endLevel: 600, title: 'THE SILENT FLOORS', subtitle: 'Every creak echoes twice in the dark', fogDensity: 0.082, ambientTint: '#100d12' },
  { index: 7, startLevel: 601, endLevel: 700, title: 'THE BLACK PASSAGE', subtitle: 'Long red carpets swallowed by ink', fogDensity: 0.088, ambientTint: '#0a090d' },
  { index: 8, startLevel: 701, endLevel: 800, title: 'THE LOST FACILITY', subtitle: 'Old surveillance rooms and rusted locks', fogDensity: 0.092, ambientTint: '#090d10' },
  { index: 9, startLevel: 801, endLevel: 900, title: 'THE UNKNOWN', subtitle: 'Guests who wear familiar faces', fogDensity: 0.098, ambientTint: '#11090c' },
  { index: 10, startLevel: 901, endLevel: 1000, title: 'THE FINAL CORRIDOR', subtitle: 'The heart of the Maid’s House awaits at midnight', fogDensity: 0.105, ambientTint: '#080609' },
];

export type TaskCategory = 'cleaning' | 'guest' | 'security' | 'preparation' | 'event';

export interface DailyTask {
  id: string;
  label: string;
  category: TaskCategory;
  completed: boolean;
  targetZone: EnvironmentZone;
  roomHint: string;
}

export type AbilityId =
  | 'SILENT_STEPS'
  | 'EXPLORER'
  | 'TREASURE_SENSE'
  | 'DARK_VISION'
  | 'SHARP_MIND'
  | 'AWARENESS';

export interface AbilityDefinition {
  id: AbilityId;
  name: string;
  description: string;
  unlockCriteria: string;
  targetCount: number;
}

export const ABILITIES: AbilityDefinition[] = [
  {
    id: 'SILENT_STEPS',
    name: 'Silent Steps',
    description: 'Reduces footstep noise by 35% when sneaking and walking.',
    unlockCriteria: 'Sneak quietly for 30 seconds total',
    targetCount: 30,
  },
  {
    id: 'EXPLORER',
    name: 'Explorer',
    description: 'Reveals wider areas of the mansion minimap faster.',
    unlockCriteria: 'Discover 3 hidden rooms or secret wings',
    targetCount: 3,
  },
  {
    id: 'TREASURE_SENSE',
    name: 'Treasure Sense',
    description: 'Treasure chests emit a faint brass chime when nearby.',
    unlockCriteria: 'Open 2 rare treasure chests',
    targetCount: 2,
  },
  {
    id: 'DARK_VISION',
    name: 'Dark Vision',
    description: 'Improves natural night sight when the lantern is switched off.',
    unlockCriteria: 'Navigate in darkness without the lantern for 25 seconds',
    targetCount: 25,
  },
  {
    id: 'SHARP_MIND',
    name: 'Sharp Mind',
    description: 'Highlights guest contradictions and extends Salt Circle reaction time.',
    unlockCriteria: 'Resolve 3 guest inspections or anomalies',
    targetCount: 3,
  },
  {
    id: 'AWARENESS',
    name: 'Awareness',
    description: 'Displays a subtle directional threat intuition when a monster approaches.',
    unlockCriteria: 'Survive 3 monster encounters or hiding moments',
    targetCount: 3,
  },
];

export interface AbilityProgress {
  SILENT_STEPS: number;
  EXPLORER: number;
  TREASURE_SENSE: number;
  DARK_VISION: number;
  SHARP_MIND: number;
  AWARENESS: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  category: 'key' | 'tool' | 'collectible' | 'consumable' | 'lore';
}

export interface GuestQuestion {
  id: string;
  guestName: string;
  question: string;
  safeAnswer: 'YES' | 'NO' | 'EITHER';
  contextRule?: string;
  isTrapNeverSayNo?: boolean;
  isMonsterInDisguise?: boolean;
}

export interface DoorstepEvent {
  type: 'LADY' | 'SHORT_MAN' | 'TRICK_OR_TREATERS';
  didKnock: boolean;
  appearanceCategory?: 'RARE' | 'REGULAR';
  resolved: boolean;
  active: boolean;
  arrivedAtInGameMin: number;
}

export interface GuestScheduleState {
  guestsPresent: boolean;
  rawMeatServed: boolean;
  rawMeatSupply: number;
  tablePrepared: boolean;
  departureDeadlineMin: number; // 12:00 PM = 12 * 60 = 720
  hostileDeadlineMin: number; // 2:00 PM = 14 * 60 = 840
  refuseToLeaveReason: string | null;
  problemCorrected: boolean;
  guestsHostile: boolean;
  questionsAskedCount: number;
  lastAnswers: Array<{ questionId: string; answer: 'YES' | 'NO' }>;
}

export type MidnightRitualStage =
  | 'WAITING_FOR_MIDNIGHT'
  | 'ENTER_HALLWAY'
  | 'CLEAN_DESIGNATED_AREA'
  | 'HOLD_LANTERN'
  | 'CHANT_SUMMON'
  | 'WALK_TO_TRIGGER'
  | 'SURVIVAL_ACTIVE'
  | 'COMPLETED';

export interface SaltCircleState {
  active: boolean;
  progress: number; // 0..100
  timeRemainingSec: number;
  maxTimeSec: number;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  monsterVolume: number;
  eventMusicVolume: number;
  environmentVolume: number;
  cameraSensitivity: number;
  movementSensitivity: number;
  fov: number;
  graphicsQuality: 'low' | 'medium' | 'high';
  fullscreen: boolean;
  mobileControlsMode: 'auto' | 'always' | 'off';
  mobileButtonScale: number;
  mobileControlOpacity: number;
  swapMobileSides: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.75,
  musicVolume: 0.6,
  monsterVolume: 0.85,
  eventMusicVolume: 0.65,
  environmentVolume: 0.7,
  cameraSensitivity: 1.0,
  movementSensitivity: 1.0,
  fov: 72,
  graphicsQuality: 'medium',
  fullscreen: false,
  mobileControlsMode: 'auto',
  mobileButtonScale: 1.0,
  mobileControlOpacity: 0.82,
  swapMobileSides: false,
};

export interface LevelConfig {
  levelNumber: number;
  chapter: ChapterDefinition;
  seed: number;
  event: RandomEventType;
  recommendedMonsters: MonsterId[];
  hallwayBranchCount: number;
  hallwayLength: number;
  difficultyMultiplier: number;
  cameraMalfunctionRate: number;
  treasureChestCount: number;
  dirtSpotCount: number;
  specialGuestBehavior: string;
}

export interface SaveGameData {
  currentLevel: number;
  highestUnlockedLevel: number;
  selectedMonsterCount: number;
  selectedMonsters: MonsterId[];
  abilitiesUnlocked: AbilityId[];
  abilityProgress: AbilityProgress;
  inventory: InventoryItem[];
  totalNightsSurvived: number;
  settings: GameSettings;
}

export type TileType =
  | 0 // Empty / Wall
  | 1 // Mansion Floor
  | 2 // Hallway Floor (Special Dark Hallway)
  | 3; // Doorway

export interface RoomMarker {
  id: string;
  name: string;
  zone: EnvironmentZone;
  gridX: number;
  gridZ: number;
  width: number;
  height: number;
  isSecret?: boolean;
}

export type InteractableType =
  | 'door'
  | 'front_door'
  | 'hallway_door'
  | 'dirt'
  | 'ritual_spot'
  | 'dining_table'
  | 'raw_meat_fridge'
  | 'cctv_terminal'
  | 'hiding_wardrobe'
  | 'hiding_closet'
  | 'hiding_box'
  | 'treasure_chest'
  | 'christmas_present'
  | 'halloween_sweets'
  | 'easter_egg'
  | 'grandfather_clock'
  | 'guest_npc';

export interface InteractableDef {
  id: string;
  type: InteractableType;
  label: string;
  zone: EnvironmentZone;
  x: number;
  z: number;
  rotationY?: number;
  roomId?: string;
  isOpen?: boolean;
  locked?: boolean;
  completed?: boolean;
  requiresKey?: boolean;
}

export interface LevelMapData {
  gridWidth: number;
  gridHeight: number;
  tileSize: number;
  grid: TileType[][];
  zoneGrid: EnvironmentZone[][];
  rooms: RoomMarker[];
  interactables: InteractableDef[];
  playerSpawn: { x: number; z: number; yaw: number };
  hallwayEntry: { x: number; z: number };
  mansionReturnEntry: { x: number; z: number };
  monsterPatrolPoints: Array<{ x: number; z: number }>;
  ritualSpot: { x: number; z: number };
  cameraFeedTargets: Array<{
    id: string;
    name: string;
    x: number;
    y: number;
    z: number;
    lookX: number;
    lookZ: number;
    zone: EnvironmentZone;
  }>;
}
