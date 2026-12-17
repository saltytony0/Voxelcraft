import React, { useEffect, useState } from 'react';
import { ArrowLeft, Download, Maximize2, Minimize2, Play, Plus, Trash2, Volume2, VolumeX } from 'lucide-react';
import { GameMode, SavedWorldMeta } from '../game/storage';
import { WorldType } from '../game/world';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleLauncherProps {
  worlds: SavedWorldMeta[];
  onCreateWorld: (opts: { name: string; seed: string; mode: GameMode; worldType: WorldType }) => void;
  onLoadWorld: (id: string) => void;
  onDeleteWorld: (id: string) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export const TitleLauncher: React.FC<TitleLauncherProps> = ({
  worlds,
  onCreateWorld,
  onLoadWorld,
  onDeleteWorld,
  isFullscreen,
  onToggleFullscreen,
  muted,
  onToggleMute,
}) => {
  const [creating, setCreating] = useState(worlds.length === 0);
  const [name, setName] = useState('New World');
  const [seed, setSeed] = useState(() => String(Math.floor(100000 + Math.random() * 900000)));
  const [mode, setMode] = useState<GameMode>('survival');
  const [worldType, setWorldType] = useState<WorldType>('default');
  const isLocalFile = typeof window !== 'undefined' && window.location.protocol === 'file:';

  useEffect(() => {
    if (worlds.length === 0) {
      setCreating(true);
    }
  }, [worlds.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateWorld({
      name: name.trim() || 'New World',
      seed: seed.trim() || String(Date.now()),
      mode,
      worldType,
    });
  };

  return (
    <div
      className="fixed inset-0 z-20 overflow-y-auto overscroll-contain bg-black/35"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      <div className="min-h-full max-w-5xl w-full mx-auto flex flex-col justify-between gap-4">
        {/* Top utility bar */}
        <div className="flex items-center justify-between w-full gap-2 flex-wrap">
          <div className="text-[11px] sm:text-xs text-stone-200 font-medium tracking-wide">
            Cross-Platform · iPhone, Android & Windows
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <PWAInstallButton />
            {!isLocalFile && (
              <a
                href="/VoxelCraft-Windows.html"
                download="VoxelCraft-Windows.html"
                className="mc-btn min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                title="Download standalone offline HTML file for Windows / offline browsers"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Offline File (.html)</span>
              </a>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              className="mc-btn min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{muted ? 'Muted' : 'Sound'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="mc-btn min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium hidden sm:flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? 'Windowed' : 'Fullscreen'}</span>
            </button>
          </div>
        </div>

        {/* Center Launcher Card */}
        <div className="max-w-4xl w-full mx-auto py-1 sm:py-2 flex flex-col items-center gap-4 sm:gap-5">
          <div className="text-center">
            <h1
              className="font-pixel text-3xl sm:text-6xl font-bold tracking-wider text-stone-100"
              style={{ textShadow: '0 4px 0 #2b2b2b, 0 8px 20px rgba(0,0,0,0.65)' }}
            >
              VOXELCRAFT
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-stone-200">
              Procedural biomes, survival crafting, smelting, caves, and creative building
            </p>
          </div>

          <div className="w-full grid grid-cols-1 md:grid-cols-5 gap-4 sm:gap-5 items-stretch">
            {/* World Manager (3 cols) */}
            <div className="md:col-span-3 mc-panel p-4 sm:p-5 flex flex-col justify-between gap-3.5">
            <div className="flex items-center justify-between border-b border-stone-500/40 pb-3 gap-2">
              <div className="flex items-center gap-2">
                {!creating && (
                  <button
                    type="button"
                    onClick={() => setCreating(true)}
                    className="mc-btn px-2.5 py-1 text-xs font-medium flex items-center gap-1 cursor-pointer"
                    title="Back to Main Screen"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                )}
                <h2 className="font-pixel text-base font-bold text-stone-900">
                  {creating ? 'Create New World' : 'Select Saved World'}
                </h2>
              </div>
              {worlds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCreating((v) => !v)}
                  className="mc-btn px-3 py-1 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  {creating ? (
                    <span>Saved Worlds ({worlds.length})</span>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>New World</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {creating ? (
              <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-stone-800">World Name</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={28}
                      className="px-3 py-2 bg-[#1e1e1e] text-stone-100 text-sm border-2 border-stone-700 focus:outline-none focus:border-emerald-500"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-stone-800">World Seed</span>
                    <input
                      type="text"
                      value={seed}
                      onChange={(e) => setSeed(e.target.value)}
                      maxLength={24}
                      className="px-3 py-2 bg-[#1e1e1e] text-stone-100 text-sm font-mono-tabular border-2 border-stone-700 focus:outline-none focus:border-emerald-500"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-stone-800">Game Mode</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setMode('survival')}
                        className={`py-2 text-xs font-semibold cursor-pointer ${
                          mode === 'survival' ? 'mc-btn-primary' : 'mc-btn'
                        }`}
                      >
                        Survival
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('creative')}
                        className={`py-2 text-xs font-semibold cursor-pointer ${
                          mode === 'creative' ? 'mc-btn-primary' : 'mc-btn'
                        }`}
                      >
                        Creative
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-stone-800">Terrain Type</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['default', 'amplified', 'flat'] as WorldType[]).map((wt) => (
                        <button
                          key={wt}
                          type="button"
                          onClick={() => setWorldType(wt)}
                          className={`py-2 text-xs font-semibold capitalize cursor-pointer ${
                            worldType === wt ? 'mc-btn-primary' : 'mc-btn'
                          }`}
                        >
                          {wt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="mc-btn-primary w-full py-3 mt-1 text-sm font-pixel font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play World</span>
                </button>
              </form>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-2 max-h-52 overflow-y-auto pr-1">
                  {worlds.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-3 p-2.5 bg-[#9e9e9e] border-2 border-[#555555]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-stone-900 truncate">{w.name}</div>
                        <div className="text-xs text-stone-800 flex items-center gap-1.5">
                          <span className="capitalize">{w.mode}</span>
                          <span>·</span>
                          <span className="capitalize">{w.worldType}</span>
                          <span>·</span>
                          <span className="font-mono-tabular">Seed {w.seed}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onLoadWorld(w.id)}
                          className="mc-btn-primary px-3 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          Play
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWorld(w.id)}
                          className="mc-btn px-2 py-1.5 text-xs cursor-pointer"
                          title="Delete World"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="mc-btn w-full py-2 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Main Screen</span>
                </button>
              </div>
            )}
          </div>

          {/* Controls Reference (2 cols) */}
          <div className="md:col-span-2 mc-panel p-5 flex flex-col justify-between gap-3">
            <h2 className="font-pixel text-sm font-bold text-stone-900 border-b border-stone-500/40 pb-2.5">
              Mobile & Desktop Controls
            </h2>
            <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs text-stone-900">
              <div className="font-semibold">Move</div>
              <div className="font-mono-tabular text-right">Thumbstick / WASD</div>

              <div className="font-semibold">Look</div>
              <div className="font-mono-tabular text-right">Drag / Mouse</div>

              <div className="font-semibold">Jump / Fly</div>
              <div className="font-mono-tabular text-right">Jump / Space (x2)</div>

              <div className="font-semibold">Mine / Attack</div>
              <div className="font-mono-tabular text-right">Mine / Left Click</div>

              <div className="font-semibold">Place / Use / Eat</div>
              <div className="font-mono-tabular text-right">Place / Right Click</div>

              <div className="font-semibold">Hotbar</div>
              <div className="font-mono-tabular text-right">Tap / 1-9 Scroll</div>

              <div className="font-semibold">Inventory</div>
              <div className="font-mono-tabular text-right">Bag / E</div>

              <div className="font-semibold">Camera View</div>
              <div className="font-mono-tabular text-right">View / F5</div>
            </div>
            <p className="text-[11px] text-stone-800 border-t border-stone-500/30 pt-2">
              Worlds save locally on your iPhone, Android phone, or PC.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom footer */}
      <div className="text-center text-xs text-stone-300 pt-2">
        Tap Play World to begin · Install to Home Screen for full-screen offline play
      </div>
      </div>
    </div>
  );
};
