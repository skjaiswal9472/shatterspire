import * as THREE from "three";
import { ARENA_PILLARS, ARENA_RADIUS } from "@/game/physics/collision";
import type {
  ArenaBiome,
  BladeStyle,
  CharacterDefinition,
  CharacterId,
  EnemyArchetype,
  EquipmentDefinition,
  SkinDefinition,
  WeatherType,
} from "@/game/types";
import type { ProceduralTextureSet } from "./TextureFactory";

export interface BiomePalette {
  sky: string;
  skyTop: string;
  fog: string;
  floorEmissive: string;
  rimColor: string;
  innerRing: string;
  runeBand: string;
  shardEmissive: string;
  keyLight: string;
  rimLight: string;
}

export const BIOME_PALETTES: Record<ArenaBiome, BiomePalette> = {
  sunspire: {
    sky: "#091224",
    skyTop: "#172e59",
    fog: "#091224",
    floorEmissive: "#0284c7",
    rimColor: "#f59e0b",
    innerRing: "#38bdf8",
    runeBand: "#f59e0b",
    shardEmissive: "#0ea5e9",
    keyLight: "#fde68a",
    rimLight: "#38bdf8",
  },
  frostlight: {
    sky: "#061529",
    skyTop: "#0e3a5f",
    fog: "#081b33",
    floorEmissive: "#0ea5e9",
    rimColor: "#bae6fd",
    innerRing: "#67e8f9",
    runeBand: "#38bdf8",
    shardEmissive: "#a5f3fc",
    keyLight: "#e0f2fe",
    rimLight: "#67e8f9",
  },
  obsidian: {
    sky: "#180909",
    skyTop: "#3d1212",
    fog: "#1c0b0b",
    floorEmissive: "#dc2626",
    rimColor: "#fb923c",
    innerRing: "#f97316",
    runeBand: "#ef4444",
    shardEmissive: "#fb923c",
    keyLight: "#fed7aa",
    rimLight: "#f43f5e",
  },
  stormwatch: {
    sky: "#110b26",
    skyTop: "#281959",
    fog: "#140e2e",
    floorEmissive: "#7c3aed",
    rimColor: "#a78bfa",
    innerRing: "#38bdf8",
    runeBand: "#c084fc",
    shardEmissive: "#8b5cf6",
    keyLight: "#ddd6fe",
    rimLight: "#22d3ee",
  },
  twilight: {
    sky: "#15061f",
    skyTop: "#3b1054",
    fog: "#180824",
    floorEmissive: "#c026d3",
    rimColor: "#f0abfc",
    innerRing: "#e879f9",
    runeBand: "#d946ef",
    shardEmissive: "#f472b6",
    keyLight: "#fae8ff",
    rimLight: "#c084fc",
  },
};

export interface PlayerRig {
  root: THREE.Group;
  hipsPivot: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  visorMesh: THREE.Mesh;
  leftArmPivot: THREE.Group;
  armPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  bladeMesh: THREE.Mesh;
  bladeEdgeMesh: THREE.Mesh;
  guardMesh: THREE.Mesh;
  capeMesh: THREE.Mesh;
  contactShadow: THREE.Mesh;
  armorMat: THREE.MeshToonMaterial;
  trimMat: THREE.MeshToonMaterial;
  coreMat: THREE.MeshStandardMaterial;
  bladeMat: THREE.MeshStandardMaterial;
  capeMat: THREE.MeshToonMaterial;
  auraRing: THREE.Mesh;
  whirlwindRing: THREE.Mesh;
  charExtras: Record<CharacterId, THREE.Group>;
}

export interface EnemyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg?: THREE.Mesh;
  rightLeg?: THREE.Mesh;
  contactShadow: THREE.Mesh;
  bodyMat: THREE.MeshToonMaterial;
  emissiveMat: THREE.MeshStandardMaterial;
  telegraphFill: THREE.Mesh;
  telegraphOuter: THREE.Mesh;
  telegraphTicks: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
}

export interface ShardInstanceMeta {
  x: number;
  baseY: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  phase: number;
}

export interface ArenaEnvironment {
  group: THREE.Group;
  floorMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  innerRingMat: THREE.MeshBasicMaterial;
  runeBandMat: THREE.MeshStandardMaterial;
  shardMat: THREE.MeshStandardMaterial;
  shardInstancedMesh: THREE.InstancedMesh;
  shardMeta: ShardInstanceMeta[];
  skyDome: THREE.Mesh;
  skyTopMat: THREE.ShaderMaterial;
  waypointRing: THREE.Mesh;
}

// Shared toon ramp, outline & contact shadow assets (zero per-entity GPU texture allocation)
let sharedToonGradientMap: THREE.DataTexture | null = null;
let sharedOutlineMat: THREE.MeshBasicMaterial | null = null;
let sharedContactShadowGeo: THREE.CircleGeometry | null = null;
let sharedContactShadowMat: THREE.MeshBasicMaterial | null = null;

