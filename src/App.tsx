import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameCanvas, GameCanvasHandle, LiveSimSnapshot, MobileInputState } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { MainMenu } from './components/MainMenu';
import {
  ChecklistModal,
  CctvModal,
  DoorstepModal,
  GuestDialogueModal,
  RulesIntroOverlay,
  StatusModal,
} from './components/Modals';
import { audioEngine } from './game/audio';
import { buildLevelMap, generateDailyTasks, generateLevelConfig } from './game/levels';
import {
  advanceInGameClock,
  advanceMidnightRitual,
  buildGuestQuestionPool,
  computeUnlockedAbilities,
  createSaltCircleState,
  evaluateDoorstepAction,
  evaluateGuestAnswer,
  evaluateGuestSchedule,
  isDawnEscapeTime,
  isMidnightWindow,
  loadSaveData,
  persistSaveData,
  sanitizeMonsterSelection,
  stepSaltCircle,
} from './game/rules';
import {
  DailyTask,
  DoorstepEvent,
  GameScreenState,
  GameSettings,
  GuestQuestion,
  GuestScheduleState,
  InteractableDef,
  MONSTER_IDENTITIES,
  MidnightRitualStage,
  MonsterId,
  SaltCircleState,
  SaveGameData,
  TOTAL_LEVELS,
} from './game/types';

