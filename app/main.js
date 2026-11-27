// DompetKeluarga — router hash + semua kontrol halaman. Setiap kontrol
// benar-benar bekerja: ganti bulan, saring kategori, cari transaksi, tambah /
// ubah / hapus transaksi, ubah anggaran, tambah tabungan, dan tandai tagihan
// lunas — semuanya me-render ulang halaman dari state yang sama, tanpa
// permintaan jaringan.

import { VIEWS, navLinks, monthLabel } from './views.js';
import { TRANSACTIONS, BUDGETS, GOALS, BILLS, DEFAULT_MONTH, CATEGORIES, INCOME_LABELS } from './data.js';

let nextId = 1000;
const seedTx = TRANSACTIONS.map((t) => ({ ...t, id: `t${nextId++}` }));

const today = DEFAULT_MONTH + '-26';

const state = {
  route: '',
  month: DEFAULT_MONTH,
  filterCat: 'semua',
  query: '',
  editId: null,
  form: { d: today, ket: '', kat: 'belanja', jenis: 'keluar', jml: '' },
  transactions: seedTx,
  budgets: { ...BUDGETS },
  goals: GOALS.map((g) => ({ ...g })),
  bills: BILLS.map((b) => ({ ...b })),
};

const viewEl = document.getElementById('view');
const navEl = document.getElementById('main-nav');

function routeFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  const route = hash.split('/')[0];
  return Object.prototype.hasOwnProperty.call(VIEWS, route) ? route : '';
}

function render() {
  state.route = routeFromHash();
  navEl.innerHTML = navLinks(state.route);
  viewEl.innerHTML = VIEWS[state.route](state);
  document.title = state.route
    ? `DompetKeluarga — ${navEl.querySelector('.active').textContent} · Anggaran Rumah Tangga`
    : 'DompetKeluarga — Anggaran Rumah Tangga';
  window.scrollTo(0, 0);
}

function blankForm() {
  return { d: state.month + '-26', ket: '', kat: 'belanja', jenis: 'keluar', jml: '' };
}

window.addEventListener('hashchange', render);

// Ketikan di kolom cari / isian form: simpan ke state tanpa me-render ulang
// supaya fokus dan kursor tidak hilang. Pencarian me-render ulang dengan
// jeda (debounce) supaya daftar ikut tersaring selagi mengetik.
let searchTimer = null;
viewEl.addEventListener('input', (event) => {
  const el = event.target;
  if (el.dataset.control === 'search') {
    state.query = el.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      render();
      const s = viewEl.querySelector('input[data-control="search"]');
      if (s) {
        s.focus();
        try { s.setSelectionRange(s.value.length, s.value.length); } catch { /* abaikan */ }
      }
    }, 150);
    return;
  }
  if (el.closest('#tx-form')) {
    state.form[el.name] = el.value;
  }
});

viewEl.addEventListener('change', (event) => {
  const el = event.target;
  if (el.dataset.control === 'month') {
    state.month = el.value;
    state.filterCat = 'semua';
    state.query = '';
    state.editId = null;
    state.form = blankForm();
    render();
    return;
  }
  if (el.dataset.control === 'tx-jenis') {
    state.form.jenis = el.value;
    state.form.kat = el.value === 'masuk' ? 'gaji' : 'belanja';
    render();
  }
});

viewEl.addEventListener('submit', (event) => {
  const form = event.target.closest('[data-control="tx-form"]');
  if (!form) return;
  event.preventDefault();
  const fd = new FormData(form);
  const rec = {
    d: String(fd.get('d')),
    ket: String(fd.get('ket')).trim(),
    jenis: String(fd.get('jenis')),
    kat: String(fd.get('kat')),
    jml: Math.max(1, Math.round(Number(fd.get('jml')) || 0)),
  };
  if (!rec.ket || !rec.d || !rec.jml) return;
  if (state.editId) {
    const t = state.transactions.find((x) => x.id === state.editId);
    if (t) Object.assign(t, rec);
    state.editId = null;
  } else {
    state.transactions.push({ ...rec, id: `t${nextId++}` });
  }
  state.month = rec.d.slice(0, 7);
  state.form = blankForm();
  render();
});

viewEl.addEventListener('click', (event) => {
  const el = event.target.closest('[data-control]');
  if (!el) return;
  const control = el.dataset.control;

  if (control === 'filter') {
    state.filterCat = el.dataset.value;
    render();
  }
  if (control === 'cancel-edit') {
    state.editId = null;
    state.form = blankForm();
    render();
  }
  if (control === 'edit-tx') {
    const t = state.transactions.find((x) => x.id === el.dataset.id);
    if (!t) return;
    state.editId = t.id;
    state.form = { d: t.d, ket: t.ket, kat: t.kat, jenis: t.jenis, jml: String(t.jml) };
    state.month = t.d.slice(0, 7);
    render();
    const input = viewEl.querySelector('#tx-form input[name="ket"]');
    if (input) input.focus();
  }
  if (control === 'del-tx') {
    state.transactions = state.transactions.filter((x) => x.id !== el.dataset.id);
    if (state.editId === el.dataset.id) {
      state.editId = null;
      state.form = blankForm();
    }
    render();
  }
  if (control === 'save-budget') {
    const card = el.closest('.budget-card');
    const input = card && card.querySelector('input[type="number"]');
    const val = input ? Math.max(0, Math.round(Number(input.value) || 0)) : 0;
    state.budgets[el.dataset.cat] = val;
    render();
  }
  if (control === 'add-goal') {
    const card = el.closest('.goal-card');
    const input = card && card.querySelector('input[type="number"]');
    const val = input ? Math.max(0, Math.round(Number(input.value) || 0)) : 0;
    if (val > 0) {
      const g = state.goals.find((x) => x.id === el.dataset.goal);
      if (g) g.saved = Math.min(g.target, g.saved + val);
    }
    render();
  }
  if (control === 'toggle-bill') {
    const b = state.bills.find((x) => x.id === el.dataset.id);
    if (b) b.paid = !b.paid;
    render();
  }
});

render();
