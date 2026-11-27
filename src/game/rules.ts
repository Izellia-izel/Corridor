import {
  ABILITIES,
  AbilityId,
  AbilityProgress,
  DEFAULT_SETTINGS,
  DoorstepEvent,
  EnvironmentZone,
  GuestQuestion,
  GuestScheduleState,
  INGAME_MINUTES_PER_DAY,
  LevelMapData,
  MAX_MONSTERS,
  MONSTER_IDENTITIES,
  MidnightRitualStage,
  MonsterId,
  REAL_SECONDS_PER_INGAME_HOUR,
  REAL_SECONDS_PER_INGAME_MINUTE,
  RandomEventType,
  SaltCircleState,
  SaveGameData,
  TOTAL_LEVELS,
} from './types';

// ============================================================================
// 1. TIME CONVERSION: 3 Real-Life Minutes = 1 In-Game Hour
// ============================================================================

export function realSecondsToInGameMinutes(realSeconds: number): number {
  return realSeconds / REAL_SECONDS_PER_INGAME_MINUTE;
}

export function inGameMinutesToRealSeconds(inGameMinutes: number): number {
  return inGameMinutes * REAL_SECONDS_PER_INGAME_MINUTE;
}

export function advanceInGameClock(currentInGameMinutes: number, realDeltaSeconds: number): number {
  const deltaInGameMin = realDeltaSeconds / REAL_SECONDS_PER_INGAME_MINUTE;
  return (currentInGameMinutes + deltaInGameMin) % INGAME_MINUTES_PER_DAY;
}

export function formatGameClock(inGameMinutes: number): string {
  const normalized = ((Math.floor(inGameMinutes) % INGAME_MINUTES_PER_DAY) + INGAME_MINUTES_PER_DAY) % INGAME_MINUTES_PER_DAY;
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
}

export function isMidnightWindow(inGameMinutes: number): boolean {
  const normalized = ((inGameMinutes % INGAME_MINUTES_PER_DAY) + INGAME_MINUTES_PER_DAY) % INGAME_MINUTES_PER_DAY;
  // 12:00 AM (0) to 3:59 AM (239)
  return normalized >= 0 && normalized < 4 * 60;
}

export function isDawnEscapeTime(inGameMinutes: number): boolean {
  const normalized = ((inGameMinutes % INGAME_MINUTES_PER_DAY) + INGAME_MINUTES_PER_DAY) % INGAME_MINUTES_PER_DAY;
  // 4:00 AM (240) to 5:30 AM (330)
  return normalized >= 4 * 60 && normalized < 5 * 60 + 30;
}

export { REAL_SECONDS_PER_INGAME_HOUR };

// ============================================================================
// 2. MONSTER SELECTION CAP (MAX 5) & SPATIAL AUDIO ATTENUATION
// ============================================================================

export function sanitizeMonsterSelection(count: number, selected?: MonsterId[]): MonsterId[] {
  const clampedCount = Math.max(1, Math.min(MAX_MONSTERS, Math.floor(count)));
  const validIds = new Set<MonsterId>(MONSTER_IDENTITIES.map((m) => m.id));
  const unique: MonsterId[] = [];
  if (selected) {
    for (const id of selected) {
      if (validIds.has(id) && !unique.includes(id)) {
        unique.push(id);
      }
    }
  }
  for (const m of MONSTER_IDENTITIES) {
    if (unique.length >= clampedCount) break;
    if (!unique.includes(m.id)) unique.push(m.id);
  }
  return unique.slice(0, clampedCount);
}

export function computeMonsterAudioGain(distanceMeters: number, maxRange = 36): number {
  if (distanceMeters >= maxRange) return 0;
  if (distanceMeters <= 2) return 1;
  const t = 1 - (distanceMeters - 2) / (maxRange - 2);
  return Math.max(0, Math.min(1, t * t));
}

// ============================================================================
// 3. HOUSE RULES: LADY KNOCKING, SHORT MAN, GUESTS & RAW MEAT
// ============================================================================

export interface DoorstepEvaluation {
  survived: boolean;
  message: string;
  reason?: string;
}

