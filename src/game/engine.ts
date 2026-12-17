import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BlockId, BLOCKS, getItemDef, ItemId, ItemStack } from './blocks';
import { PlayerCharacter } from './character';
import { MobEntity, MobManager } from './mobs';
import { soundEngine } from './sound';
import { GameMode, SavedWorldData } from './storage';
import { buildProceduralTextures, TextureBundle } from './textures';
import { BiomeType, RaycastHit, VoxelWorld } from './world';

export type CameraMode = 'first' | 'third-back' | 'third-front';

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  hunger: number;
  maxHunger: number;
  oxygen: number;
  maxOxygen: number;
  mode: GameMode;
  flying: boolean;
  underwater: boolean;
  cameraMode: CameraMode;
  selectedSlot: number;
  fps: number;
  coords: [number, number, number];
  biome: BiomeType;
  timeOfDay: number; // 0..1 (0.25 = noon, 0.75 = midnight)
  dayCount: number;
  targetBlockName: string | null;
  pointerLocked: boolean;
  dead: boolean;
  damageFlash: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onInventoryChange: (inv: (ItemStack | null)[]) => void;
  onOpenModal: (modal: 'pause' | 'inventory' | 'crafting' | 'furnace') => void;
  onPointerLockChange: (locked: boolean) => void;
  onToast: (msg: string) => void;
}

interface BreakParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
  gravity: number;
}

interface CrumbleBlock {
  mesh: THREE.Mesh;
  overlay: THREE.Mesh;
  life: number;
  maxLife: number;
  spinX: number;
  spinY: number;
}

interface PlacePulse {
  lines: THREE.LineSegments;
  life: number;
  maxLife: number;
}

interface PrimedTNT {
  x: number;
  y: number;
  z: number;
  fuse: number;
  mesh: THREE.Mesh;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _vec3D = new THREE.Vector3();
const _lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _skyDay = new THREE.Color(0x7db9f5);
const _skySunset = new THREE.Color(0xe38452);
const _skyNight = new THREE.Color(0x0b1020);
const _skyUnderWater = new THREE.Color(0x16427a);

export class VoxelGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  public textures: TextureBundle;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private sunMesh: THREE.Mesh;
  private sunGlowMesh: THREE.Mesh;
  private moonMesh: THREE.Mesh;
  private starsPoints: THREE.Points;
  private cloudGroup: THREE.Group;

  private world: VoxelWorld | null = null;
  private mobs: MobManager;
  private highlightBox: THREE.LineSegments;
  private crackMesh: THREE.Mesh;
  private digTintMesh: THREE.Mesh;
  private character: PlayerCharacter;

