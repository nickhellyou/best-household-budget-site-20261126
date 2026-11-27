// DompetKeluarga — satu fungsi render per halaman. Semua angka dihitung dari
// state (transaksi, anggaran, target, tagihan), jadi halaman tidak pernah
// menampilkan angka yang tidak ada sumbernya.

import { MONTHS, CATEGORIES, INCOME_LABELS, FAMILY } from './data.js';
import { fmtRp, donut, groupedBars, hbars, lineChart } from './charts.js';

export function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

export const NAV = [
  { route: '', label: 'Beranda' },
  { route: 'transaksi', label: 'Transaksi' },
  { route: 'anggaran', label: 'Anggaran' },
  { route: 'tabungan', label: 'Tabungan' },
  { route: 'tagihan', label: 'Tagihan' },
  { route: 'laporan', label: 'Laporan' },
];

export function navLinks(active) {
  return NAV.map((n) => `<a href="#/${n.route}" class="${n.route === active ? 'active' : ''}">${n.label}</a>`).join('');
}

function monthOptions(selected) {
  return MONTHS.map((m) => `<option value="${m.key}" ${m.key === selected ? 'selected' : ''}>${m.label}</option>`).join('');
}

export function monthLabel(key) {
  const m = MONTHS.find((x) => x.key === key);
  return m ? m.label : key;
}

function catLabel(key) {
  if (INCOME_LABELS[key]) return INCOME_LABELS[key];
  const c = CATEGORIES.find((x) => x.key === key);
  return c ? c.label : key;
}

function catColor(key) {
  const c = CATEGORIES.find((x) => x.key === key);
  return c ? c.color : '#8a8f98';
}

// ---- perhitungan bersama ----

export function monthTx(state, month) {
  return state.transactions.filter((t) => t.d.startsWith(month));
}

export function monthSummary(state, month) {
  const tx = monthTx(state, month);
  let income = 0;
  let expense = 0;
  const byCat = {};
  for (const t of tx) {
    if (t.jenis === 'masuk') income += t.jml;
    else {
      expense += t.jml;
      byCat[t.kat] = (byCat[t.kat] || 0) + t.jml;
    }
  }
  return { tx, income, expense, left: income - expense, byCat };
}

export function history(state) {
  return MONTHS.map((m) => {
    const s = monthSummary(state, m.key);
    return { label: m.short, income: s.income, expense: s.expense, left: s.left };
  });
}

