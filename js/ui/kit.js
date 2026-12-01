// Shared UI pieces and the navigation hooks that app.js fills in.
import { h, icon } from '../util.js';

/** app.js assigns these at start-up so screens can call them without circular imports. */
export const nav = {
  go: (screen, params) => {}, back: () => {}, tab: (screen) => {}, render: () => {},
  toast: (msg) => {}, sheet: (el) => {}, closeSheet: () => {}, params: () => ({})
};

export function header(title, { back = true, right = null, sub = null } = {}) {
  return h('div', { class: 'row' },
    back ? h('button', { class: 'ib', 'aria-label': 'Back', onClick: () => nav.back() }, icon('back')) : null,
    h('div', { class: 'grow' }, h('h1', { class: back ? 'h1 sm' : 'h1' }, title), sub ? h('div', { class: 'sub' }, sub) : null),
    right);
}

export function chip(label, on, onClick, extra = {}) {
  return h('button', Object.assign({ class: 'chip' + (on ? ' on' : ''), onClick, 'aria-pressed': on ? 'true' : 'false' }, extra), label);
}

export function chips(options, current, onPick, { scroll = false, tight = true } = {}) {
  return h('div', { class: 'chips' + (scroll ? ' hs' : '') + (tight ? ' tight' : '') },
    options.map((o) => {
      const [val, label] = Array.isArray(o) ? o : [o, o];
      return chip(label, val === current, () => onPick(val));
    }));
}

export function labeled(text, el, cls = '') {
  return h('div', { class: cls }, h('div', { class: 'sub mt12' }, text), el);
}

export function sectionTitle(t) { return h('div', { class: 'h2' }, t); }

export function toggle(on, label, onClick) {
  return h('button', { class: 'sw' + (on ? ' on' : ''), role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': label, onClick });
}

/** Bottom sheet with title, optional text and children. */
export function sheetBox(title, ...kids) {
  return h('div', { class: 'sheet', onClick: (e) => { if (e.target.classList.contains('sheet')) nav.closeSheet(); } },
    h('div', { role: 'dialog', 'aria-label': title }, h('b', { style: 'font-size:18px' }, title), ...kids));
}

export function confirmSheet({ title, text, confirm = 'OK', danger = false, onConfirm, cancel = 'Cancel' }) {
  nav.sheet(sheetBox(title,
    text ? h('div', { class: 'sub mt6' }, text) : null,
    h('button', { class: 'btn' + (danger ? ' bad' : ''), onClick: () => { nav.closeSheet(); onConfirm(); } }, confirm),
    h('button', { class: 'btn ghost', onClick: () => nav.closeSheet() }, cancel)));
}

export function numberInput(opts) {
  return h('input', Object.assign({ class: 'inp', inputmode: 'decimal', autocomplete: 'off' }, opts));
}

/** Parse a decimal typed by the user. Accepts a comma. Returns NaN when empty or not a number. */
export function num(v) {
  if (v == null) return NaN;
  const s = String(v).trim().replace(',', '.');
  return s === '' ? NaN : Number(s);
}
