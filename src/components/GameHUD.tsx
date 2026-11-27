import React, { useEffect, useRef, useState } from 'react';
import { formatGameClock, shouldShowMinimap } from '../game/rules';
import {
  AbilityId,
  DailyTask,
  DoorstepEvent,
  GameSettings,
  LevelConfig,
  LevelMapData,
  MidnightRitualStage,
  SaltCircleState,
} from '../game/types';
import { LiveSimSnapshot, MobileInputState } from './GameCanvas';

interface GameHUDProps {
  snapshot: LiveSimSnapshot;
  mapData: LevelMapData;
  levelConfig: LevelConfig;
  inGameMinutes: number;
  tasks: DailyTask[];
  ritualStage: MidnightRitualStage;
  saltCircle: SaltCircleState;
  doorstepEvent: DoorstepEvent | null;
  guestWarning: string | null;
  statusBanner: string | null;
  abilities: AbilityId[];
  settings: GameSettings;
  mobileInputRef: React.MutableRefObject<MobileInputState>;
  onToggleLantern: () => void;
  onInteract: () => void;
  onToggleCrouch: () => void;
  onToggleHide: () => void;
  onOpenChecklist: () => void;
  onOpenCctv: () => void;
  onPause: () => void;
  onChantSummon: () => void;
  onPourSalt: () => void;
  onSkipToMidnightWait: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  snapshot,
  mapData,
  levelConfig,
  inGameMinutes,
  tasks,
  ritualStage,
  saltCircle,
  doorstepEvent,
  guestWarning,
  statusBanner,
  abilities,
  settings,
  mobileInputRef,
  onToggleLantern,
  onInteract,
  onToggleCrouch,
  onToggleHide,
  onOpenChecklist,
  onOpenCctv,
  onPause,
  onChantSummon,
  onPourSalt,
  onSkipToMidnightWait,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [isTouchViewport, setIsTouchViewport] = useState(false);

  const showMinimap = shouldShowMinimap(snapshot.zone);

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchViewport(hasTouch || window.innerWidth <= 1024);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const showMobileControls =
    settings.mobileControlsMode === 'always' ||
    (settings.mobileControlsMode === 'auto' && isTouchViewport);