function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${names[m - 1]} ${y}`;
}

function progressBar(pct, tone) {
  const p = Math.max(0, Math.min(100, pct));
  return `<div class="bar"><div class="bar-fill ${tone}" style="width:${p.toFixed(1)}%"></div></div>`;
}

// ---- Beranda ----

function home(state) {
  const s = monthSummary(state, state.month);
  const hist = history(state);
  const cats = CATEGORIES.map((c) => ({ ...c, value: s.byCat[c.key] || 0 }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  const saveRate = s.income > 0 ? Math.round((s.left / s.income) * 100) : 0;
  const latest = [...s.tx].sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, 5);
  const unpaid = state.bills.filter((b) => !b.paid);
  const totalSaved = state.goals.reduce((a, g) => a + g.saved, 0);
  const totalTarget = state.goals.reduce((a, g) => a + g.target, 0);

  return `
  <section class="hero">
    <div>
      <p class="eyebrow">Anggaran rumah tangga · ${esc(FAMILY.city)}</p>
      <h1>Dompet ${esc(FAMILY.name)}</h1>
      <p class="lede">Pemasukan, pengeluaran, dan tabungan ${esc(FAMILY.members)} — tercatat rapi tiap bulan, tanpa aplikasi berbayar.</p>
    </div>
    <label class="month-pick">Bulan
      <select data-control="month" aria-label="Pilih bulan">${monthOptions(state.month)}</select>
    </label>
  </section>

  <section class="kpis">
    <div class="kpi kpi-in"><span>Pemasukan ${monthLabel(state.month)}</span><strong>${fmtRp(s.income)}</strong><small>${s.tx.filter((t) => t.jenis === 'masuk').length} pemasukan tercatat</small></div>
    <div class="kpi kpi-out"><span>Pengeluaran ${monthLabel(state.month)}</span><strong>${fmtRp(s.expense)}</strong><small>${s.tx.filter((t) => t.jenis === 'keluar').length} pengeluaran tercatat</small></div>
    <div class="kpi kpi-left"><span>Sisa bulan ini</span><strong>${fmtRp(s.left)}</strong><small>Rasio tabungan ${saveRate}% dari pemasukan</small></div>
    <div class="kpi kpi-save"><span>Tabungan terkumpul</span><strong>${fmtRp(totalSaved)}</strong><small>dari target ${fmtRp(totalTarget)} (${Math.round((totalSaved / totalTarget) * 100)}%)</small></div>
  </section>

  <section class="grid-2">
    <div class="panel">
      <h2>Pengeluaran per kategori</h2>
      <p class="muted">Bulan ${monthLabel(state.month)} · total ${fmtRp(s.expense)}</p>
      <div class="donut-wrap">${donut(cats, 190)}
        <ul class="legend">${cats.map((c) => `<li><span class="dot" style="background:${c.color}"></span>${c.label}<b>${fmtRp(c.value)}</b><i>${Math.round((c.value / s.expense) * 100)}%</i></li>`).join('')}</ul>
      </div>
    </div>
    <div class="panel">
      <h2>Pemasukan vs pengeluaran</h2>
      <p class="muted">Enam bulan terakhir · hijau pemasukan, merah pengeluaran</p>
      ${groupedBars(hist.map((h) => h.label), hist.map((h) => h.income), hist.map((h) => h.expense))}
      <p class="legend-inline"><span class="dot" style="background:#2e7d4f"></span> Pemasukan <span class="dot" style="background:#c25e5e"></span> Pengeluaran</p>
    </div>
  </section>

  <section class="grid-2">
    <div class="panel">
      <h2>Target tabungan</h2>
      ${state.goals.map((g) => `<div class="goal-mini"><div class="goal-head"><strong>${esc(g.name)}</strong><span>${fmtRp(g.saved)} / ${fmtRp(g.target)}</span></div>${progressBar((g.saved / g.target) * 100, 'save')}<small>${Math.round((g.saved / g.target) * 100)}% tercapai · ${esc(g.note)}</small></div>`).join('')}
      <p><a class="btn" href="#/tabungan">Kelola tabungan →</a></p>
    </div>
    <div class="panel">
      <h2>Transaksi terbaru</h2>
      <ul class="tx-list">${latest.map((t) => `<li><span class="tx-date">${fmtDate(t.d)}</span><span class="tx-ket">${esc(t.ket)}</span><span class="tx-cat">${catLabel(t.kat)}</span><b class="${t.jenis === 'masuk' ? 'in' : 'out'}">${t.jenis === 'masuk' ? '+' : '−'}${fmtRp(t.jml)}</b></li>`).join('')}</ul>
      <p><a class="btn" href="#/transaksi">Lihat semua transaksi →</a></p>
      ${unpaid.length ? `<p class="warn">Tagihan belum lunas: ${unpaid.map((b) => `${esc(b.name)} ${fmtRp(b.amount)} (jatuh tempo ${fmtDate(b.due)})`).join(', ')}.</p>` : '<p class="ok">Semua tagihan bulan ini sudah lunas.</p>'}
    </div>
  </section>`;
}

// ---- Transaksi ----

function transaksi(state) {
  const s = monthSummary(state, state.month);
  const f = state.form;
  const chips = [{ key: 'semua', label: 'Semua' }, { key: 'masuk', label: 'Pemasukan' }, ...CATEGORIES];
  let rows = [...s.tx].sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  if (state.filterCat !== 'semua') {
    rows = state.filterCat === 'masuk'
      ? rows.filter((t) => t.jenis === 'masuk')
      : rows.filter((t) => t.jenis === 'keluar' && t.kat === state.filterCat);
  }
  if (state.query.trim()) {
    const q = state.query.trim().toLowerCase();
    rows = rows.filter((t) => t.ket.toLowerCase().includes(q) || catLabel(t.kat).toLowerCase().includes(q));
  }
  const shownIn = rows.filter((t) => t.jenis === 'masuk').reduce((a, t) => a + t.jml, 0);
  const shownOut = rows.filter((t) => t.jenis === 'keluar').reduce((a, t) => a + t.jml, 0);

  return `
  <section class="page-head">
    <div><h1>Transaksi</h1><p class="lede">Semua pemasukan dan pengeluaran ${esc(FAMILY.name)} — tambah, ubah, atau hapus dari sini.</p></div>
    <label class="month-pick">Bulan
      <select data-control="month" aria-label="Pilih bulan">${monthOptions(state.month)}</select>
    </label>
  </section>

  <section class="panel">
    <h2>${state.editId ? 'Ubah transaksi' : 'Tambah transaksi'}</h2>
    <form id="tx-form" class="form-grid" data-control="tx-form">
      <label>Tanggal<input type="date" name="d" value="${esc(f.d)}" required></label>
      <label>Keterangan<input type="text" name="ket" value="${esc(f.ket)}" placeholder="cth. Belanja mingguan" required></label>
      <label>Jenis<select name="jenis" data-control="tx-jenis">
        <option value="keluar" ${f.jenis === 'keluar' ? 'selected' : ''}>Pengeluaran</option>
        <option value="masuk" ${f.jenis === 'masuk' ? 'selected' : ''}>Pemasukan</option>
      </select></label>
      <label>Kategori<select name="kat">${(f.jenis === 'masuk'
        ? Object.entries(INCOME_LABELS)
        : CATEGORIES.map((c) => [c.key, c.label])
      ).map(([k, v]) => `<option value="${k}" ${f.kat === k ? 'selected' : ''}>${typeof v === 'string' ? v : v.label}</option>`).join('')}</select></label>
      <label>Jumlah (Rp)<input type="number" name="jml" min="1" value="${f.jml || ''}" placeholder="cth. 250000" required></label>
      <div class="form-actions">
        <button class="btn primary" type="submit">${state.editId ? 'Simpan perubahan' : 'Tambah'}</button>
        ${state.editId ? '<button class="btn" type="button" data-control="cancel-edit">Batal</button>' : ''}
      </div>
    </form>
    <p class="muted">Transaksi tersimpan di halaman ini selama sesi dibuka; angka ringkasan di semua halaman ikut berubah.</p>
  </section>

  <section class="panel">
    <div class="filter-row">
      <div class="chips" role="group" aria-label="Saring kategori">${chips.map((c) => `<button class="chip ${state.filterCat === c.key ? 'on' : ''}" data-control="filter" data-value="${c.key}">${c.label}</button>`).join('')}</div>
      <input class="search" type="search" placeholder="Cari keterangan…" value="${esc(state.query)}" data-control="search" aria-label="Cari transaksi">
    </div>
    <p class="muted">${rows.length} transaksi ditampilkan · pemasukan ${fmtRp(shownIn)} · pengeluaran ${fmtRp(shownOut)}</p>
    ${rows.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Tanggal</th><th>Keterangan</th><th>Kategori</th><th class="num">Jumlah</th><th></th></tr></thead>
      <tbody>${rows.map((t) => `<tr>
        <td>${fmtDate(t.d)}</td><td>${esc(t.ket)}</td><td>${catLabel(t.kat)}</td>
        <td class="num ${t.jenis === 'masuk' ? 'in' : 'out'}">${t.jenis === 'masuk' ? '+' : '−'}${fmtRp(t.jml)}</td>
        <td class="row-actions"><button class="mini" data-control="edit-tx" data-id="${t.id}">Ubah</button> <button class="mini danger" data-control="del-tx" data-id="${t.id}">Hapus</button></td>
      </tr>`).join('')}</tbody></table></div>`
    : '<p class="empty">Tidak ada transaksi yang cocok. Ubah saringan atau kata kunci di atas.</p>'}
  </section>`;
}

