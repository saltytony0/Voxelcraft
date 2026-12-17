import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Backpack, Camera, Hammer, Pause, PlusSquare } from 'lucide-react';
import { GameMode } from '../game/storage';

interface TouchControlsProps {
  mode: GameMode;
  flying: boolean;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onMineStart: () => void;
  onMineEnd: () => void;
  onUse: () => void;
  onTapPlace: (clientX: number, clientY: number) => boolean;
  onScreenDigStart: (clientX: number, clientY: number) => void;
  onScreenDigMove: (clientX: number, clientY: number) => void;
  onScreenDigEnd: () => void;
  onJumpStart: () => void;
  onJumpEnd: () => void;
  onSneakChange: (active: boolean) => void;
  onOpenInventory: () => void;
  onToggleCamera: () => void;
  onOpenPause: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  mode,
  flying,
  onMove,
  onLook,
  onMineStart,
  onMineEnd,
  onUse,
  onTapPlace,
  onScreenDigStart,
  onScreenDigMove,
  onScreenDigEnd,
  onJumpStart,
  onJumpEnd,
  onSneakChange,
  onOpenInventory,
  onToggleCamera,
  onOpenPause,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sneakActive, setSneakActive] = useState(false);
  const [miningActive, setMiningActive] = useState(false);
  const [jumpingActive, setJumpingActive] = useState(false);
  const [tapRing, setTapRing] = useState<{
    x: number;
    y: number;
    kind: 'place' | 'dig';
    placed?: boolean;
  } | null>(null);

  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });
  const lookStartTime = useRef(0);
  const lookMovedDist = useRef(0);
  const screenDigActive = useRef(false);
  const screenDigTimer = useRef<number | null>(null);
  const tapRingTimer = useRef<number | null>(null);
  const minePointerId = useRef<number | null>(null);
  const jumpPointerId = useRef<number | null>(null);

  const JOY_RADIUS = 42;

  const clearScreenDigTimer = () => {
    if (screenDigTimer.current !== null) {
      window.clearTimeout(screenDigTimer.current);
      screenDigTimer.current = null;
    }
  };

  const flashPlaceRing = (x: number, y: number, placed: boolean) => {
    setTapRing({ x, y, kind: 'place', placed });
    if (tapRingTimer.current !== null) window.clearTimeout(tapRingTimer.current);
    tapRingTimer.current = window.setTimeout(() => setTapRing(null), 220);
  };

  useEffect(() => {
    return () => {
      clearScreenDigTimer();
      if (tapRingTimer.current !== null) window.clearTimeout(tapRingTimer.current);
    };
  }, []);

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyCenter.current.x;
    const dy = clientY - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(JOY_RADIUS, dist);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnobOffset({ x: kx, y: ky });

    const normX = kx / JOY_RADIUS;
    const normY = -ky / JOY_RADIUS; // up on screen = +forward
    const deadzone = 0.14;
    onMove(
      Math.abs(normX) < deadzone ? 0 : normX,
      Math.abs(normY) < deadzone ? 0 : normY
    );
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none select-none touch-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Full-viewport touch drag-to-look, right-side tap-to-place, and hold-to-dig area */}
      <div
        className="absolute inset-0 pointer-events-auto touch-none"
        onPointerDown={(e) => {
          e.stopPropagation();
          if (lookPointerId.current !== null) return;
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          lookStartTime.current = performance.now();
          lookMovedDist.current = 0;
          screenDigActive.current = false;
          clearScreenDigTimer();

          screenDigTimer.current = window.setTimeout(() => {
            if (lookPointerId.current === e.pointerId && lookMovedDist.current < 10) {
              screenDigActive.current = true;
              setTapRing({ x: lastLookPos.current.x, y: lastLookPos.current.y, kind: 'dig' });
              onScreenDigStart(lastLookPos.current.x, lastLookPos.current.y);
            }
          }, 210);

          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture error if synthetic
          }
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLookPos.current.x;
          const dy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          lookMovedDist.current += Math.hypot(dx, dy);

          if (screenDigActive.current) {
            setTapRing({ x: e.clientX, y: e.clientY, kind: 'dig' });
            onScreenDigMove(e.clientX, e.clientY);
            return;
          }

          if (lookMovedDist.current > 9) {
            clearScreenDigTimer();
          }
          onLook(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          lookPointerId.current = null;
          clearScreenDigTimer();

          if (screenDigActive.current) {
            screenDigActive.current = false;
            setTapRing(null);
            onScreenDigEnd();
            return;
          }

          const heldMs = performance.now() - lookStartTime.current;
          if (lookMovedDist.current < 12 && heldMs < 280 && e.clientX >= window.innerWidth * 0.45) {
            const placed = onTapPlace(e.clientX, e.clientY);
            flashPlaceRing(e.clientX, e.clientY, placed);
          }
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          lookPointerId.current = null;
          clearScreenDigTimer();
          if (screenDigActive.current) {
            screenDigActive.current = false;
            setTapRing(null);
            onScreenDigEnd();
          }
        }}
      />

      {/* Tactile Screen Tap / Dig Visual Ring */}
      {tapRing && (
        <div
          className={`fixed pointer-events-none -translate-x-1/2 -translate-y-1/2 flex items-center justify-center ${
            tapRing.kind === 'dig'
              ? 'w-14 h-14 rounded-full border-[3px] border-amber-400 bg-amber-500/15 shadow-[0_0_16px_rgba(245,158,11,0.45)]'
              : tapRing.placed
              ? 'w-11 h-11 border-2 border-emerald-300 bg-emerald-400/25 shadow-[0_0_12px_rgba(52,211,153,0.6)] scale-105'
              : 'w-9 h-9 border-2 border-white/60 bg-white/10'
          }`}
          style={{ left: tapRing.x, top: tapRing.y }}
        >
          {tapRing.kind === 'dig' && (
            <div className="w-4 h-4 rounded-full border-2 border-amber-200/90" />
          )}
        </div>
      )}

      {/* Top-Right Compact Mobile Menu Controls */}
      <div
        className="absolute flex items-center gap-2 pointer-events-auto"
        style={{
          top: 'max(0.5rem, env(safe-area-inset-top))',
          right: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onToggleCamera();
          }}
          className="mc-btn min-w-[44px] min-h-[44px] px-2.5 flex items-center justify-center gap-1 text-xs font-bold cursor-pointer touch-none"
          title="Switch Camera View"
        >
          <Camera className="w-4 h-4" />
          <span className="hidden sm:inline">View</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onOpenInventory();
          }}
          className="mc-btn min-w-[44px] min-h-[44px] px-3 flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer touch-none"
          title="Inventory & Crafting"
        >
          <Backpack className="w-4 h-4" />
          <span>Bag</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onOpenPause();
          }}
          className="mc-btn min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer touch-none"
          title="Pause Menu"
          aria-label="Pause Menu"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Left Thumb: Virtual Movement Joystick */}
      <div
        className="absolute bottom-24 [@media(max-height:500px)]:bottom-3 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-black/35 border-2 border-white/30 flex items-center justify-center pointer-events-auto touch-none"
        style={{
          left: 'max(0.75rem, env(safe-area-inset-left))',
          marginBottom: 'env(safe-area-inset-bottom)',
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (joyPointerId.current !== null) return;
          joyPointerId.current = e.pointerId;
          const rect = e.currentTarget.getBoundingClientRect();
          joyCenter.current = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture error
          }
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoystick();
        }}
        onPointerCancel={(e) => {
          if (joyPointerId.current === e.pointerId) resetJoystick();
        }}
      >
        <div
          className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/70 border-2 border-stone-900 shadow-lg pointer-events-none"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Thumb: Mine / Place / Jump / Sneak Cluster */}
      <div
        className="absolute bottom-24 [@media(max-height:500px)]:bottom-3 grid grid-cols-2 gap-2 pointer-events-auto touch-none"
        style={{
          right: 'max(0.75rem, env(safe-area-inset-right))',
          marginBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {/* Mine / Attack (Holdable) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            minePointerId.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
            setMiningActive(true);
            onMineStart();
          }}
          onPointerUp={(e) => {
            if (minePointerId.current === e.pointerId) {
              minePointerId.current = null;
              setMiningActive(false);
              onMineEnd();
            }
          }}
          onPointerCancel={(e) => {
            if (minePointerId.current === e.pointerId) {
              minePointerId.current = null;
              setMiningActive(false);
              onMineEnd();
            }
          }}
          className={`min-w-[50px] min-h-[46px] sm:min-w-[58px] sm:min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold border-2 shadow-lg touch-none cursor-pointer ${
            miningActive
              ? 'bg-amber-600/90 border-white text-white scale-95'
              : 'bg-black/55 border-white/35 text-stone-100'
          }`}
        >
          <Hammer className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>Mine</span>
        </button>

        {/* Place / Use / Eat */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onUse();
          }}
          className="min-w-[50px] min-h-[46px] sm:min-w-[58px] sm:min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold bg-emerald-700/80 active:bg-emerald-500 border-2 border-white/40 text-white shadow-lg touch-none cursor-pointer"
        >
          <PlusSquare className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>Place</span>
        </button>

        {/* Sneak / Descend toggle */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            const next = !sneakActive;
            setSneakActive(next);
            onSneakChange(next);
          }}
          className={`min-w-[50px] min-h-[44px] sm:min-w-[58px] sm:min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold border-2 shadow-lg touch-none cursor-pointer ${
            sneakActive
              ? 'bg-sky-600/90 border-white text-white'
              : 'bg-black/55 border-white/35 text-stone-100'
          }`}
        >
          <ArrowDown className="w-4 h-4" />
          <span>{flying ? 'Down' : 'Sneak'}</span>
        </button>

        {/* Jump / Swim / Double-tap Fly in Creative */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            jumpPointerId.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
            setJumpingActive(true);
            onJumpStart();
          }}
          onPointerUp={(e) => {
            if (jumpPointerId.current === e.pointerId) {
              jumpPointerId.current = null;
              setJumpingActive(false);
              onJumpEnd();
            }
          }}
          onPointerCancel={(e) => {
            if (jumpPointerId.current === e.pointerId) {
              jumpPointerId.current = null;
              setJumpingActive(false);
              onJumpEnd();
            }
          }}
          className={`min-w-[50px] min-h-[44px] sm:min-w-[58px] sm:min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold border-2 shadow-lg touch-none cursor-pointer ${
            jumpingActive
              ? 'bg-white/40 border-white text-white scale-95'
              : 'bg-black/55 border-white/35 text-stone-100'
          }`}
        >
          <ArrowUp className="w-4 h-4" />
          <span>{flying ? 'Up' : mode === 'creative' ? 'Jump/Fly' : 'Jump'}</span>
        </button>
      </div>
    </div>
  );
};
