import React, { useEffect, useRef, useState } from 'react';
import { Flame, Plus, Trash2, X } from 'lucide-react';
import { CREATIVE_CATALOG, getItemDef, ItemId, ItemStack } from '../game/blocks';
import { CRAFTING_RECIPES, CraftingRecipe, findSmeltingRecipe, matchCraftingGrid } from '../game/recipes';
import { soundEngine } from '../game/sound';
import { GameMode } from '../game/storage';

interface InventoryModalProps {
  tab: 'inventory' | 'crafting' | 'furnace';
  mode: GameMode;
  inventory: (ItemStack | null)[];
  itemIcons: Record<string, string>;
  onUpdateInventory: (next: (ItemStack | null)[]) => void;
  onClose: () => void;
}

interface DragState {
  pointerId: number;
  pointerType: string;
  sourceKey: string;
  item: ItemStack;
  startX: number;
  startY: number;
  x: number;
  y: number;
  isDragging: boolean;
  isCreative: boolean;
  creativeReady: boolean;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  tab,
  mode,
  inventory,
  itemIcons,
  onUpdateInventory,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'inventory' | 'crafting' | 'furnace' | 'creative'>(
    tab === 'crafting' ? 'crafting' : tab === 'furnace' ? 'furnace' : mode === 'creative' ? 'creative' : 'inventory'
  );
  const [cursor, setCursor] = useState<ItemStack | null>(null);
  const [hoverName, setHoverName] = useState<string | null>(null);
  const [creativeSearch, setCreativeSearch] = useState('');
  const [selectedCatalogId, setSelectedCatalogId] = useState<ItemId>(CREATIVE_CATALOG[0]);
  const [deleteMode, setDeleteMode] = useState(false);
  const [actionStatus, setActionStatus] = useState<string | null>(null);

  // Drag-and-drop visual state
  const [dragVisual, setDragVisual] = useState<{
    sourceKey: string;
    item: ItemStack;
    x: number;
    y: number;
  } | null>(null);
  const [hoverDropKey, setHoverDropKey] = useState<string | null>(null);
  const [cursorPointerPos, setCursorPointerPos] = useState<{ x: number; y: number } | null>(null);

