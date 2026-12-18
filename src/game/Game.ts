import * as THREE from 'three';
import { audio } from './audio';
import { input } from './input';
import { ui, Quality } from './store';
import { makeTextures, TexSet } from './textures';
import { buildWorld, World, CELLAR_X } from './world';
import { Caretaker, LostChild, Nav, Watcher, PlayerView } from './enemies';
import { Director } from './director';
import { DOCS, ITEMS, LINES, Line, OBJECTIVES, OBJECTIVES2, OBJECTIVES3, OBJECTIVES4, OBJECTIVES5, RECIPES } from './data';
import { FACILITY_START } from './facility';
import { FOREST_START, DRIVER } from './forest';
import { CHAMBER_START } from './chamber';
import type { GameAPI, HideSpot, Lamp } from './types';
import { SAFE_CODE } from './house';
import type { Door } from './builder';

const SAVE_KEY = 'bts.save.v1';
const MAX_SLOTS = 8;
const EYE = 1.62;

interface Preset { pr: number; shadows: boolean; trees: number; pool: number; rain: number; fog: number; aa: boolean; tex: number }
const PRESETS: Record<'low' | 'medium' | 'high', Preset> = {
  low: { pr: 0.8, shadows: false, trees: 280, pool: 2, rain: 0, fog: 0.05, aa: false, tex: 128 },
  medium: { pr: 1.1, shadows: false, trees: 520, pool: 3, rain: 450, fog: 0.042, aa: false, tex: 256 },
  high: { pr: 2, shadows: true, trees: 820, pool: 4, rain: 1100, fog: 0.036, aa: true, tex: 256 },
};

export class Game implements GameAPI {
  renderer!: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(72, 1, 0.05, 420);
  flags: Record<string, any> = {};
  inv: { id: string; qty: number }[] = [];
  world!: World;
  textures!: TexSet;
  caretaker!: Caretaker; watcher!: Watcher; child!: LostChild;
  director!: Director;
  nav!: Nav;
  canvas!: HTMLCanvasElement;

  // lights
  private hemi = new THREE.HemisphereLight(0x6f8fb8, 0x0d1210, 0.8);
  /** faint fill light that rides with the player indoors so nearby surfaces never fall to pure black */
  private fill = new THREE.PointLight(0x9aa9c0, 0, 9, 1.3);
  private moon = new THREE.DirectionalLight(0x8fb0e0, 0.55);
  private flash = new THREE.SpotLight(0xfff1d0, 0, 32, 0.42, 0.55, 1.4);
  private pool: { light: THREE.PointLight; lamp: Lamp | null }[] = [];
  private rain: THREE.LineSegments | null = null;
  private rainPos: Float32Array | null = null;
  private moonMesh!: THREE.Mesh;

  // player
  p = {
    x: 1.2, z: 58.5, y: 0, yaw: 0, pitch: 0, vy: 0, onGround: true, crouch: 0, crouching: false, stamina: 100, exhausted: false,
    health: 100, bob: 0, stepAcc: 0, vx: 0, vz: 0, hidden: null as HideSpot | null, hideOut: { x: 0, z: 0 }, speed: 0, noise: 0, roll: 0,
    flashOn: false, battery: 100, hasFlashlight: false, light: 0.3, fovKick: 0,
  };
  shakeAmt = 0;
  indoor = 0;
  time = 0;
  private quality: 'low' | 'medium' | 'high' = 'medium';
  private fpsAcc = 0; private fpsN = 0; private fpsTimer = 0; private lowFpsStrikes = 0;
  private running = false;
  private lastT = 0;
  private subQueue: Line[] = [];
  private subTimer = 0; private subId = 0;
  private toastTimer = 0;
  private dying = 0;
  private fadeTimer: number | null = null;
  playing = false;
  private objIdx = 0;
  private lastCheckpointPos = { x: 1.2, z: 58.5, yaw: 0 };
  private promptItem: any = null;
  noiseBuffer = 0;
  private flashWasOn = false;
  private hideStarted = 0;
  private statsDeaths = 0;

  get collision() { return this.world.B.col; }

