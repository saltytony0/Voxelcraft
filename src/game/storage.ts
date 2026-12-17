import { BlockId, ItemStack } from './blocks';
import { WorldType } from './world';

export type GameMode = 'survival' | 'creative';

export interface SavedWorldMeta {
  id: string;
  name: string;
  seed: string;
  worldType: WorldType;
  mode: GameMode;
  updatedAt: number;
}

export interface SavedWorldData extends SavedWorldMeta {
  playerPos: [number, number, number];
  playerYaw: number;
  playerPitch: number;
  health: number;
  hunger: number;
  timeOfDay: number;
  inventory: (ItemStack | null)[];
  modifications: Record<string, BlockId>;
}

const INDEX_KEY = 'voxelcraft_worlds_index_v1';
const WORLD_PREFIX = 'voxelcraft_world_v1_';

export function createStarterInventory(mode: GameMode): (ItemStack | null)[] {
  const slots: (ItemStack | null)[] = Array(36).fill(null);
  if (mode === 'creative') {
    slots[0] = { id: BlockId.Grass, count: 64 };
    slots[1] = { id: BlockId.Stone, count: 64 };
    slots[2] = { id: BlockId.OakPlanks, count: 64 };
    slots[3] = { id: BlockId.OakLog, count: 64 };
    slots[4] = { id: BlockId.Glass, count: 64 };
    slots[5] = { id: BlockId.Brick, count: 64 };
    slots[6] = { id: BlockId.Glowstone, count: 64 };
    slots[7] = { id: BlockId.TNT, count: 64 };
    slots[8] = { id: 'diamond_pickaxe', count: 1 };
  } else {
    slots[0] = { id: 'wood_pickaxe', count: 1 };
    slots[1] = { id: 'wood_axe', count: 1 };
    slots[2] = { id: 'wood_sword', count: 1 };
    slots[3] = { id: BlockId.Torch, count: 8 };
    slots[4] = { id: 'bread', count: 4 };
    slots[5] = { id: BlockId.OakPlanks, count: 16 };
  }
  return slots;
}

export function listSavedWorlds(): SavedWorldMeta[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedWorldMeta[];
    return Array.isArray(parsed) ? parsed.sort((a, b) => b.updatedAt - a.updatedAt) : [];
  } catch {
    return [];
  }
}

export function loadSavedWorld(id: string): SavedWorldData | null {
  try {
    const raw = localStorage.getItem(WORLD_PREFIX + id);
    if (!raw) return null;
    return JSON.parse(raw) as SavedWorldData;
  } catch {
    return null;
  }
}

export function saveWorldData(data: SavedWorldData): void {
  try {
    localStorage.setItem(WORLD_PREFIX + data.id, JSON.stringify(data));
    const list = listSavedWorlds().filter((w) => w.id !== data.id);
    const meta: SavedWorldMeta = {
      id: data.id,
      name: data.name,
      seed: data.seed,
      worldType: data.worldType,
      mode: data.mode,
      updatedAt: data.updatedAt,
    };
    list.unshift(meta);
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function deleteSavedWorld(id: string): void {
  try {
    localStorage.removeItem(WORLD_PREFIX + id);
    const list = listSavedWorlds().filter((w) => w.id !== id);
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
  } catch {
    // Ignore
  }
}
