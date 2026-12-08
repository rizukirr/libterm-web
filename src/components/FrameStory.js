import React, {useEffect, useRef, useState} from 'react';
import CodeLines from './CodeLines';

// One frame of hello.c, played by the scroll. The section is tall, the stage inside it
// is pinned, and how far the section has scrolled picks the step and how far into it.
// Before the script runs (and without it) the stage shows the finished frame.
const COLS = 36;
const ROWS = 6;
const MSG = 'hello, libterm';
const MSG_ROW = 1;
const MSG_COL = 2;
const SHELL = ['$ cmake --build build', '[100%] Built target hello', '$ ./build/examples/hello', '', '', ''];
const SHELL_AFTER = ['$ cmake --build build', '[100%] Built target hello', '$ ./build/examples/hello', '$ ', '', ''];

const STEPS = [
  {call: 'lt_init', lines: [3, 4], title: 'Take the terminal', body: 'Raw mode, the alternate screen, the cursor hidden. The shell output is still there, underneath.'},
  {call: 'lt_print', lines: [6], title: 'Draw off screen', body: 'Cells go into the back buffer. The terminal sees nothing yet.'},
  {call: 'lt_present', lines: [7], title: 'Send only what changed', body: 'The back buffer is compared with the front one, and only the changed cells are written.'},
  {call: 'lt_poll_event', lines: [9, 10], title: 'Wait for the user', body: 'A key, a click or a resize arrives as one lt_event.'},
  {call: 'lt_shutdown', lines: [12], title: 'Give it back', body: 'Cooked mode and the main screen return. The shell is where you left it.'},
];

const blank = () => Array.from({length: ROWS}, () => '');

// rows of text plus the cells to light, as {row, from, to}
function Grid({rows, lit = [], label, dim = false, children}) {
  return (
    <div className={`fs-grid${dim ? ' fs-grid--dim' : ''}`}>
      <span className="fs-grid__label">{label}</span>
      <pre style={{'--cols': COLS}}>
        {rows.map((text, r) => {
          const line = text.padEnd(COLS, ' ').slice(0, COLS);
          const hit = lit.find((l) => l.row === r);
          if (!hit) return <div key={r}>{line}</div>;
          return (
            <div key={r}>
              {line.slice(0, hit.from)}
              <mark>{line.slice(hit.from, hit.to)}</mark>
              {line.slice(hit.to)}
            </div>
          );
        })}
      </pre>
      {children}
    </div>
  );
}

function withMsg(rows, n) {
  const out = [...rows];
  out[MSG_ROW] = ' '.repeat(MSG_COL) + MSG.slice(0, n);
  return out;
}

function scene(step, t) {
  const n = MSG.length;
  if (step === 0) {
    // the screen clears top to bottom as the step plays
    const cleared = Math.floor(t * (ROWS + 1));
    return {
      back: blank(),
      front: SHELL.map((row, i) => (i < cleared ? '' : row)),
      status: t < 0.15 ? 'mode: cooked, main screen' : 'mode: raw, alternate screen',
    };
  }
  if (step === 1) {
    const typed = Math.round(Math.min(1, t * 1.25) * n);
    return {
      back: withMsg(blank(), typed),
      backLit: typed ? [{row: MSG_ROW, from: MSG_COL + typed - 1, to: MSG_COL + typed}] : [],
      front: blank(),
      status: `buffer: ${typed} cells, screen: 0`,
    };
  }
  if (step === 2) {
    const sent = Math.round(Math.min(1, t * 1.25) * n);
    return {
      back: withMsg(blank(), n),
      front: withMsg(blank(), sent),
      frontLit: sent < n ? [{row: MSG_ROW, from: MSG_COL, to: MSG_COL + sent}] : [],
      status: `cells written: ${sent} of ${COLS * ROWS}`,
    };
  }
  if (step === 3) {
    const pressed = t > 0.45;
    return {
      back: withMsg(blank(), n),
      front: withMsg(blank(), n),
      key: pressed,
      status: pressed ? "event: type=KEY  ch='q'  mod=0" : 'lt_poll_event: waiting...',
    };
  }
  const restored = Math.floor(t * (ROWS + 1));
  return {
    back: withMsg(blank(), n),
    front: SHELL_AFTER.map((row, i) => (i < restored ? row : i === MSG_ROW ? ' '.repeat(MSG_COL) + MSG : '')),
    status: t < 0.15 ? 'restoring...' : 'mode: cooked, exit 0',
  };
}

export default function FrameStory({code}) {
  const ref = useRef(null);
  // 1 renders the finished frame on the server and for readers without script
  const [p, setP] = useState(1);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = ref.current;
      const b = el.getBoundingClientRect();
      const travel = b.height - window.innerHeight;
      setP(Math.min(1, Math.max(0, -b.top / travel)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, {passive: true});
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const pos = Math.min(STEPS.length - 1e-6, p * STEPS.length);
  const step = Math.floor(pos);
  const t = pos - step;
  const s = scene(step, t);

  const jump = (i) => {
    const el = ref.current;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const travel = el.offsetHeight - window.innerHeight;
    window.scrollTo({top: top + travel * ((i + 0.6) / STEPS.length), behavior: 'smooth'});
  };

  return (
    <div className="fs" ref={ref} style={{'--steps': STEPS.length}}>
      <div className="fs__stage">
        <div className="fs__progress" aria-hidden="true"><i style={{transform: `scaleX(${p})`}} /></div>
        <div className="fs__cols">
          <div className="fs__text">
            <ol className="fs__steps">
              {STEPS.map((st, i) => (
                <li key={st.call} className={i === step ? 'is-active' : i < step ? 'is-done' : ''}>
                  <button type="button" onClick={() => jump(i)} aria-current={i === step ? 'step' : undefined}>
                    <code>{st.call}</code>
                    <span>{st.title}</span>
                  </button>
                  <p><span>{st.body}</span></p>
                </li>
              ))}
            </ol>
          </div>
          <div className="fs__visual">
            <figure className="term term--code fs__code">
              <div className="term__panel">
                <div className="term__name" aria-hidden="true"><span>hello.c</span><span>{`step ${step + 1} of ${STEPS.length}`}</span></div>
                <CodeLines code={code} active={STEPS[step].lines} />
              </div>
            </figure>
            <div className="fs__screens" aria-hidden="true">
              <Grid label="back buffer" rows={s.back} lit={s.backLit} dim />
              <Grid label="terminal" rows={s.front} lit={s.frontLit}>
                <div className="fs__status">
                  <span className={`fs__key${s.key ? ' is-down' : ''}`}>q</span>
                  <span>{s.status}</span>
                </div>
              </Grid>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