  // ------------------------------------------------------------------ init
  init(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const s = ui.get().settings;
    this.quality = this.pickQuality(s.quality);
    const pr = PRESETS[this.quality];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: pr.aa, powerPreference: 'high-performance', alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, pr.pr));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.45;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = pr.shadows; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.background = new THREE.Color(0x14212e);
    this.scene.fog = new THREE.FogExp2(0x14212e, pr.fog);
    this.textures = makeTextures(pr.tex);
    this.scene.add(this.hemi, this.fill, this.moon, this.moon.target);
    this.moon.position.set(-30, 50, -20);
    this.camera.add(this.flash); this.flash.position.set(0.12, -0.08, 0); this.flash.target.position.set(0, 0, -5); this.camera.add(this.flash.target);
    this.scene.add(this.camera);
    const moonGeo = new THREE.SphereGeometry(16, 20, 16);
    this.moonMesh = new THREE.Mesh(moonGeo, new THREE.MeshBasicMaterial({ color: 0xb8c7dc, fog: false }));
    this.scene.add(this.moonMesh);
    this.applyQualityRuntime();
    this.buildLevel(false);
    window.addEventListener('resize', this.resize); this.resize();
    input.attach(canvas);
    input.onPause = () => this.togglePause();
    input.onLockLost = () => { if (this.playing && ui.get().overlay === 'none' && ui.get().screen === 'playing') this.openPause(); };
    ui.set({ qualityEff: this.quality });
    this.running = true; this.lastT = performance.now();
    requestAnimationFrame(this.frame);
    (window as any).__game = this; (window as any).__ui = ui;
  }

  private pickQuality(q: Quality): 'low' | 'medium' | 'high' {
    if (q !== 'auto') return q;
    const touch = ui.get().touch;
    const mem = (navigator as any).deviceMemory ?? 4; const cores = navigator.hardwareConcurrency ?? 4;
    if (touch) return mem <= 3 || cores <= 4 ? 'low' : 'medium';
    return cores >= 8 && mem >= 8 ? 'high' : 'medium';
  }

  setQuality(q: Quality) {
    this.quality = this.pickQuality(q);
    this.applyQualityRuntime();
    ui.set({ qualityEff: this.quality });
  }

  private applyQualityRuntime() {
    const pr = PRESETS[this.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, pr.pr));
    this.renderer.shadowMap.enabled = pr.shadows;
    this.flash.castShadow = pr.shadows;
    if (pr.shadows) { this.flash.shadow.mapSize.set(1024, 1024); this.flash.shadow.bias = -0.0004; this.flash.shadow.camera.near = 0.2; this.flash.shadow.camera.far = 30; }
    this.moon.castShadow = false;
    (this.scene.fog as THREE.FogExp2).density = pr.fog;
    // pool lights
    for (const e of this.pool) this.scene.remove(e.light);
    this.pool = [];
    for (let i = 0; i < pr.pool; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.6); this.scene.add(l); this.pool.push({ light: l, lamp: null }); }
    // rain
    if (this.rain) { this.scene.remove(this.rain); this.rain.geometry.dispose(); this.rain = null; }
    if (pr.rain > 0) {
      const n = pr.rain; this.rainPos = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) {
        const x = (Math.random() - 0.5) * 36, y = Math.random() * 18, z = (Math.random() - 0.5) * 36;
        this.rainPos.set([x, y, z, x - 0.05, y - 0.5, z - 0.02], i * 6);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
      this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9db4cc, transparent: true, opacity: 0.28, fog: true }));
      this.rain.frustumCulled = false; this.scene.add(this.rain);
    }
    this.resize();
  }

  resize = () => {
    if (!this.renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  };

  // ------------------------------------------------------------------ level lifecycle
  private clearLevel() {
    if (this.world) {
      this.scene.remove(this.world.B.group);
      // free GPU buffers of the old level (three re-uploads on demand if a shared geometry is reused)
      const seen = new Set<THREE.BufferGeometry>();
      this.world.B.group.traverse(o => { const m = o as THREE.Mesh; if (m.geometry && !seen.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); } if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
    }
    if (this.caretaker) { this.caretaker.despawn(); this.scene.remove(this.caretaker.rig.root); }
    if (this.watcher) this.scene.remove(this.watcher.rig.root);
    if (this.child) this.scene.remove(this.child.rig.root);
    audio.stopPhone();
  }

  buildLevel(_fromSave: boolean) {
    this.clearLevel();
    const pr = PRESETS[this.quality];
    this.world = buildWorld(this, this.textures, { trees: pr.trees, quality: this.quality });
    this.scene.add(this.world.B.group);
    const B = this.world.B;
    this.nav = new Nav(B.waypoints, B.links, B.col);
    this.caretaker = new Caretaker(this.nav, B.col, B.doors, B.hideSpots, this.world.M, this.scene);
    if (this.flags['chapter'] === 2 || this.flags['chapter'] === 5) this.caretaker.setHollow(this.world.M);
    this.caretaker.enabledNode = n => this.flags['chapter'] === 3 ? false : this.flags['chapter'] === 5 ? n.area === 'facility' && n.x >= 640 : this.flags['chapter'] === 2 ? n.area === 'facility' && n.x < 440 : n.area === 'facility' ? false : n.area === 'upper' || n.id === 'kStairIn' ? !!this.flags['unlocked:backstair'] : n.area === 'house' ? true : (!!this.flags['power'] && (!n.id.startsWith('c_r2') || !!this.flags['steelOpen']));
    this.caretaker.onCaught = () => {
      // Mercy: the first two grabs wound and shake him off; he withdraws for a long breather. The third is fatal.
      this.catches++;
      if (this.catches <= 2 && this.p.health > 45) {
        this.hurt(45, 'caretaker-mercy');
        this.p.stamina = Math.max(this.p.stamina, 60);
        this.toast(this.catches === 1 ? 'He let go. Get away. Do not be found again.' : 'He lets go again. One more and it is over.');
        this.caretaker.despawn(); audio.setChase(false);
        this.director.after(70, () => { if (this.playing) this.director.spawnCaretaker(true); });
      } else this.die('caretaker');
    };
    this.caretaker.onStateChange = (s, prev) => {
      if (s === 'chase') { audio.stinger(0.8); audio.growl([this.caretaker.pos.x, 1.2, this.caretaker.pos.z], 0.9); audio.setChase(true); this.director.noteMajor(); }
      if (prev === 'chase' && s !== 'attack') { audio.setChase(false); this.director.noteMajor(); }
    };
    this.watcher = new Watcher(this.scene);
    this.watcher.onStrike = () => this.hurt(35, 'watcher');
    this.watcher.ignoreLOS = this.flags['chapter'] === 3;
    this.child = new LostChild(this.world.M, this.scene);
    this.director = new Director(this);
    this.moonMesh.position.set(-140, 190, -280);
  }

  // ------------------------------------------------------------------ session control
  newGame(chapter = 1) {
    this.flags = chapter === 4 ? { chapter, power: true, 'unlocked:nursery': true, 'unlocked:cellar': true, 'unlocked:backstair': true, 'unlocked:u_ines': true, 'unlocked:gate': true, 'picked:car_flash': true } : chapter >= 2 ? { chapter } : {}; this.inv = []; this.objIdx = 0; this.statsDeaths = 0;
    ui.set({ journal: [], inventory: [], hasFlashlight: false, flashlightOn: false, battery: 100, health: 100, stamina: 100, hidden: false, overlay: 'none', danger: 0, awareness: 0, prompt: '', subtitle: null });
    Object.assign(this.p, { x: 1.2, z: 58.5, yaw: 0.1, pitch: 0, health: 100, stamina: 100, hidden: null, flashOn: false, battery: 100, hasFlashlight: false, crouch: 0, vy: 0, y: 0 });
    if (chapter === 2) Object.assign(this.p, { x: FACILITY_START.x, z: FACILITY_START.z, yaw: FACILITY_START.yaw, hasFlashlight: true });
    if (chapter === 5) Object.assign(this.p, { x: CHAMBER_START.x, z: CHAMBER_START.z, yaw: CHAMBER_START.yaw, hasFlashlight: true });
    if (chapter === 4) Object.assign(this.p, { x: 0, z: -34.5, yaw: 0, hasFlashlight: true });
    if (chapter === 3) Object.assign(this.p, { x: FOREST_START.x, z: FOREST_START.z, yaw: FOREST_START.yaw, hasFlashlight: true });
    this.buildLevel(false);
    if (chapter >= 2) { this.give('battery', 2); this.give('bandage', 1); ui.set({ hasFlashlight: true }); }
    this.lastCheckpointPos = { x: this.p.x, z: this.p.z, yaw: this.p.yaw };
    this.beginPlay();
    this.director.handle(chapter === 5 ? 'start5' : chapter === 4 ? 'start4' : chapter === 3 ? 'start3' : chapter === 2 ? 'start2' : 'start');
    this.setObjective(0, true);
    localStorage.removeItem(SAVE_KEY); ui.set({ hasSave: false });
  }

  continueGame(): boolean {
    const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false;
    try {
      const s = JSON.parse(raw);
      this.flags = s.flags || {}; this.inv = s.inv || []; this.objIdx = s.obj || 0;
      Object.assign(this.p, { x: s.x, z: s.z, yaw: s.yaw, pitch: 0, health: s.health ?? 100, stamina: 100, hidden: null, flashOn: false, battery: s.battery ?? 100, hasFlashlight: !!s.hasFlashlight, crouch: 0, vy: 0, y: 0 });
      this.lastCheckpointPos = { x: s.x, z: s.z, yaw: s.yaw };
      ui.set({ journal: s.journal || [], hasFlashlight: !!s.hasFlashlight, battery: this.p.battery, health: this.p.health, overlay: 'none', danger: 0, awareness: 0, subtitle: null, hidden: false, flashlightOn: false });
      this.buildLevel(true);
      this.syncInv();
      this.beginPlay();
      this.setObjective(this.objIdx, true);
      this.director.handle('resume');
      return true;
    } catch { return false; }
  }

  private catches = 0;
  private beginPlay() {
    this.catches = 0;
    this.playing = true; this.dying = 0; this.time = 0;
    ui.set({ screen: 'playing', overlay: 'none', fade: 0, prompt: '', chapterNo: this.flags['chapter'] ?? 1 });
    audio.init(); audio.resume(); audio.setSilence(false); this.applyAudioSettings();
    input.enabled = true; input.lock();
  }

  applyAudioSettings() { const s = ui.get().settings; audio.setVolumes(s.master, s.music, s.sfx); }

  exitToMenu() {
    this.playing = false; input.enabled = false; input.unlock();
    audio.setChase(false); audio.setHeartbeat(0); audio.stopPhone();
    ui.set({ screen: 'menu', overlay: 'none', hasSave: !!localStorage.getItem(SAVE_KEY), prompt: '', subtitle: null });
  }

  retry() {
    this.dying = 0;
    if (localStorage.getItem(SAVE_KEY)) this.continueGame(); else this.newGame();
  }

  // ------------------------------------------------------------------ pause / overlays
  openPause() { if (!this.playing) return; ui.set({ overlay: 'pause' }); input.unlock(); audio.suspend(); }
  closeOverlay() {
    const o = ui.get().overlay, did = ui.get().docId;
    ui.set({ overlay: 'none', docId: null, choiceId: null });
    audio.resume();
    if (this.playing) input.lock();
    if (o === 'doc') this.director.handle('docClosed', did);
  }
  togglePause() {
    if (!this.playing) return;
    const o = ui.get().overlay;
    if (o === 'none') this.openPause();
    else if (o === 'pause' || o === 'inventory' || o === 'doc' || o === 'safe') this.closeOverlay();
  }
  toggleInventory() {
    const o = ui.get().overlay;
    if (o === 'inventory') this.closeOverlay();
    else if (o === 'none' && this.playing) { ui.set({ overlay: 'inventory', invSelected: this.inv[0]?.id ?? null }); input.unlock(); }
  }
  closeDoc() {
    const id = ui.get().docId;
    ui.set({ overlay: 'none', docId: null });
    if (this.playing) input.lock();
    this.director.handle('docClosed', id);
  }

  // ------------------------------------------------------------------ GameAPI
  has(id: string) { return this.inv.some(i => i.id === id); }
  give(id: string, qty = 1): boolean {
    const e = this.inv.find(i => i.id === id);
    const stack = id === 'battery' || id === 'bandage';
    if (e && stack) e.qty += qty;
    else {
      if (this.inv.length >= MAX_SLOTS) return false;
      this.inv.push({ id, qty });
    }
    this.syncInv();
    if (id !== 'battery' || this.p.hasFlashlight) this.toast(`Picked up: ${ITEMS[id]?.name ?? id}`);
    return true;
  }
  take(id: string, qty = 1) {
    const e = this.inv.find(i => i.id === id); if (!e) return;
    e.qty -= qty; if (e.qty <= 0) this.inv.splice(this.inv.indexOf(e), 1);
    this.syncInv();
  }
  private syncInv() { ui.set({ inventory: this.inv.map(i => ({ ...i })) }); }
  setFlag(k: string, v: any) { this.flags[k] = v; }
  say(lines: Line[]) { this.subQueue.push(...lines); }
  toast(s: string) { ui.set({ toast: s }); this.toastTimer = 3; }
  readDoc(id: string, noJournal = false) {
    const j = ui.get().journal;
    if (!noJournal && !j.includes(id)) ui.set({ journal: [...j, id] });
    else if (noJournal && !j.includes(id)) ui.set({ journal: [...j, id] });
    audio.paper();
    ui.set({ overlay: 'doc', docId: id }); input.unlock();
  }
  noise(x: number, z: number, radius: number) { this.caretaker?.hearNoise(x, z, radius); }
  event(name: string, ...args: any[]) { this.director?.handle(name, ...args); }
  openSafe() { ui.set({ overlay: 'safe' }); input.unlock(); }
  trySafe(code: string): boolean {
    const ok = code === SAFE_CODE;
    audio.keypad(ok);
    if (ok) { this.closeOverlay(); this.flags['safeOpen'] = true; this.director.handle('safeOpen'); }
    return ok;
  }
  teleport(x: number, z: number, yaw: number, fadeMs = 600) {
    ui.set({ fade: 1, fadeSlow: false });
    if (this.fadeTimer) clearTimeout(this.fadeTimer);
    this.fadeTimer = window.setTimeout(() => {
      this.p.x = x; this.p.z = z; this.p.yaw = yaw; this.p.pitch = 0; this.p.vx = this.p.vz = 0;
      ui.set({ fade: 0 });
    }, fadeMs * 0.55);
  }
  checkpoint() {
    const p = this.p;
    this.lastCheckpointPos = { x: p.x, z: p.z, yaw: p.yaw };
    const save = {
      flags: this.flags, inv: this.inv, obj: this.objIdx, x: p.x, z: p.z, yaw: p.yaw, health: p.health, battery: p.battery, hasFlashlight: p.hasFlashlight,
      journal: ui.get().journal, t: Date.now(),
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); ui.set({ hasSave: true, checkpointFlash: ui.get().checkpointFlash + 1 }); } catch { /* storage full */ }
  }
  setObjective(i: number, silent = false) {
    if (i < this.objIdx && !silent) return;
    const list = this.flags['chapter'] === 5 ? OBJECTIVES5 : this.flags['chapter'] === 4 ? OBJECTIVES4 : this.flags['chapter'] === 3 ? OBJECTIVES3 : this.flags['chapter'] === 2 ? OBJECTIVES2 : OBJECTIVES;
    if (i >= list.length) return;
    this.objIdx = Math.max(this.objIdx, i);
    ui.set({ objective: list[this.objIdx] });
    if (!silent) { this.toast('Objective updated'); audio.ding(); }
  }

  // ------------------------------------------------------------------ inventory actions
  useItem(id: string) {
    if (id === 'battery') {
      if (!this.p.hasFlashlight) { this.toast('You have nothing to power.'); return; }
      if (this.p.battery > 85) { this.toast('The flashlight is fine for now.'); return; }
      this.take('battery'); this.p.battery = 100; audio.click(); this.toast('Battery replaced.');
    } else if (id === 'bandage') {
      if (this.p.health >= 100) { this.toast('You are not hurt.'); return; }
      this.take('bandage'); this.p.health = Math.min(100, this.p.health + 40); audio.paper(); this.toast('You wrap the wound. +40 health.');
    } else this.toast(ITEMS[id]?.desc ?? '');
  }
  combine(a: string, b: string): boolean {
    const r = RECIPES.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a));
    if (!r) { this.toast('Those do not fit together.'); return false; }
    this.take(r.a); this.take(r.b); this.give(r.out); this.toast(r.msg); audio.paper(); this.say(LINES.photo);
    ui.set({ invSelected: r.out }); this.flags['photoComplete'] = true;
    return true;
  }

  // ------------------------------------------------------------------ hiding
  hideIn(spot: HideSpot) {
    const c = this.caretaker;
    if (c.active && c.state === 'chase') {
      const pv = this.playerView();
      const d = Math.hypot(c.pos.x - this.p.x, c.pos.z - this.p.z);
      if (c.canSee(pv) && d < 10) c.sawHide = spot.id; // he saw you go in
    }
    this.p.hidden = spot; this.p.x = spot.hidePos.x; this.p.z = spot.hidePos.z; this.p.yaw = spot.yaw; this.p.pitch = 0;
    this.flashWasOn = this.p.flashOn; this.p.flashOn = false;
    this.hideStarted = this.time;
    ui.set({ hidden: true }); audio.doorCreak([spot.pos.x, 1, spot.pos.z], false);
    this.say(LINES.hide);
    this.director.handle('hide', spot.id);
  }
  private leaveHiding() {
    const s = this.p.hidden; if (!s) return;
    this.p.hidden = null; this.p.x = s.exitPos.x; this.p.z = s.exitPos.z; this.p.flashOn = this.flashWasOn;
    const r = this.collision.resolve(this.p.x, this.p.z, 0.32); this.p.x = r.x; this.p.z = r.z;
    ui.set({ hidden: false }); audio.doorCreak([s.pos.x, 1, s.pos.z], false);
    this.noise(s.pos.x, s.pos.z, 3);
  }

  // ------------------------------------------------------------------ damage / death
  hurt(amount: number, by: string) {
    if (this.dying) return;
    this.p.health -= amount; ui.set({ hurt: ui.get().hurt + 1 }); this.shakeAmt = 0.6;
    audio.stinger(1); audio.thump(0.9, 60);
    if (this.p.health <= 0) this.die(by);
    else if (by === 'watcher') {
      // it drags the world sideways: push the player back along the road
      this.director.noteMajor();
    }
  }
  die(by: string) {
    if (this.dying) return;
    this.dying = 0.001; audio.setChase(false); audio.setHeartbeat(0); audio.scream(undefined, 1.0); audio.stinger(1);
    this.statsDeaths++;
    const texts: Record<string, string[]> = {
      hollow: ['It did not need to see you.', 'You made a sound. It answered.', 'Quiet is the only language it respects.'],
      caretaker: ['The house keeps what it catches.', 'He was patient. You were loud.', 'Some doors should have stayed closed.'],
      watcher: ['It moved when you looked away.', 'You stopped looking.'],
    };
    const arr = texts[by === 'caretaker' && (this.flags['chapter'] === 2 || this.flags['chapter'] === 5) ? 'hollow' : by] ?? texts.caretaker;
    ui.set({ deathText: arr[Math.floor(Math.random() * arr.length)] });
    input.unlock();
  }

  // ------------------------------------------------------------------ utilities for director
  lampById(id: string) { return this.world.B.lamps.find(l => l.id === id); }
  doorById(id: string): Door | undefined { return this.world.B.doors.find(d => d.id === id); }
  shake(a: number) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  forward() { return { x: -Math.sin(this.p.yaw), z: -Math.cos(this.p.yaw) }; }
  inHouse() { return (this.p.x > -14 && this.p.x < 14 || this.p.x > 186 && this.p.x < 214) && this.p.z > -70 && this.p.z < -40; }
  inCellar() { return this.p.x > CELLAR_X && this.p.x < 150; }
  inUpper() { return this.p.x > 150 && this.p.x < 250; }
  inFacility() { return this.p.x > 250 && this.p.x < 440 || this.p.x >= 640; }
  inForest() { return this.p.x >= 440 && this.p.x < 640; }
  coldArea() { return this.inCellar() || this.inFacility(); }
  /** Is the world position within the player's view cone? (cos threshold) */
  inView(x: number, z: number, cos = 0.7): boolean {
    const dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz) || 1; const f = this.forward();
    return (dx * f.x + dz * f.z) / d > cos;
  }
  playerView(): PlayerView {
    const p = this.p;
    return { x: p.x, z: p.z, crouch: p.crouch > 0.5, running: p.speed > 3.4, hidden: !!p.hidden, hideId: p.hidden?.id ?? null, flashlight: p.flashOn, light: p.light, moving: p.speed > 0.3 };
  }

  // ------------------------------------------------------------------ main loop
  private frame = (now: number) => {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.lastT) / 1000); this.lastT = now;
    if (dt <= 0) return;
    const st = ui.get();
    if (this.playing && st.screen === 'playing') {
      input.pollGamepad(dt);
      this.handleInputEdges();
      if (st.overlay === 'none') this.update(dt);
      else this.updateFrozen(dt);
      this.autoQuality(dt);
    } else {
      this.menuCamera(dt);
    }
    input.clearEdges();
    this.renderer.render(this.scene, this.camera);
  };

  private menuCamera(dt: number) {
    this.time += dt;
    const t = this.time * 0.05;
    this.camera.position.set(1.0 + Math.sin(t) * 1.2, 1.6, 54 - Math.sin(t * 0.7) * 3);
    this.camera.rotation.set(-0.02 + Math.sin(t * 1.7) * 0.01, 0.15 + Math.sin(t * 0.8) * 0.2, 0, 'YXZ');
    this.world.update(dt, this.time);
    this.updateEnvironment(dt, 0.0);
    this.updateLamps(dt);
    this.updateRain(dt);
  }

  private autoQuality(dt: number) {
    this.fpsAcc += dt; this.fpsN++; this.fpsTimer += dt;
    if (this.fpsTimer > 2) {
      const fps = this.fpsN / this.fpsAcc; ui.set({ fps: Math.round(fps) });
      this.fpsAcc = 0; this.fpsN = 0; this.fpsTimer = 0;
      if (ui.get().settings.quality === 'auto') {
        if (fps < 26) this.lowFpsStrikes++; else this.lowFpsStrikes = Math.max(0, this.lowFpsStrikes - 1);
        if (this.lowFpsStrikes >= 2 && this.quality !== 'low') {
          this.quality = this.quality === 'high' ? 'medium' : 'low'; this.lowFpsStrikes = 0;
          this.applyQualityRuntime(); ui.set({ qualityEff: this.quality });
        }
      }
    }
  }

  private handleInputEdges() {
    const st = ui.get();
    if (input.wasPressed('inventory')) this.toggleInventory();
    if (st.overlay === 'doc' && input.wasPressed('interact')) this.closeDoc();
    if (st.overlay === 'none') {
      if (input.wasPressed('flashlight')) this.toggleFlashlight();
      if (input.wasPressed('reload')) this.useItem('battery');
    }
  }

  toggleFlashlight() {
    if (!this.p.hasFlashlight) { this.say(LINES.noFlash); return; }
    if (this.p.hidden) return;
    if (this.p.battery <= 0) { this.toast('The battery is dead.'); audio.click(false); return; }
    this.p.flashOn = !this.p.flashOn; audio.click(this.p.flashOn);
  }

  /** world is frozen (inventory/doc/etc.) but camera and audio listener stay alive */
  private updateFrozen(dt: number) {
    input.consumeLook();
    this.updateCamera(dt, true);
    this.updateSubtitles(dt);
    const st = ui.get();
    if (st.overlay === 'dead') this.updateDead(dt);
    else if (this.dying > 0) { this.updateDeath(dt); }
  }

  private updateDead(_dt: number) { /* wait for retry */ }

  private updateDeath(dt: number) {
    this.dying += dt;
    const c = this.caretaker;
    if (this.dying > 1.0 && ui.get().overlay !== 'dead') { ui.set({ overlay: 'dead', fade: 1, fadeSlow: true }); }
    void c;
  }

  update(dt: number) {
    this.time += dt;
    const p = this.p;
    if (this.flags['pin']) { p.x = DRIVER.x; p.z = DRIVER.z; p.vx = p.vz = 0; }
    // ---------- dying cinematic ----------
    if (this.dying > 0) {
      this.dying += dt;
      const c = this.caretaker;
      const want = Math.atan2(-(c.pos.x - p.x), -(c.pos.z - p.z));
      let da = want - p.yaw; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      p.yaw += da * Math.min(1, dt * 6); p.pitch += (0.25 - p.pitch) * Math.min(1, dt * 3);
      this.shakeAmt = 0.5;
      if (this.dying > 1.3) { ui.set({ overlay: 'dead', fade: 0 }); }
      this.world.update(dt, this.time);
      this.updateCamera(dt, false);
      this.updateEnvironment(dt, 0);
      this.updateLamps(dt);
      this.caretaker.update(dt, this.playerView(), this.time);
      return;
    }
    // slow recovery up to 60% while nothing is hunting you (bandages restore the rest)
    if (this.p.health < 60 && !this.dying && this.caretaker.state !== 'chase' && this.caretaker.state !== 'attack') { this.p.health = Math.min(60, this.p.health + dt * 0.8); ui.set({ health: Math.round(this.p.health) }); }
    // ---------- look ----------
    { const need = !ui.get().touch && !input.locked && ui.get().overlay === 'none'; if (need !== ui.get().lockHint) ui.set({ lockHint: need }); }
    const look = input.consumeLook();
    const s = ui.get().settings;
    const sens = 0.0021 * s.sensitivity * (ui.get().touch ? 1.15 : 1);
    p.yaw -= look.x * sens;
    p.pitch -= look.y * sens * (s.invertY ? -1 : 1);
    p.pitch = Math.max(-1.45, Math.min(1.45, p.pitch));
    if (p.hidden) {
      let d = p.yaw - p.hidden.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      d = Math.max(-0.75, Math.min(0.75, d)); p.yaw = p.hidden.yaw + d; p.pitch = Math.max(-0.35, Math.min(0.35, p.pitch));
    }

    // ---------- movement ----------
    const mv = input.getMove();
    if (!p.hidden) {
      const wantCrouch = input.held.has('crouch');
      if (input.wasPressed('crouch') && ui.get().touch) p.crouching = !p.crouching;
      const crouchTarget = (ui.get().touch ? p.crouching : wantCrouch) ? 1 : 0;
      p.crouch += (crouchTarget - p.crouch) * Math.min(1, dt * 9);
      const wantsRun = input.held.has('run') && (mv.y > 0.1 || Math.abs(mv.x) > 0.1) && p.crouch < 0.4;
      if (p.stamina < 5) p.exhausted = true; if (p.stamina > 28) p.exhausted = false;
      const running = wantsRun && !p.exhausted && p.stamina > 0;
      const base = 2.35, runS = 4.6, crouchS = 1.25;
      let speed = running ? runS : base; speed = speed * (1 - p.crouch) + crouchS * p.crouch;
      const mag = Math.hypot(mv.x, mv.y);
      const sx = -Math.sin(p.yaw), sz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      const tx = (sx * mv.y + rx * mv.x) * speed, tz = (sz * mv.y + rz * mv.x) * speed;
      const acc = Math.min(1, dt * (p.onGround ? 11 : 2.5));
      p.vx += (tx - p.vx) * acc; p.vz += (tz - p.vz) * acc;
      if (running && mag > 0.1) p.stamina = Math.max(0, p.stamina - dt * 20); else p.stamina = Math.min(100, p.stamina + dt * (mag > 0.1 ? 9 : 16));
      // jump
      if (input.wasPressed('jump') && p.onGround && p.crouch < 0.5 && !p.exhausted) { p.vy = 4.1; p.onGround = false; audio.thump(0.12, 90); this.noise(p.x, p.z, 7); }
      p.vy -= 12 * dt; p.y += p.vy * dt;
      if (p.y <= 0) { if (!p.onGround && p.vy < -3) { audio.footstep(this.world.surfaceAt(p.x, p.z), 0.8); this.noise(p.x, p.z, 9); } p.y = 0; p.vy = 0; p.onGround = true; }
      // collide
      const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
      const r = this.collision.resolve(nx, nz, 0.32);
      p.x = r.x; p.z = r.z;
      p.speed = Math.hypot(p.vx, p.vz);
      // footsteps + noise
      if (p.onGround && p.speed > 0.4) {
        p.stepAcc += p.speed * dt; p.bob += p.speed * dt * 2.2;
        const stride = running ? 2.0 : p.crouch > 0.5 ? 1.2 : 1.55;
        if (p.stepAcc > stride) {
          p.stepAcc = 0;
          const surf = this.world.surfaceAt(p.x, p.z);
          const vol = running ? 0.8 : p.crouch > 0.5 ? 0.2 : 0.45;
          audio.footstep(surf, vol);
          const rad = running ? 13 : p.crouch > 0.5 ? 1.8 : 5.5;
          this.noise(p.x, p.z, rad);
        }
      }
      p.noise += ((p.speed > 0.4 ? (running ? 1 : p.crouch > 0.5 ? 0.12 : 0.45) : 0) - p.noise) * Math.min(1, dt * 6);
      p.fovKick += ((running ? 1 : 0) - p.fovKick) * Math.min(1, dt * 4);
    } else {
      p.speed = 0; p.vx = p.vz = 0; p.noise = 0; p.stamina = Math.min(100, p.stamina + dt * 10);
    }

    // ---------- flashlight / battery ----------
    if (p.flashOn) {
      p.battery = Math.max(0, p.battery - dt * 0.4);
      if (p.battery <= 0) { p.flashOn = false; audio.click(false); this.toast('The flashlight dies.'); }
    }

    // ---------- zones ----------
    for (const z of this.world.B.zones) {
      const inside = p.x >= z.minX && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ;
      if (inside && (!z.fired || !z.once)) { z.fired = true; this.director.handle('zone', z.id); }
    }

    // ---------- interaction ----------
    this.updateInteraction();

    // ---------- world & enemies ----------
    this.world.update(dt, this.time);
    this.updateLightMetric();
    const pv = this.playerView();
    this.caretaker.update(dt, pv, this.time);
    this.watcher.update(dt, p.x, p.z, p.yaw, p.flashOn && p.battery > 0, this.collision, this.time);
    this.child.update(dt, p.x, p.z, p.yaw, this.collision, this.time);
    this.director.update(dt);

    // ---------- danger / awareness / heartbeat ----------
    let danger = 0;
    if (this.caretaker.active) {
      const d = Math.hypot(this.caretaker.pos.x - p.x, this.caretaker.pos.z - p.z);
      const los = !this.collision.blocked(this.caretaker.pos.x, this.caretaker.pos.z, p.x, p.z, false);
      if (this.caretaker.state === 'chase' || this.caretaker.state === 'attack') danger = Math.max(danger, 0.55 + 0.45 * (1 - Math.min(1, d / 20)));
      else if (d < 14) danger = Math.max(danger, (1 - d / 14) * (los ? 0.6 : 0.35));
    }
    if (this.watcher.active) { const d = Math.hypot(this.watcher.pos.x - p.x, this.watcher.pos.z - p.z); danger = Math.max(danger, Math.max(0, 1 - d / 22) * 0.7); }
    this.dangerSmooth += (danger - this.dangerSmooth) * Math.min(1, dt * 2.5);
    audio.setHeartbeat(this.dangerSmooth > 0.2 ? this.dangerSmooth : 0);
    audio.setTension(Math.max(this.dangerSmooth, this.director.tension * 0.6));
    ui.set({ danger: Math.round(this.dangerSmooth * 50) / 50, awareness: Math.round(this.caretaker.awareness * 25) / 25 });

    // ---------- HUD sync ----------
    ui.set({
      stamina: Math.round(p.stamina), battery: Math.round(p.battery), health: Math.round(p.health), flashlightOn: p.flashOn, hasFlashlight: p.hasFlashlight,
      noiseLevel: Math.round(p.noise * 10) / 10,
    });
    if (this.toastTimer > 0) { this.toastTimer -= dt; if (this.toastTimer <= 0) ui.set({ toast: '' }); }
    this.updateSubtitles(dt);

    this.updateCamera(dt, false);
    this.updateEnvironment(dt, 1);
    this.updateLamps(dt);
    this.updateRain(dt);
    audio.update(dt);
  }
  private dangerSmooth = 0;

  private updateInteraction() {
    const p = this.p;
    if (p.hidden) {
      ui.set({ prompt: 'Leave hiding place' });
      if (input.wasPressed('interact')) this.leaveHiding();
      return;
    }
    const cam = this.camera.position; const f = new THREE.Vector3(); this.camera.getWorldDirection(f);
    let best: any = null, bestScore = -1e9;
    for (const it of this.world.B.interactables) {
      const range = it.range ?? 2.3;
      const dx = it.pos.x - cam.x, dy = it.pos.y - cam.y, dz = it.pos.z - cam.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > range) continue;
      const dot = (dx * f.x + dy * f.y + dz * f.z) / (d || 1);
      const need = d < 0.9 ? 0.2 : 0.86 - Math.min(0.1, d * 0.03);
      if (dot < need) continue;
      if (this.collision.blocked(cam.x, cam.z, it.pos.x, it.pos.z, true)) { if (!(it.box && d < 1.8)) continue; }
      const lbl = it.label(); if (!lbl) continue;
      const score = dot * 3 - d * 0.35;
      if (score > bestScore) { bestScore = score; best = it; }
    }
    this.promptItem = best;
    ui.set({ prompt: best ? best.label() ?? '' : '' });
    if (best && input.wasPressed('interact')) best.use();
  }

  private updateLightMetric() {
    // how well-lit is the player (drives enemy sight range)
    let l = this.indoor > 0.5 ? 0.08 : 0.3;
    const p = this.p;
    for (const lamp of this.world.B.lamps) {
      if (!this.lampActive(lamp)) continue;
      const d = Math.hypot(lamp.pos.x - p.x, lamp.pos.z - p.z);
      if (d < lamp.distance * 0.9) l = Math.max(l, (1 - d / (lamp.distance * 0.9)) * lamp.level);
    }
    if (p.flashOn) l = Math.max(l, 0.8);
    p.light += (l - p.light) * 0.1;
  }

  private lampActive(l: Lamp) { return l.on && (!l.needsPower || !!this.flags['power']); }

  // ------------------------------------------------------------------ camera
  private updateCamera(dt: number, frozen: boolean) {
    const p = this.p; const cam = this.camera;
    const eyeH = p.hidden ? p.hidden.hidePos.y : (EYE - 0.62 * p.crouch);
    const bobAmt = frozen || p.hidden ? 0 : Math.min(1, p.speed / 4) * (p.crouch > 0.5 ? 0.6 : 1);
    const by = Math.sin(p.bob * 1.0) * 0.035 * bobAmt, bx = Math.cos(p.bob * 0.5) * 0.025 * bobAmt;
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.4);
    const sh = this.shakeAmt;
    cam.position.set(p.x + Math.cos(p.yaw) * bx, p.y + eyeH + by + (Math.random() - 0.5) * 0.04 * sh, p.z - Math.sin(p.yaw) * bx);
    cam.rotation.set(p.pitch + (Math.random() - 0.5) * 0.03 * sh, p.yaw + (Math.random() - 0.5) * 0.03 * sh, Math.sin(p.bob * 0.5) * 0.004 * bobAmt + (Math.random() - 0.5) * 0.04 * sh, 'YXZ');
    const fov = ui.get().settings.fov + p.fovKick * 5 - (p.hidden ? 12 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 6); cam.updateProjectionMatrix(); }
    // flashlight beam (with lag + flicker at low battery)
    const on = p.flashOn && p.battery > 0;
    let k = on ? 1 : 0;
    if (on && p.battery < 15) k *= Math.random() < 0.06 ? 0.15 : 0.55 + Math.sin(this.time * 40) * 0.1;
    this.flash.intensity += (k * 38 - this.flash.intensity) * Math.min(1, dt * 20);
    audio.setListener(cam.position.x, cam.position.y, cam.position.z, p.yaw);
  }

  // ------------------------------------------------------------------ environment: indoor blend, fog, lamps, rain
  private updateEnvironment(dt: number, _active: number) {
    const target = this.world.indoorAt(this.p.x, this.p.z);
    this.indoor += (target - this.indoor) * Math.min(1, dt * 3);
    const i = this.indoor;
    this.hemi.intensity = 1.55 * (1 - i) + (this.coldArea() ? 2.0 : 1.35) * i;
    this.fill.position.copy(this.camera.position); this.fill.position.y += 0.2;
    this.fill.color.setHex(this.coldArea() ? 0x86b3ad : 0xb8a58c);
    this.fill.intensity = (this.coldArea() ? 16 : 11) * i;
    this.moon.intensity = 1.1 * (1 - i);
    this.moon.position.set(this.p.x - 30, 50, this.p.z - 20); this.moon.target.position.set(this.p.x, 0, this.p.z);
    const fog = this.scene.fog as THREE.FogExp2;
    const base = PRESETS[this.quality].fog;
    fog.density = base * (1 - i * 0.35);
    const c = new THREE.Color().lerpColors(new THREE.Color(0x14212e), new THREE.Color(0x0c1218), i);
    fog.color.copy(c); (this.scene.background as THREE.Color).copy(c);
    audio.setIndoor(i);
    // hemisphere tint shifts toward cold green in the cellar
    this.hemi.color.setHex(this.coldArea() ? 0x7fa6a0 : 0x6f8fb8);
    // indoors the 'ground' bounce is lighter so ceilings and the undersides of furniture are not pure black
    this.hemi.groundColor.setRGB(0.05 + 0.19 * i, 0.07 + 0.2 * i, 0.06 + 0.21 * i);
  }

  private updateLamps(dt: number) {
    const t = this.time; const cam = this.camera.position;
    const lamps = this.world.B.lamps;
    for (const l of lamps) {
      const on = this.lampActive(l);
      l.level += ((on ? 1 : 0) - l.level) * Math.min(1, dt * 5);
      l.glitch = Math.max(0, l.glitch - dt);
      let m = 1;
      if (l.flicker > 0 && on) m -= l.flicker * (0.5 + 0.5 * Math.sin(t * 11 + l.pos.x) * Math.sin(t * 5.3 + l.pos.z * 1.7)) * 0.7;
      if (l.glitch > 0) m = Math.random() < 0.5 ? 0.05 : 1.0;
      (l as any)._m = m * l.level;
      for (const mat of l.mats) mat.emissiveIntensity = 2.2 * m * l.level;
    }
    // pick the closest N lit lamps for the real light pool
    const cands = lamps.filter(l => l.level > 0.02).map(l => ({ l, d: (l.pos.x - cam.x) ** 2 + (l.pos.z - cam.z) ** 2 + (l.pos.y - cam.y) ** 2 * 0.2 })).sort((a, b) => a.d - b.d).slice(0, this.pool.length);
    const want = new Set(cands.map(c => c.l));
    for (const e of this.pool) { if (e.lamp && !want.has(e.lamp)) e.lamp = null; }
    for (const c of cands) {
      if (this.pool.some(e => e.lamp === c.l)) continue;
      const free = this.pool.find(e => !e.lamp);
      if (free) { free.lamp = c.l; free.light.intensity = 0; free.light.position.copy(c.l.pos); free.light.color.setHex(c.l.color); free.light.distance = c.l.distance; }
    }
    for (const e of this.pool) {
      const target = e.lamp ? e.lamp.intensity * 4.5 * ((e.lamp as any)._m ?? 0) : 0;
      e.light.intensity += (target - e.light.intensity) * Math.min(1, dt * 10);
    }
  }

  private updateRain(dt: number) {
    if (!this.rain || !this.rainPos) return;
    const pos = this.rainPos, n = pos.length / 6; const cx = this.camera.position.x, cz = this.camera.position.z, cy = this.camera.position.y;
    const vis = 1 - this.indoor;
    (this.rain.material as THREE.LineBasicMaterial).opacity = 0.28 * vis;
    this.rain.visible = vis > 0.03;
    if (!this.rain.visible) return;
    const fall = 16 * dt;
    for (let i = 0; i < n; i++) {
      const o = i * 6;
      pos[o + 1] -= fall; pos[o + 4] -= fall; pos[o] -= 1.4 * dt; pos[o + 3] -= 1.4 * dt;
      if (pos[o + 1] < cy - 3) {
        const x = cx + (Math.random() - 0.5) * 36, z = cz + (Math.random() - 0.5) * 36, y = cy + 8 + Math.random() * 10;
        pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; pos[o + 3] = x - 0.05; pos[o + 4] = y - 0.55; pos[o + 5] = z - 0.02;
      }
      // keep box centred on the camera
      if (Math.abs(pos[o] - cx) > 19) { const dx = pos[o] > cx ? -36 : 36; pos[o] += dx; pos[o + 3] += dx; }
      if (Math.abs(pos[o + 2] - cz) > 19) { const dz = pos[o + 2] > cz ? -36 : 36; pos[o + 2] += dz; pos[o + 5] += dz; }
    }
    (this.rain.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  // ------------------------------------------------------------------ subtitles
  private updateSubtitles(dt: number) {
    if (this.subTimer > 0) { this.subTimer -= dt; if (this.subTimer <= 0 && !this.subQueue.length) ui.set({ subtitle: null }); }
    if (this.subTimer <= 0 && this.subQueue.length) {
      const l = this.subQueue.shift()!;
      this.subTimer = (l.dur ?? 3) + 0.25; this.subId++;
      ui.set({ subtitle: { speaker: l.who, text: l.text, id: this.subId } });
    }
  }

  // ------------------------------------------------------------------ debug helpers (used by the test script)
  debugTeleport(x: number, z: number, yaw = 0) { this.p.x = x; this.p.z = z; this.p.yaw = yaw; this.p.pitch = 0; }
  docTitle(id: string) { return DOCS[id]?.title; }
}

export const game = new Game();