// ---- Anggaran ----

function anggaran(state) {
  const s = monthSummary(state, state.month);
  const totalBudget = Object.values(state.budgets).reduce((a, b) => a + b, 0);
  const over = CATEGORIES.filter((c) => (s.byCat[c.key] || 0) > state.budgets[c.key] * 0.9);
  return `
  <section class="page-head">
    <div><h1>Anggaran ${monthLabel(state.month)}</h1><p class="lede">Batas belanja tiap kategori — hijau masih aman, kuning mendekati batas, merah sudah lewat.</p></div>
    <label class="month-pick">Bulan
      <select data-control="month" aria-label="Pilih bulan">${monthOptions(state.month)}</select>
    </label>
  </section>

  <section class="kpis">
    <div class="kpi"><span>Total anggaran</span><strong>${fmtRp(totalBudget)}</strong><small>8 kategori</small></div>
    <div class="kpi kpi-out"><span>Total terpakai</span><strong>${fmtRp(s.expense)}</strong><small>${Math.round((s.expense / totalBudget) * 100)}% dari anggaran</small></div>
    <div class="kpi kpi-left"><span>Sisa anggaran</span><strong>${fmtRp(Math.max(0, totalBudget - s.expense))}</strong><small>${over.length ? `${over.length} kategori di atas 90%` : 'Semua kategori masih di bawah 90%'}</small></div>
  </section>

  <section class="grid-2">
    ${CATEGORIES.map((c) => {
      const spent = s.byCat[c.key] || 0;
      const budget = state.budgets[c.key];
      const pct = budget > 0 ? (spent / budget) * 100 : 0;
      const tone = pct > 100 ? 'over' : pct > 80 ? 'warn' : 'ok';
      const left = budget - spent;
      return `<div class="panel budget-card" data-cat="${c.key}">
        <div class="goal-head"><strong><span class="dot" style="background:${c.color}"></span> ${c.label}</strong><span>${fmtRp(spent)} / ${fmtRp(budget)}</span></div>
        ${progressBar(pct, tone)}
        <p class="muted">${pct.toFixed(0)}% terpakai · ${left >= 0 ? `sisa ${fmtRp(left)}` : `lewat ${fmtRp(-left)}`}</p>
        <label class="budget-edit">Ubah anggaran (Rp) <input type="number" min="0" step="10000" value="${budget}" aria-label="Anggaran ${c.label}"> <button class="btn" data-control="save-budget" data-cat="${c.key}">Simpan</button></label>
      </div>`;
    }).join('')}
  </section>

  <section class="panel">
    <h2>Catatan bulan ini</h2>
    ${over.length
      ? `<ul class="notes">${over.map((c) => `<li><strong>${c.label}</strong> sudah ${Math.round(((s.byCat[c.key] || 0) / state.budgets[c.key]) * 100)}% dari anggaran — pertimbangkan menahan belanja kategori ini sampai akhir bulan.</li>`).join('')}</ul>`
      : '<p class="ok">Semua kategori masih di bawah 90% anggaran. Pertahankan ritme ini sampai akhir bulan.</p>'}
    <p class="muted">Anggaran disusun dari rata-rata tiga bulan terakhir ditambah target tabungan ${fmtRp(2700000)} per bulan.</p>
  </section>`;
}

