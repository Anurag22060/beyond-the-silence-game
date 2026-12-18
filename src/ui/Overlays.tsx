import { useEffect, useState } from 'react';
import { game } from '../game/Game';
import { ui, useUI } from '../game/store';
import { DOCS, ITEMS, ENDINGS } from '../game/data';
import { SettingsPanel } from './Settings';
import { audio } from '../game/audio';
import { tryFullscreen, isStandalone } from './fs';

export function Overlays() {
  const o = useUI(s => s.overlay);
  if (o === 'none') return null;
  return (
    <div className={'overlay ' + o}>
      {o === 'inventory' && <Inventory />}
      {o === 'doc' && <DocReader />}
      {o === 'safe' && <Safe />}
      {o === 'pause' && <Pause />}
      {o === 'dead' && <Dead />}
      {o === 'choice' && <Choice />}
      {o === 'chapterEnd' && <ChapterEnd />}
    </div>
  );
}

function Inventory() {
  const inv = useUI(s => s.inventory);
  const sel = useUI(s => s.invSelected);
  const journal = useUI(s => s.journal);
  const [tab, setTab] = useState<'items' | 'journal'>('items');
  const [combine, setCombine] = useState<string | null>(null);
  const item = sel ? ITEMS[sel] : null;
  const click = (id: string) => {
    audio.uiTick();
    if (combine && combine !== id) { game.combine(combine, id); setCombine(null); return; }
    setCombine(null); ui.set({ invSelected: id });
  };
  return (
    <div className="panel inv">
      <div className="tabs">
        <button className={'tab' + (tab === 'items' ? ' on' : '')} onClick={() => setTab('items')}>Pockets ({inv.length}/8)</button>
        <button className={'tab' + (tab === 'journal' ? ' on' : '')} onClick={() => setTab('journal')}>Journal ({journal.length})</button>
      </div>
      {tab === 'items' && (
        <div className="inv-body">
          <div className="slots">
            {Array.from({ length: 8 }).map((_, i) => {
              const e = inv[i];
              return (
                <button key={i} className={'slot' + (e && sel === e.id ? ' sel' : '') + (e && combine === e.id ? ' comb' : '')} disabled={!e} onClick={() => e && click(e.id)}>
                  {e && <><span className="glyph">{ITEMS[e.id].glyph}</span><span className="sname">{ITEMS[e.id].name}</span>{e.qty > 1 && <span className="qty">×{e.qty}</span>}</>}
                </button>
              );
            })}
          </div>
          <div className="detail">
            {item ? <>
              <h3>{item.name}</h3><p>{item.desc}</p>
              <div className="actions">
                {(item.kind === 'consumable') && <button className="btn" onClick={() => game.useItem(item.id)}>Use</button>}
                {(item.id === 'photoA' || item.id === 'photoB') && <button className={'btn ghost' + (combine ? ' on' : '')} onClick={() => { setCombine(combine ? null : item.id); game.toast('Choose the matching piece.'); }}>{combine ? 'Cancel' : 'Combine…'}</button>}
                {item.id === 'photoFull' && <button className="btn" onClick={() => { game.say([{ who: 'Elias', text: 'On the back: “She stopped when the clock did.” Which clock?', dur: 5 }]); }}>Turn it over</button>}
              </div>
            </> : <p className="muted">Nothing selected.</p>}
          </div>
        </div>
      )}
      {tab === 'journal' && (
        <div className="journal">
          {journal.length === 0 && <p className="muted">You have not found anything worth reading yet.</p>}
          {journal.map(id => DOCS[id] && <button key={id} className="journal-item" onClick={() => ui.set({ overlay: 'doc', docId: id })}>{DOCS[id].title}</button>)}
        </div>
      )}
      <button className="btn ghost" onClick={() => game.closeOverlay()}>Close</button>
    </div>
  );
}

function DocReader() {
  const id = useUI(s => s.docId);
  const d = id ? DOCS[id] : null;
  if (!d) return null;
  return (
    <div className="paper" onClick={e => e.stopPropagation()}>
      <h3>{d.title}</h3>
      <div className="paper-body">{d.body.split('\n').map((l, i) => <p key={i}>{l || '\u00A0'}</p>)}</div>
      <button className="btn" onClick={() => game.closeDoc()}>Put it away</button>
    </div>
  );
}

function Safe() {
  const [code, setCode] = useState('');
  const [bad, setBad] = useState(false);
  const press = (d: string) => {
    if (code.length >= 4) return; audio.keypad(null);
    const next = code + d; setCode(next);
    if (next.length === 4) {
      setTimeout(() => { if (!game.trySafe(next)) { setBad(true); setTimeout(() => { setBad(false); setCode(''); }, 700); } }, 250);
    }
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (/^Digit\d$/.test(e.code)) press(e.code.slice(5)); else if (/^Numpad\d$/.test(e.code)) press(e.code.slice(6)); else if (e.code === 'Backspace') setCode(c => c.slice(0, -1)); else if (e.code === 'Escape') game.closeOverlay(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  return (
    <div className={'keypad' + (bad ? ' bad' : '')}>
      <div className="kp-screen">{(code + '····').slice(0, 4).split('').map((c, i) => <b key={i}>{c}</b>)}</div>
      <div className="kp-grid">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => <button key={d} onClick={() => press(d)}>{d}</button>)}
        <button onClick={() => setCode('')}>C</button><button onClick={() => press('0')}>0</button><button onClick={() => game.closeOverlay()}>✕</button>
      </div>
      <p className="muted">Four digits. Something in this house stopped at a specific time.</p>
    </div>
  );
}

