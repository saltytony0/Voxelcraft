import { BlockId, ItemId } from './blocks';

export interface CraftingRecipe {
  id: string;
  name: string;
  width: number;  // 1..3
  height: number; // 1..3
  pattern: (ItemId | null)[]; // length = width * height
  shapeless?: boolean;
  output: { id: ItemId; count: number };
}

export interface SmeltingRecipe {
  input: ItemId;
  output: { id: ItemId; count: number };
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'oak_planks',
    name: 'Oak Planks',
    width: 1,
    height: 1,
    pattern: [BlockId.OakLog],
    shapeless: true,
    output: { id: BlockId.OakPlanks, count: 4 },
  },
  {
    id: 'birch_planks',
    name: 'Birch Planks',
    width: 1,
    height: 1,
    pattern: [BlockId.BirchLog],
    shapeless: true,
    output: { id: BlockId.BirchPlanks, count: 4 },
  },
  {
    id: 'spruce_planks',
    name: 'Spruce Planks',
    width: 1,
    height: 1,
    pattern: [BlockId.SpruceLog],
    shapeless: true,
    output: { id: BlockId.SprucePlanks, count: 4 },
  },
  {
    id: 'jungle_planks',
    name: 'Jungle Planks',
    width: 1,
    height: 1,
    pattern: [BlockId.JungleLog],
    shapeless: true,
    output: { id: BlockId.JunglePlanks, count: 4 },
  },
  {
    id: 'sticks_oak',
    name: 'Sticks',
    width: 1,
    height: 2,
    pattern: [BlockId.OakPlanks, BlockId.OakPlanks],
    output: { id: 'stick', count: 4 },
  },
  {
    id: 'sticks_birch',
    name: 'Sticks',
    width: 1,
    height: 2,
    pattern: [BlockId.BirchPlanks, BlockId.BirchPlanks],
    output: { id: 'stick', count: 4 },
  },
  {
    id: 'sticks_spruce',
    name: 'Sticks',
    width: 1,
    height: 2,
    pattern: [BlockId.SprucePlanks, BlockId.SprucePlanks],
    output: { id: 'stick', count: 4 },
  },
  {
    id: 'sticks_jungle',
    name: 'Sticks',
    width: 1,
    height: 2,
    pattern: [BlockId.JunglePlanks, BlockId.JunglePlanks],
    output: { id: 'stick', count: 4 },
  },
  {
    id: 'crafting_table',
    name: 'Crafting Table',
    width: 2,
    height: 2,
    pattern: [BlockId.OakPlanks, BlockId.OakPlanks, BlockId.OakPlanks, BlockId.OakPlanks],
    output: { id: BlockId.CraftingTable, count: 1 },
  },
  {
    id: 'crafting_table_birch',
    name: 'Crafting Table',
    width: 2,
    height: 2,
    pattern: [BlockId.BirchPlanks, BlockId.BirchPlanks, BlockId.BirchPlanks, BlockId.BirchPlanks],
    output: { id: BlockId.CraftingTable, count: 1 },
  },
  {
    id: 'torch',
    name: 'Lantern Block',
    width: 1,
    height: 2,
    pattern: ['coal', 'stick'],
    output: { id: BlockId.Torch, count: 4 },
  },
  {
    id: 'furnace',
    name: 'Furnace',
    width: 3,
    height: 3,
    pattern: [
      BlockId.Cobblestone, BlockId.Cobblestone, BlockId.Cobblestone,
      BlockId.Cobblestone, null, BlockId.Cobblestone,
      BlockId.Cobblestone, BlockId.Cobblestone, BlockId.Cobblestone,
    ],
    output: { id: BlockId.Furnace, count: 1 },
  },
  {
    id: 'chest',
    name: 'Chest',
    width: 3,
    height: 3,
    pattern: [
      BlockId.OakPlanks, BlockId.OakPlanks, BlockId.OakPlanks,
      BlockId.OakPlanks, null, BlockId.OakPlanks,
      BlockId.OakPlanks, BlockId.OakPlanks, BlockId.OakPlanks,
    ],
    output: { id: BlockId.Chest, count: 1 },
  },
  {
    id: 'sandstone',
    name: 'Sandstone',
    width: 2,
    height: 2,
    pattern: [BlockId.Sand, BlockId.Sand, BlockId.Sand, BlockId.Sand],
    output: { id: BlockId.Sandstone, count: 1 },
  },
  {
    id: 'stone_bricks',
    name: 'Stone Bricks',
    width: 2,
    height: 2,
    pattern: [BlockId.Stone, BlockId.Stone, BlockId.Stone, BlockId.Stone],
    output: { id: BlockId.StoneBricks, count: 4 },
  },
  {
    id: 'chiseled_stone_bricks',
    name: 'Chiseled Stone Bricks',
    width: 1,
    height: 2,
    pattern: [BlockId.StoneBricks, BlockId.StoneBricks],
    output: { id: BlockId.ChiseledStoneBricks, count: 2 },
  },
  {
    id: 'bricks_block',
    name: 'Bricks',
    width: 2,
    height: 2,
    pattern: ['brick_item', 'brick_item', 'brick_item', 'brick_item'],
    output: { id: BlockId.Brick, count: 1 },
  },
  {
    id: 'quartz_block',
    name: 'Block of Quartz',
    width: 2,
    height: 2,
    pattern: ['quartz', 'quartz', 'quartz', 'quartz'],
    output: { id: BlockId.QuartzBlock, count: 1 },
  },
  {
    id: 'glowstone_block',
    name: 'Glowstone',
    width: 2,
    height: 2,
    pattern: ['glowstone_dust', 'glowstone_dust', 'glowstone_dust', 'glowstone_dust'],
    output: { id: BlockId.Glowstone, count: 1 },
  },
  {
    id: 'redstone_lamp',
    name: 'Redstone Lamp',
    width: 3,
    height: 3,
    pattern: [
      null, 'redstone', null,
      'redstone', BlockId.Glowstone, 'redstone',
      null, 'redstone', null,
    ],
    output: { id: BlockId.RedstoneLamp, count: 1 },
  },
  {
    id: 'jack_o_lantern',
    name: "Jack o'Lantern",
    width: 1,
    height: 2,
    pattern: [BlockId.Pumpkin, BlockId.Torch],
    output: { id: BlockId.JackOLantern, count: 1 },
  },
  {
    id: 'jukebox',
    name: 'Jukebox',
    width: 3,
    height: 3,
    pattern: [
      BlockId.OakPlanks, BlockId.OakPlanks, BlockId.OakPlanks,
      BlockId.OakPlanks, 'diamond', BlockId.OakPlanks,
      BlockId.OakPlanks, BlockId.OakPlanks, BlockId.OakPlanks,
    ],
    output: { id: BlockId.Jukebox, count: 1 },
  },
  {
    id: 'anvil',
    name: 'Anvil',
    width: 3,
    height: 3,
    pattern: [
      BlockId.IronBlock, BlockId.IronBlock, BlockId.IronBlock,
      null, 'iron_ingot', null,
      'iron_ingot', 'iron_ingot', 'iron_ingot',
    ],
    output: { id: BlockId.Anvil, count: 1 },
  },
  {
    id: 'enchanting_table',
    name: 'Enchanting Table',
    width: 3,
    height: 3,
    pattern: [
      null, 'book', null,
      'diamond', BlockId.Obsidian, 'diamond',
      BlockId.Obsidian, BlockId.Obsidian, BlockId.Obsidian,
    ],
    output: { id: BlockId.EnchantingTable, count: 1 },
  },
  {
    id: 'paper',
    name: 'Paper',
    width: 3,
    height: 1,
    pattern: [BlockId.Sugarcane, BlockId.Sugarcane, BlockId.Sugarcane],
    output: { id: 'paper', count: 3 },
  },
  {
    id: 'sugar',
    name: 'Sugar',
    width: 1,
    height: 1,
    pattern: [BlockId.Sugarcane],
    shapeless: true,
    output: { id: 'sugar', count: 1 },
  },
  {
    id: 'book',
    name: 'Book',
    width: 2,
    height: 2,
    pattern: ['paper', 'paper', 'paper', 'leather'],
    shapeless: true,
    output: { id: 'book', count: 1 },
  },
  {
    id: 'bookshelf',
    name: 'Bookshelf',
    width: 3,
    height: 3,
    pattern: [
      BlockId.OakPlanks, BlockId.OakPlanks, BlockId.OakPlanks,
      'book', 'book', 'book',
      BlockId.OakPlanks, BlockId.OakPlanks, BlockId.OakPlanks,
    ],
    output: { id: BlockId.Bookshelf, count: 1 },
  },
  {
    id: 'bread',
    name: 'Bread',
    width: 3,
    height: 1,
    pattern: ['wheat', 'wheat', 'wheat'],
    output: { id: 'bread', count: 1 },
  },
  {
    id: 'hay_bale',
    name: 'Hay Bale',
    width: 3,
    height: 3,
    pattern: Array(9).fill('wheat'),
    output: { id: BlockId.HayBale, count: 1 },
  },
  {
    id: 'golden_apple',
    name: 'Golden Apple',
    width: 3,
    height: 3,
    pattern: [
      'gold_ingot', 'gold_ingot', 'gold_ingot',
      'gold_ingot', 'apple', 'gold_ingot',
      'gold_ingot', 'gold_ingot', 'gold_ingot',
    ],
    output: { id: 'golden_apple', count: 1 },
  },
  {
    id: 'pumpkin_pie',
    name: 'Pumpkin Pie',
    width: 2,
    height: 1,
    pattern: [BlockId.Pumpkin, 'sugar'],
    shapeless: true,
    output: { id: 'pumpkin_pie', count: 1 },
  },
  {
    id: 'shears',
    name: 'Shears',
    width: 2,
    height: 2,
    pattern: [null, 'iron_ingot', 'iron_ingot', null],
    output: { id: 'shears', count: 1 },
  },
  {
    id: 'red_wool',
    name: 'Red Wool',
    width: 2,
    height: 1,
    pattern: [BlockId.Wool, BlockId.Poppy],
    shapeless: true,
    output: { id: BlockId.RedWool, count: 1 },
  },
  {
    id: 'yellow_wool',
    name: 'Yellow Wool',
    width: 2,
    height: 1,
    pattern: [BlockId.Wool, BlockId.Dandelion],
    shapeless: true,
    output: { id: BlockId.YellowWool, count: 1 },
  },
  {
    id: 'blue_wool',
    name: 'Blue Wool',
    width: 2,
    height: 1,
    pattern: [BlockId.Wool, 'lapis_lazuli'],
    shapeless: true,
    output: { id: BlockId.BlueWool, count: 1 },
  },
  {
    id: 'black_wool',
    name: 'Black Wool',
    width: 2,
    height: 1,
    pattern: [BlockId.Wool, 'coal'],
    shapeless: true,
    output: { id: BlockId.BlackWool, count: 1 },
  },
  {
    id: 'tnt',
    name: 'TNT',
    width: 3,
    height: 3,
    pattern: [
      'coal', BlockId.Sand, 'coal',
      BlockId.Sand, 'coal', BlockId.Sand,
      'coal', BlockId.Sand, 'coal',
    ],
    output: { id: BlockId.TNT, count: 1 },
  },
  {
    id: 'copper_block',
    name: 'Block of Copper',
    width: 3,
    height: 3,
    pattern: Array(9).fill('copper_ingot'),
    output: { id: BlockId.CopperBlock, count: 1 },
  },
  {
    id: 'iron_block',
    name: 'Block of Iron',
    width: 3,
    height: 3,
    pattern: Array(9).fill('iron_ingot'),
    output: { id: BlockId.IronBlock, count: 1 },
  },
  {
    id: 'gold_block',
    name: 'Block of Gold',
    width: 3,
    height: 3,
    pattern: Array(9).fill('gold_ingot'),
    output: { id: BlockId.GoldBlock, count: 1 },
  },
  {
    id: 'lapis_block',
    name: 'Lapis Lazuli Block',
    width: 3,
    height: 3,
    pattern: Array(9).fill('lapis_lazuli'),
    output: { id: BlockId.LapisBlock, count: 1 },
  },
  {
    id: 'redstone_block',
    name: 'Block of Redstone',
    width: 3,
    height: 3,
    pattern: Array(9).fill('redstone'),
    output: { id: BlockId.RedstoneBlock, count: 1 },
  },
  {
    id: 'diamond_block',
    name: 'Block of Diamond',
    width: 3,
    height: 3,
    pattern: Array(9).fill('diamond'),
    output: { id: BlockId.DiamondBlock, count: 1 },
  },
  {
    id: 'emerald_block',
    name: 'Block of Emerald',
    width: 3,
    height: 3,
    pattern: Array(9).fill('emerald'),
    output: { id: BlockId.EmeraldBlock, count: 1 },
  },
  {
    id: 'netherite_block',
    name: 'Block of Netherite',
    width: 3,
    height: 3,
    pattern: Array(9).fill('netherite_ingot'),
    output: { id: BlockId.NetheriteBlock, count: 1 },
  },
  // Tools helper generator
  ...(['wood', 'stone', 'iron', 'gold', 'diamond', 'netherite'] as const).flatMap((tier) => {
    const mat: ItemId =
      tier === 'wood'
        ? BlockId.OakPlanks
        : tier === 'stone'
          ? BlockId.Cobblestone
          : tier === 'iron'
            ? 'iron_ingot'
            : tier === 'gold'
              ? 'gold_ingot'
              : tier === 'diamond'
                ? 'diamond'
                : 'netherite_ingot';
    const base: CraftingRecipe[] = [
      {
        id: `${tier}_pickaxe`,
        name: `${tier} Pickaxe`,
        width: 3,
        height: 3,
        pattern: [mat, mat, mat, null, 'stick', null, null, 'stick', null],
        output: { id: `${tier}_pickaxe` as ItemId, count: 1 },
      },
      {
        id: `${tier}_axe`,
        name: `${tier} Axe`,
        width: 2,
        height: 3,
        pattern: [mat, mat, mat, 'stick', null, 'stick'],
        output: { id: `${tier}_axe` as ItemId, count: 1 },
      },
      {
        id: `${tier}_shovel`,
        name: `${tier} Shovel`,
        width: 1,
        height: 3,
        pattern: [mat, 'stick', 'stick'],
        output: { id: `${tier}_shovel` as ItemId, count: 1 },
      },
      {
        id: `${tier}_sword`,
        name: `${tier} Sword`,
        width: 1,
        height: 3,
        pattern: [mat, mat, 'stick'],
        output: { id: `${tier}_sword` as ItemId, count: 1 },
      },
    ];
    if (tier === 'wood' || tier === 'stone' || tier === 'iron' || tier === 'diamond') {
      base.push({
        id: `${tier}_hoe`,
        name: `${tier} Hoe`,
        width: 2,
        height: 3,
        pattern: [mat, mat, null, 'stick', null, 'stick'],
        output: { id: `${tier}_hoe` as ItemId, count: 1 },
      });
    }
    return base;
  }),
];

