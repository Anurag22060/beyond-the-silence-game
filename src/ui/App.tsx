import { useEffect, useRef, useState } from 'react';
import { game } from '../game/Game';
import { audio } from '../game/audio';
import { ui, useUI } from '../game/store';
import { CHAPTERS } from '../game/data';
import { Hud } from './Hud';
import { Overlays } from './Overlays';
import { SettingsPanel } from './Settings';
import { TouchControls } from './Touch';
import { tryFullscreen, isFullscreen, installKeyboardGuard, keyboardSeen } from './fs';


export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const screen = useUI(s => s.screen);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (canvasRef.current && !ready) {
      try { game.init(canvasRef.current); } catch (e) { console.error(e); }
      setReady(true);
    }
  }, [ready]);

  return (
    <div className="root">
      <canvas ref={canvasRef} className="game-canvas" />
      {screen === 'playing' && <><Grain /><Hud /><TouchControls /><Overlays /></>}
      {screen === 'boot' && <Boot />}
      {screen === 'menu' && <Menu />}
      {screen === 'settings' && <div className="screen dim"><SettingsPanel onBack={() => ui.set({ screen: 'menu' })} /></div>}
      {screen === 'chapters' && <Chapters />}
      {screen === 'credits' && <Credits />}
      {screen === 'intro' && <Intro />}
      <OrientationHint /><FullscreenGuard />
    </div>
  );
}

function Grain() { return <div className="grain" aria-hidden />; }

/** On iPad a swipe-down leaves fullscreen. Pause so stray touches do not hurt, and offer a one-tap return. */
function FullscreenGuard() {
  useEffect(() => {
    installKeyboardGuard();
    const f = () => {
      const s = ui.get();
      if (s.touch && !keyboardSeen && !isFullscreen() && s.screen === "playing" && s.overlay === "none") game.openPause();
    };
    document.addEventListener("fullscreenchange", f);
    document.addEventListener("webkitfullscreenchange", f);
    return () => { document.removeEventListener("fullscreenchange", f); document.removeEventListener("webkitfullscreenchange", f); };
  }, []);
  return null;
}

function OrientationHint() {
  const touch = useUI(s => s.touch);
  const screen = useUI(s => s.screen);
  const [portrait, setPortrait] = useState(window.innerHeight > window.innerWidth);
  useEffect(() => {
    const f = () => setPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener('resize', f); return () => window.removeEventListener('resize', f);
  }, []);
  if (!touch || !portrait || screen === 'boot') return null;
  return <div className="rotate-hint"><div className="rotate-icon">⟳</div><p>Rotate your device to landscape to play.</p></div>;
}

function Boot() {
  const touch = useUI(s => s.touch);
  const go = () => {
    audio.init(); audio.resume();
    if (touch) tryFullscreen();
    ui.set({ screen: 'menu' });
  };
  return (
    <div className="screen boot" onClick={go} onKeyDown={go} tabIndex={0}>
      <div className="boot-inner">
        <div className="boot-warn">
          <p>This game contains flashing lights, sudden loud sounds and frightening imagery.</p>
          <p>Headphones recommended. Best played in the dark.</p>
        </div>
        <h1 className="logo small">BEYOND THE SILENCE</h1>
        <button className="btn big pulse" onClick={go}>{touch ? 'TAP TO BEGIN' : 'CLICK TO BEGIN'}</button>
      </div>
    </div>
  );
}

function Menu() {
  const hasSave = useUI(s => s.hasSave);
  const touch = useUI(s => s.touch);
  const start = () => { audio.init(); if (touch) tryFullscreen(); ui.set({ screen: 'intro' }); };
  const cont = () => { audio.init(); if (touch) tryFullscreen(); game.continueGame(); };
  return (
    <div className="screen menu">
      <div className="menu-left">
        <h1 className="logo">BEYOND<br />THE SILENCE</h1>
        <p className="tagline">Some secrets should never be uncovered.</p>
        <nav className="menu-nav">
          <button className="menu-item" onClick={start}>New Game</button>
          <button className="menu-item" disabled={!hasSave} onClick={cont}>Continue</button>
          <button className="menu-item" onClick={() => ui.set({ screen: 'chapters' })}>Chapter Select</button>
          <button className="menu-item" onClick={() => ui.set({ screen: 'settings' })}>Settings</button>
          <button className="menu-item" onClick={() => ui.set({ screen: 'credits' })}>Credits</button>
        </nav>
      </div>
      <div className="menu-foot">All five chapters · Playable build · v1.0</div>
    </div>
  );
}

function Chapters() {
  const hasSave = useUI(s => s.hasSave);
  return (
    <div className="screen dim">
      <div className="panel wide">
        <h2>Chapter Select</h2>
        <div className="chapter-list">
          {CHAPTERS.map(c => (
            <div key={c.id} className={'chapter' + (c.ready ? '' : ' locked')}>
              <div className="chapter-num">{c.id}</div>
              <div className="chapter-body">
                <h3>{c.title}</h3><p>{c.blurb}</p>
                {!c.ready && <span className="tag">In development</span>}
              </div>
              {c.ready && <div className="chapter-actions">
                <button className="btn" onClick={() => { if (c.id >= 2 && c.id <= 5) { audio.init(); game.newGame(c.id); } else ui.set({ screen: 'intro' }); }}>Start</button>
                {hasSave && <button className="btn ghost" onClick={() => { audio.init(); game.continueGame(); }}>Continue</button>}
              </div>}
            </div>
          ))}
        </div>
        <button className="btn ghost" onClick={() => ui.set({ screen: 'menu' })}>Back</button>
      </div>
    </div>
  );
}

function Credits() {
  return (
    <div className="screen dim" onClick={() => ui.set({ screen: 'menu' })}>
      <div className="panel credits">
        <h2>BEYOND THE SILENCE</h2>
        <p>Design, story, code, art and sound: original work generated for this project.</p>
        <p>All textures are procedurally generated at load time. All audio is synthesised in your browser with the Web Audio API.</p>
        <p>Built with <b>Three.js</b>, <b>React</b>, <b>TypeScript</b> and <b>Vite</b>.</p>
        <p className="muted">Inspired by the genre, never by its assets. No third-party models, textures or recordings are used.</p>
        <p className="muted">Click anywhere to return.</p>
      </div>
    </div>
  );
}

const INTRO = [
  { t: 'October. Rain on the windscreen.', ms: 3200 },
  { t: 'Six years ago, my sister Mara vanished from a bus shelter in a town I had never heard of.', ms: 5200 },
  { t: 'Last night my phone rang.', ms: 3000 },
  { t: 'The number had been disconnected since 1994.', ms: 3800 },
  { t: 'MERROW’S END', ms: 3600, big: true },
];

function Intro() {
  const [i, setI] = useState(0);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return; done.current = true;
    audio.init(); ui.set({ fade: 1, fadeSlow: false });
    setTimeout(() => { game.newGame(); setTimeout(() => ui.set({ fade: 0, fadeSlow: true }), 100); }, 250);
  };
  useEffect(() => {
    audio.init(); audio.thump(0.5, 45);
    const t = setTimeout(() => { if (i + 1 >= INTRO.length) finish(); else setI(i + 1); }, INTRO[i].ms);
    return () => clearTimeout(t);
  }, [i]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') finish(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  const line = INTRO[i];
  return (
    <div className="screen intro" onClick={finish}>
      <p key={i} className={'intro-line' + (line.big ? ' big' : '')}>{line.t}</p>
      <button className="skip" onClick={finish}>Skip ▸</button>
    </div>
  );
}
