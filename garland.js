// Mtech Garland: новогодняя гирлянда. Строится один раз, мигает средствами iOS.
const TAG = 26123101;
let enabled = false;
const COLORS = [[1, 0.23, 0.19], [1, 0.8, 0], [0.2, 0.85, 0.35], [0.2, 0.6, 1], [1, 0.35, 0.8]];

function num(key, def, min, max) {
  const n = Number(pref(key) ?? def);
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : def));
}

const rgb = (r, g, b, a) => cls('UIColor').colorWithRed_green_blue_alpha_(r, g, b, a);

function oval(parent, x, y, w, h, color, radius) {
  const v = cls('UIView').alloc().initWithFrame_([x - w / 2, y - h / 2, w, h]);
  v.setBackgroundColor_(color);
  v.layer().setCornerRadius_(radius ?? Math.min(w, h) / 2);
  parent.addSubview_(v);
  return v;
}

function blink(view, from, to, index, time) {
  const a = cls('CAKeyframeAnimation').animationWithKeyPath_('opacity');
  a.setValues_([from, to, from]);
  a.setDuration_(time);
  a.setTimeOffset_((index % 3) * time / 3); // огоньки бегут по очереди
  a.setRepeatCount_(100000);
  a.setRemovedOnCompletion_(false);
  view.layer().addAnimation_forKey_(a, 'garland');
}

function makeBulb(box, x, top, size, color, index, time) {
  const [r, g, b] = color;
  const w = size * 3, mid = size * 1.5;
  const bulb = cls('UIView').alloc().initWithFrame_([x - mid, top - 2, w, w]);
  const cy = size * 1.35; // центр стекла

  // мягкое свечение из трёх слоёв
  const glow = cls('UIView').alloc().initWithFrame_([0, 0, w, w]);
  for (const [k, a] of [[2.8, 0.08], [2.1, 0.13], [1.5, 0.2]]) {
    oval(glow, mid, cy, size * k, size * k, rgb(r, g, b, a));
  }
  bulb.addSubview_(glow);

  // стекло: тело, светлая сердцевина и блик
  const glass = cls('UIView').alloc().initWithFrame_([0, 0, w, w]);
  oval(glass, mid, cy, size * 0.82, size * 1.3, rgb(r, g, b, 1));
  oval(glass, mid, cy + size * 0.1, size * 0.46, size * 0.8,
    rgb(r * 0.4 + 0.6, g * 0.4 + 0.6, b * 0.4 + 0.6, 0.75));
  oval(glass, mid - size * 0.18, cy - size * 0.27, size * 0.17, size * 0.34, rgb(1, 1, 1, 0.95));
  bulb.addSubview_(glass);

  // цоколь с насечкой
  const cap = size * 0.58;
  oval(bulb, mid, size * 0.55, cap, size * 0.48, rgb(0.16, 0.2, 0.18, 1), 2);
  oval(bulb, mid, size * 0.55, cap, 1, rgb(0.55, 0.6, 0.56, 1), 0);

  box.addSubview_(bulb);
  blink(glow, 1, 0.08, index, time);
  blink(glass, 1, 0.5, index, time);
}

function build(width) {
  const count = Math.round(num('bulbs', 16, 9, 30));
  const size = num('size', 12, 8, 18);
  const time = num('speed', 2, 1, 6);
  const box = cls('UIView').alloc().initWithFrame_([0, num('top', 48, 0, 200), width, 80]);
  box.setTag_(TAG);
  box.setUserInteractionEnabled_(false);
  // провод провисает тремя волнами
  const sag = x => 4 + 18 * Math.abs(Math.sin(Math.PI * 3 * x / width));

  // витой провод из двух жил, один раз отрисованный в картинку
  const wire = cls('UIView').alloc().initWithFrame_([0, 0, width, 30]);
  const dark = rgb(0.07, 0.24, 0.12, 1), light = rgb(0.2, 0.48, 0.24, 1);
  for (let x = 0; x <= width; x += 4) {
    const twist = 1.4 * Math.sin(x / 5);
    oval(wire, x, sag(x) + twist, 5, 2.4, dark);
    oval(wire, x, sag(x) - twist, 5, 1.8, light);
  }
  wire.layer().setRasterizationScale_(3);
  wire.layer().setShouldRasterize_(true);
  box.addSubview_(wire);

  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * width / count;
    makeBulb(box, x, sag(x), size, COLORS[i % COLORS.length], i, time);
  }
  return box;
}

// rebuild=false только добавляет гирлянду туда, где её нет
function apply(rebuild) {
  try {
    for (const host of Array.from(views('CSCoverSheetView'))) {
      const old = host.viewWithTag_(TAG);
      if (old && (rebuild || !enabled)) old.removeFromSuperview();
      else if (old) continue;
      if (enabled) host.addSubview_(build(host.bounds()[2]));
    }
  } catch (e) { log('Garland: ' + e); }
}

// убираем то, что прошлая версия повесила на домашний экран
function cleanHome() {
  try {
    for (const host of Array.from(views('SBHomeScreenView'))) {
      const old = host.viewWithTag_(TAG);
      if (old) old.removeFromSuperview();
    }
  } catch (e) { log('Garland: ' + e); }
}

function toggle(state) {
  enabled = state;
  cleanHome();
  apply(true);
  log('Garland 1.1.0: ' + (state ? 'on' : 'off'));
}

onPrefs(() => apply(true));
onSwitch(toggle);
toggle(true);
every(5, () => { if (enabled) apply(false); });
