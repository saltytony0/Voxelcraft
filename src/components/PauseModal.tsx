import React from 'react';
import { Maximize2, Minimize2, Play, RotateCcw, Save, LogOut } from 'lucide-react';
import { GameMode } from '../game/storage';

interface PauseModalProps {
  dead: boolean;
  mode: GameMode;
  renderDistance: number;
  sensitivity: number;
  volume: number;
  isFullscreen: boolean;
  touchEnabled: boolean;
  onResume: () => void;
  onRespawn: () => void;
  onSaveWorld: () => void;
  onExitToTitle: () => void;
  onChangeMode: (m: GameMode) => void;
  onChangeRenderDistance: (r: number) => void;
  onChangeSensitivity: (s: number) => void;
  onChangeVolume: (v: number) => void;
  onToggleFullscreen: () => void;
  onToggleTouch: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  dead,
  mode,
  renderDistance,
  sensitivity,
  volume,
  isFullscreen,
  touchEnabled,
  onResume,
  onRespawn,
  onSaveWorld,
  onExitToTitle,
  onChangeMode,
  onChangeRenderDistance,
  onChangeSensitivity,
  onChangeVolume,
  onToggleFullscreen,
  onToggleTouch,
}) => {
  if (dead) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-red-950/75 p-4">
        <div className="mc-panel p-6 max-w-sm w-full flex flex-col items-center gap-4 text-center">
          <h2 className="font-pixel text-2xl font-bold text-red-700">You Died!</h2>
          <p className="text-xs text-stone-800">
            Respawn at the surface to continue exploring and building.
          </p>
          <div className="w-full flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onRespawn}
              className="mc-btn-primary w-full min-h-[44px] py-2.5 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Respawn</span>
            </button>
            <button
              type="button"
              onClick={onExitToTitle}
              className="mc-btn w-full min-h-[44px] py-2.5 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Title Screen</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 overflow-y-auto"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      <div className="mc-panel p-4 sm:p-6 max-w-md w-full flex flex-col gap-4 max-h-full overflow-y-auto">
        <h2 className="font-pixel text-xl font-bold text-center text-stone-900 border-b border-stone-500/40 pb-2">
          Game Paused
        </h2>

        <div className="flex flex-col gap-3 text-xs text-stone-900">
          {/* Mode Switch */}
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold">Game Mode</span>
            <div className="grid grid-cols-2 gap-1.5 w-44">
              <button
                type="button"
                onClick={() => onChangeMode('survival')}
                className={`py-2 font-semibold cursor-pointer ${
                  mode === 'survival' ? 'mc-btn-primary' : 'mc-btn'
                }`}
              >
                Survival
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('creative')}
                className={`py-2 font-semibold cursor-pointer ${
                  mode === 'creative' ? 'mc-btn-primary' : 'mc-btn'
                }`}
              >
                Creative
              </button>
            </div>
          </div>

          {/* Touch Controls Toggle */}
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold">Touch Controls</span>
            <button
              type="button"
              onClick={onToggleTouch}
              className={`w-44 py-2 font-semibold cursor-pointer ${
                touchEnabled ? 'mc-btn-primary' : 'mc-btn'
              }`}
            >
              {touchEnabled ? 'On (Mobile Pad)' : 'Off (Mouse/Keys)'}
            </button>
          </div>

          {/* Render Distance */}
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold">Render Distance ({renderDistance} chunks)</span>
            <input
              type="range"
              min={3}
              max={6}
              step={1}
              value={renderDistance}
              onChange={(e) => onChangeRenderDistance(Number(e.target.value))}
              className="w-40 accent-emerald-700 cursor-pointer"
            />
          </div>

          {/* Look Sensitivity */}
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold">Look Sensitivity ({sensitivity.toFixed(1)}x)</span>
            <input
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={sensitivity}
              onChange={(e) => onChangeSensitivity(Number(e.target.value))}
              className="w-40 accent-emerald-700 cursor-pointer"
            />
          </div>

          {/* Sound Volume */}
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold">Sound Volume ({Math.round(volume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              className="w-40 accent-emerald-700 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2.5 pt-2 border-t border-stone-500/40">
          <button
            type="button"
            onClick={onResume}
            className="mc-btn-primary w-full min-h-[44px] py-2.5 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Back to Game</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSaveWorld}
              className="mc-btn py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save World</span>
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="mc-btn py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? 'Windowed' : 'Fullscreen'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onExitToTitle}
            className="mc-btn w-full py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Save & Quit to Title</span>
          </button>
        </div>
      </div>
    </div>
  );
};
