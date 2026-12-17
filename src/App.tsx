import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { PauseModal } from './components/PauseModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { TitleLauncher } from './components/TitleLauncher';
import { TouchControls } from './components/TouchControls';
import { ItemStack } from './game/blocks';
import { HudSnapshot, VoxelGameEngine } from './game/engine';
import { soundEngine } from './game/sound';
import {
  createStarterInventory,
  deleteSavedWorld,
  GameMode,
  listSavedWorlds,
  loadSavedWorld,
  SavedWorldData,
  SavedWorldMeta,
  saveWorldData,
} from './game/storage';
import { WorldType } from './game/world';

const INITIAL_HUD: HudSnapshot = {
  health: 20,
  maxHealth: 20,
  hunger: 20,
  maxHunger: 20,
  oxygen: 10,
  maxOxygen: 10,
  mode: 'survival',
  flying: false,
  underwater: false,
  cameraMode: 'first',
  selectedSlot: 0,
  fps: 60,
  coords: [8, 32, 8],
  biome: 'Plains',
  timeOfDay: 0.22,
  dayCount: 1,
  targetBlockName: null,
  pointerLocked: false,
  dead: false,
  damageFlash: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VoxelGameEngine | null>(null);

  const [screen, setScreen] = useState<'title' | 'playing'>('title');
  const [worlds, setWorlds] = useState<SavedWorldMeta[]>(() => listSavedWorlds());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [inventory, setInventory] = useState<(ItemStack | null)[]>(() => Array(36).fill(null));
  const [itemIcons, setItemIcons] = useState<Record<string, string>>({});
  const [modal, setModal] = useState<'none' | 'pause' | 'inventory' | 'crafting' | 'furnace'>('none');
  const [showDebug, setShowDebug] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [renderDistance, setRenderDistance] = useState(4);
  const [sensitivity, setSensitivity] = useState(1.0);
  const [volume, setVolume] = useState(0.55);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0
    );
  });

  const toastTimerRef = useRef<number | null>(null);
  const modalRef = useRef(modal);
  modalRef.current = modal;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Initialize Three.js VoxelGameEngine once
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new VoxelGameEngine(mountRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onInventoryChange: (inv) => setInventory(inv),
      onOpenModal: (nextModal) => {
        if (nextModal === 'inventory' && modalRef.current !== 'none') {
          setModal('none');
          if (engineRef.current) {
            engineRef.current.isModalOpen = false;
            engineRef.current.requestPointerLock();
          }
          return;
        }
        setModal(nextModal);
        if (engineRef.current) {
          engineRef.current.isModalOpen = true;
        }
      },
      onPointerLockChange: () => {},
      onToast: (msg) => showToast(msg),
    });

    engineRef.current = engine;
    setItemIcons(engine.textures.itemIcons);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast]);

  // Global keyboard shortcuts (F3 Debug, ESC Pause/Resume)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'F3') {
        e.preventDefault();
        setShowDebug((v) => !v);
      } else if (e.code === 'Escape' && screen === 'playing') {
        if (modalRef.current !== 'none') {
          setModal('none');
          if (engineRef.current) {
            engineRef.current.isModalOpen = false;
            engineRef.current.requestPointerLock();
          }
        } else {
          setModal('pause');
          if (engineRef.current) {
            engineRef.current.isModalOpen = true;
          }
        }
      }
    };
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [screen]);

  // Periodic world autosave every 30s while playing
  useEffect(() => {
    if (screen !== 'playing') return;
    const id = window.setInterval(() => {
      const data = engineRef.current?.exportSaveData();
      if (data) {
        saveWorldData(data);
        setWorlds(listSavedWorlds());
      }
    }, 30000);
    return () => window.clearInterval(id);
  }, [screen]);

  const handleCreateWorld = ({
    name,
    seed,
    mode,
    worldType,
  }: {
    name: string;
    seed: string;
    mode: GameMode;
    worldType: WorldType;
  }) => {
    soundEngine.unlock();
    soundEngine.playClick();
    const id = `w_${Date.now()}`;
    const data: SavedWorldData = {
      id,
      name,
      seed,
      worldType,
      mode,
      updatedAt: Date.now(),
      playerPos: [8.5, -1, 8.5],
      playerYaw: 0,
      playerPitch: -0.1,
      health: 20,
      hunger: 20,
      timeOfDay: 0.22,
      inventory: createStarterInventory(mode),
      modifications: {},
    };
    saveWorldData(data);
    setWorlds(listSavedWorlds());
    setScreen('playing');
    setModal('none');
    engineRef.current?.startWorld(data);
    engineRef.current?.requestPointerLock();
  };

  const handleLoadWorld = (id: string) => {
    soundEngine.unlock();
    soundEngine.playClick();
    const data = loadSavedWorld(id);
    if (!data) return;
    setScreen('playing');
    setModal('none');
    engineRef.current?.startWorld(data);
    engineRef.current?.requestPointerLock();
  };

  const handleDeleteWorld = (id: string) => {
    soundEngine.playClick();
    deleteSavedWorld(id);
    setWorlds(listSavedWorlds());
  };

  const handleSaveWorld = () => {
    soundEngine.playClick();
    const data = engineRef.current?.exportSaveData();
    if (data) {
      saveWorldData(data);
      setWorlds(listSavedWorlds());
      showToast('World Saved');
    }
  };

  const handleExitToTitle = () => {
    soundEngine.playClick();
    const data = engineRef.current?.exportSaveData();
    if (data) {
      saveWorldData(data);
      setWorlds(listSavedWorlds());
    }
    setModal('none');
    setScreen('title');
    engineRef.current?.loadPreviewWorld();
  };

  const handleResume = () => {
    soundEngine.playClick();
    setModal('none');
    if (engineRef.current) {
      engineRef.current.isModalOpen = false;
      engineRef.current.requestPointerLock();
    }
  };

  const handleToggleFullscreen = () => {
    soundEngine.playClick();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.muted = next;
    if (!next) {
      soundEngine.unlock();
      soundEngine.playClick();
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e1116]">
      <OfflineIndicator />
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {screen === 'title' && (
        <TitleLauncher
          worlds={worlds}
          onCreateWorld={handleCreateWorld}
          onLoadWorld={handleLoadWorld}
          onDeleteWorld={handleDeleteWorld}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {screen === 'playing' && (
        <>
          {touchEnabled && modal === 'none' && !hud.dead && (
            <TouchControls
              mode={hud.mode}
              flying={hud.flying}
              onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
              onLook={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
              onMineStart={() => engineRef.current?.setTouchMining(true)}
              onMineEnd={() => engineRef.current?.setTouchMining(false)}
              onUse={() => engineRef.current?.triggerTouchUse()}
              onTapPlace={(cx, cy) => engineRef.current?.triggerTouchPlaceAt(cx, cy) ?? false}
              onScreenDigStart={(cx, cy) => engineRef.current?.setTouchScreenDig(true, cx, cy)}
              onScreenDigMove={(cx, cy) => engineRef.current?.updateTouchScreenDigPos(cx, cy)}
              onScreenDigEnd={() => engineRef.current?.setTouchScreenDig(false)}
              onJumpStart={() => engineRef.current?.setTouchJump(true)}
              onJumpEnd={() => engineRef.current?.setTouchJump(false)}
              onSneakChange={(active) => engineRef.current?.setTouchSneak(active)}
              onOpenInventory={() => engineRef.current?.openInventoryModal()}
              onToggleCamera={() => engineRef.current?.toggleCameraMode()}
              onOpenPause={() => engineRef.current?.openPauseModal()}
            />
          )}

          <GameHud
            hud={hud}
            hotbar={inventory.slice(0, 9)}
            itemIcons={itemIcons}
            showDebug={showDebug}
            toast={toast}
            isModalOpen={modal !== 'none'}
            touchEnabled={touchEnabled}
            onSelectSlot={(idx) => engineRef.current?.setSelectedSlot(idx)}
            onResumeClick={handleResume}
          />

          {(modal === 'inventory' || modal === 'crafting' || modal === 'furnace') && (
            <InventoryModal
              tab={modal}
              mode={hud.mode}
              inventory={inventory}
              itemIcons={itemIcons}
              onUpdateInventory={(next) => engineRef.current?.syncInventory(next)}
              onClose={handleResume}
            />
          )}

          {(modal === 'pause' || hud.dead) && (
            <PauseModal
              dead={hud.dead}
              mode={hud.mode}
              renderDistance={renderDistance}
              sensitivity={sensitivity}
              volume={volume}
              isFullscreen={isFullscreen}
              touchEnabled={touchEnabled}
              onResume={handleResume}
              onRespawn={() => {
                setModal('none');
                engineRef.current?.respawn();
              }}
              onSaveWorld={handleSaveWorld}
              onExitToTitle={handleExitToTitle}
              onChangeMode={(m) => engineRef.current?.setMode(m)}
              onChangeRenderDistance={(r) => {
                setRenderDistance(r);
                engineRef.current?.setRenderDistance(r);
              }}
              onChangeSensitivity={(s) => {
                setSensitivity(s);
                if (engineRef.current) engineRef.current.sensitivity = s;
              }}
              onChangeVolume={(v) => {
                setVolume(v);
                soundEngine.volume = v;
              }}
              onToggleFullscreen={handleToggleFullscreen}
              onToggleTouch={() => setTouchEnabled((v) => !v)}
            />
          )}
        </>
      )}
    </div>
  );
}
