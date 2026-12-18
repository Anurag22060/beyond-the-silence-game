import * as THREE from 'three';
import type { Game } from './Game';
import { audio } from './audio';
import { LINES, LINES2, LINES3, LINES4, LINES5, ECHO_LINES } from './data';
import { SPEAKERS } from './facility';
import { FOREST_BOX, JEEP } from './forest';
import { ECHO_POS } from './echoes';
import { ui } from './store';
import { CELLAR_X } from './world';
import { OX } from './upper';

interface Timer { t: number; fn: () => void }
interface RandomEvt { id: string; w: number; cd: number; ok: () => boolean; run: () => void }

/**
 * The horror director: scripted story beats + a pacing-aware pool of random events.
 * Rules: never two big scares back to back, a grace window after every chase/jump scare,
 * no event repeats while on cooldown, and random events never fire during a chase or while hiding.
 */
export class Director {
  tension = 0;
  private graceUntil = 8;
  private nextRandom = 22;
  private cd: Record<string, number> = {};
  private last = '';
  private timers: Timer[] = [];
  private rockT = 0;
  private mirrorT = 0;
  private fall: { obj: THREE.Object3D; t: number; vy: number; spin: number }[] = [];
  private clockT = 0;

  constructor(private g: Game) { }

  after(sec: number, fn: () => void) { this.timers.push({ t: sec, fn }); }
  noteMajor() { this.graceUntil = this.g.time + 24; this.tension = 0.15; this.nextRandom = Math.max(this.nextRandom, 20); }

  private p() { return this.g.p; }
  private B() { return this.g.world.B; }
  private behind(dist: number, side = 0): [number, number] {
    const f = this.g.forward(); const p = this.p();
    return [p.x - f.x * dist + -f.z * side, p.z - f.z * dist + f.x * side];
  }
  private setLamp(id: string, on: boolean) { const l = this.g.lampById(id); if (l) { l.on = on; this.g.flags['lamp:' + id] = on; } }
  private glitch(id: string, secs = 1.4) { const l = this.g.lampById(id); if (l) { l.glitch = secs; audio.electrical([l.pos.x, l.pos.y, l.pos.z]); } }
  private nearestLamp(maxD: number) {
    const p = this.p(); let best: any = null, bd = maxD * maxD;
    for (const l of this.B().lamps) { if (!l.on || l.outdoor && this.g.inHouse()) continue; const d = (l.pos.x - p.x) ** 2 + (l.pos.z - p.z) ** 2; if (d < bd) { bd = d; best = l; } }
    return best;
  }

  // =====================================================================
  //  scripted events
  // =====================================================================
  private ending5(kind: string) {
    const g = this.g, f = g.flags;
    if (f['ended']) return;
    if (kind !== 'answer' && !f['sealReady']) return;
    if (kind === 'together' && !f['maraFree']) return;
    f['ended'] = true; f['chapter5Complete'] = true; f['ending5'] = kind; ui.set({ ending5: kind });
    audio.setChase(false); if (g.caretaker.active) g.caretaker.despawn();
    const L: Record<string, { who: string; text: string; dur?: number }[]> = {
      answer: [{ who: 'Elias', text: 'Eli. My name is Eli.', dur: 2.8 }, { who: 'Listener', text: '(in Elias’s voice) Eli. My name is Eli.', dur: 3.2 }],
      seal: [{ who: 'Elias', text: '(silent. He puts both hands on the console and holds.)', dur: 3.6 }, { who: 'Mara', text: '(from far above) Eli?', dur: 2.6 }],
      together: [{ who: 'Mara', text: 'Now. Go. I have the hatch.', dur: 3 }, { who: 'Elias', text: 'It is so quiet.', dur: 2.8 }],
    };
    g.say(L[kind]);
    if (kind === 'answer') { audio.garbledVoice(4, [g.p.x, 1.5, g.p.z - 6]); audio.stinger(1); g.shake(0.8); this.glitch('c5_listener', 3); } else { audio.powerOn(); audio.thump(0.7, 40); g.shake(0.5); }
    this.after(7, () => {
      g.checkpoint(); ui.set({ overlay: 'none', fade: 1, fadeSlow: true }); audio.stinger(0.9);
      window.setTimeout(() => { audio.setSilence(true); ui.set({ overlay: 'chapterEnd' }); document.exitPointerLock?.(); }, 3200);
    });
  }