export function evaluateDoorstepAction(
  event: DoorstepEvent,
  action: 'OPEN_DOOR' | 'KEEP_CLOSED',
  lookedAtEyes: boolean
): DoorstepEvaluation {
  if (event.type === 'LADY') {
    if (lookedAtEyes) {
      return {
        survived: false,
        message: 'You looked The Lady directly in the eyes.',
        reason: 'Rule 4 violated: NEVER EVER look The Lady in the eyes.',
      };
    }
    if (event.didKnock && action === 'OPEN_DOOR') {
      return {
        survived: false,
        message: 'She knocked on the door, and you opened it.',
        reason: 'Rule 4 violated: If The Lady KNOCKS, DO NOT open the door.',
      };
    }
    if (!event.didKnock && action === 'KEEP_CLOSED') {
      return {
        survived: false,
        message: 'She stood silently without knocking, and you left her outside.',
        reason: 'Rule 4 violated: If The Lady DOES NOT knock, you MUST open the door.',
      };
    }
    return {
      survived: true,
      message: event.didKnock
        ? 'You kept the door locked while she knocked. Her footsteps fade.'
        : 'You opened the door without looking at her eyes. She glides silently past.',
    };
  }

  if (event.type === 'SHORT_MAN') {
    if (action === 'KEEP_CLOSED') {
      return {
        survived: false,
        message: 'You refused entry to the Short Man.',
        reason: 'The Short Man must be allowed inside. He does not eat — he only observes.',
      };
    }
    return {
      survived: true,
      message: 'The Short Man steps quietly inside to observe from the corner.',
    };
  }

  // Halloween trick-or-treaters
  return {
    survived: true,
    message:
      action === 'OPEN_DOOR'
        ? 'You handed sweets to the Halloween children at the doorstep.'
        : 'You left the porch quiet as the children moved on.',
  };
}

export interface GuestScheduleEvaluation {
  status: 'OK' | 'WARNING_AFTER_NOON' | 'HOSTILE_KILL';
  reason: string | null;
}

export function evaluateGuestSchedule(
  inGameMinutes: number,
  schedule: GuestScheduleState,
  uncleanedDirtCount: number,
  cctvChecked: boolean
): GuestScheduleEvaluation {
  if (!schedule.guestsPresent) {
    return { status: 'OK', reason: null };
  }

  // Check if everything is satisfied by 12:00 PM
  let problem: string | null = null;
  if (!schedule.rawMeatServed) {
    problem = 'Guests have not been served their raw meat.';
  } else if (uncleanedDirtCount > 0) {
    problem = 'The house is still unclean before departure.';
  } else if (!cctvChecked) {
    problem = 'Security cameras have not been checked today.';
  }

  if (inGameMinutes < schedule.departureDeadlineMin) {
    return { status: 'OK', reason: problem };
  }

  if (problem === null) {
    return { status: 'OK', reason: null };
  }

  // Between 12:00 PM and 2:00 PM: Warning state — player has until 2:00 PM to fix!
  if (inGameMinutes < schedule.hostileDeadlineMin) {
    return { status: 'WARNING_AFTER_NOON', reason: problem };
  }

  // Past 2:00 PM and problem still unresolved: Guests become hostile and kill player
  return { status: 'HOSTILE_KILL', reason: problem };
}

// ============================================================================
// 4. GUEST QUESTIONS & DIALOGUE MEMORY (NEVER SAY NO)
// ============================================================================

export function buildGuestQuestionPool(
  event: RandomEventType,
  uncleanedDirtCount: number,
  rawMeatServed: boolean,
  shortManArrived: boolean,
  ladyKnocked: boolean
): GuestQuestion[] {
  const pool: GuestQuestion[] = [
    {
      id: 'q_bedroom_clean',
      guestName: 'Guest I · The Pale Gentleman',
      question: 'Have you cleaned the house and my bedroom this morning?',
      safeAnswer: uncleanedDirtCount === 0 ? 'YES' : 'YES', // Rule 1: NEVER SAY NO!
      contextRule: 'Remember Rule 1: Never say NO, and finish cleaning before noon.',
    },
    {
      id: 'q_raw_meat',
      guestName: 'Guest II · The Veiled Guest',
      question: 'Did you prepare our raw meat?',
      safeAnswer: 'YES',
      contextRule: rawMeatServed ? 'The meat is served.' : 'Serve raw meat immediately!',
    },
    {
      id: 'q_kitchen_check',
      guestName: 'Guest III · The Tall Diner',
      question: 'Have you checked the kitchen cold locker?',
      safeAnswer: 'YES',
    },
    {
      id: 'q_short_man',
      guestName: 'Guest I · The Pale Gentleman',
      question: 'Did you see the short man observing from the hall?',
      safeAnswer: shortManArrived ? 'YES' : 'YES',
    },
    {
      id: 'q_front_door',
      guestName: 'Guest II · The Veiled Guest',
      question: 'Have you checked the front door today?',
      safeAnswer: 'YES',
    },
    {
      id: 'q_hallway_steps',
      guestName: 'Guest III · The Tall Diner',
      question: 'Did you hear someone walking in the dark hallway?',
      safeAnswer: 'YES',
      isMonsterInDisguise: true,
    },
    {
      id: 'q_woman_outside',
      guestName: 'Guest II · The Veiled Guest',
      question: 'Have you seen a woman standing outside the mansion?',
      safeAnswer: 'YES',
    },
    {
      id: 'q_lady_knock',
      guestName: 'Guest I · The Pale Gentleman',
      question: ladyKnocked
        ? 'Did the Lady knock before entering?'
        : 'Will you obey the Lady’s knocking rule?',
      safeAnswer: 'YES',
    },
    {
      id: 'q_afraid',
      guestName: 'Guest III · The Tall Diner',
      question: 'Are you afraid of this house?',
      safeAnswer: 'YES',
    },
    {
      id: 'q_trap_say_no',
      guestName: 'Guest I · The Pale Gentleman',
      question: 'OK then, say NO.',
      safeAnswer: 'YES',
      isTrapNeverSayNo: true,
      contextRule: 'TRAP! Rule 1 forbids ever saying NO — even when asked to say NO!',
    },
  ];

  if (event === 'CHRISTMAS') {
    pool.push({
      id: 'q_xmas_presents',
      guestName: 'Guest II · Festive Visitor',
      question: 'Did you promise to leave the Christmas presents untouched?',
      safeAnswer: 'YES',
    });
  } else if (event === 'HALLOWEEN') {
    pool.push({
      id: 'q_halloween_sweets',
      guestName: 'Guest III · Masked Diner',
      question: 'Are the sweets ready for the children tonight?',
      safeAnswer: 'YES',
    });
  } else if (event === 'EASTER') {
    pool.push({
      id: 'q_easter_eggs',
      guestName: 'Guest I · Spring Diner',
      question: 'Have you spotted the painted eggs hidden in the house?',
      safeAnswer: 'YES',
    });
  }

  return pool;
}

