const h = React.createElement;
const { useState, useRef, useEffect } = React;
const W = 360, H = 600, CW = 46, CH = 82, PY = H - CH - 20;
const LANES = [45, 135, 225, 315];
const COLORS = ['#3fa7ff', '#b56cff', '#ff8c42', '#eeeeee', '#3ddc84'];

const load = () => { try { return +localStorage.getItem('racerBest') || 0; } catch (e) { return 0; } };
const save = v => { try { localStorage.setItem('racerBest', v); } catch (e) {} };

function drawCar(c, x, y, color, down) {
  c.fillStyle = '#111';
  [[-4, 12], [CW - 4, 12], [-4, CH - 30], [CW - 4, CH - 30]].forEach(([a, b]) => c.fillRect(x + a, y + b, 8, 18));
  c.fillStyle = color; c.fillRect(x, y, CW, CH);
  c.fillStyle = '#20303f';
  c.fillRect(x + 7, y + 20, CW - 14, 15);
  c.fillRect(x + 7, y + CH - 27, CW - 14, 12);
  c.fillStyle = '#fff6a0';
  const ly = down ? y + CH - 6 : y + 2;
  c.fillRect(x + 5, ly, 10, 4); c.fillRect(x + CW - 15, ly, 10, 4);
}

const fresh = () => ({ x: LANES[1] - CW / 2, cars: [], score: 0, dist: 0, gap: 0, last: 0 });

function App() {
  const canvas = useRef(null), game = useRef(fresh()), keys = useRef({});
  const [status, setStatus] = useState('menu');
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(load);

  const start = () => { game.current = fresh(); keys.current = {}; setScore(0); setStatus('play'); };
  const press = (k, v) => { keys.current[k] = v; };

  useEffect(() => {
    const onKey = e => {
      const down = e.type === 'keydown', k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') press('left', down);
      if (k === 'arrowright' || k === 'd') press('right', down);
      if (k === 'arrowup' || k === 'w') press('boost', down);
      if (k.startsWith('arrow')) e.preventDefault();
      if (down && k === 'p') setStatus(s => s === 'play' ? 'pause' : s === 'pause' ? 'play' : s);
    };
    const onBlur = () => { keys.current = {}; setStatus(s => s === 'play' ? 'pause' : s); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const c = canvas.current.getContext('2d');
    let id, prev = performance.now();
    const paint = () => {
      const g = game.current;
      c.clearRect(0, 0, W, H);
      c.fillStyle = '#ddd';
      [90, 180, 270].forEach(x => {
        for (let y = (g.dist % 80) - 80; y < H; y += 80) c.fillRect(x - 3, y, 6, 40);
      });
      g.cars.forEach(o => drawCar(c, o.x, o.y, o.color, true));
      drawCar(c, g.x, PY, '#e8262b', false);
    };
    const loop = now => {
      const g = game.current, dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      const speed = Math.min(260 + g.score * 5, 620) * (keys.current.boost ? 1.5 : 1);
      g.dist += speed * dt;
      g.x += ((keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0)) * 330 * dt;
      g.x = Math.max(4, Math.min(W - CW - 4, g.x));
      g.gap += speed * dt;
      if (g.gap > 250) {
        g.gap = 0;
        // ek hi car per row, isliye raasta hamesha khula rehta hai
        let lane = Math.floor(Math.random() * 4);
        if (lane === g.last) lane = (lane + 1) % 4;
        g.last = lane;
        g.cars.push({ x: LANES[lane] - CW / 2, y: -CH, color: COLORS[Math.floor(Math.random() * COLORS.length)] });
      }
      g.cars.forEach(o => { o.y += speed * dt; });
      const passed = g.cars.filter(o => o.y > H).length;
      if (passed) { g.score += passed; setScore(g.score); g.cars = g.cars.filter(o => o.y <= H); }
      const crash = g.cars.some(o => Math.abs(o.x - g.x) < CW - 4 && o.y + CH > PY + 4 && o.y < PY + CH - 4);
      paint();
      if (crash) {
        if (g.score > load()) { save(g.score); setBest(g.score); }
        setBest(b => Math.max(b, g.score));
        setStatus('over');
        return;
      }
      id = requestAnimationFrame(loop);
    };
    paint();
    if (status === 'play') id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [status]);

  const hold = (k, label) => h('button', {
    onPointerDown: e => { e.target.releasePointerCapture(e.pointerId); press(k, true); },
    onPointerUp: () => press(k, false),
    onPointerLeave: () => press(k, false),
    onPointerCancel: () => press(k, false),
    onContextMenu: e => e.preventDefault()
  }, label);

  return h('main', { className: 'game' },
    h('div', { className: 'hud' }, h('span', null, 'Score: ' + score), h('span', null, 'High score: ' + best)),
    h('div', { className: 'road' },
      h('canvas', { ref: canvas, width: W, height: H }),
      status !== 'play' && h('div', { className: 'panel' },
        h('h1', null, status === 'over' ? 'Crash!' : status === 'pause' ? 'Pause' : 'Highway Racer'),
        status === 'over' && h('p', null, 'Aapka score: ' + score),
        status === 'menu' && h('p', null, '← → se chalao, ↑ se speed, P se pause'),
        h('button', { onClick: e => { e.currentTarget.blur(); status === 'pause' ? setStatus('play') : start(); } },
          status === 'pause' ? 'Resume' : status === 'over' ? 'Phir se khelo' : 'Start'))),
    h('div', { className: 'controls' }, hold('left', '◀ Left'), hold('boost', 'Speed'), hold('right', 'Right ▶')));
}

ReactDOM.createRoot(document.getElementById('root')).render(h(App));