function getSharedToonGradientMap(): THREE.DataTexture {
  if (sharedToonGradientMap) return sharedToonGradientMap;
  const data = new Uint8Array([
    68, 72, 82, 255,
    126, 134, 148, 255,
    196, 204, 218, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonGradientMap = tex;
  return tex;
}

function getSharedOutlineMat(): THREE.MeshBasicMaterial {
  if (sharedOutlineMat) return sharedOutlineMat;
  sharedOutlineMat = new THREE.MeshBasicMaterial({
    color: "#050811",
    side: THREE.BackSide,
  });
  return sharedOutlineMat;
}

function attachOutline(mesh: THREE.Mesh, scale = 1.055): void {
  const outline = new THREE.Mesh(mesh.geometry, getSharedOutlineMat());
  outline.scale.setScalar(scale);
  outline.userData.isOutline = true;
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
}

export function setOutlinesEnabled(root: THREE.Object3D, enabled: boolean): void {
  root.traverse((obj) => {
    if (obj.userData?.isOutline) {
      obj.visible = enabled;
    }
  });
}

function getSharedContactShadowAssets(): {
  geo: THREE.CircleGeometry;
  mat: THREE.MeshBasicMaterial;
} {
  if (!sharedContactShadowGeo) {
    sharedContactShadowGeo = new THREE.CircleGeometry(0.82, 18);
  }
  if (!sharedContactShadowMat) {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, "rgba(2, 6, 18, 0.72)");
    grad.addColorStop(0.6, "rgba(2, 6, 18, 0.34)");
    grad.addColorStop(1, "rgba(2, 6, 18, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    sharedContactShadowMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    });
  }
  return { geo: sharedContactShadowGeo, mat: sharedContactShadowMat };
}

function createContactShadowMesh(radiusScale = 1): THREE.Mesh {
  const { geo, mat } = getSharedContactShadowAssets();
  const shadow = new THREE.Mesh(geo, mat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  shadow.scale.setScalar(radiusScale);
  return shadow;
}

export interface WeatherSystem {
  points: THREE.Points;
  material: THREE.PointsMaterial;
  velocities: Float32Array;
  count: number;
}

// Shared static geometries/materials to eliminate per-enemy allocations
let sharedHpBgGeo: THREE.PlaneGeometry | null = null;
let sharedHpFillGeo: THREE.PlaneGeometry | null = null;
let sharedHpBgMat: THREE.MeshBasicMaterial | null = null;
let sharedEnemyLegGeo: THREE.BoxGeometry | null = null;
let sharedWeaverCoreGeo: THREE.OctahedronGeometry | null = null;
let sharedWeaverHaloGeo: THREE.TorusGeometry | null = null;
let sharedShrineGeo: THREE.CylinderGeometry | null = null;
let sharedShrineCrystalGeo: THREE.OctahedronGeometry | null = null;
let sharedPhantomCloakGeo: THREE.ConeGeometry | null = null;
let sharedPhantomBladeGeo: THREE.BoxGeometry | null = null;
let sharedBossCoreGeo: THREE.CylinderGeometry | null = null;
let sharedBossCrownGeo: THREE.TorusGeometry | null = null;
let sharedBossWingGeo: THREE.BoxGeometry | null = null;
let sharedBossEyeGeo: THREE.OctahedronGeometry | null = null;

function ensureSharedEnemyAssets() {
  if (!sharedHpBgGeo) sharedHpBgGeo = new THREE.PlaneGeometry(1.1, 0.12);
  if (!sharedHpFillGeo) sharedHpFillGeo = new THREE.PlaneGeometry(1.04, 0.08);
  if (!sharedHpBgMat) {
    sharedHpBgMat = new THREE.MeshBasicMaterial({ color: "#090d16", side: THREE.DoubleSide });
  }
  if (!sharedEnemyLegGeo) sharedEnemyLegGeo = new THREE.BoxGeometry(0.16, 0.48, 0.2);
  if (!sharedWeaverCoreGeo) sharedWeaverCoreGeo = new THREE.OctahedronGeometry(0.55, 0);
  if (!sharedWeaverHaloGeo) sharedWeaverHaloGeo = new THREE.TorusGeometry(0.75, 0.06, 8, 24);
  if (!sharedShrineGeo) sharedShrineGeo = new THREE.CylinderGeometry(0.28, 0.62, 2.5, 4);
  if (!sharedShrineCrystalGeo) sharedShrineCrystalGeo = new THREE.OctahedronGeometry(0.4, 0);
  if (!sharedPhantomCloakGeo) sharedPhantomCloakGeo = new THREE.ConeGeometry(0.5, 1.5, 6);
  if (!sharedPhantomBladeGeo) sharedPhantomBladeGeo = new THREE.BoxGeometry(0.08, 0.12, 0.9);
  if (!sharedBossCoreGeo) sharedBossCoreGeo = new THREE.CylinderGeometry(0.95, 0.72, 2.4, 8);
  if (!sharedBossCrownGeo) sharedBossCrownGeo = new THREE.TorusGeometry(1.15, 0.11, 8, 24);
  if (!sharedBossWingGeo) sharedBossWingGeo = new THREE.BoxGeometry(1.5, 0.2, 0.6);
  if (!sharedBossEyeGeo) sharedBossEyeGeo = new THREE.OctahedronGeometry(0.36, 0);
  return {
    sharedHpBgGeo,
    sharedHpFillGeo,
    sharedHpBgMat,
    sharedEnemyLegGeo,
    sharedWeaverCoreGeo,
    sharedWeaverHaloGeo,
    sharedShrineGeo,
    sharedShrineCrystalGeo,
    sharedPhantomCloakGeo,
    sharedPhantomBladeGeo,
    sharedBossCoreGeo,
    sharedBossCrownGeo,
    sharedBossWingGeo,
    sharedBossEyeGeo,
  };
}

export function buildArenaEnvironment(textures: ProceduralTextureSet): ArenaEnvironment {
  const group = new THREE.Group();

  const floorGeo = new THREE.CylinderGeometry(ARENA_RADIUS + 0.6, ARENA_RADIUS - 0.8, 1.4, 48);
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.floorAlbedo,
    emissiveMap: textures.floorEmissive,
    emissive: new THREE.Color("#0284c7"),
    emissiveIntensity: 0.45,
    roughness: 0.52,
    metalness: 0.35,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.7;
  floor.receiveShadow = true;
  group.add(floor);

  const rimGeo = new THREE.TorusGeometry(ARENA_RADIUS + 0.15, 0.22, 12, 64);
  const rimMat = new THREE.MeshStandardMaterial({
    color: "#f59e0b",
    emissive: "#b45309",
    emissiveIntensity: 0.55,
    metalness: 0.78,
    roughness: 0.28,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.02;
  group.add(rim);

  const innerRingGeo = new THREE.RingGeometry(5.8, 6.05, 64);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: "#38bdf8",
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.02;
  group.add(innerRing);

  const pillarGeo = new THREE.CylinderGeometry(0.95, 1.08, 3.4, 8);
  const pillarCapGeo = new THREE.CylinderGeometry(1.18, 0.98, 0.35, 8);
  const pillarBandGeo = new THREE.TorusGeometry(1.03, 0.07, 8, 24);
  const pillarMat = new THREE.MeshStandardMaterial({
    map: textures.pillarTexture,
    roughness: 0.45,
    metalness: 0.4,
  });
  const runeBandMat = new THREE.MeshStandardMaterial({
    color: "#f59e0b",
    emissive: "#f59e0b",
    emissiveIntensity: 1.1,
    roughness: 0.25,
    metalness: 0.7,
  });

  const dummy = new THREE.Object3D();

  // Instanced Arena Pillars (4 pillars -> 3 instanced draw calls instead of 12 individual meshes)
  const pillarCount = ARENA_PILLARS.length;
  const colInst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarCount);
  colInst.castShadow = true;
  colInst.receiveShadow = true;
  const capInst = new THREE.InstancedMesh(pillarCapGeo, pillarMat, pillarCount);
  capInst.castShadow = true;
  const bandInst = new THREE.InstancedMesh(pillarBandGeo, runeBandMat, pillarCount);

  ARENA_PILLARS.forEach((p, idx) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.position.set(p.x, p.height / 2, p.z);
    dummy.updateMatrix();
    colInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, p.height + 0.15, p.z);
    dummy.updateMatrix();
    capInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, 2.1, p.z);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    bandInst.setMatrixAt(idx, dummy.matrix);
  });
  dummy.rotation.set(0, 0, 0);
  colInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  bandInst.instanceMatrix.needsUpdate = true;
  group.add(colInst, capInst, bandInst);

  // Per-biome procedural gradient Sky Dome (no external textures)
  const skyDomeGeo = new THREE.SphereGeometry(84, 24, 14);
  const skyTopMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uBottomColor: { value: new THREE.Color("#091224") },
      uTopColor: { value: new THREE.Color("#172e59") },
    },
    vertexShader: /* glsl */ `
      varying float vH;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vH = clamp((wp.y + 12.0) / 86.0, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBottomColor;
      uniform vec3 uTopColor;
      varying float vH;
      void main() {
        gl_FragColor = vec4(mix(uBottomColor, uTopColor, smoothstep(0.05, 0.85, vH)), 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyTopMat);
  group.add(skyDome);

  // Instanced floating astral monoliths (14 instances -> 1 draw call!)
  const shardCount = 14;
  const shardGeo = new THREE.OctahedronGeometry(1.3, 0);
  const shardMat = new THREE.MeshStandardMaterial({
    color: "#1e293b",
    emissive: "#0ea5e9",
    emissiveIntensity: 0.4,
    roughness: 0.35,
    metalness: 0.65,
  });
  const shardInstancedMesh = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
  shardInstancedMesh.frustumCulled = false;
  const shardMeta: ShardInstanceMeta[] = [];

  for (let i = 0; i < shardCount; i++) {
    const angle = (i / shardCount) * Math.PI * 2;
    const dist = ARENA_RADIUS + 4.8 + (i % 3) * 2.2;
    const scale = 0.65 + (i % 4) * 0.38;
    const meta: ShardInstanceMeta = {
      x: Math.cos(angle) * dist,
      baseY: -1.5 + (i % 3) * 2.1,
      z: Math.sin(angle) * dist,
      scaleX: scale * 0.65,
      scaleY: scale * 1.9,
      scaleZ: scale * 0.65,
      phase: i * 0.7,
    };
    shardMeta.push(meta);
    dummy.position.set(meta.x, meta.baseY, meta.z);
    dummy.scale.set(meta.scaleX, meta.scaleY, meta.scaleZ);
    dummy.updateMatrix();
    shardInstancedMesh.setMatrixAt(i, dummy.matrix);
  }
  shardInstancedMesh.instanceMatrix.needsUpdate = true;
  group.add(shardInstancedMesh);

  const waypointGeo = new THREE.RingGeometry(1.4, 1.85, 36);
  const waypointMat = new THREE.MeshBasicMaterial({
    color: "#22d3ee",
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const waypointRing = new THREE.Mesh(waypointGeo, waypointMat);
  waypointRing.rotation.x = -Math.PI / 2;
  waypointRing.position.set(0, 0.05, -6.5);
  waypointRing.visible = false;
  group.add(waypointRing);

  return {
    group,
    floorMat,
    rimMat,
    innerRingMat,
    runeBandMat,
    shardMat,
    shardInstancedMesh,
    shardMeta,
    skyDome,
    skyTopMat,
    waypointRing,
  };
}

export function applyBiomeToArena(
  arena: ArenaEnvironment,
  scene: THREE.Scene,
  keyLight: THREE.DirectionalLight | null,
  rimLight: THREE.DirectionalLight | null,
  biome: ArenaBiome,
  viewDistance = 130,
): void {
  const pal = BIOME_PALETTES[biome];
  scene.background = new THREE.Color(pal.sky);
  scene.fog = new THREE.FogExp2(pal.fog, viewDistance <= 90 ? 0.022 : 0.015);
  arena.skyTopMat.uniforms.uBottomColor.value.set(pal.sky);
  arena.skyTopMat.uniforms.uTopColor.value.set(pal.skyTop);
  arena.floorMat.emissive.set(pal.floorEmissive);
  arena.rimMat.color.set(pal.rimColor);
  arena.rimMat.emissive.set(pal.rimColor);
  arena.innerRingMat.color.set(pal.innerRing);
  arena.runeBandMat.color.set(pal.runeBand);
  arena.runeBandMat.emissive.set(pal.runeBand);
  arena.shardMat.emissive.set(pal.shardEmissive);
  if (keyLight) keyLight.color.set(pal.keyLight);
  if (rimLight) rimLight.color.set(pal.rimLight);
}

export function createWeatherParticles(count = 240): WeatherSystem {
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = Math.random() * 18;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    velocities[i * 3] = (Math.random() - 0.5) * 0.6;
    velocities[i * 3 + 1] = -1.5 - Math.random() * 2.5;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: "#fde68a",
    size: 0.22,
    transparent: true,
    opacity: 0.65,
  });
  const points = new THREE.Points(geometry, material);
  return { points, material, velocities, count };
}

export function configureWeatherTheme(weather: WeatherSystem, type: WeatherType): void {
  const cfg: Record<WeatherType, { color: string; size: number; speedY: number; opacity: number }> = {
    sun_dust: { color: "#fde68a", size: 0.2, speedY: 0.45, opacity: 0.55 },
    snow: { color: "#e0f2fe", size: 0.26, speedY: -2.4, opacity: 0.8 },
    embers: { color: "#fb923c", size: 0.24, speedY: 2.8, opacity: 0.85 },
    rain: { color: "#7dd3fc", size: 0.18, speedY: -9.5, opacity: 0.68 },
    void_stars: { color: "#e879f9", size: 0.28, speedY: 0.2, opacity: 0.8 },
  };
  const c = cfg[type];
  weather.material.color.set(c.color);
  weather.material.size = c.size;
  weather.material.opacity = c.opacity;
  for (let i = 0; i < weather.count; i++) {
    weather.velocities[i * 3 + 1] = c.speedY * (0.7 + Math.random() * 0.6);
  }
}

export function createPlayerRig(): PlayerRig {
  const root = new THREE.Group();
  const hipsPivot = new THREE.Group();
  hipsPivot.position.y = 0.62;
  root.add(hipsPivot);

  const bodyPivot = new THREE.Group();
  hipsPivot.add(bodyPivot);

  const gradientMap = getSharedToonGradientMap();
  const armorMat = new THREE.MeshToonMaterial({
    color: "#1e293b",
    gradientMap,
  });
  const trimMat = new THREE.MeshToonMaterial({
    color: "#f59e0b",
    emissive: "#f59e0b",
    emissiveIntensity: 0.15,
    gradientMap,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: "#38bdf8",
    emissive: "#0ea5e9",
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: "#38bdf8",
    emissive: "#0ea5e9",
    emissiveIntensity: 1.5,
    metalness: 0.55,
    roughness: 0.2,
  });

  // Articulated Left & Right Legs (hipsPivot-relative so legs swing from hip)
  const legUpperGeo = new THREE.BoxGeometry(0.18, 0.34, 0.2);
  const bootGeo = new THREE.BoxGeometry(0.2, 0.28, 0.28);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.18, 0, 0);
  const leftThigh = new THREE.Mesh(legUpperGeo, armorMat);
  leftThigh.position.y = -0.17;
  leftThigh.castShadow = true;
  const leftBoot = new THREE.Mesh(bootGeo, trimMat);
  leftBoot.position.set(0, -0.45, 0.04);
  leftBoot.castShadow = true;
  leftLegPivot.add(leftThigh, leftBoot);
  hipsPivot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.18, 0, 0);
  const rightThigh = new THREE.Mesh(legUpperGeo, armorMat);
  rightThigh.position.y = -0.17;
  rightThigh.castShadow = true;
  const rightBoot = new THREE.Mesh(bootGeo, trimMat);
  rightBoot.position.set(0, -0.45, 0.04);
  rightBoot.castShadow = true;
  rightLegPivot.add(rightThigh, rightBoot);
  hipsPivot.add(rightLegPivot);

  // Torso (hips-relative)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.25, 0.78, 8), armorMat);
  torso.position.y = 0.42;
  torso.castShadow = true;
  attachOutline(torso, 1.07);
  bodyPivot.add(torso);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), coreMat);
  core.position.set(0, 0.5, 0.28);
  bodyPivot.add(core);

  // Shoulders
  const pauldronGeo = new THREE.BoxGeometry(0.28, 0.2, 0.34);
  const leftPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  leftPauldron.position.set(-0.42, 0.74, 0);
  leftPauldron.rotation.z = 0.25;
  leftPauldron.castShadow = true;
  bodyPivot.add(leftPauldron);

  const rightPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  rightPauldron.position.set(0.42, 0.74, 0);
  rightPauldron.rotation.z = -0.25;
  rightPauldron.castShadow = true;
  bodyPivot.add(rightPauldron);

  // Articulated Head Pivot with blinking visor
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.96;
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 1), armorMat);
  head.position.y = 0.14;
  head.castShadow = true;
  attachOutline(head, 1.08);
  headPivot.add(head);

  const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.14), coreMat);
  visorMesh.position.set(0, 0.14, 0.2);
  headPivot.add(visorMesh);
  bodyPivot.add(headPivot);

  // Flowing Cape
  const capeGeo = new THREE.PlaneGeometry(0.56, 1.0, 1, 2);
  const capeMat = new THREE.MeshToonMaterial({
    color: "#0284c7",
    emissive: "#0369a1",
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
    gradientMap,
  });
  const capeMesh = new THREE.Mesh(capeGeo, capeMat);
  capeMesh.position.set(0, 0.32, -0.32);
  capeMesh.rotation.x = 0.22;
  bodyPivot.add(capeMesh);

  // Left Arm Pivot (for natural counter-swing locomotion)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.44, 0.62, 0);
  const leftForearm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.18), armorMat);
  leftForearm.position.set(0, -0.22, 0.06);
  leftForearm.castShadow = true;
  const leftGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.2), trimMat);
  leftGauntlet.position.set(0, -0.44, 0.08);
  leftArmPivot.add(leftForearm, leftGauntlet);
  bodyPivot.add(leftArmPivot);

  // Right Sword Arm Pivot
  const armPivot = new THREE.Group();
  armPivot.position.set(0.44, 0.62, 0.06);
  const rightForearm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.18), armorMat);
  rightForearm.position.set(0, -0.14, 0.08);
  armPivot.add(rightForearm);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 8), trimMat);
  hilt.rotation.x = Math.PI / 2;
  hilt.position.set(0, -0.26, 0.28);
  armPivot.add(hilt);

  const guardMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.1), trimMat);
  guardMesh.position.set(0, -0.26, 0.42);
  armPivot.add(guardMesh);

  const bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 1.38), bladeMat);
  bladeMesh.position.set(0, -0.26, 1.06);
  attachOutline(bladeMesh, 1.09);
  armPivot.add(bladeMesh);

  const bladeEdgeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 1.15), trimMat);
  bladeEdgeMesh.position.set(0, -0.26, 1.1);
  armPivot.add(bladeEdgeMesh);
  bodyPivot.add(armPivot);

  // Per-Character 3D Accessory Groups (toggled by applyPlayerAppearance)
  const charAria = new THREE.Group();
  const ariaCrest = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 4), trimMat);
  ariaCrest.position.set(0, 0.34, -0.02);
  ariaCrest.rotation.x = -0.25;
  charAria.add(ariaCrest);
  headPivot.add(charAria);

  const charBram = new THREE.Group();
  const bramHelm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), trimMat);
  bramHelm.position.set(0, 0.32, 0);
  const bramBackShield = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), armorMat);
  bramBackShield.scale.set(1.1, 1.25, 0.25);
  bramBackShield.position.set(0, -0.42, -0.34);
  charBram.add(bramHelm, bramBackShield);
  headPivot.add(charBram);

  const charLyra = new THREE.Group();
  const lyraPlumeL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.44, 5), trimMat);
  lyraPlumeL.position.set(-0.14, 0.34, -0.14);
  lyraPlumeL.rotation.set(-0.55, 0, 0.28);
  const lyraPlumeR = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.44, 5), trimMat);
  lyraPlumeR.position.set(0.14, 0.34, -0.14);
  lyraPlumeR.rotation.set(-0.55, 0, -0.28);
  charLyra.add(lyraPlumeL, lyraPlumeR);
  headPivot.add(charLyra);

  const charKael = new THREE.Group();
  const kaelHalo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 24), coreMat);
  kaelHalo.position.set(0, 0.38, -0.12);
  kaelHalo.rotation.x = 0.65;
  const kaelCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), trimMat);
  kaelCrystal.position.set(0, 0.48, 0.05);
  charKael.add(kaelHalo, kaelCrystal);
  headPivot.add(charKael);

  const charOrion = new THREE.Group();
  const orionCrown = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 6), trimMat);
  orionCrown.position.set(0, 0.34, 0);
  orionCrown.rotation.x = Math.PI / 2;
  const orionWingL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.08), coreMat);
  orionWingL.position.set(-0.52, -0.18, -0.32);
  orionWingL.rotation.z = 0.42;
  const orionWingR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.08), coreMat);
  orionWingR.position.set(0.52, -0.18, -0.32);
  orionWingR.rotation.z = -0.42;
  charOrion.add(orionCrown, orionWingL, orionWingR);
  headPivot.add(charOrion);

  const charExtras: Record<CharacterId, THREE.Group> = {
    char_aria: charAria,
    char_bram: charBram,
    char_lyra: charLyra,
    char_kael: charKael,
    char_orion: charOrion,
  };

  // Ground Resonance Aura
  const auraGeo = new THREE.RingGeometry(0.68, 0.84, 32);
  const auraMat = new THREE.MeshBasicMaterial({
    color: "#38bdf8",
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.04;
  root.add(auraRing);

  const whirlwindRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.3, 40),
    new THREE.MeshBasicMaterial({
      color: "#fde047",
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    }),
  );
  whirlwindRing.rotation.x = -Math.PI / 2;
  whirlwindRing.position.y = 0.9;
  whirlwindRing.visible = false;
  root.add(whirlwindRing);

  const contactShadow = createContactShadowMesh(0.95);
  root.add(contactShadow);

  return {
    root,
    hipsPivot,
    bodyPivot,
    headPivot,
    visorMesh,
    leftArmPivot,
    armPivot,
    leftLegPivot,
    rightLegPivot,
    bladeMesh,
    bladeEdgeMesh,
    guardMesh,
    capeMesh,
    contactShadow,
    armorMat,
    trimMat,
    coreMat,
    bladeMat,
    capeMat,
    auraRing,
    whirlwindRing,
    charExtras,
  };
}

function getBladeScale(style: BladeStyle = "standard"): {
  bladeScale: [number, number, number];
  guardScale: [number, number, number];
  edgeVisible: boolean;
} {
  switch (style) {
    case "oak":
      return { bladeScale: [1.15, 0.9, 0.88], guardScale: [0.85, 0.9, 0.9], edgeVisible: false };
    case "iron":
      return { bladeScale: [1.3, 1.1, 0.98], guardScale: [1.1, 1.1, 1.1], edgeVisible: true };
    case "slender":
      return { bladeScale: [0.85, 0.9, 1.14], guardScale: [1.15, 0.9, 0.9], edgeVisible: true };
    case "flame":
      return { bladeScale: [1.25, 1.18, 1.12], guardScale: [1.3, 1.2, 1.2], edgeVisible: true };
    case "frost":
      return { bladeScale: [1.1, 1.22, 1.16], guardScale: [1.25, 1.15, 1.1], edgeVisible: true };
    case "thunder":
      return { bladeScale: [0.95, 1.15, 1.22], guardScale: [1.35, 1.1, 1.1], edgeVisible: true };
    case "shadow":
      return { bladeScale: [0.9, 1.28, 1.26], guardScale: [1.4, 1.0, 1.2], edgeVisible: true };
    case "dragon":
      return { bladeScale: [1.4, 1.38, 1.35], guardScale: [1.65, 1.35, 1.3], edgeVisible: true };
    default:
      return { bladeScale: [1, 1, 1], guardScale: [1, 1, 1], edgeVisible: true };
  }
}

export function applyPlayerAppearance(
  rig: PlayerRig,
  skin: SkinDefinition,
  weapon?: EquipmentDefinition,
  character?: CharacterDefinition,
): void {
  const armor = character?.armorColor ?? skin.armorColor;
  const trim = weapon?.trimColor ?? character?.trimColor ?? skin.trimColor;
  const coreGlow = character?.glowColor ?? skin.glowColor;
  const cape = character?.capeColor ?? skin.capeColor;

  rig.armorMat.color.set(armor);
  rig.trimMat.color.set(trim);
  rig.coreMat.color.set(coreGlow);
  rig.coreMat.emissive.set(coreGlow);
  rig.capeMat.color.set(cape);
  rig.capeMat.emissive.set(cape);

  const bladeColor = weapon?.bladeColor ?? coreGlow;
  const rarityGlow =
    weapon?.rarity === "legendary"
      ? 2.1
      : weapon?.rarity === "epic"
        ? 1.7
        : weapon?.rarity === "rare"
          ? 1.35
          : 0.95;
  rig.bladeMat.color.set(bladeColor);
  rig.bladeMat.emissive.set(bladeColor);
  rig.bladeMat.emissiveIntensity = rarityGlow;
  rig.trimMat.emissive.set(trim);
  rig.trimMat.emissiveIntensity =
    skin.rarity === "legendary" || weapon?.rarity === "legendary" ? 0.45 : 0.16;

  const scale = getBladeScale(weapon?.bladeStyle);
  rig.bladeMesh.scale.set(...scale.bladeScale);
  rig.bladeEdgeMesh.scale.set(...scale.bladeScale);
  rig.bladeEdgeMesh.visible = scale.edgeVisible;
  rig.guardMesh.scale.set(...scale.guardScale);

  const activeChar = character?.id ?? "char_aria";
  (Object.keys(rig.charExtras) as CharacterId[]).forEach((cid) => {
    rig.charExtras[cid].visible = cid === activeChar;
  });
}

export function createSwordPreviewGroup(weapon: EquipmentDefinition): THREE.Group {
  const group = new THREE.Group();
  const trimMat = new THREE.MeshStandardMaterial({
    color: weapon.trimColor,
    metalness: 0.85,
    roughness: 0.22,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: weapon.bladeColor,
    emissive: weapon.bladeColor,
    emissiveIntensity: 1.15,
    metalness: 0.55,
    roughness: 0.2,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: "#1e293b",
    roughness: 0.7,
    metalness: 0.2,
  });

  const scale = getBladeScale(weapon.bladeStyle);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), trimMat);
  pommel.position.y = -1.25;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.55, 8), gripMat);
  grip.position.y = -0.92;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.18), trimMat);
  guard.position.y = -0.58;
  guard.scale.set(...scale.guardScale);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.85, 0.09), bladeMat);
  blade.position.y = 0.4;
  blade.scale.set(scale.bladeScale[0], scale.bladeScale[2], scale.bladeScale[1]);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 4), bladeMat);
  tip.position.y = 0.4 + 0.92 * scale.bladeScale[2] + 0.14;
  tip.rotation.y = Math.PI / 4;

  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), bladeMat);
  coreGem.position.set(0, -0.58, 0.12);

  group.add(pommel, grip, guard, blade, tip, coreGem);
  group.rotation.z = -0.35;
  return group;
}

export function createEnemyRig(archetype: EnemyArchetype, attackRadius: number): EnemyRig {
  const shared = ensureSharedEnemyAssets();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const disposables: Array<{ dispose: () => void }> = [];

  const palette: Record<EnemyArchetype, { body: string; glow: string; scale: number }> = {
    training_dummy: { body: "#334155", glow: "#fbbf24", scale: 1.0 },
    skitter: { body: "#27172b", glow: "#f43f5e", scale: 0.9 },
    weaver: { body: "#1e1b4b", glow: "#c084fc", scale: 1.05 },
    crusher: { body: "#2c1810", glow: "#fb7185", scale: 1.35 },
    phantom: { body: "#0f172a", glow: "#a855f7", scale: 0.95 },
    shrine: { body: "#1e1b2e", glow: "#ef4444", scale: 1.2 },
    warden_boss: { body: "#18181b", glow: "#f97316", scale: 1.85 },
    twilight_boss: { body: "#140926", glow: "#e879f9", scale: 2.0 },
  };

  const theme = palette[archetype];
  const gradientMap = getSharedToonGradientMap();
  const bodyMat = new THREE.MeshToonMaterial({
    color: theme.body,
    gradientMap,
  });
  const emissiveMat = new THREE.MeshStandardMaterial({
    color: theme.glow,
    emissive: theme.glow,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  disposables.push(bodyMat, emissiveMat);

  let leftLeg: THREE.Mesh | undefined;
  let rightLeg: THREE.Mesh | undefined;

  if (archetype === "weaver") {
    const prism = new THREE.Mesh(shared.sharedWeaverCoreGeo, bodyMat);
    prism.position.y = 1.25;
    prism.castShadow = true;
    attachOutline(prism, 1.07);
    bodyPivot.add(prism);

    const halo = new THREE.Mesh(shared.sharedWeaverHaloGeo, emissiveMat);
    halo.position.y = 1.25;
    halo.rotation.x = Math.PI / 3;
    bodyPivot.add(halo);
  } else if (archetype === "shrine") {
    const obelisk = new THREE.Mesh(shared.sharedShrineGeo, bodyMat);
    obelisk.position.y = 1.25;
    obelisk.castShadow = true;
    attachOutline(obelisk, 1.06);
    bodyPivot.add(obelisk);

    const crystal = new THREE.Mesh(shared.sharedShrineCrystalGeo, emissiveMat);
    crystal.position.y = 2.85;
    bodyPivot.add(crystal);
  } else if (archetype === "phantom") {
    const cloak = new THREE.Mesh(shared.sharedPhantomCloakGeo, bodyMat);
    cloak.position.y = 0.95;
    cloak.castShadow = true;
    attachOutline(cloak, 1.07);
    bodyPivot.add(cloak);

    const bladeL = new THREE.Mesh(shared.sharedPhantomBladeGeo, emissiveMat);
    bladeL.position.set(-0.46, 0.95, 0.35);
    bodyPivot.add(bladeL);

    const bladeR = new THREE.Mesh(shared.sharedPhantomBladeGeo, emissiveMat);
    bladeR.position.set(0.46, 0.95, 0.35);
    bodyPivot.add(bladeR);
  } else if (archetype === "warden_boss" || archetype === "twilight_boss") {
    const core = new THREE.Mesh(shared.sharedBossCoreGeo, bodyMat);
    core.position.y = 1.45;
    core.castShadow = true;
    attachOutline(core, 1.05);
    bodyPivot.add(core);

    const crown = new THREE.Mesh(shared.sharedBossCrownGeo, emissiveMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 2.9;
    bodyPivot.add(crown);

    if (archetype === "twilight_boss") {
      const wingL = new THREE.Mesh(shared.sharedBossWingGeo, emissiveMat);
      wingL.position.set(-1.35, 2.1, -0.2);
      wingL.rotation.z = 0.4;
      bodyPivot.add(wingL);

      const wingR = new THREE.Mesh(shared.sharedBossWingGeo, emissiveMat);
      wingR.position.set(1.35, 2.1, -0.2);
      wingR.rotation.z = -0.4;
      bodyPivot.add(wingR);
    }

    const eye = new THREE.Mesh(shared.sharedBossEyeGeo, emissiveMat);
    eye.position.set(0, 2.0, 0.85);
    bodyPivot.add(eye);
  } else {
    const geo1 = new THREE.CylinderGeometry(0.42 * theme.scale, 0.34 * theme.scale, 1.0 * theme.scale, 6);
    const geo2 = new THREE.BoxGeometry(0.36 * theme.scale, 0.14 * theme.scale, 0.22);
    disposables.push(geo1, geo2);

    const torso = new THREE.Mesh(geo1, bodyMat);
    torso.position.y = 0.85 * theme.scale;
    torso.castShadow = true;
    attachOutline(torso, 1.07);
    bodyPivot.add(torso);

    const eye = new THREE.Mesh(geo2, emissiveMat);
    eye.position.set(0, 1.05 * theme.scale, 0.36 * theme.scale);
    bodyPivot.add(eye);

    if (archetype !== "training_dummy") {
      leftLeg = new THREE.Mesh(shared.sharedEnemyLegGeo, bodyMat);
      leftLeg.position.set(-0.2 * theme.scale, 0.24 * theme.scale, 0);
      rightLeg = new THREE.Mesh(shared.sharedEnemyLegGeo, bodyMat);
      rightLeg.position.set(0.2 * theme.scale, 0.24 * theme.scale, 0);
      bodyPivot.add(leftLeg, rightLeg);
    }

    if (archetype === "crusher") {
      const hornGeo = new THREE.ConeGeometry(0.18, 0.55, 6);
      disposables.push(hornGeo);
      const leftHorn = new THREE.Mesh(hornGeo, emissiveMat);
      leftHorn.position.set(-0.42, 1.75, 0.1);
      leftHorn.rotation.z = 0.4;
      bodyPivot.add(leftHorn);

      const rightHorn = new THREE.Mesh(hornGeo, emissiveMat);
      rightHorn.position.set(0.42, 1.75, 0.1);
      rightHorn.rotation.z = -0.4;
      bodyPivot.add(rightHorn);
    }
  }

  const outerRadius = Math.max(0.9, attackRadius);
  const teleOuterGeo = new THREE.RingGeometry(outerRadius - 0.13, outerRadius, 8);
  const teleOuterMat = new THREE.MeshBasicMaterial({
    color: "#ef4444",
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const teleFillGeo = new THREE.CircleGeometry(outerRadius, 28);
  const teleFillMat = new THREE.MeshBasicMaterial({
    color: "#f43f5e",
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
  });
  // Geometric diamond reticle for shape+color readability (enhanced in colorblind mode)
  const teleTicksGeo = new THREE.RingGeometry(outerRadius * 0.56, outerRadius * 0.65, 4);
  const teleTicksMat = new THREE.MeshBasicMaterial({
    color: "#fbbf24",
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  disposables.push(teleOuterGeo, teleOuterMat, teleFillGeo, teleFillMat, teleTicksGeo, teleTicksMat);

  const telegraphOuter = new THREE.Mesh(teleOuterGeo, teleOuterMat);
  telegraphOuter.rotation.x = -Math.PI / 2;
  telegraphOuter.position.y = 0.04;
  telegraphOuter.visible = false;
  root.add(telegraphOuter);

  const telegraphFill = new THREE.Mesh(teleFillGeo, teleFillMat);
  telegraphFill.rotation.x = -Math.PI / 2;
  telegraphFill.position.y = 0.035;
  telegraphFill.visible = false;
  root.add(telegraphFill);

  const telegraphTicks = new THREE.Mesh(teleTicksGeo, teleTicksMat);
  telegraphTicks.rotation.x = -Math.PI / 2;
  telegraphTicks.position.y = 0.044;
  telegraphTicks.visible = false;
  root.add(telegraphTicks);

  const contactShadow = createContactShadowMesh(theme.scale * 0.95);
  root.add(contactShadow);

  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.y =
    archetype === "warden_boss" || archetype === "twilight_boss" ? 3.7 : 2.2 * theme.scale;
  const bgBar = new THREE.Mesh(shared.sharedHpBgGeo, shared.sharedHpBgMat);
  const hpFillMat = new THREE.MeshBasicMaterial({ color: theme.glow, side: THREE.DoubleSide });
  disposables.push(hpFillMat);
  const hpBarFill = new THREE.Mesh(shared.sharedHpFillGeo, hpFillMat);
  hpBarFill.position.z = 0.01;
  hpBarGroup.add(bgBar, hpBarFill);
  root.add(hpBarGroup);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    contactShadow,
    bodyMat,
    emissiveMat,
    telegraphFill,
    telegraphOuter,
    telegraphTicks,
    hpBarFill,
    hpBarGroup,
    disposables,
  };
}

export function applyTelegraphStyle(rig: EnemyRig, colorblind: boolean): void {
  const outerMat = rig.telegraphOuter.material as THREE.MeshBasicMaterial;
  const fillMat = rig.telegraphFill.material as THREE.MeshBasicMaterial;
  const ticksMat = rig.telegraphTicks.material as THREE.MeshBasicMaterial;
  if (colorblind) {
    outerMat.color.set("#f59e0b");
    fillMat.color.set("#0284c7");
    fillMat.opacity = 0.38;
    ticksMat.color.set("#facc15");
    ticksMat.opacity = 0.95;
  } else {
    outerMat.color.set("#ef4444");
    fillMat.color.set("#f43f5e");
    fillMat.opacity = 0.32;
    ticksMat.color.set("#fbbf24");
    ticksMat.opacity = 0.65;
  }
}

export function createSwordTrailMesh(): {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  geo: THREE.RingGeometry;
} {
  const geo = new THREE.RingGeometry(1.05, 2.65, 24, 1, -0.95, 1.9);
  const mat = new THREE.MeshBasicMaterial({
    color: "#38bdf8",
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.visible = false;
  return { mesh, mat, geo };
}

export function disposeEnemyRig(rig: EnemyRig): void {
  for (const d of rig.disposables) {
    d.dispose();
  }
}

export function createCollectibleMesh(kind: "gold" | "gem" | "heal" | "star_orb"): THREE.Mesh {
  const colorMap: Record<typeof kind, string> = {
    gold: "#fbbf24",
    gem: "#38bdf8",
    heal: "#34d399",
    star_orb: "#f472b6",
  };
  const geo =
    kind === "gold"
      ? new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12)
      : new THREE.OctahedronGeometry(0.32, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: colorMap[kind],
    emissive: colorMap[kind],
    emissiveIntensity: 1.2,
    metalness: 0.65,
    roughness: 0.2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.65;
  if (kind === "gold") mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function createCrystalNodeMesh(): THREE.Mesh {
  const geo = new THREE.OctahedronGeometry(0.65, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: "#22d3ee",
    emissive: "#06b6d4",
    emissiveIntensity: 1.4,
    roughness: 0.15,
    metalness: 0.5,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.85;
  mesh.castShadow = true;
  return mesh;
}

export function createTreasureChestMesh(): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: "#334155",
    metalness: 0.6,
    roughness: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: "#f59e0b",
    emissive: "#b45309",
    emissiveIntensity: 0.5,
    metalness: 0.8,
    roughness: 0.25,
  });
  const lockMat = new THREE.MeshStandardMaterial({
    color: "#38bdf8",
    emissive: "#0ea5e9",
    emissiveIntensity: 1.4,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.62, 0.72), baseMat);
  body.position.y = 0.31;
  body.castShadow = true;
  group.add(body);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 0.78), trimMat);
  lid.position.y = 0.72;
  lid.castShadow = true;
  group.add(lid);

  const lock = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), lockMat);
  lock.position.set(0, 0.55, 0.4);
  group.add(lock);

  return group;
}