export const SMELTING_RECIPES: SmeltingRecipe[] = [
  { input: BlockId.CopperOre, output: { id: 'copper_ingot', count: 1 } },
  { input: BlockId.IronOre, output: { id: 'iron_ingot', count: 1 } },
  { input: BlockId.GoldOre, output: { id: 'gold_ingot', count: 1 } },
  { input: BlockId.Sand, output: { id: BlockId.Glass, count: 1 } },
  { input: BlockId.Cobblestone, output: { id: BlockId.Stone, count: 1 } },
  { input: BlockId.Stone, output: { id: BlockId.SmoothStone, count: 1 } },
  { input: BlockId.Clay, output: { id: BlockId.Terracotta, count: 1 } },
  { input: 'clay_ball', output: { id: 'brick_item', count: 1 } },
  { input: BlockId.Netherrack, output: { id: BlockId.NetherBricks, count: 1 } },
  { input: 'raw_pork', output: { id: 'cooked_pork', count: 1 } },
  { input: BlockId.OakLog, output: { id: 'coal', count: 1 } },
  { input: BlockId.BirchLog, output: { id: 'coal', count: 1 } },
  { input: BlockId.SpruceLog, output: { id: 'coal', count: 1 } },
  { input: BlockId.JungleLog, output: { id: 'coal', count: 1 } },
  { input: BlockId.Dirt, output: { id: BlockId.Brick, count: 1 } },
];