  handle(name: string, ...a: any[]) {
    const g = this.g, B = this.B(), f = g.flags;
    if (name.startsWith('ending:')) { this.ending5(name.slice(7)); return; }
    switch (name) {
      case 'start5': {
        const lc = this.lilyChoice(); f['lily'] = lc; g.say(LINES5.start); if (lc !== 'none') this.after(8, () => g.say(LINES5.lily[lc as 'take' | 'refuse'])); g.checkpoint(); this.after(1.3, () => audio.thump(0.4, 36));
        this.after(10, () => g.toast('The Hollow hears everything. Crouch (C) and stay still when it is near.'));
        break;
      }
      case 'socket': {
        if (f['sealReady']) break;
        if (!g.has('sealCore')) { g.toast('An empty socket. A cradle for something blue.'); break; }
        g.take('sealCore'); f['sealReady'] = true; g.say(LINES5.socket); audio.powerOn(); g.shake(0.4); g.checkpoint();
        break;
      }
      case 'freeMara': {
        if (f['maraFree']) break; f['maraFree'] = true; g.say(LINES5.free); audio.metalDoor([g.p.x, 1.2, g.p.z]); g.noise(g.p.x, g.p.z, 18); g.checkpoint();
        if (g.has('sealCore') || f['sealReady']) g.setObjective(2);
        break;
      }
      case 'maraLocked': g.say(LINES5.maraLocked); break;
      case 'start4': {
        g.say(LINES4.start); g.checkpoint(); this.after(1.5, () => audio.thump(0.4, 40));
        this.after(9, () => g.toast('Glowing points are memories. Stand close and listen. The house reacts.'));
        break;
      }
      case 'echo': {
        const n = a[0] as number; if (f['echo' + n]) break; f['echo' + n] = true;
        const lines = ECHO_LINES[n]; const total = lines.reduce((s, l) => s + (l.dur ?? 3) + 0.25, 0);
        g.say(lines); audio.garbledVoice(Math.min(6, total), [g.p.x, 1.5, g.p.z]); audio.electrical([g.p.x, 2, g.p.z]); g.shake(0.25); this.glitch('echo' + n, 2);
        if (n === 1) g.child.show(ECHO_POS[1].x + 1.6, ECHO_POS[1].z, 'stand', { life: 7, hum: true });
        this.noteMajor();
        const count = [1, 2, 3, 4].filter(i => f['echo' + i]).length;
        this.after(total, () => {
          if (count >= 4) { f['echoesDone'] = true; g.setObjective(2); g.say(LINES4.all); audio.thump(0.6, 44); }
          else g.toast('Memory ' + count + ' of 4');
          g.checkpoint();
        });
        if (g.caretaker.active) { if (g.caretaker.state !== 'chase') g.caretaker.hearNoise(g.p.x, g.p.z, 34); }
        else this.after(6, () => this.spawnCaretaker(true));
        break;
      }
      case 'start3': {
        g.say(LINES3.start); g.checkpoint();
        this.after(1.2, () => audio.thump(0.4, 38));
        this.after(10, () => g.toast('Face a Watcher to freeze it. Your flashlight (F) drives it off.'));
        break;
      }
      case 'jeepMissing': {
        const m = a[0] as string[]; const names: Record<string, string> = { fuelCan: 'fuel', jeepBattery: 'a battery', jeepKey: 'the key' };
        g.toast('The jeep still needs: ' + m.map(i => names[i]).join(', ') + '.');
        break;
      }
      case 'jeepStart': {
        if (f['driving']) break; f['driving'] = true;
        g.take('fuelCan'); g.take('jeepBattery'); g.take('jeepKey');
        if (g.watcher.active) g.watcher.vanish('gone', true);
        g.teleport(499.0, -141.6, 0, 800);
        this.after(0.9, () => { f['pin'] = true; });
        this.after(1.2, () => { g.say(LINES3.crank); audio.rattle([JEEP.x, 1, JEEP.z]); g.shake(0.3); });
        this.after(3.2, () => { audio.rattle([JEEP.x, 1, JEEP.z]); audio.electrical([JEEP.x, 1, JEEP.z]); g.shake(0.35); });
        this.after(5.0, () => { audio.thump(0.9, 40); audio.powerOn(); audio.stinger(0.6); g.shake(0.6); });
        this.after(6.5, () => { const p = g.p; g.watcher.yawFixed = null; g.watcher.show(p.x + 2, p.z - 13, 'stand', 6); audio.whisper([p.x, 1.5, p.z - 13], 0.2); });
        this.after(8.0, () => { g.say(LINES3.mara); const p = g.p; g.watcher.show(p.x - 7, p.z - 11, 'stand', 5); });
        this.after(10.5, () => { const p = g.p; g.watcher.show(p.x + 6, p.z - 9, 'stand', 4); audio.thump(0.5, 44); });
        this.after(13, () => {
          f['pin'] = false; f['chapter3Complete'] = true; g.checkpoint(); f['pin'] = true;
          ui.set({ overlay: 'none', fade: 1, fadeSlow: true }); audio.stinger(0.9);
          window.setTimeout(() => { audio.setSilence(true); f['pin'] = false; ui.set({ overlay: 'chapterEnd' }); document.exitPointerLock?.(); }, 3200);
        });
        break;
      }
      case 'start2': {
        g.say(LINES2.start); g.checkpoint();
        this.after(1.2, () => audio.thump(0.5, 40));
        this.after(9, () => g.toast('Crouch (C) to move quietly. Sprinting and relays are loud.'));
        break;
      }
      case 'relay': {
        const n = ['relay1', 'relay2', 'relay3'].filter(k => f[k]).length;
        g.say(LINES2.relay(n)); this.noteMajor(); g.shake(0.3);
        if (n >= 3) {
          f['liftPowered'] = true; g.setObjective(2); g.checkpoint(); audio.powerOn();
          this.glitch('f_g_red', 3); this.glitch('f_g_red2', 3);
        } else { g.toast('Relay ' + n + ' of 3 restored.'); g.checkpoint(); }
        if (g.caretaker.active && g.caretaker.state !== 'chase') g.caretaker.hearNoise(g.p.x, g.p.z, 40);
        break;
      }
      case 'cast': {
        const which = a[0] as 'dec' | 'rec' | 'gal'; const sp = SPEAKERS[which];
        f['castCool'] = g.time + 25; audio.garbledVoice(3.2, [sp.x, 2.2, sp.z]); audio.electrical([sp.x, 2.3, sp.z]);
        g.toast('Tone broadcast. Something stirs.');
        this.after(0.8, () => { if (g.caretaker.active && g.caretaker.state !== 'chase') { g.caretaker.hearNoise(sp.x, sp.z, 90); } });
        break;
      }
      case 'liftCall': {
        if (f['lift']) break; f['lift'] = true;
        audio.setChase(false); if (g.caretaker.active) g.caretaker.despawn();
        audio.metalDoor([300, 1.2, -83]); g.say(LINES2.lift); g.checkpoint();
        this.after(7, () => {
          f['chapter2Complete'] = true; g.checkpoint();
          ui.set({ overlay: 'none', fade: 1, fadeSlow: true }); audio.thump(0.8, 36); audio.stinger(0.9);
          window.setTimeout(() => { audio.setSilence(true); ui.set({ overlay: 'chapterEnd' }); document.exitPointerLock?.(); }, 3200);
        });
        break;
      }
      case 'start': {
        g.say(LINES.intro);
        this.after(9.5, () => {
          audio.phoneRing([g.p.x, 1.1, g.p.z]);
          this.after(4.2, () => {
            audio.stopPhone(); audio.garbledVoice(5.2); g.say(LINES.phone);
            this.after(7, () => { g.toast('Follow the road north'); });
          });
        });
        break;
      }
      case 'resume': {
        if (f['houseEntered'] && !f['tapePlayed']) this.after(25, () => this.spawnCaretaker(true));
        if (f['lamp:upper_front']) this.setLamp('upper_front', true);
        if (f['chapter'] === 5 && f['caretakerSpawned'] && !f['ended']) this.after(12, () => this.spawnCaretaker(true));
        if (f['chapter'] === 2 && f['caretakerSpawned'] && !f['lift']) this.after(12, () => this.spawnCaretaker(true));
        break;
      }
      case 'pickup': {
        const [item, id] = a as [string, string];
        if (item === 'flashlight') {
          g.p.hasFlashlight = true; ui.set({ hasFlashlight: true });
          g.toast('Flashlight acquired.  [F] toggle   [R] swap battery'); g.say(LINES.gotFlash); this.after(1, () => g.checkpoint());
        } else if (item === 'gateKey') {
          g.say(LINES.gateKey); f['stalkArmed'] = true; g.checkpoint();
          this.after(2.5, () => audio.whisper([g.p.x, 1.4, g.p.z + 2], 0.12));
        } else if (item === 'studyKey') g.toast('A moon sticker on the bow. A child’s room?');
        else if (item === 'maraRing') { g.toast('Mara’s ring. She was here. She stood at this shelter.'); audio.whisper([g.p.x, 1.4, g.p.z + 1.5], 0.14); g.checkpoint(); }
        else if (item === 'upperKey') { g.toast('“SERVANTS.” The back stairs, behind the kitchen.'); g.checkpoint(); }
        else if (item === 'masterKey') { g.toast('A small silver key. Which door in this house is for a lady?'); g.checkpoint(); }
        else if (item === 'fuse') { g.toast('A heavy ceramic fuse.'); g.checkpoint(); }
        else if (item === 'fuelCan' || item === 'jeepBattery' || item === 'jeepKey') {
          const n = ['fuelCan', 'jeepBattery', 'jeepKey'].filter(i => g.has(i)).length; g.say(LINES3.part(n));
          if (n >= 3) g.setObjective(2); g.checkpoint();
        }
        else if (item === 'cellKey' || item === 'sealCore') {
          if (item === 'sealCore') g.say(LINES5.part); else g.toast('C-7. Mara’s cell.');
          if (g.has('cellKey') && g.has('sealCore')) g.setObjective(2); g.checkpoint();
        }
        else if (item === 'photoA' || item === 'photoB') g.toast('Half a photograph. Its other half must be somewhere.');
        void id; break;
      }
      case 'poster': f['posterSeen'] = true; break;
      case 'zone': this.zone(a[0]); break;
      case 'locked': {
        const id = a[0] as string;
        if (id === 'gate') { if (!g.has('gateKey')) g.say(LINES.gateLocked); }
        else if (id === 'nursery') g.say(LINES.needNurseryKey);
        else if (id === 'cellar') g.toast('The cellar key must be somewhere in this house.');
        else if (id === 'backstair') g.toast('Locked. A servants’ key — the kitchen, maybe?');
        else if (id === 'u_ines') g.toast('Locked. A small silver keyhole, made for a lady’s hand.');
        else if (this.ready('lockedline', 8)) g.say(LINES.lockedGeneric);
        break;
      }
      case 'unlock': {
        const id = a[0] as string;
        if (id === 'backstair') { g.toast('The back stairs creak under a weight that is not yours.'); audio.whisper([10.2, 1.5, -59.3], 0.12); g.checkpoint(); }
        if (id === 'u_ines') { g.toast('The door was locked from the inside, once.'); }
        if (id === 'cellar') { g.say(LINES.cellarOpen); g.setObjective(5); g.checkpoint(); audio.whisper([0, 1.5, -71], 0.15); }
        break;
      }
      case 'gateOpen': {
        g.watcher.vanish('gate'); g.say(LINES.gateOpen); g.setObjective(2); g.checkpoint();
        this.after(2.5, () => { this.setLamp('upper_front', true); });
        break;
      }
      case 'painting': audio.whisper([-13, 1.5, -45], 0.12); break;
      case 'clock': g.toast('3:47. The hands are stopped.'); break;
      case 'answerPhone': {
        audio.stopPhone(); f['phoneRinging'] = false; f['phoneAnswered'] = true;
        audio.garbledVoice(7, [this.B().named.phonePos.x, 1, this.B().named.phonePos.z]);
        g.say(LINES.phoneAnswer); g.checkpoint();
        this.after(10, () => g.toast('“Where only family would look.”'));
        break;
      }
      case 'toychest': {
        // jump scare: Lily's face, right in front of you
        const fw = g.forward(), p = g.p;
        g.child.show(p.x + fw.x * 1.4, p.z + fw.z * 1.4, 'scare', { life: 0.85, instant: true });
        audio.stinger(1); g.shake(0.9); audio.giggle([p.x + fw.x, 1, p.z + fw.z]);
        this.glitch('nursery_light', 2); this.noteMajor();
        this.after(1.2, () => { audio.setSilence(true); this.after(3, () => audio.setSilence(false)); });
        break;
      }
      case 'safeOpen': {
        if (!g.give('cellarKey')) { g.inv.shift(); g.give('cellarKey'); }
        g.readDoc('safe'); g.say(LINES.safeOpen); g.setObjective(4); g.checkpoint();
        // the fake safe moment: sudden silence, then the house reacts
        this.after(0.5, () => audio.setSilence(true));
        this.after(8, () => audio.setSilence(false));
        this.after(10, () => {
          const d = g.doorById('living'); d?.set(false, false, true); this.glitch('fireplace', 2.2); g.shake(0.5);
          audio.thump(0.9, 45);
        });
        this.after(12.5, () => {
          if (!g.caretaker.active) this.spawnCaretaker(false, 'dining');
          g.caretaker.alertTo(g.p.x, g.p.z); f['ambush'] = true;
        });
        break;
      }
      case 'descend': g.teleport(CELLAR_X + 20, 4.6, 0, 1000); this.after(0.7, () => audio.thump(0.5, 40)); break;
      case 'ascendUp': g.teleport(OX, -66.4, Math.PI, 900); this.after(1.0, () => { audio.thump(0.4, 44); }); break;
      case 'descendUp': g.teleport(10.2, -59.3, Math.PI, 900); break;
      case 'fuseTaken': {
        // the upper floor reacts: lights die, a door slams, and something climbs the back stairs
        this.noteMajor(); g.shake(0.5); audio.thump(0.9, 40);
        for (const l of ['u_hall1', 'u_hall2', 'u_ines_lamp', 'u_stair_bulb']) this.glitch(l, 3);
        this.after(1.2, () => { const d = g.doorById('u_ines'); d?.set(false, false, true); });
        this.after(2.6, () => g.say([{ who: 'Elias', text: 'Below me. The back stairs. Someone is coming up—', dur: 3.6 }]));
        this.after(3.5, () => {
          if (!g.caretaker.active) g.caretaker.spawn('kStairIn');
          g.caretaker.alertTo(OX, -64);
        });
        break;
      }
      case 'ascend': g.teleport(0, -67.4, Math.PI, 900); break;
      case 'power': {
        // the cellar actually lights up, in a staggered, uneasy sequence
        this.B().lamps.filter(l => l.needsPower).forEach((l, k) => this.after(0.3 + k * 0.45, () => { this.setLamp(l.id, true); l.glitch = 0.5; }));
        g.say(LINES.power); g.setObjective(6); g.checkpoint(); g.shake(0.35);
        this.after(7, () => {
          const door = g.doorById('cellar'); void door;
          audio.doorThud([CELLAR_X + 20, 2, 9], true); g.shake(0.4);
          if (!g.caretaker.active) { g.caretaker.spawn('stairTop'); }
          g.caretaker.alertTo(CELLAR_X + 20, -14);
        });
        break;
      }
      case 'steelOpen': {
        if (f['chapter'] !== 4) g.setObjective(7); g.checkpoint();
        if (g.caretaker.active && g.caretaker.state !== 'chase') g.caretaker.alertTo(g.p.x, g.p.z);
        break;
      }
      case 'hatch': {
        if (f['chapter'] === 4) {
          if (!f['echoesDone']) { g.say(LINES4.notYet); audio.thump(0.4, 50); break; }
          if (f['hatchOpen']) break; f['hatchOpen'] = true; g.say(LINES4.hatch);
          audio.setChase(false); if (g.caretaker.active) g.caretaker.despawn();
          this.after(1, () => audio.thump(0.6, 46)); this.after(2.4, () => audio.thump(0.7, 42)); this.after(3.8, () => { audio.metalDoor([g.p.x, 1.2, g.p.z - 2]); g.shake(0.7); });
          this.after(6.5, () => {
            f['chapter4Complete'] = true; g.checkpoint();
            ui.set({ overlay: 'none', fade: 1, fadeSlow: true }); audio.stinger(0.9);
            window.setTimeout(() => { audio.setSilence(true); ui.set({ overlay: 'chapterEnd' }); document.exitPointerLock?.(); }, 3200);
          });
          break;
        }
        g.say([{ who: 'Elias', text: 'Something knocks back. Three times. Slowly.', dur: 4 }]); audio.thump(0.5, 50); this.after(1.2, () => audio.thump(0.55, 46)); this.after(2.6, () => audio.thump(0.6, 42)); break; }
      case 'tape': {
        audio.garbledVoice(4); g.readDoc('tape');
        break;
      }
      case 'docClosed': { if (a[0] === 'tape' && !f['finale']) this.finale(); break; }
      case 'choice': this.ending(a[1] as string); break;
      case 'hide': break;
    }
  }

