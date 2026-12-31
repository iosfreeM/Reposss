// Mtech Snow: снег на экране блокировки и домашнем экране
const TAG = 26123100;
let enabled = false;
let layers = []; // {host, box}

function num(key, def, min, max) {
  const n = Number(pref(key) ?? def);
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : def));
}

function makeFlake(box, w, h, cfg) {
  const size = cfg.size * (0.5 + Math.random());
  const flake = cls('UILabel').alloc().initWithFrame_([0, -40, size * 1.4, size * 1.4]);
  flake.setText_(Math.random() < 0.5 ? '❄︎' : '•');
  flake.setFont_(cls('UIFont').systemFontOfSize_(size));
  flake.setTextColor_(cls('UIColor').whiteColor());
  flake.setTextAlignment_(1);
  flake.setAlpha_(0.4 + Math.random() * 0.6);
  box.addSubview_(flake);

  const x = Math.random() * w;
  const time = cfg.fall * (0.7 + Math.random() * 0.6);
  const sway = 8 + Math.random() * 20;
  const phase = Math.random() * time; // чтобы снег сразу был по всему экрану

  function animate(path, values) {
    const a = cls('CAKeyframeAnimation').animationWithKeyPath_(path);
    a.setValues_(values);
    a.setDuration_(time);
    a.setRepeatCount_(100000);
    a.setTimeOffset_(phase);
    a.setRemovedOnCompletion_(false);
    flake.layer().addAnimation_forKey_(a, 'snow.' + path);
  }
  animate('position.y', [-30, h + 30]);
  animate('position.x', [0, 1, 2, 3, 4].map(i =>
    x + cfg.wind * i / 4 + (i % 2 ? sway : 0)));
}

function build(host) {
  const [, , w, h] = host.bounds();
  if (w < 100 || h < 100) return;
  const cfg = {
    count: Math.round(num('count', 35, 20, 120)),
    size: num('size', 14, 8, 28),
    fall: num('fall', 9, 4, 20),
    wind: num('wind', 20, -100, 100),
  };
  const box = cls('UIView').alloc().initWithFrame_([0, 0, w, h]);
  box.setTag_(TAG);
  box.setUserInteractionEnabled_(false); // касания проходят сквозь снег
  box.setClipsToBounds_(true);
  for (let i = 0; i < cfg.count; i++) makeFlake(box, w, h, cfg);
  if (isHome(host)) host.insertSubview_atIndex_(box, 0);
  else host.addSubview_(box);
  layers.push({ host, box });
}

function scan() {
  if (!enabled) return;
  try {
    const hosts = Array.from(views('CSCoverSheetView'));
    if (pref('home') ?? true) hosts.push(...views('SBHomeScreenView'));
    for (const host of hosts) {
      const old = host.viewWithTag_(TAG);
      if (old) {
        if (layers.some(l => l.host.isEqual_(host))) {
          if (isHome(host)) host.sendSubviewToBack_(old); // за значками
          else host.bringSubviewToFront_(old);
          continue;
        }
        old.removeFromSuperview(); // остался от прошлого запуска
      }
      layers = layers.filter(l => !l.host.isEqual_(host));
      build(host);
    }
  } catch (e) { log('Snow: ' + e); }
}

// ---------- сугробы ----------
// Холмик строится один раз, а растёт силами Core Animation: без вызовов на каждый кадр
const ZONE = 30;
let drifts = []; // {src, host, box, snow, swipe, w, busy}
let tick = 0;

function isHome(v) { return views('SBHomeScreenView').some(h => h.isEqual_(v)); }

function removeDrift(d) {
  try { d.box.removeFromSuperview(); d.swipe.removeFromSuperview(); }
  catch (e) { log('Snow: ' + e); }
}

function move(view, path, from, to, time) {
  const a = cls('CAKeyframeAnimation').animationWithKeyPath_(path);
  a.setValues_([from, to]);
  a.setDuration_(time);
  a.setFillMode_('forwards');
  a.setRemovedOnCompletion_(false);
  view.layer().addAnimation_forKey_(a, 'drift.' + path);
}

function grow(d) {
  d.snow.layer().removeAllAnimations();
  move(d.snow, 'position.y', ZONE * 1.5, ZONE / 2, num('driftTime', 40, 10, 120));
}