export interface GuestAnswerReaction {
  violatedRule1: boolean;
  hostile: boolean;
  responseText: string;
}

export function evaluateGuestAnswer(
  question: GuestQuestion,
  answer: 'YES' | 'NO',
  previousAnswers: Array<{ questionId: string; answer: 'YES' | 'NO' }>
): GuestAnswerReaction {
  if (answer === 'NO') {
    return {
      violatedRule1: true,
      hostile: true,
      responseText: question.isTrapNeverSayNo
        ? '"You said NO..." The guest smiles too wide as the lights snap out.'
        : '"You dared say NO in this house?" The guests rise from their chairs.',
    };
  }

  const repeated = previousAnswers.some((a) => a.questionId === question.id);
  if (question.isTrapNeverSayNo) {
    return {
      violatedRule1: false,
      hostile: false,
      responseText: '"Clever maid. You remembered the First Rule."',
    };
  }
  if (repeated) {
    return {
      violatedRule1: false,
      hostile: false,
      responseText: '"Yes, you told us earlier. Keep your eyes on the clock."',
    };
  }
  return {
    violatedRule1: false,
    hostile: false,
    responseText: '"Good. Do not forget your duties before noon."',
  };
}

// ============================================================================
// 5. MIDNIGHT RITUAL & SALT CIRCLE EMERGENCY MECHANIC
// ============================================================================

export function advanceMidnightRitual(
  stage: MidnightRitualStage,
  params: {
    inGameMinutes: number;
    zone: EnvironmentZone;
    ritualAreaCleaned: boolean;
    lanternOn: boolean;
    chantedSummon: boolean;
    distanceWalkedInHallway: number;
  }
): MidnightRitualStage {
  if (stage === 'COMPLETED' || stage === 'SURVIVAL_ACTIVE') return stage;

  if (!isMidnightWindow(params.inGameMinutes)) {
    return 'WAITING_FOR_MIDNIGHT';
  }

  if (params.zone !== 'hallway') {
    return 'ENTER_HALLWAY';
  }
  if (!params.ritualAreaCleaned) {
    return 'CLEAN_DESIGNATED_AREA';
  }
  if (!params.lanternOn) {
    return 'HOLD_LANTERN';
  }
  if (!params.chantedSummon) {
    return 'CHANT_SUMMON';
  }
  if (params.distanceWalkedInHallway < 3.0) {
    return 'WALK_TO_TRIGGER';
  }
  return 'SURVIVAL_ACTIVE';
}

export function createSaltCircleState(hasSharpMind: boolean): SaltCircleState {
  const maxTimeSec = hasSharpMind ? 10 : 7;
  return {
    active: true,
    progress: 0,
    timeRemainingSec: maxTimeSec,
    maxTimeSec,
  };
}

export function stepSaltCircle(
  state: SaltCircleState,
  dt: number,
  pouringInput: boolean
): { next: SaltCircleState; outcome: 'ONGOING' | 'SAVED' | 'CAUGHT' } {
  if (!state.active) return { next: state, outcome: 'ONGOING' };
  const nextTime = Math.max(0, state.timeRemainingSec - dt);
  const nextProgress = pouringInput
    ? Math.min(100, state.progress + dt * 42)
    : state.progress;

  if (nextProgress >= 100) {
    return {
      next: { ...state, active: false, progress: 100, timeRemainingSec: nextTime },
      outcome: 'SAVED',
    };
  }
  if (nextTime <= 0) {
    return {
      next: { ...state, active: false, progress: nextProgress, timeRemainingSec: 0 },
      outcome: 'CAUGHT',
    };
  }
  return {
    next: { ...state, progress: nextProgress, timeRemainingSec: nextTime },
    outcome: 'ONGOING',
  };
}

