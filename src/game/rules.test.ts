import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceInGameClock,
  advanceMidnightRitual,
  buildGuestQuestionPool,
  computeMonsterAudioGain,
  computeUnlockedAbilities,
  createSaltCircleState,
  evaluateDoorstepAction,
  evaluateGuestAnswer,
  evaluateGuestSchedule,
  formatGameClock,
  getZoneAtWorldPos,
  inGameMinutesToRealSeconds,
  isDawnEscapeTime,
  isMidnightWindow,
  isWalkableAt,
  realSecondsToInGameMinutes,
  sanitizeMonsterSelection,
  shouldShowMinimap,
  stepSaltCircle,
} from './rules';
import { buildLevelMap, generateDailyTasks, generateLevelConfig, getChapterForLevel } from './levels';
import { CHAPTERS, HOUSE_RULES, INGAME_MINUTES_PER_DAY, MAX_MONSTERS, TOTAL_LEVELS } from './types';

test('Game clock converts exactly 3 real-life minutes to 1 in-game hour (72m = 24h)', () => {
  assert.equal(realSecondsToInGameMinutes(180), 60); // 3 real minutes = 1 in-game hour
  assert.equal(realSecondsToInGameMinutes(360), 120); // 6 real minutes = 2 in-game hours
  assert.equal(realSecondsToInGameMinutes(4320), INGAME_MINUTES_PER_DAY); // 72 real minutes = 24h
  assert.equal(inGameMinutesToRealSeconds(60), 180);

  assert.equal(formatGameClock(0), '12:00 AM');
  assert.equal(formatGameClock(4 * 60), '04:00 AM');
  assert.equal(formatGameClock(12 * 60), '12:00 PM');
  assert.equal(formatGameClock(14 * 60), '02:00 PM');

  const next = advanceInGameClock(11 * 60 + 50, 30); // +10 in-game mins in 30 real secs
  assert.equal(formatGameClock(next), '12:00 PM');
});

test('Monster selection never exceeds maximum of 5 monsters', () => {
  assert.equal(MAX_MONSTERS, 5);
  assert.equal(sanitizeMonsterSelection(99).length, 5);
  assert.equal(sanitizeMonsterSelection(0).length, 1);
  assert.equal(sanitizeMonsterSelection(3, ['CLICKER', 'WHISPERER']).length, 3);
  assert.ok(computeMonsterAudioGain(1) > computeMonsterAudioGain(15));
  assert.equal(computeMonsterAudioGain(40), 0);
});

test('All 1,000 levels and 10 chapters are procedurally generated with valid maps', () => {
  assert.equal(TOTAL_LEVELS, 1000);
  assert.equal(CHAPTERS.length, 10);
  assert.equal(HOUSE_RULES.length, 6);

  assert.equal(getChapterForLevel(1).title, 'THE FORGOTTEN CORRIDORS');
  assert.equal(getChapterForLevel(150).title, 'THE ABANDONED WING');
  assert.equal(getChapterForLevel(1000).title, 'THE FINAL CORRIDOR');

  const cfg1 = generateLevelConfig(1);
  const cfg500 = generateLevelConfig(500);
  const cfg1000 = generateLevelConfig(1000);
  assert.ok(cfg1000.difficultyMultiplier > cfg1.difficultyMultiplier);
  assert.ok(cfg500.recommendedMonsters.length >= 1 && cfg500.recommendedMonsters.length <= 5);

  const tasks = generateDailyTasks(cfg500);
  assert.ok(tasks.length >= 5);

  const map = buildLevelMap(1);
  assert.equal(isWalkableAt(map, map.playerSpawn.x, map.playerSpawn.z), true);
  assert.equal(getZoneAtWorldPos(map, map.playerSpawn.x, map.playerSpawn.z), 'mansion');
  assert.equal(getZoneAtWorldPos(map, map.hallwayEntry.x, map.hallwayEntry.z), 'hallway');
});

test('Minimap appears ONLY in the mansion and completely disappears in the Special Dark Hallway', () => {
  assert.equal(shouldShowMinimap('mansion'), true);
  assert.equal(shouldShowMinimap('hallway'), false);
});