  // Render Mansion Minimap ONLY when inside the Mansion (never inside Special Dark Hallway!)
  useEffect(() => {
    if (!showMinimap) return;
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(8, 7, 11, 0.9)';
    ctx.fillRect(0, 0, w, h);

    // Mansion bounds are gx 0..16, gz 0..27
    const scaleX = w / 17;
    const scaleZ = h / 27;

    for (let gz = 0; gz < mapData.gridHeight; gz++) {
      for (let gx = 0; gx < 16; gx++) {
        if (mapData.grid[gz][gx] === 0) continue;
        const explored = snapshot.exploredTiles.has(`${gx},${gz}`);
        if (!explored) {
          ctx.fillStyle = 'rgba(28, 24, 34, 0.45)';
        } else {
          ctx.fillStyle =
            mapData.grid[gz][gx] === 3 ? 'rgba(186, 128, 64, 0.85)' : 'rgba(92, 82, 74, 0.8)';
        }
        ctx.fillRect(gx * scaleX, gz * scaleZ, scaleX - 0.5, scaleZ - 0.5);
      }
    }

    // Highlight Hallway Entrance Door in crimson on mansion minimap
    ctx.fillStyle = '#b93832';
    ctx.fillRect(15 * scaleX, 11 * scaleZ, scaleX, scaleZ);

    // Player dot & facing cone
    const px = (snapshot.playerX / mapData.tileSize) * scaleX;
    const pz = (snapshot.playerZ / mapData.tileSize) * scaleZ;
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-snapshot.playerYaw);
    ctx.fillStyle = 'rgba(232, 198, 136, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-6, -14);
    ctx.lineTo(6, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f3eadc';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }, [showMinimap, snapshot, mapData]);

  // Virtual Joystick Touch Handlers
  const handleJoystickMove = (clientX: number, clientY: number) => {
    const el = joystickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    mobileInputRef.current.moveX = dx / maxR;
    mobileInputRef.current.moveY = dy / maxR;
  };

  const resetJoystick = () => {
    setJoyKnob({ x: 0, y: 0 });
    mobileInputRef.current.moveX = 0;
    mobileInputRef.current.moveY = 0;
  };

  const lookTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const completedCount = tasks.filter((t) => t.completed).length;
  const nearThreat = snapshot.nearestMonsterDist < 14;
  const daytimeTasksDone = tasks
    .filter((t) => t.id !== 'task_midnight_ritual')
    .every((t) => t.completed);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Subtle peripheral red vignette when monster is very close */}
      {nearThreat && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            boxShadow: `inset 0 0 ${snapshot.nearestMonsterDist < 6 ? 120 : 65}px rgba(140, 14, 14, ${
              snapshot.nearestMonsterDist < 6 ? 0.65 : 0.35
            })`,
          }}
        />
      )}

      {/* Hiding wooden slat overlay */}
      {snapshot.isHiding && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'repeating-linear-gradient(90deg, rgba(8,5,4,0.88) 0px, rgba(8,5,4,0.88) 46px, transparent 46px, transparent 62px)',
          }}
        />
      )}

      {/* TOP-LEFT HUD CLUSTER: Clock, Level, Location, Lantern & Noise */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-2 pointer-events-auto">
        <div className="bg-[#0b090e]/88 border border-[#a88048]/30 px-3.5 py-2.5">
          <div className="flex items-baseline gap-3">
            <span
              data-testid="hud-clock"
              className="font-mono-tabular text-xl sm:text-2xl font-semibold text-[#f3eadc]"
            >
              {formatGameClock(inGameMinutes)}
            </span>
            <span className="text-xs text-[#c99e56] font-display tracking-wider">
              LVL {levelConfig.levelNumber}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#a69c8e] mt-0.5">
            <span data-testid="hud-zone">
              {snapshot.zone === 'hallway' ? 'THE DARK HALLWAY' : snapshot.currentRoomName}
            </span>
            {levelConfig.event !== 'NONE' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#d99152]">{levelConfig.event}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1.5 text-[11px] text-[#9b9184]">
            <span>Lantern: {snapshot.lanternOn ? 'ON' : 'OFF'} ({Math.round(snapshot.lanternFuel)}%)</span>
            <span aria-hidden="true">·</span>
            <span>Noise: {Math.round(snapshot.noiseLevel * 100)}%</span>
          </div>
        </div>

        {/* Doorstep / Guest / Ritual Alerts */}
        {doorstepEvent?.active && (
          <div className="bg-[#231012]/95 border border-[#b93832] px-3.5 py-2 text-xs text-[#f8e4e2] max-w-xs">
            {doorstepEvent.type === 'LADY'
              ? doorstepEvent.didKnock
                ? 'Knocking at the Front Door! Inspect carefully (Rule 4).'
                : 'A silent figure stands outside the Front Door (Rule 4).'
              : doorstepEvent.type === 'SHORT_MAN'
                ? 'A Short Man is at the Front Door. Let him inside to observe.'
                : 'Halloween children are at the Front Door!'}
          </div>
        )}

        {guestWarning && (
          <div className="bg-[#2b1010]/95 border border-[#dc2626] px-3.5 py-2 text-xs text-[#fecaca] max-w-xs">
            URGENT BEFORE 2:00 PM: {guestWarning}
          </div>
        )}

        {daytimeTasksDone && ritualStage === 'WAITING_FOR_MIDNIGHT' && (
          <button
            type="button"
            onClick={onSkipToMidnightWait}
            className="px-3 py-1.5 text-xs bg-[#1b1520]/95 border border-[#c99e56]/45 text-[#e8c688] hover:bg-[#2a2032] text-left cursor-pointer"
          >
            All Daytime Duties Complete · Wait Until 12:00 AM Midnight
          </button>
        )}
      </div>

      {/* TOP-RIGHT HUD CLUSTER: Mansion Minimap (DISAPPEARS IN SPECIAL HALLWAY!) + Utility Icons */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenChecklist();
            }}
            className="px-2.5 py-1.5 text-xs bg-[#0b090e]/90 border border-[#a88048]/30 text-[#e8e1d5] hover:bg-[#191520] cursor-pointer"
          >
            Tasks ({completedCount}/{tasks.length})
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCctv();
            }}
            className="px-2.5 py-1.5 text-xs bg-[#0b090e]/90 border border-[#a88048]/30 text-[#e8e1d5] hover:bg-[#191520] cursor-pointer"
          >
            CCTV [M]
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause Game"
            className="px-2.5 py-1.5 text-xs bg-[#0b090e]/90 border border-[#a88048]/30 text-[#e8e1d5] hover:bg-[#191520] cursor-pointer"
          >
            Pause
          </button>
        </div>

        {/* MINIMAP: Visible ONLY inside Mansion; completely removed inside Special Dark Hallway */}
        {showMinimap && (
          <div
            data-testid="mansion-minimap"
            className="bg-[#0b090e]/90 border border-[#a88048]/35 p-1 sm:p-1.5"
          >
            <div className="text-[9px] sm:text-[10px] tracking-widest text-[#b89763] text-center mb-0.5 sm:mb-1">
              MANSION MAP
            </div>
            <canvas
              ref={minimapRef}
              width={118}
              height={156}
              className="block w-[78px] h-[102px] sm:w-[96px] sm:h-[126px] md:w-[118px] md:h-[156px]"
            />
          </div>
        )}
      </div>

      {/* CENTER RETICLE & INTERACTION / RITUAL / SALT CIRCLE PROMPTS */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center">
        <div className="w-1.5 h-1.5 rounded-full bg-[#f3eadc]/75" />
      </div>

      <div className="fixed left-1/2 bottom-24 sm:bottom-16 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-auto">
        {statusBanner && (
          <div className="px-4 py-2 bg-[#0d0a10]/92 border border-[#c99e56]/40 text-xs sm:text-sm text-[#f3eadc] text-center max-w-md">
            {statusBanner}
          </div>
        )}

        {/* Midnight Ritual Sequence Prompt */}
        {ritualStage !== 'WAITING_FOR_MIDNIGHT' && ritualStage !== 'COMPLETED' && (
          <div className="px-4 py-2.5 bg-[#1b0b0e]/95 border border-[#b93832] text-xs text-[#f9e7e5] text-center max-w-md">
            {ritualStage === 'ENTER_HALLWAY' &&
              'MIDNIGHT (12:00 AM): Enter The Special Dark Hallway immediately.'}
            {ritualStage === 'CLEAN_DESIGNATED_AREA' &&
              'STEP 2: Clean the red-ringed designated ritual area in the Hallway [E].'}
            {ritualStage === 'HOLD_LANTERN' &&
              'STEP 3: Switch ON and hold your Brass Lantern [F].'}
            {ritualStage === 'CHANT_SUMMON' && (
              <div className="flex flex-col items-center gap-2">
                <span>STEP 4: Speak the summoning words aloud:</span>
                <button
                  type="button"
                  onClick={onChantSummon}
                  className="px-4 py-1.5 bg-[#8a1c1c] hover:bg-[#a62323] border border-[#f3eadc]/40 text-white font-display tracking-widest text-xs cursor-pointer"
                >
                  SAY “I SUMMON, I SUMMON.”
                </button>
              </div>
            )}
            {ritualStage === 'WALK_TO_TRIGGER' &&
              'STEP 5: Start walking down the Dark Hallway... something is awakening.'}
            {ritualStage === 'SURVIVAL_ACTIVE' &&
              `SURVIVE UNTIL 4:00 AM · ${
                abilities.includes('AWARENESS') && nearThreat
                  ? 'Threat Approaching Nearby!'
                  : 'Listen closely and hide if hunted.'
              }`}
          </div>
        )}

        {/* Emergency Salt Circle Mechanic */}
        {saltCircle.active && (
          <div className="px-5 py-3.5 bg-[#160b0c]/95 border-2 border-[#e5c17b] text-center max-w-sm">
            <div className="font-display text-sm text-[#fde68a] tracking-wider mb-1">
              EMERGENCY: DRAW SALT CIRCLE!
            </div>
            <p className="text-xs text-[#e8e1d5] mb-2">
              You left the Hallway during Midnight! Complete the salt circle in{' '}
              <span className="font-mono-tabular font-bold text-[#fca5a5]">
                {saltCircle.timeRemainingSec.toFixed(1)}s
              </span>
            </p>
            <div className="w-full h-2.5 bg-[#2a1f1d] mb-2.5 overflow-hidden">
              <div
                className="h-full bg-[#f3eadc] transition-all duration-75"
                style={{ width: `${saltCircle.progress}%` }}
              />
            </div>
            <button
              type="button"
              onClick={onPourSalt}
              className="px-5 py-2 bg-[#c99e56] text-[#0b090e] font-bold text-xs tracking-wider cursor-pointer"
            >
              POUR SALT CIRCLE [SPACE / TAP]
            </button>
          </div>
        )}

        {/* Nearby Interactable Prompt */}
        {snapshot.nearbyInteractable && !snapshot.isHiding && (
          <button
            type="button"
            onClick={onInteract}
            className="px-4 py-1.5 bg-[#0e0c12]/92 border border-[#c99e56]/50 text-xs text-[#f3eadc] hover:bg-[#1b1724] cursor-pointer"
          >
            [E] {snapshot.nearbyInteractable.label}
          </button>
        )}

        {snapshot.isHiding && (
          <button
            type="button"
            onClick={onToggleHide}
            className="px-4 py-2 bg-[#1a141c]/95 border border-[#c99e56]/60 text-xs text-[#f3eadc] cursor-pointer"
          >
            HIDING IN PLACE · [H] or Tap to Exit
          </button>
        )}
      </div>

      {/* MOBILE LANDSCAPE TOUCHSCREEN CONTROLS (Left / Right Split, Customizable) */}
      {showMobileControls && (
        <div
          className="fixed inset-x-0 bottom-3 px-3 sm:px-6 flex items-end justify-between pointer-events-none"
          style={{ opacity: settings.mobileControlOpacity }}
        >
          {/* Movement Cluster (Left by default, swappable) */}
          <div
            className={`flex items-end gap-3 pointer-events-auto ${
              settings.swapMobileSides ? 'order-2' : 'order-1'
            }`}
            style={{ transform: `scale(${settings.mobileButtonScale})`, transformOrigin: 'bottom left' }}
          >
            <div
              ref={joystickBaseRef}
              aria-label="Movement Joystick"
              onTouchStart={(e) => {
                const t = e.touches[0];
                if (t) handleJoystickMove(t.clientX, t.clientY);
              }}
              onTouchMove={(e) => {
                const t = e.touches[0];
                if (t) handleJoystickMove(t.clientX, t.clientY);
              }}
              onTouchEnd={resetJoystick}
              onTouchCancel={resetJoystick}
              className="relative w-24 h-24 rounded-full bg-[#120f17]/80 border-2 border-[#a88048]/45 flex items-center justify-center touch-none"
            >
              <div
                className="w-10 h-10 rounded-full bg-[#c99e56]/80 border border-[#f3eadc]"
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onTouchStart={() => {
                  mobileInputRef.current.sprint = true;
                }}
                onTouchEnd={() => {
                  mobileInputRef.current.sprint = false;
                }}
                onMouseDown={() => {
                  mobileInputRef.current.sprint = true;
                }}
                onMouseUp={() => {
                  mobileInputRef.current.sprint = false;
                }}
                className="px-3 py-2 text-[11px] font-semibold bg-[#18141e]/90 border border-[#a88048]/40 text-[#f3eadc] rounded"
              >
                SPRINT
              </button>
              <button
                type="button"
                onTouchStart={() => {
                  mobileInputRef.current.sneak = true;
                }}
                onTouchEnd={() => {
                  mobileInputRef.current.sneak = false;
                }}
                onMouseDown={() => {
                  mobileInputRef.current.sneak = true;
                }}
                onMouseUp={() => {
                  mobileInputRef.current.sneak = false;
                }}
                className="px-3 py-2 text-[11px] font-semibold bg-[#18141e]/90 border border-[#a88048]/40 text-[#f3eadc] rounded"
              >
                SNEAK
              </button>
            </div>
            <div
              aria-label="Camera Look Pad"
              onTouchStart={(e) => {
                const t = e.touches[0];
                if (t) lookTouchStartRef.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchMove={(e) => {
                const t = e.touches[0];
                if (t && lookTouchStartRef.current) {
                  mobileInputRef.current.lookDeltaX += t.clientX - lookTouchStartRef.current.x;
                  mobileInputRef.current.lookDeltaY += t.clientY - lookTouchStartRef.current.y;
                  lookTouchStartRef.current = { x: t.clientX, y: t.clientY };
                }
              }}
              onTouchEnd={() => {
                lookTouchStartRef.current = null;
              }}
              className="w-16 h-16 rounded-lg bg-[#120f17]/75 border border-[#a88048]/35 flex items-center justify-center text-[10px] text-[#b5aa9c] text-center px-1 touch-none"
            >
              LOOK
            </div>
          </div>

          {/* Right Action Cluster (5 Action Controls) */}
          <div
            className={`flex items-end gap-2 pointer-events-auto ${
              settings.swapMobileSides ? 'order-1' : 'order-2'
            }`}
            style={{ transform: `scale(${settings.mobileButtonScale})`, transformOrigin: 'bottom right' }}
          >
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onToggleLantern}
                className="px-2.5 py-2 text-[11px] font-semibold bg-[#291e14]/90 border border-[#c99e56]/50 text-[#fde68a] rounded"
              >
                LANTERN
              </button>
              <button
                type="button"
                onClick={onInteract}
                className="px-2.5 py-2 text-[11px] font-semibold bg-[#1b1622]/90 border border-[#a88048]/45 text-[#f3eadc] rounded"
              >
                INTERACT
              </button>
              <button
                type="button"
                onClick={onInteract}
                className="px-2.5 py-2 text-[11px] font-semibold bg-[#1b1622]/90 border border-[#a88048]/45 text-[#f3eadc] rounded"
              >
                OPEN/CLOSE
              </button>
              <button
                type="button"
                onClick={onToggleCrouch}
                className="px-2.5 py-2 text-[11px] font-semibold bg-[#1b1622]/90 border border-[#a88048]/45 text-[#f3eadc] rounded"
              >
                CROUCH
              </button>
              <button
                type="button"
                onClick={onToggleHide}
                className="col-span-2 px-2.5 py-1.5 text-[11px] font-semibold bg-[#4a1414]/90 border border-[#b93832] text-[#f9e7e5] rounded"
              >
                HIDE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