  private ready(id: string, cd: number): boolean {
    const t = this.g.time; if ((this.cd[id] ?? -1e9) > t) return false; this.cd[id] = t + cd; return true;
  }

  spawnCaretaker(far = false, node?: string) {
    const g = this.g; if (g.caretaker.active || g.flags['chapter'] === 3) return;
    let id = node ?? 'kitchen';
    if (g.flags['chapter'] === 2 || g.flags['chapter'] === 5) {
      const hi = g.flags['chapter'] === 5;
      const cands = g.nav.nodes.filter(n => n.area === 'facility' && (hi ? n.x >= 640 : n.x < 440) && Math.hypot(n.x - g.p.x, n.z - g.p.z) > 22);
      id = cands.length ? cands[Math.floor(Math.random() * cands.length)].id : g.flags['chapter'] === 5 ? 'c5_p8' : 'f_gal4';
    } else if (far) {
      const p = g.p; const cands = g.nav.nodes.filter(n => n.area === 'house' && !n.id.startsWith('d') && Math.hypot(n.x - p.x, n.z - p.z) > 16);
      if (cands.length) id = cands[Math.floor(Math.random() * cands.length)].id;
    }
    g.caretaker.spawn(id); g.flags['caretakerSpawned'] = true;
    audio.thump(0.6, 42);
  }

