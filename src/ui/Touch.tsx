import { useRef } from 'react';
import { input, Action } from '../game/input';
import { useUI } from '../game/store';
import { game } from '../game/Game';

export function TouchControls() {
  const touch = useUI(s => s.touch);
  const overlay = useUI(s => s.overlay);
  const prompt = useUI(s => s.prompt);
  const hasFl = useUI(s => s.hasFlashlight);
  const flOn = useUI(s => s.flashlightOn);
  if (!touch || overlay !== 'none') return null;
  return (
    <div className="touch">
      <Joystick />
      <LookPad />
      <div className="tbtns">
        <TBtn cls="t-interact" label={prompt ? 'USE' : '•'} active={!!prompt} onDown={() => input.press('interact')} />
        <TBtn cls="t-jump" label="JUMP" onDown={() => input.press('jump')} />
        <TBtn cls="t-crouch" label="CROUCH" onDown={() => input.press('crouch')} />
        <TBtn cls="t-run" label="RUN" hold="run" />
        {hasFl && <TBtn cls={'t-flash' + (flOn ? ' on' : '')} label="LIGHT" onDown={() => game.toggleFlashlight()} />}
      </div>
      <div className="ttop">
        <button className="tsmall" onPointerDown={e => { e.preventDefault(); game.toggleInventory(); }}>Pockets</button>
        <button className="tsmall" onPointerDown={e => { e.preventDefault(); game.openPause(); }}>Ⅱ</button>
      </div>
    </div>
  );
}

function TBtn({ cls, label, onDown, hold, active }: { cls: string; label: string; onDown?: () => void; hold?: Action; active?: boolean }) {
  return (
    <button className={'tbtn ' + cls + (active ? ' active' : '')}
      onPointerDown={e => { e.preventDefault(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); onDown?.(); if (hold) input.hold(hold, true); }}
      onPointerUp={() => { if (hold) input.hold(hold, false); }}
      onPointerCancel={() => { if (hold) input.hold(hold, false); }}
      onContextMenu={e => e.preventDefault()}>{label}</button>
  );
}

function Joystick() {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const id = useRef<number | null>(null);
  const R = 56;
  const move = (e: React.PointerEvent) => {
    const b = base.current!.getBoundingClientRect();
    let dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
    const l = Math.hypot(dx, dy); if (l > R) { dx = dx / l * R; dy = dy / l * R; }
    knob.current!.style.transform = `translate(${dx}px, ${dy}px)`;
    input.moveX = dx / R; input.moveY = -dy / R;
    // pushing the stick far forward = run
    input.hold('run', -dy / R > 0.92);
  };
  const end = () => { id.current = null; input.moveX = 0; input.moveY = 0; input.hold('run', false); if (knob.current) knob.current.style.transform = 'translate(0,0)'; };
  return (
    <div className="joy" ref={base}
      onPointerDown={e => { e.preventDefault(); id.current = e.pointerId; (e.target as HTMLElement).setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={e => { if (id.current === e.pointerId) move(e); }}
      onPointerUp={e => { if (id.current === e.pointerId) end(); }}
      onPointerCancel={end}>
      <div className="joy-knob" ref={knob} />
    </div>
  );
}

function LookPad() {
  const last = useRef<{ id: number; x: number; y: number } | null>(null);
  return (
    <div className="lookpad"
      onPointerDown={e => { e.preventDefault(); (e.target as HTMLElement).setPointerCapture(e.pointerId); last.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; }}
      onPointerMove={e => {
        const l = last.current; if (!l || l.id !== e.pointerId) return;
        input.addLook((e.clientX - l.x) * 1.5, (e.clientY - l.y) * 1.5); l.x = e.clientX; l.y = e.clientY;
      }}
      onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} />
  );
}
