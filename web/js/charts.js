// Piphin Finanças · gráficos em SVG/HTML: colunas (receita x despesa), barras de categoria e linha de previsão.
// Cores validadas para daltonismo no fundo escuro do Hub: receita #0d9488, despesa #e11d48; série única no dourado do módulo.
(function (root) {
  "use strict";
  const IN = "#0d9488", OUT = "#e11d48", ONE = "#d99a2b";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // colunas agrupadas: [{ label, a, b, tip }] (a = receita, b = despesa)
  function columns(rows, { height = 170, fmt, labels = ["Receitas", "Despesas"] } = {}) {
    const max = Math.max(1, ...rows.flatMap((r) => [r.a, r.b]));
    return `<div class="ch-legend"><span><i style="background:${IN}"></i>${labels[0]}</span><span><i style="background:${OUT}"></i>${labels[1]}</span></div>
      <div class="cols" style="--h:${height}px">${rows.map((r) => `<div class="col" data-tip="<b>${esc(r.label)}</b><br><i style='background:${IN}'></i>${labels[0]}: ${fmt(r.a)}<br><i style='background:${OUT}'></i>${labels[1]}: ${fmt(r.b)}<br>Resultado: <b>${fmt(r.a - r.b)}</b>">
        <div class="pair"><span style="height:${(r.a / max) * 100}%;background:${IN}"></span><span style="height:${(r.b / max) * 100}%;background:${OUT}"></span></div><em>${esc(r.short || r.label)}</em></div>`).join("")}</div>`;
  }
  // barras horizontais de categoria (uma cor: a da série; a categoria aparece pelo nome e ícone)
  function hbars(rows, { fmt, total } = {}) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    return `<div class="hb-list">${rows.map((r) => `<div class="hb" data-tip="<b>${esc(r.label)}</b><br>${fmt(r.value)}${total ? ` · ${Math.round((r.value / total) * 100)}% do total` : ""}">
      <span class="hb-l">${r.icon ? `<i class="i i-${r.icon}" style="color:${r.color || ONE}"></i>` : ""}${esc(r.label)}</span><span class="hb-t"><span style="width:${(r.value / max) * 100}%"></span></span><span class="hb-v">${fmt(r.value)}</span></div>`).join("")}</div>`;
  }
  // linha de previsão do saldo: [{ date, balance }]
  function line(points, { height = 160, fmt, dateFmt } = {}) {
    if (points.length < 2) return "";
    const W = 600, H = height, vals = points.map((p) => p.balance), min = Math.min(0, ...vals), max = Math.max(...vals, 1), span = max - min || 1;
    const x = (i) => (i / (points.length - 1)) * W, y = (v) => H - 8 - ((v - min) / span) * (H - 20);
    const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join("");
    const zero = min < 0 ? `<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" class="zero"/>` : "";
    const step = Math.max(1, Math.floor(points.length / 60));
    const hits = points.filter((_, i) => i % step === 0).map((p, k) => { const i = k * step; return `<rect x="${(x(i) - (W / points.length) * step / 2).toFixed(1)}" y="0" width="${((W / points.length) * step).toFixed(1)}" height="${H}" data-tip="<b>${esc(dateFmt(p.date))}</b><br>Saldo previsto: ${fmt(p.balance)}" data-x="${x(i).toFixed(1)}" data-y="${y(p.balance).toFixed(1)}"/>`; }).join("");
    return `<svg class="ln" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:${H}px">${zero}
      <path d="${d} L${W},${H} L0,${H} Z" class="area"/><path d="${d}" class="stroke"/>
      <circle class="dot" r="4" cx="-10" cy="-10"/><g class="hits">${hits}</g></svg>`;
  }
  // anel de progresso (meta, orçamento)
  function ring(pct, color = ONE, size = 64) {
    const r = size / 2 - 6, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" class="ring"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="7"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
      <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle">${Math.round(pct * 100)}%</text></svg>`;
  }
  root.Charts = { columns, hbars, line, ring, IN, OUT, ONE };
})(window);