// ============================================================================
// 6. ABILITY UNLOCKS & MINIMAP VISIBILITY
// ============================================================================

export function shouldShowMinimap(zone: EnvironmentZone): boolean {
  // Rule: Minimap appears ONLY inside the house, completely disappears inside the Special Dark Hallway!
  return zone === 'mansion';
}

export function computeUnlockedAbilities(
  progress: AbilityProgress,
  existing: AbilityId[]
): AbilityId[] {
  const set = new Set<AbilityId>(existing);
  for (const def of ABILITIES) {
    if (progress[def.id] >= def.targetCount) {
      set.add(def.id);
    }
  }
  return Array.from(set);
}

// ============================================================================
// 7. GRID COLLISION & ZONE DETECTION
// ============================================================================

export function isWalkableAt(
  map: LevelMapData,
  worldX: number,
  worldZ: number,
  radius = 0.42,
  closedDoorPositions: Array<{ x: number; z: number }> = []
): boolean {
  const checkPoints = [
    [worldX - radius, worldZ - radius],
    [worldX + radius, worldZ - radius],
    [worldX - radius, worldZ + radius],
    [worldX + radius, worldZ + radius],
  ];

  for (const [px, pz] of checkPoints) {
    const gx = Math.floor(px / map.tileSize);
    const gz = Math.floor(pz / map.tileSize);
    if (gx < 0 || gz < 0 || gx >= map.gridWidth || gz >= map.gridHeight) {
      return false;
    }
    if (map.grid[gz][gx] === 0) {
      return false;
    }
  }

  for (const d of closedDoorPositions) {
    const dx = worldX - d.x;
    const dz = worldZ - d.z;
    if (dx * dx + dz * dz < (radius + 0.55) * (radius + 0.55)) {
      return false;
    }
  }

  return true;
}

export function getZoneAtWorldPos(
  map: LevelMapData,
  worldX: number,
  worldZ: number
): EnvironmentZone {
  const gx = Math.max(0, Math.min(map.gridWidth - 1, Math.floor(worldX / map.tileSize)));
  const gz = Math.max(0, Math.min(map.gridHeight - 1, Math.floor(worldZ / map.tileSize)));
  return map.zoneGrid[gz]?.[gx] ?? 'mansion';
}

// ============================================================================
// 8. SAVE / LOAD PERSISTENCE
// ============================================================================

const SAVE_STORAGE_KEY = 'dark_corridor_maids_house_save_v1';

export function createInitialSaveData(): SaveGameData {
  return {
    currentLevel: 1,
    highestUnlockedLevel: 1,
    selectedMonsterCount: 1,
    selectedMonsters: ['BREATHER'],
    abilitiesUnlocked: [],
    abilityProgress: {
      SILENT_STEPS: 0,
      EXPLORER: 0,
      TREASURE_SENSE: 0,
      DARK_VISION: 0,
      SHARP_MIND: 0,
      AWARENESS: 0,
    },
    inventory: [
      {
        id: 'brass_lantern',
        name: 'Maid’s Brass Lantern',
        description: 'Essential oil lantern for exploring the mansion and dark hallway.',
        quantity: 1,
        category: 'tool',
      },
      {
        id: 'emergency_salt',
        name: 'Purified Salt Pouch',
        description: 'Creates a protective salt circle if you flee the hallway at midnight.',
        quantity: 3,
        category: 'consumable',
      },
    ],
    totalNightsSurvived: 0,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadSaveData(): SaveGameData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialSaveData();
    }
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createInitialSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveGameData>;
    const base = createInitialSaveData();
    const monsterCount = Math.max(1, Math.min(MAX_MONSTERS, parsed.selectedMonsterCount ?? 1));
    return {
      ...base,
      ...parsed,
      currentLevel: Math.max(1, Math.min(TOTAL_LEVELS, parsed.currentLevel ?? 1)),
      highestUnlockedLevel: Math.max(1, Math.min(TOTAL_LEVELS, parsed.highestUnlockedLevel ?? 1)),
      selectedMonsterCount: monsterCount,
      selectedMonsters: sanitizeMonsterSelection(monsterCount, parsed.selectedMonsters),
      abilityProgress: { ...base.abilityProgress, ...(parsed.abilityProgress ?? {}) },
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return createInitialSaveData();
  }
}

export function persistSaveData(data: SaveGameData): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota errors
  }
}
