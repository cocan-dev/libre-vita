// Themes: dark / light / auto, accent colours, and seasonal looks. Preferences are not secret, so they
// live in localStorage and are applied before the first paint.

const KEY = 'lv.prefs';
export const ACCENTS = [['Mint', '#6EE7A8'], ['Sky', '#7CC4FF'], ['Amber', '#F5B74F'], ['Coral', '#FF9A8A'], ['Violet', '#B9A2FF'], ['Rose', '#F28DB8']];
export const THEME_NAMES = ['Standard', 'Seasonal', 'Christmas', "New Year's Eve"];
export const MODES = ['Dark', 'Light', 'Auto'];

export function loadPrefs() {
  try { return Object.assign({ mode: 'Dark', theme: 'Standard', accent: 'Mint' }, JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch (e) { return { mode: 'Dark', theme: 'Standard', accent: 'Mint' }; }
}
export function savePrefs(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* ignore */ } }

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c) => '#' + c.map((v) => ('0' + Math.round(v).toString(16)).slice(-2)).join('');
const shade = (h, f) => rgb2hex(hex2rgb(h).map((v) => v * (1 - f)));
const lum = (h) => { const c = hex2rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const DARK = { bg: '#0E1311', card: '#172019', raised: '#1F2A23', line: '#2A372F', line2: '#223028', text: '#EAF1EC', muted: '#9FB0A6', nav: '#121A16', ph: '#7C8D83' };
const LIGHT = { bg: '#F3F6F4', card: '#FFFFFF', raised: '#E9EFEB', line: '#D3DCD6', line2: '#E1E8E3', text: '#121C17', muted: '#4F6057', nav: '#FFFFFF', ph: '#66776D' };
const STD_D = { 'tg-bg': '#143021', 'tg-fg': '#6EE7A8', 'ta-bg': '#3A2D0F', 'ta-fg': '#F5B74F', 'ta-bd': '#5A4A1E', 'tr-bg': '#3A1A1A', 'tr-fg': '#FF9A8A', 'bad-bg': '#2A1816', 'bad-fg': '#FF8A7A', 'bad-bd': '#5A2E28' };
const STD_L = { 'tg-bg': '#D6F2E2', 'tg-fg': '#11613A', 'ta-bg': '#FBE9C4', 'ta-fg': '#7A4D00', 'ta-bd': '#E3C173', 'tr-bg': '#FBDADA', 'tr-fg': '#9A2222', 'bad-bg': '#FDE8E5', 'bad-fg': '#A32A1B', 'bad-bd': '#EDB4AB' };
const THEMES = {
  xmas: {
    dark: { bg: '#0B1610', card: '#12231A', raised: '#1A3023', line: '#2C4A38', line2: '#223A2C', text: '#F4F8F2', muted: '#A8BFB0', nav: '#0E1B14', ph: '#7F9686', accent: '#D13B41', rgb: '216,68,74', rgb2: '40,160,90' },
    light: { bg: '#FFF7F3', card: '#FFFFFF', raised: '#FBEAE4', line: '#E8D0C7', line2: '#F1DFD8', text: '#2B1613', muted: '#6D4F48', nav: '#FFFFFF', ph: '#7A5F58', accent: '#C42B31', rgb: '196,43,49', rgb2: '30,140,80' }
  },
  nye: {
    dark: { bg: '#090B15', card: '#111528', raised: '#1A1F3D', line: '#2B3159', line2: '#212649', text: '#F6F3E8', muted: '#AAB0CC', nav: '#0D1022', ph: '#8087A8', accent: '#F2C94C', rgb: '242,201,76', rgb2: '120,130,255' },
    light: { bg: '#FBF8ED', card: '#FFFFFF', raised: '#F3EDD9', line: '#E3D9B7', line2: '#EDE5CB', text: '#1F1B0D', muted: '#645C42', nav: '#FFFFFF', ph: '#756D52', accent: '#C49512', rgb: '196,149,18', rgb2: '90,100,220' }
  }
};

/** Which look is active today: 'std' | 'xmas' | 'nye' */
export function seasonOf(now = new Date()) {
  const mo = now.getMonth() + 1, dd = now.getDate();
  if (mo === 12 && dd <= 26) return 'xmas';
  if ((mo === 12 && dd >= 27) || (mo === 1 && dd <= 2)) return 'nye';
  return 'std';
}

export function resolve(prefs, now = new Date()) {
  const prefersLight = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
  const isLight = prefs.mode === 'Light' || (prefs.mode === 'Auto' && prefersLight);
  const key = prefs.theme === 'Christmas' ? 'xmas' : (prefs.theme === "New Year's Eve" ? 'nye' : (prefs.theme === 'Seasonal' ? seasonOf(now) : 'std'));
  return { isLight, key };
}

export function applyTheme(prefs = loadPrefs(), root = document.documentElement) {
  const { isLight, key } = resolve(prefs);
  const pal = key === 'std'
    ? Object.assign({}, isLight ? LIGHT : DARK, isLight ? STD_L : STD_D)
    : Object.assign({}, THEMES[key][isLight ? 'light' : 'dark'], isLight ? STD_L : STD_D);
  const base = (ACCENTS.find((a) => a[0] === prefs.accent) || ACCENTS[0])[1];
  const fill = key === 'std' ? (isLight ? shade(base, 0.12) : base) : pal.accent;
  const ink = isLight ? shade(fill, 0.4) : fill;
  const on = contrast('#06130C', fill) >= contrast('#FFFFFF', fill) ? '#06130C' : '#FFFFFF';
  let deco = 'none';
  if (key !== 'std') {
    const T = THEMES[key][isLight ? 'light' : 'dark'];
    const dots = [[40, 60, 2], [150, 30, 2], [280, 90, 1.5], [335, 40, 2], [90, 125, 1.5], [215, 150, 1.5]]
      .map((d) => 'radial-gradient(' + d[2] + 'px ' + d[2] + 'px at ' + d[0] + 'px ' + d[1] + 'px, rgba(' + (isLight ? T.rgb : (key === 'xmas' ? '255,255,255' : T.rgb)) + ',' + (isLight ? 0.45 : 0.75) + '), transparent)').join(',');
    deco = 'radial-gradient(90% 38% at 50% -8%, rgba(' + T.rgb + ',' + (isLight ? 0.16 : 0.28) + '), transparent 72%),radial-gradient(60% 26% at 100% 0%, rgba(' + T.rgb2 + ',' + (isLight ? 0.1 : 0.18) + '), transparent 72%),' + dots;
  }
  for (const k of Object.keys(pal)) if (!['accent', 'rgb', 'rgb2'].includes(k)) root.style.setProperty('--' + k, pal[k]);
  root.style.setProperty('--accent', fill);
  root.style.setProperty('--accent-ink', ink);
  root.style.setProperty('--on', on);
  root.style.setProperty('--deco', deco);
  root.style.setProperty('color-scheme', isLight ? 'light' : 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', pal.bg);
  return { isLight, key, accentLocked: key !== 'std' };
}

export function seasonText(prefs = loadPrefs()) {
  const { key } = resolve(prefs);
  return key === 'xmas' ? 'Merry Christmas' : (key === 'nye' ? 'Happy New Year' : '');
}
