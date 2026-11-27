import React, { useEffect, useState } from 'react';
import { audioEngine } from '../game/audio';
import { generateLevelConfig } from '../game/levels';
import { sanitizeMonsterSelection } from '../game/rules';
import {
  ABILITIES,
  CHAPTERS,
  GameSettings,
  MAX_MONSTERS,
  MONSTER_IDENTITIES,
  MonsterId,
  SaveGameData,
  TOTAL_LEVELS,
} from '../game/types';

type MenuPanel =
  | 'root'
  | 'levels'
  | 'monsters'
  | 'abilities'
  | 'inventory'
  | 'settings';

interface MainMenuProps {
  saveData: SaveGameData;
  onNewGame: (levelNumber: number) => void;
  onContinue: () => void;
  onUpdateMonsters: (count: number, monsters: MonsterId[]) => void;
  onUpdateSettings: (settings: GameSettings) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  onNewGame,
  onContinue,
  onUpdateMonsters,
  onUpdateSettings,
}) => {
  const [panel, setPanel] = useState<MenuPanel>('root');
  const [selectedChapterIdx, setSelectedChapterIdx] = useState(
    Math.floor((saveData.currentLevel - 1) / 100)
  );
  const [previewLevel, setPreviewLevel] = useState(saveData.currentLevel);

  const chapter = CHAPTERS[selectedChapterIdx] ?? CHAPTERS[0];
  const levelConfig = generateLevelConfig(previewLevel);

  // Enter / Space starts New Game when on root title panel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (panel !== 'root') {
        if (e.key === 'Escape') setPanel('root');
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        audioEngine.unlock();
        onNewGame(saveData.currentLevel);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, onNewGame, saveData.currentLevel]);

  const toggleFullscreen = () => {
    const next = !saveData.settings.fullscreen;
    if (next) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    onUpdateSettings({ ...saveData.settings, fullscreen: next });
  };

  const handleMonsterCountChange = (count: number) => {
    const nextList = sanitizeMonsterSelection(count, saveData.selectedMonsters);
    onUpdateMonsters(nextList.length, nextList);
  };

  const handleToggleMonsterId = (id: MonsterId) => {
    const exists = saveData.selectedMonsters.includes(id);
    if (exists && saveData.selectedMonsters.length <= 1) return;
    const next = exists
      ? saveData.selectedMonsters.filter((m) => m !== id)
      : [...saveData.selectedMonsters, id].slice(0, MAX_MONSTERS);
    onUpdateMonsters(next.length, next);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 lg:p-12 pointer-events-auto bg-gradient-to-r from-[#060508]/92 via-[#060508]/68 to-transparent">
      {/* Top-Left Title Lockup + Primary Navigation */}
      <div className="flex flex-col lg:flex-row gap-8 h-full min-h-0">
        {/* Left Third: Bespoke Crest + 7 Main Menu Buttons */}
        <div className="w-full max-w-md flex flex-col justify-between shrink-0">
          <div>
            {/* Custom Inline SVG Victorian Keyhole Crest */}
            <div className="flex items-center gap-4 mb-4">
              <svg
                viewBox="0 0 64 64"
                className="w-14 h-14 shrink-0 text-[#c99e56]"
                aria-hidden="true"
              >
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  fill="#0c090d"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="24"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.4"
                  strokeWidth="1"
                />
                <path
                  d="M32 18a7 7 0 0 0-4.2 12.6L25 46h14l-2.8-15.4A7 7 0 0 0 32 18z"
                  fill="currentColor"
                  fillOpacity="0.88"
                />
                <path
                  d="M16 32h7M41 32h7"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
              </svg>
              <div>
                <p className="text-xs tracking-[0.26em] text-[#b89763] uppercase">
                  1,000-Level Survival Horror
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wider text-[#f3eadc] leading-tight">
                  THE DARK CORRIDOR
                </h1>
                <p className="font-display text-sm tracking-[0.18em] text-[#b93832]">
                  THE MAID’S HOUSE
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-[#9c9285] mb-6">
              <span>Level {saveData.currentLevel} / {TOTAL_LEVELS}</span>
              <span aria-hidden="true">·</span>
              <span>Nights Survived: {saveData.totalNightsSurvived}</span>
              <span aria-hidden="true">·</span>
              <span>Monsters: {saveData.selectedMonsterCount}/{MAX_MONSTERS}</span>
            </div>

            <nav aria-label="Main Menu" className="flex flex-col gap-2">
              <button
                type="button"
                data-start="true"
                onClick={() => {
                  audioEngine.unlock();
                  onNewGame(saveData.currentLevel);
                }}
                className="w-full text-left px-5 py-3 bg-[#7c1d1a] hover:bg-[#962521] text-[#f9f3eb] font-display tracking-widest text-sm font-semibold border border-[#c99e56]/40 transition-colors cursor-pointer"
              >
                NEW GAME
              </button>

              <button
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  onContinue();
                }}
                className="w-full text-left px-5 py-2.5 bg-[#120f15]/95 hover:bg-[#1e1922] text-[#e8e1d5] font-display tracking-widest text-sm border border-[#a88048]/25 transition-colors cursor-pointer"
              >
                CONTINUE (LEVEL {saveData.currentLevel})
              </button>

              <div className="grid grid-cols-2 gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setPanel(panel === 'levels' ? 'root' : 'levels')}
                  className={`text-left px-4 py-2.5 text-xs tracking-wider font-medium border transition-colors cursor-pointer ${
                    panel === 'levels'
                      ? 'bg-[#2a201b] border-[#c99e56] text-[#f3eadc]'
                      : 'bg-[#110f14]/90 border-[#a88048]/25 text-[#d4cabd] hover:bg-[#1a161e]'
                  }`}
                >
                  LEVEL SELECT
                </button>
                <button
                  type="button"
                  onClick={() => setPanel(panel === 'monsters' ? 'root' : 'monsters')}
                  className={`text-left px-4 py-2.5 text-xs tracking-wider font-medium border transition-colors cursor-pointer ${
                    panel === 'monsters'
                      ? 'bg-[#2a201b] border-[#c99e56] text-[#f3eadc]'
                      : 'bg-[#110f14]/90 border-[#a88048]/25 text-[#d4cabd] hover:bg-[#1a161e]'
                  }`}
                >
                  MONSTER SETTINGS
                </button>
                <button
                  type="button"
                  onClick={() => setPanel(panel === 'abilities' ? 'root' : 'abilities')}
                  className={`text-left px-4 py-2.5 text-xs tracking-wider font-medium border transition-colors cursor-pointer ${
                    panel === 'abilities'
                      ? 'bg-[#2a201b] border-[#c99e56] text-[#f3eadc]'
                      : 'bg-[#110f14]/90 border-[#a88048]/25 text-[#d4cabd] hover:bg-[#1a161e]'
                  }`}
                >
                  ABILITIES ({saveData.abilitiesUnlocked.length}/6)
                </button>
                <button
                  type="button"
                  onClick={() => setPanel(panel === 'inventory' ? 'root' : 'inventory')}
                  className={`text-left px-4 py-2.5 text-xs tracking-wider font-medium border transition-colors cursor-pointer ${
                    panel === 'inventory'
                      ? 'bg-[#2a201b] border-[#c99e56] text-[#f3eadc]'
                      : 'bg-[#110f14]/90 border-[#a88048]/25 text-[#d4cabd] hover:bg-[#1a161e]'
                  }`}
                >
                  INVENTORY ({saveData.inventory.length})
                </button>
              </div>

              <button
                type="button"
                onClick={() => setPanel(panel === 'settings' ? 'root' : 'settings')}
                className={`w-full text-left px-5 py-2.5 text-xs tracking-wider font-medium border transition-colors cursor-pointer ${
                  panel === 'settings'
                    ? 'bg-[#2a201b] border-[#c99e56] text-[#f3eadc]'
                    : 'bg-[#110f14]/90 border-[#a88048]/25 text-[#d4cabd] hover:bg-[#1a161e]'
                }`}
              >
                SETTINGS
              </button>
            </nav>
          </div>

          <p className="text-[11px] text-[#8d8376] mt-4">
            WASD Move · Mouse / Drag Look · F Lantern · E Interact · H Hide · Esc Pause
          </p>
        </div>

        {/* Right Side Sub-Panels (only visible when selected, keeping center/right 3D world clear otherwise) */}
        {panel !== 'root' && (
          <div className="flex-1 max-w-2xl bg-[#0b090e]/95 border border-[#a88048]/35 p-5 sm:p-6 overflow-y-auto custom-scroll max-h-[84vh]">
            <div className="flex items-center justify-between border-b border-[#a88048]/20 pb-3 mb-4">
              <h2 className="font-display text-lg tracking-wider text-[#f3eadc]">
                {panel === 'levels' && 'LEVEL SELECT · 1,000 LEVELS'}
                {panel === 'monsters' && 'MONSTER SETTINGS (MAX 5)'}
                {panel === 'abilities' && 'EARNED ABILITIES'}
                {panel === 'inventory' && 'MAID INVENTORY'}
                {panel === 'settings' && 'AUDIO, GRAPHICS & CONTROLS'}
              </h2>
              <button
                type="button"
                onClick={() => setPanel('root')}
                className="px-3 py-1 text-xs border border-[#a88048]/30 text-[#d4cabd] hover:bg-[#1d1822] cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* LEVEL SELECT (1..1,000 across 10 Chapters) */}
            {panel === 'levels' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {CHAPTERS.map((ch, idx) => (
                    <button
                      key={ch.index}
                      type="button"
                      onClick={() => {
                        setSelectedChapterIdx(idx);
                        setPreviewLevel(ch.startLevel);
                      }}
                      className={`px-2 py-1.5 text-[11px] font-mono-tabular border cursor-pointer ${
                        selectedChapterIdx === idx
                          ? 'bg-[#7c1d1a] border-[#c99e56] text-white'
                          : 'bg-[#141118] border-[#a88048]/20 text-[#b5aa9c] hover:bg-[#1e1924]'
                      }`}
                    >
                      {ch.startLevel}–{ch.endLevel}
                    </button>
                  ))}
                </div>

                <div className="p-3 bg-[#131018] border border-[#a88048]/20">
                  <div className="font-display text-sm text-[#e8c688]">
                    Chapter {chapter.index}: {chapter.title}
                  </div>
                  <div className="text-xs text-[#9e9487] mt-0.5">{chapter.subtitle}</div>
                </div>

                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 max-h-48 overflow-y-auto custom-scroll pr-1">
                  {Array.from({ length: 100 }, (_, i) => chapter.startLevel + i).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setPreviewLevel(lvl)}
                      className={`py-1.5 text-xs font-mono-tabular border cursor-pointer ${
                        previewLevel === lvl
                          ? 'bg-[#c99e56] text-[#09070a] font-bold border-[#f3eadc]'
                          : 'bg-[#121016] text-[#d4cabd] border-[#a88048]/20 hover:bg-[#1e1a24]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>

                <div className="p-3.5 bg-[#120f15] border border-[#a88048]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="text-[#f3eadc] font-semibold">
                      Level {levelConfig.levelNumber} · Event: {levelConfig.event}
                    </div>
                    <div className="text-[#a3998b]">
                      {levelConfig.specialGuestBehavior}
                    </div>
                    <div className="text-[#8a8073]">
                      Dirt Spots: {levelConfig.dirtSpotCount} · Chests: {levelConfig.treasureChestCount} · Recommended Monsters: {levelConfig.recommendedMonsters.length}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.unlock();
                      onNewGame(previewLevel);
                    }}
                    className="px-4 py-2 bg-[#7c1d1a] hover:bg-[#962521] text-white font-display tracking-wider text-xs border border-[#c99e56]/40 shrink-0 cursor-pointer"
                  >
                    PLAY LEVEL {previewLevel}
                  </button>
                </div>
              </div>
            )}

            {/* MONSTER SETTINGS (1-5 Cap & Sound Identities) */}
            {panel === 'monsters' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-[#b5aa9c] mb-2">
                    Active Monster Count (Maximum 5 Allowed)
                  </label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => handleMonsterCountChange(cnt)}
                        className={`flex-1 py-2 text-sm font-mono-tabular border cursor-pointer ${
                          saveData.selectedMonsterCount === cnt
                            ? 'bg-[#7c1d1a] border-[#c99e56] text-white font-bold'
                            : 'bg-[#141118] border-[#a88048]/25 text-[#c7bdb0] hover:bg-[#1e1924]'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs text-[#9e9487]">
                    Select active monster sound identities ({saveData.selectedMonsters.length} / {MAX_MONSTERS}):
                  </p>
                  {MONSTER_IDENTITIES.map((m) => {
                    const active = saveData.selectedMonsters.includes(m.id);
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 p-3 bg-[#131018] border border-[#a88048]/20"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#f3eadc]">{m.name}</div>
                          <div className="text-xs text-[#9c9285]">{m.soundDescription}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              audioEngine.unlock();
                              audioEngine.playMonsterIdentityPulse(m.id, 4, 0);
                            }}
                            className="px-2.5 py-1.5 text-xs bg-[#1b1722] border border-[#a88048]/30 text-[#d8c49a] hover:bg-[#26202f] cursor-pointer"
                          >
                            Test Sound
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleMonsterId(m.id)}
                            className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                              active
                                ? 'bg-[#7c1d1a] border-[#c99e56] text-white'
                                : 'bg-[#100e13] border-[#a88048]/20 text-[#9c9285]'
                            }`}
                          >
                            {active ? 'Active' : 'Inactive'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ABILITIES */}
            {panel === 'abilities' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ABILITIES.map((ab) => {
                  const unlocked = saveData.abilitiesUnlocked.includes(ab.id);
                  const prog = Math.min(ab.targetCount, Math.floor(saveData.abilityProgress[ab.id]));
                  return (
                    <div
                      key={ab.id}
                      className={`p-3.5 border ${
                        unlocked
                          ? 'bg-[#1a1512] border-[#c99e56]/60'
                          : 'bg-[#110f15] border-[#a88048]/20 opacity-85'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-display text-sm text-[#f3eadc]">{ab.name}</span>
                        <span className={`text-[11px] font-mono-tabular ${unlocked ? 'text-[#e8c688]' : 'text-[#8c8276]'}`}>
                          {unlocked ? 'UNLOCKED' : `${prog}/${ab.targetCount}`}
                        </span>
                      </div>
                      <p className="text-xs text-[#b5aa9c] mb-1.5">{ab.description}</p>
                      <p className="text-[11px] text-[#857b6e]">Unlock: {ab.unlockCriteria}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* INVENTORY */}
            {panel === 'inventory' && (
              <div className="space-y-2.5">
                {saveData.inventory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 bg-[#131018] border border-[#a88048]/20"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#f3eadc]">{item.name}</div>
                      <div className="text-xs text-[#9c9285]">{item.description}</div>
                    </div>
                    <span className="text-xs font-mono-tabular text-[#e8c688]">x{item.quantity}</span>
                  </div>
                ))}
              </div>
            )}

            {/* SETTINGS */}
            {panel === 'settings' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(
                    [
                      ['masterVolume', 'Master Volume'],
                      ['musicVolume', 'Background Music'],
                      ['eventMusicVolume', 'Event Music'],
                      ['monsterVolume', 'Monster Sounds'],
                      ['environmentVolume', 'Environmental Sounds'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="block">
                      <div className="flex justify-between mb-1 text-[#d4cabd]">
                        <span>{label}</span>
                        <span className="font-mono-tabular">
                          {Math.round(saveData.settings[key] * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={saveData.settings[key]}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...saveData.settings,
                            [key]: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-[#c99e56]"
                      />
                    </label>
                  ))}

                  <label className="block">
                    <div className="flex justify-between mb-1 text-[#d4cabd]">
                      <span>Camera Sensitivity</span>
                      <span className="font-mono-tabular">
                        {saveData.settings.cameraSensitivity.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={2.5}
                      step={0.1}
                      value={saveData.settings.cameraSensitivity}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...saveData.settings,
                          cameraSensitivity: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-[#c99e56]"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between mb-1 text-[#d4cabd]">
                      <span>Movement Sensitivity</span>
                      <span className="font-mono-tabular">
                        {saveData.settings.movementSensitivity.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.1}
                      value={saveData.settings.movementSensitivity}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...saveData.settings,
                          movementSensitivity: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-[#c99e56]"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between mb-1 text-[#d4cabd]">
                      <span>Field of View (FOV)</span>
                      <span className="font-mono-tabular">{saveData.settings.fov}°</span>
                    </div>
                    <input
                      type="range"
                      min={55}
                      max={100}
                      step={1}
                      value={saveData.settings.fov}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...saveData.settings,
                          fov: parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full accent-[#c99e56]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#a88048]/20">
                  <label className="block">
                    <span className="block mb-1 text-[#d4cabd]">Graphics Quality</span>
                    <select
                      value={saveData.settings.graphicsQuality}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...saveData.settings,
                          graphicsQuality: e.target.value as GameSettings['graphicsQuality'],
                        })
                      }
                      className="w-full bg-[#15121a] border border-[#a88048]/30 px-2.5 py-1.5 text-[#f3eadc]"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="block mb-1 text-[#d4cabd]">Touch Controls</span>
                    <select
                      value={saveData.settings.mobileControlsMode}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...saveData.settings,
                          mobileControlsMode: e.target.value as GameSettings['mobileControlsMode'],
                        })
                      }
                      className="w-full bg-[#15121a] border border-[#a88048]/30 px-2.5 py-1.5 text-[#f3eadc]"
                    >
                      <option value="auto">Auto (Mobile / Touch)</option>
                      <option value="always">Always Visible</option>
                      <option value="off">Hidden</option>
                    </select>
                  </label>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="w-full py-1.5 px-3 bg-[#1a1622] border border-[#a88048]/35 text-[#f3eadc] hover:bg-[#251f30] cursor-pointer"
                    >
                      {saveData.settings.fullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    </button>
                  </div>
                </div>

                {/* Control Customization */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#a88048]/20">
                  <label className="block">
                    <div className="flex justify-between mb-1 text-[#d4cabd]">
                      <span>Button Scale</span>
                      <span className="font-mono-tabular">
                        {saveData.settings.mobileButtonScale.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.35}
                      step={0.05}
                      value={saveData.settings.mobileButtonScale}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...saveData.settings,
                          mobileButtonScale: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-[#c99e56]"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between mb-1 text-[#d4cabd]">
                      <span>Button Opacity</span>
                      <span className="font-mono-tabular">
                        {Math.round(saveData.settings.mobileControlOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={1}
                      step={0.05}
                      value={saveData.settings.mobileControlOpacity}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...saveData.settings,
                          mobileControlOpacity: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-[#c99e56]"
                    />
                  </label>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...saveData.settings,
                          swapMobileSides: !saveData.settings.swapMobileSides,
                        })
                      }
                      className="w-full py-1.5 px-3 bg-[#1a1622] border border-[#a88048]/35 text-[#f3eadc] hover:bg-[#251f30] cursor-pointer"
                    >
                      {saveData.settings.swapMobileSides
                        ? 'Sides: Swapped'
                        : 'Sides: Standard L/R'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