  private unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private placeEdgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.03, 1.03, 1.03));
  private particles: BreakParticle[] = [];
  private crumbles: CrumbleBlock[] = [];
  private placePulses: PlacePulse[] = [];
  private primedTNTs: PrimedTNT[] = [];

  // Runtime state
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private hudTimer = 0;

  // Game session state
  public worldId = 'preview';
  public worldName = 'Preview';
  public mode: GameMode = 'survival';
  public isPlaying = false;
  public isModalOpen = false;
  public renderDistance = 4;
  public sensitivity = 1.0;

  // Player state
  public playerPos = new THREE.Vector3(8, 36, 8);
  private playerVel = new THREE.Vector3();
  private yaw = 0;
  private pitch = -0.15;
  private onGround = false;
  private flying = false;
  private sprinting = false;
  private crouching = false;
  private cameraMode: CameraMode = 'first';
  private fallStartY = 36;
  private wasFalling = false;
  private stepDist = 0;
  private smoothEyeY = 1.56;
  private walkBobPhase = 0;
  private smoothBobAmp = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private cloudDrift = 0;

  public health = 20;
  public maxHealth = 20;
  public hunger = 20;
  public maxHunger = 20;
  private hungerTick = 0;
  private regenTick = 0;
  public oxygen = 10;
  public maxOxygen = 10;
  private oxygenTick = 0;
  public dead = false;
  private damageFlash = 0;

  public timeOfDay = 0.22; // morning-noon
  public dayCount = 1;
  private titleOrbitAngle = 0;

  public inventory: (ItemStack | null)[] = Array(36).fill(null);
  public selectedSlot = 0;

  // Input & Mining
  private keys = new Set<string>();
  private mouseLeftDown = false;
  private mouseRightDown = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchJumpHeld = false;
  private touchSneakActive = false;
  private touchMining = false;
  private touchScreenDig = false;
  private touchDigClientX = 0;
  private touchDigClientY = 0;
  private lastTouchJumpTap = 0;
  private pointerLocked = false;
  private wasPointerLocked = false;
  private dragLooking = false;
  private dragMoved = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private lastSpaceTap = 0;
  private lastWTap = 0;
  private swingProgress = 0;
  private swingSpeed = 0;
  private eatCooldown = 0;
  private placeCooldown = 0;
  private attackCooldown = 0;

  private miningTargetKey: string | null = null;
  private creativeSnapDigKey: string | null = null;
  private creativeSnapDigHit: RaycastHit | null = null;
  private miningProgress = 0;
  private miningHitCooldown = 0;
  private digHitImpulse = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.outline = 'none';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.tabIndex = 0;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7db9f5);
    this.scene.fog = new THREE.FogExp2(0x7db9f5, 0.015);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(75, w / h, 0.08, 220);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.textures = buildProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // 3-point outdoor daylight rig
    this.hemiLight = new THREE.HemisphereLight(0xbbe1ff, 0x4f4334, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5db, 1.35);
    this.sunLight.position.set(40, 70, 30);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(this.isSoftwareGl ? 1024 : 2048, this.isSoftwareGl ? 1024 : 2048);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 140;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Sun, Moon, Stars, Clouds
    this.sunMesh = new THREE.Mesh(
      new THREE.BoxGeometry(9, 9, 9),
      new THREE.MeshBasicMaterial({ color: 0xfff2a6, fog: false })
    );
    this.sunGlowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(15, 15, 15),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.22, fog: false, depthWrite: false })
    );
    this.moonMesh = new THREE.Mesh(
      new THREE.BoxGeometry(7, 7, 7),
      new THREE.MeshBasicMaterial({ color: 0xdce6ff, fog: false })
    );
    this.scene.add(this.sunMesh, this.sunGlowMesh, this.moonMesh);

    const starPos = new Float32Array(450 * 3);
    for (let i = 0; i < 450; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.85 + 0.1);
      const r = 135;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starsPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, transparent: true, opacity: 0, fog: false })
    );
    this.scene.add(this.starsPoints);

    this.cloudGroup = this.buildClouds();
    this.scene.add(this.cloudGroup);

    // Mobs
    this.mobs = new MobManager();
    this.scene.add(this.mobs.group);

    // Block highlight wireframe
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006));
    this.highlightBox = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.75 })
    );
    this.highlightBox.visible = false;
    this.scene.add(this.highlightBox);

    // Mining crack & excavated tint overlays
    this.crackMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.01, 1.01, 1.01),
      new THREE.MeshBasicMaterial({
        map: this.textures.crackTextures[0],
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    this.crackMesh.visible = false;
    this.scene.add(this.crackMesh);

    this.digTintMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.006, 1.006, 1.006),
      new THREE.MeshBasicMaterial({
        color: 0x0a0705,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    this.digTintMesh.visible = false;
    this.scene.add(this.digTintMesh);

    // Articulated 3D Explorer character + first-person sleeved viewmodel
    this.character = new PlayerCharacter();
    this.character.group.visible = false;
    this.character.firstPersonGroup.visible = false;
    this.scene.add(this.character.group);
    this.camera.add(this.character.firstPersonGroup);

    // Load live preview world on boot so title screen has rich 3D backdrop
    this.loadPreviewWorld();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.loop();
  }

  private buildClouds(): THREE.Group {
    const group = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.86,
      fog: true,
    });
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const inst = new THREE.InstancedMesh(geo, cloudMat, 96);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 48; i++) {
      const cx = (Math.random() - 0.5) * 240;
      const cy = 56 + Math.random() * 5;
      const cz = (Math.random() - 0.5) * 240;
      const sw = 8 + Math.random() * 14;
      const sd = 6 + Math.random() * 11;
      dummy.position.set(cx, cy, cz);
      dummy.scale.set(sw, 1.8, sd);
      dummy.updateMatrix();
      inst.setMatrixAt(i * 2, dummy.matrix);

      // Puffy upper crown block on each cloud
      dummy.position.set(cx + (Math.random() - 0.5) * 2, cy + 1.4, cz + (Math.random() - 0.5) * 2);
      dummy.scale.set(sw * 0.62, 1.3, sd * 0.62);
      dummy.updateMatrix();
      inst.setMatrixAt(i * 2 + 1, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
    return group;
  }

  public loadPreviewWorld() {
    this.isPlaying = false;
    this.character.group.visible = false;
    this.character.firstPersonGroup.visible = false;
    this.highlightBox.visible = false;
    this.crackMesh.visible = false;
    this.digTintMesh.visible = false;
    this.exitPointerLock();

    this.cleanupWorld();
    this.world = new VoxelWorld('voxelcraft-home', 'default', this.textures.atlasTexture);
    this.scene.add(this.world.group);
    this.world.preloadInitialChunks(8, 8, 3);
    this.timeOfDay = 0.24;
  }

  public startWorld(data: SavedWorldData) {
    this.cleanupWorld();

    this.worldId = data.id;
    this.worldName = data.name;
    this.mode = data.mode;
    this.timeOfDay = data.timeOfDay ?? 0.22;
    this.health = data.health ?? 20;
    this.hunger = data.hunger ?? 20;
    this.oxygen = 10;
    this.dead = this.health <= 0;
    this.flying = false;
    this.inventory = data.inventory.map((s) => (s ? { ...s } : null));

    this.world = new VoxelWorld(data.seed, data.worldType, this.textures.atlasTexture, data.modifications);
    this.scene.add(this.world.group);

    let spawnX = data.playerPos[0];
    let spawnY = data.playerPos[1];
    let spawnZ = data.playerPos[2];
    this.world.preloadInitialChunks(spawnX, spawnZ, this.renderDistance);

    // If new world or embedded inside solid blocks, find surface safely
    if (spawnY <= 0 || this.isPlayerCollidingAt(spawnX, spawnY, spawnZ)) {
      spawnY = this.findSafeSurfaceY(spawnX, spawnZ);
    }

    this.playerPos.set(spawnX, spawnY, spawnZ);
    this.playerVel.set(0, 0, 0);
    this.fallStartY = spawnY;
    this.yaw = data.playerYaw ?? 0;
    this.pitch = data.playerPitch ?? -0.1;

    // Seed a few starter friendly mobs nearby
    for (let i = 0; i < 6; i++) {
      const mx = Math.floor(spawnX + (Math.random() - 0.5) * 26);
      const mz = Math.floor(spawnZ + (Math.random() - 0.5) * 26);
      const my = this.findSafeSurfaceY(mx + 0.5, mz + 0.5);
      if (my > 26) {
        const kinds = ['pig', 'sheep', 'cow'] as const;
        this.mobs.spawnMob(kinds[i % 3], mx + 0.5, my, mz + 0.5);
      }
    }

    this.isPlaying = true;
    this.isModalOpen = false;
    this.keys.clear();
    this.cameraMode = 'first';
    this.smoothEyeY = 1.56;
    this.walkBobPhase = 0;
    this.smoothBobAmp = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.character.group.visible = false;
    this.character.firstPersonGroup.visible = true;
    this.updateHeldItemVisual();
    this.callbacks.onInventoryChange([...this.inventory]);
    this.emitHud();
    window.focus();
    this.renderer.domElement.focus({ preventScroll: true });
  }

  public exportSaveData(): SavedWorldData | null {
    if (!this.world) return null;
    return {
      id: this.worldId,
      name: this.worldName,
      seed: this.world.seed,
      worldType: this.world.worldType,
      mode: this.mode,
      updatedAt: Date.now(),
      playerPos: [this.playerPos.x, this.playerPos.y, this.playerPos.z],
      playerYaw: this.yaw,
      playerPitch: this.pitch,
      health: this.health,
      hunger: this.hunger,
      timeOfDay: this.timeOfDay,
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      modifications: this.world.serializeModifications(),
    };
  }

  public respawn() {
    if (!this.world) return;
    const y = this.findSafeSurfaceY(8, 8);
    this.playerPos.set(8.5, y, 8.5);
    this.playerVel.set(0, 0, 0);
    this.fallStartY = y;
    this.health = 20;
    this.hunger = 20;
    this.oxygen = 10;
    this.dead = false;
    this.isModalOpen = false;
    this.requestPointerLock();
    this.emitHud();
  }

  public setMode(mode: GameMode) {
    this.mode = mode;
    if (mode === 'survival') {
      this.flying = false;
    }
    this.emitHud();
  }

  public setRenderDistance(r: number) {
    this.renderDistance = r;
    const fogMap: Record<number, number> = { 3: 0.022, 4: 0.015, 5: 0.011, 6: 0.008 };
    (this.scene.fog as THREE.FogExp2).density = fogMap[r] ?? 0.015;
  }

  public setSelectedSlot(slot: number) {
    this.selectedSlot = ((slot % 9) + 9) % 9;
    this.updateHeldItemVisual();
    this.emitHud();
  }

  public syncInventory(next: (ItemStack | null)[]) {
    this.inventory = next.map((s) => (s ? { ...s } : null));
    this.updateHeldItemVisual();
    this.callbacks.onInventoryChange([...this.inventory]);
  }

  public addItemToInventory(id: ItemId, count: number): boolean {
    const def = getItemDef(id);
    if (!def) return false;
    let remaining = count;

    // First stack onto existing
    if (def.maxStack > 1) {
      for (let i = 0; i < 36; i++) {
        const slot = this.inventory[i];
        if (slot && slot.id === id && slot.count < def.maxStack) {
          const add = Math.min(remaining, def.maxStack - slot.count);
          slot.count += add;
          remaining -= add;
          if (remaining <= 0) break;
        }
      }
    }

    // Then empty slots
    while (remaining > 0) {
      const emptyIdx = this.inventory.findIndex((s) => s === null);
      if (emptyIdx === -1) break;
      const add = Math.min(remaining, def.maxStack);
      this.inventory[emptyIdx] = { id, count: add };
      remaining -= add;
    }

    this.updateHeldItemVisual();
    this.callbacks.onInventoryChange([...this.inventory]);
    return remaining < count;
  }

  private updateHeldItemVisual() {
    const stack = this.inventory[this.selectedSlot];
    this.character.setHeldItem(stack ? stack.id : null);
  }

  public requestPointerLock() {
    if (!this.isPlaying || this.dead || this.isModalOpen) return;
    soundEngine.unlock();
    window.focus();
    this.renderer.domElement.focus({ preventScroll: true });
    try {
      const res = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Ignore pointer lock rejection in sandboxed iframes
    }
  }

  public exitPointerLock() {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
  }

  public setTouchMove(x: number, y: number) {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
    this.sprinting = this.touchMoveY > 0.88;
  }

  public addTouchLook(dx: number, dy: number) {
    if (!this.isPlaying || this.dead || this.isModalOpen) return;
    soundEngine.unlock();
    const sens = 0.0038 * this.sensitivity;
    this.yaw -= dx * sens;
    this.pitch -= dy * sens;
    this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));
  }

  public setTouchJump(active: boolean) {
    if (active && !this.touchJumpHeld && this.isPlaying && !this.isModalOpen && !this.dead) {
      soundEngine.unlock();
      this.jumpBufferTimer = 0.16;
      const now = performance.now();
      if (this.mode === 'creative' && now - this.lastTouchJumpTap < 300) {
        this.flying = !this.flying;
        this.playerVel.y = 0;
        this.callbacks.onToast(this.flying ? 'Flight Enabled' : 'Flight Disabled');
      }
      this.lastTouchJumpTap = now;
    }
    this.touchJumpHeld = active;
  }

  public setTouchSneak(active: boolean) {
    this.touchSneakActive = active;
  }

  public setTouchMining(active: boolean) {
    if (active && !this.touchMining && this.isPlaying && !this.isModalOpen && !this.dead) {
      soundEngine.unlock();
      this.triggerSwing(9.5);
      this.touchMining = true;
      this.tryHitMobOrStartMine();
      return;
    } else if (!active && this.touchMining) {
      this.touchMining = false;
      if (!this.touchScreenDig && !(this.mode === 'creative' && this.creativeSnapDigKey)) {
        this.resetMining();
      }
      return;
    }
    this.touchMining = active;
  }

  public setTouchScreenDig(active: boolean, clientX?: number, clientY?: number) {
    if (clientX !== undefined && clientY !== undefined) {
      this.touchDigClientX = clientX;
      this.touchDigClientY = clientY;
    }
    if (active && !this.touchScreenDig && this.isPlaying && !this.isModalOpen && !this.dead) {
      soundEngine.unlock();
      this.touchScreenDig = true;
      this.triggerSwing(9.5);
      this.tryHitMobOrStartMine();
    } else if (!active && this.touchScreenDig) {
      this.touchScreenDig = false;
      if (!this.touchMining && !(this.mode === 'creative' && this.creativeSnapDigKey)) {
        this.resetMining();
      }
    }
  }

  public updateTouchScreenDigPos(clientX: number, clientY: number) {
    this.touchDigClientX = clientX;
    this.touchDigClientY = clientY;
  }

  public triggerTouchUse(): boolean {
    if (!this.isPlaying || this.isModalOpen || this.dead) return false;
    soundEngine.unlock();
    return this.handleRightClick();
  }

  public triggerTouchPlaceAt(clientX?: number, clientY?: number): boolean {
    if (!this.isPlaying || this.isModalOpen || this.dead) return false;
    soundEngine.unlock();
    const screenHit =
      clientX !== undefined && clientY !== undefined
        ? this.getScreenRay(clientX, clientY, 7.5)
        : null;
    return this.handleRightClick(screenHit);
  }

  public toggleCameraMode() {
    if (!this.isPlaying || this.dead) return;
    const order: CameraMode[] = ['first', 'third-back', 'third-front'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.character.group.visible = this.cameraMode !== 'first';
    this.character.firstPersonGroup.visible = this.cameraMode === 'first';
    const labels: Record<CameraMode, string> = {
      first: 'Camera: First Person',
      'third-back': 'Camera: Third Person',
      'third-front': 'Camera: Front View',
    };
    this.callbacks.onToast(labels[this.cameraMode]);
    this.emitHud();
  }

  public openInventoryModal() {
    if (!this.isPlaying || this.dead) return;
    this.exitPointerLock();
    this.callbacks.onOpenModal('inventory');
  }

  public openPauseModal() {
    if (!this.isPlaying || this.dead) return;
    this.exitPointerLock();
    this.callbacks.onOpenModal('pause');
  }

  private findSafeSurfaceY(wx: number, wz: number): number {
    if (!this.world) return 32;
    const x = Math.floor(wx);
    const z = Math.floor(wz);
    for (let y = 58; y >= 4; y--) {
      const b = this.world.getBlock(x, y, z);
      if (b !== BlockId.Air && b !== BlockId.Water) {
        return y + 1.05;
      }
    }
    return 32;
  }

  private cleanupWorld() {
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }
    this.mobs.dispose();
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
    for (const c of this.crumbles) {
      this.scene.remove(c.mesh);
      this.scene.remove(c.overlay);
      (c.mesh.material as THREE.Material).dispose();
      (c.overlay.material as THREE.Material).dispose();
    }
    this.crumbles = [];
    for (const pp of this.placePulses) {
      this.scene.remove(pp.lines);
      (pp.lines.material as THREE.Material).dispose();
    }
    this.placePulses = [];
    for (const t of this.primedTNTs) {
      this.scene.remove(t.mesh);
      t.mesh.geometry.dispose();
      (t.mesh.material as THREE.Material).dispose();
    }
    this.primedTNTs = [];
  }

  // Event listeners
  private onResize = () => {
    const w = this.container.clientWidth || window.visualViewport?.width || window.innerWidth;
    const h = this.container.clientHeight || window.visualViewport?.height || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onOrientationChange = () => {
    this.onResize();
    window.setTimeout(this.onResize, 150);
  };

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLocked = locked;
    if (locked) {
      this.wasPointerLocked = true;
      this.dragLooking = false;
    } else {
      this.keys.clear();
      this.mouseLeftDown = false;
      this.mouseRightDown = false;
      this.resetMining();
      if (this.wasPointerLocked && this.isPlaying && !this.isModalOpen && !this.dead) {
        this.callbacks.onOpenModal('pause');
      }
      this.wasPointerLocked = false;
    }
    this.callbacks.onPointerLockChange(locked);
    this.emitHud();
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.isPlaying || this.dead || this.isModalOpen) return;
    const sens = 0.0022 * this.sensitivity;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch -= e.movementY * sens;
      this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));
    } else if (this.dragLooking) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        this.dragMoved = true;
      }
      this.yaw -= dx * sens * 1.4;
      this.pitch -= dy * sens * 1.4;
      this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (!this.isPlaying || this.dead || this.isModalOpen) return;
    soundEngine.unlock();
    this.renderer.domElement.focus({ preventScroll: true });

    if (!this.pointerLocked) {
      this.dragLooking = true;
      this.dragMoved = false;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.requestPointerLock();
    }

    if (e.button === 0) {
      this.mouseLeftDown = true;
      this.triggerSwing();
      this.tryHitMobOrStartMine();
    } else if (e.button === 2) {
      this.mouseRightDown = true;
      this.handleRightClick();
    } else if (e.button === 1) {
      e.preventDefault();
      this.handleMiddlePickBlock();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseLeftDown = false;
      if (!(this.mode === 'creative' && this.creativeSnapDigKey)) {
        this.resetMining();
      }
    } else if (e.button === 2) {
      this.mouseRightDown = false;
    }
    if (!this.mouseLeftDown && !this.mouseRightDown) {
      this.dragLooking = false;
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (!this.isPlaying || this.isModalOpen) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.setSelectedSlot(this.selectedSlot + dir);
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchJumpHeld = false;
    this.touchSneakActive = false;
    this.touchMining = false;
    this.touchScreenDig = false;
    this.dragLooking = false;
    this.creativeSnapDigKey = null;
    this.creativeSnapDigHit = null;
    this.resetMining();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.isPlaying) return;
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.replace('Digit', ''));
      if (n >= 1 && n <= 9 && !this.isModalOpen) {
        this.setSelectedSlot(n - 1);
      }
    }

    if (e.code === 'KeyE' && !this.dead) {
      e.preventDefault();
      if (this.isModalOpen) {
        this.callbacks.onOpenModal('inventory'); // App toggles close
      } else {
        this.exitPointerLock();
        this.callbacks.onOpenModal('inventory');
      }
      return;
    }

    if (e.code === 'F5' && !this.dead) {
      e.preventDefault();
      this.toggleCameraMode();
      return;
    }

    if (this.isModalOpen || this.dead) return;

    if (e.code === 'KeyQ') {
      const slot = this.inventory[this.selectedSlot];
      if (slot && this.world) {
        _lookEuler.set(this.pitch, this.yaw, 0, 'YXZ');
        _vec3A.set(0, 0, -1).applyEuler(_lookEuler).normalize();
        this.mobs.spawnDroppedItem(
          slot.id,
          1,
          this.playerPos.x + _vec3A.x * 1.1,
          this.playerPos.y + 1.3,
          this.playerPos.z + _vec3A.z * 1.1
        );
        slot.count -= 1;
        if (slot.count <= 0) this.inventory[this.selectedSlot] = null;
        this.updateHeldItemVisual();
        this.callbacks.onInventoryChange([...this.inventory]);
      }
    }

    if (e.code === 'Space' || e.code.startsWith('Arrow')) {
      e.preventDefault();
    }

    if (e.code === 'Space' && !e.repeat) {
      this.jumpBufferTimer = 0.14;
      const now = performance.now();
      if (this.mode === 'creative' && now - this.lastSpaceTap < 280) {
        this.flying = !this.flying;
        this.playerVel.y = 0;
        this.callbacks.onToast(this.flying ? 'Flight Enabled' : 'Flight Disabled');
      }
      this.lastSpaceTap = now;
    }

    if (e.code === 'KeyW' && !e.repeat) {
      const now = performance.now();
      if (now - this.lastWTap < 260) {
        this.sprinting = true;
      }
      this.lastWTap = now;
    }

    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyW') this.sprinting = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onWebGLContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private onWebGLContextRestored = () => {
    this.lastTime = performance.now();
    this.loop();
  };

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onOrientationChange);
    window.visualViewport?.addEventListener('resize', this.onResize);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onWebGLContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onWebGLContextRestored);
  }

  private triggerSwing(speed = 7.5) {
    this.swingProgress = 0.01;
    this.swingSpeed = speed;
  }

  private resetMining() {
    this.miningTargetKey = null;
    this.miningProgress = 0;
    this.miningHitCooldown = 0;
    this.digHitImpulse = 0;
    this.crackMesh.visible = false;
    this.crackMesh.scale.set(1, 1, 1);
    this.crackMesh.rotation.set(0, 0, 0);
    this.digTintMesh.visible = false;
    (this.highlightBox.material as THREE.LineBasicMaterial).color.setHex(0x111111);
    this.highlightBox.scale.set(1, 1, 1);
  }

  private getTargetRay(): RaycastHit | null {
    if (!this.world) return null;
    _lookEuler.set(this.pitch, this.yaw, 0, 'YXZ');
    _vec3A.set(0, 0, -1).applyEuler(_lookEuler).normalize();
    _vec3C.set(this.playerPos.x, this.playerPos.y + this.smoothEyeY, this.playerPos.z);
    return this.world.raycast(_vec3C, _vec3A, 5.5);
  }

  private getScreenRay(clientX: number, clientY: number, maxDist = 7.2): RaycastHit | null {
    if (!this.world) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    return this.world.raycast(_raycaster.ray.origin, _raycaster.ray.direction, maxDist);
  }

  private getActiveDigRay(): RaycastHit | null {
    if (this.touchScreenDig) {
      return this.getScreenRay(this.touchDigClientX, this.touchDigClientY, 7.2) ?? this.getTargetRay();
    }
    return this.getTargetRay();
  }

  private getTargetedMob(): MobEntity | null {
    _lookEuler.set(this.pitch, this.yaw, 0, 'YXZ');
    _vec3A.set(0, 0, -1).applyEuler(_lookEuler).normalize();
    _vec3C.set(this.playerPos.x, this.playerPos.y + this.smoothEyeY, this.playerPos.z);
    let best: MobEntity | null = null;
    let bestDist = 4.2;

    for (const mob of this.mobs.mobs) {
      _vec3B.set(mob.position.x, mob.position.y + mob.height * 0.55, mob.position.z);
      _vec3B.sub(_vec3C);
      const proj = _vec3B.dot(_vec3A);
      if (proj < 0 || proj > bestDist) continue;
      const perpSq = _vec3B.lengthSq() - proj * proj;
      const hitRad = Math.max(mob.width, mob.height * 0.5) * 0.85;
      if (perpSq <= hitRad * hitRad) {
        bestDist = proj;
        best = mob;
      }
    }
    return best;
  }

  private tryHitMobOrStartMine() {
    if (this.attackCooldown > 0) return;
    const mob = this.getTargetedMob();
    if (mob) {
      this.attackCooldown = 0.35;
      const held = this.inventory[this.selectedSlot];
      const def = getItemDef(held?.id);
      const dmg = def?.attackDamage ?? 2;
      this.mobs.hitMob(mob, dmg, this.playerPos);
      return;
    }

    const hit = this.getActiveDigRay();
    if (hit && this.world) {
      const bDef = BLOCKS[hit.block];
      if (bDef.hardness < 0) return;
      const key = `${hit.x},${hit.y},${hit.z}`;
      if (this.miningTargetKey !== key) {
        this.miningTargetKey = key;
        this.miningProgress = this.mode === 'creative' ? 0.14 : 0.04;
      }
      this.digHitImpulse = 1.0;
      this.miningHitCooldown = this.mode === 'creative' ? 0.09 : 0.17;
      soundEngine.playHit(bDef.soundGroup);
      this.spawnDigChips(hit.x, hit.y, hit.z, hit.nx, hit.ny, hit.nz, hit.block, 4);
      if (this.mode === 'creative') {
        this.creativeSnapDigKey = key;
        this.creativeSnapDigHit = { ...hit };
      }
    }
  }

  private handleRightClick(preferredHit?: RaycastHit | null): boolean {
    if (this.placeCooldown > 0 || !this.world) return false;
    this.placeCooldown = 0.13;

    const hit = preferredHit ?? this.getTargetRay();
    if (hit) {
      if (hit.block === BlockId.CraftingTable) {
        soundEngine.playClick();
        this.exitPointerLock();
        this.callbacks.onOpenModal('crafting');
        return true;
      }
      if (hit.block === BlockId.Furnace) {
        soundEngine.playClick();
        this.exitPointerLock();
        this.callbacks.onOpenModal('furnace');
        return true;
      }
      if (hit.block === BlockId.TNT) {
        this.igniteTNT(hit.x, hit.y, hit.z);
        return true;
      }
    }

    const slot = this.inventory[this.selectedSlot];
    if (!slot) return false;
    const def = getItemDef(slot.id);
    if (!def) return false;

    // Food consumption
    if (def.foodRestore && this.mode === 'survival' && this.hunger < this.maxHunger && this.eatCooldown <= 0) {
      this.eatCooldown = 0.45;
      this.hunger = Math.min(this.maxHunger, this.hunger + def.foodRestore);
      soundEngine.playEat();
      slot.count -= 1;
      if (slot.count <= 0) this.inventory[this.selectedSlot] = null;
      this.updateHeldItemVisual();
      this.callbacks.onInventoryChange([...this.inventory]);
      this.emitHud();
      return true;
    }

    // Block placement
    if (def.isBlock && hit) {
      const px = hit.x + hit.nx;
      const py = hit.y + hit.ny;
      const pz = hit.z + hit.nz;
      if (py < 0 || py >= 64) return false;
      if (this.blockOverlapsPlayer(px, py, pz)) return false;

      const blockId = slot.id as BlockId;
      this.world.setBlock(px, py, pz, blockId);
      soundEngine.playPlace(BLOCKS[blockId].soundGroup);
      this.spawnPlacePulse(px, py, pz);
      this.triggerSwing(8.5);

      if (this.mode === 'survival') {
        slot.count -= 1;
        if (slot.count <= 0) this.inventory[this.selectedSlot] = null;
        this.updateHeldItemVisual();
        this.callbacks.onInventoryChange([...this.inventory]);
      }
      return true;
    }
    return false;
  }

  private handleMiddlePickBlock() {
    const hit = this.getTargetRay();
    if (!hit) return;
    const drop = hit.block === BlockId.Grass ? BlockId.Grass : hit.block;
    if (this.mode === 'creative') {
      this.inventory[this.selectedSlot] = { id: drop, count: 64 };
      this.updateHeldItemVisual();
      this.callbacks.onInventoryChange([...this.inventory]);
    } else {
      const idx = this.inventory.findIndex((s, i) => i < 9 && s?.id === drop);
      if (idx !== -1) this.setSelectedSlot(idx);
    }
  }

  private igniteTNT(x: number, y: number, z: number) {
    if (!this.world) return;
    this.world.setBlock(x, y, z, BlockId.Air);
    soundEngine.playHit('grass');
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 1.02, 1.02),
      new THREE.MeshBasicMaterial({ color: 0xdd3322 })
    );
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.scene.add(mesh);
    this.primedTNTs.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, fuse: 2.2, mesh });
  }

  private triggerExplosion(x: number, y: number, z: number, radius = 3.6) {
    if (!this.world) return;
    soundEngine.playExplosion();
    const destroyed = this.world.explode(x, y, z, radius);
    for (let i = 0; i < destroyed.length; i += 2) {
      const b = destroyed[i];
      this.spawnBreakParticles(b.x, b.y, b.z, b.block, 3);
      if (b.block === BlockId.TNT) {
        this.igniteTNT(b.x, b.y, b.z);
      }
    }
    const dist = this.playerPos.distanceTo(_vec3A.set(x, y, z));
    if (this.mode === 'survival' && dist < radius * 1.8) {
      const dmg = Math.max(2, Math.round((1 - dist / (radius * 1.8)) * 14));
      this.damagePlayer(dmg);
    }
  }

  private getBlockChipColors(block: BlockId): number[] {
    return this.textures.blockPaletteColors[block] ?? [0x8b7d6b];
  }

  private spawnDigChips(
    bx: number,
    by: number,
    bz: number,
    nx: number,
    ny: number,
    nz: number,
    block: BlockId,
    count = 3
  ) {
    const palette = this.getBlockChipColors(block);
    const hasNormal = nx !== 0 || ny !== 0 || nz !== 0;
    const fx = bx + 0.5 + (hasNormal ? nx * 0.53 : 0);
    const fy = by + 0.5 + (hasNormal ? ny * 0.53 : 0.25);
    const fz = bz + 0.5 + (hasNormal ? nz * 0.53 : 0);

    for (let i = 0; i < count; i++) {
      const col = palette[Math.floor(Math.random() * palette.length)];
      const sz = 0.075 + Math.random() * 0.055;
      const mat = new THREE.MeshBasicMaterial({ color: col });
      const mesh = new THREE.Mesh(this.unitBoxGeo, mat);
      mesh.scale.set(sz, sz, sz);
      mesh.position.set(
        fx + (Math.random() - 0.5) * (nx === 0 ? 0.55 : 0.08),
        fy + (Math.random() - 0.5) * (ny === 0 ? 0.55 : 0.08),
        fz + (Math.random() - 0.5) * (nz === 0 ? 0.55 : 0.08)
      );
      this.scene.add(mesh);
      const maxLife = 0.28 + Math.random() * 0.16;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          nx * (1.2 + Math.random() * 1.8) + (Math.random() - 0.5) * 2.2,
          Math.max(0.8, ny * 2.2 + 1.4 + Math.random() * 1.8),
          nz * (1.2 + Math.random() * 1.8) + (Math.random() - 0.5) * 2.2
        ),
        life: maxLife,
        maxLife,
        baseScale: sz,
        gravity: 16,
      });
    }
  }

  private spawnCrumbleBlock(bx: number, by: number, bz: number, block: BlockId, stage: number) {
    const palette = this.getBlockChipColors(block);
    const col = palette[0] ?? 0x8b7d6b;
    const mesh = new THREE.Mesh(
      this.unitBoxGeo,
      new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: 0.92 })
    );
    mesh.position.set(bx + 0.5, by + 0.5, bz + 0.5);
    mesh.scale.set(0.96, 0.96, 0.96);

    const overlay = new THREE.Mesh(
      this.unitBoxGeo,
      new THREE.MeshBasicMaterial({
        map: this.textures.crackTextures[Math.min(9, Math.max(6, stage))],
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      })
    );
    overlay.position.copy(mesh.position);
    overlay.scale.set(0.98, 0.98, 0.98);

    this.scene.add(mesh, overlay);
    this.crumbles.push({
      mesh,
      overlay,
      life: 0.19,
      maxLife: 0.19,
      spinX: (Math.random() - 0.5) * 5,
      spinY: (Math.random() - 0.5) * 6,
    });
  }

  private spawnPlacePulse(bx: number, by: number, bz: number) {
    const mat = new THREE.LineBasicMaterial({
      color: 0x5ef29e,
      transparent: true,
      opacity: 0.95,
    });
    const lines = new THREE.LineSegments(this.placeEdgeGeo, mat);
    lines.position.set(bx + 0.5, by + 0.5, bz + 0.5);
    lines.scale.set(1.16, 1.16, 1.16);
    this.scene.add(lines);
    this.placePulses.push({ lines, life: 0.16, maxLife: 0.16 });
  }

  private spawnBreakParticles(bx: number, by: number, bz: number, block: BlockId, count = 16) {
    const palette = this.getBlockChipColors(block);
    for (let i = 0; i < count; i++) {
      const col = palette[Math.floor(Math.random() * palette.length)];
      const sz = 0.09 + Math.random() * 0.09;
      const mat = new THREE.MeshBasicMaterial({ color: col });
      const mesh = new THREE.Mesh(this.unitBoxGeo, mat);
      mesh.scale.set(sz, sz, sz);
      mesh.position.set(
        bx + 0.16 + Math.random() * 0.68,
        by + 0.16 + Math.random() * 0.68,
        bz + 0.16 + Math.random() * 0.68
      );
      this.scene.add(mesh);
      const maxLife = 0.45 + Math.random() * 0.3;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 4.8,
          2.1 + Math.random() * 3.8,
          (Math.random() - 0.5) * 4.8
        ),
        life: maxLife,
        maxLife,
        baseScale: sz,
        gravity: 16,
      });
    }

    // Soft rising dust puffs on block deletion
    for (let i = 0; i < 4; i++) {
      const sz = 0.18 + Math.random() * 0.08;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe6e2d8,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.unitBoxGeo, mat);
      mesh.scale.set(sz, sz, sz);
      mesh.position.set(
        bx + 0.25 + Math.random() * 0.5,
        by + 0.3 + Math.random() * 0.4,
        bz + 0.25 + Math.random() * 0.5
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.8 + Math.random() * 0.9, (Math.random() - 0.5) * 1.1),
        life: 0.32,
        maxLife: 0.32,
        baseScale: sz,
        gravity: -1.2,
      });
    }
  }

  private damagePlayer(amount: number) {
    if (this.mode !== 'survival' || this.dead) return;
    this.health = Math.max(0, this.health - amount);
    this.damageFlash = 1.0;
    soundEngine.playHurt();
    if (this.health <= 0) {
      this.dead = true;
      this.exitPointerLock();
    }
    this.emitHud();
  }

  private blockOverlapsPlayer(bx: number, by: number, bz: number): boolean {
    const hw = 0.29;
    const pMinX = this.playerPos.x - hw;
    const pMaxX = this.playerPos.x + hw;
    const pMinY = this.playerPos.y;
    const pMaxY = this.playerPos.y + 1.72;
    const pMinZ = this.playerPos.z - hw;
    const pMaxZ = this.playerPos.z + hw;

    return pMaxX > bx && pMinX < bx + 1 && pMaxY > by && pMinY < by + 1 && pMaxZ > bz && pMinZ < bz + 1;
  }

  private isPlayerCollidingAt(x: number, y: number, z: number): boolean {
    if (!this.world) return false;
    const hw = 0.29;
    const h = this.crouching ? 1.45 : 1.72;
    const minX = Math.floor(x - hw);
    const maxX = Math.floor(x + hw);
    const minY = Math.floor(y + 0.001);
    const maxY = Math.floor(y + h - 0.001);
    const minZ = Math.floor(z - hw);
    const maxZ = Math.floor(z + hw);

    for (let yy = minY; yy <= maxY; yy++) {
      for (let zz = minZ; zz <= maxZ; zz++) {
        for (let xx = minX; xx <= maxX; xx++) {
          const b = this.world.getBlock(xx, yy, zz);
          if (b !== BlockId.Air && BLOCKS[b].solid) return true;
        }
      }
    }
    return false;
  }

  // Main render & physics tick
  private loop = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // FPS tracking
    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    this.updateDayNight(dt);

    if (this.isPlaying) {
      this.updatePlayer(dt);
      this.updateMining(dt);
      this.updateParticlesAndTNT(dt);

      if (this.world) {
        this.world.updateChunksAround(this.playerPos.x, this.playerPos.z, this.renderDistance, 3);
        const isNight = this.timeOfDay > 0.52 && this.timeOfDay < 0.98;
        this.mobs.update(
          dt,
          this.world,
          this.playerPos,
          isNight,
          this.mode === 'survival',
          (dmg) => this.damagePlayer(dmg),
          (pos) => this.triggerExplosion(pos.x, pos.y, pos.z, 3.4),
          (id, count) => this.addItemToInventory(id, count)
        );
      }

      this.hudTimer += dt;
      if (this.hudTimer >= 0.1) {
        this.hudTimer = 0;
        this.emitHud();
      }
    } else {
      // Title screen slow scenic orbit over spawn
      this.titleOrbitAngle += dt * 0.08;
      const r = 24;
      const cx = 8 + Math.cos(this.titleOrbitAngle) * r;
      const cz = 8 + Math.sin(this.titleOrbitAngle) * r;
      this.camera.position.set(cx, 44, cz);
      this.camera.lookAt(8, 30, 8);
      if (this.world) {
        this.world.updateChunksAround(8, 8, 3, 2);
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateDayNight(dt: number) {
    if (this.isPlaying && !this.isModalOpen) {
      this.timeOfDay += dt / 360; // 6-minute full day/night cycle
      if (this.timeOfDay >= 1) {
        this.timeOfDay -= 1;
        this.dayCount++;
      }
    }

    const angle = this.timeOfDay * Math.PI * 2; // 0 = sunrise, 0.25 = noon, 0.5 = sunset, 0.75 = midnight
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle);
    const center = this.isPlaying ? this.playerPos : _vec3A.set(8, 30, 8);

    this.sunMesh.position.set(center.x + sunX * 110, center.y + sunY * 110, center.z - 25);
    this.sunGlowMesh.position.copy(this.sunMesh.position);
    this.moonMesh.position.set(center.x - sunX * 110, center.y - sunY * 110, center.z + 25);

    // Snap directional shadow camera target to world-space texels so shadows never crawl while moving
    const shadowStep = 0.25;
    const snapX = Math.round(center.x / shadowStep) * shadowStep;
    const snapY = Math.round(center.y / shadowStep) * shadowStep;
    const snapZ = Math.round(center.z / shadowStep) * shadowStep;
    this.sunLight.position.set(snapX + sunX * 45, snapY + Math.max(8, sunY * 55), snapZ + 18);
    this.sunLight.target.position.set(snapX, snapY, snapZ);

    // Sky & lighting interpolation
    const daylight = THREE.MathUtils.clamp((sunY + 0.15) / 0.55, 0, 1);
    const horizonGlow = Math.max(0, 1 - Math.abs(sunY) * 3.5);

    const feetBlock = this.world ? this.world.getBlock(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z) : BlockId.Air;
    const underwater = this.isPlaying && feetBlock === BlockId.Water;

    if (underwater) {
      _colorA.copy(_skyUnderWater);
      (this.scene.fog as THREE.FogExp2).density = 0.085;
    } else {
      _colorA.copy(_skyNight).lerp(_skyDay, daylight);
      if (horizonGlow > 0.01) {
        _colorA.lerp(_skySunset, horizonGlow * 0.55);
      }
      const fogMap: Record<number, number> = { 3: 0.022, 4: 0.015, 5: 0.011, 6: 0.008 };
      (this.scene.fog as THREE.FogExp2).density = fogMap[this.renderDistance] ?? 0.015;
    }

    (this.scene.background as THREE.Color).copy(_colorA);
    (this.scene.fog as THREE.FogExp2).color.copy(_colorA);

    this.sunLight.intensity = 0.12 + daylight * 1.3;
    _colorB.setHex(0xfff5db).lerp(_colorA.setHex(0xff9b54), horizonGlow * 0.7);
    this.sunLight.color.copy(_colorB);
    this.hemiLight.intensity = 0.28 + daylight * 0.62;
    (this.starsPoints.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - daylight * 1.6);
    this.starsPoints.position.copy(center);

    this.sunGlowMesh.visible = sunY > -0.25;
    (this.sunGlowMesh.material as THREE.MeshBasicMaterial).opacity = 0.16 + horizonGlow * 0.18;

    // Drift clouds gently without modulo jump
    this.cloudDrift = (this.cloudDrift + dt * 1.1) % 120;
    this.cloudGroup.position.x = this.cloudDrift - 60;
  }

  private updatePlayer(dt: number) {
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.placeCooldown > 0) this.placeCooldown -= dt;
    if (this.eatCooldown > 0) this.eatCooldown -= dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);

    if (this.dead) return;

    this.crouching = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSneakActive;
    if (this.keys.has('ControlLeft') || this.keys.has('KeyR')) this.sprinting = true;

    const inWater =
      !!this.world &&
      (this.world.getBlock(this.playerPos.x, this.playerPos.y + 0.3, this.playerPos.z) === BlockId.Water ||
        this.world.getBlock(this.playerPos.x, this.playerPos.y + 1.3, this.playerPos.z) === BlockId.Water);
    const headUnderWater =
      !!this.world &&
      this.world.getBlock(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z) === BlockId.Water;

    // Oxygen & Hunger & Health Regen
    if (this.mode === 'survival') {
      if (headUnderWater) {
        this.oxygenTick += dt;
        if (this.oxygenTick >= 1.1) {
          this.oxygenTick = 0;
          if (this.oxygen > 0) {
            this.oxygen--;
          } else {
            this.damagePlayer(2);
          }
        }
      } else {
        this.oxygen = this.maxOxygen;
        this.oxygenTick = 0;
      }

      this.hungerTick += dt * (this.sprinting ? 2.4 : 1);
      if (this.hungerTick >= 18) {
        this.hungerTick = 0;
        if (this.hunger > 0) this.hunger--;
      }

      if (this.hunger >= 17 && this.health < this.maxHealth) {
        this.regenTick += dt;
        if (this.regenTick >= 2.5) {
          this.regenTick = 0;
          this.health = Math.min(this.maxHealth, this.health + 1);
        }
      } else if (this.hunger === 0) {
        this.regenTick += dt;
        if (this.regenTick >= 3.5 && this.health > 1) {
          this.regenTick = 0;
          this.damagePlayer(1);
        }
      }
    }

    // Horizontal input relative to yaw (supports keyboard + touch thumbstick)
    let moveF = 0;
    let moveR = 0;
    if (!this.isModalOpen) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;
      moveF += this.touchMoveY;
      moveR += this.touchMoveX;
    }

    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let wishX = forwardX * moveF + rightX * moveR;
    let wishZ = forwardZ * moveF + rightZ * moveR;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 0) {
      wishX /= wishLen;
      wishZ /= wishLen;
    } else {
      this.sprinting = false;
    }

    let speed = 4.6;
    if (this.flying) speed = this.sprinting ? 14 : 9.5;
    else if (inWater) speed = 2.8;
    else if (this.crouching) speed = 2.1;
    else if (this.sprinting && (this.mode === 'creative' || this.hunger > 4)) speed = 6.7;

    // Smooth FOV sprint transition
    const targetFov = this.sprinting && wishLen > 0 ? 84 : 75;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }

    // Coyote time & jump buffer for responsive jumping
    if (this.onGround) {
      this.coyoteTimer = 0.12;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    const jumpHeld = this.keys.has('Space') || this.touchJumpHeld;
    if (jumpHeld && !this.flying && !inWater) {
      this.jumpBufferTimer = Math.max(this.jumpBufferTimer, 0.06);
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    const accel = this.onGround || this.flying ? 16 : 6.5;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wishX * speed, accel, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wishZ * speed, accel, dt);

    if (this.flying) {
      let vy = 0;
      if (jumpHeld) vy += 7.5;
      if (this.crouching) vy -= 7.5;
      this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, vy, 12, dt);
    } else if (inWater) {
      this.playerVel.y -= 7 * dt;
      if (jumpHeld) this.playerVel.y = 3.9;
      this.playerVel.y = Math.max(-3.5, Math.min(4.5, this.playerVel.y));
    } else {
      this.playerVel.y -= 25 * dt;
      if (this.coyoteTimer > 0 && this.jumpBufferTimer > 0) {
        this.playerVel.y = 8.45;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
      }
    }

    // Escape safety if ever embedded inside a solid block
    if (this.isPlayerCollidingAt(this.playerPos.x, this.playerPos.y, this.playerPos.z)) {
      this.playerPos.y = Math.ceil(this.playerPos.y) + 0.05;
      this.playerVel.y = Math.max(0, this.playerVel.y);
    }

    // Sub-stepped physics & smooth 1-block auto-step up hills
    const subSteps = dt > 0.022 ? 2 : 1;
    const stepDt = dt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      // Move & Collide X
      const nextX = this.playerPos.x + this.playerVel.x * stepDt;
      if (!this.isPlayerCollidingAt(nextX, this.playerPos.y, this.playerPos.z)) {
        if (
          this.crouching &&
          this.onGround &&
          !this.flying &&
          !this.isPlayerCollidingAt(nextX, this.playerPos.y - 0.5, this.playerPos.z)
        ) {
          this.playerVel.x = 0;
        } else {
          this.playerPos.x = nextX;
        }
      } else if (
        !this.crouching &&
        !this.flying &&
        (this.onGround || this.coyoteTimer > 0) &&
        !this.isPlayerCollidingAt(nextX, this.playerPos.y + 1.05, this.playerPos.z)
      ) {
        const steppedY = Math.floor(this.playerPos.y) + 1.0;
        this.smoothEyeY -= steppedY - this.playerPos.y;
        this.playerPos.y = steppedY;
        this.playerPos.x = nextX;
      } else {
        this.playerVel.x = 0;
      }

      // Move & Collide Z
      const nextZ = this.playerPos.z + this.playerVel.z * stepDt;
      if (!this.isPlayerCollidingAt(this.playerPos.x, this.playerPos.y, nextZ)) {
        if (
          this.crouching &&
          this.onGround &&
          !this.flying &&
          !this.isPlayerCollidingAt(this.playerPos.x, this.playerPos.y - 0.5, nextZ)
        ) {
          this.playerVel.z = 0;
        } else {
          this.playerPos.z = nextZ;
        }
      } else if (
        !this.crouching &&
        !this.flying &&
        (this.onGround || this.coyoteTimer > 0) &&
        !this.isPlayerCollidingAt(this.playerPos.x, this.playerPos.y + 1.05, nextZ)
      ) {
        const steppedY = Math.floor(this.playerPos.y) + 1.0;
        this.smoothEyeY -= steppedY - this.playerPos.y;
        this.playerPos.y = steppedY;
        this.playerPos.z = nextZ;
      } else {
        this.playerVel.z = 0;
      }

      // Move & Collide Y (keep grounded players rock-steady without micro-falling)
      const groundedRest =
        !this.flying &&
        !inWater &&
        this.playerVel.y <= 0 &&
        this.isPlayerCollidingAt(this.playerPos.x, this.playerPos.y - 0.025, this.playerPos.z);

      if (groundedRest) {
        if (!this.onGround && this.wasFalling && this.mode === 'survival') {
          const fallDist = this.fallStartY - this.playerPos.y;
          if (fallDist > 3.6) {
            this.damagePlayer(Math.floor(fallDist - 3));
          }
        }
        this.onGround = true;
        this.wasFalling = false;
        this.playerVel.y = 0;
        const fracY = this.playerPos.y - Math.floor(this.playerPos.y);
        if (fracY < 0.03) {
          this.playerPos.y = Math.floor(this.playerPos.y);
        }
      } else {
        const nextY = this.playerPos.y + this.playerVel.y * stepDt;
        if (!this.isPlayerCollidingAt(this.playerPos.x, nextY, this.playerPos.z)) {
          this.playerPos.y = nextY;
          this.onGround = false;
          if (!this.wasFalling && this.playerVel.y < -1) {
            this.wasFalling = true;
            this.fallStartY = this.playerPos.y;
          }
        } else {
          if (this.playerVel.y < 0) {
            this.onGround = true;
            if (this.wasFalling && !inWater && !this.flying) {
              const fallDist = this.fallStartY - this.playerPos.y;
              if (fallDist > 3.6 && this.mode === 'survival') {
                this.damagePlayer(Math.floor(fallDist - 3));
              }
            }
            this.wasFalling = false;
            this.playerPos.y = Math.floor(nextY) + 1.0;
          }
          this.playerVel.y = 0;
        }
      }
    }

    // Footstep sound & continuous-phase view bobbing
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.onGround && horizSpeed > 0.6 && this.world) {
      this.stepDist += horizSpeed * dt;
      if (this.stepDist > 1.75) {
        this.stepDist = 0;
        const under = this.world.getBlock(this.playerPos.x, this.playerPos.y - 0.2, this.playerPos.z);
        soundEngine.playStep(inWater ? 'water' : BLOCKS[under]?.soundGroup ?? 'grass');
      }
    }

    // Hand swing animation timer
    if (this.swingProgress > 0) {
      this.swingProgress += dt * this.swingSpeed;
      if (this.swingProgress >= Math.PI) {
        this.swingProgress = 0;
      }
    }

    // Smooth damped eye height & accumulated bob phase
    const targetEyeY = this.crouching ? 1.32 : 1.56;
    this.smoothEyeY = THREE.MathUtils.damp(this.smoothEyeY, targetEyeY, 16, dt);
    if (horizSpeed > 0.15) {
      this.walkBobPhase += horizSpeed * dt * 2.15;
    }
    const targetBobAmp =
      this.onGround && !this.flying && horizSpeed > 0.35 ? Math.min(1, horizSpeed / 5.5) * 0.038 : 0;
    this.smoothBobAmp = THREE.MathUtils.damp(this.smoothBobAmp, targetBobAmp, 12, dt);
    const bob = Math.sin(this.walkBobPhase) * this.smoothBobAmp;

    // Update 3D Explorer character + first-person viewmodel
    this.character.group.position.copy(this.playerPos);
    this.character.updateAnimation(
      dt,
      horizSpeed,
      this.onGround,
      inWater,
      this.crouching,
      this.swingProgress,
      this.yaw,
      this.pitch
    );

    // Update Camera position + orientation (1st / 3rd-back / 3rd-front)
    _vec3C.set(this.playerPos.x, this.playerPos.y + this.smoothEyeY + bob, this.playerPos.z);
    if (this.cameraMode === 'first') {
      this.camera.position.copy(_vec3C);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    } else {
      _lookEuler.set(this.pitch, this.yaw, 0, 'YXZ');
      _vec3D.set(0, 0, -1).applyEuler(_lookEuler).normalize();
      const maxDist = this.cameraMode === 'third-back' ? 3.8 : 3.5;
      if (this.cameraMode === 'third-back') {
        _vec3D.negate();
      }
      let camDist = maxDist;
      if (this.world) {
        const camHit = this.world.raycast(_vec3C, _vec3D, maxDist);
        if (camHit) {
          _vec3A.set(camHit.x + 0.5, camHit.y + 0.5, camHit.z + 0.5);
          camDist = Math.max(0.6, _vec3C.distanceTo(_vec3A) - 0.55);
        }
      }
      this.camera.position.copy(_vec3C).addScaledVector(_vec3D, camDist);
      this.camera.lookAt(_vec3C);
    }

    // Block target outline
    const hit = this.getTargetRay();
    if (hit && !this.isModalOpen) {
      this.highlightBox.visible = true;
      this.highlightBox.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else {
      this.highlightBox.visible = false;
    }
  }

  private updateMining(dt: number) {
    const isHoldingDig =
      !this.isModalOpen &&
      !this.dead &&
      (this.touchMining ||
        this.touchScreenDig ||
        (this.mouseLeftDown && (this.pointerLocked || !this.dragMoved)));
    const isSnapDig =
      this.mode === 'creative' &&
      this.creativeSnapDigKey !== null &&
      !this.isModalOpen &&
      !this.dead;

    if (!isHoldingDig && !isSnapDig) {
      if (this.miningTargetKey !== null) {
        this.resetMining();
      }
      return;
    }

    let hit = isHoldingDig ? this.getActiveDigRay() : this.creativeSnapDigHit;
    if (!hit || !this.world) {
      this.creativeSnapDigKey = null;
      this.creativeSnapDigHit = null;
      this.resetMining();
      return;
    }

    // Verify block still exists for snap-dig continuation
    const liveBlock = this.world.getBlock(hit.x, hit.y, hit.z);
    if (liveBlock === BlockId.Air || liveBlock === BlockId.Water) {
      this.creativeSnapDigKey = null;
      this.creativeSnapDigHit = null;
      this.resetMining();
      return;
    }
    hit = { ...hit, block: liveBlock };

    const def = BLOCKS[hit.block];
    if (def.hardness < 0) {
      this.creativeSnapDigKey = null;
      this.creativeSnapDigHit = null;
      this.resetMining();
      return;
    }

    const key = `${hit.x},${hit.y},${hit.z}`;
    if (this.miningTargetKey !== key) {
      this.miningTargetKey = key;
      this.miningProgress = this.mode === 'creative' ? 0.12 : 0.03;
      this.digHitImpulse = 1.0;
      if (this.mode === 'creative') {
        this.creativeSnapDigKey = key;
        this.creativeSnapDigHit = { ...hit };
      }
    }

    // Tool speed calculation (Creative runs an ultra-snappy 0.24s animated dig)
    const held = this.inventory[this.selectedSlot];
    const heldDef = getItemDef(held?.id);
    let rate = 1.0 / def.hardness;
    if (this.mode === 'creative') {
      rate = 1.0 / 0.24;
    } else if (heldDef?.toolKind && heldDef.toolKind === def.preferredTool) {
      rate = (heldDef.miningSpeed ?? 2.0) / def.hardness;
    }

    this.miningProgress += dt * rate;
    this.digHitImpulse = Math.max(0, this.digHitImpulse - dt * 8.5);

    this.miningHitCooldown -= dt;
    if (this.miningHitCooldown <= 0) {
      this.miningHitCooldown = this.mode === 'creative' ? 0.085 : 0.16;
      soundEngine.playHit(def.soundGroup);
      this.triggerSwing(10.5);
      this.digHitImpulse = 1.0;
      this.spawnDigChips(hit.x, hit.y, hit.z, hit.nx, hit.ny, hit.nz, hit.block, 3);
    }

    const stage = Math.min(9, Math.floor(this.miningProgress * 10));
    const mat = this.crackMesh.material as THREE.MeshBasicMaterial;
    if (mat.map !== this.textures.crackTextures[stage]) {
      mat.map = this.textures.crackTextures[stage];
      mat.needsUpdate = true;
    }

    // Excavating vibration + inward dent + hot fracture highlight
    const jitter = this.digHitImpulse * 0.018;
    const jx = (Math.random() - 0.5) * jitter;
    const jy = (Math.random() - 0.5) * jitter;
    const jz = (Math.random() - 0.5) * jitter;
    const dentScale = 1.012 - this.miningProgress * 0.075 - this.digHitImpulse * 0.032;

    this.crackMesh.position.set(hit.x + 0.5 + jx, hit.y + 0.5 + jy, hit.z + 0.5 + jz);
    this.crackMesh.scale.set(dentScale, dentScale, dentScale);
    this.crackMesh.visible = true;

    this.digTintMesh.position.copy(this.crackMesh.position);
    this.digTintMesh.scale.set(dentScale * 0.996, dentScale * 0.996, dentScale * 0.996);
    (this.digTintMesh.material as THREE.MeshBasicMaterial).opacity = 0.08 + this.miningProgress * 0.28;
    this.digTintMesh.visible = true;

    this.highlightBox.visible = true;
    this.highlightBox.position.copy(this.crackMesh.position);
    this.highlightBox.scale.set(dentScale, dentScale, dentScale);
    (this.highlightBox.material as THREE.LineBasicMaterial).color
      .setHex(0xf59e0b)
      .lerp(_colorB.setHex(0xff3b1f), this.miningProgress);

    if (this.miningProgress >= 1.0) {
      soundEngine.playBreak(def.soundGroup);
      this.spawnCrumbleBlock(hit.x, hit.y, hit.z, hit.block, stage);
      this.spawnBreakParticles(hit.x, hit.y, hit.z, hit.block, 18);
      this.world.setBlock(hit.x, hit.y, hit.z, BlockId.Air);

      if (this.mode === 'survival') {
        const toolTier = heldDef?.toolKind === def.preferredTool ? (heldDef.toolTier ?? 0) : 0;
        const canHarvest = def.minTier === 0 || toolTier >= def.minTier;
        if (canHarvest && def.dropItem !== null) {
          if (hit.block === BlockId.OakLeaves || hit.block === BlockId.BirchLeaves || hit.block === BlockId.SpruceLeaves) {
            if (Math.random() < 0.22) {
              this.mobs.spawnDroppedItem('apple', 1, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
            }
          } else {
            this.mobs.spawnDroppedItem(def.dropItem, def.dropCount ?? 1, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
          }
        }
      } else {
        this.attackCooldown = 0.1;
      }

      this.creativeSnapDigKey = null;
      this.creativeSnapDigHit = null;
      this.resetMining();
    }
  }

  private updateParticlesAndTNT(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 6;
      const t = Math.max(0, p.life / p.maxLife);
      const sc = p.baseScale * (0.35 + t * 0.65);
      p.mesh.scale.set(sc, sc, sc);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.crumbles.length - 1; i >= 0; i--) {
      const c = this.crumbles[i];
      c.life -= dt;
      const t = Math.max(0, c.life / c.maxLife);
      const sc = 0.12 + t * 0.84;
      c.mesh.scale.set(sc, sc * (0.6 + t * 0.4), sc);
      c.mesh.position.y -= dt * 0.55;
      c.mesh.rotation.x += c.spinX * dt;
      c.mesh.rotation.y += c.spinY * dt;
      c.overlay.position.copy(c.mesh.position);
      c.overlay.rotation.copy(c.mesh.rotation);
      c.overlay.scale.set(sc * 1.02, sc * (0.6 + t * 0.4) * 1.02, sc * 1.02);
      (c.mesh.material as THREE.MeshLambertMaterial).opacity = t * 0.9;
      (c.overlay.material as THREE.MeshBasicMaterial).opacity = t * 0.95;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        this.scene.remove(c.overlay);
        (c.mesh.material as THREE.Material).dispose();
        (c.overlay.material as THREE.Material).dispose();
        this.crumbles.splice(i, 1);
      }
    }

    for (let i = this.placePulses.length - 1; i >= 0; i--) {
      const pp = this.placePulses[i];
      pp.life -= dt;
      const t = Math.max(0, pp.life / pp.maxLife);
      const sc = 1.0 + t * 0.16;
      pp.lines.scale.set(sc, sc, sc);
      (pp.lines.material as THREE.LineBasicMaterial).opacity = t;
      if (pp.life <= 0) {
        this.scene.remove(pp.lines);
        (pp.lines.material as THREE.Material).dispose();
        this.placePulses.splice(i, 1);
      }
    }

    for (let i = this.primedTNTs.length - 1; i >= 0; i--) {
      const t = this.primedTNTs[i];
      t.fuse -= dt;
      const flash = Math.floor(t.fuse * 10) % 2 === 0;
      (t.mesh.material as THREE.MeshBasicMaterial).color.setHex(flash ? 0xffffff : 0xdd3322);
      const s = 1 + Math.sin(t.fuse * 20) * 0.06;
      t.mesh.scale.set(s, s, s);
      if (t.fuse <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        (t.mesh.material as THREE.Material).dispose();
        this.primedTNTs.splice(i, 1);
        this.triggerExplosion(t.x, t.y, t.z, 3.8);
      }
    }
  }

  private emitHud() {
    const hit = this.isPlaying ? this.getTargetRay() : null;
    const biome = this.world ? this.world.getBiomeAt(this.playerPos.x, this.playerPos.z) : 'Plains';
    const underwater =
      !!this.world &&
      this.world.getBlock(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z) === BlockId.Water;

    this.callbacks.onHudUpdate({
      health: this.health,
      maxHealth: this.maxHealth,
      hunger: this.hunger,
      maxHunger: this.maxHunger,
      oxygen: this.oxygen,
      maxOxygen: this.maxOxygen,
      mode: this.mode,
      flying: this.flying,
      underwater,
      cameraMode: this.cameraMode,
      selectedSlot: this.selectedSlot,
      fps: this.currentFps,
      coords: [Math.floor(this.playerPos.x), Math.floor(this.playerPos.y), Math.floor(this.playerPos.z)],
      biome,
      timeOfDay: this.timeOfDay,
      dayCount: this.dayCount,
      targetBlockName: hit ? BLOCKS[hit.block].name : null,
      pointerLocked: this.pointerLocked,
      dead: this.dead,
      damageFlash: this.damageFlash,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebGLContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onWebGLContextRestored);

    this.cleanupWorld();
    this.unitBoxGeo.dispose();
    this.placeEdgeGeo.dispose();
    this.highlightBox.geometry.dispose();
    (this.highlightBox.material as THREE.Material).dispose();
    this.crackMesh.geometry.dispose();
    (this.crackMesh.material as THREE.Material).dispose();
    this.digTintMesh.geometry.dispose();
    (this.digTintMesh.material as THREE.Material).dispose();
    this.character.dispose();
    this.textures.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
