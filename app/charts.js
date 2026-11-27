// DompetKeluarga — grafik SVG buatan tangan, tanpa library. Semua grafik
// digambar dari angka yang dihitung dari data.js, jadi yang terlihat di
// layar selalu sama dengan yang tertulis di tabel.

export function fmtRp(n) {
  return 'Rp' + Math.round(n).toLocaleString('id-ID');
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

// Donat: segments = [{ label, value, color }]. Mengembalikan SVG + legenda
// dipakai berdampingan di halaman.
export function donut(segments, size = 200) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = 70;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const arcs = segments
    .filter((s) => s.value > 0)
    .map((s) => {
      const frac = s.value / total;
      const dash = `${(frac * c).toFixed(2)} ${(c - frac * c).toFixed(2)}`;
      const el = `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${s.color}" stroke-width="34" stroke-dasharray="${dash}" stroke-dashoffset="${(-offset * c).toFixed(2)}" />`;
      offset += frac;
      return el;
    })
    .join('');
  const pct = segments.length ? Math.round((segments[0].value / total) * 100) : 0;
  return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="Donat pengeluaran per kategori">
    <circle cx="100" cy="100" r="${r}" fill="none" stroke="#eef0e9" stroke-width="34" />
    ${arcs}
    <text x="100" y="96" text-anchor="middle" class="donut-big">${pct}%</text>
    <text x="100" y="116" text-anchor="middle" class="donut-small">kategori terbesar</text>
  </svg>`;
}

// Batang berkelompok: pemasukan vs pengeluaran per bulan.
export function groupedBars(months, income, expense, width = 640, height = 260) {
  const max = Math.max(...income, ...expense, 1);
  const padL = 8;
  const padB = 26;
  const padT = 12;
  const plotH = height - padT - padB;
  const slot = (width - padL * 2) / months.length;
  const bw = Math.min(30, slot * 0.32);
  let bars = '';
  months.forEach((m, i) => {
    const x = padL + i * slot + slot / 2;
    const hi = (income[i] / max) * plotH;
    const he = (expense[i] / max) * plotH;
    bars += `<rect x="${(x - bw - 3).toFixed(1)}" y="${(padT + plotH - hi).toFixed(1)}" width="${bw}" height="${hi.toFixed(1)}" rx="3" fill="#2e7d4f"><title>Pemasukan ${m}: ${fmtRp(income[i])}</title></rect>`;
    bars += `<rect x="${(x + 3).toFixed(1)}" y="${(padT + plotH - he).toFixed(1)}" width="${bw}" height="${he.toFixed(1)}" rx="3" fill="#c25e5e"><title>Pengeluaran ${m}: ${fmtRp(expense[i])}</title></rect>`;
    bars += `<text x="${x.toFixed(1)}" y="${height - 8}" text-anchor="middle" class="axis-label">${esc(m)}</text>`;
  });
  const grid = [0.25, 0.5, 0.75, 1].map((f) => {
    const y = padT + plotH * (1 - f);
    return `<line x1="${padL}" y1="${y}" x2="${width - padL}" y2="${y}" class="grid-line" />`;
  }).join('');
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Grafik batang pemasukan dan pengeluaran per bulan">${grid}${bars}</svg>`;
}

// Batang horizontal: [{ label, value, color, note }].
export function hbars(rows, width = 640) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const rowH = 34;
  const height = rows.length * rowH + 8;
  const labelW = 150;
  const valW = 110;
  const barW = width - labelW - valW - 16;
  let out = '';
  rows.forEach((r, i) => {
    const y = 8 + i * rowH;
    const w = Math.max(2, (r.value / max) * barW);
    out += `<text x="0" y="${y + 15}" class="hbar-label">${esc(r.label)}</text>`;
    out += `<rect x="${labelW}" y="${y + 4}" width="${w.toFixed(1)}" height="18" rx="4" fill="${r.color}" />`;
    out += `<text x="${labelW + w + 8}" y="${y + 18}" class="hbar-value">${fmtRp(r.value)}</text>`;
  });
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Batang horizontal per kategori">${out}</svg>`;
}

// Label ringkas untuk grafik garis: Rp4,27 jt — cukup pendek sehingga label
// titik yang berdekatan tidak bertabrakan.
function fmtCompact(n) {
  if (n >= 1000000) return 'Rp' + (n / 1000000).toFixed(2).replace('.', ',').replace(/,?0+$/, '') + ' jt';
  if (n >= 1000) return 'Rp' + Math.round(n / 1000) + ' rb';
  return fmtRp(n);
}

// Grafik garis: sisa bulanan (pemasukan - pengeluaran) 6 bulan.
export function lineChart(labels, values, width = 640, height = 220) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const padL = 8;
  const padB = 26;
  const padT = 16;
  const plotH = height - padT - padB;
  const range = max - min || 1;
  const x = (i) => padL + (i / (labels.length - 1)) * (width - padL * 2);
  const y = (v) => padT + plotH * (1 - (v - min) / range);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const dots = values.map((v, i) => {
    const anchor = i === 0 ? 'start' : i === values.length - 1 ? 'end' : 'middle';
    return `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4.5" fill="#2e7d4f" stroke="#fff" stroke-width="2"><title>${labels[i]}: ${fmtRp(v)}</title></circle><text x="${x(i).toFixed(1)}" y="${y(v).toFixed(1) - 10}" text-anchor="${anchor}" class="axis-label">${fmtCompact(v)}</text>`;
  }).join('');
  const labs = labels.map((l, i) => `<text x="${x(i).toFixed(1)}" y="${height - 8}" text-anchor="middle" class="axis-label">${esc(l)}</text>`).join('');
  const zeroY = y(0);
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Grafik garis sisa bulanan"><line x1="${padL}" y1="${zeroY}" x2="${width - padL}" y2="${zeroY}" class="grid-line" /><polyline points="${pts}" fill="none" stroke="#2e7d4f" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />${dots}${labs}</svg>`;
}
