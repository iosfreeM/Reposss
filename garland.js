// Mtech Garland: новогодняя гирлянда. Строится один раз, мигает средствами iOS.
const TAG = 26123101;
let enabled = false;
const COLORS = [[1, 0.23, 0.19], [1, 0.8, 0], [0.2, 0.85, 0.35], [0.2, 0.6, 1], [1, 0.35, 0.8]];

function num(key, def, min, max) {
  const n = Number(pref(key) ?? def);
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : def));
}

function dot(parent, x, y, w, h, color) {
  const v = cls('UIView').alloc().initWithFrame_([x - w / 2, y - h / 2, w, h]);
  v.setBackgroundColor_(color);
  v.layer().setCornerRadius_(Math.min(w, h) / 2);
  parent.addSubview_(v);
  return v;
}

function blink(view, index, time) {
  const a = cls('CAKeyframeAnimation').animationWithKeyPath_('opacity');
  a.setValues_([1, 0.25, 1]);
  a.setDuration_(time);
  a.setTimeOffset_((index % 3) * time / 3); // огоньки бегут по очереди
  a.setRepeatCount_(100000);
  a.setRemovedOnCompletion_(false);
  view.layer().addAnimation_forKey_(a, 'garland');
}

function build(width) {
  const count = Math.round(num('bulbs', 18, 9, 30));
  const size = num('size', 10, 6, 16);
  const time = num('speed', 2, 1, 6);
  const box = cls('UIView').alloc().initWithFrame_([0, num('top', 48, 0, 200), width, 60]);
  box.setTag_(TAG);
  box.setUserInteractionEnabled_(false);
  // провод провисает тремя волнами
  const sag = x => 4 + 18 * Math.abs(Math.sin(Math.PI * 3 * x / width));
  const wire = cls('UIColor').colorWithRed_green_blue_alpha_(0.1, 0.35, 0.15, 1);
  for (let x = 0; x <= width; x += 5) dot(box, x, sag(x), 4, 2.5, wire);
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * width / count;
    const [r, g, b] = COLORS[i % COLORS.length];
    const y = sag(x) + size * 0.7;
    const bulb = cls('UIView').alloc().initWithFrame_([x - size, y - size, size * 2, size * 2]);
    const color = a => cls('UIColor').colorWithRed_green_blue_alpha_(r, g, b, a);
    dot(bulb, size, size, size * 1.9, size * 2, color(0.25)); // свечение
    dot(bulb, size, size, size * 0.8, size * 1.2, color(1));
    box.addSubview_(bulb);
    blink(bulb, i, time);
  }
  return box;
}

function hosts() {
  const list = Array.from(views('CSCoverSheetView')).map(v => [v, false]);
  for (const v of Array.from(views('SBHomeScreenView'))) list.push([v, true]);
  return list;
}

// rebuild=false только добавляет гирлянду туда, где её нет
function apply(rebuild) {
  try {
    for (const [host, home] of hosts()) {
      const old = host.viewWithTag_(TAG);
      const wanted = enabled && (!home || Boolean(pref('home') ?? true));
      if (old && (rebuild || !wanted)) old.removeFromSuperview();
      else if (old) continue;
      if (!wanted) continue;
      const box = build(host.bounds()[2]);
      if (home) host.insertSubview_atIndex_(box, 0); // за значками
      else host.addSubview_(box);
    }
  } catch (e) { log('Garland: ' + e); }
}

function toggle(state) {
  enabled = state;
  apply(true);
  log('Garland 1.0.0: ' + (state ? 'on' : 'off'));
}

onPrefs(() => apply(true));
onSwitch(toggle);
toggle(true);
every(5, () => { if (enabled) apply(false); });
