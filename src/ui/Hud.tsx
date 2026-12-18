import { useEffect, useState } from 'react';
import { useUI } from '../game/store';
import { keyName } from './Settings';
import { input } from '../game/input';
import { game } from '../game/Game';

export function Hud() {
  const overlay = useUI(s => s.overlay);
  const prompt = useUI(s => s.prompt);
  const lockHint = useUI(s => s.lockHint);
  const touch = useUI(s => s.touch);
  const keys = useUI(s => s.settings.keys);
  const objective = useUI(s => s.objective);
  const sub = useUI(s => s.subtitle);
  const subsOn = useUI(s => s.settings.subtitles);
  const toast = useUI(s => s.toast);
  const stamina = useUI(s => s.stamina);
  const battery = useUI(s => s.battery);
  const hasFl = useUI(s => s.hasFlashlight);
  const flOn = useUI(s => s.flashlightOn);
  const health = useUI(s => s.health);
  const danger = useUI(s => s.danger);
  const awareness = useUI(s => s.awareness);
  const hidden = useUI(s => s.hidden);
  const hurt = useUI(s => s.hurt);
  const fade = useUI(s => s.fade);
  const fadeSlow = useUI(s => s.fadeSlow);
  const cp = useUI(s => s.checkpointFlash);
  const noise = useUI(s => s.noiseLevel);
  const [showCp, setShowCp] = useState(false);
  useEffect(() => { if (!cp) return; setShowCp(true); const t = setTimeout(() => setShowCp(false), 2600); return () => clearTimeout(t); }, [cp]);

  return (
    <div className="hud" style={{ visibility: overlay === 'dead' ? 'hidden' : 'visible' }}>
      <div className={'vignette' + (hidden ? ' hidden' : '')} style={{ background: `radial-gradient(ellipse at center, rgba(0,0,0,0) ${hidden ? 20 : 48 - danger * 14}%, rgba(${Math.round(4 + danger * 80)},0,0,${(hidden ? 0.9 : 0.34) + danger * 0.4}) 100%)` }} />
      {health < 100 && <div className="hurt-tint" style={{ opacity: (1 - health / 100) * 0.55 }} />}
      {hurt > 0 && <div key={hurt} className="hurt" />}
      <div className="crosshair" style={{ opacity: prompt ? 1 : 0.45, transform: `translate(-50%,-50%) scale(${prompt ? 1.8 : 1})` }} />
      {prompt && overlay === 'none' && (
        <div className="prompt">{!touch && <kbd>{keyName(keys.interact)}</kbd>}{prompt}</div>
      )}
      {objective && <div key={objective} className="objective"><span>OBJECTIVE</span>{objective}</div>}
      {lockHint && !touch && <div className="lockhint">Click anywhere to capture the mouse <i>(or hold the button and drag to look)</i></div>}
      {toast && <div className="toast">{toast}</div>}
      {sub && subsOn && <div key={sub.id} className="subtitle"><b>{sub.speaker}</b> {sub.text}</div>}
      {hidden && <div className="hidden-note">You are hiding. Stay still. <i>{touch ? 'Tap the button to leave.' : `Press ${keyName(keys.interact)} to leave.`}</i></div>}

      <div className="status">
        {stamina < 99 && <div className="bar stamina"><i style={{ width: stamina + '%' }} /></div>}
        {health < 100 && <div className="bar health"><i style={{ width: health + '%' }} /></div>}
      </div>
      {hasFl && (
        <div className={'battery' + (battery < 20 ? ' low' : '') + (flOn ? ' on' : '')} title="Flashlight battery">
          <svg viewBox="0 0 24 24" width="20" height="20"><path d="M7 2h10v4l-2 3v11a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2V9L7 6z" fill="currentColor" opacity={flOn ? 1 : 0.5} /></svg>
          <div className="bat-bar"><i style={{ width: battery + '%' }} /></div>
        </div>
      )}
      <div className="senses">
        <div className="eye" style={{ opacity: awareness > 0.05 ? 0.25 + awareness * 0.75 : 0 }}>
          <svg viewBox="0 0 48 24" width="48" height="24"><path d="M2 12C10 2 38 2 46 12 38 22 10 22 2 12Z" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="24" cy="12" r={3 + awareness * 5} fill="currentColor" /></svg>
        </div>
        <div className="noise" style={{ opacity: noise > 0.05 ? 0.35 + noise * 0.5 : 0 }}>
          {[0, 1, 2, 3].map(i => <i key={i} className={noise > i * 0.27 ? 'on' : ''} style={{ height: 6 + i * 4 }} />)}
        </div>
      </div>
      {showCp && <div className="checkpoint"><span>◆</span> Checkpoint</div>}
      <div className="fade" style={{ opacity: fade, transitionDuration: fadeSlow ? '2.6s' : '0.4s' }} />
      {touch && hidden && <button className="touch-leave" onPointerDown={e => { e.preventDefault(); input.press('interact'); }}>Leave</button>}
      <FpsBadge />
    </div>
  );
}

function FpsBadge() {
  const [on, setOn] = useState(false);
  const fps = useUI(s => s.fps); const q = useUI(s => s.qualityEff);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'F3') { e.preventDefault(); setOn(v => !v); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  void game;
  return on ? <div className="fps">{fps} fps · {q}</div> : null;
}