export default function App() {
  const [saveData, setSaveData] = useState<SaveGameData>(() => loadSaveData());
  const [screenState, setScreenState] = useState<GameScreenState>('title');
  const [activeLevel, setActiveLevel] = useState<number>(() => loadSaveData().currentLevel);

  // Start morning shift at 08:00 AM (480 in-game minutes)
  const [inGameMinutes, setInGameMinutes] = useState<number>(8 * 60);
  const [tasks, setTasks] = useState<DailyTask[]>(() =>
    generateDailyTasks(generateLevelConfig(loadSaveData().currentLevel))
  );

  // Guest & Doorstep states
  const [guestSchedule, setGuestSchedule] = useState<GuestScheduleState>({
    guestsPresent: true,
    rawMeatServed: false,
    rawMeatSupply: 0,
    tablePrepared: false,
    departureDeadlineMin: 12 * 60,
    hostileDeadlineMin: 14 * 60,
    refuseToLeaveReason: null,
    problemCorrected: false,
    guestsHostile: false,
    questionsAskedCount: 0,
    lastAnswers: [],
  });
  const [doorstepEvent, setDoorstepEvent] = useState<DoorstepEvent | null>(null);
  const [activeGuestQuestion, setActiveGuestQuestion] = useState<GuestQuestion | null>(null);
  const [guestReaction, setGuestReaction] = useState<string | null>(null);
  const [showDoorstepModal, setShowDoorstepModal] = useState(false);

  // CCTV, Checklist, Midnight Ritual & Salt Circle
  const [activeCctvIndex, setActiveCctvIndex] = useState<number | null>(null);
  const [showChecklist, setShowChecklist] = useState(false);
  const [ritualStage, setRitualStage] = useState<MidnightRitualStage>('WAITING_FOR_MIDNIGHT');
  const [ritualAreaCleaned, setRitualAreaCleaned] = useState(false);
  const [chantedSummon, setChantedSummon] = useState(false);
  const [saltCircle, setSaltCircle] = useState<SaltCircleState>({
    active: false,
    progress: 0,
    timeRemainingSec: 0,
    maxTimeSec: 7,
  });

  const [cctvCheckedToday, setCctvCheckedToday] = useState(false);
  const [uncleanedDirtCount, setUncleanedDirtCount] = useState(3);
  const [hasSweets, setHasSweets] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [gameOverReason, setGameOverReason] = useState<string | undefined>(undefined);

  const levelConfig = useMemo(() => generateLevelConfig(activeLevel), [activeLevel]);
  const mapData = useMemo(() => buildLevelMap(activeLevel), [activeLevel]);

  const [snapshot, setSnapshot] = useState<LiveSimSnapshot>(() => ({
    playerX: mapData.playerSpawn.x,
    playerZ: mapData.playerSpawn.z,
    playerYaw: mapData.playerSpawn.yaw,
    zone: 'mansion',
    currentRoomName: 'Grand Foyer',
    exploredTiles: new Set<string>(),
    nearbyInteractable: null,
    nearestMonsterDist: 999,
    nearestMonsterBearingRad: 0,
    lanternOn: true,
    lanternFuel: 100,
    isHiding: false,
    isCrouching: false,
    noiseLevel: 0.08,
    distanceWalkedInHallway: 0,
  }));

  const canvasHandleRef = useRef<GameCanvasHandle | null>(null);
  const mobileInputRef = useRef<MobileInputState>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    sneak: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
  });

  // Sync body[data-state] for clean state machine observability
  useEffect(() => {
    const mapped =
      screenState === 'intro'
        ? 'playing'
        : screenState === 'victory'
          ? 'gameover'
          : screenState;
    document.body.dataset.state = mapped;
    if (screenState !== 'playing') {
      document.exitPointerLock?.();
    }
  }, [screenState]);

  // Apply audio settings on mount & updates
  useEffect(() => {
    audioEngine.applySettings(saveData.settings);
  }, [saveData.settings]);

  const showToast = useCallback((msg: string) => {
    setStatusBanner(msg);
  }, []);

  useEffect(() => {
    if (!statusBanner) return;
    const t = window.setTimeout(() => setStatusBanner(null), 4200);
    return () => clearTimeout(t);
  }, [statusBanner]);

  const initializeShift = useCallback(
    (levelNum: number, skipIntro: boolean) => {
      const cfg = generateLevelConfig(levelNum);
      setActiveLevel(levelNum);
      setInGameMinutes(8 * 60); // 08:00 AM morning start
      setTasks(generateDailyTasks(cfg));
      setUncleanedDirtCount(cfg.dirtSpotCount);
      setCctvCheckedToday(false);
      setHasSweets(false);
      setDoorstepEvent(null);
      setActiveGuestQuestion(null);
      setGuestReaction(null);
      setShowDoorstepModal(false);
      setActiveCctvIndex(null);
      setShowChecklist(false);
      setRitualStage('WAITING_FOR_MIDNIGHT');
      setRitualAreaCleaned(false);
      setChantedSummon(false);
      setSaltCircle({ active: false, progress: 0, timeRemainingSec: 0, maxTimeSec: 7 });
      setGameOverReason(undefined);
      setGuestSchedule({
        guestsPresent: true,
        rawMeatServed: false,
        rawMeatSupply: 0,
        tablePrepared: false,
        departureDeadlineMin: 12 * 60,
        hostileDeadlineMin: 14 * 60,
        refuseToLeaveReason: null,
        problemCorrected: false,
        guestsHostile: false,
        questionsAskedCount: 0,
        lastAnswers: [],
      });
      canvasHandleRef.current?.resetForLevel(levelNum);

      const nextSave: SaveGameData = {
        ...saveData,
        currentLevel: levelNum,
        highestUnlockedLevel: Math.max(saveData.highestUnlockedLevel, levelNum),
      };
      setSaveData(nextSave);
      persistSaveData(nextSave);

      audioEngine.startMusic(cfg.event);
      setScreenState(skipIntro ? 'playing' : 'intro');
    },
    [saveData]
  );

  // Support ?autostart=1 to jump directly into playable mansion
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      initializeShift(saveData.currentLevel, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatic 4:00 AM Victory Transition -> Next Day
  useEffect(() => {
    if (screenState !== 'victory') return;
    const t = window.setTimeout(() => {
      const nextLvl = Math.min(TOTAL_LEVELS, activeLevel + 1);
      initializeShift(nextLvl, true);
    }, 5200);
    return () => clearTimeout(t);
  }, [screenState, activeLevel, initializeShift]);

  // Keyboard shortcuts for Pause (Escape / P), CCTV (M), Salt Circle (Space)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (activeCctvIndex !== null) {
          setActiveCctvIndex(null);
          return;
        }
        if (showChecklist) {
          setShowChecklist(false);
          return;
        }
        if (activeGuestQuestion) {
          setActiveGuestQuestion(null);
          return;
        }
        if (showDoorstepModal) {
          setShowDoorstepModal(false);
          return;
        }
        if (screenState === 'playing') {
          setScreenState('paused');
        } else if (screenState === 'paused') {
          setScreenState('playing');
        }
      } else if (e.code === 'KeyM' && screenState === 'playing') {
        setActiveCctvIndex((prev) => (prev === null ? 0 : null));
        setCctvCheckedToday(true);
        setTasks((prev) =>
          prev.map((t) => (t.id === 'task_cctv' ? { ...t, completed: true } : t))
        );
      } else if (e.code === 'Space' && saltCircle.active) {
        e.preventDefault();
        audioEngine.playSfx('salt');
        setSaltCircle((prev) => {
          const res = stepSaltCircle(prev, 0.45, true);
          if (res.outcome === 'SAVED') {
            showToast('Salt circle complete! The monster retreats.');
          }
          return res.next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screenState, activeCctvIndex, showChecklist, activeGuestQuestion, showDoorstepModal, saltCircle.active, showToast]);

  const awardAbilityProgress = useCallback(
    (key: keyof SaveGameData['abilityProgress'], amount: number) => {
      setSaveData((prev) => {
        const nextProg = { ...prev.abilityProgress, [key]: prev.abilityProgress[key] + amount };
        const nextUnlocked = computeUnlockedAbilities(nextProg, prev.abilitiesUnlocked);
        if (nextUnlocked.length > prev.abilitiesUnlocked.length) {
          showToast('New Ability Unlocked!');
        }
        const next = { ...prev, abilityProgress: nextProg, abilitiesUnlocked: nextUnlocked };
        persistSaveData(next);
        return next;
      });
    },
    [showToast]
  );

  // Simulation Time Tick (3 real minutes = 1 in-game hour)
  const lastInGameMinRef = useRef(inGameMinutes);
  lastInGameMinRef.current = inGameMinutes;

  const handleTimeTick = useCallback(
    (realDeltaSec: number, sneakingSec: number, darknessSec: number) => {
      if (
        activeGuestQuestion ||
        showDoorstepModal ||
        activeCctvIndex !== null ||
        showChecklist
      ) {
        return; // Pause simulation time during dialogue/menus
      }

      if (sneakingSec > 0) awardAbilityProgress('SILENT_STEPS', sneakingSec);
      if (darknessSec > 0) awardAbilityProgress('DARK_VISION', darknessSec);

      // Step emergency salt circle timer if active
      if (saltCircle.active) {
        setSaltCircle((prev) => {
          const res = stepSaltCircle(prev, realDeltaSec, false);
          if (res.outcome === 'CAUGHT') {
            audioEngine.playSfx('jumpscare');
            setGameOverReason('The monster reached you before you finished the Salt Circle.');
            setScreenState('gameover');
          }
          return res.next;
        });
      }

      const prevMin = lastInGameMinRef.current;
      const nextMin = advanceInGameClock(prevMin, realDeltaSec);
      setInGameMinutes(nextMin);

      // Trigger morning doorstep visitor (Lady or Short Man) around 09:15 AM
      if (prevMin < 9 * 60 + 15 && nextMin >= 9 * 60 + 15 && !doorstepEvent) {
        const isLady = levelConfig.levelNumber % 2 === 1;
        const didKnock = levelConfig.levelNumber % 3 !== 0;
        audioEngine.playSfx('knock');
        setDoorstepEvent({
          type: isLady ? 'LADY' : 'SHORT_MAN',
          didKnock,
          appearanceCategory: levelConfig.levelNumber % 5 === 0 ? 'RARE' : 'REGULAR',
          resolved: false,
          active: true,
          arrivedAtInGameMin: nextMin,
        });
        showToast(
          isLady
            ? didKnock
              ? 'Knock, knock... Check the Front Door (Remember Rule 4).'
              : 'Someone is standing silently at the Front Door.'
            : 'Someone is at the Front Door.'
        );
      }

      // Halloween night children visitor around 10:30 PM
      if (
        levelConfig.event === 'HALLOWEEN' &&
        prevMin < 22 * 60 + 30 &&
        nextMin >= 22 * 60 + 30
      ) {
        audioEngine.playSfx('knock');
        setDoorstepEvent({
          type: 'TRICK_OR_TREATERS',
          didKnock: true,
          resolved: false,
          active: true,
          arrivedAtInGameMin: nextMin,
        });
        showToast('Halloween children knocked at the Front Door for sweets!');
      }

      // Evaluate Guest Departure Schedule (12:00 PM departure, 2:00 PM lethal deadline)
      const schedEval = evaluateGuestSchedule(
        nextMin,
        guestSchedule,
        uncleanedDirtCount,
        cctvCheckedToday
      );
      if (schedEval.status === 'OK' && nextMin >= 12 * 60 && guestSchedule.guestsPresent) {
        setGuestSchedule((prev) => ({ ...prev, guestsPresent: false, refuseToLeaveReason: null }));
        showToast('12:00 PM: The guests are satisfied and have departed.');
      } else if (schedEval.status === 'WARNING_AFTER_NOON') {
        setGuestSchedule((prev) => ({ ...prev, refuseToLeaveReason: schedEval.reason }));
      } else if (schedEval.status === 'HOSTILE_KILL') {
        audioEngine.playSfx('jumpscare');
        setGameOverReason(`2:00 PM passed: ${schedEval.reason}`);
        setScreenState('gameover');
      }

      // Midnight Ritual progression (12:00 AM -> 4:00 AM)
      const nextStage = advanceMidnightRitual(ritualStage, {
        inGameMinutes: nextMin,
        zone: snapshot.zone,
        ritualAreaCleaned,
        lanternOn: snapshot.lanternOn,
        chantedSummon,
        distanceWalkedInHallway: snapshot.distanceWalkedInHallway,
      });
      if (nextStage !== ritualStage) {
        setRitualStage(nextStage);
        if (nextStage === 'SURVIVAL_ACTIVE') {
          audioEngine.playSfx('summon');
          showToast('The Midnight Monsters have spawned in the Dark Hallway! Survive until 4:00 AM!');
        }
      }

      // Check 4:00 AM Survival Victory!
      if (ritualStage === 'SURVIVAL_ACTIVE' && isDawnEscapeTime(nextMin)) {
        audioEngine.playSfx('victory');
        setRitualStage('COMPLETED');
        setTasks((prev) =>
          prev.map((t) => (t.id === 'task_midnight_ritual' ? { ...t, completed: true } : t))
        );
        setSaveData((prev) => {
          const nextLvl = Math.min(TOTAL_LEVELS, activeLevel + 1);
          const next: SaveGameData = {
            ...prev,
            totalNightsSurvived: prev.totalNightsSurvived + 1,
            highestUnlockedLevel: Math.max(prev.highestUnlockedLevel, nextLvl),
            currentLevel: nextLvl,
          };
          persistSaveData(next);
          return next;
        });
        setScreenState('victory');
      }
    },
    [
      activeGuestQuestion,
      showDoorstepModal,
      activeCctvIndex,
      showChecklist,
      awardAbilityProgress,
      saltCircle.active,
      doorstepEvent,
      levelConfig,
      guestSchedule,
      uncleanedDirtCount,
      cctvCheckedToday,
      ritualStage,
      snapshot.zone,
      snapshot.lanternOn,
      snapshot.distanceWalkedInHallway,
      ritualAreaCleaned,
      chantedSummon,
      activeLevel,
      showToast,
    ]
  );

  const handleInteract = useCallback(
    (def: InteractableDef) => {
      if (def.type === 'dirt') {
        canvasHandleRef.current?.markInteractableDone(def.id);
        audioEngine.playSfx('clean');
        setUncleanedDirtCount((c) => {
          const next = Math.max(0, c - 1);
          if (next === 0) {
            setTasks((prev) =>
              prev.map((t) =>
                t.id === 'task_clean_house' || t.id === 'task_extra_clean'
                  ? { ...t, completed: true }
                  : t
              )
            );
            showToast('All mansion dirt spots cleaned!');
          } else {
            showToast(`Cleaned grime (${next} remaining).`);
          }
          return next;
        });
      } else if (def.type === 'ritual_spot') {
        audioEngine.playSfx('clean');
        setRitualAreaCleaned(true);
        showToast('Designated midnight hallway area cleaned.');
      } else if (def.type === 'raw_meat_fridge') {
        setGuestSchedule((prev) => ({ ...prev, rawMeatSupply: prev.rawMeatSupply + 2 }));
        showToast('Collected fresh Raw Meat from the kitchen locker.');
      } else if (def.type === 'dining_table') {
        const pool = buildGuestQuestionPool(
          levelConfig.event,
          uncleanedDirtCount,
          guestSchedule.rawMeatServed,
          doorstepEvent?.type === 'SHORT_MAN' && doorstepEvent.resolved,
          doorstepEvent?.type === 'LADY' && doorstepEvent.didKnock
        );
        const q = pool[guestSchedule.questionsAskedCount % pool.length];
        setGuestReaction(null);
        setActiveGuestQuestion(q);
      } else if (def.type === 'cctv_terminal') {
        setActiveCctvIndex(0);
        setCctvCheckedToday(true);
        setTasks((prev) =>
          prev.map((t) => (t.id === 'task_cctv' ? { ...t, completed: true } : t))
        );
      } else if (def.type === 'front_door') {
        if (doorstepEvent?.active) {
          setShowDoorstepModal(true);
        } else {
          canvasHandleRef.current?.openDoor(def.id, !def.isOpen);
          audioEngine.playSfx('door');
        }
      } else if (def.type === 'hallway_door') {
        canvasHandleRef.current?.openDoor(def.id, !def.isOpen);
        audioEngine.playSfx('door');
        setTasks((prev) =>
          prev.map((t) => (t.id === 'task_prep_door' ? { ...t, completed: true } : t))
        );
        showToast(
          !def.isOpen
            ? 'Entering The Special Dark Hallway — No map exists beyond this door.'
            : 'Closed the Special Hallway Door.'
        );
      } else if (def.type === 'treasure_chest') {
        canvasHandleRef.current?.markInteractableDone(def.id);
        audioEngine.playSfx('chest');
        awardAbilityProgress('TREASURE_SENSE', 1);
        awardAbilityProgress('EXPLORER', 1);
        setSaveData((prev) => {
          const updated = {
            ...prev,
            inventory: [
              ...prev.inventory,
              {
                id: `relic_${Date.now()}`,
                name: 'Antique Brass Key & Relic',
                description: `Recovered from a rare chest on Level ${activeLevel}.`,
                quantity: 1,
                category: 'collectible' as const,
              },
            ],
          };
          persistSaveData(updated);
          return updated;
        });
        showToast('Opened a Rare Treasure Chest!');
      } else if (def.type === 'christmas_present') {
        // RULE: NEVER OPEN THE CHRISTMAS PRESENTS!
        audioEngine.playSfx('jumpscare');
        setGameOverReason('You opened a forbidden Christmas present.');
        setScreenState('gameover');
      } else if (def.type === 'halloween_sweets') {
        setHasSweets(true);
        canvasHandleRef.current?.markInteractableDone(def.id);
        setTasks((prev) =>
          prev.map((t) => (t.id === 'task_event_halloween' ? { ...t, completed: true } : t))
        );
        showToast('Collected Halloween sweets from the kitchen.');
      } else if (def.type === 'easter_egg') {
        canvasHandleRef.current?.markInteractableDone(def.id);
        audioEngine.playSfx('chest');
        setTasks((prev) =>
          prev.map((t) => (t.id === 'task_event_easter' ? { ...t, completed: true } : t))
        );
        showToast('Discovered a hidden painted Easter Egg!');
      }
    },
    [
      levelConfig.event,
      uncleanedDirtCount,
      guestSchedule.rawMeatServed,
      guestSchedule.questionsAskedCount,
      doorstepEvent,
      awardAbilityProgress,
      activeLevel,
      showToast,
    ]
  );

  const handleGuestAnswer = (answer: 'YES' | 'NO') => {
    if (!activeGuestQuestion) return;
    const reaction = evaluateGuestAnswer(
      activeGuestQuestion,
      answer,
      guestSchedule.lastAnswers
    );
    setGuestReaction(reaction.responseText);
    setGuestSchedule((prev) => ({
      ...prev,
      questionsAskedCount: prev.questionsAskedCount + 1,
      lastAnswers: [...prev.lastAnswers, { questionId: activeGuestQuestion.id, answer }],
    }));
    awardAbilityProgress('SHARP_MIND', 1);

    if (reaction.hostile) {
      audioEngine.playSfx('jumpscare');
      setTimeout(() => {
        setActiveGuestQuestion(null);
        setGameOverReason('Rule 1 violated: You said NO to the house.');
        setScreenState('gameover');
      }, 1200);
    }
  };

  const handleServeRawMeat = () => {
    if (guestSchedule.rawMeatSupply <= 0) return;
    setGuestSchedule((prev) => ({
      ...prev,
      rawMeatServed: true,
      rawMeatSupply: prev.rawMeatSupply - 1,
    }));
    setTasks((prev) =>
      prev.map((t) => (t.id === 'task_meat_supply' ? { ...t, completed: true } : t))
    );
    setGuestReaction('"Fresh raw meat. Thank you, maid."');
    showToast('Served raw meat to the dining guests.');
  };

  const handleDoorstepResolve = (action: 'OPEN_DOOR' | 'KEEP_CLOSED', lookedAtEyes: boolean) => {
    if (!doorstepEvent) return;
    const res = evaluateDoorstepAction(doorstepEvent, action, lookedAtEyes);
    setShowDoorstepModal(false);
    setDoorstepEvent((prev) => (prev ? { ...prev, active: false, resolved: true } : null));
    awardAbilityProgress('AWARENESS', 1);

    if (!res.survived) {
      audioEngine.playSfx('jumpscare');
      setGameOverReason(res.reason ?? res.message);
      setScreenState('gameover');
    } else {
      if (action === 'OPEN_DOOR') {
        canvasHandleRef.current?.openDoor('front_door', true);
        audioEngine.playSfx('door');
      }
      showToast(res.message);
    }
  };

  const handleChantSummon = () => {
    audioEngine.playSfx('summon');
    audioEngine.speakText('I summon, I summon.', 0.72, 0.55);
    setChantedSummon(true);
    showToast('You spoke "I SUMMON, I SUMMON." Now walk forward down the Hallway...');
  };

  const handleSkipToMidnight = () => {
    setInGameMinutes(0); // Exactly 12:00 AM
    showToast('12:00 AM Midnight has struck. Enter the Special Dark Hallway!');
  };

  const handleMonsterCatch = useCallback((monsterId: MonsterId) => {
    const info = MONSTER_IDENTITIES.find((m) => m.id === monsterId);
    setGameOverReason(`${info?.name ?? 'A tall black creature'} caught you in the Dark Hallway.`);
    setScreenState('gameover');
  }, []);

  const handleLeftHallwayDuringSurvival = useCallback(() => {
    setSaltCircle(createSaltCircleState(saveData.abilitiesUnlocked.includes('SHARP_MIND')));
    showToast('YOU LEFT THE HALLWAY! Complete the Salt Circle immediately!');
  }, [saveData.abilitiesUnlocked, showToast]);

  const handleUpdateMonsters = (count: number, monsters: MonsterId[]) => {
    setSaveData((prev) => {
      const sanitized = sanitizeMonsterSelection(count, monsters);
      const next = { ...prev, selectedMonsterCount: sanitized.length, selectedMonsters: sanitized };
      persistSaveData(next);
      return next;
    });
  };

  const handleUpdateSettings = (settings: GameSettings) => {
    audioEngine.applySettings(settings);
    setSaveData((prev) => {
      const next = { ...prev, settings };
      persistSaveData(next);
      return next;
    });
  };

  const isMidnightDark = isMidnightWindow(inGameMinutes) || inGameMinutes >= 21 * 60;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070608]">
      {/* Isolated 3D First-Person WebGL Viewport */}
      <GameCanvas
        levelNumber={activeLevel}
        screenState={screenState}
        settings={saveData.settings}
        selectedMonsters={saveData.selectedMonsters}
        ritualStage={ritualStage}
        isMidnightDarkness={isMidnightDark}
        activeCctvIndex={activeCctvIndex}
        abilities={saveData.abilitiesUnlocked}
        doorstepVisitorType={doorstepEvent?.active ? doorstepEvent.type : null}
        mobileInputRef={mobileInputRef}
        canvasHandleRef={canvasHandleRef}
        onSnapshotUpdate={setSnapshot}
        onInteract={handleInteract}
        onMonsterCatch={handleMonsterCatch}
        onLeftHallwayDuringSurvival={handleLeftHallwayDuringSurvival}
        onTimeTick={handleTimeTick}
      />

      {/* Main Menu */}
      {screenState === 'title' && (
        <MainMenu
          saveData={saveData}
          onNewGame={(lvl) => initializeShift(lvl, false)}
          onContinue={() => initializeShift(saveData.currentLevel, true)}
          onUpdateMonsters={handleUpdateMonsters}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {/* Automatic 6-Rule Voice Introduction (Controls Locked Until Finished) */}
      {screenState === 'intro' && (
        <RulesIntroOverlay
          levelNumber={activeLevel}
          onComplete={() => setScreenState('playing')}
        />
      )}

      {/* Active Gameplay HUD */}
      {screenState === 'playing' && activeCctvIndex === null && (
        <GameHUD
          snapshot={snapshot}
          mapData={mapData}
          levelConfig={levelConfig}
          inGameMinutes={inGameMinutes}
          tasks={tasks}
          ritualStage={ritualStage}
          saltCircle={saltCircle}
          doorstepEvent={doorstepEvent}
          guestWarning={guestSchedule.refuseToLeaveReason}
          statusBanner={statusBanner}
          abilities={saveData.abilitiesUnlocked}
          settings={saveData.settings}
          mobileInputRef={mobileInputRef}
          onToggleLantern={() => canvasHandleRef.current?.toggleLantern()}
          onInteract={() => canvasHandleRef.current?.triggerInteract()}
          onToggleCrouch={() => canvasHandleRef.current?.toggleCrouch()}
          onToggleHide={() => {
            canvasHandleRef.current?.toggleHide();
            if (ritualStage === 'SURVIVAL_ACTIVE') awardAbilityProgress('AWARENESS', 1);
          }}
          onOpenChecklist={() => setShowChecklist(true)}
          onOpenCctv={() => {
            setActiveCctvIndex(0);
            setCctvCheckedToday(true);
            setTasks((prev) =>
              prev.map((t) => (t.id === 'task_cctv' ? { ...t, completed: true } : t))
            );
          }}
          onPause={() => setScreenState('paused')}
          onChantSummon={handleChantSummon}
          onPourSalt={() => {
            audioEngine.playSfx('salt');
            setSaltCircle((prev) => {
              const res = stepSaltCircle(prev, 0.5, true);
              if (res.outcome === 'SAVED') showToast('Salt circle complete! The monster retreats.');
              return res.next;
            });
          }}
          onSkipToMidnightWait={handleSkipToMidnight}
        />
      )}

      {/* Guest YES/NO Question Modal */}
      {screenState === 'playing' && activeGuestQuestion && (
        <GuestDialogueModal
          question={activeGuestQuestion}
          reactionMessage={guestReaction}
          rawMeatServed={guestSchedule.rawMeatServed}
          rawMeatSupply={guestSchedule.rawMeatSupply}
          onServeRawMeat={handleServeRawMeat}
          onAnswer={handleGuestAnswer}
          onClose={() => setActiveGuestQuestion(null)}
        />
      )}

      {/* Doorstep Lady / Short Man / Halloween Modal */}
      {screenState === 'playing' && showDoorstepModal && doorstepEvent && (
        <DoorstepModal
          event={doorstepEvent}
          hasSweets={hasSweets}
          onResolve={handleDoorstepResolve}
          onClose={() => setShowDoorstepModal(false)}
        />
      )}

      {/* Live 3D CCTV Security Camera Monitor */}
      {screenState === 'playing' && activeCctvIndex !== null && (
        <CctvModal
          mapData={mapData}
          levelConfig={levelConfig}
          activeIndex={activeCctvIndex}
          onSelectCamera={setActiveCctvIndex}
          onClose={() => setActiveCctvIndex(null)}
        />
      )}

      {/* Daily Checklist Drawer */}
      {screenState === 'playing' && showChecklist && (
        <ChecklistModal
          tasks={tasks}
          levelConfig={levelConfig}
          onClose={() => setShowChecklist(false)}
        />
      )}

      {/* Pause / 4:00 AM Victory / Game Over Modals */}
      {(screenState === 'paused' || screenState === 'victory' || screenState === 'gameover') && (
        <StatusModal
          mode={screenState}
          levelNumber={activeLevel}
          reason={gameOverReason}
          onResume={() => setScreenState('playing')}
          onNextDay={() => initializeShift(Math.min(TOTAL_LEVELS, activeLevel + 1), true)}
          onRestartLevel={() => initializeShift(activeLevel, true)}
          onReturnTitle={() => {
            audioEngine.stopMusic();
            setScreenState('title');
          }}
        />
      )}
    </div>
  );
}
