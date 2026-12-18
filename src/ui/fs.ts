import { ui } from '../game/store';
import { game } from '../game/Game';

export const isFullscreen = () => !!((document as any).fullscreenElement || (document as any).webkitFullscreenElement);
export const isStandalone = () => (navigator as any).standalone === true || window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches;

/**
 * iPadOS Safari shows "Stay in Full Screen / Exit Full Screen" whenever a keyboard key is pressed in
 * page fullscreen. Once we see a keyboard on a touch device (outside the installed app), stop forcing
 * fullscreen and leave it if it was on, so that dialog stops interrupting play.
 */
export let keyboardSeen = false;
let installed = false;
export function installKeyboardGuard() {
  if (installed) return; installed = true;
  window.addEventListener('keydown', () => {
    if (!ui.get().touch || isStandalone()) return;
    if (!keyboardSeen) {
      keyboardSeen = true;
      if (isFullscreen()) { try { (document.exitFullscreen?.() ?? (document as any).webkitExitFullscreen?.())?.catch?.(() => { }); } catch { /* ignore */ } }
      if (ui.get().screen === 'playing') game.toast('Keyboard detected: fullscreen turned off to avoid Safari prompts. For fullscreen use Share → Add to Home Screen.');
    }
  }, true);
}

export function tryFullscreen() {
  if (keyboardSeen && !isStandalone()) return;
  const el: any = document.documentElement;
  try {
    (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.())?.catch?.(() => { });
    (screen.orientation as any)?.lock?.('landscape')?.catch?.(() => { });
  } catch { /* unsupported (e.g. iPhone Safari) */ }
}
