import * as THREE from "three";
import { AnalyticsClient } from "@/game/analytics/AnalyticsClient";
import {
  applyBiomeToArena,
  applyPlayerAppearance,
  applyTelegraphStyle,
  buildArenaEnvironment,
  configureWeatherTheme,
  createCollectibleMesh,
  createCrystalNodeMesh,
  createEnemyRig,
  createPlayerRig,
  createSwordTrailMesh,
  createTreasureChestMesh,
  createWeatherParticles,
  disposeEnemyRig,
  setOutlinesEnabled,
  type ArenaEnvironment,
  type EnemyRig,
  type PlayerRig,
  type WeatherSystem,
} from "@/game/assets/MeshFactory";
import { PostProcessPipeline } from "@/game/assets/PostProcessPipeline";
import { createProceduralTextures, type ProceduralTextureSet } from "@/game/assets/TextureFactory";
import { SoundEngine } from "@/game/audio/SoundEngine";
import { getCharacterById, getEquipmentById, getSkinById } from "@/game/config/catalog";
import { getEffectivePostSettings, GRAPHICS_PRESETS } from "@/game/config/graphics";
import { getMissionById } from "@/game/config/missions";
import { computePlayerStats, rollRelicChoices } from "@/game/config/relics";
import { ENEMY_CONFIGS, getWaveSpawns, MAX_STORY_WAVES } from "@/game/config/waves";
import {
  advanceStaggerMeter,
  canTriggerCoyoteJump,
  computeAttackHitstop,
  COYOTE_TIME_SEC,
  decayInputBuffer,
  findSoftLockYaw,
  queueBufferedAction,
  STAGGER_THRESHOLD_BOSS,
  STAGGER_THRESHOLD_STANDARD,
  type InputBufferState,
} from "@/game/engine/combatFeel";
import {
  ARENA_RADIUS,
  circleOverlap,
  distance2D,
  isTargetInAttackArc,
  normalizeAngle,
  resolveArenaAndPillars,
} from "@/game/physics/collision";
import {
  createDefaultProfile,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  normalizeAccessibilitySettings,
} from "@/game/progression/ProfileStore";
import type {
  AccessibilitySettings,
  ArenaBiome,
  DamageNumberEvent,
  EnemyArchetype,
  GameHudSnapshot,
  GraphicsPreferences,
  GraphicsQuality,
  LocaleCode,
  MissionDefinition,
  OnboardingStepId,
  PerformanceMetrics,
  PlayerProfile,
  RelicId,
  ScreenState,
  Vec2,
  WeatherType,
} from "@/game/types";

interface EnemyEntity {
  id: string;
  archetype: EnemyArchetype;
  pos: Vec2;
  vel: Vec2;
  yaw: number;
  hp: number;
  maxHp: number;
  radius: number;
  moveSpeed: number;
  attackRange: number;
  attackRadius: number;
  telegraphDuration: number;
  cooldownDuration: number;
  damage: number;
  scoreValue: number;
  state: "chase" | "telegraph" | "cooldown" | "staggered";
  stateTimer: number;
  telegraphTriggeredEcho: boolean;
  hitFlashTimer: number;
  staggerValue: number;
  maxStagger: number;
  flinchTimer: number;
  burnTimer?: number;
  burnDps?: number;
  burnTickAccum?: number;
  chillTimer?: number;
  rig: EnemyRig | null;
}

interface PooledSwordTrail {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  geo: THREE.RingGeometry;
  active: boolean;
  life: number;
  maxLife: number;
}

interface FloatingDamageEntry extends DamageNumberEvent {
  worldX: number;
  worldY: number;
  worldZ: number;
  life: number;
}

interface ProjectileEntity {
  id: string;
  pos: Vec2;
  vel: Vec2;
  radius: number;
  damage: number;
  life: number;
  echoTriggered: boolean;
  mesh: THREE.Mesh | null;
}

interface CollectibleEntity {
  id: string;
  kind: "gold" | "gem" | "heal" | "star_orb";
  pos: Vec2;
  value: number;
  life: number;
  mesh: THREE.Mesh | null;
}

interface CrystalNodeEntity {
  id: string;
  pos: Vec2;
  active: boolean;
  respawnTimer: number;
  mesh: THREE.Mesh | null;
}

interface TreasureChestEntity {
  id: string;
  pos: Vec2;
  opened: boolean;
  mesh: THREE.Group | null;
}

interface PooledRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface PooledSpark {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onRunFinished?: (snapshot: GameHudSnapshot, outcome: "victory" | "defeat") => void;
  onBankMidRunCoins?: (gold: number, gems: number, xp: number) => void;
  onReady?: () => void;
  onError?: (reason: string) => void;
}

export interface EngineOptions {
  container: HTMLElement | null;
  callbacks: EngineCallbacks;
  analytics?: AnalyticsClient;
  sound?: SoundEngine;
  initialGraphics?: GraphicsQuality;
  initialGraphicsPrefs?: GraphicsPreferences;
  initialLocale?: LocaleCode;
  initialProfile?: PlayerProfile;
}

export class ShatterspireEngine {
  private readonly container: HTMLElement | null;
  private readonly callbacks: EngineCallbacks;
  public readonly analytics: AnalyticsClient;
  public readonly sound: SoundEngine;

  // Three.js objects
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private dirLight: THREE.DirectionalLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;
  private textures: ProceduralTextureSet | null = null;
  private arena: ArenaEnvironment | null = null;
  private weatherSystem: WeatherSystem | null = null;
  private playerRig: PlayerRig | null = null;
  private readonly ringPool: PooledRing[] = [];
  private ringPoolCursor = 0;
  private readonly maxSparkPool = 256;
  private readonly sparkPool: PooledSpark[] = [];
  private sparkPoolCursor = 0;
  private sparkInstancedMesh: THREE.InstancedMesh | null = null;
  private readonly tempObj = new THREE.Object3D();
  private readonly tempColor = new THREE.Color();
  private readonly tempProjVec = new THREE.Vector3();
  private postProcess: PostProcessPipeline | null = null;
  private readonly trailPool: PooledSwordTrail[] = [];
  private trailPoolCursor = 0;

  private sparkGeo: THREE.BoxGeometry | null = null;
  private ringGeo: THREE.RingGeometry | null = null;
  private projectileGeo: THREE.SphereGeometry | null = null;
  private projectileMat: THREE.MeshBasicMaterial | null = null;

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private disposed = false;
  private graphicsQuality: GraphicsQuality = "high";
  private graphicsPrefs: GraphicsPreferences = { ...GRAPHICS_PRESETS.high };
  private frameMsSamples: number[] = [];
  private currentFps = 60;
  private low1PctFps = 60;
  private avgFrameMs = 16.6;
  private worstFrameMs = 16.6;
  private hudEmitAccum = 0;
  private lowFpsAccum = 0;
  private autoScaledQuality = false;

  // Phase 1 Game Feel, Accessibility, Damage Popups & Subtitles
  private accessibility: AccessibilitySettings = { ...DEFAULT_ACCESSIBILITY_SETTINGS };
  private inputBuffer: InputBufferState = { action: null, timer: 0 };
  private coyoteTimer = 0;
  private cameraFovOffset = 0;
  private screenFlashColor: string | null = null;
  private screenFlashAlpha = 0;
  private attackSquash = 0;
  private readonly damageNumbers: FloatingDamageEntry[] = [];
  private readonly subtitles: Array<{ id: string; key: string; life: number }> = [];

  // Profile & mission state
  private profile: PlayerProfile;
  private activeMission: MissionDefinition = getMissionById("story_1");
  private activeBiome: ArenaBiome = "sunspire";
  private activeWeather: WeatherType = "sun_dust";

  // Core game state
  private screen: ScreenState = "title";
  private wave = 0;
  private endlessMode = false;
  private elapsedMs = 0;
  private hitstopTimer = 0;
  private screenShake = 0;
  private cameraZoom = 1.0;
  private targetCameraZoom = 1.0;
  private runNonce = "";
  private runFinishedDispatched = false;

  // Player state + jump/animation physics
  private playerPos: Vec2 = { x: 0, z: 4.5 };
  private playerVel: Vec2 = { x: 0, z: 0 };
  private playerY = 0;
  private playerVy = 0;
  private airJumpsUsed = 0;
  private landingSquash = 0;
  private walkCycle = 0;
  private prevStepSign = 1;
  private walkBlend = 0;
  private turnBank = 0;
  private blinkTimer = 3.2;
  private playerYaw = Math.PI;
  private headYawOffset = 0;
  private readonly playerRadius = 0.58;
  private playerHp = 100;
  private playerMaxHp = 100;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDir: Vec2 = { x: 0, z: -1 };
  private invulnTimer = 0;
  private attackCooldown = 0;
  private attackAnimTimer = 0;
  private pendingDoubleStrikeTimer = 0;
  private pendingDoubleStrikeDamage = 0;
  private whirlwindCooldown = 0;
  private whirlwindAnimTimer = 0;
  private healingCooldown = 0;
  private critHits = 0;
  private lastCritTimestamp = 0;
  private comboStep = 0;
  private comboResetTimer = 0;
  private shatterCooldown = 0;
  private resonance = 0;
  private readonly maxResonance = 3;
  private combo = 0;
  private maxCombo = 0;
  private comboDecayTimer = 0;
  private score = 0;
  private kills = 0;
  private perfectDashes = 0;
  private collectiblesPicked = 0;
  private shrinesCleared = 0;
  private timeRemainingSec: number | null = null;
  private runGoldEarned = 0;
  private runGemsEarned = 0;
  private runXpEarned = 0;
  private runTokensEarned = 0;
  private relics: RelicId[] = [];
  private relicChoices: RelicId[] = [];
  private lastHitTimestamp = 0;
  private lastPerfectDashTimestamp = 0;

  // Onboarding
  private onboardingActive = false;
  private onboardingStep: OnboardingStepId = "complete";
  private onboardingProgress = 0;
  private onboardingTarget = 1;
  private onboardingStepStartMs = 0;
  private readonly waypointPos: Vec2 = { x: 0, z: -6.5 };

  // Entities
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private collectibles: CollectibleEntity[] = [];
  private crystals: CrystalNodeEntity[] = [];
  private chests: TreasureChestEntity[] = [];
  private entityCounter = 0;
  private bannerKey: string | null = null;
  private bannerWave: number | null = null;
  private bannerTimer = 0;
  private toastTextKey: string | null = null;
  private toastTimer = 0;
  private waveTransitionTimer = 0;

