import * as THREE from 'three';
import { BlockId, BLOCKS } from './blocks';
import { SeededNoise } from './noise';
import { getAtlasUV } from './textures';

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 64;
export const WATER_LEVEL = 26;

export type WorldType = 'default' | 'flat' | 'amplified';
export type BiomeType = 'Plains' | 'Forest' | 'Desert' | 'Snowy Peaks' | 'Ocean';

export interface RaycastHit {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  block: BlockId;
  distance: number;
}

interface ChunkData {
  cx: number;
  cz: number;
  blocks: Uint8Array;
  opaqueMesh: THREE.Mesh | null;
  waterMesh: THREE.Mesh | null;
  dirty: boolean;
}

// Face directions: +X, -X, +Y, -Y, +Z, -Z
const FACES: Array<{
  dir: [number, number, number];
  corners: [number, number, number][];
  shade: number;
  faceKey: 'top' | 'bottom' | 'side' | 'front';
}> = [
  {
    dir: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    shade: 0.84,
    faceKey: 'side',
  },
  {
    dir: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    shade: 0.84,
    faceKey: 'side',
  },
  {
    dir: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    shade: 1.0,
    faceKey: 'top',
  },
  {
    dir: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    shade: 0.58,
    faceKey: 'bottom',
  },
  {
    dir: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    shade: 0.91,
    faceKey: 'front',
  },
  {
    dir: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    shade: 0.77,
    faceKey: 'side',
  },
];

export class VoxelWorld {
  public seed: string;
  public worldType: WorldType;
  public noise: SeededNoise;
  public chunks = new Map<string, ChunkData>();
  public modifications = new Map<string, BlockId>(); // "x,y,z" -> BlockId for persistence
  public group = new THREE.Group();

  public opaqueMaterial: THREE.MeshLambertMaterial;
  public waterMaterial: THREE.MeshLambertMaterial;

