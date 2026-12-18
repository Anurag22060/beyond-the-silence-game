import type * as THREE from 'three';
import type { Box, Collision } from './collision';
import type { Line } from './data';

export interface Interactable {
  id: string;
  pos: THREE.Vector3;
  range?: number;
  label(): string | null;
  use(): void;
  /** optional collider to ignore when checking line-of-reach */
  box?: Box;
}

export interface HideSpot {
  id: string;
  label: string;
  /** where the camera sits while hidden */
  hidePos: THREE.Vector3;
  /** yaw the player faces while hidden (looking out through the slats) */
  yaw: number;
  /** where the player steps out to */
  exitPos: THREE.Vector3;
  /** door-like mesh that opens a little while hiding (optional) */
  door?: THREE.Object3D;
  pos: THREE.Vector3;
}

export interface Lamp {
  id: string;
  pos: THREE.Vector3;
  color: number;
  intensity: number;
  distance: number;
  on: boolean;
  /** current brightness 0..1 (animated by game) */
  level: number;
  flicker: number;
  glitch: number;
  mats: THREE.MeshStandardMaterial[];
  needsPower: boolean;
  /** only relevant when player is near; used to pick pool lights */
  outdoor: boolean;
}

export interface WP { id: string; x: number; z: number; area: 'house' | 'cellar' | 'upper' | 'facility'; cellar?: boolean }

export interface Zone { id: string; minX: number; maxX: number; minZ: number; maxZ: number; fired: boolean; once: boolean }

export interface GameAPI {
  flags: Record<string, any>;
  collision: Collision;
  has(item: string): boolean;
  give(item: string, qty?: number): boolean;
  take(item: string, qty?: number): void;
  say(lines: Line[]): void;
  toast(s: string): void;
  readDoc(id: string, noJournal?: boolean): void;
  noise(x: number, z: number, radius: number): void;
  checkpoint(): void;
  event(name: string, ...args: any[]): void;
  hideIn(spot: HideSpot): void;
  openSafe(): void;
  teleport(x: number, z: number, yaw: number, fadeMs?: number): void;
  setFlag(k: string, v: any): void;
}

export type { Box };
