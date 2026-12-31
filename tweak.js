// Mtech Snow: снег на экране блокировки и домашнем экране
const TAG = 26123100;
let enabled = false;
let lastReport = '';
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
    count: Math.round(num('count', 60, 20, 120)),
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
const ZONE = 40; // высота полосы сугроба и зоны смахивания
let drifts = []; // {src, host, snow, swipe, n, w}

function isHome(v) { return views('SBHomeScreenView').some(h => h.isEqual_(v)); }

function removeDrift(d) {
  try { d.snow.removeFromSuperview(); d.swipe.removeFromSuperview(); }
  catch (e) { log('Snow: ' + e); }
}

function makeDrift(src, host, w) {
  const snow = cls('UIView').alloc().initWithFrame_([0, 0, w, ZONE]);
  snow.setUserInteractionEnabled_(false);
  // прозрачный скролл ловит смахивание
  const swipe = cls('UIScrollView').alloc().initWithFrame_([0, 0, w, ZONE]);
  swipe.setContentSize_([w + 200, ZONE]);
  swipe.setContentOffset_([100, 0]);
  swipe.setShowsHorizontalScrollIndicator_(false);
  host.addSubview_(snow);
  host.addSubview_(swipe);
  return { src, host, snow, swipe, n: 0, w };
}

function addPuff(d, max) {
  const size = 9 + Math.random() * 11;
  const x = Math.random() * Math.max(1, d.w - size);
  const hill = Math.sin(Math.PI * (x + size / 2) / d.w); // выше к середине
  const lift = Math.random() * 14 * (d.n / max) * hill;
  const puff = cls('UIView').alloc().initWithFrame_([x, ZONE - size * 0.45 - lift, size, size * 0.65]);
  puff.setBackgroundColor_(cls('UIColor').whiteColor());
  puff.layer().setCornerRadius_(size * 0.32);
  d.snow.addSubview_(puff);
  d.n++;
}

function wipe(d) {
  for (const p of Array.from(d.snow.subviews())) p.removeFromSuperview();
  d.n = 0;
  d.swipe.setContentOffset_([100, 0]);
}

function targets() {
  const list = [];
  const add = (name, inset, drop) => {
    let found = [];
    try { found = Array.from(views(name)); }
    catch (e) { log('Snow views ' + name + ': ' + e); }
    for (const v of found) list.push({ src: v, inset, drop, home: name === 'SBDockView' });
    return found.length;
  };
  const dock = add('SBDockView', 0.06, 8);
  let clock = add('CSProminentTimeView', 0.08, 8);
  if (!clock) clock = add('SBFLockScreenDateView', 0.18, 14);
  const buttons = add('CSQuickActionsButton', 0.04, 5);
  const report = 'dock=' + dock + ' clock=' + clock + ' buttons=' + buttons;
  if (report !== lastReport) { log('Snow: ' + report); lastReport = report; }
  return list;
}

function updateDrifts() {
  if (!enabled || !(pref('drift') ?? true)) return;
  const seconds = num('driftTime', 40, 10, 120);
  for (const t of targets()) {
    try {
      let d = drifts.find(x => x.src.isEqual_(t.src));
      if (!t.src.window()) continue;
      const host = t.home ? t.src.superview()
        : Array.from(views('CSCoverSheetView')).find(h => h.window() && h.window().isEqual_(t.src.window()));
      if (!host) continue;
      const [, , bw, bh] = t.src.bounds();
      const [x, y, w] = t.src.convertRect_toView_([0, 0, bw, bh], host);
      const width = w * (1 - 2 * t.inset);
      if (width < 20) continue;
      if (d && (Math.abs(d.w - width) > 2 || !d.host.isEqual_(host))) {
        removeDrift(d);
        drifts = drifts.filter(x => x !== d);
        d = null;
      }
      if (!d) { d = makeDrift(t.src, host, width); drifts.push(d); }
      const frame = [x + w * t.inset, y + t.drop - ZONE, width, ZONE];
      d.snow.setFrame_(frame);
      d.swipe.setFrame_(frame);
      host.bringSubviewToFront_(d.snow);
      host.bringSubviewToFront_(d.swipe);

      if (Math.abs(d.swipe.contentOffset()[0] - 100) > 6) { wipe(d); continue; }
      const max = Math.min(90, Math.round(width / 3.5));
      d.todo = (d.todo || 0) + max / seconds;
      while (d.todo >= 1 && d.n < max) { addPuff(d, max); d.todo--; }
    } catch (e) { log('Snow drift: ' + e); }
  }
}

function clear() {
  drifts.forEach(removeDrift);
  drifts = [];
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
  log('Snow 1.3.0: on, layers=' + layers.length + ' drift=' + pref('drift'));
  lastReport = '';
  try { updateDrifts(); } catch (e) { log('Snow drift start: ' + e); }
}

onPrefs(rebuild);
onSwitch(toggle);
toggle(true);
every(1, () => {
  scan();
  try { updateDrifts(); } catch (e) { log('Snow drift loop: ' + e); }
});
