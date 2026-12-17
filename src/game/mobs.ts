import * as THREE from 'three';
import { BlockId, BLOCKS, ItemId } from './blocks';
import { VoxelWorld } from './world';
import { soundEngine } from './sound';

export type MobKind = 'pig' | 'cow' | 'sheep' | 'zombie' | 'creeper';

export interface MobEntity {
  id: number;
  kind: MobKind;
  hostile: boolean;
  group: THREE.Group;
  legs: THREE.Mesh[];
  head: THREE.Object3D;
  bodyParts: THREE.Mesh[];
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  walkPhase: number;
  aiTimer: number;
  targetYaw: number;
  moving: boolean;
  hurtTimer: number;
  panicTimer: number;
  attackCooldown: number;
  fuseTimer: number; // for creeper
  width: number;
  height: number;
}

export interface DroppedItem {
  id: number;
  itemId: ItemId;
  count: number;
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
}

const _tmpVec = new THREE.Vector3();

function makePart(
  w: number,
  h: number,
  d: number,
  color: number,
  roughness = 0.85
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildMobModel(kind: MobKind): {
  group: THREE.Group;
  legs: THREE.Mesh[];
  head: THREE.Object3D;
  bodyParts: THREE.Mesh[];
  width: number;
  height: number;
  maxHp: number;
  hostile: boolean;
} {
  const group = new THREE.Group();
  const legs: THREE.Mesh[] = [];
  const bodyParts: THREE.Mesh[] = [];
  const headPivot = new THREE.Group();

  if (kind === 'pig') {
    const body = makePart(0.55, 0.45, 0.85, 0xf2a7b0);
    body.position.set(0, 0.52, 0);
    group.add(body);
    bodyParts.push(body);

    headPivot.position.set(0, 0.65, 0.42);
    const headMesh = makePart(0.42, 0.42, 0.42, 0xf2a7b0);
    headMesh.position.set(0, 0, 0.16);
    const snout = makePart(0.22, 0.15, 0.1, 0xd67c87);
    snout.position.set(0, -0.06, 0.39);
    const eyeL = makePart(0.06, 0.06, 0.04, 0x1e1e1e);
    eyeL.position.set(-0.12, 0.06, 0.37);
    const eyeR = makePart(0.06, 0.06, 0.04, 0x1e1e1e);
    eyeR.position.set(0.12, 0.06, 0.37);
    headPivot.add(headMesh, snout, eyeL, eyeR);
    group.add(headPivot);
    bodyParts.push(headMesh, snout);

    const legCoords: [number, number][] = [
      [-0.18, 0.28],
      [0.18, 0.28],
      [-0.18, -0.28],
      [0.18, -0.28],
    ];
    for (const [lx, lz] of legCoords) {
      const leg = makePart(0.18, 0.32, 0.18, 0xe897a1);
      leg.position.set(lx, 0.16, lz);
      group.add(leg);
      legs.push(leg);
      bodyParts.push(leg);
    }
    return { group, legs, head: headPivot, bodyParts, width: 0.7, height: 0.95, maxHp: 10, hostile: false };
  }

  if (kind === 'sheep') {
    const body = makePart(0.62, 0.54, 0.9, 0xefefef, 0.95);
    body.position.set(0, 0.65, 0);
    group.add(body);
    bodyParts.push(body);

    headPivot.position.set(0, 0.82, 0.45);
    const woolCap = makePart(0.4, 0.4, 0.36, 0xefefef, 0.95);
    woolCap.position.set(0, 0.02, 0.12);
    const face = makePart(0.32, 0.3, 0.2, 0xdfb9a4);
    face.position.set(0, -0.02, 0.26);
    const eyeL = makePart(0.06, 0.06, 0.04, 0x1e1e1e);
    eyeL.position.set(-0.1, 0.05, 0.36);
    const eyeR = makePart(0.06, 0.06, 0.04, 0x1e1e1e);
    eyeR.position.set(0.1, 0.05, 0.36);
    headPivot.add(woolCap, face, eyeL, eyeR);
    group.add(headPivot);
    bodyParts.push(woolCap, face);

    const legCoords: [number, number][] = [
      [-0.2, 0.3],
      [0.2, 0.3],
      [-0.2, -0.3],
      [0.2, -0.3],
    ];
    for (const [lx, lz] of legCoords) {
      const leg = makePart(0.18, 0.42, 0.18, 0xc9a591);
      leg.position.set(lx, 0.21, lz);
      group.add(leg);
      legs.push(leg);
      bodyParts.push(leg);
    }
    return { group, legs, head: headPivot, bodyParts, width: 0.72, height: 1.15, maxHp: 8, hostile: false };
  }

  if (kind === 'cow') {
    const body = makePart(0.68, 0.62, 1.05, 0x5c422c);
    body.position.set(0, 0.78, 0);
    const patch = makePart(0.7, 0.35, 0.45, 0xd9d2c7);
    patch.position.set(0, 0.85, 0.08);
    group.add(body, patch);
    bodyParts.push(body, patch);

    headPivot.position.set(0, 0.96, 0.52);
    const headMesh = makePart(0.46, 0.46, 0.4, 0x5c422c);
    headMesh.position.set(0, 0, 0.18);
    const muzzle = makePart(0.32, 0.18, 0.12, 0xd4b5a7);
    muzzle.position.set(0, -0.1, 0.38);
    const hornL = makePart(0.08, 0.16, 0.08, 0xd9d2c7);
    hornL.position.set(-0.22, 0.22, 0.15);
    const hornR = makePart(0.08, 0.16, 0.08, 0xd9d2c7);
    hornR.position.set(0.22, 0.22, 0.15);
    headPivot.add(headMesh, muzzle, hornL, hornR);
    group.add(headPivot);
    bodyParts.push(headMesh, muzzle);

    const legCoords: [number, number][] = [
      [-0.22, 0.36],
      [0.22, 0.36],
      [-0.22, -0.36],
      [0.22, -0.36],
    ];
    for (const [lx, lz] of legCoords) {
      const leg = makePart(0.2, 0.52, 0.2, 0x4f3825);
      leg.position.set(lx, 0.26, lz);
      group.add(leg);
      legs.push(leg);
      bodyParts.push(leg);
    }
    return { group, legs, head: headPivot, bodyParts, width: 0.8, height: 1.35, maxHp: 12, hostile: false };
  }

  if (kind === 'zombie') {
    const torso = makePart(0.5, 0.72, 0.28, 0x2c8399);
    torso.position.set(0, 1.04, 0);
    group.add(torso);
    bodyParts.push(torso);

    headPivot.position.set(0, 1.4, 0);
    const headMesh = makePart(0.46, 0.46, 0.46, 0x4d8041);
    headMesh.position.set(0, 0.23, 0);
    const eyeL = makePart(0.09, 0.06, 0.04, 0x1a1a1a);
    eyeL.position.set(-0.11, 0.24, 0.23);
    const eyeR = makePart(0.09, 0.06, 0.04, 0x1a1a1a);
    eyeR.position.set(0.11, 0.24, 0.23);
    headPivot.add(headMesh, eyeL, eyeR);
    group.add(headPivot);
    bodyParts.push(headMesh);

    const armL = makePart(0.2, 0.65, 0.2, 0x4d8041);
    armL.position.set(-0.35, 1.24, 0.24);
    armL.rotation.x = -Math.PI / 2.2;
    const armR = makePart(0.2, 0.65, 0.2, 0x4d8041);
    armR.position.set(0.35, 1.24, 0.24);
    armR.rotation.x = -Math.PI / 2.2;
    group.add(armL, armR);
    bodyParts.push(armL, armR);

    const legL = makePart(0.22, 0.68, 0.22, 0x3b3e82);
    legL.position.set(-0.13, 0.34, 0);
    const legR = makePart(0.22, 0.68, 0.22, 0x3b3e82);
    legR.position.set(0.13, 0.34, 0);
    group.add(legL, legR);
    legs.push(legL, legR);
    bodyParts.push(legL, legR);

    return { group, legs, head: headPivot, bodyParts, width: 0.6, height: 1.88, maxHp: 20, hostile: true };
  }

  // Creeper
  const torso = makePart(0.46, 0.78, 0.28, 0x41a83b);
  torso.position.set(0, 0.72, 0);
  group.add(torso);
  bodyParts.push(torso);

  headPivot.position.set(0, 1.11, 0);
  const headMesh = makePart(0.46, 0.46, 0.46, 0x49b842);
  headMesh.position.set(0, 0.23, 0);
  const eyeL = makePart(0.09, 0.09, 0.04, 0x111111);
  eyeL.position.set(-0.11, 0.27, 0.23);
  const eyeR = makePart(0.09, 0.09, 0.04, 0x111111);
  eyeR.position.set(0.11, 0.27, 0.23);
  const mouth = makePart(0.16, 0.14, 0.04, 0x111111);
  mouth.position.set(0, 0.12, 0.23);
  headPivot.add(headMesh, eyeL, eyeR, mouth);
  group.add(headPivot);
  bodyParts.push(headMesh);

  const legCoords: [number, number][] = [
    [-0.14, 0.18],
    [0.14, 0.18],
    [-0.14, -0.18],
    [0.14, -0.18],
  ];
  for (const [lx, lz] of legCoords) {
    const leg = makePart(0.2, 0.36, 0.2, 0x358c30);
    leg.position.set(lx, 0.18, lz);
    group.add(leg);
    legs.push(leg);
    bodyParts.push(leg);
  }
  return { group, legs, head: headPivot, bodyParts, width: 0.58, height: 1.6, maxHp: 16, hostile: true };
}

export class MobManager {
  public mobs: MobEntity[] = [];
  public droppedItems: DroppedItem[] = [];
  public group = new THREE.Group();
  private nextId = 1;
  private spawnTimer = 0;

  public spawnMob(kind: MobKind, x: number, y: number, z: number): MobEntity {
    const built = buildMobModel(kind);
    const mob: MobEntity = {
      id: this.nextId++,
      kind,
      hostile: built.hostile,
      group: built.group,
      legs: built.legs,
      head: built.head,
      bodyParts: built.bodyParts,
      position: new THREE.Vector3(x, y, z),
      velocity: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      hp: built.maxHp,
      maxHp: built.maxHp,
      walkPhase: Math.random() * 10,
      aiTimer: 1 + Math.random() * 3,
      targetYaw: Math.random() * Math.PI * 2,
      moving: false,
      hurtTimer: 0,
      panicTimer: 0,
      attackCooldown: 0,
      fuseTimer: 0,
      width: built.width,
      height: built.height,
    };
    mob.group.position.copy(mob.position);
    this.group.add(mob.group);
    this.mobs.push(mob);
    return mob;
  }

  public spawnDroppedItem(itemId: ItemId, count: number, x: number, y: number, z: number) {
    const color =
      typeof itemId === 'number'
        ? itemId === BlockId.Grass
          ? 0x5c9c38
          : itemId === BlockId.Stone || itemId === BlockId.Cobblestone
            ? 0x7d7d7d
            : itemId === BlockId.Sand
              ? 0xdfd39c
              : itemId === BlockId.OakLog || itemId === BlockId.OakPlanks
                ? 0x9c6e3b
                : itemId === BlockId.DiamondOre
                  ? 0x4ce6e0
                  : itemId === BlockId.GoldOre
                    ? 0xf5d238
                    : 0x8a6446
        : itemId.includes('diamond')
          ? 0x4ce6e0
          : itemId.includes('gold')
            ? 0xf5d238
            : itemId.includes('iron')
              ? 0xd8d8d8
              : itemId === 'apple'
                ? 0xd42c2c
                : itemId === 'raw_pork'
                  ? 0xe87d7d
                  : 0x8f602b;

    const geo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.position.set(x, y, z);
    this.group.add(mesh);

    this.droppedItems.push({
      id: this.nextId++,
      itemId,
      count,
      mesh,
      position: new THREE.Vector3(x, y, z),
      velocity: new THREE.Vector3((Math.random() - 0.5) * 2.2, 3.2, (Math.random() - 0.5) * 2.2),
      age: 0,
    });
  }

  public hitMob(mob: MobEntity, damage: number, attackerPos: THREE.Vector3): boolean {
    mob.hp -= damage;
    mob.hurtTimer = 0.28;
    mob.panicTimer = 4.0;

    // Knockback
    _tmpVec.subVectors(mob.position, attackerPos);
    _tmpVec.y = 0;
    if (_tmpVec.lengthSq() > 0.001) _tmpVec.normalize();
    mob.velocity.x = _tmpVec.x * 5.2;
    mob.velocity.z = _tmpVec.z * 5.2;
    mob.velocity.y = 4.2;

    soundEngine.playHurt();

    if (mob.hp <= 0) {
      // Drop loot
      if (mob.kind === 'pig') {
        this.spawnDroppedItem('raw_pork', 1 + Math.floor(Math.random() * 2), mob.position.x, mob.position.y + 0.5, mob.position.z);
      } else if (mob.kind === 'sheep') {
        this.spawnDroppedItem(BlockId.Wool, 1, mob.position.x, mob.position.y + 0.5, mob.position.z);
      } else if (mob.kind === 'cow') {
        this.spawnDroppedItem('raw_pork', 1 + Math.floor(Math.random() * 2), mob.position.x, mob.position.y + 0.5, mob.position.z);
      } else if (mob.kind === 'zombie') {
        this.spawnDroppedItem('iron_ingot', 1, mob.position.x, mob.position.y + 0.5, mob.position.z);
      } else if (mob.kind === 'creeper') {
        this.spawnDroppedItem('coal', 2, mob.position.x, mob.position.y + 0.5, mob.position.z);
      }
      this.removeMob(mob);
      return true;
    }
    return false;
  }

  private removeMob(mob: MobEntity) {
    this.group.remove(mob.group);
    mob.bodyParts.forEach((p) => {
      p.geometry.dispose();
      (p.material as THREE.Material).dispose();
    });
    const idx = this.mobs.indexOf(mob);
    if (idx !== -1) this.mobs.splice(idx, 1);
  }

  public update(
    dt: number,
    world: VoxelWorld,
    playerPos: THREE.Vector3,
    isNight: boolean,
    isSurvival: boolean,
    onPlayerDamage: (amount: number) => void,
    onCreeperExplode: (pos: THREE.Vector3) => void,
    onPickupItem: (itemId: ItemId, count: number) => boolean
  ) {
    // 1. Natural mob spawning & despawning
    this.spawnTimer += dt;
    if (this.spawnTimer > 3.5) {
      this.spawnTimer = 0;
      if (this.mobs.length < 18) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 16 + Math.random() * 20;
        const sx = Math.floor(playerPos.x + Math.cos(angle) * dist);
        const sz = Math.floor(playerPos.z + Math.sin(angle) * dist);
        const sy = this.findSurfaceY(world, sx, sz);
        if (sy > 26) {
          const spawnHostile = isNight && isSurvival && Math.random() < 0.65;
          const kind: MobKind = spawnHostile
            ? Math.random() < 0.6
              ? 'zombie'
              : 'creeper'
            : (['pig', 'sheep', 'cow'] as MobKind[])[Math.floor(Math.random() * 3)];
          this.spawnMob(kind, sx + 0.5, sy + 0.05, sz + 0.5);
        }
      }
    }

    // 2. Update mobs
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      const distToPlayer = m.position.distanceTo(playerPos);
      if (distToPlayer > 68) {
        this.removeMob(m);
        continue;
      }

      if (m.hurtTimer > 0) m.hurtTimer -= dt;
      if (m.panicTimer > 0) m.panicTimer -= dt;
      if (m.attackCooldown > 0) m.attackCooldown -= dt;

      // Burn zombies at high noon
      if (m.kind === 'zombie' && !isNight && m.position.y > 27) {
        // Gentle daytime sun damage only if exposed to sky
        if (world.getBlock(m.position.x, m.position.y + 2, m.position.z) === BlockId.Air) {
          m.hp -= dt * 2.2;
          if (m.hp <= 0) {
            this.removeMob(m);
            continue;
          }
        }
      }

      // AI decisions
      if (m.hostile && isSurvival && distToPlayer < 16) {
        const dx = playerPos.x - m.position.x;
        const dz = playerPos.z - m.position.z;
        m.targetYaw = Math.atan2(dx, dz);
        m.moving = distToPlayer > 1.25;

        if (m.kind === 'zombie' && distToPlayer < 1.65 && m.attackCooldown <= 0) {
          m.attackCooldown = 1.1;
          onPlayerDamage(3);
        }

        if (m.kind === 'creeper') {
          if (distToPlayer < 2.6) {
            m.fuseTimer += dt;
            m.moving = false;
            const pulse = 1 + Math.sin(m.fuseTimer * 24) * 0.08;
            m.group.scale.set(pulse, 1 / pulse, pulse);
            if (m.fuseTimer > 1.45) {
              const expPos = m.position.clone();
              this.removeMob(m);
              onCreeperExplode(expPos);
              continue;
            }
          } else {
            m.fuseTimer = Math.max(0, m.fuseTimer - dt * 2);
            m.group.scale.set(1, 1, 1);
          }
        }
      } else {
        m.aiTimer -= dt;
        if (m.aiTimer <= 0) {
          m.aiTimer = m.panicTimer > 0 ? 0.6 : 1.8 + Math.random() * 3.0;
          m.moving = m.panicTimer > 0 ? true : Math.random() < 0.6;
          m.targetYaw = m.yaw + (Math.random() - 0.5) * 2.6;
        }
      }

      // Smooth turn
      let diff = m.targetYaw - m.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      m.yaw += diff * Math.min(1, dt * 6);
      m.group.rotation.y = m.yaw;

      const baseSpeed = m.kind === 'zombie' ? 2.5 : m.kind === 'creeper' ? 2.3 : m.panicTimer > 0 ? 3.2 : 1.6;
      const moveX = m.moving ? Math.sin(m.yaw) * baseSpeed : 0;
      const moveZ = m.moving ? Math.cos(m.yaw) * baseSpeed : 0;

      // Damping knockback + gravity
      m.velocity.x = THREE.MathUtils.lerp(m.velocity.x, moveX, Math.min(1, dt * 8));
      m.velocity.z = THREE.MathUtils.lerp(m.velocity.z, moveZ, Math.min(1, dt * 8));
      m.velocity.y -= 22 * dt;

      // Horizontal collision & auto-step up 1 block
      const nextX = m.position.x + m.velocity.x * dt;
      const nextZ = m.position.z + m.velocity.z * dt;
      const feetY = Math.floor(m.position.y + 0.05);
      const blocked = this.isSolidAt(world, nextX, feetY, nextZ) || this.isSolidAt(world, nextX, feetY + 1, nextZ);

      if (blocked) {
        const canJump =
          !this.isSolidAt(world, nextX, feetY + 1, nextZ) &&
          !this.isSolidAt(world, nextX, feetY + 2, nextZ);
        if (canJump && Math.abs(m.velocity.y) < 0.5) {
          m.velocity.y = 7.2;
        } else {
          m.targetYaw += Math.PI * 0.7;
          m.velocity.x = 0;
          m.velocity.z = 0;
        }
      } else {
        m.position.x = nextX;
        m.position.z = nextZ;
      }

      // Vertical physics
      m.position.y += m.velocity.y * dt;
      const groundY = Math.floor(m.position.y);
      if (this.isSolidAt(world, m.position.x, groundY, m.position.z) && m.velocity.y <= 0) {
        m.position.y = groundY + 1;
        m.velocity.y = 0;
      }
      if (world.getBlock(m.position.x, m.position.y + 0.2, m.position.z) === BlockId.Water) {
        m.velocity.y = Math.max(m.velocity.y, 1.8); // bob/swim in water
      }
      if (m.position.y < 1) {
        this.removeMob(m);
        continue;
      }

      m.group.position.copy(m.position);

      // Leg animation
      if (m.moving) {
        m.walkPhase += dt * 9;
        const swing = Math.sin(m.walkPhase) * 0.55;
        m.legs.forEach((leg, idx) => {
          leg.rotation.x = idx % 2 === 0 ? swing : -swing;
        });
      } else {
        m.legs.forEach((leg) => {
          leg.rotation.x *= 0.85;
        });
      }

      // Hurt red emissive flash
      const isHurt = m.hurtTimer > 0;
      const isCreeperFlash = m.kind === 'creeper' && m.fuseTimer > 0.2 && Math.floor(m.fuseTimer * 10) % 2 === 0;
      for (const part of m.bodyParts) {
        const mat = part.material as THREE.MeshStandardMaterial;
        if (isHurt) {
          mat.emissive.setHex(0xaa1111);
        } else if (isCreeperFlash) {
          mat.emissive.setHex(0xffffff);
        } else {
          mat.emissive.setHex(0x000000);
        }
      }
    }

    // 3. Update dropped items
    for (let i = this.droppedItems.length - 1; i >= 0; i--) {
      const item = this.droppedItems[i];
      item.age += dt;
      item.velocity.y -= 18 * dt;

      const nx = item.position.x + item.velocity.x * dt;
      const nz = item.position.z + item.velocity.z * dt;
      if (!this.isSolidAt(world, nx, item.position.y, nz)) {
        item.position.x = nx;
        item.position.z = nz;
      }
      item.position.y += item.velocity.y * dt;
      const gy = Math.floor(item.position.y - 0.14);
      if (this.isSolidAt(world, item.position.x, gy, item.position.z) && item.velocity.y < 0) {
        item.position.y = gy + 1.16;
        item.velocity.set(0, 0, 0);
      }

      // Magnetize toward player after 0.35s
      if (item.age > 0.35) {
        const dx = playerPos.x - item.position.x;
        const dy = playerPos.y + 0.9 - item.position.y;
        const dz = playerPos.z - item.position.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist < 2.2) {
          item.position.x += (dx / Math.max(0.1, dist)) * dt * 7;
          item.position.y += (dy / Math.max(0.1, dist)) * dt * 7;
          item.position.z += (dz / Math.max(0.1, dist)) * dt * 7;
        }
        if (dist < 0.85) {
          if (onPickupItem(item.itemId, item.count)) {
            soundEngine.playPickup();
            this.group.remove(item.mesh);
            item.mesh.geometry.dispose();
            (item.mesh.material as THREE.Material).dispose();
            this.droppedItems.splice(i, 1);
            continue;
          }
        }
      }

      if (item.age > 90) {
        this.group.remove(item.mesh);
        item.mesh.geometry.dispose();
        (item.mesh.material as THREE.Material).dispose();
        this.droppedItems.splice(i, 1);
        continue;
      }

      item.mesh.position.set(
        item.position.x,
        item.position.y + Math.sin(item.age * 3.5) * 0.08,
        item.position.z
      );
      item.mesh.rotation.y += dt * 2.2;
    }
  }

  private findSurfaceY(world: VoxelWorld, x: number, z: number): number {
    for (let y = 58; y >= 4; y--) {
      const b = world.getBlock(x, y, z);
      if (b !== BlockId.Air && b !== BlockId.Water && b !== BlockId.OakLeaves && b !== BlockId.BirchLeaves) {
        return y + 1;
      }
    }
    return 30;
  }

  private isSolidAt(world: VoxelWorld, x: number, y: number, z: number): boolean {
    const b = world.getBlock(x, y, z);
    return b !== BlockId.Air && BLOCKS[b].solid;
  }

  public dispose() {
    while (this.mobs.length > 0) this.removeMob(this.mobs[0]);
    for (const item of this.droppedItems) {
      this.group.remove(item.mesh);
      item.mesh.geometry.dispose();
      (item.mesh.material as THREE.Material).dispose();
    }
    this.droppedItems = [];
  }
}