  private fwT = 22; private fwN = 0;
  /** Chapter 3: Watchers close in on the player, more often as the parts are collected. */
  private forestWatch(dt: number) {
    const g = this.g, p = g.p, f = g.flags;
    if (g.watcher.active || g.time < this.graceUntil || !g.inForest()) return;
    this.fwT -= dt; if (this.fwT > 0) return;
    const parts = ['fuelCan', 'jeepBattery', 'jeepKey'].filter(i => g.has(i)).length;
    this.fwT = Math.max(16, 36 - parts * 6) + Math.random() * 14;
    const fw = g.forward(); const a = (Math.random() - 0.5) * 1.6;
    const c = Math.cos(a), s = Math.sin(a); const d = this.fwN === 0 ? 20 : 17 + Math.random() * 6;
    let x = p.x + (fw.x * c - fw.z * s) * d, z = p.z + (fw.x * s + fw.z * c) * d;
    const F = FOREST_BOX; x = Math.max(F.minX + 3, Math.min(F.maxX - 3, x)); z = Math.max(F.minZ + 3, Math.min(F.maxZ - 3, z));
    if (Math.hypot(x - p.x, z - p.z) < 11) return;
    const stalk = this.fwN > 0 && Math.random() < 0.65; g.watcher.yawFixed = null;
    g.watcher.show(x, z, stalk ? 'stalk' : 'stand', stalk ? 60 : 16);
    audio.whisper([x, 1.5, z], 0.2);
    if (this.fwN === 0) g.say(LINES3.firstWatcher);
    this.fwN++; void f;
  }