function makeDrift(src, host, w, height) {
  const box = cls('UIView').alloc().initWithFrame_([0, 0, w, ZONE]);
  box.setUserInteractionEnabled_(false);
  box.setClipsToBounds_(true); // ровный низ, снег «лежит» на элементе
  const snow = cls('UIView').alloc().initWithFrame_([0, 0, w, ZONE]);
  box.addSubview_(snow);
  const white = cls('UIColor').whiteColor();
  const count = Math.max(5, Math.min(22, Math.round(w / 13)));
  const step = w / count;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const h = height * (0.35 + 0.65 * Math.sin(Math.PI * t)) * (0.8 + Math.random() * 0.4);
    const size = Math.max(step * 1.9, h);
    const bump = cls('UIView').alloc().initWithFrame_(
      [t * w - size / 2, ZONE - h, size, size]);
    bump.setBackgroundColor_(white);
    bump.layer().setCornerRadius_(size / 2);
    snow.addSubview_(bump);
  }
  const swipe = cls('UIScrollView').alloc().initWithFrame_([0, 0, w, ZONE]);
  swipe.setContentSize_([w + 200, ZONE]);
  swipe.setContentOffset_([100, 0]);
  swipe.setShowsHorizontalScrollIndicator_(false);
  host.addSubview_(box);
  host.addSubview_(swipe);
  const d = { src, host, box, snow, swipe, w, busy: false };
  grow(d);
  return d;
}

// смахнули: снег слетает в сторону и начинает копиться заново
function wipe(d, dir) {
  d.busy = true;
  const mid = d.w / 2;
  d.snow.layer().removeAllAnimations();
  move(d.snow, 'position.x', mid, mid + dir * d.w * 1.2, 0.35);
  after(1, () => {
    try { grow(d); d.swipe.setContentOffset_([100, 0]); d.busy = false; }
    catch (e) { log('Snow wipe: ' + e); }
  });
}

// name, отступ по бокам, насколько опустить, высота холмика
const KINDS = [
  ['SBDockView', 0.06, 10, 16],
  ['CSProminentTimeView', 0.13, 27, 13],
  ['CSQuickActionsButton', 0.08, 18, 11],
];

function layout() {
  for (const [name, inset, drop, height] of KINDS) {
    try {
      const home = name === 'SBDockView';
      for (const src of Array.from(views(name))) {
        if (!src.window()) continue;
        const host = home ? src.superview()
          : Array.from(views('CSCoverSheetView')).find(h => h.window() && h.window().isEqual_(src.window()));
        if (!host) continue;
        const [, , bw, bh] = src.bounds();
        const [x, y, w] = src.convertRect_toView_([0, 0, bw, bh], host);
        // мелкие служебные копии часов и даты пропускаем
        if (name === 'CSProminentTimeView' && (bh < 60 || y < 40)) continue;
        const width = w * (1 - 2 * inset);
        if (width < 20) continue;
        let d = drifts.find(v => v.src.isEqual_(src));
        if (d && (Math.abs(d.w - width) > 2 || !d.host.isEqual_(host))) {
          removeDrift(d);
          drifts = drifts.filter(v => v !== d);
          d = null;
        }
        if (!d) {
          d = makeDrift(src, host, width, height);
          drifts.push(d);
          log('Snow drift ' + name + ' x=' + Math.round(x) + ' y=' + Math.round(y) + ' w=' + Math.round(w) + ' h=' + Math.round(bh));
        }
        const frame = [x + w * inset, y + drop - ZONE, width, ZONE];
        d.box.setFrame_(frame);
        d.swipe.setFrame_(frame);
        host.bringSubviewToFront_(d.box);
        host.bringSubviewToFront_(d.swipe);
      }
    } catch (e) { log('Snow drift ' + name + ': ' + e); }
  }
}

function updateDrifts() {
  if (!enabled || !(pref('drift') ?? true)) return;
  if (tick++ % 5 === 0) layout(); // положение проверяем редко
  for (const d of drifts) {
    if (d.busy) continue;
    const shift = d.swipe.contentOffset()[0] - 100;
    if (Math.abs(shift) > 6) wipe(d, shift > 0 ? -1 : 1);
  }
}

function clear() {
  drifts.forEach(removeDrift);
  drifts = [];
  tick = 0;
  for (const l of layers) {
    try { l.box.removeFromSuperview(); } catch (e) { log('Snow: ' + e); }
  }
  layers = [];
}

function rebuild() { clear(); scan(); }

function toggle(on) {
  enabled = on;
  rebuild();
  if (!on) return;
  log('Snow 1.4.0: on, layers=' + layers.length + ' drift=' + pref('drift'));
  try { updateDrifts(); } catch (e) { log('Snow drift start: ' + e); }
}

onPrefs(rebuild);
onSwitch(toggle);
toggle(true);
let beat = 0;
every(1, () => {
  if (beat++ % 3 === 0) scan();
  try { updateDrifts(); } catch (e) { log('Snow drift loop: ' + e); }
});
