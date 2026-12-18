import { useState, useEffect } from 'react';
import { ui, useUI, DEFAULT_KEYS, Settings, Quality } from '../game/store';
import { game } from '../game/Game';

const LABELS: Record<string, string> = {
  forward: 'Move forward', back: 'Move back', left: 'Move left', right: 'Move right', run: 'Sprint', crouch: 'Crouch (hold)',
  jump: 'Jump', interact: 'Interact', flashlight: 'Flashlight', inventory: 'Inventory', reload: 'Replace battery',
};

export const keyName = (code: string) =>
  code.replace('Key', '').replace('Digit', '').replace('ShiftLeft', 'L-Shift').replace('ShiftRight', 'R-Shift').replace('ControlLeft', 'L-Ctrl')
    .replace('Space', 'Space').replace('ArrowUp', '↑').replace('ArrowDown', '↓').replace('ArrowLeft', '←').replace('ArrowRight', '→');

export function SettingsPanel({ onBack }: { onBack: () => void }) {
  const s = useUI(x => x.settings);
  const touch = useUI(x => x.touch);
  const qEff = useUI(x => x.qualityEff);
  const [rebind, setRebind] = useState<string | null>(null);
  const [tab, setTab] = useState<'game' | 'audio' | 'controls'>('game');

  const set = (p: Partial<Settings>) => {
    const next = { ...ui.get().settings, ...p };
    ui.saveSettings(next);
    game.applyAudioSettings();
    if (p.quality) game.setQuality(p.quality);
    if (p.fov !== undefined) game.camera.updateProjectionMatrix();
  };

  useEffect(() => {
    if (!rebind) return;
    const k = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.code !== 'Escape') set({ keys: { ...ui.get().settings.keys, [rebind]: e.code } });
      setRebind(null);
    };
    window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true);
  }, [rebind]);

  const fs = () => {
    const el: any = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen ?? el.webkitRequestFullscreen)?.call(el);
  };

  return (
    <div className="panel wide settings">
      <h2>Settings</h2>
      <div className="tabs">
        {(['game', 'audio', 'controls'] as const).map(t => <button key={t} className={'tab' + (tab === t ? ' on' : '')} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === 'game' && <div className="rows">
        <Row label="Graphics quality">
          <select value={s.quality} onChange={e => set({ quality: e.target.value as Quality })}>
            <option value="auto">Auto (adapts to your device)</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
          </select>
          <span className="muted"> now: {qEff}</span>
        </Row>
        <Row label={`Field of view  ${s.fov}°`}><input type="range" min={60} max={100} value={s.fov} onChange={e => set({ fov: +e.target.value })} /></Row>
        <Row label={`Look sensitivity  ${s.sensitivity.toFixed(2)}`}><input type="range" min={0.3} max={3} step={0.05} value={s.sensitivity} onChange={e => set({ sensitivity: +e.target.value })} /></Row>
        <Row label="Invert Y axis"><input type="checkbox" checked={s.invertY} onChange={e => set({ invertY: e.target.checked })} /></Row>
        <Row label="Subtitles"><input type="checkbox" checked={s.subtitles} onChange={e => set({ subtitles: e.target.checked })} /></Row>
        <Row label="Fullscreen"><button className="btn small" onClick={fs}>Toggle fullscreen</button></Row>
        <p className="muted">Quality changes to textures and tree density apply the next time a game starts.</p>
      </div>}
      {tab === 'audio' && <div className="rows">
        <Row label={`Master volume  ${Math.round(s.master * 100)}%`}><input type="range" min={0} max={1} step={0.01} value={s.master} onChange={e => set({ master: +e.target.value })} /></Row>
        <Row label={`Music / ambience  ${Math.round(s.music * 100)}%`}><input type="range" min={0} max={1} step={0.01} value={s.music} onChange={e => set({ music: +e.target.value })} /></Row>
        <Row label={`Sound effects  ${Math.round(s.sfx * 100)}%`}><input type="range" min={0} max={1} step={0.01} value={s.sfx} onChange={e => set({ sfx: +e.target.value })} /></Row>
      </div>}
      {tab === 'controls' && <div className="rows">
        {touch && <p className="muted">Touch controls: left thumb to move, drag the right side to look, use the buttons for actions.</p>}
        {Object.keys(DEFAULT_KEYS).map(a => (
          <Row key={a} label={LABELS[a] ?? a}>
            <button className={'keybtn' + (rebind === a ? ' on' : '')} onClick={() => setRebind(a)}>{rebind === a ? 'Press a key…' : keyName(s.keys[a])}</button>
          </Row>
        ))}
        <Row label=" "><button className="btn small ghost" onClick={() => set({ keys: { ...DEFAULT_KEYS } })}>Reset to defaults</button></Row>
        <p className="muted">Gamepad is supported when connected: sticks to move/look, A interact, B crouch, X flashlight, Y battery, RT sprint.</p>
      </div>}
      <button className="btn ghost" onClick={onBack}>Back</button>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="row"><label>{label}</label><div className="row-ctl">{children}</div></div>;
}
