import * as THREE from 'three';
import { BlockId, ItemId } from './blocks';

function boxPart(
  w: number,
  h: number,
  d: number,
  color: number,
  roughness = 0.78,
  metalness = 0.05
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness, metalness })
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export class PlayerCharacter {
  public group = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private headPivot = new THREE.Group();
  private leftArmPivot = new THREE.Group();
  private rightArmPivot = new THREE.Group();
  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();
  private heldToolGroup = new THREE.Group();
  private heldBlockMesh: THREE.Mesh;
  private heldToolHandle: THREE.Mesh;
  private heldToolHead: THREE.Mesh;

  // First-person detailed arm + tool viewmodel
  public firstPersonGroup = new THREE.Group();
  private fpItemMesh: THREE.Mesh;
  private fpToolGroup = new THREE.Group();
  private fpToolHandle: THREE.Mesh;
  private fpToolHead: THREE.Mesh;

  private walkCycle = 0;
  private smoothSpeed = 0;
  private smoothCrouch = 0;

  constructor() {
    // 1. Third-person articulated Explorer character (1.8m tall, bottom-center pivot)
    this.group.add(this.bodyPivot);

    // Legs (pivoted at hip y = 0.72)
    this.leftLegPivot.position.set(-0.125, 0.72, 0);
    this.rightLegPivot.position.set(0.125, 0.72, 0);

    const makeLeg = (pivot: THREE.Group) => {
      const pants = boxPart(0.22, 0.54, 0.22, 0x2f436e, 0.85);
      pants.position.set(0, -0.27, 0);
      const boot = boxPart(0.235, 0.19, 0.25, 0x3b281c, 0.65);
      boot.position.set(0, -0.625, 0.015);
      pivot.add(pants, boot);
    };
    makeLeg(this.leftLegPivot);
    makeLeg(this.rightLegPivot);
    this.bodyPivot.add(this.leftLegPivot, this.rightLegPivot);

    // Torso + Jacket + Belt + Backpack
    const torso = boxPart(0.5, 0.7, 0.26, 0x238a85, 0.78);
    torso.position.set(0, 1.07, 0);
    const jacketTrim = boxPart(0.515, 0.12, 0.275, 0x5c3c24, 0.72);
    jacketTrim.position.set(0, 0.78, 0);
    const buckle = boxPart(0.12, 0.09, 0.04, 0xf2c94c, 0.3, 0.8);
    buckle.position.set(0, 0.78, -0.145);
    const scarf = boxPart(0.42, 0.1, 0.29, 0xc94238, 0.88);
    scarf.position.set(0, 1.38, 0);
    const backpack = boxPart(0.38, 0.44, 0.16, 0x6b4b2f, 0.85);
    backpack.position.set(0, 1.1, 0.2);
    const bedroll = boxPart(0.4, 0.13, 0.13, 0xd9cbb8, 0.9);
    bedroll.position.set(0, 1.36, 0.2);
    this.bodyPivot.add(torso, jacketTrim, buckle, scarf, backpack, bedroll);

    // Head + Hair + Eyes + Goggles (facing -Z forward)
    this.headPivot.position.set(0, 1.43, 0);
    const head = boxPart(0.46, 0.46, 0.46, 0xd49c79, 0.75);
    head.position.set(0, 0.23, 0);
    const hairTop = boxPart(0.48, 0.13, 0.48, 0x3b2718, 0.88);
    hairTop.position.set(0, 0.43, 0);
    const hairBack = boxPart(0.48, 0.3, 0.12, 0x3b2718, 0.88);
    hairBack.position.set(0, 0.26, 0.19);
    const eyeL = boxPart(0.08, 0.07, 0.03, 0x1a1a1a, 0.4);
    eyeL.position.set(-0.1, 0.24, -0.23);
    const eyeR = boxPart(0.08, 0.07, 0.03, 0x1a1a1a, 0.4);
    eyeR.position.set(0.1, 0.24, -0.23);
    const goggles = boxPart(0.49, 0.1, 0.07, 0x4bc8d4, 0.2, 0.3);
    goggles.position.set(0, 0.36, -0.22);
    this.headPivot.add(head, hairTop, hairBack, eyeL, eyeR, goggles);
    this.bodyPivot.add(this.headPivot);

    // Arms (pivoted at shoulder y = 1.38)
    this.leftArmPivot.position.set(-0.36, 1.36, 0);
    this.rightArmPivot.position.set(0.36, 1.36, 0);

    const makeArm = (pivot: THREE.Group) => {
      const sleeve = boxPart(0.2, 0.42, 0.2, 0x1f7874, 0.8);
      sleeve.position.set(0, -0.17, 0);
      const forearm = boxPart(0.185, 0.24, 0.185, 0xd49c79, 0.78);
      forearm.position.set(0, -0.49, 0);
      const glove = boxPart(0.2, 0.14, 0.2, 0x422d1e, 0.7);
      glove.position.set(0, -0.62, 0);
      pivot.add(sleeve, forearm, glove);
    };
    makeArm(this.leftArmPivot);
    makeArm(this.rightArmPivot);

    // Held item inside right hand
    this.heldToolGroup.position.set(0, -0.62, -0.16);
    this.heldBlockMesh = boxPart(0.26, 0.26, 0.26, 0x5c9c38, 0.75);
    this.heldToolHandle = boxPart(0.06, 0.42, 0.06, 0x8a5b2e, 0.85);
    this.heldToolHandle.rotation.x = Math.PI / 4;
    this.heldToolHead = boxPart(0.32, 0.1, 0.08, 0x4ce6e0, 0.3, 0.5);
    this.heldToolHead.position.set(0, 0.16, -0.16);
    this.heldToolHead.rotation.x = Math.PI / 4;
    this.heldToolGroup.add(this.heldBlockMesh, this.heldToolHandle, this.heldToolHead);
    this.rightArmPivot.add(this.heldToolGroup);

    this.bodyPivot.add(this.leftArmPivot, this.rightArmPivot);

    // 2. First-person sleeved arm + 3D held item viewmodel
    const fpSleeve = boxPart(0.18, 0.18, 0.34, 0x1f7874, 0.8);
    fpSleeve.position.set(0.36, -0.34, -0.32);
    fpSleeve.rotation.set(0.18, -0.25, 0.08);
    const fpForearm = boxPart(0.16, 0.16, 0.24, 0xd49c79, 0.78);
    fpForearm.position.set(0.31, -0.29, -0.52);
    fpForearm.rotation.set(0.18, -0.25, 0.08);
    const fpGlove = boxPart(0.17, 0.17, 0.12, 0x422d1e, 0.7);
    fpGlove.position.set(0.28, -0.26, -0.62);
    fpGlove.rotation.set(0.18, -0.25, 0.08);

    this.fpItemMesh = boxPart(0.22, 0.22, 0.22, 0x5c9c38, 0.7);
    this.fpItemMesh.position.set(0.32, -0.22, -0.66);
    this.fpItemMesh.rotation.set(0.2, 0.5, 0);

    this.fpToolHandle = boxPart(0.045, 0.34, 0.045, 0x8a5b2e, 0.85);
    this.fpToolHandle.position.set(0.3, -0.2, -0.62);
    this.fpToolHandle.rotation.set(-0.45, -0.2, -0.15);

    this.fpToolHead = boxPart(0.24, 0.08, 0.06, 0x4ce6e0, 0.3, 0.5);
    this.fpToolHead.position.set(0.33, -0.07, -0.7);
    this.fpToolHead.rotation.set(-0.45, -0.2, -0.15);
    this.fpToolGroup.add(this.fpToolHandle, this.fpToolHead);

    this.firstPersonGroup.add(fpSleeve, fpForearm, fpGlove, this.fpItemMesh, this.fpToolGroup);
  }

  public setHeldItem(id: ItemId | null) {
    if (id === null) {
      this.heldToolGroup.visible = false;
      this.fpItemMesh.visible = false;
      this.fpToolGroup.visible = false;
      return;
    }

    const isBlock = typeof id === 'number';
    this.heldToolGroup.visible = true;
    this.heldBlockMesh.visible = isBlock;
    this.heldToolHandle.visible = !isBlock;
    this.heldToolHead.visible = !isBlock;

    this.fpItemMesh.visible = isBlock;
    this.fpToolGroup.visible = !isBlock;

    if (isBlock) {
      const col = this.blockColor(id as BlockId);
      const emissive = id === BlockId.Torch || id === BlockId.Glowstone ? 0x553300 : 0x000000;
      for (const m of [this.heldBlockMesh, this.fpItemMesh]) {
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.color.setHex(col);
        mat.emissive.setHex(emissive);
      }
    } else {
      const col = this.itemColor(id);
      for (const m of [this.heldToolHead, this.fpToolHead]) {
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.color.setHex(col);
      }
    }
  }

  private blockColor(id: BlockId): number {
    const map: Partial<Record<BlockId, number>> = {
      [BlockId.Grass]: 0x5c9c38,
      [BlockId.Dirt]: 0x79553a,
      [BlockId.Stone]: 0x7d7d7d,
      [BlockId.Cobblestone]: 0x6e6e6e,
      [BlockId.MossyCobble]: 0x5c7559,
      [BlockId.Sand]: 0xdfd39c,
      [BlockId.OakLog]: 0x674e31,
      [BlockId.OakPlanks]: 0xb88e56,
      [BlockId.SpruceLog]: 0x3b2817,
      [BlockId.SprucePlanks]: 0x6e4d2b,
      [BlockId.JungleLog]: 0x574428,
      [BlockId.JunglePlanks]: 0xa37452,
      [BlockId.Glass]: 0xa8dce8,
      [BlockId.Brick]: 0x9c4738,
      [BlockId.TNT]: 0xc23b2b,
      [BlockId.Torch]: 0xffc845,
      [BlockId.Glowstone]: 0xffd966,
      [BlockId.RedstoneLamp]: 0xf5c04e,
      [BlockId.SeaLantern]: 0xb8ebe4,
      [BlockId.JackOLantern]: 0xd47319,
      [BlockId.Pumpkin]: 0xd47319,
      [BlockId.Melon]: 0x76b839,
      [BlockId.CraftingTable]: 0x9c6d3b,
      [BlockId.Furnace]: 0x787878,
      [BlockId.DiamondBlock]: 0x5be3dd,
      [BlockId.EmeraldBlock]: 0x2bd65b,
      [BlockId.GoldBlock]: 0xf7d038,
      [BlockId.IronBlock]: 0xd8d8d8,
      [BlockId.CopperBlock]: 0xc46943,
      [BlockId.LapisBlock]: 0x1b42ad,
      [BlockId.RedstoneBlock]: 0xb81818,
      [BlockId.NetheriteBlock]: 0x423c3f,
      [BlockId.AmethystBlock]: 0x9666cf,
      [BlockId.Poppy]: 0xd92626,
      [BlockId.Dandelion]: 0xf5d027,
      [BlockId.BlueOrchid]: 0x2fb8e6,
    };
    return map[id] ?? 0x8f7a5e;
  }

  private itemColor(id: string): number {
    if (id.includes('netherite')) return 0x4d4448;
    if (id.includes('diamond')) return 0x4ce6e0;
    if (id.includes('iron') || id === 'shears') return 0xd8d8d8;
    if (id.includes('stone')) return 0x888888;
    if (id.includes('gold')) return 0xf5d238;
    if (id.includes('copper')) return 0xcc6a3f;
    if (id === 'emerald') return 0x22c94b;
    if (id === 'lapis_lazuli') return 0x1c42ab;
    if (id === 'redstone') return 0xcf1919;
    if (id === 'amethyst_shard') return 0x9666cf;
    if (id === 'apple') return 0xd42c2c;
    if (id === 'melon_slice') return 0xe0423f;
    if (id === 'raw_pork') return 0xe87d7d;
    if (id === 'cooked_pork' || id === 'steak') return 0x9c562c;
    return 0xa8763e;
  }

  public updateAnimation(
    dt: number,
    horizSpeed: number,
    onGround: boolean,
    inWater: boolean,
    crouching: boolean,
    swingProgress: number,
    yaw: number,
    pitch: number
  ) {
    this.smoothSpeed = THREE.MathUtils.damp(this.smoothSpeed, horizSpeed, 12, dt);
    this.smoothCrouch = THREE.MathUtils.damp(this.smoothCrouch, crouching ? 1 : 0, 14, dt);

    if (this.smoothSpeed > 0.08) {
      this.walkCycle += this.smoothSpeed * dt * 2.15;
    }

    const amp = THREE.MathUtils.clamp(this.smoothSpeed / 5.2, 0, 1.15) * 0.65;
    const legSwing = Math.sin(this.walkCycle) * amp;
    const armSwing = Math.sin(this.walkCycle) * amp * 0.85;

    // Gentle breathing idle + crouch + air pose
    const airBlend = !onGround && !inWater ? 0.28 : 0;
    this.leftLegPivot.rotation.x = legSwing + airBlend;
    this.rightLegPivot.rotation.x = -legSwing - airBlend * 0.5;
    this.leftArmPivot.rotation.x = -armSwing;

    const swing = Math.sin(swingProgress);
    this.rightArmPivot.rotation.x = armSwing - swing * 1.45;
    this.rightArmPivot.rotation.z = -swing * 0.35;

    // Crouch posture & sprint forward lean
    const sprintLean = THREE.MathUtils.clamp((this.smoothSpeed - 4.8) * 0.05, 0, 0.14);
    this.bodyPivot.position.y = -this.smoothCrouch * 0.16;
    this.bodyPivot.rotation.x = -this.smoothCrouch * 0.22 - sprintLean;

    this.group.rotation.y = yaw;
    this.headPivot.rotation.x = pitch * 0.75;

    // First-person viewmodel smooth bob & swing
    const bobX = Math.cos(this.walkCycle) * 0.014 * Math.min(1, this.smoothSpeed / 4);
    const bobY = Math.abs(Math.sin(this.walkCycle)) * 0.018 * Math.min(1, this.smoothSpeed / 4);
    this.firstPersonGroup.position.set(bobX, -bobY - swing * 0.14, -swing * 0.18);
    this.firstPersonGroup.rotation.set(-swing * 0.62, swing * 0.22, 0);
  }

  public dispose() {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    this.firstPersonGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
  }
}