  // Input state
  private keys = new Set<string>();
  private uiControls = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
  };
  private touchMoveVec: Vec2 = { x: 0, z: 0 };
  private automationMoveVec: Vec2 = { x: 0, z: 0 };
  private pointerWorld: Vec2 | null = null;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(options: EngineOptions) {
    this.container = options.container;
    this.callbacks = options.callbacks;
    this.analytics = options.analytics ?? new AnalyticsClient(options.initialLocale ?? "en");
    this.sound = options.sound ?? new SoundEngine();
    if (options.initialGraphicsPrefs) {
      this.graphicsPrefs = { ...options.initialGraphicsPrefs };
      this.graphicsQuality = options.initialGraphicsPrefs.quality;
    } else {
      this.graphicsQuality = options.initialGraphics ?? "high";
      this.graphicsPrefs = { ...GRAPHICS_PRESETS[this.graphicsQuality] };
    }
    this.profile = options.initialProfile ?? createDefaultProfile();
    this.accessibility = normalizeAccessibilitySettings(this.profile.accessibility);
    this.activeMission = getMissionById(this.profile.activeMissionId);
    this.activeBiome = this.activeMission.biome;
    this.activeWeather = this.activeMission.weather;
    this.runNonce = this.generateNonce();

    if (this.container && typeof window !== "undefined") {
      this.initThree(this.container);
      this.bindDomInputs();
      this.sound.startPulse();
      this.startLoop();
    }

    this.analytics.track("session_start", {
      graphicsProfile: this.graphicsQuality,
      headless: this.container === null,
    });
    this.emitHudSnapshot();
  }

  private generateNonce(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `run_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    }
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const bytes = crypto.getRandomValues(new Uint8Array(10));
      return `run_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
    }
    return `run_${Date.now().toString(36)}_fallback`;
  }

  private initThree(container: HTMLElement): void {
    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: this.graphicsPrefs.antialias,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      });
    } catch {
      this.callbacks.onError?.("webgl_unavailable");
      this.analytics.track("game_error", { code: "webgl_unavailable" });
      return;
    }
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.5, this.graphicsPrefs.viewDistance);
    camera.position.set(0, 15.5, 16.5);
    camera.lookAt(0, 0, 2);
    this.camera = camera;

    const hemi = new THREE.HemisphereLight("#60a5fa", "#0f172a", 0.9);
    scene.add(hemi);

    const dir = new THREE.DirectionalLight("#fde68a", 1.85);
    dir.position.set(14, 24, 12);
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 65;
    const d = 20;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    scene.add(dir);
    this.dirLight = dir;

    const rimLight = new THREE.DirectionalLight("#38bdf8", 1.0);
    rimLight.position.set(-16, 12, -14);
    scene.add(rimLight);
    this.rimLight = rimLight;

    this.textures = createProceduralTextures();
    this.arena = buildArenaEnvironment(this.textures);
    scene.add(this.arena.group);

    this.weatherSystem = createWeatherParticles(300);
    scene.add(this.weatherSystem.points);

    this.playerRig = createPlayerRig();
    this.playerRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    scene.add(this.playerRig.root);

    // Pooled sword slash arc ribbons
    for (let i = 0; i < 6; i++) {
      const trail = createSwordTrailMesh();
      scene.add(trail.mesh);
      this.trailPool.push({
        ...trail,
        active: false,
        life: 0,
        maxLife: 0.16,
      });
    }

    this.postProcess = new PostProcessPipeline(renderer, scene, camera, width, height);

    this.sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const sparkMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    const sparkMesh = new THREE.InstancedMesh(this.sparkGeo, sparkMat, this.maxSparkPool);
    sparkMesh.frustumCulled = false;
    for (let i = 0; i < this.maxSparkPool; i++) {
      this.sparkPool.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
      });
      this.tempObj.position.set(0, -100, 0);
      this.tempObj.scale.setScalar(0);
      this.tempObj.updateMatrix();
      sparkMesh.setMatrixAt(i, this.tempObj.matrix);
      sparkMesh.setColorAt(i, this.tempColor.set("#ffffff"));
    }
    sparkMesh.instanceMatrix.needsUpdate = true;
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    scene.add(sparkMesh);
    this.sparkInstancedMesh = sparkMesh;

    this.ringGeo = new THREE.RingGeometry(0.82, 1.0, 32);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: "#38bdf8",
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      this.ringPool.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: 0.2,
        startScale: 0.5,
        endScale: 2.0,
      });
    }

    this.projectileGeo = new THREE.SphereGeometry(0.32, 10, 10);
    this.projectileMat = new THREE.MeshBasicMaterial({ color: "#c084fc" });

    this.setGraphicsPreferences(this.graphicsPrefs);
    this.applyMissionAtmosphere();
    this.syncPlayerAppearance();
    this.callbacks.onReady?.();
  }

  public setProfile(profile: PlayerProfile): void {
    this.profile = profile;
    this.accessibility = normalizeAccessibilitySettings(profile.accessibility);
    this.syncPlayerAppearance();
    const stats = computePlayerStats(this.relics, this.profile);
    this.playerMaxHp = stats.maxHp;
    if (this.screen === "title") {
      this.playerHp = this.playerMaxHp;
    }
    this.syncEnemyAccessibilityStyles();
    this.emitHudSnapshot();
  }

  private syncEnemyAccessibilityStyles(): void {
    const outlines = getEffectivePostSettings(
      this.graphicsPrefs,
      this.accessibility.reducedMotion,
    ).outlinesEnabled;
    if (this.playerRig) {
      setOutlinesEnabled(this.playerRig.root, outlines);
    }
    for (const e of this.enemies) {
      if (e.rig) {
        applyTelegraphStyle(e.rig, this.accessibility.colorblindTelegraphs);
        setOutlinesEnabled(e.rig.root, outlines);
      }
    }
  }

  private pushSubtitle(key: string): void {
    if (!this.accessibility.audioSubtitles) return;
    const existing = this.subtitles.find((s) => s.key === key);
    if (existing) {
      existing.life = 2.1;
      return;
    }
    this.subtitles.push({ id: `sub_${++this.entityCounter}`, key, life: 2.1 });
    if (this.subtitles.length > 3) {
      this.subtitles.shift();
    }
  }

  private triggerScreenFlash(color: string, baseAlpha: number): void {
    if (this.accessibility.flashIntensity <= 0.01) return;
    const scale = this.accessibility.reducedMotion
      ? this.accessibility.flashIntensity * 0.35
      : this.accessibility.flashIntensity;
    this.screenFlashColor = color;
    this.screenFlashAlpha = Math.min(0.65, Math.max(this.screenFlashAlpha, baseAlpha * scale));
  }

  private applyMissionAtmosphere(): void {
    if (!this.scene || !this.arena) return;
    applyBiomeToArena(this.arena, this.scene, this.dirLight, this.rimLight, this.activeBiome);
    if (this.weatherSystem) {
      configureWeatherTheme(this.weatherSystem, this.activeWeather);
    }
    this.postProcess?.setBiome(this.activeBiome);
    this.sound.setBiome(this.activeBiome);
  }

  public previewBiome(biome: ArenaBiome, weather: WeatherType): void {
    this.activeBiome = biome;
    this.activeWeather = weather;
    this.applyMissionAtmosphere();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
      return;
    }
    this.sound.unlock();
    const code = e.code;
    this.keys.add(code);

    // Prevent browser scrolling on movement & jump keys
    if (
      code === "Space" ||
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight"
    ) {
      e.preventDefault();
    }

    if (code === "Escape" && !e.repeat) {
      if (this.screen === "playing") {
        this.pauseGame();
      } else if (this.screen === "paused") {
        this.resumeGame();
      }
      return;
    }

    if (this.screen !== "playing") return;

    // Prevent accidental repeat triggers from holding action keys
    if (e.repeat) return;

    if (code === "Space") {
      this.triggerJump();
    } else if (code === "Enter" || code === "KeyJ") {
      this.triggerStrike();
    } else if (code === "KeyE") {
      this.triggerInteract();
    } else if (code === "KeyF" || code === "KeyK") {
      this.triggerShatter();
    } else if (code === "KeyR") {
      this.triggerDash();
    } else if (code === "KeyQ") {
      this.triggerWhirlwind();
    } else if (code === "KeyH") {
      this.triggerHeal();
    }
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.uiControls = { up: false, down: false, left: false, right: false, sprint: false };
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.screen !== "playing") return;
    this.targetCameraZoom = Math.max(0.72, Math.min(1.35, this.targetCameraZoom + e.deltaY * 0.0006));
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.renderer || !this.camera) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.floorPlane, hit)) {
      this.pointerWorld = { x: hit.x, z: hit.z };
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.screen !== "playing") return;
    if (e.target !== this.renderer?.domElement) return;
    this.sound.unlock();
    this.onPointerMove(e);
    if (e.button === 0) {
      this.triggerStrike();
    } else if (e.button === 2) {
      this.triggerShatter();
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (e.target === this.renderer?.domElement) {
      e.preventDefault();
    }
  };

  private syncPlayerAppearance(): void {
    if (!this.playerRig) return;
    const skin = getSkinById(this.profile.equippedSkin);
    const weapon = getEquipmentById(this.profile.equipped.weapon);
    const character = getCharacterById(this.profile.equippedCharacter);
    applyPlayerAppearance(this.playerRig, skin, weapon, character);
  }

  private onResize = (): void => {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postProcess?.setSize(w, h, this.renderer.getPixelRatio());
  };

  private bindDomInputs(): void {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("contextmenu", this.onContextMenu);
    window.addEventListener("wheel", this.onWheel, { passive: true });
    window.addEventListener("resize", this.onResize);
    window.addEventListener("blur", this.onWindowBlur);
  }

  private unbindDomInputs(): void {
    if (typeof window === "undefined") return;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("contextmenu", this.onContextMenu);
    window.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("blur", this.onWindowBlur);
  }

  private startLoop(): void {
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      if (this.disposed) return;
      const rawMs = now - this.lastFrameTime;
      const rawDt = rawMs / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      // 120-frame frame-time & 1% low FPS profiler
      const clampedMs = Math.min(100, Math.max(1, rawMs));
      this.frameMsSamples.push(clampedMs);
      if (this.frameMsSamples.length > 120) {
        this.frameMsSamples.shift();
      }
      const sumMs = this.frameMsSamples.reduce((a, b) => a + b, 0);
      this.avgFrameMs = sumMs / this.frameMsSamples.length;
      this.currentFps = Math.min(240, Math.round(1000 / Math.max(1, this.avgFrameMs)));
      const sorted = this.frameMsSamples.slice().sort((a, b) => b - a);
      const p99Ms = sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * 0.01)))];
      this.worstFrameMs = sorted[0] ?? this.avgFrameMs;
      this.low1PctFps = Math.min(this.currentFps, Math.round(1000 / Math.max(1, p99Ms)));

      // Adaptive FPS protection: step down shadows/resolution gently if sustained <34 FPS on High/Ultra
      if (
        !this.autoScaledQuality &&
        this.frameMsSamples.length >= 90 &&
        this.currentFps < 34 &&
        (this.graphicsQuality === "high" || this.graphicsQuality === "ultra")
      ) {
        this.lowFpsAccum += dt;
        if (this.lowFpsAccum >= 2.5) {
          this.autoScaledQuality = true;
          this.analytics.track("perf_frame_drop", {
            avgFps: this.currentFps,
            fromQuality: this.graphicsQuality,
          });
          this.setGraphicsPreferences({
            ...this.graphicsPrefs,
            resolutionScale: Math.min(this.graphicsPrefs.resolutionScale, 0.8),
            shadowQuality: "low",
            particleDensity: Math.min(this.graphicsPrefs.particleDensity, 0.55),
          });
        }
      } else {
        this.lowFpsAccum = 0;
      }

      this.update(dt);
      this.renderScene(now / 1000);

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHudSnapshot();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.setGraphicsPreferences(GRAPHICS_PRESETS[quality]);
  }

  public setGraphicsPreferences(prefs: GraphicsPreferences): void {
    this.graphicsPrefs = { ...prefs };
    this.graphicsQuality = prefs.quality;
    if (this.renderer && this.dirLight) {
      const shadows = prefs.shadowQuality !== "off";
      this.renderer.shadowMap.enabled = shadows;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.dirLight.castShadow = shadows;
      const mapSize = prefs.shadowQuality === "high" ? 2048 : 1024;
      if (this.dirLight.shadow.mapSize.x !== mapSize) {
        this.dirLight.shadow.mapSize.set(mapSize, mapSize);
        this.dirLight.shadow.map?.dispose();
        this.dirLight.shadow.map = null;
      }
      const maxDpr = prefs.quality === "ultra" ? 2 : prefs.quality === "high" ? 1.5 : 1.25;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * prefs.resolutionScale;
      this.renderer.setPixelRatio(dpr);
      this.renderer.toneMappingExposure = prefs.postBloomTint ? 1.18 : 1.02;
      if (this.container) {
        const w = Math.max(320, this.container.clientWidth || window.innerWidth);
        const h = Math.max(240, this.container.clientHeight || window.innerHeight);
        const postPr = prefs.quality === "medium" ? Math.min(1.0, dpr * 0.85) : dpr;
        this.postProcess?.setSize(w, h, postPr);
      }
    }
    if (this.arena) {
      this.arena.skyDome.visible = prefs.quality !== "low";
    }
    if (this.camera) {
      this.camera.far = prefs.viewDistance;
      this.camera.updateProjectionMatrix();
    }
    if (this.weatherSystem) {
      this.weatherSystem.points.visible = prefs.particleDensity >= 0.4 && prefs.quality !== "low";
    }
    this.syncEnemyAccessibilityStyles();
  }

  public setTouchMove(x: number, z: number): void {
    this.touchMoveVec = { x, z };
  }

  public setControlInput(
    control: "up" | "down" | "left" | "right" | "sprint",
    active: boolean,
  ): void {
    this.sound.unlock();
    this.uiControls[control] = active;
    this.emitHudSnapshot();
  }

  public startNewRun(withOnboarding = true, missionId?: string): void {
    this.sound.unlock();
    this.clearEntities();
    this.runNonce = this.generateNonce();
    this.runFinishedDispatched = false;
    this.activeMission = getMissionById(missionId ?? this.profile.activeMissionId ?? "story_1");
    this.activeBiome = this.activeMission.biome;
    this.activeWeather = this.activeMission.weather;
    this.applyMissionAtmosphere();
    this.syncPlayerAppearance();

    this.screen = "playing";
    this.wave = withOnboarding ? 0 : 1;
    this.endlessMode = false;
    this.elapsedMs = 0;
    this.hitstopTimer = 0;
    this.screenShake = 0;
    this.cameraFovOffset = 0;
    this.screenFlashAlpha = 0;
    this.screenFlashColor = null;
    this.attackSquash = 0;
    this.inputBuffer = { action: null, timer: 0 };
    this.coyoteTimer = 0;
    this.damageNumbers.length = 0;
    this.subtitles.length = 0;
    this.sound.setMuffle(false);
    this.sound.setBossActive(false);

    const stats = computePlayerStats([], this.profile);
    this.playerPos = { x: 0, z: 5.5 };
    this.playerVel = { x: 0, z: 0 };
    this.playerY = 0;
    this.playerVy = 0;
    this.airJumpsUsed = 0;
    this.landingSquash = 0;
    this.walkCycle = 0;
    this.walkBlend = 0;
    this.playerYaw = Math.PI;
    this.playerMaxHp = stats.maxHp;
    this.playerHp = this.playerMaxHp;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0;
    this.attackCooldown = 0;
    this.attackAnimTimer = 0;
    this.pendingDoubleStrikeTimer = 0;
    this.pendingDoubleStrikeDamage = 0;
    this.whirlwindCooldown = 0;
    this.whirlwindAnimTimer = 0;
    this.healingCooldown = 0;
    this.critHits = 0;
    this.lastCritTimestamp = 0;
    this.comboStep = 0;
    this.shatterCooldown = 0;
    this.resonance = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboDecayTimer = 0;
    this.score = 0;
    this.kills = 0;
    this.perfectDashes = 0;
    this.collectiblesPicked = 0;
    this.shrinesCleared = 0;
    this.timeRemainingSec = this.activeMission.timeLimitSec ?? null;
    this.runGoldEarned = 0;
    this.runGemsEarned = 0;
    this.runXpEarned = 0;
    this.runTokensEarned = 0;
    this.relics = [];
    this.relicChoices = [];
    this.waveTransitionTimer = 0;
    this.automationMoveVec = { x: 0, z: 0 };

    if (withOnboarding) {
      this.startOnboarding();
    } else {
      this.onboardingActive = false;
      this.onboardingStep = "complete";
      this.sound.playMissionStart();
      this.spawnArenaCrystals();
      this.beginWave(1);
    }

    this.emitHudSnapshot();
  }

  private spawnArenaCrystals(): void {
    const spots: Vec2[] = [
      { x: -11.5, z: 0 },
      { x: 11.5, z: 0 },
    ];
    for (const s of spots) {
      const mesh = this.scene ? createCrystalNodeMesh() : null;
      if (mesh && this.scene) {
        mesh.position.set(s.x, 0.85, s.z);
        this.scene.add(mesh);
      }
      this.crystals.push({
        id: `crystal_${++this.entityCounter}`,
        pos: { ...s },
        active: true,
        respawnTimer: 0,
        mesh,
      });
    }

    // Interactive Treasure Chest in arena
    const chestPos = { x: 0, z: -11.5 };
    const chestMesh = this.scene ? createTreasureChestMesh() : null;
    if (chestMesh && this.scene) {
      chestMesh.position.set(chestPos.x, 0, chestPos.z);
      this.scene.add(chestMesh);
    }
    this.chests.push({
      id: `chest_${++this.entityCounter}`,
      pos: chestPos,
      opened: false,
      mesh: chestMesh,
    });
  }

  private startOnboarding(): void {
    this.onboardingActive = true;
    this.onboardingStep = "move";
    this.onboardingProgress = 0;
    this.onboardingTarget = 1;
    this.onboardingStepStartMs = this.elapsedMs;
    this.showBanner("banner.trial", null);
    if (this.arena) {
      this.arena.waypointRing.visible = true;
      this.arena.waypointRing.position.set(this.waypointPos.x, 0.05, this.waypointPos.z);
    }
    this.analytics.track("onboarding_step", {
      stepId: "move",
      action: "started",
      durationMs: 0,
    });
  }

  public skipOnboarding(): void {
    if (!this.onboardingActive) return;
    this.analytics.track("onboarding_step", {
      stepId: this.onboardingStep,
      action: "skipped",
      durationMs: Math.round(this.elapsedMs - this.onboardingStepStartMs),
    });
    this.onboardingActive = false;
    this.onboardingStep = "complete";
    if (this.arena) {
      this.arena.waypointRing.visible = false;
    }
    this.clearEntities();
    this.sound.playMissionStart();
    this.spawnArenaCrystals();
    this.beginWave(1);
    this.emitHudSnapshot();
  }

  private advanceOnboardingStep(next: OnboardingStepId): void {
    const prev = this.onboardingStep;
    this.analytics.track("onboarding_step", {
      stepId: prev,
      action: "completed",
      durationMs: Math.round(this.elapsedMs - this.onboardingStepStartMs),
    });
    this.onboardingStepStartMs = this.elapsedMs;
    this.onboardingStep = next;

    if (next === "strike") {
      if (this.arena) this.arena.waypointRing.visible = false;
      this.onboardingProgress = 0;
      this.onboardingTarget = 2;
      this.spawnEnemy("training_dummy", -3.2, -3.5);
      this.spawnEnemy("training_dummy", 3.2, -3.5);
      this.sound.playWaveClear();
    } else if (next === "perfect_dash") {
      this.onboardingProgress = 0;
      this.onboardingTarget = 1;
      const dummy = this.spawnEnemy("training_dummy", 0, -3.0);
      dummy.hp = 160;
      dummy.maxHp = 160;
      dummy.state = "telegraph";
      dummy.stateTimer = dummy.telegraphDuration;
      this.sound.playWaveClear();
    } else if (next === "complete") {
      this.onboardingActive = false;
      this.clearEntities();
      this.playerHp = this.playerMaxHp;
      this.sound.playMissionStart();
      this.spawnArenaCrystals();
      this.beginWave(1);
      this.sound.playWaveClear();
    }
    this.emitHudSnapshot();
  }

  private beginWave(waveNum: number): void {
    this.wave = waveNum;
    this.waveTransitionTimer = 0;
    const spawns = getWaveSpawns(waveNum, this.endlessMode ? undefined : this.activeMission);
    const isBoss = spawns.some(
      (s) => s.archetype === "warden_boss" || s.archetype === "twilight_boss",
    );

    let spawnIndex = 0;
    const totalCount = spawns.reduce((sum, s) => sum + s.count, 0);
    for (const group of spawns) {
      for (let i = 0; i < group.count; i++) {
        const angle = (spawnIndex / Math.max(1, totalCount)) * Math.PI * 2;
        const isBossType =
          group.archetype === "warden_boss" || group.archetype === "twilight_boss";
        const dist = isBossType ? 9.5 : group.archetype === "shrine" ? 9.0 : 11.2 + (spawnIndex % 2) * 2.2;
        const sx = Math.cos(angle) * dist;
        const sz = Math.sin(angle) * dist;
        const clamped = resolveArenaAndPillars({ x: sx, z: sz }, 1.4);
        this.spawnEnemy(group.archetype, clamped.x, clamped.z);
        spawnIndex++;
      }
    }

    // Spawn mission star orbs in collectible missions
    if (this.activeMission.collectibleTarget && waveNum <= this.activeMission.waves) {
      const orbsToSpawn = Math.max(2, Math.ceil(this.activeMission.collectibleTarget / 2));
      for (let i = 0; i < orbsToSpawn; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 4 + Math.random() * 9;
        const p = resolveArenaAndPillars({ x: Math.cos(a) * d, z: Math.sin(a) * d }, 0.6);
        this.spawnCollectible("star_orb", p.x, p.z, 1);
      }
    }

    this.showBanner(isBoss ? "banner.boss" : "banner.wave", isBoss ? null : waveNum);
    this.analytics.track("wave_start", { wave: waveNum, isBoss });
    this.emitHudSnapshot();
  }

  private spawnEnemy(archetype: EnemyArchetype, x: number, z: number): EnemyEntity {
    const cfg = ENEMY_CONFIGS[archetype];
    const diffMult =
      this.activeMission.difficulty === "heroic"
        ? 1.25
        : this.activeMission.difficulty === "hard"
          ? 1.12
          : 1.0;
    const scaleMult = (this.wave > 5 ? 1 + (this.wave - 5) * 0.14 : 1) * diffMult;
    const maxHp = Math.round(cfg.maxHp * scaleMult);
    const rig = this.scene ? createEnemyRig(archetype, cfg.attackRadius) : null;
    if (rig && this.scene) {
      applyTelegraphStyle(rig, this.accessibility.colorblindTelegraphs);
      setOutlinesEnabled(
        rig.root,
        getEffectivePostSettings(this.graphicsPrefs, this.accessibility.reducedMotion).outlinesEnabled,
      );
      rig.root.position.set(x, 0, z);
      this.scene.add(rig.root);
    }

    const isBossType = archetype === "warden_boss" || archetype === "twilight_boss";
    const maxStagger = isBossType ? STAGGER_THRESHOLD_BOSS : STAGGER_THRESHOLD_STANDARD;

    const enemy: EnemyEntity = {
      id: `enemy_${++this.entityCounter}`,
      archetype,
      pos: { x, z },
      vel: { x: 0, z: 0 },
      yaw: Math.atan2(this.playerPos.x - x, this.playerPos.z - z),
      hp: maxHp,
      maxHp,
      radius: cfg.radius,
      moveSpeed: cfg.moveSpeed,
      attackRange: cfg.attackRange,
      attackRadius: cfg.attackRadius,
      telegraphDuration: cfg.telegraphSec,
      cooldownDuration: cfg.cooldownSec,
      damage: cfg.damage,
      scoreValue: cfg.scoreValue,
      state: "chase",
      stateTimer: archetype === "training_dummy" ? 0.6 : 0.4 + Math.random() * 0.5,
      telegraphTriggeredEcho: false,
      hitFlashTimer: 0,
      staggerValue: 0,
      maxStagger,
      flinchTimer: 0,
      rig,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private spawnCollectible(
    kind: "gold" | "gem" | "heal" | "star_orb",
    x: number,
    z: number,
    value: number,
  ): void {
    const mesh = this.scene ? createCollectibleMesh(kind) : null;
    if (mesh && this.scene) {
      mesh.position.set(x, 0.65, z);
      this.scene.add(mesh);
    }
    this.collectibles.push({
      id: `col_${++this.entityCounter}`,
      kind,
      pos: { x, z },
      value,
      life: kind === "star_orb" ? 60 : 18,
      mesh,
    });
  }

  public pauseGame(): void {
    if (this.screen === "playing") {
      this.screen = "paused";
      this.sound.setCombatIntensity(0);
      this.emitHudSnapshot();
    }
  }

  public resumeGame(): void {
    if (this.screen === "paused") {
      this.screen = "playing";
      this.lastFrameTime = performance.now();
      this.emitHudSnapshot();
    }
  }

  public returnToTitle(): void {
    if (
      !this.runFinishedDispatched &&
      (this.runGoldEarned > 0 || this.runGemsEarned > 0 || this.runXpEarned > 0)
    ) {
      this.callbacks.onBankMidRunCoins?.(this.runGoldEarned, this.runGemsEarned, this.runXpEarned);
      this.runGoldEarned = 0;
      this.runGemsEarned = 0;
      this.runXpEarned = 0;
    }
    this.clearEntities();
    this.screen = "title";
    this.sound.setCombatIntensity(0);
    this.emitHudSnapshot();
  }

  public selectRelic(relicId: RelicId): void {
    if (this.screen !== "relic_draft") return;
    if (!this.relicChoices.includes(relicId)) return;
    this.relics.push(relicId);
    this.relicChoices = [];
    const stats = computePlayerStats(this.relics, this.profile);
    this.playerMaxHp = stats.maxHp;
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 20);
    this.screen = "playing";
    this.sound.playUiClick();
    this.analytics.track("relic_selected", { wave: this.wave, relicId });
    this.beginWave(this.wave + 1);
  }

  public continueEndless(): void {
    if (this.screen !== "victory") return;
    this.endlessMode = true;
    this.runFinishedDispatched = false;
    this.relicChoices = rollRelicChoices(this.relics);
    this.screen = "relic_draft";
    this.emitHudSnapshot();
  }

  private addShake(base: number): void {
    if (this.accessibility.shakeIntensity <= 0.01) return;
    const motionMult = this.accessibility.reducedMotion ? 0.25 : 1;
    this.screenShake = Math.max(
      this.screenShake,
      base * this.accessibility.shakeIntensity * motionMult,
    );
  }

  private spawnSwordTrailVfx(color: string, yaw: number, range: number): void {
    if (!this.scene || this.trailPool.length === 0 || this.accessibility.reducedMotion) return;
    const slot = this.trailPool[this.trailPoolCursor % this.trailPool.length];
    this.trailPoolCursor = (this.trailPoolCursor + 1) % this.trailPool.length;
    slot.active = true;
    slot.life = 0.16;
    slot.maxLife = 0.16;
    slot.mat.color.set(color);
    slot.mat.opacity = 0.85;
    slot.mesh.position.set(this.playerPos.x, 1.0 + this.playerY, this.playerPos.z);
    slot.mesh.rotation.z = yaw - Math.PI / 2 + (this.comboStep % 2 === 0 ? -0.25 : 0.25);
    const scale = range / 2.65;
    slot.mesh.scale.setScalar(scale);
    slot.mesh.visible = true;
  }

  private spawnDamagePopup(
    worldX: number,
    worldY: number,
    worldZ: number,
    amount: number,
    opts: { isCrit?: boolean; isHeal?: boolean; isSuper?: boolean; color?: string } = {},
  ): void {
    if (!this.accessibility.damageNumbers || amount <= 0) return;
    let xPct = 50;
    let yPct = 44;
    if (this.camera) {
      this.tempProjVec.set(worldX, worldY, worldZ).project(this.camera);
      xPct = Math.max(8, Math.min(92, (this.tempProjVec.x * 0.5 + 0.5) * 100));
      yPct = Math.max(10, Math.min(82, (-this.tempProjVec.y * 0.5 + 0.5) * 100));
    }
    this.damageNumbers.push({
      id: `dmg_${++this.entityCounter}`,
      xPct: Number(xPct.toFixed(1)),
      yPct: Number(yPct.toFixed(1)),
      worldX,
      worldY,
      worldZ,
      amount: Math.round(amount),
      isCrit: Boolean(opts.isCrit),
      isHeal: Boolean(opts.isHeal),
      isSuper: Boolean(opts.isSuper),
      color: opts.color ?? (opts.isCrit ? "#fde047" : opts.isHeal ? "#34d399" : "#f8fafc"),
      life: 0.65,
    });
    if (this.damageNumbers.length > 14) {
      this.damageNumbers.shift();
    }
  }

  public triggerStrike(): boolean {
    if (this.screen !== "playing") return false;
    if (this.attackCooldown > 0) {
      this.inputBuffer = queueBufferedAction("strike");
      return false;
    }
    const stats = computePlayerStats(this.relics, this.profile);
    const weaponDef = getEquipmentById(this.profile.equipped.weapon);

    this.orientPlayerForAttack();

    this.attackCooldown = 0.24 * stats.attackCooldownMultiplier;
    this.attackAnimTimer = 0.18;
    this.attackSquash = 0.24;
    this.comboResetTimer = 0.85;

    const stepDamage = this.comboStep === 2 ? 38 : this.comboStep === 1 ? 28 : 24;
    const baseDamage = Math.round(stepDamage * stats.attackDamageMultiplier);
    const isCrit = Math.random() < stats.critChance;
    const damage = isCrit ? Math.round(baseDamage * stats.critDamageMultiplier) : baseDamage;
    const range = 3.25 * (1 + (stats.attackArcMultiplier - 1) * 0.5);
    const halfArc = ((72 * Math.PI) / 180) * stats.attackArcMultiplier;
    const knockbackBase =
      (this.comboStep === 2 ? 4.8 : 2.6) *
      (stats.weaponEffect === "heavy_knockback" ? 1.38 : 1.0);
    const slashColor = isCrit ? "#fde047" : (weaponDef?.bladeColor ?? "#38bdf8");

    this.sound.playSlash(this.comboStep);
    this.spawnSwordTrailVfx(slashColor, this.playerYaw, range);
    this.spawnRingVfx(
      this.playerPos.x,
      this.playerPos.z,
      0.7,
      range * 0.9,
      slashColor,
      0.16,
    );

    let hitAny = false;
    for (const enemy of [...this.enemies]) {
      if (isTargetInAttackArc(this.playerPos, this.playerYaw, enemy.pos, enemy.radius, range, halfArc)) {
        this.damageEnemy(enemy, damage, knockbackBase, this.comboStep === 2 || isCrit, isCrit, false);
        this.applyWeaponHitEffect(enemy, damage, stats.weaponEffect);
        hitAny = true;
      }
    }

    if (hitAny && isCrit) {
      this.critHits++;
      this.lastCritTimestamp = this.elapsedMs;
      this.sound.playCrit();
      this.triggerScreenFlash("#fde047", 0.14);
      this.spawnSparks(this.playerPos.x, 1.1, this.playerPos.z, "#fde047", 10);
    }

    if (stats.doubleStrikeChance > 0 && Math.random() < stats.doubleStrikeChance) {
      this.pendingDoubleStrikeTimer = 0.085;
      this.pendingDoubleStrikeDamage = Math.max(
        6,
        Math.round(baseDamage * stats.doubleStrikeDamageRatio),
      );
    }

    // Check explosive Resonance Crystals
    for (const crystal of this.crystals) {
      if (
        crystal.active &&
        isTargetInAttackArc(this.playerPos, this.playerYaw, crystal.pos, 0.75, range, halfArc)
      ) {
        this.detonateCrystal(crystal);
      }
    }

    if (hitAny) {
      const weightStop = computeAttackHitstop({
        comboStep: this.comboStep,
        isCrit,
        isShatter: false,
        resonanceUsed: 0,
        reducedMotion: this.accessibility.reducedMotion,
      });
      this.hitstopTimer = Math.max(this.hitstopTimer, weightStop);
      if (this.comboStep === 2 || isCrit) {
        this.addShake(0.18);
      }
    }

    this.comboStep = (this.comboStep + 1) % 3;
    return true;
  }

  private applyWeaponHitEffect(
    enemy: EnemyEntity,
    hitDamage: number,
    effect: ReturnType<typeof computePlayerStats>["weaponEffect"],
  ): void {
    if (effect === "burn") {
      enemy.burnTimer = 2.6;
      enemy.burnDps = Math.max(6, Math.round(hitDamage * 0.22));
      this.spawnSparks(enemy.pos.x, 1.0, enemy.pos.z, "#fb923c", 6);
    } else if (effect === "chill") {
      enemy.chillTimer = 2.6;
      this.spawnSparks(enemy.pos.x, 1.0, enemy.pos.z, "#67e8f9", 6);
    } else if (effect === "chain_spark") {
      const arcDmg = Math.max(6, Math.round(hitDamage * 0.42));
      const nearby = this.enemies.find(
        (other) => other !== enemy && other.hp > 0 && distance2D(enemy.pos, other.pos) <= 4.6,
      );
      if (nearby) {
        this.damageEnemy(nearby, arcDmg, 1.8, false);
        this.spawnRingVfx(nearby.pos.x, nearby.pos.z, 0.25, 1.4, "#facc15", 0.18);
      }
    } else if (effect === "life_drain") {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 3);
      this.spawnSparks(this.playerPos.x, 1.0, this.playerPos.z, "#c084fc", 4);
    } else if (effect === "dragon_blast") {
      const blastDmg = Math.max(8, Math.round(hitDamage * 0.32));
      this.spawnRingVfx(enemy.pos.x, enemy.pos.z, 0.3, 2.5, "#f59e0b", 0.22);
      for (const other of [...this.enemies]) {
        if (other !== enemy && other.hp > 0 && circleOverlap(enemy.pos, 2.5, other.pos, other.radius)) {
          this.damageEnemy(other, blastDmg, 2.2, false);
        }
      }
    }
  }

  public triggerHeal(): boolean {
    if (this.screen !== "playing" || this.healingCooldown > 0) return false;
    const stats = computePlayerStats(this.relics, this.profile);
    if (!stats.healingUnlocked || stats.healSkillAmount <= 0) return false;

    this.healingCooldown = stats.healSkillCooldownSec;
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + stats.healSkillAmount);
    this.sound.playHeal();
    this.pushSubtitle("sub.heal");
    this.spawnDamagePopup(this.playerPos.x, 2.0, this.playerPos.z, stats.healSkillAmount, {
      isHeal: true,
      color: "#34d399",
    });
    this.spawnRingVfx(this.playerPos.x, this.playerPos.z, 0.4, 2.8, "#34d399", 0.32);
    this.spawnSparks(this.playerPos.x, 1.0, this.playerPos.z, "#34d399", 14);
    return true;
  }

  public triggerWhirlwind(): boolean {
    if (this.screen !== "playing" || this.whirlwindCooldown > 0) return false;
    const stats = computePlayerStats(this.relics, this.profile);
    if (!stats.whirlwindUnlocked) return false;

    this.whirlwindCooldown = 3.5;
    this.whirlwindAnimTimer = 0.32;
    this.sound.playWhirlwind();
    this.spawnRingVfx(this.playerPos.x, this.playerPos.z, 0.8, 3.8, "#fde047", 0.28);
    this.screenShake = Math.max(this.screenShake, 0.2);

    const dmg = Math.round(46 * stats.attackDamageMultiplier * stats.whirlwindDamageMultiplier);
    for (const enemy of [...this.enemies]) {
      if (circleOverlap(this.playerPos, 3.8, enemy.pos, enemy.radius)) {
        this.damageEnemy(enemy, dmg, 6.2, true);
      }
    }
    return true;
  }

  private detonateCrystal(crystal: CrystalNodeEntity): void {
    crystal.active = false;
    crystal.respawnTimer = 18;
    if (crystal.mesh) crystal.mesh.visible = false;
    this.sound.playExplosion();
    this.spawnRingVfx(crystal.pos.x, crystal.pos.z, 0.6, 5.4, "#22d3ee", 0.35);
    this.spawnSparks(crystal.pos.x, 1.0, crystal.pos.z, "#22d3ee", 18);
    this.screenShake = Math.max(this.screenShake, 0.28);
    for (const enemy of [...this.enemies]) {
      if (circleOverlap(crystal.pos, 5.4, enemy.pos, enemy.radius)) {
        this.damageEnemy(enemy, 65, 7.5, true);
      }
    }
  }

  public triggerDash(): boolean {
    if (this.screen !== "playing") return false;
    if (this.dashCooldown > 0 || this.dashTimer > 0) {
      this.inputBuffer = queueBufferedAction("dash");
      return false;
    }
    const stats = computePlayerStats(this.relics, this.profile);

    const move = this.getDesiredMoveVector();
    if (Math.hypot(move.x, move.z) > 0.1) {
      this.dashDir = { x: move.x, z: move.z };
      this.playerYaw = Math.atan2(move.x, move.z);
    } else {
      this.dashDir = { x: Math.sin(this.playerYaw), z: Math.cos(this.playerYaw) };
    }

    this.dashTimer = 0.18;
    this.dashCooldown = stats.dashCooldownSec;
    this.invulnTimer = Math.max(this.invulnTimer, stats.dashIFrameSec);

    this.sound.playDash();
    this.pushSubtitle("sub.dodge");
    if (!this.accessibility.reducedMotion) {
      this.cameraFovOffset = Math.max(this.cameraFovOffset, 3.2);
    }
    this.spawnRingVfx(this.playerPos.x, this.playerPos.z, 0.4, 1.8, "#22d3ee", 0.22);

    if (stats.voltDashDamage > 0) {
      this.spawnRingVfx(this.playerPos.x, this.playerPos.z, 0.6, 3.3, "#facc15", 0.24);
      for (const enemy of [...this.enemies]) {
        if (circleOverlap(this.playerPos, 3.3, enemy.pos, enemy.radius)) {
          this.damageEnemy(enemy, stats.voltDashDamage, 2.5, false);
        }
      }
    }

    this.checkPerfectDashEcho();
    return true;
  }

  public triggerJump(): boolean {
    if (this.screen !== "playing") return false;
    const grounded = canTriggerCoyoteJump(this.playerY, this.coyoteTimer);
    if (!grounded) {
      const stats = computePlayerStats(this.relics, this.profile);
      if (this.airJumpsUsed >= stats.doubleJumpMax) return false;
      this.airJumpsUsed++;
      this.playerVy = 10.2;
      this.invulnTimer = Math.max(this.invulnTimer, 0.22);
      this.sound.playJump();
      this.spawnRingVfx(this.playerPos.x, this.playerPos.z, 0.35, 1.65, "#34d399", 0.22);
      this.spawnSparks(this.playerPos.x, this.playerY, this.playerPos.z, "#67e8f9", 6);
      return true;
    }
    this.coyoteTimer = 0;
    this.airJumpsUsed = 0;
    this.playerVy = 10.6;
    this.playerY = 0.06;
    this.invulnTimer = Math.max(this.invulnTimer, 0.2);
    this.sound.playJump();
    this.spawnRingVfx(this.playerPos.x, this.playerPos.z, 0.35, 1.35, "#38bdf8", 0.2);
    return true;
  }

  private getNearbyInteractable(): {
    key: string;
    type: "chest" | "crystal" | "collectible";
    index: number;
  } | null {
    for (let i = 0; i < this.chests.length; i++) {
      const ch = this.chests[i];
      if (!ch.opened && distance2D(this.playerPos, ch.pos) <= 3.1) {
        return { key: "interact.chest", type: "chest", index: i };
      }
    }
    for (let i = 0; i < this.crystals.length; i++) {
      const cr = this.crystals[i];
      if (cr.active && distance2D(this.playerPos, cr.pos) <= 3.1) {
        return { key: "interact.crystal", type: "crystal", index: i };
      }
    }
    for (let i = 0; i < this.collectibles.length; i++) {
      const col = this.collectibles[i];
      if (distance2D(this.playerPos, col.pos) <= 3.4) {
        return { key: "interact.collect", type: "collectible", index: i };
      }
    }
    return null;
  }

  public triggerInteract(): boolean {
    if (this.screen !== "playing") return false;
    const target = this.getNearbyInteractable();
    if (!target) return false;

    if (target.type === "chest") {
      const chest = this.chests[target.index];
      chest.opened = true;
      if (chest.mesh) chest.mesh.visible = false;
      this.runGoldEarned += 35;
      this.runGemsEarned += 3;
      this.runXpEarned += 30;
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 25);
      this.score += 180;
      this.collectiblesPicked++;
      this.sound.playReward();
      this.spawnRingVfx(chest.pos.x, chest.pos.z, 0.4, 2.8, "#fbbf24", 0.32);
      this.spawnSparks(chest.pos.x, 0.9, chest.pos.z, "#fbbf24", 18);
      return true;
    }

    if (target.type === "crystal") {
      const crystal = this.crystals[target.index];
      this.resonance = Math.min(this.maxResonance, this.resonance + 1);
      this.detonateCrystal(crystal);
      return true;
    }

    if (target.type === "collectible") {
      const col = this.collectibles[target.index];
      col.pos = { x: this.playerPos.x, z: this.playerPos.z };
      return true;
    }
    return false;
  }

  public triggerShatter(): boolean {
    if (this.screen !== "playing" || this.shatterCooldown > 0) return false;
    const stats = computePlayerStats(this.relics, this.profile);
    const charges = this.resonance;
    this.resonance = 0;
    this.shatterCooldown = charges > 0 ? 0.85 : 2.3;
    this.attackSquash = 0.34;

    const radius = (3.4 + charges * 1.15) * stats.shatterRadiusMultiplier;
    const damage = Math.round((34 + charges * 36) * stats.shatterDamageMultiplier);

    this.sound.playShatter(charges);
    this.pushSubtitle("sub.super_blast");
    if (!this.accessibility.reducedMotion) {
      this.cameraFovOffset = Math.max(this.cameraFovOffset, 4.6);
    }
    this.triggerScreenFlash(charges > 0 ? "#fbbf24" : "#38bdf8", charges > 0 ? 0.24 : 0.14);
    this.spawnRingVfx(
      this.playerPos.x,
      this.playerPos.z,
      0.8,
      radius,
      charges > 0 ? "#fbbf24" : "#38bdf8",
      0.34,
    );
    // Secondary ground impact shock ring decal
    this.spawnRingVfx(
      this.playerPos.x,
      this.playerPos.z,
      0.25,
      radius * 0.55,
      "#f8fafc",
      0.22,
    );
    this.spawnSparks(this.playerPos.x, 0.6, this.playerPos.z, charges > 0 ? "#fbbf24" : "#38bdf8", 18);
    this.addShake(0.24 + charges * 0.12);
    this.hitstopTimer = Math.max(
      this.hitstopTimer,
      computeAttackHitstop({
        comboStep: 2,
        isCrit: charges > 0,
        isShatter: true,
        resonanceUsed: charges,
        reducedMotion: this.accessibility.reducedMotion,
      }),
    );

    for (const enemy of [...this.enemies]) {
      if (circleOverlap(this.playerPos, radius, enemy.pos, enemy.radius)) {
        this.damageEnemy(enemy, damage, 6.2 + charges * 1.4, true, charges > 0, true);
      }
    }

    if (this.onboardingActive && this.onboardingStep === "perfect_dash" && charges > 0) {
      this.onboardingProgress = 1;
      this.advanceOnboardingStep("complete");
    }

    return true;
  }

  private orientPlayerForAttack(): void {
    if (this.accessibility.softLockOn && this.enemies.length > 0) {
      const lockYaw = findSoftLockYaw(
        this.playerPos,
        this.playerYaw,
        this.enemies.map((e) => ({
          pos: e.pos,
          hp: e.hp,
          telegraphing: e.state === "telegraph",
        })),
      );
      if (lockYaw !== null) {
        this.playerYaw = lockYaw;
        return;
      }
    }
    const move = this.getDesiredMoveVector();
    if (this.pointerWorld) {
      const dx = this.pointerWorld.x - this.playerPos.x;
      const dz = this.pointerWorld.z - this.playerPos.z;
      if (Math.hypot(dx, dz) > 0.25) {
        this.playerYaw = Math.atan2(dx, dz);
        return;
      }
    }
    if (Math.hypot(move.x, move.z) > 0.1) {
      this.playerYaw = Math.atan2(move.x, move.z);
    }
  }

  private isSprintingActive(): boolean {
    return (
      this.keys.has("ShiftLeft") ||
      this.keys.has("ShiftRight") ||
      this.uiControls.sprint
    );
  }

  private getDesiredMoveVector(): Vec2 {
    let x = this.touchMoveVec.x + this.automationMoveVec.x;
    let z = this.touchMoveVec.z + this.automationMoveVec.z;

    if (this.keys.has("KeyW") || this.keys.has("ArrowUp") || this.uiControls.up) z -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown") || this.uiControls.down) z += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft") || this.uiControls.left) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight") || this.uiControls.right) x += 1;

    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  private checkPerfectDashEcho(): void {
    if (this.dashTimer <= 0 && this.invulnTimer <= 0.1) return;

    let triggeredArchetype: EnemyArchetype | null = null;
    for (const enemy of this.enemies) {
      if (
        enemy.state === "telegraph" &&
        !enemy.telegraphTriggeredEcho &&
        circleOverlap(this.playerPos, this.playerRadius + 0.9, enemy.pos, enemy.attackRadius + 0.35)
      ) {
        enemy.telegraphTriggeredEcho = true;
        triggeredArchetype = enemy.archetype;
        break;
      }
    }

    if (!triggeredArchetype) {
      for (const proj of this.projectiles) {
        if (
          !proj.echoTriggered &&
          circleOverlap(this.playerPos, this.playerRadius + 1.05, proj.pos, proj.radius + 0.35)
        ) {
          proj.echoTriggered = true;
          triggeredArchetype = "weaver";
          break;
        }
      }
    }

    if (triggeredArchetype) {
      const stats = computePlayerStats(this.relics, this.profile);
      this.perfectDashes++;
      this.resonance = Math.min(this.maxResonance, this.resonance + stats.resonancePerEcho);
      this.dashCooldown = 0;
      this.lastPerfectDashTimestamp = this.elapsedMs;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
      this.addShake(0.22);
      this.triggerScreenFlash("#38bdf8", 0.22);
      this.score += 150;
      this.runXpEarned += 15;
      this.sound.playPerfectDash();
      this.pushSubtitle("sub.super_dodge");
      this.spawnRingVfx(this.playerPos.x, this.playerPos.z, 0.5, 4.2, "#fbbf24", 0.34);
      this.spawnSparks(this.playerPos.x, 1.0, this.playerPos.z, "#38bdf8", 14);
      this.showBanner("banner.perfect_dash", null, 1.1);
      this.analytics.track("perfect_dash", {
        wave: this.wave,
        enemyArchetype: triggeredArchetype,
        resonanceCharges: this.resonance,
      });

      if (this.onboardingActive && this.onboardingStep === "perfect_dash") {
        this.onboardingProgress = 1;
      }
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    knockback: number,
    heavy: boolean,
    isCrit = false,
    isShatter = false,
  ): void {
    enemy.hp -= amount;
    enemy.hitFlashTimer = 0.12;
    enemy.flinchTimer = 0.16;
    this.sound.playHit(heavy);

    const dx = enemy.pos.x - this.playerPos.x;
    const dz = enemy.pos.z - this.playerPos.z;
    const dist = Math.max(0.01, Math.hypot(dx, dz));
    const isAnchored =
      enemy.archetype === "training_dummy" ||
      enemy.archetype === "shrine" ||
      enemy.archetype === "warden_boss" ||
      enemy.archetype === "twilight_boss";
    const kbFactor = isAnchored ? 0.25 : 1;
    enemy.vel.x += (dx / dist) * knockback * kbFactor;
    enemy.vel.z += (dz / dist) * knockback * kbFactor;

    const staggerRes = advanceStaggerMeter({
      current: enemy.staggerValue,
      threshold: enemy.maxStagger,
      damage: amount,
      isHeavy: heavy,
      isShatter,
    });
    enemy.staggerValue = staggerRes.next;
    if (staggerRes.triggered && enemy.hp > 0 && enemy.archetype !== "training_dummy") {
      enemy.state = "staggered";
      enemy.stateTimer = staggerRes.stunSec;
      this.pushSubtitle("sub.stagger");
      this.spawnRingVfx(enemy.pos.x, enemy.pos.z, 0.3, enemy.radius * 2.4, "#facc15", 0.28);
      this.spawnSparks(enemy.pos.x, 1.3, enemy.pos.z, "#facc15", 10);
    }

    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboDecayTimer = 3.2;

    this.spawnDamagePopup(enemy.pos.x, 1.85, enemy.pos.z, amount, {
      isCrit,
      isSuper: isShatter,
      color: isShatter ? "#fb923c" : isCrit ? "#fde047" : "#f8fafc",
    });
    this.spawnSparks(enemy.pos.x, 1.0, enemy.pos.z, heavy ? "#fbbf24" : "#f43f5e", heavy ? 12 : 7);

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
    }
  }

  private killEnemy(enemy: EnemyEntity): void {
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    if (enemy.rig && this.scene) {
      this.scene.remove(enemy.rig.root);
      disposeEnemyRig(enemy.rig);
    }

    this.kills++;
    if (enemy.archetype === "shrine") {
      this.shrinesCleared++;
    }
    const mult = 1 + Math.min(2.0, this.combo * 0.08);
    this.score += Math.round(enemy.scoreValue * mult);

    if (!this.onboardingActive) {
      this.runXpEarned +=
        enemy.archetype === "warden_boss" || enemy.archetype === "twilight_boss" ? 90 : 14;
      // Drop physical collectibles & coin bounty
      this.runGoldEarned +=
        enemy.archetype === "warden_boss" || enemy.archetype === "twilight_boss" ? 30 : 4;
      if (enemy.archetype === "warden_boss" || enemy.archetype === "twilight_boss") {
        this.spawnCollectible("gem", enemy.pos.x - 0.9, enemy.pos.z, 4);
        this.spawnCollectible("gold", enemy.pos.x + 0.9, enemy.pos.z, 55);
        this.spawnCollectible("gold", enemy.pos.x, enemy.pos.z + 0.9, 35);
      } else {
        this.spawnCollectible("gold", enemy.pos.x, enemy.pos.z, 15);
        const roll = Math.random();
        if (roll < 0.16) {
          this.spawnCollectible("heal", enemy.pos.x + 0.55, enemy.pos.z, 18);
        } else if (roll < 0.3) {
          this.spawnCollectible("gem", enemy.pos.x - 0.55, enemy.pos.z, 2);
        }
      }
    }

    this.spawnSparks(enemy.pos.x, 1.0, enemy.pos.z, "#fb7185", 20);
    this.spawnSparks(enemy.pos.x, 0.7, enemy.pos.z, "#f59e0b", 8);
    this.spawnRingVfx(enemy.pos.x, enemy.pos.z, 0.3, 1.9, "#fb7185", 0.25);

    const stats = computePlayerStats(this.relics, this.profile);
    if (stats.siphonHealOnKill > 0) {
      const heal = this.resonance > 0 ? stats.siphonHealOnKill * 2 : stats.siphonHealOnKill;
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + heal);
    }

    if (this.onboardingActive && this.onboardingStep === "strike") {
      this.onboardingProgress++;
      if (this.onboardingProgress >= this.onboardingTarget) {
        this.advanceOnboardingStep("perfect_dash");
      }
    }
  }

  private damagePlayer(amount: number, sourceArchetype: EnemyArchetype): void {
    if (this.invulnTimer > 0 || this.screen !== "playing") return;
    const stats = computePlayerStats(this.relics, this.profile);
    const reducedAmount = Math.max(1, Math.round(amount * (1 - stats.defenseReduction)));
    if (this.onboardingActive) {
      this.playerHp = Math.max(25, this.playerHp - Math.min(10, reducedAmount));
    } else {
      this.playerHp = Math.max(0, this.playerHp - reducedAmount);
    }
    this.invulnTimer = 0.55;
    this.combo = 0;
    this.lastHitTimestamp = this.elapsedMs;
    this.addShake(0.32);
    this.triggerScreenFlash("#ef4444", 0.3);
    this.sound.playPlayerHurt();
    this.pushSubtitle("sub.player_hurt");
    this.spawnSparks(this.playerPos.x, 1.0, this.playerPos.z, "#ef4444", 12);

    this.analytics.track("player_hit", {
      wave: this.wave,
      damage: amount,
      sourceArchetype,
      hpAfter: this.playerHp,
    });

    if (this.playerHp <= 0) {
      this.finishRun("defeat");
    }
  }

  private isOptionalGoalMet(): boolean {
    const t = this.activeMission.optionalGoalTarget;
    switch (this.activeMission.optionalGoalType) {
      case "high_hp":
        return (this.playerHp / Math.max(1, this.playerMaxHp)) * 100 >= t;
      case "super_dodges":
        return this.perfectDashes >= t;
      case "combo":
        return this.maxCombo >= t;
      case "collectibles":
        return this.collectiblesPicked >= t;
    }
  }

  private finishRun(outcome: "victory" | "defeat"): void {
    this.screen = outcome;
    this.sound.setCombatIntensity(0);
    if (outcome === "victory") {
      this.sound.playReward();
    } else {
      this.sound.playDefeat();
    }

    const snap = this.getHudSnapshot();
    if (!this.runFinishedDispatched) {
      this.runFinishedDispatched = true;
      this.callbacks.onRunFinished?.(snap, outcome);
    }

    this.analytics.track("run_end", {
      outcome,
      waveReached: Math.max(1, this.wave),
      score: this.score,
      kills: this.kills,
      durationMs: Math.round(this.elapsedMs),
    });
    this.emitHudSnapshot();
  }

  public stepSimulation(ms: number): GameHudSnapshot {
    const stepMs = 16.6667;
    let remaining = Math.max(0, ms);
    while (remaining > 0.1) {
      const slice = Math.min(stepMs, remaining);
      this.update(slice / 1000);
      remaining -= slice;
    }
    this.emitHudSnapshot();
    return this.getHudSnapshot();
  }

  public update(dt: number): void {
    if (this.screen !== "playing") {
      this.updateVfx(dt);
      return;
    }

    this.elapsedMs += dt * 1000;
    const isBossAlive = this.enemies.some(
      (e) => e.archetype === "warden_boss" || e.archetype === "twilight_boss",
    );
    this.sound.setBossActive(isBossAlive);
    this.sound.setCombatIntensity(this.onboardingActive ? 0.25 : Math.min(1, 0.35 + this.wave * 0.14));

    if (this.screenFlashAlpha > 0) {
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - dt * 2.4);
      if (this.screenFlashAlpha <= 0.01) {
        this.screenFlashAlpha = 0;
        this.screenFlashColor = null;
      }
    }
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      this.damageNumbers[i].life -= dt;
      this.damageNumbers[i].yPct -= dt * 14;
      if (this.damageNumbers[i].life <= 0) {
        this.damageNumbers.splice(i, 1);
      }
    }
    for (let i = this.subtitles.length - 1; i >= 0; i--) {
      this.subtitles[i].life -= dt;
      if (this.subtitles[i].life <= 0) {
        this.subtitles.splice(i, 1);
      }
    }

    if (this.timeRemainingSec !== null && !this.onboardingActive) {
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
      if (this.timeRemainingSec <= 0) {
        this.finishRun("defeat");
        return;
      }
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerKey = null;
        this.bannerWave = null;
      }
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastTextKey = null;
    }

    if (this.hitstopTimer > 0) {
      this.sound.setMuffle(true);
      this.hitstopTimer -= dt;
      this.updateVfx(dt * 0.35);
      return;
    }
    this.sound.setMuffle(false);

    const stats = computePlayerStats(this.relics, this.profile);

    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
    this.attackSquash = Math.max(0, this.attackSquash - dt * 2.8);
    this.whirlwindCooldown = Math.max(0, this.whirlwindCooldown - dt);
    this.whirlwindAnimTimer = Math.max(0, this.whirlwindAnimTimer - dt);
    this.healingCooldown = Math.max(0, this.healingCooldown - dt);
    this.shatterCooldown = Math.max(0, this.shatterCooldown - dt);
    this.coyoteTimer = this.playerY <= 0.05 ? COYOTE_TIME_SEC : Math.max(0, this.coyoteTimer - dt);

    // Input buffering: fire queued strike/dash right as cooldown expires
    this.inputBuffer = decayInputBuffer(this.inputBuffer, dt);
    if (this.inputBuffer.action === "strike" && this.attackCooldown <= 0) {
      this.inputBuffer = { action: null, timer: 0 };
      this.triggerStrike();
    } else if (this.inputBuffer.action === "dash" && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.inputBuffer = { action: null, timer: 0 };
      this.triggerDash();
    }

    if (this.pendingDoubleStrikeTimer > 0) {
      this.pendingDoubleStrikeTimer -= dt;
      if (this.pendingDoubleStrikeTimer <= 0) {
        const range = 3.25 * (1 + (stats.attackArcMultiplier - 1) * 0.5);
        const halfArc = ((72 * Math.PI) / 180) * stats.attackArcMultiplier;
        this.spawnRingVfx(this.playerPos.x, this.playerPos.z, 0.6, range * 0.85, "#fde047", 0.14);
        for (const enemy of [...this.enemies]) {
          if (
            isTargetInAttackArc(
              this.playerPos,
              this.playerYaw,
              enemy.pos,
              enemy.radius,
              range,
              halfArc,
            )
          ) {
            this.damageEnemy(enemy, this.pendingDoubleStrikeDamage, 1.8, false);
          }
        }
      }
    }

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }
    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.combo = 0;
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.playerVel.x = this.dashDir.x * 26.5;
      this.playerVel.z = this.dashDir.z * 26.5;
      this.checkPerfectDashEcho();
    } else {
      const desired = this.getDesiredMoveVector();
      const sprinting = this.isSprintingActive() && Math.hypot(desired.x, desired.z) > 0.1;
      const maxPlanarSpeed = stats.moveSpeed * (sprinting ? 1.42 : 1.0);
      const targetVx = desired.x * maxPlanarSpeed;
      const targetVz = desired.z * maxPlanarSpeed;
      const lerp = 1 - Math.exp(-16 * dt);
      this.playerVel.x += (targetVx - this.playerVel.x) * lerp;
      this.playerVel.z += (targetVz - this.playerVel.z) * lerp;

      if (Math.hypot(desired.x, desired.z) > 0.1 && this.attackAnimTimer <= 0) {
        const targetYaw = Math.atan2(desired.x, desired.z);
        const diff = normalizeAngle(targetYaw - this.playerYaw);
        this.turnBank += (Math.max(-0.35, Math.min(0.35, diff)) - this.turnBank) * Math.min(1, 10 * dt);
        this.playerYaw += diff * Math.min(1, 14 * dt);
      } else {
        this.turnBank *= Math.exp(-10 * dt);
      }
    }

    // Gravity, jump & landing squash-and-stretch physics
    if (this.playerY > 0 || this.playerVy > 0) {
      this.playerVy -= 28 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.airJumpsUsed = 0;
        this.landingSquash = 0.35;
        this.sound.playLand();
        this.spawnRingVfx(this.playerPos.x, this.playerPos.z, 0.35, 1.5, "#94a3b8", 0.22);
        this.spawnSparks(this.playerPos.x, 0.12, this.playerPos.z, "#cbd5e1", 6);
      }
    }
    this.landingSquash = Math.max(0, this.landingSquash - dt * 2.2);

    // Locomotion stride cycle & footstep audio/dust sync
    const planarSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const targetBlend = this.playerY > 0.05 ? 0.15 : Math.min(1, planarSpeed / 8.5);
    this.walkBlend += (targetBlend - this.walkBlend) * Math.min(1, 14 * dt);
    if (planarSpeed > 0.8 && this.playerY <= 0.05 && this.dashTimer <= 0) {
      this.walkCycle += planarSpeed * dt * 1.45;
      const stepSign = Math.sin(this.walkCycle) >= 0 ? 1 : -1;
      if (stepSign !== this.prevStepSign) {
        this.prevStepSign = stepSign;
        this.sound.playFootstep(planarSpeed > 10.5);
        this.spawnSparks(this.playerPos.x, 0.08, this.playerPos.z, "#94a3b8", 2);
      }
    }

    // Natural blinking & head tracking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= -0.11) {
      this.blinkTimer = 2.6 + Math.random() * 2.8;
    }
    let desiredHeadOffset = 0;
    if (this.pointerWorld) {
      const aimAngle = Math.atan2(this.pointerWorld.x - this.playerPos.x, this.pointerWorld.z - this.playerPos.z);
      desiredHeadOffset = Math.max(-0.55, Math.min(0.55, normalizeAngle(aimAngle - this.playerYaw)));
    }
    this.headYawOffset += (desiredHeadOffset - this.headYawOffset) * Math.min(1, 12 * dt);

    this.playerPos = resolveArenaAndPillars(
      {
        x: this.playerPos.x + this.playerVel.x * dt,
        z: this.playerPos.z + this.playerVel.z * dt,
      },
      this.playerRadius,
    );

    if (this.onboardingActive && this.onboardingStep === "move") {
      if (distance2D(this.playerPos, this.waypointPos) <= 2.15) {
        this.onboardingProgress = 1;
        this.advanceOnboardingStep("strike");
      }
    }

    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateCollectibles(dt);
    this.updateCrystals(dt);
    this.updateVfx(dt);

    const targetWaves = this.endlessMode ? Number.POSITIVE_INFINITY : this.activeMission.waves || MAX_STORY_WAVES;
    if (!this.onboardingActive && this.enemies.length === 0) {
      if (this.waveTransitionTimer === 0) {
        this.waveTransitionTimer = 1.15;
        this.sound.playWaveClear();
        this.showBanner("banner.wave_clear", null, 1.1);
        this.analytics.track("wave_clear", {
          wave: this.wave,
          durationMs: Math.round(this.elapsedMs),
          hpRemaining: this.playerHp,
          comboMax: this.maxCombo,
        });
      } else {
        this.waveTransitionTimer -= dt;
        if (this.waveTransitionTimer <= 0) {
          this.waveTransitionTimer = 0;
          if (!this.endlessMode && this.wave >= targetWaves) {
            this.finishRun("victory");
          } else {
            this.relicChoices = rollRelicChoices(this.relics);
            this.screen = "relic_draft";
            this.emitHudSnapshot();
          }
        }
      }
    }
  }

  private updateCollectibles(dt: number): void {
    const stats = computePlayerStats(this.relics, this.profile);
    const magnetRadius = stats.coinMagnetRadius;
    const magnetSpeed = magnetRadius > 5 ? 14.5 : 9.5;
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.life -= dt;

      // Magnetic pull when close (boosted by Coin Magnet skill)
      const dx = this.playerPos.x - c.pos.x;
      const dz = this.playerPos.z - c.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < magnetRadius && dist > 0.05) {
        c.pos.x += (dx / dist) * magnetSpeed * dt;
        c.pos.z += (dz / dist) * magnetSpeed * dt;
      }
      if (c.mesh) {
        c.mesh.position.set(c.pos.x, 0.65, c.pos.z);
        c.mesh.rotation.y += 2.6 * dt;
      }

      if (dist <= this.playerRadius + 0.75) {
        this.sound.playPickup();
        this.collectiblesPicked++;
        if (c.kind === "gold") {
          this.runGoldEarned += c.value;
          this.score += 35;
        } else if (c.kind === "gem") {
          this.runGemsEarned += c.value;
          this.score += 80;
        } else if (c.kind === "heal") {
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + c.value);
        } else if (c.kind === "star_orb") {
          this.runGoldEarned += 20;
          this.runXpEarned += 20;
          this.score += 120;
        }
        this.spawnRingVfx(c.pos.x, c.pos.z, 0.2, 1.3, "#fbbf24", 0.2);
        if (c.mesh && this.scene) this.scene.remove(c.mesh);
        this.collectibles.splice(i, 1);
        continue;
      }

      if (c.life <= 0) {
        if (c.mesh && this.scene) this.scene.remove(c.mesh);
        this.collectibles.splice(i, 1);
      }
    }
  }

  private updateCrystals(dt: number): void {
    for (const c of this.crystals) {
      if (!c.active) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.active = true;
          if (c.mesh) c.mesh.visible = true;
        }
      } else if (c.mesh) {
        c.mesh.rotation.y += 1.5 * dt;
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e) continue;
      e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      e.flinchTimer = Math.max(0, e.flinchTimer - dt);
      if (e.chillTimer && e.chillTimer > 0) {
        e.chillTimer = Math.max(0, e.chillTimer - dt);
      }
      if (e.burnTimer && e.burnTimer > 0 && e.burnDps) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.burnTickAccum = (e.burnTickAccum ?? 0) + dt;
        if (e.burnTickAccum >= 0.5) {
          e.burnTickAccum -= 0.5;
          this.damageEnemy(e, Math.max(2, Math.round(e.burnDps * 0.5)), 0, false);
          if (e.hp <= 0) continue;
        }
      }

      const moveMult = e.chillTimer && e.chillTimer > 0 ? 0.65 : 1.0;
      const dx = this.playerPos.x - e.pos.x;
      const dz = this.playerPos.z - e.pos.z;
      const dist = Math.max(0.001, Math.hypot(dx, dz));
      const targetYaw = Math.atan2(dx, dz);

      if (e.state === "chase") {
        e.yaw = targetYaw;
        if (e.archetype !== "training_dummy" && e.archetype !== "shrine") {
          const desiredDist = e.archetype === "weaver" ? 8.2 : e.attackRange * 0.85;
          if (dist > desiredDist) {
            e.pos.x += (dx / dist) * e.moveSpeed * moveMult * dt;
            e.pos.z += (dz / dist) * e.moveSpeed * moveMult * dt;
          } else if (e.archetype === "weaver" && dist < 5.5) {
            e.pos.x -= (dx / dist) * e.moveSpeed * moveMult * 0.7 * dt;
            e.pos.z -= (dz / dist) * e.moveSpeed * moveMult * 0.7 * dt;
          }
        }

        e.stateTimer -= dt;
        if (dist <= e.attackRange && e.stateTimer <= 0) {
          e.state = "telegraph";
          e.stateTimer = e.telegraphDuration;
          e.telegraphTriggeredEcho = false;
          this.sound.playTelegraph();
          if (e.archetype === "warden_boss" || e.archetype === "twilight_boss") {
            this.pushSubtitle("sub.boss_attack");
          }
        }
      } else if (e.state === "telegraph") {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          this.executeEnemyAttack(e, dx / dist, dz / dist);
          e.state = "cooldown";
          e.stateTimer = e.cooldownDuration;
        }
      } else if (e.state === "staggered") {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = "chase";
          e.stateTimer = 0.35;
        }
      } else {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = "chase";
          e.stateTimer = 0.2;
        }
      }

      e.pos.x += e.vel.x * dt;
      e.pos.z += e.vel.z * dt;
      const damping = Math.exp(-9 * dt);
      e.vel.x *= damping;
      e.vel.z *= damping;

      for (let j = i + 1; j < this.enemies.length; j++) {
        const other = this.enemies[j];
        const sx = e.pos.x - other.pos.x;
        const sz = e.pos.z - other.pos.z;
        const minD = e.radius + other.radius;
        const dSq = sx * sx + sz * sz;
        if (dSq > 0.0001 && dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const overlap = (minD - d) * 0.5;
          e.pos.x += (sx / d) * overlap;
          e.pos.z += (sz / d) * overlap;
          other.pos.x -= (sx / d) * overlap;
          other.pos.z -= (sz / d) * overlap;
        }
      }

      e.pos = resolveArenaAndPillars(e.pos, e.radius);
    }
  }

  private executeEnemyAttack(enemy: EnemyEntity, dirX: number, dirZ: number): void {
    if (enemy.archetype === "weaver") {
      const speed = 11.5;
      const mesh =
        this.scene && this.projectileGeo && this.projectileMat
          ? new THREE.Mesh(this.projectileGeo, this.projectileMat)
          : null;
      if (mesh && this.scene) {
        mesh.position.set(enemy.pos.x, 1.0, enemy.pos.z);
        this.scene.add(mesh);
      }
      this.projectiles.push({
        id: `proj_${++this.entityCounter}`,
        pos: { x: enemy.pos.x, z: enemy.pos.z },
        vel: { x: dirX * speed, z: dirZ * speed },
        radius: 0.42,
        damage: enemy.damage,
        life: 3.0,
        echoTriggered: false,
        mesh,
      });
      return;
    }

    if (
      enemy.archetype === "skitter" ||
      enemy.archetype === "phantom" ||
      enemy.archetype === "warden_boss" ||
      enemy.archetype === "twilight_boss"
    ) {
      enemy.vel.x += dirX * 8;
      enemy.vel.z += dirZ * 8;
    }

    this.spawnRingVfx(enemy.pos.x, enemy.pos.z, 0.5, enemy.attackRadius, "#f43f5e", 0.22);

    if (circleOverlap(this.playerPos, this.playerRadius, enemy.pos, enemy.attackRadius)) {
      this.damagePlayer(enemy.damage, enemy.archetype);
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.pos.x += p.vel.x * dt;
      p.pos.z += p.vel.z * dt;
      if (p.mesh) {
        p.mesh.position.set(p.pos.x, 1.0, p.pos.z);
      }

      let destroy = p.life <= 0 || Math.hypot(p.pos.x, p.pos.z) > ARENA_RADIUS;
      if (!destroy && circleOverlap(this.playerPos, this.playerRadius, p.pos, p.radius)) {
        if (this.invulnTimer > 0) {
          this.checkPerfectDashEcho();
        } else {
          this.damagePlayer(p.damage, "weaver");
          destroy = true;
        }
      }

      if (destroy) {
        if (p.mesh && this.scene) {
          this.scene.remove(p.mesh);
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  private spawnRingVfx(
    x: number,
    z: number,
    startScale: number,
    endScale: number,
    color: string,
    maxLife: number,
  ): void {
    if (!this.scene || this.ringPool.length === 0) return;
    const slot = this.ringPool[this.ringPoolCursor % this.ringPool.length];
    this.ringPoolCursor = (this.ringPoolCursor + 1) % this.ringPool.length;
    slot.active = true;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.mat.color.set(color);
    slot.mat.opacity = 0.9;
    slot.mesh.position.set(x, 0.08, z);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  }

  private spawnSparks(x: number, y: number, z: number, color: string, count: number): void {
    if (!this.sparkInstancedMesh || this.sparkPool.length === 0) return;
    const cap = Math.max(1, Math.round(count * this.graphicsPrefs.particleDensity));
    this.tempColor.set(color);
    for (let i = 0; i < cap; i++) {
      const idx = this.sparkPoolCursor;
      this.sparkPoolCursor = (this.sparkPoolCursor + 1) % this.maxSparkPool;
      const slot = this.sparkPool[idx];
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 6.5;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = 2 + Math.random() * 4.5;
      slot.vz = Math.sin(angle) * speed;
      slot.maxLife = 0.25 + Math.random() * 0.25;
      slot.life = slot.maxLife;
      this.sparkInstancedMesh.setColorAt(idx, this.tempColor);
    }
    if (this.sparkInstancedMesh.instanceColor) {
      this.sparkInstancedMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateVfx(dt: number): void {
    for (const t of this.trailPool) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.mesh.visible = false;
      } else {
        t.mat.opacity = (t.life / t.maxLife) * 0.78;
      }
    }

    for (const r of this.ringPool) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
      } else {
        const t = 1 - r.life / r.maxLife;
        const s = r.startScale + (r.endScale - r.startScale) * t;
        r.mesh.scale.setScalar(s);
        r.mat.opacity = (1 - t) * 0.85;
      }
    }

    if (this.sparkInstancedMesh) {
      let dirty = false;
      for (let i = 0; i < this.maxSparkPool; i++) {
        const p = this.sparkPool[i];
        if (!p.active) continue;
        dirty = true;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          this.tempObj.position.set(0, -100, 0);
          this.tempObj.scale.setScalar(0);
          this.tempObj.updateMatrix();
          this.sparkInstancedMesh.setMatrixAt(i, this.tempObj.matrix);
        } else {
          p.vy -= 14 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const s = Math.max(0.05, p.life / p.maxLife);
          this.tempObj.position.set(p.x, p.y, p.z);
          this.tempObj.scale.setScalar(s);
          this.tempObj.updateMatrix();
          this.sparkInstancedMesh.setMatrixAt(i, this.tempObj.matrix);
        }
      }
      if (dirty) {
        this.sparkInstancedMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Update weather particle drift
    if (this.weatherSystem && this.weatherSystem.points.visible) {
      const attr = this.weatherSystem.points.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const vel = this.weatherSystem.velocities;
      for (let i = 0; i < this.weatherSystem.count; i++) {
        const ix = i * 3;
        arr[ix] += vel[ix] * dt;
        arr[ix + 1] += vel[ix + 1] * dt;
        arr[ix + 2] += vel[ix + 2] * dt;
        if (arr[ix + 1] < -1) arr[ix + 1] = 17;
        if (arr[ix + 1] > 18) arr[ix + 1] = 0;
      }
      attr.needsUpdate = true;
    }
  }

  private renderScene(timeSec: number): void {
    if (!this.renderer || !this.scene || !this.camera) return;

    // Subtle day/night orbital light sweep on Ultra/High
    if (this.dirLight && (this.graphicsQuality === "ultra" || this.graphicsQuality === "high")) {
      const angle = timeSec * 0.08;
      this.dirLight.position.set(Math.cos(angle) * 18, 22, Math.sin(angle) * 16);
    }

    if (this.arena) {
      const runePulse =
        this.screen === "playing" && !this.accessibility.reducedMotion
          ? 0.42 + (Math.sin(timeSec * 3.8) * 0.5 + 0.5) * (0.28 + Math.min(0.45, this.combo * 0.04))
          : 0.45;
      this.arena.floorMat.emissiveIntensity = runePulse;

      const meta = this.arena.shardMeta;
      for (let i = 0; i < meta.length; i++) {
        const m = meta[i];
        this.tempObj.position.set(m.x, m.baseY + Math.sin(timeSec * 1.4 + m.phase) * 0.65, m.z);
        this.tempObj.rotation.set(0, timeSec * 0.45 + m.phase, 0);
        this.tempObj.scale.set(m.scaleX, m.scaleY, m.scaleZ);
        this.tempObj.updateMatrix();
        this.arena.shardInstancedMesh.setMatrixAt(i, this.tempObj.matrix);
      }
      this.arena.shardInstancedMesh.instanceMatrix.needsUpdate = true;

      if (this.arena.waypointRing.visible) {
        const pulse = 1 + Math.sin(timeSec * 5) * 0.1;
        this.arena.waypointRing.scale.setScalar(pulse);
      }
    }

    if (this.playerRig) {
      this.playerRig.root.position.set(this.playerPos.x, this.playerY, this.playerPos.z);

      // Squash and stretch on landing, jump & heavy swings
      const airStretch = this.playerY > 0.05 ? Math.min(0.14, Math.abs(this.playerVy) * 0.01) : 0;
      const squashFactor = this.accessibility.reducedMotion ? 0 : this.landingSquash * 0.45 + this.attackSquash * 0.35;
      const sy = Math.max(0.74, 1 - squashFactor + airStretch);
      const sxz = 1 / Math.sqrt(sy);
      this.playerRig.hipsPivot.scale.set(sxz, sy, sxz);

      const speed = Math.hypot(this.playerVel.x, this.playerVel.z);
      const breath = Math.sin(timeSec * 2.4) * 0.025;
      this.playerRig.bodyPivot.rotation.y = this.playerYaw;
      this.playerRig.bodyPivot.rotation.x =
        this.playerY > 0.05 ? -0.1 : Math.min(0.26, speed * 0.024);
      this.playerRig.bodyPivot.rotation.z = -this.turnBank * 0.55;
      this.playerRig.bodyPivot.position.y =
        (this.dashTimer > 0 ? 0.12 : Math.abs(Math.sin(this.walkCycle)) * 0.08 * this.walkBlend) +
        breath;

      // Articulated legs + left arm counter-swing
      const legSwing = Math.sin(this.walkCycle) * 0.72 * this.walkBlend;
      const airLegPose = this.playerY > 0.05 ? 0.42 : 0;
      this.playerRig.leftLegPivot.rotation.x = legSwing + airLegPose;
      this.playerRig.rightLegPivot.rotation.x = -legSwing - airLegPose * 0.5;
      this.playerRig.leftArmPivot.rotation.x = -legSwing * 0.85 + 0.12;
      this.playerRig.leftArmPivot.rotation.z = 0.15 + this.walkBlend * 0.1;

      // Head tracking + subtle visor blink
      this.playerRig.headPivot.rotation.y = this.headYawOffset;
      this.playerRig.headPivot.rotation.x = breath * 1.4;
      this.playerRig.visorMesh.scale.y = this.blinkTimer <= 0 ? 0.12 : 1.0;

      // Dynamic cape flutter
      this.playerRig.capeMesh.rotation.x =
        0.22 + Math.min(0.65, speed * 0.055) + Math.sin(timeSec * 7) * 0.05 + (this.playerY > 0 ? 0.28 : 0);

      if (this.whirlwindAnimTimer > 0) {
        this.playerRig.bodyPivot.rotation.y = this.playerYaw + (0.32 - this.whirlwindAnimTimer) * 28;
        this.playerRig.whirlwindRing.visible = true;
        this.playerRig.whirlwindRing.rotation.z += 0.25;
      } else {
        this.playerRig.whirlwindRing.visible = false;
      }

      if (this.attackAnimTimer > 0) {
        const progress = 1 - this.attackAnimTimer / 0.18;
        const swingDir = this.comboStep % 2 === 0 ? 1 : -1;
        this.playerRig.armPivot.rotation.y = swingDir * (-1.3 + progress * 2.6);
        this.playerRig.armPivot.rotation.x = -0.35;
      } else {
        this.playerRig.armPivot.rotation.y = -0.35;
        this.playerRig.armPivot.rotation.x = legSwing * 0.65 + 0.14 + Math.sin(timeSec * 3) * 0.04;
      }

      const auraMat = this.playerRig.auraRing.material as THREE.MeshBasicMaterial;
      auraMat.color.set(this.resonance > 0 ? "#fbbf24" : "#38bdf8");
      auraMat.opacity = this.invulnTimer > 0 ? 0.95 : 0.4 + this.resonance * 0.18;
      this.playerRig.auraRing.scale.setScalar(1 + this.resonance * 0.14);
      this.playerRig.auraRing.position.y = Math.max(0.04, -this.playerY + 0.04);
    }

    for (const e of this.enemies) {
      if (!e.rig) continue;
      e.rig.root.position.set(e.pos.x, 0, e.pos.z);
      e.rig.bodyPivot.rotation.y = e.yaw;
      e.rig.bodyPivot.position.y =
        e.archetype === "weaver" || e.archetype === "twilight_boss"
          ? Math.sin(timeSec * 3.5 + e.pos.x) * 0.25
          : 0;

      if (e.rig.leftLeg && e.rig.rightLeg && e.state === "chase") {
        const eSwing = Math.sin(timeSec * 9 + e.pos.x) * 0.35;
        e.rig.leftLeg.rotation.x = eSwing;
        e.rig.rightLeg.rotation.x = -eSwing;
      }

      e.rig.bodyMat.emissive.set(
        e.hitFlashTimer > 0 ? "#ffffff" : e.state === "staggered" ? "#facc15" : "#000000",
      );
      e.rig.bodyMat.emissiveIntensity = e.hitFlashTimer > 0 ? 1.2 : e.state === "staggered" ? 0.55 : 0;
      e.rig.bodyPivot.rotation.z =
        e.flinchTimer > 0 ? Math.sin(e.flinchTimer * 45) * 0.18 : 0;

      const isTele = e.state === "telegraph";
      e.rig.telegraphOuter.visible = isTele;
      e.rig.telegraphFill.visible = isTele;
      e.rig.telegraphTicks.visible = isTele;
      if (isTele) {
        const prog = Math.max(0, Math.min(1, 1 - e.stateTimer / e.telegraphDuration));
        e.rig.telegraphFill.scale.setScalar(0.15 + prog * 0.85);
        e.rig.telegraphTicks.rotation.z = prog * Math.PI * 0.5;
      }

      const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
      e.rig.hpBarFill.scale.x = Math.max(0.001, ratio);
      e.rig.hpBarFill.position.x = -(1 - ratio) * 0.52;
      e.rig.hpBarGroup.quaternion.copy(this.camera.quaternion);
    }

    // Smooth look-ahead & wheel-zoom camera framing
    this.cameraZoom += (this.targetCameraZoom - this.cameraZoom) * 0.12;
    const isBossActive = this.enemies.some(
      (e) => e.archetype === "warden_boss" || e.archetype === "twilight_boss",
    );
    const bossZoomBoost = isBossActive ? 1.1 : 1.0;
    const zoom = this.cameraZoom * bossZoomBoost;

    const lookAheadX = Math.max(-1.8, Math.min(1.8, this.playerVel.x * 0.16));
    const lookAheadZ = Math.max(-1.8, Math.min(1.8, this.playerVel.z * 0.16));

    const targetCamX =
      this.screen === "title"
        ? Math.sin(timeSec * 0.22) * 3.5
        : this.playerPos.x * 0.62 + lookAheadX;
    const targetCamZ =
      this.screen === "title"
        ? 17.5
        : this.playerPos.z * 0.62 + lookAheadZ + 15.2 * zoom;
    const targetCamY = this.screen === "title" ? 13.5 : 14.8 * zoom;

    this.camera.position.x += (targetCamX - this.camera.position.x) * 0.1;
    this.camera.position.z += (targetCamZ - this.camera.position.z) * 0.1;
    this.camera.position.y += (targetCamY - this.camera.position.y) * 0.1;

    if (this.screenShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.screenShake;
      this.camera.position.y += (Math.random() - 0.5) * this.screenShake;
      this.screenShake *= 0.86;
    } else {
      this.screenShake = 0;
    }

    if (this.screen === "title") {
      this.camera.lookAt(0, 1.0, 1.5);
    } else {
      this.camera.lookAt(
        this.playerPos.x * 0.68 + lookAheadX * 0.5,
        0.8 + this.playerY * 0.35,
        this.playerPos.z * 0.68 + lookAheadZ * 0.5,
      );
    }

    // Transient FOV kick recovery on Dash & Super Blast
    this.cameraFovOffset *= 0.86;
    if (this.cameraFovOffset < 0.05) this.cameraFovOffset = 0;
    const nextFov = 48 + this.cameraFovOffset;
    if (Math.abs(this.camera.fov - nextFov) > 0.02) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.postProcess) {
      this.postProcess.render(timeSec, this.graphicsPrefs, this.accessibility.reducedMotion);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private showBanner(key: string, wave: number | null, duration = 2.0): void {
    this.bannerKey = key;
    this.bannerWave = wave;
    this.bannerTimer = duration;
  }

  private clearEntities(): void {
    for (const e of this.enemies) {
      if (e.rig && this.scene) {
        this.scene.remove(e.rig.root);
        disposeEnemyRig(e.rig);
      }
    }
    this.enemies = [];

    for (const p of this.projectiles) {
      if (p.mesh && this.scene) this.scene.remove(p.mesh);
    }
    this.projectiles = [];

    for (const c of this.collectibles) {
      if (c.mesh && this.scene) {
        this.scene.remove(c.mesh);
        c.mesh.geometry.dispose();
        (c.mesh.material as THREE.Material).dispose();
      }
    }
    this.collectibles = [];

    for (const cr of this.crystals) {
      if (cr.mesh && this.scene) {
        this.scene.remove(cr.mesh);
        cr.mesh.geometry.dispose();
        (cr.mesh.material as THREE.Material).dispose();
      }
    }
    this.crystals = [];

    for (const ch of this.chests) {
      if (ch.mesh && this.scene) {
        this.scene.remove(ch.mesh);
      }
    }
    this.chests = [];
  }

  public getHudSnapshot(): GameHudSnapshot {
    const boss = this.enemies.find(
      (e) => e.archetype === "warden_boss" || e.archetype === "twilight_boss",
    );
    const stats = computePlayerStats(this.relics, this.profile);
    const perf: PerformanceMetrics = {
      avgFps: this.currentFps,
      low1PctFps: this.low1PctFps,
      avgFrameMs: Number(this.avgFrameMs.toFixed(1)),
      worstFrameMs: Number(this.worstFrameMs.toFixed(1)),
      drawCalls: this.renderer ? this.renderer.info.render.calls : 0,
      geometries: this.renderer ? this.renderer.info.memory.geometries : 0,
      textures: this.renderer ? this.renderer.info.memory.textures : 0,
      pooledSparksActive: this.sparkPool.reduce((n, s) => (s.active ? n + 1 : n), 0),
    };

    return {
      screen: this.screen,
      missionId: this.activeMission.id,
      biome: this.activeBiome,
      weather: this.activeWeather,
      wave: this.wave,
      maxWaves: this.activeMission.waves || MAX_STORY_WAVES,
      endlessMode: this.endlessMode,
      isBossWave: Boolean(boss),
      bossNameKey:
        boss?.archetype === "twilight_boss"
          ? "boss.twilight_boss"
          : boss
            ? "boss.spire_warden"
            : null,
      bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      playerHp: Math.max(0, Math.round(this.playerHp)),
      playerMaxHp: this.playerMaxHp,
      isSprinting: this.isSprintingActive(),
      nearbyInteractableKey: this.getNearbyInteractable()?.key ?? null,
      dashCooldownRatio: Math.max(0, Math.min(1, this.dashCooldown / stats.dashCooldownSec)),
      whirlwindCooldownRatio: Math.max(0, Math.min(1, this.whirlwindCooldown / 3.5)),
      whirlwindUnlocked: stats.whirlwindUnlocked,
      healingCooldownRatio: Math.max(
        0,
        Math.min(1, this.healingCooldown / Math.max(1, stats.healSkillCooldownSec)),
      ),
      healingUnlocked: stats.healingUnlocked,
      doubleJumpUnlocked: stats.doubleJumpMax > 0,
      coinMagnetRadius: Number(stats.coinMagnetRadius.toFixed(1)),
      equippedCharacter: this.profile.equippedCharacter,
      equippedWeapon: this.profile.equipped.weapon,
      playerGoldTotal: this.profile.currencies.gold + this.runGoldEarned,
      critHits: this.critHits,
      lastCritTimestamp: this.lastCritTimestamp,
      resonance: this.resonance,
      maxResonance: this.maxResonance,
      combo: this.combo,
      maxCombo: this.maxCombo,
      score: this.score,
      kills: this.kills,
      perfectDashes: this.perfectDashes,
      collectiblesPicked: this.collectiblesPicked,
      collectibleTarget: this.activeMission.collectibleTarget ?? 0,
      shrinesCleared: this.shrinesCleared,
      shrineTarget: this.activeMission.shrineTarget ?? 0,
      timeRemainingSec:
        this.timeRemainingSec !== null ? Math.ceil(this.timeRemainingSec) : null,
      optionalGoalMet: this.isOptionalGoalMet(),
      runGoldEarned: this.runGoldEarned,
      runGemsEarned: this.runGemsEarned,
      runXpEarned: this.runXpEarned,
      runTokensEarned: this.runTokensEarned,
      relics: [...this.relics],
      relicChoices: [...this.relicChoices],
      enemiesRemaining: this.enemies.length,
      onboardingStep: this.onboardingStep,
      onboardingProgress: this.onboardingProgress,
      onboardingTarget: this.onboardingTarget,
      onboardingActive: this.onboardingActive,
      bannerKey: this.bannerKey,
      bannerWave: this.bannerWave,
      toastTextKey: this.toastTextKey,
      fps: this.currentFps,
      perf,
      elapsedMs: Math.round(this.elapsedMs),
      playerPos: {
        x: Number(this.playerPos.x.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
      },
      playerY: Number(this.playerY.toFixed(2)),
      activeInputs: {
        up: this.keys.has("KeyW") || this.keys.has("ArrowUp") || this.uiControls.up,
        down: this.keys.has("KeyS") || this.keys.has("ArrowDown") || this.uiControls.down,
        left: this.keys.has("KeyA") || this.keys.has("ArrowLeft") || this.uiControls.left,
        right: this.keys.has("KeyD") || this.keys.has("ArrowRight") || this.uiControls.right,
        sprint: this.isSprintingActive(),
      },
      enemies: this.enemies.map((e) => ({
        id: e.id,
        archetype: e.archetype,
        hp: Math.round(e.hp),
        maxHp: e.maxHp,
        x: Number(e.pos.x.toFixed(2)),
        z: Number(e.pos.z.toFixed(2)),
        telegraphing: e.state === "telegraph",
        telegraphProgress:
          e.state === "telegraph"
            ? Number((1 - e.stateTimer / e.telegraphDuration).toFixed(2))
            : 0,
      })),
      collectibles: this.collectibles.map((c) => ({
        id: c.id,
        kind: c.kind,
        x: Number(c.pos.x.toFixed(2)),
        z: Number(c.pos.z.toFixed(2)),
      })),
      damageNumbers: this.damageNumbers.map(({ id, xPct, yPct, amount, isCrit, isHeal, isSuper, color }) => ({
        id,
        xPct,
        yPct,
        amount,
        isCrit,
        isHeal,
        isSuper,
        color,
      })),
      subtitles: this.subtitles.map(({ id, key }) => ({ id, key })),
      screenFlashColor: this.screenFlashColor,
      screenFlashAlpha: Number(this.screenFlashAlpha.toFixed(2)),
      accessibility: { ...this.accessibility },
      lastHitTimestamp: this.lastHitTimestamp,
      lastPerfectDashTimestamp: this.lastPerfectDashTimestamp,
      runNonce: this.runNonce,
    };
  }

  private emitHudSnapshot(): void {
    this.callbacks.onHudUpdate(this.getHudSnapshot());
  }

  public dispatchAction(action: string, payload?: Record<string, unknown>): GameHudSnapshot {
    switch (action) {
      case "start_game":
        this.startNewRun(
          payload?.withOnboarding !== false,
          typeof payload?.missionId === "string" ? payload.missionId : undefined,
        );
        break;
      case "skip_onboarding":
        this.skipOnboarding();
        break;
      case "move":
        this.automationMoveVec = {
          x: Number(payload?.x ?? 0),
          z: Number(payload?.z ?? 0),
        };
        break;
      case "stop_move":
        this.automationMoveVec = { x: 0, z: 0 };
        break;
      case "strike":
        this.triggerStrike();
        break;
      case "dash":
        this.triggerDash();
        break;
      case "jump":
        this.triggerJump();
        break;
      case "interact":
        this.triggerInteract();
        break;
      case "sprint":
        this.uiControls.sprint = Boolean(payload?.active);
        break;
      case "shatter":
        this.triggerShatter();
        break;
      case "whirlwind":
        this.triggerWhirlwind();
        break;
      case "heal":
        this.triggerHeal();
        break;
      case "select_relic":
        if (typeof payload?.relicId === "string") {
          this.selectRelic(payload.relicId as RelicId);
        } else if (this.relicChoices[0]) {
          this.selectRelic(this.relicChoices[0]);
        }
        break;
      case "pause":
        this.pauseGame();
        break;
      case "resume":
        this.resumeGame();
        break;
      case "continue_endless":
        this.continueEndless();
        break;
      case "set_graphics":
        if (
          payload?.quality === "low" ||
          payload?.quality === "medium" ||
          payload?.quality === "high" ||
          payload?.quality === "ultra"
        ) {
          this.setGraphicsQuality(payload.quality);
        }
        break;
      case "force_complete_wave":
        for (const e of [...this.enemies]) {
          this.killEnemy(e);
        }
        break;
      default:
        break;
    }
    this.emitHudSnapshot();
    return this.getHudSnapshot();
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindDomInputs();
    this.clearEntities();
    this.sound.dispose();
    this.textures?.dispose();
    this.sparkGeo?.dispose();
    if (this.sparkInstancedMesh) {
      (this.sparkInstancedMesh.material as THREE.Material).dispose();
      this.sparkInstancedMesh = null;
    }
    for (const t of this.trailPool) {
      t.geo.dispose();
      t.mat.dispose();
    }
    this.trailPool.length = 0;
    this.postProcess?.dispose();
    this.postProcess = null;
    for (const r of this.ringPool) {
      r.mat.dispose();
    }
    this.ringGeo?.dispose();
    this.projectileGeo?.dispose();
    this.projectileMat?.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
  }
}
