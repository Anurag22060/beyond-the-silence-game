export function tryFullscreen() {
  const el: any = document.documentElement;
  try {
    (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.())?.catch?.(() => { });
    (screen.orientation as any)?.lock?.('landscape')?.catch?.(() => { });
  } catch { /* unsupported (e.g. iPhone Safari) */ }
}
export const isFullscreen = () => !!((document as any).fullscreenElement || (document as any).webkitFullscreenElement);
export const isStandalone = () => (navigator as any).standalone === true || window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches;