  constructor(
    seed: string,
    worldType: WorldType,
    atlasTexture: THREE.Texture,
    initialMods?: Record<string, BlockId>
  ) {
    this.seed = seed;
    this.worldType = worldType;
    this.noise = new SeededNoise(seed);

    if (initialMods) {
      for (const [k, v] of Object.entries(initialMods)) {
        this.modifications.set(k, v);
      }
    }

    this.opaqueMaterial = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      vertexColors: true,
      alphaTest: 0.45,
      side: THREE.FrontSide,
    });

    this.waterMaterial = new THREE.MeshLambertMaterial({
      map: atlasTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  private chunkKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  private blockIndex(lx: number, y: number, lz: number): number {
    return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
  }

  public getBiomeAt(wx: number, wz: number): BiomeType {
    if (this.worldType === 'flat') return 'Plains';
    const temp = this.noise.fbm2D(wx * 0.0055 + 100, wz * 0.0055 + 100, 3);
    const moist = this.noise.fbm2D(wx * 0.0055 - 200, wz * 0.0055 + 300, 3);
    const cont = this.noise.fbm2D(wx * 0.007, wz * 0.007, 3);

    if (cont < -0.25) return 'Ocean';
    if (temp > 0.2 && moist < 0.05) return 'Desert';
    if (temp < -0.18) return 'Snowy Peaks';
    if (moist > 0.1) return 'Forest';
    return 'Plains';
  }

  public getTerrainHeight(wx: number, wz: number): number {
    if (this.worldType === 'flat') return 28;
    const biome = this.getBiomeAt(wx, wz);
    const base = this.noise.fbm2D(wx * 0.012, wz * 0.012, 4);
    const detail = this.noise.fbm2D(wx * 0.045 + 50, wz * 0.045 - 50, 2);

    const ampScale = this.worldType === 'amplified' ? 1.85 : 1.0;
    let h = 29 + base * 11 * ampScale + detail * 3;

    if (biome === 'Ocean') {
      h = 20 + base * 6;
    } else if (biome === 'Desert') {
      h = 28 + base * 5 * ampScale + detail * 1.5;
    } else if (biome === 'Snowy Peaks') {
      h = 34 + Math.abs(base) * 18 * ampScale + detail * 3;
    }
    return Math.max(4, Math.min(CHUNK_HEIGHT - 12, Math.floor(h)));
  }

  private ensureChunkData(cx: number, cz: number): ChunkData {
    const key = this.chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing) return existing;

    const blocks = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;

    // 1. Base terrain, caves, ores
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = startX + lx;
        const wz = startZ + lz;
        const biome = this.getBiomeAt(wx, wz);
        const surfY = this.getTerrainHeight(wx, wz);

        for (let y = 0; y < CHUNK_HEIGHT; y++) {
          let b = BlockId.Air;

          if (y === 0) {
            b = BlockId.Bedrock;
          } else if (y <= surfY) {
            // Cave carving (not in flat mode near surface)
            const isCave =
              this.worldType !== 'flat' &&
              y > 2 &&
              y < surfY - 2 &&
              this.noise.noise3D(wx * 0.065, y * 0.085, wz * 0.065) > 0.38;

            if (!isCave) {
              if (y === surfY) {
                if (surfY < WATER_LEVEL && biome !== 'Desert') {
                  b = BlockId.Sand;
                } else if (biome === 'Desert') {
                  b = BlockId.Sand;
                } else if (biome === 'Snowy Peaks') {
                  b = y > 39 ? BlockId.Snow : BlockId.SnowGrass;
                } else {
                  b = BlockId.Grass;
                }
              } else if (y >= surfY - 3) {
                if (biome === 'Desert') {
                  b = y === surfY - 3 ? BlockId.Sandstone : BlockId.Sand;
                } else if (surfY < WATER_LEVEL) {
                  b = this.noise.hashCoords(wx, y + 3, wz) < 0.16 ? BlockId.Clay : BlockId.Sand;
                } else {
                  b = BlockId.Dirt;
                }
              } else {
                const rockNoise = this.noise.noise3D(wx * 0.11, y * 0.11, wz * 0.11);
                b =
                  y <= 11
                    ? BlockId.Deepslate
                    : rockNoise > 0.36
                      ? BlockId.Granite
                      : rockNoise < -0.36
                        ? BlockId.Diorite
                        : Math.abs(rockNoise) < 0.06
                          ? BlockId.Andesite
                          : BlockId.Stone;
                // Deterministic Ores
                const r = this.noise.hashCoords(wx, y, wz);
                if (y <= 14 && r < 0.008) b = BlockId.DiamondOre;
                else if (y <= 18 && r < 0.012) b = BlockId.EmeraldOre;
                else if (y <= 22 && r < 0.02) b = BlockId.RedstoneOre;
                else if (y <= 25 && r < 0.028) b = BlockId.LapisOre;
                else if (y <= 28 && r < 0.036) b = BlockId.GoldOre;
                else if (y <= 38 && r < 0.052) b = BlockId.IronOre;
                else if (y <= 44 && r < 0.068) b = BlockId.CopperOre;
                else if (r < 0.088) b = BlockId.CoalOre;
              }
            }
          } else if (y <= WATER_LEVEL && this.worldType !== 'flat') {
            b = biome === 'Snowy Peaks' && y === WATER_LEVEL ? BlockId.Ice : BlockId.Water;
          }

          blocks[this.blockIndex(lx, y, lz)] = b;
        }
      }
    }

    // 2. Trees, Cacti, Boulders, Wildflowers & Tall Grass
    if (this.worldType !== 'flat') {
      for (let lz = 2; lz < CHUNK_SIZE - 2; lz++) {
        for (let lx = 2; lx < CHUNK_SIZE - 2; lx++) {
          const wx = startX + lx;
          const wz = startZ + lz;
          const biome = this.getBiomeAt(wx, wz);
          const surfY = this.getTerrainHeight(wx, wz);
          if (surfY <= WATER_LEVEL || surfY >= CHUNK_HEIGHT - 12) continue;

          const chance = this.noise.hashCoords(wx * 3 + 17, 77, wz * 3 - 11);
          const floraRand = this.noise.hashCoords(wx * 7 - 5, 31, wz * 11 + 19);

          // Sugarcane right on water shorelines
          if (surfY === WATER_LEVEL + 1 && (biome === 'Plains' || biome === 'Forest' || biome === 'Desert')) {
            const nearWater =
              this.getTerrainHeight(wx + 1, wz) < WATER_LEVEL ||
              this.getTerrainHeight(wx - 1, wz) < WATER_LEVEL ||
              this.getTerrainHeight(wx, wz + 1) < WATER_LEVEL ||
              this.getTerrainHeight(wx, wz - 1) < WATER_LEVEL;
            if (nearWater && floraRand < 0.14) {
              const caneH = 1 + Math.floor(this.noise.hashCoords(wx, 88, wz) * 3);
              for (let dy = 1; dy <= caneH; dy++) {
                blocks[this.blockIndex(lx, surfY + dy, lz)] = BlockId.Sugarcane;
              }
              continue;
            }
          }

          if (surfY <= WATER_LEVEL + 1) continue;

          if (biome === 'Desert' && chance < 0.009) {
            const h = 2 + Math.floor(this.noise.hashCoords(wx, 12, wz) * 2);
            for (let dy = 1; dy <= h; dy++) {
              blocks[this.blockIndex(lx, surfY + dy, lz)] = BlockId.Cactus;
            }
          } else if (biome === 'Snowy Peaks' && chance < 0.016) {
            // Layered Pine / Spruce tree
            const trunkH = 6 + Math.floor(this.noise.hashCoords(wx, 53, wz) * 2);
            for (let dy = 1; dy <= trunkH; dy++) {
              blocks[this.blockIndex(lx, surfY + dy, lz)] = BlockId.SpruceLog;
            }
            for (let ly = surfY + 2; ly <= surfY + trunkH + 1; ly++) {
              const progress = (ly - (surfY + 2)) / Math.max(1, trunkH - 1);
              const rad = progress > 0.78 ? 1 : progress > 0.35 ? 2 : (ly % 2 === 0 ? 2 : 1);
              for (let dz = -rad; dz <= rad; dz++) {
                for (let dx = -rad; dx <= rad; dx++) {
                  if (dx === 0 && dz === 0 && ly <= surfY + trunkH) continue;
                  if (Math.abs(dx) === rad && Math.abs(dz) === rad && rad >= 2) continue;
                  const idx = this.blockIndex(lx + dx, ly, lz + dz);
                  if (blocks[idx] === BlockId.Air) {
                    blocks[idx] = BlockId.SpruceLeaves;
                  }
                }
              }
            }
            blocks[this.blockIndex(lx, surfY + trunkH + 2, lz)] = BlockId.SpruceLeaves;
          } else {
            const treeDensity = biome === 'Forest' ? 0.028 : biome === 'Plains' ? 0.005 : 0;
            if (treeDensity > 0 && chance < treeDensity) {
              const isBirch = this.noise.hashCoords(wx, 99, wz) > 0.65;
              const log = isBirch ? BlockId.BirchLog : BlockId.OakLog;
              const leaves = isBirch ? BlockId.BirchLeaves : BlockId.OakLeaves;
              const trunkH = 4 + Math.floor(this.noise.hashCoords(wx, 41, wz) * 2);

              for (let dy = 1; dy <= trunkH; dy++) {
                blocks[this.blockIndex(lx, surfY + dy, lz)] = log;
              }
              for (let ly = surfY + trunkH - 2; ly <= surfY + trunkH + 1; ly++) {
                const rad = ly >= surfY + trunkH ? 1 : 2;
                for (let dz = -rad; dz <= rad; dz++) {
                  for (let dx = -rad; dx <= rad; dx++) {
                    if (dx === 0 && dz === 0 && ly <= surfY + trunkH) continue;
                    if (Math.abs(dx) === rad && Math.abs(dz) === rad && (ly === surfY + trunkH + 1 || (dx + dz) % 2 === 0)) {
                      continue;
                    }
                    const idx = this.blockIndex(lx + dx, ly, lz + dz);
                    if (blocks[idx] === BlockId.Air) {
                      blocks[idx] = leaves;
                    }
                  }
                }
              }
            } else if (biome === 'Forest' && chance > 0.994) {
              // Mossy cobblestone boulder cluster
              blocks[this.blockIndex(lx, surfY + 1, lz)] = BlockId.MossyCobble;
              if (lx + 1 < CHUNK_SIZE - 1) blocks[this.blockIndex(lx + 1, surfY + 1, lz)] = BlockId.MossyCobble;
            } else if ((biome === 'Plains' || biome === 'Forest') && blocks[this.blockIndex(lx, surfY + 1, lz)] === BlockId.Air) {
              if (floraRand < 0.085) {
                blocks[this.blockIndex(lx, surfY + 1, lz)] = BlockId.TallGrass;
              } else if (floraRand < 0.098) {
                blocks[this.blockIndex(lx, surfY + 1, lz)] = BlockId.Poppy;
              } else if (floraRand < 0.111) {
                blocks[this.blockIndex(lx, surfY + 1, lz)] = BlockId.Dandelion;
              } else if (floraRand < 0.119) {
                blocks[this.blockIndex(lx, surfY + 1, lz)] = BlockId.BlueOrchid;
              } else if (biome === 'Forest' && floraRand < 0.126) {
                blocks[this.blockIndex(lx, surfY + 1, lz)] =
                  chance < 0.5 ? BlockId.MushroomRed : BlockId.MushroomBrown;
              } else if (floraRand > 0.9965) {
                blocks[this.blockIndex(lx, surfY + 1, lz)] =
                  biome === 'Forest' ? BlockId.Melon : BlockId.Pumpkin;
              }
            }
          }
        }
      }
    }

    // 3. Apply persisted modifications belonging to this chunk
    for (const [mKey, bId] of this.modifications.entries()) {
      const [mx, my, mz] = mKey.split(',').map(Number);
      if (
        mx >= startX &&
        mx < startX + CHUNK_SIZE &&
        mz >= startZ &&
        mz < startZ + CHUNK_SIZE &&
        my >= 0 &&
        my < CHUNK_HEIGHT
      ) {
        blocks[this.blockIndex(mx - startX, my, mz - startZ)] = bId;
      }
    }

    const chunk: ChunkData = {
      cx,
      cz,
      blocks,
      opaqueMesh: null,
      waterMesh: null,
      dirty: true,
    };
    this.chunks.set(key, chunk);
    return chunk;
  }

  public getBlock(wx: number, wy: number, wz: number): BlockId {
    const y = Math.floor(wy);
    if (y < 0) return BlockId.Bedrock;
    if (y >= CHUNK_HEIGHT) return BlockId.Air;

    const x = Math.floor(wx);
    const z = Math.floor(wz);
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) {
      const mod = this.modifications.get(`${x},${y},${z}`);
      if (mod !== undefined) return mod;
      return BlockId.Air;
    }

    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return chunk.blocks[this.blockIndex(lx, y, lz)] as BlockId;
  }

  public setBlock(wx: number, wy: number, wz: number, block: BlockId) {
    const x = Math.floor(wx);
    const y = Math.floor(wy);
    const z = Math.floor(wz);
    if (y < 0 || y >= CHUNK_HEIGHT) return;

    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.ensureChunkData(cx, cz);

    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    chunk.blocks[this.blockIndex(lx, y, lz)] = block;
    chunk.dirty = true;
    this.modifications.set(`${x},${y},${z}`, block);

    // Mark neighbor chunks dirty if on boundary
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markDirty(cx, cz + 1);
  }

  private markDirty(cx: number, cz: number) {
    const c = this.chunks.get(this.chunkKey(cx, cz));
    if (c) c.dirty = true;
  }

  public explode(wx: number, wy: number, wz: number, radius = 3.2): Array<{ x: number; y: number; z: number; block: BlockId }> {
    const destroyed: Array<{ x: number; y: number; z: number; block: BlockId }> = [];
    const r = Math.ceil(radius);
    for (let dy = -r; dy <= r; dy++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (dist <= radius + (Math.random() - 0.5) * 0.6) {
            const bx = Math.floor(wx + dx);
            const by = Math.floor(wy + dy);
            const bz = Math.floor(wz + dz);
            const b = this.getBlock(bx, by, bz);
            if (b !== BlockId.Air && b !== BlockId.Bedrock && b !== BlockId.Obsidian && b !== BlockId.Water) {
              destroyed.push({ x: bx, y: by, z: bz, block: b });
              this.setBlock(bx, by, bz, BlockId.Air);
            }
          }
        }
      }
    }
    return destroyed;
  }

  public updateChunksAround(px: number, pz: number, radius: number, maxBuildsPerFrame = 3) {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);

    // 1. Ensure chunks within radius exist and sort by distance
    const needed: Array<{ cx: number; cz: number; dist: number }> = [];
    const activeKeys = new Set<string>();

    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dz * dz > radius * radius + 1) continue;
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = this.chunkKey(cx, cz);
        activeKeys.add(key);
        const chunk = this.ensureChunkData(cx, cz);
        if (chunk.dirty) {
          needed.push({ cx, cz, dist: dx * dx + dz * dz });
        }
      }
    }

    // 2. Unload far chunks to bound memory
    for (const [key, chunk] of this.chunks.entries()) {
      if (!activeKeys.has(key)) {
        const d2 = (chunk.cx - pcx) ** 2 + (chunk.cz - pcz) ** 2;
        if (d2 > (radius + 2) ** 2) {
          this.disposeChunkMeshes(chunk);
          this.chunks.delete(key);
        }
      }
    }

    // 3. Rebuild closest dirty chunks incrementally
    needed.sort((a, b) => a.dist - b.dist);
    let built = 0;
    for (const item of needed) {
      if (built >= maxBuildsPerFrame) break;
      const chunk = this.chunks.get(this.chunkKey(item.cx, item.cz));
      if (chunk && chunk.dirty) {
        this.rebuildChunkMesh(chunk);
        built++;
      }
    }
  }

  public preloadInitialChunks(px: number, pz: number, radius: number) {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        this.ensureChunkData(pcx + dx, pcz + dz);
      }
    }
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dz * dz > radius * radius + 1) continue;
        const chunk = this.chunks.get(this.chunkKey(pcx + dx, pcz + dz));
        if (chunk && chunk.dirty) this.rebuildChunkMesh(chunk);
      }
    }
  }

  private isOpaqueForAO(wx: number, wy: number, wz: number): boolean {
    const b = this.getBlock(wx, wy, wz);
    if (b === BlockId.Air) return false;
    return !BLOCKS[b].transparent;
  }

  private vertexAO(side1: boolean, side2: boolean, corner: boolean): number {
    if (side1 && side2) return 0.56;
    const occ = (side1 ? 1 : 0) + (side2 ? 1 : 0) + (corner ? 1 : 0);
    return 1.0 - occ * 0.13;
  }

  private rebuildChunkMesh(chunk: ChunkData) {
    chunk.dirty = false;
    this.disposeChunkMeshes(chunk);

    const oPos: number[] = [];
    const oNorm: number[] = [];
    const oUv: number[] = [];
    const oCol: number[] = [];
    const oIdx: number[] = [];

    const wPos: number[] = [];
    const wNorm: number[] = [];
    const wUv: number[] = [];
    const wCol: number[] = [];
    const wIdx: number[] = [];

    const startX = chunk.cx * CHUNK_SIZE;
    const startZ = chunk.cz * CHUNK_SIZE;

    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const bId = chunk.blocks[this.blockIndex(lx, y, lz)] as BlockId;
          if (bId === BlockId.Air) continue;
          const def = BLOCKS[bId];
          const wx = startX + lx;
          const wz = startZ + lz;
          const isWater = bId === BlockId.Water;

          if (def.isCross) {
            const [u0, v0, u1, v1] = getAtlasUV(def.tiles.top);
            const x0 = wx + 0.14;
            const x1 = wx + 0.86;
            const z0 = wz + 0.14;
            const z1 = wz + 0.86;
            const y0 = y;
            const y1 = y + 0.92;
            const shade = 0.94;
            const quads: [number, number, number, number, number, number][] = [
              [x0, y0, z0, x1, y1, z1],
              [x1, y0, z1, x0, y1, z0],
              [x0, y0, z1, x1, y1, z0],
              [x1, y0, z0, x0, y1, z1],
            ];
            for (const q of quads) {
              const bv = oPos.length / 3;
              oPos.push(q[0], q[1], q[2], q[3], q[1], q[5], q[3], q[4], q[5], q[0], q[4], q[2]);
              oNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
              oUv.push(u0, v0, u1, v0, u1, v1, u0, v1);
              oCol.push(shade, shade, shade, shade, shade, shade, shade, shade, shade, shade, shade, shade);
              oIdx.push(bv, bv + 1, bv + 2, bv, bv + 2, bv + 3);
            }
            continue;
          }

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = wx + face.dir[0];
            const ny = y + face.dir[1];
            const nz = wz + face.dir[2];
            const nbId = this.getBlock(nx, ny, nz);

            if (isWater) {
              if (nbId === BlockId.Water || (nbId !== BlockId.Air && !BLOCKS[nbId].transparent)) continue;
            } else {
              if (nbId !== BlockId.Air && !BLOCKS[nbId].transparent) continue;
              if (
                def.transparent &&
                nbId === bId &&
                bId !== BlockId.OakLeaves &&
                bId !== BlockId.BirchLeaves &&
                bId !== BlockId.SpruceLeaves
              ) {
                continue;
              }
            }

            const tile =
              face.faceKey === 'top'
                ? def.tiles.top
                : face.faceKey === 'bottom'
                  ? def.tiles.bottom
                  : face.faceKey === 'front' && def.tiles.front
                    ? def.tiles.front
                    : def.tiles.side;
            const [u0, v0, u1, v1] = getAtlasUV(tile);
            const uvCorners: [number, number][] = [
              [u0, v0],
              [u1, v0],
              [u1, v1],
              [u0, v1],
            ];

            const posArr = isWater ? wPos : oPos;
            const normArr = isWater ? wNorm : oNorm;
            const uvArr = isWater ? wUv : oUv;
            const colArr = isWater ? wCol : oCol;
            const idxArr = isWater ? wIdx : oIdx;

            const baseVert = posArr.length / 3;
            const aoVals: number[] = [];

            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              let py = y + corner[1];
              if (isWater && corner[1] === 1 && this.getBlock(wx, y + 1, wz) !== BlockId.Water) {
                py -= 0.12; // authentic slightly recessed water surface
              }
              posArr.push(wx + corner[0], py, wz + corner[2]);
              normArr.push(face.dir[0], face.dir[1], face.dir[2]);
              uvArr.push(uvCorners[c][0], uvCorners[c][1]);

              // Compute smooth vertex AO for opaque blocks
              let ao = 1.0;
              if (!isWater && !def.emissive) {
                const sx = corner[0] === 0 ? -1 : 1;
                const sy = corner[1] === 0 ? -1 : 1;
                const sz = corner[2] === 0 ? -1 : 1;
                if (face.dir[1] !== 0) {
                  ao = this.vertexAO(
                    this.isOpaqueForAO(nx + sx, ny, nz),
                    this.isOpaqueForAO(nx, ny, nz + sz),
                    this.isOpaqueForAO(nx + sx, ny, nz + sz)
                  );
                } else if (face.dir[0] !== 0) {
                  ao = this.vertexAO(
                    this.isOpaqueForAO(nx, ny + sy, nz),
                    this.isOpaqueForAO(nx, ny, nz + sz),
                    this.isOpaqueForAO(nx, ny + sy, nz + sz)
                  );
                } else {
                  ao = this.vertexAO(
                    this.isOpaqueForAO(nx + sx, ny, nz),
                    this.isOpaqueForAO(nx, ny + sy, nz),
                    this.isOpaqueForAO(nx + sx, ny + sy, nz)
                  );
                }
              }
              aoVals.push(ao);
              const light = def.emissive ? 1.15 : face.shade * ao;
              colArr.push(light, light, light);
            }

            // Flip quad diagonal to avoid AO anisotropy artifacts
            if (aoVals[0] + aoVals[2] > aoVals[1] + aoVals[3]) {
              idxArr.push(baseVert, baseVert + 1, baseVert + 2, baseVert, baseVert + 2, baseVert + 3);
            } else {
              idxArr.push(baseVert + 1, baseVert + 2, baseVert + 3, baseVert + 1, baseVert + 3, baseVert);
            }
          }
        }
      }
    }

    if (oPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(oPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(oNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(oUv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(oCol, 3));
      geo.setIndex(oIdx);
      geo.computeBoundingSphere();

      const mesh = new THREE.Mesh(geo, this.opaqueMaterial);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      chunk.opaqueMesh = mesh;
      this.group.add(mesh);
    }

    if (wPos.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(wNorm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(wUv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(wCol, 3));
      geo.setIndex(wIdx);
      geo.computeBoundingSphere();

      const mesh = new THREE.Mesh(geo, this.waterMaterial);
      mesh.renderOrder = 2;
      chunk.waterMesh = mesh;
      this.group.add(mesh);
    }
  }

  private disposeChunkMeshes(chunk: ChunkData) {
    if (chunk.opaqueMesh) {
      this.group.remove(chunk.opaqueMesh);
      chunk.opaqueMesh.geometry.dispose();
      chunk.opaqueMesh = null;
    }
    if (chunk.waterMesh) {
      this.group.remove(chunk.waterMesh);
      chunk.waterMesh.geometry.dispose();
      chunk.waterMesh = null;
    }
  }

  // Exact fast DDA Voxel Raycaster
  public raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist = 5.5): RaycastHit | null {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dir.x > 0 ? 1 : -1;
    const stepY = dir.y > 0 ? 1 : -1;
    const stepZ = dir.z > 0 ? 1 : -1;

    const tDeltaX = dir.x === 0 ? 1e30 : Math.abs(1 / dir.x);
    const tDeltaY = dir.y === 0 ? 1e30 : Math.abs(1 / dir.y);
    const tDeltaZ = dir.z === 0 ? 1e30 : Math.abs(1 / dir.z);

    let tMaxX = dir.x === 0 ? 1e30 : ((dir.x > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX);
    let tMaxY = dir.y === 0 ? 1e30 : ((dir.y > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY);
    let tMaxZ = dir.z === 0 ? 1e30 : ((dir.z > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ);

    let nx = 0, ny = 0, nz = 0;
    let dist = 0;

    for (let i = 0; i < 64; i++) {
      const b = this.getBlock(x, y, z);
      if (b !== BlockId.Air && b !== BlockId.Water) {
        return { x, y, z, nx, ny, nz, block: b, distance: dist };
      }

      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          x += stepX;
          tMaxX += tDeltaX;
          nx = -stepX; ny = 0; nz = 0;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          y += stepY;
          tMaxY += tDeltaY;
          nx = 0; ny = -stepY; nz = 0;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      }
      if (dist > maxDist) break;
    }
    return null;
  }

  public serializeModifications(): Record<string, BlockId> {
    const out: Record<string, BlockId> = {};
    for (const [k, v] of this.modifications.entries()) {
      out[k] = v;
    }
    return out;
  }

  public dispose() {
    for (const chunk of this.chunks.values()) {
      this.disposeChunkMeshes(chunk);
    }
    this.chunks.clear();
    this.opaqueMaterial.dispose();
    this.waterMaterial.dispose();
  }
}