// ---- Tabungan ----

function tabungan(state) {
  const s = monthSummary(state, state.month);
  const totalSaved = state.goals.reduce((a, g) => a + g.saved, 0);
  const totalTarget = state.goals.reduce((a, g) => a + g.target, 0);
  const monthlySave = Math.max(0, s.left);
  return `
  <section class="page-head">
    <div><h1>Tabungan</h1><p class="lede">Tiga target keluarga — setiap rupiah yang ditabung di sini mengurangi sisa bulan ${monthLabel(state.month)} sebesar ${fmtRp(monthlySave)} yang tersedia.</p></div>
  </section>

  <section class="kpis">
    <div class="kpi kpi-save"><span>Total terkumpul</span><strong>${fmtRp(totalSaved)}</strong><small>dari target ${fmtRp(totalTarget)}</small></div>
    <div class="kpi"><span>Sisa yang bisa ditabung bulan ini</span><strong>${fmtRp(monthlySave)}</strong><small>pemasukan dikurangi pengeluaran ${monthLabel(state.month)}</small></div>
    <div class="kpi"><span>Target terdekat</span><strong>${esc(state.goals.slice().sort((a, b) => (a.target - a.saved) - (b.target - b.saved))[0].name)}</strong><small>kurang ${fmtRp(Math.min(...state.goals.map((g) => g.target - g.saved)))} lagi</small></div>
  </section>

  <section class="grid-2">
    ${state.goals.map((g) => {
      const pct = Math.round((g.saved / g.target) * 100);
      const remain = g.target - g.saved;
      const months = monthlySave > 0 ? Math.ceil(remain / monthlySave) : null;
      return `<div class="panel goal-card" data-goal="${g.id}">
        <h2>${esc(g.name)}</h2>
        <p class="muted">${esc(g.note)}</p>
        <div class="goal-head"><strong>${fmtRp(g.saved)}</strong><span>dari ${fmtRp(g.target)} · ${pct}%</span></div>
        ${progressBar(pct, 'save')}
        <p class="muted">Kurang ${fmtRp(remain)} lagi${months ? ` · tercapai dalam ±${months} bulan kalau menabung ${fmtRp(monthlySave)}/bulan` : ''}.</p>
        <label class="goal-add">Tambah tabungan (Rp) <input type="number" min="1000" step="10000" value="100000" aria-label="Jumlah tabungan ${esc(g.name)}"> <button class="btn primary" data-control="add-goal" data-goal="${g.id}">Tambah</button></label>
      </div>`;
    }).join('')}
  </section>

  <section class="panel">
    <h2>Cara keluarga ini menabung</h2>
    <ol class="notes">
      <li>Gajian masuk tanggal 1 — ${fmtRp(2700000)} langsung dipindah ke tabungan sebelum belanja apa pun.</li>
      <li>Sisa anggaran tiap kategori yang tidak terpakai ikut dipindah ke Dana Darurat di akhir bulan.</li>
      <li>Uang jualan online dan lembur tidak dihitung sebagai uang belanja; semuanya masuk target.</li>
    </ol>
  </section>`;
}

