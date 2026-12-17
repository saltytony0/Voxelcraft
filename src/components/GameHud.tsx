import React from 'react';
import { getItemDef, ItemStack } from '../game/blocks';
import { HudSnapshot } from '../game/engine';

interface GameHudProps {
  hud: HudSnapshot;
  hotbar: (ItemStack | null)[];
  itemIcons: Record<string, string>;
  showDebug: boolean;
  toast: string | null;
  isModalOpen: boolean;
  touchEnabled: boolean;
  onSelectSlot: (idx: number) => void;
  onResumeClick: () => void;
}

function formatClock(t: number): string {
  // 0.0 = 06:00, 0.25 = 12:00, 0.5 = 18:00, 0.75 = 00:00
  const hoursFloat = ((t + 0.25) % 1) * 24;
  const h = Math.floor(hoursFloat);
  const m = Math.floor((hoursFloat - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  hotbar,
  itemIcons,
  showDebug,
  toast,
  isModalOpen,
  touchEnabled,
  onSelectSlot,
  onResumeClick,
}) => {
  const activeItem = hotbar[hud.selectedSlot];
  const activeDef = getItemDef(activeItem?.id);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Underwater or Damage screen tint */}
      {hud.underwater && (
        <div className="absolute inset-0 bg-blue-700/25 pointer-events-none" />
      )}
      {hud.damageFlash > 0.02 && (
        <div
          className="absolute inset-0 bg-red-600 pointer-events-none"
          style={{ opacity: hud.damageFlash * 0.35 }}
        />
      )}

      {/* F3 Debug Coordinates Overlay */}
      {showDebug && (
        <div className="absolute top-3 left-3 bg-black/70 text-stone-100 px-3 py-2 text-xs font-mono-tabular leading-relaxed border border-white/15">
          <div>VoxelCraft · {hud.mode === 'creative' ? 'Creative' : 'Survival'}{hud.flying ? ' · Flying' : ''}</div>
          <div>FPS: {hud.fps} · Cam: {hud.cameraMode}</div>
          <div>XYZ: {hud.coords[0]} / {hud.coords[1]} / {hud.coords[2]}</div>
          <div>Biome: {hud.biome}</div>
          <div>Day {hud.dayCount} · {formatClock(hud.timeOfDay)}</div>
          {hud.targetBlockName && <div>Target: {hud.targetBlockName}</div>}
        </div>
      )}

      {/* Minimal Top-Right Controls Reminder (Desktop only) */}
      {!showDebug && !touchEnabled && (
        <div className="hidden sm:block absolute top-3 right-3 bg-black/65 text-stone-200 px-3 py-1.5 text-xs border border-white/10">
          E Inventory · F5 View · F3 Coords · ESC Pause
        </div>
      )}

      {/* Centered Crosshair */}
      {!isModalOpen && !hud.dead && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative w-5 h-5">
            <div className="absolute left-1/2 top-0 -translate-x-1/2 w-[2px] h-5 bg-white/85 mix-blend-difference" />
            <div className="absolute top-1/2 left-0 -translate-y-1/2 h-[2px] w-5 bg-white/85 mix-blend-difference" />
          </div>
        </div>
      )}

      {/* Non-blocking hint when pointer is unlocked (Desktop only) */}
      {!hud.pointerLocked && !isModalOpen && !hud.dead && !touchEnabled && (
        <button
          type="button"
          onClick={onResumeClick}
          className="hidden sm:block absolute top-3 left-1/2 -translate-x-1/2 bg-black/70 hover:bg-black/85 text-stone-200 px-3 py-1.5 text-xs border border-white/15 whitespace-nowrap pointer-events-auto cursor-pointer"
        >
          WASD to Move · Click to Lock Mouse or Drag to Look
        </button>
      )}

      {/* Toast message */}
      {toast && (
        <div
          className="absolute left-1/2 -translate-x-1/2 bg-black/80 text-amber-200 px-3 py-1 text-xs font-medium border border-white/15 whitespace-nowrap"
          style={{ top: 'max(3.75rem, calc(env(safe-area-inset-top) + 3.25rem))' }}
        >
          {toast}
        </div>
      )}

      {/* Bottom Hotbar + Survival Status */}
      <div
        className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-auto max-w-[calc(100vw-0.5rem)]"
        style={{ bottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        {activeDef && (
          <div className="bg-black/65 text-white text-[11px] sm:text-xs font-medium px-2 py-0.5 border border-white/10">
            {activeDef.name}
          </div>
        )}

        {/* Oxygen Bubbles when underwater */}
        {hud.mode === 'survival' && hud.underwater && (
          <div className="w-full flex justify-end gap-1 px-1">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border ${
                  idx < hud.oxygen
                    ? 'bg-sky-400 border-sky-200'
                    : 'bg-black/40 border-stone-600'
                }`}
              />
            ))}
          </div>
        )}

        {/* Hearts & Hunger */}
        {hud.mode === 'survival' && (
          <div className="w-full flex items-center justify-between px-0.5 gap-2 sm:gap-6">
            {/* Hearts (10 icons = 20 HP) */}
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 10 }).map((_, i) => {
                const hpForHeart = Math.max(0, Math.min(2, hud.health - i * 2));
                return (
                  <svg key={i} viewBox="0 0 9 9" className="w-3 h-3 sm:w-4 sm:h-4">
                    <path
                      d="M1 2h2v1h1v-1h2v1h1v2H6v1H5v1H4v1H3V7H2V6H1V5H0V3h1V2z"
                      fill="#181818"
                    />
                    {hpForHeart >= 2 && (
                      <path
                        d="M1 3h2v1h1V3h2v2H5v1H4v1H3V6H2V5H1V3z"
                        fill="#e02b2b"
                      />
                    )}
                    {hpForHeart === 1 && (
                      <path
                        d="M1 3h2v1h1v3H3V6H2V5H1V3z"
                        fill="#e02b2b"
                      />
                    )}
                  </svg>
                );
              })}
            </div>

            {/* Hunger Drumsticks (10 icons = 20 Hunger) */}
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 10 }).map((_, i) => {
                const foodVal = Math.max(0, Math.min(2, hud.hunger - i * 2));
                return (
                  <svg key={i} viewBox="0 0 9 9" className="w-3 h-3 sm:w-4 sm:h-4">
                    <rect x="2" y="1" width="5" height="5" fill="#181818" />
                    <rect x="1" y="6" width="2" height="2" fill="#181818" />
                    {foodVal >= 2 && (
                      <>
                        <rect x="3" y="2" width="3" height="3" fill="#b86b35" />
                        <rect x="1" y="6" width="2" height="1" fill="#e6d3b3" />
                      </>
                    )}
                    {foodVal === 1 && (
                      <>
                        <rect x="3" y="2" width="2" height="3" fill="#b86b35" />
                        <rect x="1" y="6" width="2" height="1" fill="#e6d3b3" />
                      </>
                    )}
                  </svg>
                );
              })}
            </div>
          </div>
        )}

        {/* 9-Slot Hotbar */}
        <div className="flex items-center bg-[#2a2a2a]/90 p-1 border-2 border-[#555555] shadow-lg">
          {Array.from({ length: 9 }).map((_, idx) => {
            const slot = hotbar[idx];
            const selected = idx === hud.selectedSlot;
            const icon = slot ? itemIcons[String(slot.id)] : undefined;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectSlot(idx)}
                className={`relative w-[clamp(30px,9.2vw,44px)] h-[clamp(30px,9.2vw,44px)] flex items-center justify-center cursor-pointer ${
                  selected
                    ? 'bg-[#666666] border-2 border-white z-10 scale-105'
                    : 'bg-[#3d3d3d] border border-[#222222] hover:bg-[#4e4e4e]'
                }`}
              >
                <span className="hidden sm:inline absolute top-0.5 left-1 text-[9px] text-stone-300 font-mono-tabular">
                  {idx + 1}
                </span>
                {icon && (
                  <img
                    src={icon}
                    alt=""
                    className="w-[clamp(22px,6.6vw,32px)] h-[clamp(22px,6.6vw,32px)] pixelated pointer-events-none"
                  />
                )}
                {slot && slot.count > 1 && (
                  <span
                    className="absolute bottom-0 right-0.5 text-[10px] sm:text-[11px] font-bold text-white font-mono-tabular"
                    style={{ textShadow: '1px 1px 0 #000' }}
                  >
                    {slot.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