export function matchCraftingGrid(
  grid: (ItemId | null)[],
  gridSize: 2 | 3
): CraftingRecipe | null {
  // Trim bounding box of non-null slots
  let minX: number = gridSize;
  let minY: number = gridSize;
  let maxX = -1;
  let maxY = -1;
  const nonNullItems: ItemId[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const val = grid[y * gridSize + x];
      if (val !== null) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        nonNullItems.push(val);
      }
    }
  }
  if (nonNullItems.length === 0) return null;

  const w = maxX - minX + 1;
  const h = maxY - minY + 1;

  for (const recipe of CRAFTING_RECIPES) {
    if (recipe.shapeless) {
      const req = recipe.pattern.filter((p): p is ItemId => p !== null);
      if (req.length !== nonNullItems.length) continue;
      const copy = [...nonNullItems];
      let ok = true;
      for (const r of req) {
        const idx = copy.indexOf(r);
        if (idx === -1) {
          ok = false;
          break;
        }
        copy.splice(idx, 1);
      }
      if (ok) return recipe;
    } else {
      if (recipe.width !== w || recipe.height !== h) continue;
      let match = true;
      for (let ry = 0; ry < h; ry++) {
        for (let rx = 0; rx < w; rx++) {
          const gVal = grid[(minY + ry) * gridSize + (minX + rx)];
          const rVal = recipe.pattern[ry * w + rx];
          if (gVal !== rVal) {
            match = false;
            break;
          }
        }
        if (!match) break;
      }
      if (match) return recipe;
    }
  }
  return null;
}

export function findSmeltingRecipe(input: ItemId | null): SmeltingRecipe | null {
  if (input === null) return null;
  return SMELTING_RECIPES.find((r) => r.input === input) ?? null;
}