  private zone(id: string) {
    const g = this.g, f = g.flags, p = g.p, B = this.B();
    if (f['chapter'] === 4) {
      if (id === 'houseEnter') {
        if (f['houseEntered']) return; f['houseEntered'] = true; g.setObjective(1); g.say(LINES4.enter); g.checkpoint(); g.shake(0.4);
        this.after(0.7, () => { const d = g.doorById('front'); d?.set(false, false, true); this.glitch('hall_lamp', 1.6); });
        this.after(60, () => this.spawnCaretaker(false, 'kitchen')); this.after(8, () => this.stepsOverhead(4));
      }
      return;
    }
    switch (id) {
      case 'cHub': if (!f['hubSeen']) { f['hubSeen'] = true; g.say(LINES5.hub); g.setObjective(1); g.checkpoint(); this.after(14, () => this.spawnCaretaker(true)); } break;
      case 'cCells': g.say(LINES5.cells); break;
      case 'cCon': g.say(LINES5.con); break;
      case 'cPit': if (!f['pitSeen']) { f['pitSeen'] = true; g.say(LINES5.pit); if (f['lily'] === 'take' || f['lily'] === 'refuse') this.after(7, () => g.say(LINES5.pitLily[f['lily'] as 'take' | 'refuse'])); audio.garbledVoice(3.5, [700, 1.5, -94]); g.shake(0.4); g.setObjective(2); g.checkpoint(); } break;
      case 'forGo': f['forGo'] = true; g.say(LINES3.go); g.setObjective(1); g.checkpoint(); break;
      case 'forHut': g.say(LINES3.hut); break;
      case 'forCamp': g.say(LINES3.camp); break;
      case 'forLean': g.say(LINES3.lean); break;
      case 'forJeep': g.say(LINES3.jeep); break;
      case 'fHub': {
        g.say(LINES2.hub); g.setObjective(1); g.checkpoint(); this.glitch('f_h1', 1.8);
        this.after(14, () => { if (!g.caretaker.active) { g.caretaker.spawn('f_gal4'); f['caretakerSpawned'] = true; audio.thump(0.5, 38); } });
        break;
      }
      case 'fDecon': g.say(LINES2.decon); break;
      case 'fRecords': g.say(LINES2.records); this.glitch('f_r1', 1.6); break;
      case 'fControl': g.say(LINES2.control); break;
      case 'fGallery': g.say(LINES2.gallery); this.glitch('f_g_red', 2); audio.drip([300, 2.5, -70]); break;
      case 'busShelter': { audio.whisper([p.x + 2, 1.4, p.z], 0.1); break; }
      case 'bridge': {
        this.glitch('bridge_lamp', 2.0); audio.drip([p.x, 0.5, p.z + 3]);
        this.after(2.5, () => { g.watcher.yawFixed = null; g.watcher.show(p.x + 14, p.z - 3, 'stand', 14); audio.whisper([p.x + 12, 1.5, p.z - 3], 0.16); });
        break;
      }
      case 'storeIn': { audio.thump(0.4, 46); this.glitch('store_lamp', 1.4); break; }
      case 'wrenIn': { g.say([{ who: 'Elias', text: 'A small, tidy room. Someone who lived alone — and listened for a living.', dur: 4.4 }]); break; }
      case 'campIn': {
        f['campSeen'] = true; g.checkpoint();
        g.say([{ who: 'Elias', text: 'Her coat. Her tin cups. She lived here. Weeks, not days.', dur: 3.8 }, { who: 'Elias', text: 'Mara… what were you waiting for?', dur: 3 }]);
        break;
      }
      case 'churchIn': {
        audio.setSilence(true); this.after(3, () => audio.setSilence(false));
        this.after(3.4, () => { audio.thump(0.7, 58); this.after(0.6, () => audio.thump(0.6, 52)); });
        g.child.show(p.x + 7, -6, 'stand', { life: 6, hum: true });
        break;
      }
      case 'graveyard': {
        this.glitch('grave_lantern', 2.4); audio.whisper([p.x + 2, 1.2, p.z + 2], 0.18);
        this.after(3, () => { g.watcher.yawFixed = null; g.watcher.show(78.4, 25.5, 'stand', 16); });
        break;
      }
      case 'upLanding': {
        this.glitch('u_hall1', 1.8); audio.drip([OX, 2, -50]);
        this.after(2.2, () => { g.watcher.yawFixed = null; g.watcher.show(OX, -44, 'stand', 14); audio.whisper([OX, 1.5, -46], 0.16); });
        break;
      }
      case 'upLib': {
        this.glitch('u_lib_lamp', 1.5); audio.fall([OX - 12, 0.5, -45]);
        break;
      }
      case 'upPlay': {
        if (g.has('masterKey')) break;
        g.child.show(OX - 5.5, -66, 'point', { life: 9, pointToX: OX - 11.2, pointToZ: -68.5, hum: true });
        break;
      }
      case 'upInes': { audio.whisper([OX + 8, 1.4, -66], 0.14); break; }
      case 'roadMid': {
        g.watcher.show(0, 4, 'stand', 30); this.glitch('street1', 1.6); audio.thump(0.3, 50);
        break;
      }
      case 'village': {
        g.say(LINES.village); f['villageReached'] = true; g.setObjective(1); g.checkpoint();
        break;
      }
      case 'well': {
        const rp = B.named.radioPos as THREE.Vector3;
        if (audio.ready) { audio.radioStatic([rp.x, rp.y, rp.z], 8); }
        this.after(1.5, () => { audio.garbledVoice(3.5, [rp.x, rp.y, rp.z]); g.say([{ who: 'Radio', text: '…Eli… the house… don’t answer it…', dur: 4 }]); });
        const h = B.named['husk1'];
        if (h) {
          const sx = h.x + Math.sin(h.rotY) * (h.d / 2 + 1.5), sz = h.z + Math.cos(h.rotY) * (h.d / 2 + 1.5);
          this.after(4, () => { h.lamp.on = true; this.after(7, () => { h.lamp.on = false; }); g.child.show(sx, sz, 'stand', { life: 7, hum: true }); });
        }
        break;
      }
      case 'gateArea': {
        if (f['stalkArmed'] && !f['gate_open']) {
          g.watcher.show(0, -4, 'stalk', 80); g.say(LINES.stalk); this.glitch('gate_lamp', 1);
        } else if (!f['gate_open'] && !g.has('gateKey')) g.say(LINES.gateLocked);
        break;
      }
      case 'yard': {
        g.child.show(-22, -37, 'run', { toX: 22, toZ: -33, life: 9 });
        audio.giggle([-12, 1, -36]);
        break;
      }
      case 'houseEnter': {
        f['houseEntered'] = true;
        this.after(0.7, () => { const d = g.doorById('front'); d?.set(false, false, true); g.shake(0.6); this.glitch('hall_lamp', 1.6); this.glitch('porch', 1.2); });
        this.after(1.6, () => g.say(LINES.houseEnter));
        g.setObjective(3); g.checkpoint();
        const st = B.named.statue as THREE.Object3D | undefined; if (st) st.rotation.y = Math.atan2(0 - st.position.x, -40 - st.position.z);
        this.after(8, () => this.stepsOverhead(4));
        this.after(90, () => this.spawnCaretaker(false, 'kitchen'));
        break;
      }
      case 'mirror': {
        if (f['mirrorDone'] || !g.inHouse()) break;
        const m = B.named.mirror.pos as THREE.Vector3;
        const d = Math.hypot(p.x - m.x, p.z - m.z);
        if (d < 3.2 && g.inView(m.x, m.z, 0.8)) {
          f['mirrorDone'] = true;
          this.after(0.6, () => { this.mirrorT = 2.4; audio.whisper([m.x + 0.5, 1.6, m.z], 0.2); audio.thump(0.3, 60); });
          this.after(3.4, () => g.say(LINES.mirror));
        }
        break;
      }
      case 'study': {
        this.after(1.8, () => {
          if (f['phoneAnswered']) return;
          f['phoneRinging'] = true; const pp = B.named.phonePos as THREE.Vector3;
          audio.phoneRing([pp.x, pp.y, pp.z]); g.say(LINES.phoneRing);
          if (g.caretaker.active) g.caretaker.hearNoise(pp.x, pp.z, 40);
          this.after(16, () => { if (f['phoneRinging']) { f['phoneRinging'] = false; audio.stopPhone(); } });
        });
        break;
      }
      case 'nursery': {
        this.after(1.2, () => {
          this.glitch('nursery_light', 1.8); this.rockT = 9;
          const mp = B.named.musicBoxPos as THREE.Vector3; audio.musicBox([mp.x, mp.y, mp.z], 12, 0.4, 0.12);
        });
        this.after(3.5, () => { g.child.show(-4.4, -62.6, 'stand', { life: 8 }); g.say(LINES.child1); audio.giggle([-4.4, 1, -62.6]); });
        break;
      }
      case 'dining': {
        this.after(3, () => {
          const pl = B.named.plates as THREE.Object3D; if (!pl) return;
          this.fall.push({ obj: pl, t: 0, vy: 0, spin: 1.2 }); audio.fall([5, 0.9, -49.7]);
          g.noise(5, -49.7, 16);
        });
        break;
      }
      case 'living': {
        this.after(5, () => {
          if (g.p.x > -14 && g.p.x < -3 && g.p.z > -50 && g.p.z < -40 && !g.watcher.active) {
            const sp = B.named.windowSpots[0]; g.watcher.yawFixed = sp.yaw; g.watcher.show(sp.out.x, sp.out.z, 'window', 20);
          }
        });
        break;
      }
      case 'cellarEnter': {
        g.checkpoint();
        this.after(1.5, () => g.say([{ who: 'Elias', text: 'The air hums. Like something breathing through the walls.', dur: 4.2 }]));
        this.after(5, () => { g.watcher.yawFixed = null; g.watcher.show(CELLAR_X + 20, -17, 'stand', 20); audio.whisper([CELLAR_X + 20, 1.5, -15], 0.18); });
        break;
      }
      case 'cellarCorridor': {
        this.glitch('c_emergency', 2.2); audio.drip([CELLAR_X + 19, 2, -10]);
        break;
      }
      case 'breakerRoom': {
        if (g.has('fuse') || f['power']) break;
        g.child.show(CELLAR_X + 20, -26.5, 'point', { life: 9, pointToX: CELLAR_X - 6, pointToZ: -26, hum: true });
        break;
      }
    }
  }

