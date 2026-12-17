import * as THREE from 'three';
import { BlockId, BLOCKS, ItemId, ITEMS } from './blocks';

const TILE_SIZE = 16;
const TILE_PAD = 8;
const CELL_SIZE = TILE_SIZE + TILE_PAD * 2; // 32px cell with 8px border padding on all sides
const GRID_COLS = 16;
const ATLAS_SIZE = CELL_SIZE * GRID_COLS; // 512x512

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawTileNoise(
  ctx: CanvasRenderingContext2D,
  col: number,
  row: number,
  baseColors: string[],
  seed: number,
  alpha = 1
) {
  const rand = seededRand(seed);
  const ox = col * CELL_SIZE + TILE_PAD;
  const oy = row * CELL_SIZE + TILE_PAD;
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const c = baseColors[Math.floor(rand() * baseColors.length)];
      ctx.globalAlpha = alpha;
      ctx.fillStyle = c;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
  ctx.globalAlpha = 1;
}

function px(ctx: CanvasRenderingContext2D, col: number, row: number, x: number, y: number, color: string, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(col * CELL_SIZE + TILE_PAD + x, row * CELL_SIZE + TILE_PAD + y, w, h);
}

export interface TextureBundle {
  atlasTexture: THREE.CanvasTexture;
  crackTextures: THREE.CanvasTexture[];
  itemIcons: Record<string, string>;
  blockPaletteColors: Record<number, number[]>;
  dispose: () => void;
}