// ---- Tagihan ----

function tagihan(state) {
  const total = state.bills.reduce((a, b) => a + b.amount, 0);
  const paidSum = state.bills.filter((b) => b.paid).reduce((a, b) => a + b.amount, 0);
  const unpaid = state.bills.filter((b) => !b.paid);
  const rows = [...state.bills].sort((a, b) => (a.due < b.due ? -1 : 1));
  return `
  <section class="page-head">
    <div><h1>Tagihan ${monthLabel(state.month)}</h1><p class="lede">Tagihan rutin yang jatuh tempo bulan ini — tandai lunas begitu dibayar supaya tidak ada yang terlewat.</p></div>
  </section>

  <section class="kpis">
    <div class="kpi"><span>Total tagihan</span><strong>${fmtRp(total)}</strong><small>${state.bills.length} tagihan rutin</small></div>
    <div class="kpi kpi-in"><span>Sudah dibayar</span><strong>${fmtRp(paidSum)}</strong><small>${state.bills.filter((b) => b.paid).length} dari ${state.bills.length} tagihan</small></div>
    <div class="kpi kpi-out"><span>Belum dibayar</span><strong>${fmtRp(total - paidSum)}</strong><small>${unpaid.length ? unpaid.map((b) => esc(b.name)).join(', ') : 'tidak ada'}</small></div>
  </section>

  <section class="panel">
    <div class="table-wrap"><table>
      <thead><tr><th>Tagihan</th><th>Jatuh tempo</th><th class="num">Jumlah</th><th>Status</th><th></th></tr></thead>
      <tbody>${rows.map((b) => `<tr>
        <td>${esc(b.name)}</td><td>${fmtDate(b.due)}</td>
        <td class="num">${fmtRp(b.amount)}</td>
        <td>${b.paid ? '<span class="badge ok">Lunas</span>' : '<span class="badge warn">Belum lunas</span>'}</td>
        <td class="row-actions"><button class="mini" data-control="toggle-bill" data-id="${b.id}">${b.paid ? 'Batalkan lunas' : 'Tandai lunas'}</button></td>
      </tr>`).join('')}</tbody></table></div>
    ${unpaid.length ? `<p class="warn">Perhatian: ${unpaid.map((b) => `${esc(b.name)} ${fmtRp(b.amount)} jatuh tempo ${fmtDate(b.due)}`).join('; ')}.</p>` : '<p class="ok">Semua tagihan bulan ini sudah lunas.</p>'}
    <p class="muted">Tagihan listrik dan air dibayar lewat m-banking; cicilan motor auto-debet tiap tanggal 12.</p>
  </section>`;
}

// ---- Laporan ----