  private stepsOverhead(n: number) {
    const g = this.g;
    for (let i = 0; i < n; i++) this.after(i * 0.62, () => audio.footstep('wood', 0.5, [g.p.x - 4 + i * 2, 4.8, g.p.z - 6], true));
  }

  private finale() {
    const g = this.g; g.flags['finale'] = true;
    audio.setChase(false);
    if (g.caretaker.active) { audio.growl([g.caretaker.pos.x, 1.2, g.caretaker.pos.z], 0.8); g.caretaker.despawn(); }
    this.glitch('c_r2', 3); audio.stinger(0.6);
    g.child.show(CELLAR_X + 20, -44.3, 'stay', { instant: false, life: 999 });
    this.after(2.2, () => g.say(LINES.lilyEnd));
    this.after(10, () => { ui.set({ overlay: 'choice', choiceId: 'lily' }); (window as any).__game?.canvas; document.exitPointerLock?.(); });
  }

  lilyChoice(): string {
    try { const v = localStorage.getItem('bts.lily.v1'); return v === 'take' || v === 'refuse' ? v : 'none'; } catch { return 'none'; }
  }

  private ending(opt: string) {
    const g = this.g;
    g.flags['endingHand'] = opt === 'take'; g.flags['chapter1Complete'] = true; ui.set({ endingFlag: opt });
    try { localStorage.setItem('bts.lily.v1', opt); } catch { /* ignore */ }
    g.checkpoint();
    ui.set({ overlay: 'none', fade: 1, fadeSlow: true });
    audio.thump(0.8, 38); audio.stinger(0.9);
    window.setTimeout(() => { audio.setSilence(true); ui.set({ overlay: 'chapterEnd' }); document.exitPointerLock?.(); }, 3600);
  }