export function buildProceduralTextures(maxAnisotropy = 4): TextureBundle {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // [0,0] Grass Top (softer harmonious greens to reduce visual noise)
  drawTileNoise(ctx, 0, 0, ['#5f9e3b', '#66a641', '#589436', '#6bad45', '#5d9b39'], 101);
  // [1,0] Grass Side
  drawTileNoise(ctx, 1, 0, ['#79553a', '#725037', '#805b3f', '#6d4c34'], 102);
  for (let x = 0; x < 16; x++) {
    const drop = 3 + ((x * 7 + 3) % 3);
    for (let y = 0; y < drop; y++) {
      px(ctx, 1, 0, x, y, (x + y) % 3 === 0 ? '#5f9e3b' : (x + y) % 2 === 0 ? '#66a641' : '#589436');
    }
  }
  // [2,0] Dirt
  drawTileNoise(ctx, 2, 0, ['#79553a', '#735037', '#805b3f', '#6e4d35', '#835e42'], 103);
  // [3,0] Stone
  drawTileNoise(ctx, 3, 0, ['#7d7d7d', '#838383', '#777777', '#878787', '#747474'], 104);
  // [4,0] Cobblestone
  drawTileNoise(ctx, 4, 0, ['#747474', '#7e7e7e', '#6c6c6c', '#858585'], 105);
  for (let y = 0; y < 16; y += 4) {
    px(ctx, 4, 0, 0, y, '#555555', 16, 1);
    px(ctx, 4, 0, (y * 3) % 12, y, '#555555', 1, 4);
    px(ctx, 4, 0, (y * 3 + 7) % 14, y, '#555555', 1, 4);
  }
  // [5,0] Bedrock
  drawTileNoise(ctx, 5, 0, ['#2f2f2f', '#3d3d3d', '#242424', '#494949'], 106);
  // [6,0] Sand
  drawTileNoise(ctx, 6, 0, ['#dfd39c', '#d8cb92', '#e4d9a4', '#d4c68c'], 107);
  // [7,0] Sandstone Top
  drawTileNoise(ctx, 7, 0, ['#d9c98c', '#cebe7f', '#e2d498'], 108);
  // [8,0] Sandstone Side
  drawTileNoise(ctx, 8, 0, ['#d9c98c', '#cebe7f', '#e2d498'], 109);
  px(ctx, 8, 0, 0, 3, '#bfa968', 16, 1);
  px(ctx, 8, 0, 0, 10, '#bfa968', 16, 1);
  // [9,0] Gravel
  drawTileNoise(ctx, 9, 0, ['#7d7978', '#8d8887', '#6a6665', '#9c9694'], 110);
  // [10,0] Oak Log Top
  drawTileNoise(ctx, 10, 0, ['#b68f58', '#a37e4b', '#c69e64'], 111);
  px(ctx, 10, 0, 0, 0, '#5a4328', 16, 1);
  px(ctx, 10, 0, 0, 15, '#5a4328', 16, 1);
  px(ctx, 10, 0, 0, 0, '#5a4328', 1, 16);
  px(ctx, 10, 0, 15, 0, '#5a4328', 1, 16);
  px(ctx, 10, 0, 3, 3, '#88673a', 10, 1);
  px(ctx, 10, 0, 3, 12, '#88673a', 10, 1);
  px(ctx, 10, 0, 3, 3, '#88673a', 1, 10);
  px(ctx, 10, 0, 12, 3, '#88673a', 1, 10);
  // [11,0] Oak Log Side
  drawTileNoise(ctx, 11, 0, ['#674e31', '#5c442a', '#745838', '#4f3a23'], 112);
  for (let x = 1; x < 16; x += 3) {
    px(ctx, 11, 0, x, 1, '#44311d', 1, 14);
  }
  // [12,0] Oak Planks
  drawTileNoise(ctx, 12, 0, ['#b88e56', '#aa814b', '#c3995f'], 113);
  for (let y = 0; y < 16; y += 4) {
    px(ctx, 12, 0, 0, y, '#7e5d33', 16, 1);
  }
  px(ctx, 12, 0, 7, 0, '#7e5d33', 1, 4);
  px(ctx, 12, 0, 13, 4, '#7e5d33', 1, 4);
  px(ctx, 12, 0, 4, 8, '#7e5d33', 1, 4);
  px(ctx, 12, 0, 10, 12, '#7e5d33', 1, 4);

  // [13,0] Oak Leaves (transparent cutouts)
  const leafRand = seededRand(114);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (leafRand() > 0.22) {
        const shades = ['#3e7a28', '#4b8e32', '#2f631d', '#589f3c'];
        px(ctx, 13, 0, x, y, shades[Math.floor(leafRand() * shades.length)]);
      }
    }
  }
  // [14,0] Water
  drawTileNoise(ctx, 14, 0, ['#2b6ed4', '#3379e0', '#2463c4', '#3d86eb'], 115, 0.85);
  px(ctx, 14, 0, 2, 4, '#88bdfc', 5, 1);
  px(ctx, 14, 0, 8, 11, '#88bdfc', 6, 1);

  // [15,0] Glass
  px(ctx, 15, 0, 0, 0, '#a8dce8', 16, 1);
  px(ctx, 15, 0, 0, 15, '#a8dce8', 16, 1);
  px(ctx, 15, 0, 0, 0, '#a8dce8', 1, 16);
  px(ctx, 15, 0, 15, 0, '#a8dce8', 1, 16);
  px(ctx, 15, 0, 3, 3, '#d7f4fa', 2, 1);
  px(ctx, 15, 0, 4, 2, '#d7f4fa', 2, 1);
  px(ctx, 15, 0, 10, 11, '#d7f4fa', 2, 1);

  // Row 1: Ores & Functional Blocks
  const oreCoords: Array<[number, number, string, string, number]> = [
    [0, 1, '#1e1e1e', '#333333', 201], // Coal
    [1, 1, '#d6ad8e', '#b58464', 202], // Iron
    [2, 1, '#f5d238', '#d4a619', 203], // Gold
    [3, 1, '#4ce6e0', '#21b8b2', 204], // Diamond
    [4, 1, '#2ee05a', '#16a83c', 205], // Emerald
  ];
  for (const [c, r, speck1, speck2, seed] of oreCoords) {
    drawTileNoise(ctx, c, r, ['#7d7d7d', '#868686', '#727272', '#6b6b6b'], seed);
    const specks = [
      [3, 3], [4, 4], [10, 2], [11, 3], [6, 8], [7, 9], [12, 10], [13, 11], [2, 12], [4, 13],
    ];
    for (let i = 0; i < specks.length; i++) {
      px(ctx, c, r, specks[i][0], specks[i][1], i % 2 === 0 ? speck1 : speck2, 2, 1);
      px(ctx, c, r, specks[i][0], specks[i][1] + 1, speck2, 1, 1);
    }
  }

  // [5,1] Crafting Table Top
  drawTileNoise(ctx, 5, 1, ['#9c6d3b', '#8c5f31', '#aa7944'], 206);
  px(ctx, 5, 1, 1, 1, '#4f3318', 14, 14);
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      px(ctx, 5, 1, 2 + gx * 4, 2 + gy * 4, '#c7975b', 3, 3);
    }
  }
  // [6,1] Crafting Table Side
  drawTileNoise(ctx, 6, 1, ['#b88e56', '#aa814b', '#966d3b'], 207);
  px(ctx, 6, 1, 0, 0, '#5a3d1e', 16, 2);
  px(ctx, 6, 1, 3, 5, '#4b4b4b', 3, 7);
  px(ctx, 6, 1, 10, 5, '#8a8a8a', 3, 6);

  // [7,1] Furnace Top, [8,1] Furnace Side, [9,1] Furnace Front
  drawTileNoise(ctx, 7, 1, ['#6d6d6d', '#7c7c7c', '#5c5c5c'], 208);
  drawTileNoise(ctx, 8, 1, ['#787878', '#868686', '#676767'], 209);
  px(ctx, 8, 1, 0, 7, '#4c4c4c', 16, 1);
  drawTileNoise(ctx, 9, 1, ['#787878', '#868686', '#676767'], 210);
  px(ctx, 9, 1, 3, 3, '#252525', 10, 4);
  px(ctx, 9, 1, 4, 9, '#252525', 8, 5);
  px(ctx, 9, 1, 5, 11, '#ff7b1c', 6, 3);
  px(ctx, 9, 1, 6, 12, '#ffd242', 4, 2);

  // [10,1] Chest Top, [11,1] Chest Side, [12,1] Chest Front
  drawTileNoise(ctx, 10, 1, ['#a37338', '#8f622c', '#b48244'], 211);
  px(ctx, 10, 1, 0, 0, '#4f3314', 16, 1);
  px(ctx, 10, 1, 0, 15, '#4f3314', 16, 1);
  px(ctx, 10, 1, 0, 0, '#4f3314', 1, 16);
  px(ctx, 10, 1, 15, 0, '#4f3314', 1, 16);

  drawTileNoise(ctx, 11, 1, ['#a37338', '#8f622c', '#b48244'], 212);
  px(ctx, 11, 1, 0, 5, '#4a3014', 16, 1);

  drawTileNoise(ctx, 12, 1, ['#a37338', '#8f622c', '#b48244'], 213);
  px(ctx, 12, 1, 0, 5, '#4a3014', 16, 1);
  px(ctx, 12, 1, 7, 4, '#d9d9d9', 2, 3);

  // [13,1] Brick
  drawTileNoise(ctx, 13, 1, ['#9c4738', '#8a3c2f', '#ab5343'], 214);
  for (let y = 0; y < 16; y += 4) {
    px(ctx, 13, 1, 0, y, '#c4bfb8', 16, 1);
    const offset = (y / 4) % 2 === 0 ? 0 : 4;
    px(ctx, 13, 1, offset, y, '#c4bfb8', 1, 4);
    px(ctx, 13, 1, (offset + 8) % 16, y, '#c4bfb8', 1, 4);
  }

  // [14,1] TNT Top
  drawTileNoise(ctx, 14, 1, ['#c23b2b', '#ab3022', '#cf4838'], 215);
  px(ctx, 14, 1, 4, 4, '#333333', 8, 8);
  // [15,1] TNT Side
  drawTileNoise(ctx, 15, 1, ['#c23b2b', '#ab3022', '#cf4838'], 216);
  px(ctx, 15, 1, 0, 5, '#ece8e1', 16, 6);
  // Tiny TNT letters
  px(ctx, 15, 1, 2, 6, '#1c1c1c', 3, 1);
  px(ctx, 15, 1, 3, 7, '#1c1c1c', 1, 3);
  px(ctx, 15, 1, 6, 6, '#1c1c1c', 1, 4);
  px(ctx, 15, 1, 7, 7, '#1c1c1c', 1, 2);
  px(ctx, 15, 1, 8, 6, '#1c1c1c', 1, 4);
  px(ctx, 15, 1, 10, 6, '#1c1c1c', 3, 1);
  px(ctx, 15, 1, 11, 7, '#1c1c1c', 1, 3);

  // Row 2: Snow, Ice, Cactus, Lantern, Glowstone, Birch, Bookshelf, Obsidian, Metal Blocks, Wool
  // [0,2] Snow
  drawTileNoise(ctx, 0, 2, ['#f2f7fa', '#e5eff5', '#ffffff', '#dce9f0'], 301);
  // [1,2] SnowGrass Side
  drawTileNoise(ctx, 1, 2, ['#79553a', '#6e4d34', '#866043'], 302);
  for (let x = 0; x < 16; x++) {
    const drop = 3 + ((x * 5 + 1) % 3);
    px(ctx, 1, 2, x, 0, '#f2f7fa', 1, drop);
  }
  // [2,2] Ice
  drawTileNoise(ctx, 2, 2, ['#8ec9f5', '#9fd5fc', '#7bbcf0'], 303, 0.85);
  px(ctx, 2, 2, 2, 3, '#dff4ff', 4, 1);
  px(ctx, 2, 2, 9, 10, '#dff4ff', 5, 1);

  // [3,2] Cactus Top, [4,2] Cactus Side
  drawTileNoise(ctx, 3, 2, ['#4a8c32', '#3c7726', '#589c3d'], 304);
  drawTileNoise(ctx, 4, 2, ['#46852f', '#387022', '#529638'], 305);
  for (let x = 2; x < 16; x += 4) {
    px(ctx, 4, 2, x, 0, '#2a5718', 1, 16);
  }
  // [5,2] Lantern Block
  px(ctx, 5, 2, 0, 0, '#30343d', 16, 16);
  px(ctx, 5, 2, 2, 2, '#ffb838', 12, 12);
  px(ctx, 5, 2, 4, 4, '#fff1a6', 8, 8);
  // [6,2] Glowstone
  drawTileNoise(ctx, 6, 2, ['#e8ba4a', '#ffd966', '#c28d29', '#fff09e'], 307);
  // [7,2] Birch Log Side
  drawTileNoise(ctx, 7, 2, ['#e8e5dc', '#dcd8ce', '#f2efe9'], 308);
  px(ctx, 7, 2, 2, 3, '#3b3a36', 4, 1);
  px(ctx, 7, 2, 9, 7, '#3b3a36', 5, 2);
  px(ctx, 7, 2, 4, 12, '#3b3a36', 4, 1);
  // [8,2] Birch Planks
  drawTileNoise(ctx, 8, 2, ['#d8c593', '#ccb884', '#e3d0a0'], 309);
  for (let y = 0; y < 16; y += 4) px(ctx, 8, 2, 0, y, '#a69362', 16, 1);
  // [9,2] Birch Leaves
  const bLeaf = seededRand(310);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (bLeaf() > 0.24) {
        const shades = ['#5c9436', '#6da644', '#4d802a', '#7ab54e'];
        px(ctx, 9, 2, x, y, shades[Math.floor(bLeaf() * shades.length)]);
      }
    }
  }
  // [10,2] Bookshelf Side
  drawTileNoise(ctx, 10, 2, ['#b88e56', '#aa814b'], 311);
  px(ctx, 10, 2, 0, 2, '#2d1e10', 16, 5);
  px(ctx, 10, 2, 0, 9, '#2d1e10', 16, 5);
  const bookColors = ['#a83838', '#386ea8', '#3c8f4c', '#c99c34', '#8543a8'];
  for (let bx = 1; bx < 15; bx += 2) {
    px(ctx, 10, 2, bx, 2, bookColors[bx % bookColors.length], 2, 5);
    px(ctx, 10, 2, bx, 9, bookColors[(bx + 2) % bookColors.length], 2, 5);
  }
  // [11,2] Obsidian
  drawTileNoise(ctx, 11, 2, ['#161021', '#211833', '#0e0a14', '#31234a'], 312);
  // [12,2] Gold Block
  drawTileNoise(ctx, 12, 2, ['#f7d038', '#ffe159', '#e0b024'], 313);
  px(ctx, 12, 2, 0, 0, '#fff099', 16, 1);
  px(ctx, 12, 2, 0, 0, '#fff099', 1, 16);
  px(ctx, 12, 2, 0, 15, '#b88b12', 16, 1);
  px(ctx, 12, 2, 15, 0, '#b88b12', 1, 16);
  // [13,2] Iron Block
  drawTileNoise(ctx, 13, 2, ['#d8d8d8', '#e6e6e6', '#c7c7c7'], 314);
  px(ctx, 13, 2, 0, 0, '#ffffff', 16, 1);
  px(ctx, 13, 2, 0, 0, '#ffffff', 1, 16);
  px(ctx, 13, 2, 0, 15, '#969696', 16, 1);
  px(ctx, 13, 2, 15, 0, '#969696', 1, 16);
  // [14,2] Diamond Block
  drawTileNoise(ctx, 14, 2, ['#5be3dd', '#7df2ed', '#39c7c1'], 315);
  px(ctx, 14, 2, 0, 0, '#b8fffa', 16, 1);
  px(ctx, 14, 2, 0, 0, '#b8fffa', 1, 16);
  px(ctx, 14, 2, 0, 15, '#1f9993', 16, 1);
  px(ctx, 14, 2, 15, 0, '#1f9993', 1, 16);
  // [15,2] Wool
  drawTileNoise(ctx, 15, 2, ['#efefef', '#e3e3e3', '#f7f7f7', '#dadada'], 316);

  // Row 3: Flora, Mossy Cobble, Spruce, Sugarcane
  // [0,3] Tall Grass (alpha-cutout grass blades)
  const grassBlades = [
    [3, 10, 1, 6], [4, 7, 1, 9], [6, 5, 1, 11], [7, 8, 1, 8],
    [9, 4, 1, 12], [10, 9, 1, 7], [12, 6, 1, 10], [13, 11, 1, 5],
  ];
  for (const [bx, by, bw, bh] of grassBlades) {
    px(ctx, 0, 3, bx, by, '#4b8f2b', bw, bh);
    px(ctx, 0, 3, bx, by, '#72bd47', 1, 2);
  }

  // [1,3] Poppy
  px(ctx, 1, 3, 7, 7, '#3f7d24', 2, 9);
  px(ctx, 1, 3, 5, 11, '#4d942c', 2, 2);
  px(ctx, 1, 3, 9, 10, '#4d942c', 2, 2);
  px(ctx, 1, 3, 5, 3, '#d92626', 6, 4);
  px(ctx, 1, 3, 6, 2, '#f03e3e', 4, 2);
  px(ctx, 1, 3, 7, 4, '#241c1c', 2, 2);

  // [2,3] Dandelion
  px(ctx, 2, 3, 7, 8, '#468a28', 2, 8);
  px(ctx, 2, 3, 5, 12, '#57a334', 2, 2);
  px(ctx, 2, 3, 5, 4, '#f5d027', 6, 4);
  px(ctx, 2, 3, 6, 3, '#ffea61', 4, 2);

  // [3,3] Mossy Cobble
  drawTileNoise(ctx, 3, 3, ['#6f756e', '#80827d', '#5c6659', '#4a7a38'], 401);
  for (let y = 0; y < 16; y += 4) {
    px(ctx, 3, 3, 0, y, '#434a41', 16, 1);
    px(ctx, 3, 3, (y * 3 + 4) % 13, y, '#3d702c', 3, 2);
  }

  // [4,3] Spruce Log Side
  drawTileNoise(ctx, 4, 3, ['#3b2817', '#302012', '#47311d'], 402);
  for (let x = 2; x < 16; x += 3) px(ctx, 4, 3, x, 0, '#24170c', 1, 16);

  // [5,3] Spruce Leaves
  const sLeaf = seededRand(403);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (sLeaf() > 0.18) {
        const shades = ['#254a28', '#2e5932', '#1d3b20', '#386b3d'];
        px(ctx, 5, 3, x, y, shades[Math.floor(sLeaf() * shades.length)]);
      }
    }
  }

  // [6,3] Sugarcane
  for (const sx of [3, 7, 11]) {
    px(ctx, 6, 3, sx, 1, '#66b846', 2, 15);
    px(ctx, 6, 3, sx, 5, '#4b9430', 2, 1);
    px(ctx, 6, 3, sx, 11, '#4b9430', 2, 1);
    px(ctx, 6, 3, sx + 1, 2, '#86db63', 1, 3);
  }

  // [7,3] Stone Bricks
  drawTileNoise(ctx, 7, 3, ['#7a7a7a', '#858585', '#6f6f6f'], 405);
  for (let y = 0; y < 16; y += 8) {
    px(ctx, 7, 3, 0, y, '#4a4a4a', 16, 1);
    const ox = y === 0 ? 7 : 0;
    px(ctx, 7, 3, ox, y, '#4a4a4a', 1, 8);
    px(ctx, 7, 3, (ox + 8) % 16, y, '#4a4a4a', 1, 8);
  }

  // [8,3] Chiseled Stone Bricks
  drawTileNoise(ctx, 8, 3, ['#7a7a7a', '#848484', '#707070'], 406);
  px(ctx, 8, 3, 1, 1, '#4f4f4f', 14, 1);
  px(ctx, 8, 3, 1, 14, '#4f4f4f', 14, 1);
  px(ctx, 8, 3, 1, 1, '#4f4f4f', 1, 14);
  px(ctx, 8, 3, 14, 1, '#4f4f4f', 1, 14);
  px(ctx, 8, 3, 4, 4, '#525252', 8, 8);
  px(ctx, 8, 3, 6, 6, '#969696', 4, 4);

  // [9,3] Granite
  drawTileNoise(ctx, 9, 3, ['#996b59', '#a67663', '#875c4b', '#b38674'], 407);
  // [10,3] Diorite
  drawTileNoise(ctx, 10, 3, ['#cfcfcf', '#dedede', '#b8b8b8', '#ececec'], 408);
  // [11,3] Andesite
  drawTileNoise(ctx, 11, 3, ['#858785', '#919491', '#787a78', '#9a9c9a'], 409);
  // [12,3] Deepslate
  drawTileNoise(ctx, 12, 3, ['#494a4f', '#525459', '#3d3e42', '#5b5d63'], 410);
  // [13,3] Terracotta
  drawTileNoise(ctx, 13, 3, ['#965c44', '#8c533c', '#a1654c'], 411);
  // [14,3] Quartz Block
  drawTileNoise(ctx, 14, 3, ['#ede9e1', '#f5f2eb', '#e3ded5'], 412);
  px(ctx, 14, 3, 0, 0, '#d9d2c7', 16, 1);
  px(ctx, 14, 3, 0, 0, '#d9d2c7', 1, 16);
  // [15,3] Smooth Stone
  drawTileNoise(ctx, 15, 3, ['#9e9e9e', '#a6a6a6', '#969696'], 413);
  px(ctx, 15, 3, 1, 1, '#b8b8b8', 14, 1);
  px(ctx, 15, 3, 1, 14, '#7d7d7d', 14, 1);

  // Row 4: Nether, End, Ores, Crops
  // [0,4] Netherrack
  drawTileNoise(ctx, 0, 4, ['#6e2b2b', '#7d3333', '#5c2222', '#8a3d3d'], 501);
  // [1,4] Soul Sand
  drawTileNoise(ctx, 1, 4, ['#523f33', '#47362b', '#5e493b', '#3b2c22'], 502);
  // [2,4] Nether Bricks
  drawTileNoise(ctx, 2, 4, ['#3b1b21', '#452027', '#2e1419'], 503);
  for (let y = 0; y < 16; y += 4) {
    px(ctx, 2, 4, 0, y, '#210e12', 16, 1);
    px(ctx, 2, 4, (y * 2) % 12, y, '#210e12', 1, 4);
  }
  // [3,4] End Stone
  drawTileNoise(ctx, 3, 4, ['#dfe0a4', '#d4d694', '#e8e9b5', '#c7c987'], 504);
  // [4,4] Emerald Block
  drawTileNoise(ctx, 4, 4, ['#2bd65b', '#42eb71', '#1ab846'], 505);
  px(ctx, 4, 4, 0, 0, '#96ffb3', 16, 1);
  px(ctx, 4, 4, 0, 0, '#96ffb3', 1, 16);
  px(ctx, 4, 4, 3, 3, '#179e3d', 10, 10);
  px(ctx, 4, 4, 4, 4, '#5cf788', 8, 8);
  // [5,4] Lapis Ore
  drawTileNoise(ctx, 5, 4, ['#7d7d7d', '#838383', '#757575'], 506);
  for (const [lx, ly] of [[3, 3], [10, 4], [5, 9], [11, 11], [2, 13]]) {
    px(ctx, 5, 4, lx, ly, '#1c42ab', 2, 2);
    px(ctx, 5, 4, lx + 1, ly, '#3665e3', 1, 1);
  }
  // [6,4] Lapis Block
  drawTileNoise(ctx, 6, 4, ['#1b42ad', '#244ec2', '#163691', '#2e5cd6'], 507);
  // [7,4] Redstone Ore
  drawTileNoise(ctx, 7, 4, ['#7d7d7d', '#838383', '#757575'], 508);
  for (const [rx, ry] of [[3, 4], [11, 3], [6, 9], [12, 12], [3, 12]]) {
    px(ctx, 7, 4, rx, ry, '#cf1919', 2, 2);
    px(ctx, 7, 4, rx, ry, '#ff4040', 1, 1);
  }
  // [8,4] Redstone Block
  drawTileNoise(ctx, 8, 4, ['#b81818', '#cf2121', '#9e1111', '#e02b2b'], 509);
  // [9,4] Redstone Lamp
  px(ctx, 9, 4, 0, 0, '#5c3b1e', 16, 16);
  px(ctx, 9, 4, 2, 2, '#f5c04e', 12, 12);
  px(ctx, 9, 4, 4, 4, '#ffe694', 8, 8);
  // [10,4] Jack o'Lantern Front
  drawTileNoise(ctx, 10, 4, ['#d47319', '#c46714', '#e08024'], 510);
  px(ctx, 10, 4, 3, 4, '#ffe259', 3, 3);
  px(ctx, 10, 4, 10, 4, '#ffe259', 3, 3);
  px(ctx, 10, 4, 7, 8, '#ffe259', 2, 2);
  px(ctx, 10, 4, 3, 11, '#ffe259', 10, 2);
  // [11,4] Pumpkin Side
  drawTileNoise(ctx, 11, 4, ['#d47319', '#c46714', '#e08024'], 511);
  for (let x = 2; x < 16; x += 4) px(ctx, 11, 4, x, 0, '#a3510d', 1, 16);
  // [12,4] Pumpkin Top
  drawTileNoise(ctx, 12, 4, ['#d47319', '#c46714'], 512);
  px(ctx, 12, 4, 7, 6, '#5c732e', 2, 4);
  // [13,4] Melon Side
  drawTileNoise(ctx, 13, 4, ['#76b839', '#67a62f'], 513);
  for (let x = 2; x < 16; x += 4) px(ctx, 13, 4, x, 0, '#3e6e1a', 2, 16);
  // [14,4] Melon Top
  drawTileNoise(ctx, 14, 4, ['#76b839', '#67a62f'], 514);
  px(ctx, 14, 4, 7, 7, '#4d8223', 2, 2);
  // [15,4] Hay Bale Side
  drawTileNoise(ctx, 15, 4, ['#ccb03d', '#bfa232', '#d9bd4a'], 515);
  px(ctx, 15, 4, 0, 4, '#9c2d23', 16, 2);
  px(ctx, 15, 4, 0, 11, '#9c2d23', 16, 2);

  // Row 5: Hay Top, Woods, Clay, Ocean, Functional, Wool
  // [0,5] Hay Bale Top
  drawTileNoise(ctx, 0, 5, ['#ccb03d', '#bfa232', '#d9bd4a'], 601);
  // [1,5] Spruce Planks
  drawTileNoise(ctx, 1, 5, ['#6e4d2b', '#614223', '#7a5733'], 602);
  for (let y = 0; y < 16; y += 4) px(ctx, 1, 5, 0, y, '#4a3118', 16, 1);
  // [2,5] Jungle Log Side
  drawTileNoise(ctx, 2, 5, ['#574428', '#4a3920', '#634e2f'], 603);
  for (let y = 2; y < 15; y += 4) px(ctx, 2, 5, 0, y, '#476627', 16, 1);
  // [3,5] Jungle Planks
  drawTileNoise(ctx, 3, 5, ['#a37452', '#946747', '#b0805d'], 604);
  for (let y = 0; y < 16; y += 4) px(ctx, 3, 5, 0, y, '#754e32', 16, 1);
  // [4,5] Clay
  drawTileNoise(ctx, 4, 5, ['#9da4b3', '#9299a8', '#a8afbd'], 605);
  // [5,5] Magma Block
  drawTileNoise(ctx, 5, 5, ['#381c14', '#4d2114', '#ff7b1c', '#d44411'], 606);
  // [6,5] Prismarine
  drawTileNoise(ctx, 6, 5, ['#4c8f83', '#5ba396', '#3d786e', '#6bb8aa'], 607);
  // [7,5] Sea Lantern
  drawTileNoise(ctx, 7, 5, ['#94cfc6', '#b8ebe4'], 608);
  px(ctx, 7, 5, 2, 2, '#ebfffc', 12, 12);
  // [8,5] Sponge
  drawTileNoise(ctx, 8, 5, ['#d1c847', '#bfb637', '#ded659'], 609);
  for (const [sx, sy] of [[3, 3], [10, 4], [5, 10], [11, 12]]) px(ctx, 8, 5, sx, sy, '#8f841d', 2, 2);
  // [9,5] Anvil
  drawTileNoise(ctx, 9, 5, ['#454545', '#525252', '#383838'], 610);
  px(ctx, 9, 5, 0, 0, '#666666', 16, 3);
  // [10,5] Enchanting Table Top
  px(ctx, 10, 5, 0, 0, '#21162e', 16, 16);
  px(ctx, 10, 5, 1, 1, '#9c2424', 14, 14);
  px(ctx, 10, 5, 4, 4, '#4ce6e0', 3, 3);
  px(ctx, 10, 5, 9, 9, '#4ce6e0', 3, 3);
  // [11,5] Enchanting Table Side
  px(ctx, 11, 5, 0, 0, '#1e1429', 16, 16);
  px(ctx, 11, 5, 0, 0, '#a62626', 16, 4);
  px(ctx, 11, 5, 3, 6, '#4ce6e0', 2, 3);
  px(ctx, 11, 5, 11, 6, '#4ce6e0', 2, 3);
  // [12,5] Jukebox Top
  drawTileNoise(ctx, 12, 5, ['#6e462c', '#5e3b24'], 611);
  px(ctx, 12, 5, 5, 7, '#1c1c1c', 6, 2);
  // [13,5] Jukebox Side
  drawTileNoise(ctx, 13, 5, ['#6e462c', '#5e3b24', '#7a5034'], 612);
  // [14,5] Red Wool
  drawTileNoise(ctx, 14, 5, ['#a62924', '#b8322c', '#94211d'], 613);
  // [15,5] Blue Wool
  drawTileNoise(ctx, 15, 5, ['#2e3d94', '#3849ab', '#24327d'], 614);

  // Row 6: Colored Wools, Flora, Amethyst, Copper, Netherite, Crying Obsidian
  // [0,6] Green Wool
  drawTileNoise(ctx, 0, 6, ['#466b22', '#527d29', '#3b5c1c'], 701);
  // [1,6] Yellow Wool
  drawTileNoise(ctx, 1, 6, ['#e3b829', '#f0c737', '#cfa41d'], 702);
  // [2,6] Black Wool
  drawTileNoise(ctx, 2, 6, ['#1c1d21', '#24262b', '#141517'], 703);
  // [3,6] Blue Orchid
  px(ctx, 3, 6, 7, 7, '#428726', 2, 9);
  px(ctx, 3, 6, 5, 3, '#2fb8e6', 6, 5);
  px(ctx, 3, 6, 6, 2, '#6ed8fa', 4, 2);
  // [4,6] Red Mushroom
  px(ctx, 4, 6, 7, 9, '#d9cfc5', 2, 7);
  px(ctx, 4, 6, 4, 5, '#c92828', 8, 5);
  px(ctx, 4, 6, 5, 6, '#ffffff', 2, 1);
  px(ctx, 4, 6, 9, 7, '#ffffff', 2, 1);
  // [5,6] Brown Mushroom
  px(ctx, 5, 6, 7, 9, '#d9cfc5', 2, 7);
  px(ctx, 5, 6, 4, 6, '#8c6543', 8, 4);
  px(ctx, 5, 6, 5, 5, '#9c724d', 6, 2);
  // [6,6] Bamboo
  px(ctx, 6, 6, 7, 0, '#5ea82d', 2, 16);
  px(ctx, 6, 6, 7, 4, '#44821c', 2, 1);
  px(ctx, 6, 6, 7, 10, '#44821c', 2, 1);
  px(ctx, 6, 6, 9, 3, '#6ebf37', 3, 2);
  px(ctx, 6, 6, 4, 8, '#6ebf37', 3, 2);
  // [7,6] Amethyst Block
  drawTileNoise(ctx, 7, 6, ['#8455bd', '#9666cf', '#6e42a3', '#b388eb'], 704);
  // [8,6] Copper Ore
  drawTileNoise(ctx, 8, 6, ['#7d7d7d', '#838383', '#757575'], 705);
  for (const [cx, cy] of [[3, 3], [10, 5], [5, 10], [11, 12]]) {
    px(ctx, 8, 6, cx, cy, '#d97643', 2, 2);
    px(ctx, 8, 6, cx + 1, cy + 1, '#4ba388', 1, 1);
  }
  // [9,6] Copper Block
  drawTileNoise(ctx, 9, 6, ['#c46943', '#d4764e', '#b05935'], 706);
  px(ctx, 9, 6, 0, 0, '#e8966f', 16, 1);
  px(ctx, 9, 6, 0, 0, '#e8966f', 1, 16);
  // [10,6] Netherite Block
  drawTileNoise(ctx, 10, 6, ['#423c3f', '#4d464a', '#363133'], 707);
  px(ctx, 10, 6, 0, 0, '#5e565b', 16, 1);
  px(ctx, 10, 6, 0, 0, '#5e565b', 1, 16);
  // [11,6] Crying Obsidian
  drawTileNoise(ctx, 11, 6, ['#161021', '#211833', '#0e0a14'], 708);
  px(ctx, 11, 6, 3, 4, '#a642f5', 2, 3);
  px(ctx, 11, 6, 10, 9, '#c77dff', 2, 3);
  px(ctx, 11, 6, 6, 12, '#912ee0', 2, 2);

  // Extrude 8px edge padding around every 16x16 tile so mipmaps & anisotropic filtering never bleed or shimmer
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const tx = col * CELL_SIZE + TILE_PAD;
      const ty = row * CELL_SIZE + TILE_PAD;
      const s = TILE_SIZE;
      const p = TILE_PAD;
      ctx.drawImage(canvas, tx, ty, s, 1, tx, ty - p, s, p);
      ctx.drawImage(canvas, tx, ty + s - 1, s, 1, tx, ty + s, s, p);
      ctx.drawImage(canvas, tx, ty, 1, s, tx - p, ty, p, s);
      ctx.drawImage(canvas, tx + s - 1, ty, 1, s, tx + s, ty, p, s);
      ctx.drawImage(canvas, tx, ty, 1, 1, tx - p, ty - p, p, p);
      ctx.drawImage(canvas, tx + s - 1, ty, 1, 1, tx + s, ty - p, p, p);
      ctx.drawImage(canvas, tx, ty + s - 1, 1, 1, tx - p, ty + s, p, p);
      ctx.drawImage(canvas, tx + s - 1, ty + s - 1, 1, 1, tx + s, ty + s, p, p);
    }
  }

  const atlasTexture = new THREE.CanvasTexture(canvas);
  atlasTexture.magFilter = THREE.NearestFilter;
  atlasTexture.minFilter = THREE.LinearMipmapLinearFilter;
  atlasTexture.colorSpace = THREE.SRGBColorSpace;
  atlasTexture.anisotropy = Math.min(maxAnisotropy, 16);
  atlasTexture.needsUpdate = true;

  // Crack overlay textures (stages 0..9) with crisp pixel fractures & chipped shading
  const crackTextures: THREE.CanvasTexture[] = [];
  for (let stage = 0; stage < 10; stage++) {
    const cCanvas = document.createElement('canvas');
    cCanvas.width = 32;
    cCanvas.height = 32;
    const cCtx = cCanvas.getContext('2d')!;
    cCtx.imageSmoothingEnabled = false;

    // Subtle darkening vignette as the block gets close to breaking
    if (stage >= 4) {
      cCtx.fillStyle = `rgba(12, 10, 10, ${(stage - 3) * 0.045})`;
      cCtx.fillRect(0, 0, 32, 32);
    }

    const rand = seededRand(900 + stage * 13);
    const branches = 4 + stage * 2;
    for (let b = 0; b < branches; b++) {
      let cx = 16 + Math.round((rand() - 0.5) * 6);
      let cy = 16 + Math.round((rand() - 0.5) * 6);
      const steps = 4 + Math.floor(stage * 0.9);
      for (let s = 0; s < steps; s++) {
        const nx = Math.max(0, Math.min(31, cx + Math.round((rand() - 0.5) * 7)));
        const ny = Math.max(0, Math.min(31, cy + Math.round((rand() - 0.5) * 7)));
        const segs = Math.max(Math.abs(nx - cx), Math.abs(ny - cy), 1);
        for (let k = 0; k <= segs; k++) {
          const pxX = Math.round(cx + ((nx - cx) * k) / segs);
          const pxY = Math.round(cy + ((ny - cy) * k) / segs);
          // Pale crack rim for depth contrast on dark blocks
          cCtx.fillStyle = 'rgba(255, 255, 255, 0.22)';
          cCtx.fillRect(Math.min(31, pxX + 1), Math.min(31, pxY + 1), 1, 1);
          // Deep fracture core
          cCtx.fillStyle = stage >= 7 ? 'rgba(8, 8, 8, 0.95)' : 'rgba(14, 14, 14, 0.88)';
          cCtx.fillRect(pxX, pxY, stage >= 6 && rand() > 0.55 ? 2 : 1, stage >= 6 && rand() > 0.55 ? 2 : 1);
        }
        cx = nx;
        cy = ny;
      }
    }

    // Chipped pixel holes in final stages
    for (let p = 0; p < stage * 3; p++) {
      const hx = Math.floor(rand() * 30) + 1;
      const hy = Math.floor(rand() * 30) + 1;
      cCtx.fillStyle = 'rgba(10, 10, 10, 0.72)';
      cCtx.fillRect(hx, hy, 2, 2);
    }

    const tex = new THREE.CanvasTexture(cCanvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    crackTextures.push(tex);
  }

  // Extract per-block palette colors directly from atlas tiles for authentic dig chips
  const blockPaletteColors: Record<number, number[]> = {};
  for (const bKey of Object.keys(BLOCKS)) {
    const bDef = BLOCKS[Number(bKey) as BlockId];
    if (!bDef || bDef.id === BlockId.Air) continue;
    const sampled: number[] = [];
    const tiles = [bDef.tiles.top, bDef.tiles.side, bDef.tiles.front ?? bDef.tiles.side];
    for (const [col, row] of tiles) {
      const imgData = ctx.getImageData(
        col * CELL_SIZE + TILE_PAD,
        row * CELL_SIZE + TILE_PAD,
        TILE_SIZE,
        TILE_SIZE
      ).data;
      for (let py = 2; py < TILE_SIZE; py += 5) {
        for (let pxX = 2; pxX < TILE_SIZE; pxX += 5) {
          const idx = (py * TILE_SIZE + pxX) * 4;
          if (imgData[idx + 3] > 80) {
            const hex = (imgData[idx] << 16) | (imgData[idx + 1] << 8) | imgData[idx + 2];
            sampled.push(hex);
          }
        }
      }
    }
    blockPaletteColors[bDef.id] = sampled.length > 0 ? sampled : [0x8b7d6b];
  }

  // Generate 2D UI icons for every registered ItemId
  const itemIcons: Record<string, string> = {};
  for (const key of Object.keys(ITEMS)) {
    const def = ITEMS[key];
    if (def.isBlock) {
      const b = BLOCKS[def.id as BlockId];
      if (b.isCross) {
        itemIcons[key] = renderFlatTileIcon(canvas, b.tiles.top);
      } else {
        itemIcons[key] = renderIsometricBlockIcon(canvas, b.tiles.top, b.tiles.side, b.tiles.front ?? b.tiles.side);
      }
    } else {
      itemIcons[key] = renderFlatItemIcon(def.id as string);
    }
  }

  return {
    atlasTexture,
    crackTextures,
    itemIcons,
    blockPaletteColors,
    dispose: () => {
      atlasTexture.dispose();
      crackTextures.forEach((t) => t.dispose());
    },
  };
}

