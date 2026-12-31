// Mtech Status: что показывать в статус-баре
const MY_TEXT = 'Mtech 👻'; // свой текст вместо времени
let enabled = false;
let seen = []; // {view, kind, text} для надписей

const on = (key, def) => Boolean(pref(key) ?? def);

function all(name) {
  try { return Array.from(views(name)); }
  catch (e) { log('Status ' + name + ': ' + e); return []; }
}

function kindOf(text) {
  if (/^\d{1,2}[:.]\d{2}/.test(text)) return 'time';
  if (/^(LTE\+?|5G[+A-Z]*|4G\+?|3G|E|G)$/i.test(text)) return 'net';
  return text ? 'carrier' : null;
}

const show = (view, visible) => view.setAlpha_(visible ? 1 : 0);

function labels() {
  for (const view of all('STUIStatusBarStringView')) {
    try {
      const text = String(view.text() ?? '');
      let item = seen.find(s => s.view.isEqual_(view));
      const kind = text === MY_TEXT && item ? item.kind : kindOf(text);
      if (!kind) continue;
      if (!item) { item = { view }; seen.push(item); }
      item.kind = kind;
      if (text !== MY_TEXT) item.text = text;

      if (kind === 'time') {
        const custom = enabled && on('mytext', false);
        if (custom && text !== MY_TEXT) {
          view.setAdjustsFontSizeToFitWidth_(true);
          view.setText_(MY_TEXT);
        } else if (!custom && text === MY_TEXT) view.setText_(item.text);
      }
      show(view, !enabled || on(kind, true));
    } catch (e) { log('Status label: ' + e); }
  }
}

function icons() {
  const groups = [
    ['cell', ['STUIStatusBarCellularSignalView', 'STUIStatusBarDualCellularSignalView']],
    ['wifi', ['STUIStatusBarWifiSignalView']],
    ['battery', ['_UIBatteryView']],
  ];
  for (const [key, names] of groups) {
    for (const name of names) {
      for (const view of all(name)) {
        try { show(view, !enabled || on(key, true)); }
        catch (e) { log('Status ' + key + ': ' + e); }
      }
    }
  }
}

function apply() { labels(); icons(); }

function toggle(state) {
  enabled = state;
  apply();
  if (state) log('Status 1.0.0: on, labels=' + seen.length);
}

onPrefs(apply);
onSwitch(toggle);
toggle(true);
every(1, () => { if (enabled) apply(); });
