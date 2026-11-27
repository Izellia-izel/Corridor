import React, { useEffect, useState } from 'react';
import { audioEngine } from '../game/audio';
import {
  DailyTask,
  DoorstepEvent,
  GuestQuestion,
  HOUSE_RULES,
  LevelConfig,
  LevelMapData,
} from '../game/types';

// ----------------------------------------------------------------------------
// 1. AUTOMATIC SIX-RULE INTRODUCTION (Locks player movement until finished)
// ----------------------------------------------------------------------------
interface RulesIntroProps {
  levelNumber: number;
  onComplete: () => void;
}

export const RulesIntroOverlay: React.FC<RulesIntroProps> = ({ levelNumber, onComplete }) => {
  const [stepIndex, setStepIndex] = useState(-1); // -1 = Welcome greeting, 0..5 = Rules 1..6

  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];

    const runSequence = () => {
      audioEngine.speakText(
        'Welcome, Maid. Please listen carefully. There are rules you must follow.',
        0.84,
        0.7
      );
      let elapsed = 3400;

      HOUSE_RULES.forEach((rule, idx) => {
        const t = window.setTimeout(() => {
          if (cancelled) return;
          setStepIndex(idx);
          audioEngine.speakText(rule.spokenText, 0.85, 0.72);
        }, elapsed);
        timers.push(t);
        elapsed += 4600;
      });

      const finishTimer = window.setTimeout(() => {
        if (!cancelled) {
          audioEngine.stopSpeech();
          onComplete();
        }
      }, elapsed + 1000);
      timers.push(finishTimer);
    };

    runSequence();

    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
      audioEngine.stopSpeech();
    };
  }, [onComplete]);

  const currentRule = stepIndex >= 0 ? HOUSE_RULES[stepIndex] : null;

  return (
    <div
      data-testid="rules-intro-overlay"
      className="fixed inset-0 z-30 flex flex-col items-center justify-center p-6 bg-[#050407]/86 pointer-events-auto"
    >
      <div className="max-w-2xl w-full bg-[#0b090e]/96 border border-[#a88048]/40 p-6 sm:p-8 text-center">
        <p className="text-xs tracking-[0.25em] text-[#b89763] mb-2">
          LEVEL {levelNumber} · ORIENTATION (CONTROLS LOCKED)
        </p>
        <h2 className="font-display text-lg sm:text-2xl text-[#f3eadc] tracking-wide mb-6">
          WELCOME, MAID. PLEASE LISTEN CAREFULLY. THERE ARE RULES YOU MUST FOLLOW.
        </h2>

        {currentRule ? (
          <div className="p-5 bg-[#131018] border border-[#c99e56]/35 mb-6">
            <div className="text-xs font-mono-tabular text-[#c99e56] mb-1">
              RULE {currentRule.number} OF 6
            </div>
            <div className="font-display text-xl text-[#f7eee0] mb-2">{currentRule.title}</div>
            <p className="text-sm text-[#d4cabd] leading-relaxed">{currentRule.spokenText}</p>
          </div>
        ) : (
          <div className="p-5 bg-[#131018] border border-[#a88048]/25 mb-6 text-sm text-[#b5aa9c]">
            Listen as the house speaks its six laws...
          </div>
        )}

        <div className="flex items-center justify-center gap-2 mb-5">
          {HOUSE_RULES.map((r, i) => (
            <div
              key={r.number}
              className={`h-1.5 w-8 ${
                i < stepIndex
                  ? 'bg-[#c99e56]'
                  : i === stepIndex
                    ? 'bg-[#f3eadc]'
                    : 'bg-[#2a2430]'
              }`}
            />
          ))}
        </div>

        <p className="text-xs text-[#8f8578]">
          Movement unlocks automatically once all six rules have been read aloud.
        </p>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 2. GUEST QUESTION DIALOGUE MODAL (YES / NO)
// ----------------------------------------------------------------------------
interface GuestDialogueProps {
  question: GuestQuestion;
  reactionMessage: string | null;
  rawMeatServed: boolean;
  rawMeatSupply: number;
  onServeRawMeat: () => void;
  onAnswer: (answer: 'YES' | 'NO') => void;
  onClose: () => void;
}

export const GuestDialogueModal: React.FC<GuestDialogueProps> = ({
  question,
  reactionMessage,
  rawMeatServed,
  rawMeatSupply,
  onServeRawMeat,
  onAnswer,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#050407]/75 pointer-events-auto">
      <div className="max-w-lg w-full bg-[#0d0a10] border border-[#a88048]/45 p-6">
        <div className="flex items-center justify-between border-b border-[#a88048]/20 pb-2.5 mb-4">
          <h3 className="font-display text-base tracking-wider text-[#e8c688]">
            {question.guestName}
          </h3>
          <span className="text-xs text-[#9c9285]">Dining Room</span>
        </div>

        <p className="text-base text-[#f3eadc] leading-relaxed mb-4">“{question.question}”</p>

        {reactionMessage ? (
          <div className="space-y-4">
            <div className="p-3.5 bg-[#17131d] border border-[#c99e56]/35 text-sm text-[#e8e1d5]">
              {reactionMessage}
            </div>
            <div className="flex items-center justify-between gap-3">
              {!rawMeatServed && (
                <button
                  type="button"
                  disabled={rawMeatSupply <= 0}
                  onClick={onServeRawMeat}
                  className="px-4 py-2 text-xs font-semibold bg-[#6e1c1a] hover:bg-[#8a2320] disabled:opacity-40 text-white border border-[#c99e56]/40 cursor-pointer"
                >
                  {rawMeatSupply > 0
                    ? `Serve Raw Meat (${rawMeatSupply} in tray)`
                    : 'Get Raw Meat from Kitchen First'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="ml-auto px-5 py-2 text-xs bg-[#1e1925] hover:bg-[#2a2334] text-[#f3eadc] border border-[#a88048]/35 cursor-pointer"
              >
                Return to Duties
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => onAnswer('YES')}
                className="flex-1 py-2.5 bg-[#1c2e22] hover:bg-[#26402e] text-[#ecfdf5] font-display tracking-widest text-sm border border-[#4d7c5c] cursor-pointer"
              >
                YES
              </button>
              <button
                type="button"
                onClick={() => onAnswer('NO')}
                className="flex-1 py-2.5 bg-[#361618] hover:bg-[#4c1e21] text-[#fef2f2] font-display tracking-widest text-sm border border-[#963636] cursor-pointer"
              >
                NO
              </button>
            </div>

            {!rawMeatServed && rawMeatSupply > 0 && (
              <button
                type="button"
                onClick={onServeRawMeat}
                className="w-full py-2 text-xs bg-[#5c1816] hover:bg-[#741e1c] text-[#f9e7e5] border border-[#c99e56]/40 cursor-pointer"
              >
                Serve Raw Meat Platter Now (Rule 6)
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 3. DOORSTEP VISITOR INSPECTION MODAL (THE LADY / SHORT MAN / HALLOWEEN)
// ----------------------------------------------------------------------------
interface DoorstepModalProps {
  event: DoorstepEvent;
  hasSweets: boolean;
  onResolve: (action: 'OPEN_DOOR' | 'KEEP_CLOSED', lookedAtEyes: boolean) => void;
  onClose: () => void;
}

export const DoorstepModal: React.FC<DoorstepModalProps> = ({
  event,
  hasSweets,
  onResolve,
  onClose,
}) => {
  const [avertGaze, setAvertGaze] = useState(true);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#050407]/80 pointer-events-auto">
      <div className="max-w-md w-full bg-[#0d0a10] border border-[#a88048]/45 p-6">
        <h3 className="font-display text-lg text-[#f3eadc] tracking-wider mb-2">
          FRONT MANSION DOORSTEP
        </h3>

        {event.type === 'LADY' && (
          <div className="space-y-4 text-sm text-[#d4cabd]">
            <p>
              Through the frosted glass you see a tall woman in a black mourning veil (
              {event.appearanceCategory === 'RARE' ? 'Rare Appearance' : 'Regular Appearance'}).
            </p>
            <div className="p-3 bg-[#17121b] border border-[#a88048]/30 text-xs text-[#e8c688]">
              Observation:{' '}
              {event.didKnock
                ? 'She KNOCKED sharply three times on the door.'
                : 'She stands silently at the threshold. She DID NOT knock.'}
            </div>
            <label className="flex items-center gap-2.5 text-xs text-[#e8e1d5] cursor-pointer">
              <input
                type="checkbox"
                checked={avertGaze}
                onChange={(e) => setAvertGaze(e.target.checked)}
                className="accent-[#c99e56]"
              />
              <span>Keep eyes lowered toward the floor (Do NOT look her in the eyes)</span>
            </label>
          </div>
        )}

        {event.type === 'SHORT_MAN' && (
          <p className="text-sm text-[#d4cabd] mb-4">
            A mysterious short man in a dark coat stands calmly on the porch. He says nothing and
            only wishes to enter and observe.
          </p>
        )}

        {event.type === 'TRICK_OR_TREATERS' && (
          <p className="text-sm text-[#d4cabd] mb-4">
            Children in eerie Halloween costumes wait on the steps holding candy bags.{' '}
            {hasSweets
              ? 'You have kitchen sweets ready to give them.'
              : 'You have not collected sweets from the kitchen yet.'}
          </p>
        )}

        <div className="flex gap-2.5 mt-5">
          <button
            type="button"
            onClick={() => onResolve('OPEN_DOOR', event.type === 'LADY' ? !avertGaze : false)}
            className="flex-1 py-2.5 text-xs font-semibold bg-[#7c1d1a] hover:bg-[#962521] text-white border border-[#c99e56]/40 cursor-pointer"
          >
            {event.type === 'TRICK_OR_TREATERS' && hasSweets ? 'Open & Give Sweets' : 'Open Door'}
          </button>
          <button
            type="button"
            onClick={() => onResolve('KEEP_CLOSED', event.type === 'LADY' ? !avertGaze : false)}
            className="flex-1 py-2.5 text-xs font-semibold bg-[#18141e] hover:bg-[#241e2c] text-[#f3eadc] border border-[#a88048]/35 cursor-pointer"
          >
            Keep Door Closed
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2.5 text-xs bg-[#110f15] text-[#9c9285] border border-[#a88048]/20 cursor-pointer"
          >
            Step Back
          </button>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 4. SECURITY CAMERA (CCTV) LIVE MONITOR OVERLAY
// ----------------------------------------------------------------------------
interface CctvModalProps {
  mapData: LevelMapData;
  levelConfig: LevelConfig;
  activeIndex: number;
  onSelectCamera: (idx: number) => void;
  onClose: () => void;
}

export const CctvModal: React.FC<CctvModalProps> = ({
  mapData,
  levelConfig,
  activeIndex,
  onSelectCamera,
  onClose,
}) => {
  const [malfunction, setMalfunction] = useState(false);
  const feed = mapData.cameraFeedTargets[activeIndex];

  useEffect(() => {
    const roll = ((activeIndex + 1) * 0.37 + levelConfig.levelNumber * 0.13) % 1;
    setMalfunction(roll < levelConfig.cameraMalfunctionRate);
  }, [activeIndex, levelConfig]);

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6 pointer-events-auto">
      {/* Subtle CRT scanline frame over the live 3D camera viewpoint */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 2px, transparent 2px, transparent 4px)',
          boxShadow: 'inset 0 0 90px rgba(0,0,0,0.85)',
        }}
      />

      {malfunction && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center bg-[#090c0a]/82">
          <div className="text-center border border-[#7c1d1a] bg-[#140c0d] px-6 py-4">
            <p className="font-mono-tabular text-sm text-[#f87171]">
              SIGNAL INTERFERENCE · CAMERA TEMPORARILY MALFUNCTIONING
            </p>
            <p className="text-xs text-[#a69c8e] mt-1">
              Switch to another feed or inspect this area in person.
            </p>
          </div>
        </div>
      )}

      <div className="relative z-10 flex items-center justify-between bg-[#080c0a]/90 border border-[#3a5a44] px-4 py-2.5">
        <div>
          <span className="font-mono-tabular text-xs sm:text-sm text-[#86efac]">
            {feed?.name}
          </span>
          <span className="text-xs text-[#9ca3af] ml-3">
            CCTV SECURITY SYSTEM · RULE 3 MONITORING
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 text-xs bg-[#1f2937] hover:bg-[#374151] text-white border border-[#4b5563] cursor-pointer"
        >
          Exit Monitor
        </button>
      </div>

      <div className="relative z-10 flex flex-wrap gap-2 bg-[#080c0a]/90 border border-[#3a5a44] p-3">
        {mapData.cameraFeedTargets.map((cam, idx) => (
          <button
            key={cam.id}
            type="button"
            onClick={() => onSelectCamera(idx)}
            className={`px-3 py-1.5 text-xs font-mono-tabular border cursor-pointer ${
              activeIndex === idx
                ? 'bg-[#166534] border-[#86efac] text-white'
                : 'bg-[#111827] border-[#374151] text-[#d1d5db] hover:bg-[#1f2937]'
            }`}
          >
            {cam.name}
          </button>
        ))}
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 5. DAILY CHECKLIST MODAL
// ----------------------------------------------------------------------------
interface ChecklistModalProps {
  tasks: DailyTask[];
  levelConfig: LevelConfig;
  onClose: () => void;
}

export const ChecklistModal: React.FC<ChecklistModalProps> = ({
  tasks,
  levelConfig,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#050407]/78 pointer-events-auto">
      <div className="max-w-xl w-full bg-[#0d0a10] border border-[#a88048]/45 p-6 max-h-[85vh] overflow-y-auto custom-scroll">
        <div className="flex items-center justify-between border-b border-[#a88048]/20 pb-3 mb-4">
          <div>
            <h3 className="font-display text-lg text-[#f3eadc]">
              DAILY MAID DUTIES · LEVEL {levelConfig.levelNumber}
            </h3>
            <p className="text-xs text-[#9c9285]">
              Chapter {levelConfig.chapter.index}: {levelConfig.chapter.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 text-xs border border-[#a88048]/30 text-[#d4cabd] hover:bg-[#1b1722] cursor-pointer"
          >
            Close
          </button>
        </div>

        <ul className="space-y-2.5 mb-5">
          {tasks.map((t) => (
            <li
              key={t.id}
              className={`flex items-start justify-between gap-3 p-3 border text-xs ${
                t.completed
                  ? 'bg-[#111914] border-[#3c6e4e] text-[#bbf7d0]'
                  : 'bg-[#141118] border-[#a88048]/25 text-[#e8e1d5]'
              }`}
            >
              <div>
                <div className="font-medium">{t.label}</div>
                <div className="text-[11px] text-[#8d8376] mt-0.5">Location: {t.roomHint}</div>
              </div>
              <span className="font-mono-tabular shrink-0">
                {t.completed ? 'DONE' : 'PENDING'}
              </span>
            </li>
          ))}
        </ul>

        <div className="border-t border-[#a88048]/20 pt-3">
          <div className="text-xs font-display text-[#c99e56] mb-2">THE SIX HOUSE RULES</div>
          <ul className="space-y-1 text-[11px] text-[#a89e90]">
            {HOUSE_RULES.map((r) => (
              <li key={r.number}>
                {r.number}. {r.title} — {r.summary}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 6. PAUSE / 4:00 AM VICTORY / GAME OVER MODALS
// ----------------------------------------------------------------------------
interface StatusModalProps {
  mode: 'paused' | 'victory' | 'gameover';
  levelNumber: number;
  reason?: string;
  onResume?: () => void;
  onNextDay?: () => void;
  onRestartLevel: () => void;
  onReturnTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  mode,
  levelNumber,
  reason,
  onResume,
  onNextDay,
  onRestartLevel,
  onReturnTitle,
}) => {
  return (
    <div
      data-testid={`modal-${mode}`}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#050407]/88 pointer-events-auto"
    >
      <div className="max-w-md w-full bg-[#0d0a10] border border-[#a88048]/50 p-7 text-center">
        {mode === 'paused' && (
          <>
            <h2 className="font-display text-2xl text-[#f3eadc] tracking-widest mb-2">PAUSED</h2>
            <p className="text-xs text-[#9c9285] mb-6">Level {levelNumber} · Mansion Shift</p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="py-2.5 bg-[#7c1d1a] hover:bg-[#962521] text-white font-display tracking-wider text-sm border border-[#c99e56]/40 cursor-pointer"
              >
                RESUME
              </button>
              <button
                type="button"
                onClick={onRestartLevel}
                className="py-2.5 bg-[#17131d] hover:bg-[#231d2c] text-[#e8e1d5] text-xs tracking-wider border border-[#a88048]/30 cursor-pointer"
              >
                RESTART LEVEL
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="py-2.5 bg-[#120f15] hover:bg-[#1c1721] text-[#b5aa9c] text-xs tracking-wider border border-[#a88048]/20 cursor-pointer"
              >
                MAIN MENU
              </button>
            </div>
          </>
        )}

        {mode === 'victory' && (
          <>
            <p className="text-xs font-mono-tabular text-[#c99e56] mb-2">04:00 AM · DAWN</p>
            <h2 className="font-display text-2xl sm:text-3xl text-[#f7eee0] tracking-wider leading-snug mb-3">
              CONGRATULATIONS!
              <br />
              YOU SURVIVED THE NIGHT.
            </h2>
            <p className="text-xs text-[#b5aa9c] mb-6">
              All monsters have vanished into the dark corridor. Transitioning to Level{' '}
              {Math.min(1000, levelNumber + 1)}...
            </p>
            <button
              type="button"
              data-start="true"
              onClick={onNextDay}
              className="w-full py-3 bg-[#7c1d1a] hover:bg-[#962521] text-white font-display tracking-widest text-sm border border-[#c99e56]/50 cursor-pointer"
            >
              BEGIN NEXT DAY (LEVEL {Math.min(1000, levelNumber + 1)})
            </button>
          </>
        )}

        {mode === 'gameover' && (
          <>
            <p className="text-xs font-mono-tabular text-[#ef4444] mb-2">SHIFT ENDED</p>
            <h2 className="font-display text-2xl text-[#fca5a5] tracking-widest mb-3">
              YOU DID NOT SURVIVE
            </h2>
            <p className="text-sm text-[#d4cabd] mb-6">
              {reason ?? 'The darkness inside the Maid’s House claimed you.'}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={onRestartLevel}
                className="py-2.5 bg-[#7c1d1a] hover:bg-[#962521] text-white font-display tracking-wider text-sm border border-[#c99e56]/40 cursor-pointer"
              >
                TRY LEVEL {levelNumber} AGAIN
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="py-2.5 bg-[#120f15] hover:bg-[#1c1721] text-[#b5aa9c] text-xs tracking-wider border border-[#a88048]/20 cursor-pointer"
              >
                MAIN MENU
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