function laporan(state) {
  const s = monthSummary(state, state.month);
  const hist = history(state);
  const idx = MONTHS.findIndex((m) => m.key === state.month);
  const prev = idx > 0 ? monthSummary(state, MONTHS[idx - 1].key) : null;
  const cats = CATEGORIES.map((c) => ({ ...c, value: s.byCat[c.key] || 0 }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  const days = 30;
  const daily = Math.round(s.expense / days);
  const diff = prev ? Math.round(((s.expense - prev.expense) / prev.expense) * 100) : null;
  const saveRate = s.income > 0 ? Math.round((s.left / s.income) * 100) : 0;
  const cheapest = CATEGORIES.map((c) => ({ ...c, pct: state.budgets[c.key] > 0 ? ((s.byCat[c.key] || 0) / state.budgets[c.key]) * 100 : 0 }))
    .sort((a, b) => a.pct - b.pct)[0];

  return `
  <section class="page-head">
    <div><h1>Laporan ${monthLabel(state.month)}</h1><p class="lede">Ringkasan keuangan keluarga bulan ini, dibanding bulan lalu dan enam bulan terakhir.</p></div>
    <label class="month-pick">Bulan
      <select data-control="month" aria-label="Pilih bulan">${monthOptions(state.month)}</select>
    </label>
  </section>

  <section class="kpis">
    <div class="kpi kpi-in"><span>Pemasukan</span><strong>${fmtRp(s.income)}</strong><small>${prev ? `bulan lalu ${fmtRp(prev.income)}` : 'bulan pertama data'}</small></div>
    <div class="kpi kpi-out"><span>Pengeluaran</span><strong>${fmtRp(s.expense)}</strong><small>${diff === null ? 'bulan pertama data' : diff <= 0 ? `${-diff}% lebih hemat dari bulan lalu` : `${diff}% lebih boros dari bulan lalu`}</small></div>
    <div class="kpi kpi-left"><span>Sisa</span><strong>${fmtRp(s.left)}</strong><small>rasio tabungan ${saveRate}%</small></div>
    <div class="kpi"><span>Rata-rata belanja harian</span><strong>${fmtRp(daily)}</strong><small>per hari selama ${days} hari tercatat</small></div>
  </section>

  <section class="grid-2">
    <div class="panel">
      <h2>Sisa bulanan, 6 bulan</h2>
      <p class="muted">Pemasukan dikurangi pengeluaran tiap bulan</p>
      ${lineChart(hist.map((h) => h.label), hist.map((h) => h.left))}
    </div>
    <div class="panel">
      <h2>Pemasukan vs pengeluaran</h2>
      <p class="muted">Enam bulan terakhir</p>
      ${groupedBars(hist.map((h) => h.label), hist.map((h) => h.income), hist.map((h) => h.expense))}
      <p class="legend-inline"><span class="dot" style="background:#2e7d4f"></span> Pemasukan <span class="dot" style="background:#c25e5e"></span> Pengeluaran</p>
    </div>
  </section>

  <section class="panel">
    <h2>Rincian pengeluaran ${monthLabel(state.month)}</h2>
    ${hbars(cats)}
  </section>

  <section class="panel">
    <h2>Yang bisa dipetik bulan ini</h2>
    <ul class="notes">
      <li><strong>${cats[0].label}</strong> adalah pengeluaran terbesar: ${fmtRp(cats[0].value)} (${Math.round((cats[0].value / s.expense) * 100)}% dari semua pengeluaran).</li>
      <li><strong>${cheapest.label}</strong> paling hemat: baru ${Math.round(cheapest.pct)}% dari anggarannya.</li>
      <li>Rata-rata keluar ${fmtRp(daily)} per hari. Kalau ditahan ${fmtRp(50000)} per hari, sisa bulan depan bertambah ${fmtRp(50000 * 30)}.</li>
      <li>Rasio tabungan ${saveRate}% — target keluarga ini 20%. ${saveRate >= 20 ? 'Target tercapai bulan ini.' : 'Masih di bawah target 20%; kurangi Makan & Jajan dulu.'}</li>
    </ul>
  </section>`;
}

export const VIEWS = {
  '': home,
  transaksi,
  anggaran,
  tabungan,
  tagihan,
  laporan,
};