test('Rule 4 (The Lady) & Short Man doorstep logic enforces exact rules', () => {
  // Lady knocks -> MUST NOT open
  assert.equal(
    evaluateDoorstepAction(
      { type: 'LADY', didKnock: true, resolved: false, active: true, arrivedAtInGameMin: 600 },
      'OPEN_DOOR',
      false
    ).survived,
    false
  );
  assert.equal(
    evaluateDoorstepAction(
      { type: 'LADY', didKnock: true, resolved: false, active: true, arrivedAtInGameMin: 600 },
      'KEEP_CLOSED',
      false
    ).survived,
    true
  );

  // Lady does NOT knock -> MUST open, never look in eyes
  assert.equal(
    evaluateDoorstepAction(
      { type: 'LADY', didKnock: false, resolved: false, active: true, arrivedAtInGameMin: 600 },
      'OPEN_DOOR',
      false
    ).survived,
    true
  );
  assert.equal(
    evaluateDoorstepAction(
      { type: 'LADY', didKnock: false, resolved: false, active: true, arrivedAtInGameMin: 600 },
      'OPEN_DOOR',
      true
    ).survived,
    false
  );

  // Short Man -> must allow inside
  assert.equal(
    evaluateDoorstepAction(
      { type: 'SHORT_MAN', didKnock: true, resolved: false, active: true, arrivedAtInGameMin: 630 },
      'OPEN_DOOR',
      false
    ).survived,
    true
  );
  assert.equal(
    evaluateDoorstepAction(
      { type: 'SHORT_MAN', didKnock: true, resolved: false, active: true, arrivedAtInGameMin: 630 },
      'KEEP_CLOSED',
      false
    ).survived,
    false
  );
});

test('Rule 1 (Never Say NO) & Guest 12:00 PM / 2:00 PM departure schedule', () => {
  const pool = buildGuestQuestionPool('NONE', 0, true, false, false);
  const trap = pool.find((q) => q.isTrapNeverSayNo);
  assert.ok(trap);

  assert.equal(evaluateGuestAnswer(trap, 'NO', []).violatedRule1, true);
  assert.equal(evaluateGuestAnswer(trap, 'YES', []).violatedRule1, false);

  const schedule = {
    guestsPresent: true,
    rawMeatServed: false,
    rawMeatSupply: 2,
    tablePrepared: true,
    departureDeadlineMin: 12 * 60,
    hostileDeadlineMin: 14 * 60,
    refuseToLeaveReason: null,
    problemCorrected: false,
    guestsHostile: false,
    questionsAskedCount: 0,
    lastAnswers: [],
  };

  assert.equal(evaluateGuestSchedule(11 * 60, schedule, 0, true).status, 'OK');
  assert.equal(evaluateGuestSchedule(12 * 60 + 30, schedule, 0, true).status, 'WARNING_AFTER_NOON');
  assert.equal(evaluateGuestSchedule(14 * 60 + 5, schedule, 0, true).status, 'HOSTILE_KILL');
  assert.equal(
    evaluateGuestSchedule(14 * 60 + 5, { ...schedule, rawMeatServed: true }, 0, true).status,
    'OK'
  );
});

test('Midnight ritual sequence, Salt Circle emergency, 4:00 AM victory, and Ability unlocks', () => {
  assert.equal(isMidnightWindow(0), true);
  assert.equal(isDawnEscapeTime(4 * 60), true);

  let stage = advanceMidnightRitual('WAITING_FOR_MIDNIGHT', {
    inGameMinutes: 0,
    zone: 'mansion',
    ritualAreaCleaned: false,
    lanternOn: false,
    chantedSummon: false,
    distanceWalkedInHallway: 0,
  });
  assert.equal(stage, 'ENTER_HALLWAY');

  stage = advanceMidnightRitual(stage, {
    inGameMinutes: 2,
    zone: 'hallway',
    ritualAreaCleaned: true,
    lanternOn: true,
    chantedSummon: true,
    distanceWalkedInHallway: 4.5,
  });
  assert.equal(stage, 'SURVIVAL_ACTIVE');

  let salt = createSaltCircleState(false);
  const res = stepSaltCircle(salt, 2.5, true);
  assert.equal(res.outcome, 'SAVED');

  const unlocked = computeUnlockedAbilities(
    { SILENT_STEPS: 35, EXPLORER: 1, TREASURE_SENSE: 2, DARK_VISION: 0, SHARP_MIND: 0, AWARENESS: 0 },
    []
  );
  assert.deepEqual(unlocked, ['SILENT_STEPS', 'TREASURE_SENSE']);
});