function renderFlatTileIcon(atlas: HTMLCanvasElement, tile: [number, number]): string {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    atlas,
    tile[0] * CELL_SIZE + TILE_PAD,
    tile[1] * CELL_SIZE + TILE_PAD,
    TILE_SIZE,
    TILE_SIZE,
    6,
    6,
    36,
    36
  );
  return c.toDataURL();
}

function renderIsometricBlockIcon(
  atlas: HTMLCanvasElement,
  topTile: [number, number],
  sideTile: [number, number],
  frontTile: [number, number]
): string {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Draw isometric cube using affine transforms of the 16x16 tiles
  // Top face
  ctx.save();
  ctx.translate(24, 6);
  ctx.transform(1, 0.5, -1, 0.5, 0, 0);
  ctx.drawImage(
    atlas,
    topTile[0] * CELL_SIZE + TILE_PAD,
    topTile[1] * CELL_SIZE + TILE_PAD,
    TILE_SIZE,
    TILE_SIZE,
    0,
    0,
    16,
    16
  );
  ctx.restore();

  // Left (front) face
  ctx.save();
  ctx.translate(8, 14);
  ctx.transform(1, 0.5, 0, 1.15, 0, 0);
  ctx.drawImage(
    atlas,
    frontTile[0] * CELL_SIZE + TILE_PAD,
    frontTile[1] * CELL_SIZE + TILE_PAD,
    TILE_SIZE,
    TILE_SIZE,
    0,
    0,
    16,
    16
  );
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(0, 0, 16, 16);
  ctx.restore();

  // Right (side) face
  ctx.save();
  ctx.translate(24, 22);
  ctx.transform(1, -0.5, 0, 1.15, 0, 0);
  ctx.drawImage(
    atlas,
    sideTile[0] * CELL_SIZE + TILE_PAD,
    sideTile[1] * CELL_SIZE + TILE_PAD,
    TILE_SIZE,
    TILE_SIZE,
    0,
    0,
    16,
    16
  );
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, 0, 16, 16);
  ctx.restore();

  return c.toDataURL();
}