  const statusTimerRef = useRef<number | null>(null);
  const showStatus = (msg: string) => {
    setActionStatus(msg);
    if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setActionStatus(null), 1600);
  };

  // Crafting grid state (up to 3x3 = 9 slots)
  const gridSize: 2 | 3 = activeTab === 'crafting' ? 3 : 2;
  const [craftGrid, setCraftGrid] = useState<(ItemStack | null)[]>(Array(9).fill(null));

  // Furnace state
  const [furnaceInput, setFurnaceInput] = useState<ItemStack | null>(null);
  const [furnaceFuel, setFurnaceFuel] = useState<ItemStack | null>(null);
  const [furnaceOutput, setFurnaceOutput] = useState<ItemStack | null>(null);
  const [burnLeft, setBurnLeft] = useState(0);
  const [burnMax, setBurnMax] = useState(1);
  const [smeltProgress, setSmeltProgress] = useState(0);

  const activeDragRef = useRef<DragState | null>(null);
  const creativeHoldTimerRef = useRef<number | null>(null);
  const latestRef = useRef({
    inventory,
    craftGrid,
    furnaceInput,
    furnaceFuel,
    furnaceOutput,
    onUpdateInventory,
  });
  latestRef.current = {
    inventory,
    craftGrid,
    furnaceInput,
    furnaceFuel,
    furnaceOutput,
    onUpdateInventory,
  };

  // Furnace tick
  useEffect(() => {
    const id = window.setInterval(() => {
      const recipe = findSmeltingRecipe(furnaceInput?.id ?? null);
      const canOutput =
        recipe &&
        (!furnaceOutput ||
          (furnaceOutput.id === recipe.output.id && furnaceOutput.count + recipe.output.count <= 64));

      if (burnLeft > 0) {
        setBurnLeft((b) => Math.max(0, b - 0.1));
      } else if (recipe && canOutput && furnaceFuel) {
        const fuelDef = getItemDef(furnaceFuel.id);
        if (fuelDef?.burnTime) {
          setBurnLeft(fuelDef.burnTime);
          setBurnMax(fuelDef.burnTime);
          setFurnaceFuel((f) => (f && f.count > 1 ? { ...f, count: f.count - 1 } : null));
        }
      }

      if (recipe && canOutput && (burnLeft > 0 || (furnaceFuel && getItemDef(furnaceFuel.id)?.burnTime))) {
        setSmeltProgress((p) => {
          const next = p + 0.05;
          if (next >= 1) {
            setFurnaceInput((inp) => (inp && inp.count > 1 ? { ...inp, count: inp.count - 1 } : null));
            setFurnaceOutput((out) =>
              out
                ? { ...out, count: out.count + recipe.output.count }
                : { id: recipe.output.id, count: recipe.output.count }
            );
            soundEngine.playPickup();
            return 0;
          }
          return next;
        });
      } else {
        setSmeltProgress(0);
      }
    }, 100);
    return () => clearInterval(id);
  }, [furnaceInput, furnaceFuel, furnaceOutput, burnLeft]);

  const readSlot = (key: string): ItemStack | null => {
    const s = latestRef.current;
    if (key.startsWith('inv:')) return s.inventory[Number(key.slice(4))] ?? null;
    if (key.startsWith('craft:')) return s.craftGrid[Number(key.slice(6))] ?? null;
    if (key === 'furnace:input') return s.furnaceInput;
    if (key === 'furnace:fuel') return s.furnaceFuel;
    if (key === 'furnace:output') return s.furnaceOutput;
    return null;
  };

  const writeSlots = (updates: Record<string, ItemStack | null>) => {
    const s = latestRef.current;
    let invChanged = false;
    const nextInv = [...s.inventory];
    let craftChanged = false;
    const nextCraft = [...s.craftGrid];

    for (const [key, val] of Object.entries(updates)) {
      if (key.startsWith('inv:')) {
        nextInv[Number(key.slice(4))] = val;
        invChanged = true;
      } else if (key.startsWith('craft:')) {
        nextCraft[Number(key.slice(6))] = val;
        craftChanged = true;
      } else if (key === 'furnace:input') {
        setFurnaceInput(val);
      } else if (key === 'furnace:fuel') {
        setFurnaceFuel(val);
      } else if (key === 'furnace:output') {
        setFurnaceOutput(val);
      }
    }

    if (invChanged) s.onUpdateInventory(nextInv);
    if (craftChanged) setCraftGrid(nextCraft);
  };

  const addCatalogItem = (id: ItemId, customCount?: number) => {
    const def = getItemDef(id);
    const maxStack = def?.maxStack ?? 64;
    const addCount = Math.max(1, Math.min(maxStack, customCount ?? maxStack));
    const name = def?.name ?? String(id);
    const next = [...latestRef.current.inventory];

    setSelectedCatalogId(id);
    setDeleteMode(false);

    const emptyIdx = next.findIndex((s) => s === null);
    if (emptyIdx !== -1) {
      next[emptyIdx] = { id, count: addCount };
      latestRef.current.onUpdateInventory(next);
      soundEngine.playPickup();
      showStatus(
        `Added ${addCount > 1 ? `${addCount}× ` : ''}${name} to ${emptyIdx < 9 ? `Hotbar ${emptyIdx + 1}` : 'Inventory'}`
      );
      return;
    }

    const partialIdx = next.findIndex((s) => s !== null && s.id === id && s.count < maxStack);
    if (partialIdx !== -1) {
      const cur = next[partialIdx]!;
      const added = Math.min(addCount, maxStack - cur.count);
      next[partialIdx] = { id, count: cur.count + added };
      latestRef.current.onUpdateInventory(next);
      soundEngine.playPickup();
      showStatus(`Added ${added}× ${name} to ${partialIdx < 9 ? `Hotbar ${partialIdx + 1}` : 'Inventory'}`);
      return;
    }

    setCursor({ id, count: addCount });
    soundEngine.playClick();
    showStatus('Inventory full · Tap slot or Trash');
  };

  const findDropKeyAt = (x: number, y: number): string | null => {
    const els = document.elementsFromPoint(x, y);
    for (const el of els) {
      const slotEl = (el as HTMLElement).closest?.('[data-drop-slot]') as HTMLElement | null;
      if (slotEl) {
        return slotEl.getAttribute('data-drop-slot');
      }
    }
    return null;
  };

  // Global pointer listeners for smooth drag-and-drop across mouse & touch
  useEffect(() => {
    const clearHoldTimer = () => {
      if (creativeHoldTimerRef.current !== null) {
        window.clearTimeout(creativeHoldTimerRef.current);
        creativeHoldTimerRef.current = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        setCursorPointerPos({ x: e.clientX, y: e.clientY });
      }
      const drag = activeDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;

      drag.x = e.clientX;
      drag.y = e.clientY;
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);

      if (drag.isCreative && drag.pointerType !== 'mouse' && !drag.creativeReady) {
        // Only cancel on clear scroll gesture so normal phone taps never drop
        if (Math.abs(e.clientY - drag.startY) > 16 || dist > 20) {
          clearHoldTimer();
          activeDragRef.current = null;
        }
        return;
      }

      if (!drag.isDragging && dist > 8) {
        drag.isDragging = true;
      }

      if (drag.isDragging) {
        setDragVisual({
          sourceKey: drag.sourceKey,
          item: drag.item,
          x: e.clientX,
          y: e.clientY,
        });
        const target = findDropKeyAt(e.clientX, e.clientY);
        setHoverDropKey(target && target !== 'furnace:output' ? target : null);
      }
    };

    const addItemDirectly = (item: ItemStack) => {
      setSelectedCatalogId(item.id);
      setDeleteMode(false);
      addCatalogItem(item.id, item.count);
    };

    const finishPointer = (e: PointerEvent, cancelled: boolean) => {
      clearHoldTimer();
      const drag = activeDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      activeDragRef.current = null;
      setDragVisual(null);
      setHoverDropKey(null);

      if (cancelled) return;

      if (drag.isDragging) {
        const targetKey = findDropKeyAt(e.clientX, e.clientY);
        if (!targetKey || targetKey === drag.sourceKey || targetKey === 'furnace:output') {
          return;
        }

        if (targetKey === 'trash') {
          if (!drag.isCreative) {
            writeSlots({ [drag.sourceKey]: null });
          }
          soundEngine.playClick();
          showStatus(`Deleted ${getItemDef(drag.item.id)?.name ?? 'Item'}`);
          return;
        }

        const targetVal = readSlot(targetKey);
        const curDef = getItemDef(drag.item.id);
        const maxStack = curDef?.maxStack ?? 64;

        if (!targetVal) {
          const updates: Record<string, ItemStack | null> = { [targetKey]: drag.item };
          if (!drag.isCreative) updates[drag.sourceKey] = null;
          writeSlots(updates);
          soundEngine.playClick();
          return;
        }

        if (targetVal.id === drag.item.id && targetVal.count < maxStack) {
          const add = Math.min(drag.item.count, maxStack - targetVal.count);
          const left = drag.item.count - add;
          const updates: Record<string, ItemStack | null> = {
            [targetKey]: { id: targetVal.id, count: targetVal.count + add },
          };
          if (!drag.isCreative) {
            updates[drag.sourceKey] = left > 0 ? { id: drag.item.id, count: left } : null;
          }
          writeSlots(updates);
          soundEngine.playClick();
          return;
        }

        if (drag.isCreative) {
          writeSlots({ [targetKey]: drag.item });
          soundEngine.playClick();
          return;
        }

        // Swap stacks between source and target
        writeSlots({
          [targetKey]: drag.item,
          [drag.sourceKey]: targetVal,
        });
        soundEngine.playClick();
      } else {
        // Quick tap/click without dragging
        if (drag.isCreative) {
          addItemDirectly(drag.item);
        } else {
          const liveVal = readSlot(drag.sourceKey);
          if (liveVal) {
            soundEngine.playClick();
            setCursor(liveVal);
            writeSlots({ [drag.sourceKey]: null });
            if (e.pointerType === 'mouse') {
              setCursorPointerPos({ x: e.clientX, y: e.clientY });
            }
          }
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => finishPointer(e, false);
    const onPointerCancel = (e: PointerEvent) => finishPointer(e, true);

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    return () => {
      clearHoldTimer();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, []);

  // Return crafting & held items to inventory on close
  const handleClose = () => {
    const next = [...inventory];
    const extras: ItemStack[] = [];
    if (cursor) extras.push(cursor);
    for (const c of craftGrid) {
      if (c) extras.push(c);
    }
    if (extras.length > 0) {
      for (const item of extras) {
        let rem = item.count;
        for (let i = 0; i < 36 && rem > 0; i++) {
          if (!next[i]) {
            next[i] = { id: item.id, count: rem };
            rem = 0;
          } else if (next[i]!.id === item.id) {
            const add = Math.min(rem, 64 - next[i]!.count);
            next[i] = { ...next[i]!, count: next[i]!.count + add };
            rem -= add;
          }
        }
      }
      onUpdateInventory(next);
    }
    onClose();
  };

  const handleSlotPointerDown = (slotKey: string, e: React.PointerEvent) => {
    e.preventDefault();
    const isRight = e.pointerType === 'mouse' && e.button === 2;
    if (e.pointerType === 'mouse' && e.button !== 0 && !isRight) return;

    const slotVal = readSlot(slotKey);

    // Delete Mode: one tap removes the item from that slot
    if (deleteMode && !isRight) {
      if (slotVal) {
        writeSlots({ [slotKey]: null });
        soundEngine.playClick();
        showStatus(`Deleted ${getItemDef(slotVal.id)?.name ?? 'Item'}`);
      }
      return;
    }

    // If already holding an item in cursor, clicking/tapping a slot drops/merges/swaps it
    if (cursor) {
      soundEngine.playClick();
      if (slotKey === 'furnace:output') {
        if (slotVal && slotVal.id === cursor.id) {
          const maxS = getItemDef(cursor.id)?.maxStack ?? 64;
          if (cursor.count + slotVal.count <= maxS) {
            setCursor({ id: cursor.id, count: cursor.count + slotVal.count });
            writeSlots({ [slotKey]: null });
          }
        }
        return;
      }

      const curDef = getItemDef(cursor.id);
      const maxStack = curDef?.maxStack ?? 64;

      if (!slotVal) {
        if (isRight) {
          writeSlots({ [slotKey]: { id: cursor.id, count: 1 } });
          setCursor(cursor.count > 1 ? { id: cursor.id, count: cursor.count - 1 } : null);
        } else {
          writeSlots({ [slotKey]: cursor });
          setCursor(null);
        }
        return;
      }

      if (slotVal.id === cursor.id && slotVal.count < maxStack) {
        const add = isRight ? 1 : Math.min(cursor.count, maxStack - slotVal.count);
        writeSlots({ [slotKey]: { id: slotVal.id, count: slotVal.count + add } });
        const left = cursor.count - add;
        setCursor(left > 0 ? { id: cursor.id, count: left } : null);
        return;
      }

      if (!isRight) {
        writeSlots({ [slotKey]: cursor });
        setCursor(slotVal);
      }
      return;
    }

    // Empty cursor + right click splits half
    if (isRight) {
      if (!slotVal) return;
      soundEngine.playClick();
      if (slotVal.count > 1 && slotKey !== 'furnace:output') {
        const half = Math.ceil(slotVal.count / 2);
        setCursor({ id: slotVal.id, count: half });
        writeSlots({ [slotKey]: { id: slotVal.id, count: slotVal.count - half } });
      } else {
        setCursor(slotVal);
        writeSlots({ [slotKey]: null });
      }
      return;
    }

    // Empty cursor + left-click/touch -> start drag candidate (or quick-tap pickup on release)
    if (!slotVal) return;
    activeDragRef.current = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      sourceKey: slotKey,
      item: { ...slotVal },
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      isDragging: false,
      isCreative: false,
      creativeReady: true,
    };
  };

  const handleCreativePointerDown = (id: ItemId, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setSelectedCatalogId(id);
    const def = getItemDef(id);
    const stack: ItemStack = { id, count: def?.maxStack ?? 64 };

    // Shift-click on desktop sends directly to hotbar/inventory
    if (e.shiftKey) {
      const next = [...inventory];
      const empty = next.findIndex((s) => s === null);
      if (empty !== -1) {
        next[empty] = stack;
        onUpdateInventory(next);
        soundEngine.playPickup();
        return;
      }
    }

    const isMouse = e.pointerType === 'mouse';
    const drag: DragState = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      sourceKey: `creative:${String(id)}`,
      item: stack,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      isDragging: false,
      isCreative: true,
      creativeReady: isMouse,
    };
    activeDragRef.current = drag;

    if (!isMouse) {
      if (creativeHoldTimerRef.current !== null) {
        window.clearTimeout(creativeHoldTimerRef.current);
      }
      creativeHoldTimerRef.current = window.setTimeout(() => {
        if (activeDragRef.current === drag) {
          drag.creativeReady = true;
          drag.isDragging = true;
          setDragVisual({
            sourceKey: drag.sourceKey,
            item: drag.item,
            x: drag.x,
            y: drag.y,
          });
          soundEngine.playClick();
        }
      }, 150);
    }
  };

  // Match recipe on active grid
  const activeGridItems: (ItemId | null)[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      activeGridItems.push(craftGrid[y * 3 + x]?.id ?? null);
    }
  }
  const matchedRecipe = matchCraftingGrid(activeGridItems, gridSize);

  const handleTakeCraftOutput = () => {
    if (!matchedRecipe) return;
    const outDef = getItemDef(matchedRecipe.output.id);
    const maxS = outDef?.maxStack ?? 64;

    if (cursor) {
      if (cursor.id !== matchedRecipe.output.id || cursor.count + matchedRecipe.output.count > maxS) {
        return;
      }
      setCursor({ id: cursor.id, count: cursor.count + matchedRecipe.output.count });
    } else {
      setCursor({ id: matchedRecipe.output.id, count: matchedRecipe.output.count });
    }

    soundEngine.playPickup();
    setCraftGrid((prev) =>
      prev.map((s, idx) => {
        const gx = idx % 3;
        const gy = Math.floor(idx / 3);
        if (gx >= gridSize || gy >= gridSize || !s) return s;
        return s.count > 1 ? { ...s, count: s.count - 1 } : null;
      })
    );
  };

  const quickFillRecipe = (recipe: CraftingRecipe) => {
    if (recipe.width > gridSize || recipe.height > gridSize) return;
    // Clear existing grid back to inventory first
    const nextInv = [...inventory];
    for (let i = 0; i < 9; i++) {
      const s = craftGrid[i];
      if (s) {
        const empty = nextInv.findIndex((x) => !x);
        if (empty !== -1) nextInv[empty] = s;
      }
    }

    // Check if inventory has all ingredients
    const reqs: Record<string, number> = {};
    for (const p of recipe.pattern) {
      if (p !== null) reqs[String(p)] = (reqs[String(p)] ?? 0) + 1;
    }

    const avail: Record<string, number> = {};
    for (const s of nextInv) {
      if (s) avail[String(s.id)] = (avail[String(s.id)] ?? 0) + s.count;
    }
    for (const [id, needed] of Object.entries(reqs)) {
      if ((avail[id] ?? 0) < needed) return;
    }

    // Consume 1 of each slot in pattern from inventory
    const newGrid: (ItemStack | null)[] = Array(9).fill(null);
    for (let ry = 0; ry < recipe.height; ry++) {
      for (let rx = 0; rx < recipe.width; rx++) {
        const item = recipe.pattern[ry * recipe.width + rx];
        if (item === null) continue;
        const invIdx = nextInv.findIndex((s) => s && s.id === item && s.count > 0);
        if (invIdx !== -1) {
          const stack = nextInv[invIdx]!;
          nextInv[invIdx] = stack.count > 1 ? { ...stack, count: stack.count - 1 } : null;
          newGrid[ry * 3 + rx] = { id: item, count: 1 };
        }
      }
    }

    soundEngine.playClick();
    onUpdateInventory(nextInv);
    setCraftGrid(newGrid);
  };

  const renderSlot = (
    item: ItemStack | null,
    slotKey: string,
    key?: string | number
  ) => {
    const icon = item ? itemIcons[String(item.id)] : undefined;
    const def = getItemDef(item?.id);
    const isSource = dragVisual?.sourceKey === slotKey;
    const isDropTarget = hoverDropKey === slotKey;

    return (
      <button
        key={key}
        type="button"
        data-drop-slot={slotKey}
        onPointerDown={(e) => handleSlotPointerDown(slotKey, e)}
        onContextMenu={(e) => e.preventDefault()}
        onMouseEnter={() => setHoverName(def ? def.name : null)}
        onMouseLeave={() => setHoverName(null)}
        className={`mc-slot relative w-[clamp(30px,8.8vw,44px)] h-[clamp(30px,8.8vw,44px)] flex items-center justify-center cursor-pointer touch-none select-none transition-transform duration-75 ${
          isDropTarget ? 'ring-2 ring-emerald-400 scale-105 z-10' : ''
        } ${deleteMode && item ? 'ring-1 ring-red-500/80' : ''} ${isSource ? 'opacity-35' : ''}`}
      >
        {icon && (
          <img
            src={icon}
            alt=""
            className="w-[clamp(22px,6.4vw,32px)] h-[clamp(22px,6.4vw,32px)] pixelated pointer-events-none"
          />
        )}
        {item && item.count > 1 && (
          <span
            className="absolute bottom-0 right-0.5 text-[10px] sm:text-[11px] font-bold text-white font-mono-tabular pointer-events-none"
            style={{ textShadow: '1px 1px 0 #000' }}
          >
            {item.count}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/60"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className={`mc-panel p-2.5 sm:p-5 max-w-4xl w-full max-h-full flex flex-col gap-3 sm:gap-4 ${
          dragVisual ? 'overflow-hidden touch-none' : 'overflow-y-auto'
        }`}
      >
        {/* Top tabs + close */}
        <div className="flex items-center justify-between border-b border-stone-500/40 pb-2.5 gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`px-3 py-1.5 text-xs font-bold cursor-pointer ${
                activeTab === 'inventory' ? 'mc-btn-primary' : 'mc-btn'
              }`}
            >
              Inventory (2x2)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('crafting')}
              className={`px-3 py-1.5 text-xs font-bold cursor-pointer ${
                activeTab === 'crafting' ? 'mc-btn-primary' : 'mc-btn'
              }`}
            >
              Crafting Table (3x3)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('furnace')}
              className={`px-3 py-1.5 text-xs font-bold cursor-pointer ${
                activeTab === 'furnace' ? 'mc-btn-primary' : 'mc-btn'
              }`}
            >
              Furnace
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteMode(false);
                setActiveTab('creative');
              }}
              className={`px-3 py-1.5 text-xs font-bold cursor-pointer flex items-center gap-1 ${
                activeTab === 'creative' ? 'mc-btn-primary' : 'mc-btn'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Items</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {hoverName && (
              <span className="text-xs font-bold text-stone-900 bg-white/60 px-2 py-0.5 border border-stone-500">
                {hoverName}
              </span>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="mc-btn p-1.5 cursor-pointer"
              title="Close (E)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Left: Recipe Book or Creative Palette */}
          <div className="md:col-span-5 bg-[#a8a8a8] border-2 border-[#555555] p-3">
            {activeTab === 'creative' ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-stone-900">
                    All Blocks & Items ({CREATIVE_CATALOG.length})
                  </span>
                  <input
                    type="text"
                    value={creativeSearch}
                    onChange={(e) => setCreativeSearch(e.target.value)}
                    placeholder="Search..."
                    className="w-28 px-2 py-0.5 text-xs bg-[#222] text-stone-100 border border-stone-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div
                  className={`grid grid-cols-6 gap-1 max-h-48 sm:max-h-60 pr-1 ${
                    dragVisual ? 'overflow-hidden touch-none' : 'overflow-y-auto'
                  }`}
                >
                  {CREATIVE_CATALOG.filter((id) => {
                    if (!creativeSearch.trim()) return true;
                    const def = getItemDef(id);
                    return (def?.name ?? String(id)).toLowerCase().includes(creativeSearch.trim().toLowerCase());
                  }).map((id) => {
                    const def = getItemDef(id);
                    const icon = itemIcons[String(id)];
                    const isCreSource = dragVisual?.sourceKey === `creative:${String(id)}`;
                    const isSelected = selectedCatalogId === id;
                    return (
                      <button
                        key={String(id)}
                        type="button"
                        onPointerDown={(e) => handleCreativePointerDown(id, e)}
                        onContextMenu={(e) => e.preventDefault()}
                        onMouseEnter={() => setHoverName(def?.name ?? null)}
                        onMouseLeave={() => setHoverName(null)}
                        className={`mc-slot w-full aspect-square max-w-[44px] flex items-center justify-center cursor-pointer select-none ${
                          isCreSource
                            ? 'ring-2 ring-amber-300 opacity-50'
                            : isSelected
                            ? 'ring-2 ring-emerald-400'
                            : ''
                        }`}
                      >
                        {icon && <img src={icon} alt="" className="w-[72%] h-[72%] pixelated pointer-events-none" />}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Item + Add Action Bar */}
                {(() => {
                  const selDef = getItemDef(selectedCatalogId);
                  const selMax = selDef?.maxStack ?? 64;
                  const selIcon = itemIcons[String(selectedCatalogId)];
                  return (
                    <div className="flex items-center justify-between gap-2 bg-[#7b7b7b] border-2 border-[#373737] p-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        {selIcon && (
                          <img src={selIcon} alt="" className="w-7 h-7 pixelated shrink-0" />
                        )}
                        <span className="text-xs font-bold text-white truncate">
                          {selDef?.name ?? String(selectedCatalogId)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 ml-auto">
                        {selMax > 1 && (
                          <button
                            type="button"
                            onClick={() => addCatalogItem(selectedCatalogId, 1)}
                            className="mc-btn min-h-[36px] px-2.5 py-1 text-xs font-bold cursor-pointer flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>1</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => addCatalogItem(selectedCatalogId, selMax)}
                          className="mc-btn-primary min-h-[36px] px-3 py-1 text-xs font-bold cursor-pointer flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{selMax > 1 ? `Add (${selMax})` : 'Add'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : activeTab === 'furnace' ? (
              <div className="flex flex-col gap-2 text-xs text-stone-900">
                <div className="font-bold">Smelting Guide</div>
                <div className="space-y-1.5">
                  <div>Copper / Iron / Gold Ore = Ingots</div>
                  <div>Sand + Fuel = Glass</div>
                  <div>Cobblestone → Stone → Smooth Stone</div>
                  <div>Clay → Terracotta · Clay Ball → Brick</div>
                  <div>Netherrack + Fuel = Nether Bricks</div>
                  <div>Raw Porkchop + Fuel = Cooked Porkchop</div>
                  <div>Any Log + Fuel = Charcoal / Coal</div>
                </div>
              </div>
            ) : (
              <div>
                <div className="text-xs font-bold text-stone-900 mb-2">
                  Quick-Craft Recipes (Click to Auto-Fill)
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto pr-1">
                  {CRAFTING_RECIPES.filter((r) => r.width <= gridSize && r.height <= gridSize).map((r) => {
                    const icon = itemIcons[String(r.output.id)];
                    const def = getItemDef(r.output.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => quickFillRecipe(r)}
                        className="flex items-center gap-2 p-1.5 bg-[#8b8b8b] hover:bg-[#738a75] border border-[#373737] text-left cursor-pointer"
                      >
                        {icon && <img src={icon} alt="" className="w-6 h-6 pixelated shrink-0" />}
                        <span className="text-[11px] font-semibold text-white truncate">
                          {def?.name ?? r.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Active Workbench + 36-Slot Inventory */}
          <div className="md:col-span-7 flex flex-col gap-4 items-center">
            {activeTab === 'furnace' ? (
              <div className="flex items-center gap-6 py-2">
                <div className="flex flex-col items-center gap-2">
                  {renderSlot(furnaceInput, 'furnace:input')}
                  <div className="w-6 h-6 flex items-center justify-center">
                    <Flame className={`w-5 h-5 ${burnLeft > 0 ? 'text-orange-500' : 'text-stone-600'}`} />
                  </div>
                  {renderSlot(furnaceFuel, 'furnace:fuel')}
                </div>

                <div className="flex flex-col items-center gap-1">
                  <div className="w-16 h-3 bg-stone-700 border border-stone-900 overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.round(smeltProgress * 100)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-stone-800">
                    {burnLeft > 0 ? `Fuel ${Math.ceil(burnLeft)}s` : 'Add Ore & Fuel'}
                  </span>
                </div>

                {renderSlot(furnaceOutput, 'furnace:output')}
              </div>
            ) : activeTab !== 'creative' ? (
              <div className="flex items-center gap-5 py-1">
                <div
                  className="grid gap-1"
                  style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: gridSize * gridSize }).map((_, idx) => {
                    const gx = idx % gridSize;
                    const gy = Math.floor(idx / gridSize);
                    const realIdx = gy * 3 + gx;
                    return renderSlot(craftGrid[realIdx], `craft:${realIdx}`, realIdx);
                  })}
                </div>

                <div className="text-xl font-bold text-stone-800">→</div>

                <div className="p-1 bg-[#757575] border-2 border-[#3a3a3a]">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleTakeCraftOutput();
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    className="mc-slot relative w-[clamp(30px,8.8vw,44px)] h-[clamp(30px,8.8vw,44px)] flex items-center justify-center cursor-pointer touch-none select-none"
                  >
                    {matchedRecipe && itemIcons[String(matchedRecipe.output.id)] && (
                      <img
                        src={itemIcons[String(matchedRecipe.output.id)]}
                        alt=""
                        className="w-[clamp(22px,6.4vw,32px)] h-[clamp(22px,6.4vw,32px)] pixelated pointer-events-none"
                      />
                    )}
                    {matchedRecipe && matchedRecipe.output.count > 1 && (
                      <span
                        className="absolute bottom-0 right-0.5 text-[10px] sm:text-[11px] font-bold text-white font-mono-tabular pointer-events-none"
                        style={{ textShadow: '1px 1px 0 #000' }}
                      >
                        {matchedRecipe.output.count}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Main 27 Inventory Slots */}
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-9 gap-1">
                {Array.from({ length: 27 }).map((_, i) =>
                  renderSlot(inventory[9 + i], `inv:${9 + i}`, 9 + i)
                )}
              </div>

              {/* 9 Hotbar Slots */}
              <div className="grid grid-cols-9 gap-1 pt-1 border-t border-stone-500/40">
                {Array.from({ length: 9 }).map((_, i) =>
                  renderSlot(inventory[i], `inv:${i}`, i)
                )}
              </div>

              {/* Mobile & Desktop Add / Delete Actions Row */}
              <div className="flex items-center justify-between gap-2 pt-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    if (activeTab === 'creative') {
                      addCatalogItem(selectedCatalogId);
                    } else {
                      soundEngine.playClick();
                      setDeleteMode(false);
                      setActiveTab('creative');
                    }
                  }}
                  className="mc-btn-primary min-h-[40px] px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {activeTab === 'creative'
                      ? `Add ${getItemDef(selectedCatalogId)?.name ?? 'Item'}`
                      : 'Add Items'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    if (cursor) {
                      setCursor(null);
                      showStatus('Deleted held item');
                    } else {
                      setDeleteMode((d) => !d);
                    }
                  }}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    deleteMode ? 'bg-red-700 text-white border-2 border-red-300' : 'mc-btn'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {cursor
                      ? 'Delete Held Item'
                      : deleteMode
                      ? 'Delete Mode ON (Tap Item)'
                      : 'Delete Items'}
                  </span>
                </button>

                <button
                  type="button"
                  data-drop-slot="trash"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (cursor) {
                      soundEngine.playClick();
                      setCursor(null);
                      showStatus('Deleted held item');
                    } else {
                      setDeleteMode((d) => !d);
                    }
                  }}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer border-2 transition-transform ${
                    hoverDropKey === 'trash'
                      ? 'bg-red-600 border-white text-white scale-105'
                      : 'bg-[#5c2c2c] border-[#2a1212] text-red-100 hover:bg-[#753535]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Trash (Drop Here)</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Held stack / instant action feedback bar */}
        {cursor ? (
          <div className="flex items-center justify-between gap-2 text-xs bg-[#2c2c2c] text-white px-3 py-1.5 border border-stone-700 flex-wrap">
            <div className="flex items-center gap-2">
              <img src={itemIcons[String(cursor.id)]} alt="" className="w-5 h-5 pixelated" />
              <span>Holding: {getItemDef(cursor.id)?.name} × {cursor.count}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-stone-300 text-[11px]">Tap any slot to drop</span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setCursor(null);
                  showStatus('Deleted held item');
                }}
                className="px-2.5 py-1 bg-red-700 hover:bg-red-600 text-white text-xs font-bold border border-red-400 cursor-pointer flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-stone-800 text-center font-medium">
            {actionStatus ? (
              <span className="text-emerald-900 font-bold">{actionStatus}</span>
            ) : deleteMode ? (
              <span className="text-red-800 font-bold">Delete Mode active — tap any slot to delete its item</span>
            ) : (
              'Tap any block to select & add, or use the + Add button · Drag slots or tap Delete Items to remove'
            )}
          </div>
        )}
      </div>

      {/* Floating Drag Ghost / Cursor Stack */}
      {(dragVisual || (cursor && cursorPointerPos)) && (() => {
        const active = dragVisual
          ? { item: dragVisual.item, x: dragVisual.x, y: dragVisual.y }
          : { item: cursor!, x: cursorPointerPos!.x, y: cursorPointerPos!.y };
        const icon = itemIcons[String(active.item.id)];
        if (!icon) return null;
        return (
          <div
            className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
            style={{ left: active.x, top: active.y }}
          >
            <div className="relative w-11 h-11 flex items-center justify-center drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]">
              <img src={icon} alt="" className="w-9 h-9 pixelated" />
              {active.item.count > 1 && (
                <span
                  className="absolute bottom-0 right-0 text-xs font-bold text-white font-mono-tabular"
                  style={{ textShadow: '1px 1px 0 #000' }}
                >
                  {active.item.count}
                </span>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
