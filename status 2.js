// Mtech Status: что показывать в статус-баре.
// Только меняет прозрачность и не хранит ссылки на элементы между проходами.
let enabled = false;
const on = key => Boolean(pref(key) ?? true);

function each(name, fn) {
  try {
    for (const view of Array.from(views(name))) {
      if (view.window()) fn(view);
    }
  } catch (e) { log('Status ' + name + ': ' + e); }
}

function kindOf(text) {
  if (/^\d{1,2}[:.]\d{2}/.test(text)) return 'time';
  if (/^(LTE\+?|5G[+A-Z]*|4G\+?|3G|E|G)$/i.test(text)) return 'net';
  return text ? 'carrier' : null;
}

const show = (view, visible) => view.setAlpha_(visible ? 1 : 0);

function apply() {
  each('STUIStatusBarStringView', view => {
    const kind = kindOf(String(view.text() ?? ''));
    if (kind) show(view, !enabled || on(kind));
  });
  const groups = {
    cell: 'STUIStatusBarCellularSignalView',
    wifi: 'STUIStatusBarWifiSignalView',
    battery: '_UIBatteryView',
  };
  for (const key in groups) each(groups[key], view => show(view, !enabled || on(key)));
  each('STUIStatusBarDualCellularSignalView', view => show(view, !enabled || on('cell')));
}

function toggle(state) {
  enabled = state;
  apply();
  log('Status 1.1.0: ' + (state ? 'on' : 'off'));
}

onPrefs(apply);
onSwitch(toggle);
toggle(true);
every(2, () => { if (enabled) apply(); });