function renderFlatItemIcon(id: string): string {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;

  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  const tierColors: Record<string, [string, string]> = {
    wood: ['#9e713c', '#734f25'],
    stone: ['#949494', '#696969'],
    iron: ['#e3e3e3', '#a6a6a6'],
    gold: ['#f7d038', '#c79914'],
    diamond: ['#5bf0eb', '#26aba6'],
    netherite: ['#544a4e', '#362e32'],
  };

  const handle = () => {
    for (let i = 0; i < 8; i++) {
      fill(3 + i, 12 - i, 1, 1, '#784f24');
      fill(3 + i, 11 - i, 1, 1, '#9c6a35');
    }
  };

  const parts = id.split('_');
  if (parts.length === 2 && tierColors[parts[0]]) {
    const [hi, lo] = tierColors[parts[0]];
    const kind = parts[1];
    if (kind === 'pickaxe') {
      handle();
      fill(6, 2, 6, 2, hi);
      fill(11, 3, 2, 5, lo);
      fill(4, 3, 2, 2, lo);
    } else if (kind === 'axe') {
      handle();
      fill(8, 2, 5, 4, hi);
      fill(11, 5, 2, 3, lo);
      fill(7, 3, 2, 2, lo);
    } else if (kind === 'shovel') {
      handle();
      fill(10, 2, 4, 4, hi);
      fill(12, 1, 2, 2, hi);
      fill(10, 4, 2, 2, lo);
    } else if (kind === 'hoe') {
      handle();
      fill(7, 2, 5, 2, hi);
      fill(11, 4, 2, 2, lo);
    } else if (kind === 'sword') {
      fill(2, 13, 2, 2, '#784f24');
      fill(4, 11, 1, 1, '#784f24');
      fill(4, 9, 4, 2, '#593919');
      fill(6, 8, 2, 2, hi);
      for (let i = 0; i < 7; i++) {
        fill(7 + i, 8 - i, 2, 2, i % 2 === 0 ? hi : lo);
      }
    }
    return c.toDataURL();
  }

  switch (id) {
    case 'shears':
      fill(3, 10, 4, 3, '#c7c7c7');
      fill(9, 10, 4, 3, '#c7c7c7');
      fill(5, 6, 2, 4, '#ededed');
      fill(9, 6, 2, 4, '#ededed');
      fill(7, 7, 2, 2, '#858585');
      break;
    case 'stick':
      for (let i = 0; i < 10; i++) fill(3 + i, 12 - i, 2, 1, i % 2 ? '#8f602b' : '#6e471c');
      break;
    case 'coal':
      fill(4, 4, 8, 8, '#262626');
      fill(5, 5, 5, 5, '#3b3b3b');
      fill(6, 6, 2, 2, '#545454');
      break;
    case 'iron_ingot':
      fill(3, 5, 10, 6, '#b0b0b0');
      fill(4, 5, 8, 2, '#ededed');
      fill(3, 9, 10, 2, '#828282');
      break;
    case 'gold_ingot':
      fill(3, 5, 10, 6, '#ebbd26');
      fill(4, 5, 8, 2, '#fff078');
      fill(3, 9, 10, 2, '#ba880b');
      break;
    case 'copper_ingot':
      fill(3, 5, 10, 6, '#cc6a3f');
      fill(4, 5, 8, 2, '#eb9268');
      fill(3, 9, 10, 2, '#994725');
      break;
    case 'netherite_ingot':
      fill(3, 5, 10, 6, '#4d4448');
      fill(4, 5, 8, 2, '#695f64');
      fill(3, 9, 10, 2, '#332d30');
      break;
    case 'diamond':
      fill(5, 3, 6, 10, '#3be0db');
      fill(3, 5, 10, 6, '#5cf7f2');
      fill(5, 5, 3, 3, '#c7fffe');
      break;
    case 'emerald':
      fill(5, 3, 6, 10, '#22c94b');
      fill(4, 5, 8, 6, '#4cf074');
      fill(5, 5, 3, 3, '#b8ffcc');
      break;
    case 'lapis_lazuli':
      fill(4, 4, 8, 8, '#1c42ab');
      fill(5, 5, 4, 4, '#3665e3');
      break;
    case 'redstone':
      fill(4, 5, 8, 7, '#cf1919');
      fill(6, 4, 4, 4, '#ff4545');
      fill(3, 9, 3, 3, '#a61111');
      break;
    case 'quartz':
      fill(4, 4, 8, 8, '#ede9e1');
      fill(6, 3, 4, 4, '#ffffff');
      break;
    case 'amethyst_shard':
      fill(6, 2, 4, 11, '#9666cf');
      fill(5, 5, 6, 7, '#b388eb');
      break;
    case 'clay_ball':
      fill(4, 4, 8, 8, '#9da4b3');
      fill(5, 5, 4, 4, '#bcc3d4');
      break;
    case 'brick_item':
      fill(3, 5, 10, 6, '#9c4738');
      fill(4, 5, 8, 2, '#bd6151');
      break;
    case 'flint':
      fill(5, 4, 6, 8, '#363636');
      fill(6, 3, 3, 3, '#575757');
      break;
    case 'feather':
      for (let i = 0; i < 8; i++) fill(4 + i, 11 - i, 3, 2, '#f2f2f2');
      fill(3, 12, 2, 2, '#c4c4c4');
      break;
    case 'leather':
      fill(3, 4, 10, 8, '#9e5c31');
      fill(4, 5, 8, 6, '#b56c3d');
      break;
    case 'bone':
      fill(4, 4, 8, 2, '#edeae1');
      fill(3, 3, 2, 4, '#edeae1');
      fill(11, 3, 2, 4, '#edeae1');
      break;
    case 'gunpowder':
      fill(4, 5, 8, 7, '#595959');
      fill(6, 4, 4, 4, '#7a7a7a');
      break;
    case 'string':
      fill(4, 4, 8, 8, '#e8e8e8');
      fill(6, 6, 4, 4, '#c4c4c4');
      break;
    case 'slime_ball':
      fill(4, 4, 8, 8, '#66bf4d');
      fill(5, 5, 4, 4, '#92e879');
      break;
    case 'ender_pearl':
      fill(4, 4, 8, 8, '#146b5f');
      fill(5, 5, 4, 4, '#29b8a2');
      break;
    case 'blaze_rod':
      for (let i = 0; i < 10; i++) fill(3 + i, 12 - i, 2, 2, '#ffae19');
      break;
    case 'glowstone_dust':
      fill(4, 4, 8, 8, '#ffd966');
      fill(6, 6, 4, 4, '#fff4b8');
      break;
    case 'paper':
      fill(3, 3, 10, 10, '#f2f2f2');
      fill(5, 5, 6, 1, '#c7c7c7');
      fill(5, 8, 6, 1, '#c7c7c7');
      break;
    case 'book':
      fill(3, 3, 10, 10, '#784c28');
      fill(4, 4, 8, 8, '#f0eadf');
      fill(4, 3, 2, 10, '#59361a');
      break;
    case 'sugar':
      fill(4, 5, 8, 7, '#ffffff');
      fill(6, 4, 4, 3, '#e8e8e8');
      break;
    case 'wheat':
      for (let i = 0; i < 9; i++) fill(3 + i, 12 - i, 2, 2, '#d4b342');
      break;
    case 'apple':
      fill(7, 2, 2, 2, '#69441e');
      fill(4, 4, 8, 9, '#d42c2c');
      fill(5, 5, 3, 3, '#ff6e6e');
      fill(8, 3, 3, 2, '#4ba832');
      break;
    case 'golden_apple':
      fill(7, 2, 2, 2, '#69441e');
      fill(4, 4, 8, 9, '#f7d038');
      fill(5, 5, 3, 3, '#fff099');
      fill(8, 3, 3, 2, '#4ba832');
      break;
    case 'bread':
      fill(2, 6, 12, 6, '#b88237');
      fill(3, 5, 10, 3, '#deb062');
      fill(5, 6, 2, 1, '#946221');
      fill(9, 6, 2, 1, '#946221');
      break;
    case 'melon_slice':
      fill(3, 6, 10, 5, '#e0423f');
      fill(3, 10, 10, 2, '#4d942b');
      fill(6, 7, 1, 1, '#1c1c1c');
      fill(9, 8, 1, 1, '#1c1c1c');
      break;
    case 'pumpkin_pie':
      fill(3, 6, 10, 6, '#c77d38');
      fill(4, 6, 8, 3, '#e39649');
      break;
    case 'carrot':
      fill(9, 3, 3, 3, '#4ba832');
      for (let i = 0; i < 6; i++) fill(4 + i, 11 - i, 2, 2, '#e67e22');
      break;
    case 'baked_potato':
      fill(4, 5, 8, 7, '#a87d43');
      fill(5, 6, 5, 4, '#d1a462');
      break;
    case 'raw_pork':
      fill(3, 5, 10, 7, '#e87d7d');
      fill(4, 6, 6, 4, '#f7baba');
      fill(9, 8, 3, 2, '#f5eceb');
      break;
    case 'cooked_pork':
    case 'steak':
      fill(3, 5, 10, 7, '#9c562c');
      fill(4, 6, 7, 4, '#c47945');
      fill(9, 8, 3, 2, '#ebccb0');
      break;
    case 'cooked_chicken':
      fill(4, 5, 7, 6, '#c47945');
      fill(10, 9, 3, 2, '#f2eadf');
      break;
    case 'cookie':
      fill(4, 4, 8, 8, '#c78c4e');
      fill(5, 6, 2, 2, '#4f2c12');
      fill(9, 8, 2, 2, '#4f2c12');
      break;
  }

  return c.toDataURL();
}

export function getAtlasUV(tile: [number, number]): [number, number, number, number] {
  const [col, row] = tile;
  const ox = col * CELL_SIZE + TILE_PAD;
  const oy = row * CELL_SIZE + TILE_PAD;
  const u0 = ox / ATLAS_SIZE;
  const u1 = (ox + TILE_SIZE) / ATLAS_SIZE;
  // Canvas Y=0 is top; WebGL V=1 is top
  const v1 = 1 - oy / ATLAS_SIZE;
  const v0 = 1 - (oy + TILE_SIZE) / ATLAS_SIZE;
  return [u0, v0, u1, v1];
}