  // =====================================================================
  //  per-frame: animations + random event scheduling
  // =====================================================================
  update(dt: number) {
    const g = this.g;
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); } }
    // rocking chair
    const rk = this.B().named.rocker as THREE.Object3D | undefined;
    if (rk) { if (this.rockT > 0) { this.rockT -= dt; rk.rotation.x = Math.sin(g.time * 2.2) * 0.2 * Math.min(1, this.rockT); } else rk.rotation.x *= 0.95; }
    // mirror figure envelope
    const mir = this.B().named.mirror;
    if (mir) {
      if (this.mirrorT > 0) { this.mirrorT -= dt; const e = Math.sin(Math.min(1, (2.4 - this.mirrorT) / 0.4) * Math.PI * 0.5) * Math.min(1, this.mirrorT / 0.4); mir.mat.opacity = Math.max(0, e) * 0.92; }
      else mir.mat.opacity = 0;
    }
    // falling props
    for (const f of this.fall) {
      if (f.obj.position.y > 0.05) { f.vy -= 9.8 * dt; f.obj.position.y += f.vy * dt; f.obj.rotation.x += f.spin * dt * 2; f.obj.position.z += dt * 0.6; if (f.obj.position.y <= 0.05) { f.obj.position.y = 0.05; audio.fall([f.obj.position.x, 0.1, f.obj.position.z]); } }
    }
    if (g.flags['chapter'] === 3 && g.flags['forGo'] && !g.flags['driving']) this.forestWatch(dt);
    // random event scheduling
    if (g.p.hidden && g.caretaker.state !== 'search' && g.time - 0 < 0) return;
    this.tension = Math.min(1, this.tension + dt / 120);
    if (g.time < this.graceUntil) return;
    if (g.caretaker.state === 'chase' || g.caretaker.state === 'attack' || g.watcher.mode === 'stalk' && g.watcher.active) return;
    this.nextRandom -= dt;
    if (this.nextRandom <= 0) { this.runRandom(); this.nextRandom = 13 + Math.random() * 20 - this.tension * 6; }
  }

  private pool(): RandomEvt[] {
    const g = this.g, p = g.p, B = this.B(), f = g.flags;
    const inH = g.inHouse(), inF = g.inFacility(), inC = g.inCellar() || inF, out = !inH && !inC;
    const t = g.time;
    return [
      {
        id: 'stepsBehind', w: 3, cd: 55, ok: () => t > 25 && !p.hidden, run: () => {
          const n = 5; for (let i = 0; i < n; i++) this.after(i * 0.58, () => { const [x, z] = this.behind(7 - i * 0.9, (i % 2 ? 0.3 : -0.3)); audio.footstep(out ? 'dirt' : inC ? 'tile' : 'wood', 0.6, [x, 0.1, z], false); });
        },
      },
      { id: 'listenerVoice', w: 3, cd: 50, ok: () => f['chapter'] === 5 && inF && t > 20 && !f['ended'], run: () => { g.say(LINES5.voice); audio.garbledVoice(2.5, [p.x + 3, 1.5, p.z - 8]); } },
      { id: 'whisper', w: 3, cd: 40, ok: () => t > 20, run: () => { const [x, z] = this.behind(3.5, 1.2); audio.whisper([x, 1.5, z], 0.2); } },
      { id: 'lampGlitch', w: 3, cd: 30, ok: () => !!this.nearestLamp(14) && (inH || inC || p.z < 40), run: () => { const l = this.nearestLamp(14); if (l) this.glitch(l.id, 1.4); } },
      {
        id: 'doorCreak', w: 2.5, cd: 50, ok: () => inH, run: () => {
          const ds = B.doors.filter(d => !d.open && !d.locked && d.id !== 'front' && d.id !== 'cellar' && Math.hypot(d.pos.x - p.x, d.pos.z - p.z) > 5 && Math.hypot(d.pos.x - p.x, d.pos.z - p.z) < 20 && !g.inView(d.pos.x, d.pos.z, 0.5));
          const d = ds[Math.floor(Math.random() * ds.length)]; if (d) { d.set(true, false); }
        },
      },
      { id: 'giggle', w: 2, cd: 70, ok: () => t > 60 && (inH || out), run: () => { const [x, z] = this.behind(-7, 3); audio.giggle([x, 1, z]); } },
      { id: 'overhead', w: 2, cd: 60, ok: () => inH, run: () => this.stepsOverhead(5) },
      {
        id: 'watcherFar', w: 2, cd: 130, ok: () => out && !!f['villageReached'] && !g.watcher.active, run: () => {
          const fw = g.forward(); const a = (Math.random() - 0.5) * 0.9; const c = Math.cos(a), s = Math.sin(a);
          const dx = fw.x * c - fw.z * s, dz = fw.x * s + fw.z * c; const x = p.x + dx * 27, z = p.z + dz * 27;
          if (x > -70 && x < 106 && z > -78 && z < 66 && !(x > 33 && x < 47)) g.watcher.show(x, z, 'stand', 20);
        },
      },
      {
        id: 'watcherWindow', w: 2.5, cd: 150, ok: () => inH && !g.watcher.active && !!f['caretakerSpawned'], run: () => {
          const sps = B.named.windowSpots as any[];
          const c = sps.filter(sp => { const d = Math.hypot(sp.in.x - p.x, sp.in.z - p.z); return d > 3 && d < 11 && g.inView(sp.out.x, sp.out.z, 0.55); });
          const sp = c[Math.floor(Math.random() * c.length)];
          if (sp) { g.watcher.yawFixed = sp.yaw; g.watcher.show(sp.out.x, sp.out.z, 'window', 14); }
        },
      },
      {
        id: 'childGlimpse', w: 2, cd: 140, ok: () => inH && !g.child.active && f['caretakerSpawned'], run: () => {
          const fw = g.forward(); const x = p.x + fw.x * 11, z = p.z + fw.z * 11;
          if (!g.collision.blocked(p.x, p.z, x, z, true) && g.inHouse()) { g.child.show(x, z, 'stand', { life: 6, hum: Math.random() < 0.5 }); }
        },
      },
      {
        id: 'distantThump', w: 2, cd: 80, ok: () => (inH || inC) && t > 60, run: () => {
          const x = p.x + (Math.random() - 0.5) * 24, z = p.z + (Math.random() - 0.5) * 24; audio.fall([x, 0.5, z]); if (!inF) g.noise(x, z, 18);
        },
      },
      { id: 'cry', w: 1.5, cd: 120, ok: () => out && t > 40, run: () => { const [x, z] = this.behind(-30, 10); audio.cry([x, 1, z]); } },
      { id: 'silence', w: 1.5, cd: 160, ok: () => t > 50, run: () => { audio.setSilence(true); this.after(3.2, () => { audio.setSilence(false); audio.whisper(undefined, 0.1); }); } },
    ];
  }

  private runRandom() {
    const t = this.g.time; const pool = this.pool().filter(e => e.id !== this.last && (this.cd[e.id] ?? -1e9) <= t && e.ok());
    if (!pool.length) return;
    let sum = pool.reduce((s, e) => s + e.w, 0); let r = Math.random() * sum; let pick = pool[0];
    for (const e of pool) { r -= e.w; if (r <= 0) { pick = e; break; } }
    this.cd[pick.id] = t + pick.cd; this.last = pick.id; pick.run();
    this.tension = Math.max(0, this.tension - 0.25);
  }
}
