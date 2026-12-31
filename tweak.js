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

function isHome(v) { return views('SBHomeScreenView').some(h => h.isEqual_(v)); }

function clear() {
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
  log('Snow 1.5.0: on, layers=' + layers.length);
}

onPrefs(rebuild);
onSwitch(toggle);
toggle(true);
every(2, scan);