function Pause() {
  const [view, setView] = useState<'main' | 'settings'>('main');
  if (view === 'settings') return <div className="panel wide"><SettingsPanel onBack={() => setView('main')} /></div>;
  return (
    <div className="panel pause">
      <h2>Paused</h2>
      <button className="menu-item" onClick={() => { if (ui.get().touch) tryFullscreen(); game.closeOverlay(); }}>Resume</button>
      <button className="menu-item" onClick={() => setView('settings')}>Settings</button>
      <button className="menu-item" onClick={() => { game.checkpoint(); game.toast('Progress saved.'); game.closeOverlay(); }}>Save here</button>
      <button className="menu-item" onClick={() => game.exitToMenu()}>Quit to menu</button>
      {ui.get().touch && !isStandalone() && <p className="tip">Swipe-down keeps leaving fullscreen? In Safari tap Share → <b>Add to Home Screen</b>, then open the game from the icon. It then runs fullscreen with no swipe-out.</p>}
    </div>
  );
}

function Dead() {
  const t = useUI(s => s.deathText);
  return (
    <div className="dead">
      <h1>{t}</h1>
      <div className="dead-actions">
        <button className="btn big" onClick={() => game.retry()}>Return to the last checkpoint</button>
        <button className="btn ghost" onClick={() => game.exitToMenu()}>Main menu</button>
      </div>
    </div>
  );
}

function Choice() {
  const choose = (opt: string) => { audio.uiTick(); game.director.handle('choice', 'lily', opt); };
  return (
    <div className="choice">
      <p className="who">LILY</p>
      <p className="line">“Take my hand, Eli. It’s quiet where I live.”</p>
      <div className="choice-btns">
        <button className="btn big" onClick={() => choose('take')}>Take her hand</button>
        <button className="btn big ghost" onClick={() => choose('refuse')}>Step back</button>
      </div>
      <p className="muted">This choice will matter in later chapters.</p>
    </div>
  );
}

const LILY_CODA: Record<string, Record<string, string>> = {
  answer: { take: 'Somewhere in the quiet, a small hand closes around yours. Lily was never going to let you go alone.', refuse: 'You answered the voice, and the child you once stepped back from is the only one who does not answer.' },
  seal: { take: 'As the door closes, a child’s laugh drifts after you. Not afraid. Finally, not alone.', refuse: 'The seal holds. Behind it, a small figure sits and waits, as she has always done.' },
  together: { take: 'In the car, the back seat is cold. Mara looks at the empty place beside her and says, “She came too, didn’t she?”', refuse: 'You drive until dawn. Mara never asks about the child, and you never say what you left behind.' },
};

function FinalEnd() {
  const e = useUI(s => s.ending5);
  const info = ENDINGS[e] ?? ENDINGS.answer;
  const lily = game.director.lilyChoice() as 'take' | 'refuse' | 'none';
  return (
    <div className="chapter-end">
      <p className="muted">END OF CHAPTER FIVE</p>
      <h1>{info.title}</h1>
      <p className="cliff">{info.text}</p>
      {lily !== 'none' && <p className="cliff">{LILY_CODA[e]?.[lily]}</p>}
      <p className="muted">There are three endings. Replay the chapter from Chapter Select to see the others.</p>
      <button className="btn big" onClick={() => game.exitToMenu()}>Return to menu</button>
    </div>
  );
}

function ChapterEnd() {
  const hand = useUI(s => s.endingFlag) === 'take';
  const chapterNo = useUI(s => s.chapterNo);
  if (chapterNo === 5) return <FinalEnd />;
  if (chapterNo === 4) return (
    <div className="chapter-end">
      <p className="muted">END OF CHAPTER FOUR</p>
      <h1>THE HOUSE THAT REMEMBERS</h1>
      <p className="cliff">The hatch swings open without a sound. Below it, a stair that was never in the plans, and a voice that says your name the way you would say it. It sounds so patient. It has been waiting thirty years for you to come home.</p>
      <button className="btn big" onClick={() => game.newGame(5)}>Continue to Chapter Five</button>
      <button className="btn ghost" onClick={() => game.exitToMenu()}>Return to menu</button>
    </div>
  );
  if (chapterNo === 3) return (
    <div className="chapter-end">
      <p className="muted">END OF CHAPTER THREE</p>
      <h1>THE FOREST HAS EYES</h1>
      <p className="cliff">The jeep tears down a road that should not be there. Eleven kilometres, the stencil said, and it was right. The trees fall away, and ahead, lit from every window, is a house you know. Every window is looking out.</p>
      <button className="btn big" onClick={() => game.newGame(4)}>Continue to Chapter Four</button>
      <button className="btn ghost" onClick={() => game.exitToMenu()}>Return to menu</button>
    </div>
  );
  if (chapterNo === 2) return (
    <div className="chapter-end">
      <p className="muted">END OF CHAPTER TWO</p>
      <h1>THE LISTENING ROOMS</h1>
      <p className="cliff">The lift carries you down. The numbers on the panel stop making sense. Somewhere below, in your own voice, something says your name — and it sounds so patient.</p>
      <button className="btn big" onClick={() => game.newGame(3)}>Continue to Chapter Three</button>
      <button className="btn ghost" onClick={() => game.exitToMenu()}>Return to menu</button>
    </div>
  );
  return (
    <div className="chapter-end">
      <p className="muted">END OF CHAPTER ONE</p>
      <h1>THE ARRIVAL</h1>
      <p className="cliff">{hand
        ? 'Her fingers are cold as the stairwell. Below the steel door, something that has been listening for thirty years finally hears your name.'
        : 'You step back. Lily smiles as though she expected it. Behind the hatch, patient and slow, something begins to count.'}</p>
      <button className="btn big" onClick={() => game.newGame(2)}>Continue to Chapter Two</button>
      <button className="btn ghost" onClick={() => game.exitToMenu()}>Return to menu</button>
    </div>
  );
}
