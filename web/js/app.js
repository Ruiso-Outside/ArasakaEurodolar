// Piphin Finanças · telas. Os cálculos vêm de core.js (window.Fin); os dados ficam no motor (guardados no PC).
"use strict";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const call = async (ch, ...a) => { const r = await piphin.invoke(ch, ...a); if (!r.ok) throw new Error(r.error); return r.data; };
const brl = Fin.brl, today = Fin.today;
const dBR = (d) => d.split("-").reverse().join("/");
const dShort = (d) => { const t = Fin.parseDate(d); return t.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", ""); };
const money = (c) => (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ICONS = ["home", "shopping-cart", "utensils", "car", "zap", "heart-pulse", "graduation-cap", "gamepad-2", "shopping-bag", "tv", "landmark", "paw-print", "plane", "gift", "receipt", "banknote", "laptop", "trending-up", "undo-2", "coins", "store", "briefcase", "package", "users", "hand-coins", "building-2", "megaphone", "calculator", "credit-card", "hammer", "bus", "fuel", "wifi", "smartphone", "shirt", "baby", "dumbbell", "music", "book", "film", "coffee", "pizza", "beer", "dog", "tag", "piggy-bank", "wrench", "star"];
const COLORS = ["#ef4444", "#f97316", "#f59e0b", "#ff0000", "#84cc16", "#22c55e", "#10b981", "#14b8a6", "#06b6d4", "#0ea5e9", "#3b82f6", "#6366f1", "#ff0000", "#ff2a2a", "#d946ef", "#ec4899", "#f43f5e", "#64748b", "#94a3b8"];
const ACC_KIND = { bank: ["Conta corrente", "landmark"], savings: ["Poupança / reserva", "piggy-bank"], cash: ["Dinheiro", "banknote"], card: ["Cartão de crédito", "credit-card"], invest: ["Investimentos", "trending-up"] };

const S = { db: null, view: "overview", month: Fin.ym(today()), all: false, f: { q: "", acc: "", cat: "", type: "", status: "" }, vault: false };
const W = () => S.db.wallets.find((w) => w.id === S.db.current) || S.db.wallets[0];
const isBiz = (w = W()) => w && w.type === "business";

// ---------------------------------------------------------------- avisos, janelas e dicas
function toast(text, kind = "") { const el = document.createElement("div"); el.className = "toast " + kind; el.textContent = text; $("#toasts").appendChild(el); setTimeout(() => el.remove(), 4500); }
const modal = $("#modal"), box = $("#modalBox");
const openModal = (html, cls = "") => { box.className = "modal-box " + cls; box.innerHTML = html; modal.hidden = false; const f = box.querySelector("[autofocus]"); if (f) setTimeout(() => f.focus(), 30); };
const closeModal = () => { modal.hidden = true; box.innerHTML = ""; };
modal.addEventListener("mousedown", (e) => { if (e.target === modal) closeModal(); });
const confirmBox = (title, html, yes = "Continuar", danger = false) => new Promise((resolve) => {
  openModal(`<h3>${esc(title)}</h3><div class="mtext">${html}</div><div class="modal-actions"><button class="btn" data-n>Cancelar</button><button class="btn ${danger ? "danger solid" : "primary"}" data-y>${esc(yes)}</button></div>`);
  box.querySelector("[data-y]").onclick = () => { closeModal(); resolve(true); };
  box.querySelector("[data-n]").onclick = () => { closeModal(); resolve(false); };
});
const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message, "err"); } };
const tip = $("#tip");
document.addEventListener("mouseover", (e) => { const t = e.target.closest("[data-tip]"); if (!t) { tip.hidden = true; const dot = $(".ln .dot"); if (dot) dot.setAttribute("cx", -10); return; } tip.innerHTML = t.dataset.tip; tip.hidden = false; if (t.dataset.x) { const dot = t.closest("svg").querySelector(".dot"); dot.setAttribute("cx", t.dataset.x); dot.setAttribute("cy", t.dataset.y); } });
document.addEventListener("mousemove", (e) => { if (tip.hidden) return; const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(innerWidth - w - 8, e.clientX + 14) + "px"; tip.style.top = (e.clientY - h - 12 < 4 ? e.clientY + 16 : e.clientY - h - 12) + "px"; });

// ---------------------------------------------------------------- dados (guardados no motor, com atraso curto)
let saveT = 0;
function persist() { clearTimeout(saveT); saveT = setTimeout(() => call("save", S.db).catch((e) => toast("Não deu para guardar: " + e.message, "err")), 300); }
function changed() { persist(); render(); }
async function boot() {
  const st = await call("status");
  S.vault = st.vault;
  if (st.locked) return lockScreen();
  $("#lock").hidden = true;
  S.db = await call("load");
  let made = 0; for (const w of S.db.wallets) made += Fin.materialize(w).length; // recorrências do mês
  if (made) persist();
  if (S.db.wallets.length && !S.db.current) S.db.current = S.db.wallets[0].id;
  render();
}
piphin.on("locked", () => lockScreen());
piphin.on("changed", () => boot().catch(() => {}));
function lockScreen() {
  S.db = null; const l = $("#lock"); l.hidden = false;
  l.innerHTML = `<form class="lockbox" id="unlockF"><div class="lic"><i class="i i-lock"></i></div><h2>Arasaka Eurodólar está trancado</h2><p>Digite a senha para abrir as suas carteiras.</p>
    <input type="password" id="pw" placeholder="Senha" autofocus><button class="btn primary">Abrir</button><span class="faint" id="pwErr"></span></form>`;
  setTimeout(() => $("#pw").focus(), 50);
  $("#unlockF").onsubmit = guard(async (e) => { e.preventDefault(); try { await call("unlock", $("#pw").value); boot(); } catch (er) { $("#pwErr").textContent = er.message; $("#pw").select(); } });
}

// ---------------------------------------------------------------- navegação e moldura
$$("#nav [data-view]").forEach((b) => (b.onclick = () => go(b.dataset.view)));
function go(v) { S.view = v; S.all = false; render(); $("#content").scrollTop = 0; }
$("#allBtn").onclick = () => { S.all = !S.all; render(); };
$("#prevM").onclick = () => { S.month = Fin.ymAdd(S.month, -1); render(); };
$("#nextM").onclick = () => { S.month = Fin.ymAdd(S.month, 1); render(); };
$("#lockBtn").onclick = guard(async () => { await call("lock"); });
$("#newTx").onclick = () => txEditor();
$("#walletBtn").onclick = () => walletMenu();
function render() {
  if (!S.db) return;
  if (!S.db.wallets.length) { $("#app").classList.add("onboarding"); $("#content").innerHTML = welcome(); return bindWelcome(); }
  $("#app").classList.remove("onboarding");
  const w = W();
  $("#walletBtn").innerHTML = `<span class="wdot" style="background:${w.color}"><i class="i i-${isBiz(w) ? "briefcase" : "wallet"}"></i></span><span class="wn"><b>${esc(w.name)}</b><em>${isBiz(w) ? (w.biz === "mei" ? "Empresa · MEI" : "Empresa") : "Pessoal"}</em></span><i class="i i-chevron-down"></i>`;
  $$("#nav [data-view]").forEach((b) => b.classList.toggle("active", !S.all && b.dataset.view === S.view));
  $$("#nav [data-biz]").forEach((s) => (s.textContent = isBiz(w) ? s.dataset.biz : s.dataset.pers));
  const ag = Fin.agenda(w, { from: Fin.addDays(today(), -90), to: Fin.addDays(today(), 3) }).length; $("#nAgenda").textContent = ag || "";
  $("#allBtn").classList.toggle("on", S.all); $("#lockBtn").hidden = !S.vault;
  const ml = Fin.monthName(S.month); $("#monthLbl").textContent = ml.charAt(0).toUpperCase() + ml.slice(1); // "Outubro de 2026"
  const v = S.all ? consolidated() : { overview, tx, agenda, cards, budgets, reports, tools, settings }[S.view]();
  $("#content").innerHTML = v;
  bind();
}
function walletMenu() {
  openModal(`<h3>Carteiras</h3><div class="wlist">${S.db.wallets.map((w) => `<button class="wrow ${w.id === S.db.current ? "on" : ""}" data-w="${w.id}"><span class="wdot" style="background:${w.color}"><i class="i i-${isBiz(w) ? "briefcase" : "wallet"}"></i></span><span><b>${esc(w.name)}</b><em>${isBiz(w) ? "Empresa" : "Pessoal"} · ${brl(Fin.totals(w).cash)}</em></span>${w.id === S.db.current ? `<i class="i i-check"></i>` : ""}</button>`).join("")}</div>
    <div class="modal-actions"><button class="btn" data-new="personal"><i class="i i-wallet"></i>Nova pessoal</button><button class="btn" data-new="business"><i class="i i-briefcase"></i>Nova de empresa</button><button class="btn ghost" data-goset><i class="i i-settings"></i>Ajustes</button><button class="btn primary" data-n>Fechar</button></div>`);
  $$("[data-w]", box).forEach((b) => (b.onclick = () => { S.db.current = b.dataset.w; S.all = false; closeModal(); persist(); render(); }));
  $$("[data-new]", box).forEach((b) => (b.onclick = () => newWalletDlg(b.dataset.new)));
  box.querySelector("[data-goset]").onclick = () => { closeModal(); go("settings"); };
  box.querySelector("[data-n]").onclick = closeModal;
}
function newWalletDlg(type) {
  openModal(`<h3>${type === "business" ? "Nova carteira de empresa" : "Nova carteira pessoal"}</h3><div class="form">
    <label class="field"><span>Nome</span><input id="wName" autofocus value="${type === "business" ? "Minha empresa" : "Pessoal"}"></label>
    ${type === "business" ? `<label class="field"><span>Tipo</span><select id="wBiz"><option value="mei">MEI (com controle do limite de faturamento)</option><option value="empresa">Empresa (ME, EPP, LTDA...)</option></select></label>` : ""}
    <label class="field"><span>Saldo atual da conta principal</span><input id="wBal" placeholder="0,00"></label></div>
    <p class="faint">As categorias já vêm prontas para ${type === "business" ? "empresa (vendas, impostos, fornecedores, pró-labore...)" : "o dia a dia (mercado, moradia, transporte...)"}; dá para mudar depois.</p>
    <div class="modal-actions"><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>Criar</button></div>`);
  box.querySelector("[data-n]").onclick = closeModal;
  box.querySelector("[data-y]").onclick = () => {
    const w = Fin.newWallet($("#wName").value.trim() || "Carteira", type, { biz: $("#wBiz") ? $("#wBiz").value : null, color: COLORS[(S.db.wallets.length * 5 + 3) % COLORS.length] });
    w.accounts[0].initial = Fin.parseMoney($("#wBal").value || "0") || 0;
    S.db.wallets.push(w); S.db.current = w.id; closeModal(); changed(); toast(`Carteira "${w.name}" criada`, "ok");
  };
}

// ---------------------------------------------------------------- boas-vindas
function welcome() {
  return `<div class="welcome"><div class="wl-ic"><i class="i i-wallet-cards"></i></div><h1>Suas finanças, num lugar só</h1>
    <p>Separe o dinheiro de casa do dinheiro da empresa em <b>carteiras</b>, com contas, cartões, contas a pagar, orçamentos, metas e relatórios. Tudo fica guardado só neste PC (com senha, se você quiser).</p>
    <div class="wl-opts">
      <button class="wl" data-start="personal"><i class="i i-wallet"></i><b>Só finanças pessoais</b><span>Uma carteira para o dia a dia</span></button>
      <button class="wl" data-start="both"><i class="i i-layers"></i><b>Pessoal + empresa</b><span>Duas carteiras: a sua e a do negócio (MEI ou empresa)</span></button>
      <button class="wl ghosty" data-start="demo"><i class="i i-sparkles"></i><b>Ver um exemplo</b><span>Carteiras de mentira com 6 meses de dados, para conhecer tudo</span></button>
    </div></div>`;
}
function bindWelcome() {
  $$("[data-start]").forEach((b) => (b.onclick = () => {
    const k = b.dataset.start;
    if (k === "demo") { S.db.wallets = Fin.demo(); S.db.wallets.forEach((w) => (w.name += " (exemplo)")); }
    else { S.db.wallets.push(Fin.newWallet("Pessoal", "personal")); if (k === "both") S.db.wallets.push(Fin.newWallet("Minha empresa", "business", { biz: "mei", color: "#3b82f6" })); }
    for (const w of S.db.wallets) Fin.materialize(w);
    S.db.current = S.db.wallets[0].id; changed();
    if (k !== "demo") setTimeout(() => toast("Dica: em Ajustes › Contas, coloque o saldo atual das suas contas e cadastre os cartões", ""), 600);
  }));
}

// ---------------------------------------------------------------- visão geral
const kpi = (label, value, sub, cls = "", icon = "") => `<div class="kpi ${cls}">${icon ? `<i class="i i-${icon}"></i>` : ""}<span>${label}</span><b>${value}</b>${sub ? `<em>${sub}</em>` : ""}</div>`;
function overview() {
  const w = W(), s = Fin.monthSummary(w, S.month), t = Fin.totals(w), prev = Fin.monthSummary(w, Fin.ymAdd(S.month, -1));
  const delta = (a, b) => (b ? `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round((a / b - 1) * 100))}% vs mês anterior` : "");
  const hist = Fin.history(w, S.month, 12).map((m) => ({ label: Fin.monthName(m.month), short: Fin.monthName(m.month, true), a: m.income, b: m.expense }));
  const fc = Fin.forecast(w, 90), low = fc.reduce((a, b) => (b.balance < a.balance ? b : a), fc[0]);
  const ag = Fin.agenda(w, { from: Fin.addDays(today(), -90), to: Fin.addDays(today(), 15) }).slice(0, 6);
  const tips = Fin.insights(w, S.month);
  const bud = Fin.budgets(w, S.month).slice(0, 4);
  const biz = isBiz(w), dre = biz ? Fin.dre(w, S.month, S.month) : null, mei = biz && w.biz === "mei" ? Fin.mei(w, +S.month.slice(0, 4)) : null;
  return `<div class="grid-kpi">
      ${kpi("Saldo nas contas", brl(t.cash), t.debt ? `Cartões: ${brl(-t.debt)} a pagar` : `${w.accounts.filter((a) => a.kind !== "card" && !a.archived).length} contas`, "big", "landmark")}
      ${kpi(biz ? "Faturamento" : "Receitas", brl(s.income), delta(s.income, prev.income), "in", "arrow-down-left")}
      ${kpi("Despesas", brl(s.expense), delta(s.expense, prev.expense), "out", "arrow-up-right")}
      ${kpi(biz ? "Lucro do mês" : "Sobrou", brl(s.result), biz && s.income ? `margem ${Math.round((dre.lucro / s.income) * 100)}%` : s.income ? `${Math.round((s.result / s.income) * 100)}% do que entrou` : "", s.result >= 0 ? "pos" : "neg", s.result >= 0 ? "trending-up" : "trending-down")}
    </div>
    ${tips.length ? `<section class="panel tips">${tips.map((x) => `<div class="tipl ${x.kind}"><i class="i i-${x.icon}"></i><span>${esc(x.text)}</span></div>`).join("")}</section>` : ""}
    ${mei ? meiCard(mei) : ""}
    <div class="two">
      <section class="panel"><div class="ph"><h3>Últimos 12 meses</h3></div>${Charts.columns(hist, { fmt: brl, labels: [biz ? "Faturamento" : "Receitas", "Despesas"] })}</section>
      <section class="panel"><div class="ph"><h3>Para onde foi o dinheiro</h3><span class="faint">${esc(Fin.monthName(S.month))}</span></div>
        ${s.cats.length ? Charts.hbars(s.cats.slice(0, 8).map((c) => ({ label: c.cat.name, value: c.value, icon: c.cat.icon, color: c.cat.color })), { fmt: brl, total: s.expense }) : `<p class="faint">Nenhuma despesa neste mês.</p>`}</section>
    </div>
    <div class="two">
      <section class="panel"><div class="ph"><h3>Previsão do saldo (90 dias)</h3><span class="faint">contando contas a pagar, a receber, recorrências e faturas</span></div>
        ${Charts.line(fc, { fmt: brl, dateFmt: dBR })}
        <p class="fc-note ${low.balance < 0 ? "neg" : ""}"><i class="i i-${low.balance < 0 ? "triangle-alert" : "info"}"></i>${low.balance < 0 ? `O saldo fica negativo em ${dBR(low.date)} (${brl(low.balance)}). Dá tempo de se organizar.` : `Menor saldo previsto: ${brl(low.balance)} em ${dBR(low.date)}.`}</p></section>
      <section class="panel"><div class="ph"><h3>${biz ? "A pagar e a receber" : "Próximas contas"}</h3><button class="btn sm ghost" data-go="agenda">Ver tudo<i class="i i-chevron-right"></i></button></div>
        ${ag.length ? `<div class="mini-list">${ag.map(agRow).join("")}</div>` : `<p class="faint">Nada pendente nos próximos dias.</p>`}
        ${bud.length ? `<div class="ph" style="margin-top:14px"><h3>Orçamentos</h3><button class="btn sm ghost" data-go="budgets">Ver<i class="i i-chevron-right"></i></button></div>${bud.map(budRow).join("")}` : ""}</section>
    </div>`;
}
function meiCard(m) {
  const lvl = m.pct >= 1 ? "neg" : m.projected > m.limit ? "warn" : "";
  return `<section class="panel mei ${lvl}"><div class="ph"><h3><i class="i i-badge-dollar-sign"></i>Limite do MEI em ${m.year}</h3><span class="faint">${brl(m.revenue)} de ${brl(m.limit)}</span></div>
    <div class="meter"><span style="width:${Math.min(100, m.pct * 100)}%"></span><i style="left:${Math.min(100, (m.projected / m.limit) * 100)}%" data-tip="Se continuar no mesmo ritmo, o ano fecha em ${brl(m.projected)}"></i></div>
    <p class="faint">${m.pct >= 1 ? "Você passou do limite do MEI: converse com um contador sobre o desenquadramento." : m.projected > m.limit ? `No ritmo atual o ano fecha em ${brl(m.projected)}, acima do limite. Vale conversar com um contador.` : `Faltam ${brl(m.left)} para o limite. No ritmo atual o ano fecha em ${brl(m.projected)}.`} Limite configurável em Ajustes.</p></section>`;
}
function agRow(t) {
  const w = W(), c = Fin.catOf(w, t.cat);
  return `<div class="ag ${t.overdue ? "late" : t.dueToday ? "today" : ""}"><span class="agd">${t.overdue ? "atrasada" : t.dueToday ? "hoje" : dShort(t.date)}</span><span class="agt"><b>${esc(t.desc)}</b><em>${esc((c || {}).name || "")}</em></span>
    <span class="amt ${t.type}">${t.type === "in" ? "+" : "−"}${brl(t.amount)}</span><button class="btn sm" data-pay="${t.id}" title="${t.type === "in" ? "Marcar como recebida" : "Marcar como paga"}"><i class="i i-check"></i>${t.type === "in" ? "Recebi" : "Paguei"}</button></div>`;
}
function budRow(b) {
  return `<div class="bud ${b.over ? "over" : b.warn ? "warn" : ""}" data-tip="<b>${esc(b.cat.name)}</b><br>${brl(b.spent)} de ${brl(b.limit)}${b.pace > b.limit && !b.over ? "<br>No ritmo atual passa do limite" : ""}"><span class="bl"><i class="i i-${b.cat.icon}" style="color:${b.cat.color}"></i>${esc(b.cat.name)}</span>
    <span class="bt"><span style="width:${Math.min(100, b.pct * 100)}%"></span></span><span class="bv">${Math.round(b.pct * 100)}%</span></div>`;
}

// ---------------------------------------------------------------- todas as carteiras
function consolidated() {
  const ws = S.db.wallets, tot = ws.reduce((s, w) => s + Fin.totals(w).total, 0);
  const sums = ws.map((w) => ({ w, s: Fin.monthSummary(w, S.month), t: Fin.totals(w) }));
  return `<div class="grid-kpi">${kpi("Patrimônio total", brl(tot), "todas as carteiras, menos o que se deve no cartão", "big", "layers")}
      ${kpi("Entrou no mês", brl(sums.reduce((a, x) => a + x.s.income, 0)), "", "in", "arrow-down-left")}${kpi("Saiu no mês", brl(sums.reduce((a, x) => a + x.s.expense, 0)), "", "out", "arrow-up-right")}
      ${kpi("Resultado", brl(sums.reduce((a, x) => a + x.s.result, 0)), "sem contar transferências entre carteiras", "", "scale")}</div>
    <div class="wcards">${sums.map(({ w, s, t }) => `<button class="wcard" data-w="${w.id}" style="--c:${w.color}"><span class="wdot" style="background:${w.color}"><i class="i i-${isBiz(w) ? "briefcase" : "wallet"}"></i></span>
      <b>${esc(w.name)}</b><em>${isBiz(w) ? "Empresa" : "Pessoal"}</em><strong>${brl(t.total)}</strong><span>${Fin.monthName(S.month)}: <span class="pos">+${brl(s.income)}</span> · <span class="neg">−${brl(s.expense)}</span></span></button>`).join("")}</div>
    <p class="faint">Dica: use <b>Ferramentas › Pró-labore e transferências</b> para tirar dinheiro da empresa para a carteira pessoal do jeito certo (despesa de pró-labore na empresa e receita na pessoal).</p>`;
}

// ---------------------------------------------------------------- lançamentos
function txRow(t, w) {
  const c = Fin.catOf(w, t.cat), a = Fin.accOf(w, t.account), to = t.toAccount && Fin.accOf(w, t.toAccount);
  return `<div class="tx ${t.paid ? "" : "pend"}" data-tx="${t.id}"><span class="tci" style="--c:${c ? c.color : "#64748b"}"><i class="i i-${t.type === "transfer" ? "arrow-left-right" : c ? c.icon : "tag"}"></i></span>
    <span class="tt"><b>${esc(t.desc)}</b><em>${t.type === "transfer" ? `${esc((a || {}).name)} → ${esc((to || {}).name || "outra carteira")}` : `${esc((c || {}).name || "Sem categoria")} · ${esc((a || {}).name || "?")}`}${t.recId ? ` · <i class="i i-repeat"></i>` : ""}${t.imported ? " · importado" : ""}</em></span>
    <span class="amt ${t.type}">${t.type === "in" ? "+" : t.type === "out" ? "−" : ""}${brl(t.amount)}</span>
    <button class="chk ${t.paid ? "on" : ""}" data-toggle="${t.id}" title="${t.paid ? (t.type === "in" ? "Recebido" : "Pago") : (t.type === "in" ? "Pendente: clique para marcar como recebido" : "Pendente: clique para marcar como pago")}"><i class="i i-${t.paid ? "circle-check" : "clock"}"></i></button></div>`;
}
function txList() {
  const w = W(), f = S.f, q = Fin.norm(f.q);
  return w.tx.filter((t) => Fin.ym(t.date) === S.month && (!f.acc || t.account === f.acc || t.toAccount === f.acc) && (!f.cat || t.cat === f.cat) && (!f.type || t.type === f.type) && (!f.status || (f.status === "paid" ? t.paid : !t.paid)) && (!q || Fin.norm(t.desc).includes(q) || Fin.norm((Fin.catOf(w, t.cat) || {}).name).includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.amount - a.amount));
}
function tx() {
  const w = W(), list = txList(), f = S.f;
  const byDay = new Map(); for (const t of list) { if (!byDay.has(t.date)) byDay.set(t.date, []); byDay.get(t.date).push(t); }
  const inc = list.filter((t) => t.type === "in").reduce((s, t) => s + t.amount, 0), out = list.filter((t) => t.type === "out").reduce((s, t) => s + t.amount, 0);
  return `<div class="filters"><div class="search"><i class="i i-search"></i><input id="fq" placeholder="Buscar" value="${esc(f.q)}"></div>
      <select id="facc"><option value="">Todas as contas</option>${w.accounts.map((a) => `<option value="${a.id}" ${f.acc === a.id ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select>
      <select id="fcat"><option value="">Todas as categorias</option>${w.categories.map((c) => `<option value="${c.id}" ${f.cat === c.id ? "selected" : ""}>${c.kind === "in" ? "+ " : ""}${esc(c.name)}</option>`).join("")}</select>
      <select id="ftype"><option value="">Tudo</option><option value="in" ${f.type === "in" ? "selected" : ""}>Receitas</option><option value="out" ${f.type === "out" ? "selected" : ""}>Despesas</option><option value="transfer" ${f.type === "transfer" ? "selected" : ""}>Transferências</option></select>
      <select id="fst"><option value="">Pagos e pendentes</option><option value="paid" ${f.status === "paid" ? "selected" : ""}>Só pagos</option><option value="pend" ${f.status === "pend" ? "selected" : ""}>Só pendentes</option></select>
      <div class="grow"></div><button class="btn sm" data-go="import"><i class="i i-file-up"></i>Importar extrato</button><button class="btn sm ghost" data-act="csv"><i class="i i-file-spreadsheet"></i>CSV</button></div>
    <div class="tx-sum"><span>${list.length} lançamentos</span><span class="pos">+${brl(inc)}</span><span class="neg">−${brl(out)}</span><b>${brl(inc - out)}</b></div>
    ${list.length ? [...byDay].map(([d, ts]) => `<div class="day"><div class="dh"><b>${Fin.parseDate(d).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</b><span>${brl(ts.reduce((s, t) => s + (t.type === "in" ? t.amount : t.type === "out" ? -t.amount : 0), 0))}</span></div>${ts.map((t) => txRow(t, w)).join("")}</div>`).join("")
      : `<div class="empty-box"><i class="i i-receipt"></i><b>Nenhum lançamento em ${esc(Fin.monthName(S.month))}</b><span>Use o lançamento rápido lá em cima (ex.: "mercado 120,50 ontem") ou importe o extrato do banco.</span></div>`}`;
}

// ---------------------------------------------------------------- editor de lançamento
function txEditor(t, preset = {}) {
  const w = W(), isNew = !t;
  t = t ? { ...t } : { type: "out", date: today(), paid: true, account: (w.accounts.find((a) => a.kind === "bank" && !a.archived) || w.accounts[0]).id, ...preset };
  const accOpts = (sel, card = true) => w.accounts.filter((a) => !a.archived && (card || a.kind !== "card")).map((a) => `<option value="${a.id}" ${a.id === sel ? "selected" : ""}>${esc(a.name)}</option>`).join("");
  const catOpts = (type, sel) => `<option value="">Sem categoria</option>` + w.categories.filter((c) => c.kind === type).map((c) => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  const draw = () => {
    const ty = t.type, rec = t.recId && w.recurrences.find((r) => r.id === t.recId);
    box.querySelector(".body").innerHTML = `<div class="seg wide">${[["out", "Despesa"], ["in", "Receita"], ["transfer", "Transferência"]].map(([k, l]) => `<button class="${ty === k ? "active" : ""}" data-ty="${k}">${l}</button>`).join("")}</div>
      <div class="form two-col">
        <label class="field"><span>Valor (R$)</span><input id="eAmt" class="bigin" value="${t.amount ? money(t.amount) : ""}" placeholder="0,00" autofocus></label>
        <label class="field"><span>Data</span><input id="eDate" type="date" value="${t.date}"></label>
        <label class="field span2"><span>Descrição</span><input id="eDesc" value="${esc(t.desc || "")}" placeholder="${ty === "in" ? "Ex.: Salário, Venda para Maria" : "Ex.: Mercado, Conta de luz"}"></label>
        <label class="field"><span>${ty === "transfer" ? "De" : "Conta"}</span><select id="eAcc">${accOpts(t.account, ty !== "in")}</select></label>
        ${ty === "transfer" ? `<label class="field"><span>Para</span><select id="eTo">${accOpts(t.toAccount)}</select></label>` : `<label class="field"><span>Categoria</span><select id="eCat">${catOpts(ty, t.cat)}</select></label>`}
        ${isBiz(w) && ty !== "transfer" ? `<label class="field"><span>${ty === "in" ? "Cliente" : "Fornecedor"}</span><select id="eCon"><option value="">-</option>${w.contacts.map((c) => `<option value="${c.id}" ${c.id === t.contact ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>` : ""}
        ${isNew && ty === "out" ? `<label class="field"><span>Parcelas</span><select id="eInst">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map((n) => `<option value="${n}">${n === 1 ? "À vista" : n + "x"}</option>`).join("")}</select></label>` : ""}
        ${isNew && ty !== "transfer" ? `<label class="field"><span>Repetir</span><select id="eRec"><option value="">Não repete</option><option value="monthly">Todo mês</option><option value="weekly">Toda semana</option><option value="yearly">Todo ano</option></select></label>` : ""}
        <label class="field span2"><span>Observação</span><input id="eNote" value="${esc(t.notes || "")}" placeholder="opcional"></label>
      </div>
      <label class="swl"><span class="switch"><input type="checkbox" id="ePaid" ${t.paid ? "checked" : ""}><span></span></span>${ty === "in" ? "Já recebido (desmarcado fica em \"a receber\")" : "Já pago (desmarcado fica em \"a pagar\")"}</label>
      ${rec ? `<p class="faint"><i class="i i-repeat"></i> Este lançamento se repete (${{ monthly: "todo mês", weekly: "toda semana", yearly: "todo ano" }[rec.freq]}). <a href="#" id="stopRec">Parar de repetir</a></p>` : ""}
      ${t.group ? `<p class="faint"><i class="i i-layers"></i> Parcela ${esc(t.inst)} de uma compra parcelada.</p>` : ""}`;
    $$("[data-ty]", box).forEach((b) => (b.onclick = () => { t = { ...grab(), type: b.dataset.ty }; if (t.type !== "transfer") t.cat = ""; draw(); }));
    const ed = $("#eDesc"), ecat = $("#eCat");
    if (ed && ecat) ed.oninput = () => { if (!ecat.dataset.touched) { const g = Fin.guessCategory(w, ed.value, t.type); if (g) ecat.value = g; } };
    if (ecat) ecat.onchange = () => (ecat.dataset.touched = "1");
    const sr = $("#stopRec"); if (sr) sr.onclick = (e) => { e.preventDefault(); const r = w.recurrences.find((x) => x.id === t.recId); r.paused = true; toast("Não vai mais repetir", "ok"); persist(); };
  };
  const grab = () => ({ ...t, amount: Fin.parseMoney($("#eAmt").value || "0"), date: $("#eDate").value || today(), desc: $("#eDesc").value.trim(), account: $("#eAcc").value, toAccount: $("#eTo") ? $("#eTo").value : undefined, cat: $("#eCat") ? $("#eCat").value || null : null, contact: $("#eCon") ? $("#eCon").value || null : t.contact, notes: $("#eNote").value.trim() || undefined, paid: $("#ePaid").checked });
  openModal(`<h3>${isNew ? "Novo lançamento" : "Editar lançamento"}</h3><div class="body"></div><div class="modal-actions">${isNew ? "" : `<button class="btn ghost danger" data-del><i class="i i-trash-2"></i>Apagar</button>`}<span class="grow"></span><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>${isNew ? "Lançar" : "Salvar"}</button></div>`, "wide");
  draw();
  box.querySelector("[data-n]").onclick = closeModal;
  const del = box.querySelector("[data-del]");
  if (del) del.onclick = guard(async () => {
    const group = t.group && w.tx.filter((x) => x.group === t.group);
    closeModal();
    if (group && group.length > 1 && (await confirmBox("Apagar as parcelas?", `Essa é a parcela ${esc(t.inst)}. Apagar todas as ${group.length} parcelas?`, "Apagar todas", true))) w.tx = w.tx.filter((x) => x.group !== t.group);
    else w.tx = w.tx.filter((x) => x.id !== t.id);
    if (t.link) for (const ww of S.db.wallets) ww.tx = ww.tx.filter((x) => x.link !== t.link);
    changed(); toast("Apagado");
  });
  box.querySelector("[data-y]").onclick = () => {
    const n = grab();
    if (!(n.amount > 0)) return toast("Coloque o valor", "err");
    if (n.type === "transfer" && n.account === n.toAccount) return toast("Escolha contas diferentes", "err");
    if (!n.desc) n.desc = n.type === "transfer" ? "Transferência" : (Fin.catOf(w, n.cat) || {}).name || (n.type === "in" ? "Receita" : "Despesa");
    if (n.type === "transfer") delete n.cat;
    // a pessoa escolheu a categoria: aprende para as próximas vezes
    if (n.cat && $("#eCat") && $("#eCat").dataset.touched) Fin.learn(w, n.desc, n.cat, n.type);
    if (isNew) {
      const inst = $("#eInst") ? +$("#eInst").value : 1, rec = $("#eRec") ? $("#eRec").value : "";
      const base = { ...n, id: Fin.uid() };
      const card = Fin.accOf(w, base.account); if (card && card.kind === "card") base.paid = true; // no cartão: vai para a fatura
      w.tx.push(...(inst > 1 ? Fin.installments(base, inst) : [base]));
      if (rec) { w.recurrences.push({ id: Fin.uid(), freq: rec, start: rec === "weekly" ? Fin.addDays(base.date, 7) : Fin.addMonths(base.date, rec === "yearly" ? 12 : 1), day: Fin.parseDate(base.date).getDate(), tpl: { desc: base.desc, amount: base.amount, type: base.type, account: base.account, cat: base.cat, contact: base.contact } }); Fin.materialize(w); }
      toast(inst > 1 ? `Lançado em ${inst}x` : rec ? "Lançado e vai se repetir" : "Lançado", "ok");
    } else { const i = w.tx.findIndex((x) => x.id === t.id); w.tx[i] = n; toast("Salvo", "ok"); }
    closeModal(); changed();
  };
}

// ---------------------------------------------------------------- lançamento rápido
const qIn = $("#quickIn"), qPrev = $("#qprev");
qIn.oninput = () => {
  if (!S.db || !S.db.wallets.length) return;
  const p = qIn.value.trim() ? Fin.quickParse(W(), qIn.value) : null;
  qPrev.innerHTML = p && p.ok ? `<span class="${p.type}">${p.type === "in" ? "+" : "−"}${brl(p.amount)}${p.installments > 1 ? ` em ${p.installments}x` : ""}</span> · ${esc(p.desc)} · ${p.date === today() ? "hoje" : dShort(p.date)} · ${esc((Fin.catOf(W(), p.cat) || {}).name || "sem categoria")} · ${esc((Fin.accOf(W(), p.account) || {}).name)}${p.recurrence ? " · repete" : ""}${p.paid ? "" : " · pendente"} <kbd>Enter</kbd>` : p ? `<span class="faint">coloque o valor</span>` : "";
};
$("#quick").onsubmit = (e) => {
  e.preventDefault();
  const w = W(), p = Fin.quickParse(w, qIn.value);
  if (!p.ok) return toast('Não entendi o valor. Exemplo: "mercado 120,50 ontem"', "err");
  const base = { id: Fin.uid(), date: p.date, desc: p.desc, amount: p.amount, type: p.type, account: p.account, cat: p.cat, paid: p.paid };
  w.tx.push(...(p.installments > 1 ? Fin.installments(base, p.installments) : [base]));
  if (p.recurrence) { w.recurrences.push({ id: Fin.uid(), freq: p.recurrence, start: p.recurrence === "weekly" ? Fin.addDays(p.date, 7) : Fin.addMonths(p.date, p.recurrence === "yearly" ? 12 : 1), day: Fin.parseDate(p.date).getDate(), tpl: { desc: p.desc, amount: p.amount, type: p.type, account: p.account, cat: p.cat } }); Fin.materialize(w); }
  qIn.value = ""; qPrev.innerHTML = "";
  S.month = Fin.ym(p.date); changed();
  toast(`${p.type === "in" ? "Receita" : "Despesa"} lançada: ${p.desc} ${brl(p.amount)}${p.installments > 1 ? ` em ${p.installments}x` : ""}${p.cat ? "" : " (sem categoria: clique para escolher)"}`, "ok");
};

// ---------------------------------------------------------------- contas a pagar e a receber
function agenda() {
  const w = W(), all = Fin.agenda(w, { from: Fin.addDays(today(), -365), to: Fin.addDays(today(), 60) });
  const late = all.filter((t) => t.overdue), soon = all.filter((t) => !t.overdue);
  const sum = (l, ty) => l.filter((t) => t.type === ty).reduce((s, t) => s + t.amount, 0);
  const mei = isBiz(w) && w.biz === "mei";
  const dasThisMonth = mei && w.tx.some((t) => Fin.ym(t.date) === Fin.ym(today()) && /das/i.test(t.desc));
  return `<div class="grid-kpi">${kpi("Atrasadas", brl(sum(late, "out")), `${late.filter((t) => t.type === "out").length} contas`, late.length ? "neg" : "", "triangle-alert")}
      ${kpi("A pagar (60 dias)", brl(sum(soon, "out")), `${soon.filter((t) => t.type === "out").length} contas`, "out", "arrow-up-right")}
      ${kpi("A receber (60 dias)", brl(sum(soon, "in")), `${soon.filter((t) => t.type === "in").length} lançamentos`, "in", "arrow-down-left")}
      ${isBiz(w) ? kpi("Recebimentos atrasados", brl(sum(late, "in")), "clientes que ainda não pagaram", sum(late, "in") ? "warn" : "", "hand-coins") : ""}</div>
    ${mei && !dasThisMonth ? `<div class="banner"><i class="i i-landmark"></i><div><b>Lembrete do DAS do MEI</b> · vence todo dia 20. Ainda não tem DAS lançado este mês.</div><button class="btn sm" data-act="das"><i class="i i-plus"></i>Lançar DAS</button></div>` : ""}
    ${late.length ? `<section class="panel"><h3 class="neg"><i class="i i-triangle-alert"></i>Atrasadas</h3>${late.map(agRow).join("")}</section>` : ""}
    <section class="panel"><div class="ph"><h3>Próximos 60 dias</h3><button class="btn sm" data-act="new-bill"><i class="i i-plus"></i>${isBiz(w) ? "Conta a pagar/receber" : "Conta a pagar"}</button></div>
      ${soon.length ? soon.map(agRow).join("") : `<p class="faint">Nada pendente. Lance contas futuras desmarcando "Já pago", ou use "Repetir todo mês" nas contas fixas.</p>`}</section>
    <p class="faint">Faturas de cartão ficam na aba Cartões. Contas que se repetem aparecem aqui sozinhas.</p>`;
}

// ---------------------------------------------------------------- cartões
function cards() {
  const w = W(), cs = w.accounts.filter((a) => a.kind === "card" && !a.archived);
  if (!cs.length) return `<div class="empty-box"><i class="i i-credit-card"></i><b>Nenhum cartão de crédito</b><span>Cadastre o cartão com o dia de fechamento e de vencimento: as compras caem sozinhas na fatura certa (e as parceladas, em cada mês).</span><button class="btn primary" data-act="new-card"><i class="i i-plus"></i>Cadastrar cartão</button></div>`;
  return cs.map((c) => {
    const inv = Fin.invoices(w, c.id), cur = inv.find((i) => i.status === "aberta") || inv.filter((i) => i.open > 0).slice(-1)[0];
    const owed = inv.reduce((s, i) => s + Math.max(0, i.open), 0), sel = S.inv && S.inv[c.id] ? inv.find((i) => i.key === S.inv[c.id]) : cur || inv[inv.length - 1];
    return `<section class="panel card-p"><div class="cardhead"><div class="ccard" style="--c:${c.color || "#ff0000"}"><i class="i i-credit-card"></i><b>${esc(c.name)}</b><span>fecha dia ${c.closeDay} · vence dia ${c.dueDay}</span></div>
      <div class="cardinfo">${c.limit ? `<div class="limit"><span>Limite usado</span><b>${brl(owed)} de ${brl(c.limit)}</b><div class="meter"><span style="width:${Math.min(100, (owed / c.limit) * 100)}%"></span></div><em>Disponível: ${brl(Math.max(0, c.limit - owed))}</em></div>` : ""}
        <div class="invtabs">${(() => { const k = Math.max(0, inv.findIndex((i) => sel && i.key === sel.key)); return inv.slice(Math.max(0, k - 2), Math.max(0, k - 2) + 7); })().map((i) => `<button class="${sel && sel.key === i.key ? "on" : ""} ${i.status}" data-inv="${c.id}|${i.key}"><b>${Fin.monthName(i.key, true)}</b><span>${brl(i.total)}</span><em>${i.status}</em></button>`).join("")}</div></div></div>
      ${sel ? `<div class="ph"><h3>Fatura de ${Fin.monthName(sel.key)} · fecha ${dBR(sel.close)} · vence ${dBR(sel.due)}</h3>${sel.open > 0 && sel.close <= today() ? `<button class="btn sm primary" data-payinv="${c.id}|${sel.key}"><i class="i i-check"></i>Pagar ${brl(sel.open)}</button>` : sel.open <= 0 ? `<span class="badge ok"><i class="i i-check"></i>paga</span>` : `<span class="faint">aberta: ainda entram compras</span>`}</div>
        ${sel.items.sort((a, b) => b.date.localeCompare(a.date)).map((t) => txRow(t, w)).join("")}` : ""}</section>`;
  }).join("") + `<button class="btn" data-act="new-card"><i class="i i-plus"></i>Outro cartão</button>`;
}

// ---------------------------------------------------------------- orçamentos e metas
function budgets() {
  const w = W(), list = Fin.budgets(w, S.month), outs = w.categories.filter((c) => c.kind === "out"), s = Fin.monthSummary(w, S.month), avg = Fin.avgExpense(w);
  const reserve = isBiz(w) ? avg * 3 : avg * 6;
  return `<div class="two">
    <section class="panel"><div class="ph"><h3><i class="i i-target"></i>Orçamento de ${esc(Fin.monthName(S.month))}</h3><span class="faint">quanto pode gastar em cada categoria por mês</span></div>
      ${outs.map((c) => { const b = list.find((x) => x.cat.id === c.id), spent = (s.cats.find((x) => x.cat.id === c.id) || {}).value || 0;
        return `<div class="brow ${b ? (b.over ? "over" : b.warn ? "warn" : "") : "none"}"><span class="bl"><i class="i i-${c.icon}" style="color:${c.color}"></i>${esc(c.name)}</span>
          <span class="bt">${b ? `<span style="width:${Math.min(100, b.pct * 100)}%"></span>` : ""}</span><span class="bs">${brl(spent)}</span>
          <input class="blim" data-bud="${c.id}" value="${w.budgets[c.id] ? money(w.budgets[c.id]) : ""}" placeholder="sem limite"></div>`; }).join("")}
      <p class="faint">Avisamos quando chega a 80% ou quando, no ritmo do mês, vai passar do limite.</p></section>
    <section class="panel"><div class="ph"><h3><i class="i i-flag"></i>Metas</h3><button class="btn sm" data-act="new-goal"><i class="i i-plus"></i>Nova meta</button></div>
      ${w.goals.length ? w.goals.map((g) => { const st = Fin.goalStatus(g); return `<div class="goal">${Charts.ring(st.pct)}<div class="gi"><b><i class="i i-${g.icon || "flag"}"></i>${esc(g.name)}</b><span>${brl(st.saved)} de ${brl(g.target)}${g.deadline ? ` · até ${dBR(g.deadline)}` : ""}</span>
        ${st.perMonth && st.left > 0 ? `<em>Guardando ${brl(st.perMonth)} por mês você chega lá</em>` : st.left <= 0 ? `<em class="pos">Meta alcançada!</em>` : ""}</div>
        <div class="gb"><button class="btn sm" data-dep="${g.id}"><i class="i i-plus"></i>Guardar</button><button class="btn icon sm ghost" data-goal="${g.id}" title="Editar"><i class="i i-pencil"></i></button></div></div>`; }).join("") : `<p class="faint">Viagem, carro, reserva de emergência... Crie uma meta e acompanhe quanto já guardou.</p>`}
      ${avg ? `<div class="reserve"><i class="i i-shield-check"></i><div><b>${isBiz(w) ? "Capital de giro" : "Reserva de emergência"} sugerida: ${brl(reserve)}</b><span>${isBiz(w) ? "3 meses" : "6 meses"} das suas despesas médias (${brl(avg)}/mês). É o colchão para imprevistos.${w.goals.some((g) => /reserva|emerg|giro/i.test(g.name)) ? "" : ` <a href="#" data-act="reserve-goal" data-v="${reserve}">Criar essa meta</a>`}</span></div></div>` : ""}</section></div>`;
}
function goalDlg(g) {
  const isNew = !g; g = g || { name: "", target: 0, icon: "flag" };
  openModal(`<h3>${isNew ? "Nova meta" : "Editar meta"}</h3><div class="form two-col"><label class="field span2"><span>Nome</span><input id="gN" value="${esc(g.name)}" autofocus placeholder="Ex.: Viagem, Carro, Reserva"></label>
    <label class="field"><span>Valor (R$)</span><input id="gT" value="${g.target ? money(g.target) : ""}"></label><label class="field"><span>Até quando (opcional)</span><input id="gD" type="date" value="${g.deadline || ""}"></label></div>
    <div class="iconpick">${["flag", "plane", "car", "home", "shield-check", "graduation-cap", "gift", "laptop", "smartphone", "heart-pulse", "baby", "piggy-bank"].map((i) => `<button class="${g.icon === i ? "on" : ""}" data-ic="${i}"><i class="i i-${i}"></i></button>`).join("")}</div>
    <div class="modal-actions">${isNew ? "" : `<button class="btn ghost danger" data-del>Apagar</button>`}<span class="grow"></span><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>Salvar</button></div>`);
  let icon = g.icon; $$("[data-ic]", box).forEach((b) => (b.onclick = () => { icon = b.dataset.ic; $$("[data-ic]", box).forEach((x) => x.classList.toggle("on", x === b)); }));
  box.querySelector("[data-n]").onclick = closeModal;
  const del = box.querySelector("[data-del]"); if (del) del.onclick = () => { W().goals = W().goals.filter((x) => x.id !== g.id); closeModal(); changed(); };
  box.querySelector("[data-y]").onclick = () => {
    const t = Fin.parseMoney($("#gT").value || "0"); if (!(t > 0)) return toast("Coloque o valor da meta", "err");
    const n = { ...g, name: $("#gN").value.trim() || "Meta", target: t, deadline: $("#gD").value || null, icon, deposits: g.deposits || [] };
    if (isNew) { n.id = Fin.uid(); W().goals.push(n); } else W().goals[W().goals.findIndex((x) => x.id === g.id)] = n;
    closeModal(); changed();
  };
}

// ---------------------------------------------------------------- relatórios
function reports() {
  const w = W(), y = S.month.slice(0, 4), biz = isBiz(w), months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, "0")}`);
  const ms = months.map((m) => Fin.monthSummary(w, m)), subs = Fin.subscriptions(w);
  const rows = (() => { const by = {}; for (const m of ms) for (const c of m.cats) by[c.cat.id] = by[c.cat.id] || { cat: c.cat, v: Array(12).fill(0) }; ms.forEach((m, i) => m.cats.forEach((c) => (by[c.cat.id].v[i] = c.value))); return Object.values(by).sort((a, b) => b.v.reduce((s, x) => s + x, 0) - a.v.reduce((s, x) => s + x, 0)); })();
  const d = biz ? Fin.dre(w, `${y}-01`, `${y}-12`) : null, dm = biz ? Fin.dre(w, S.month, S.month) : null;
  const clients = biz ? (() => { const m = new Map(); for (const t of w.tx) if (t.type === "in" && t.contact && t.date.startsWith(y)) m.set(t.contact, (m.get(t.contact) || 0) + t.amount); return [...m].map(([id, v]) => ({ c: w.contacts.find((x) => x.id === id), v })).filter((x) => x.c).sort((a, b) => b.v - a.v).slice(0, 8); })() : [];
  return `<div class="rhead"><h2>Relatórios de ${y}</h2><div class="grow"></div><button class="btn sm" data-act="report-html"><i class="i i-printer"></i>Relatório do mês</button><button class="btn sm ghost" data-act="csv-year"><i class="i i-file-spreadsheet"></i>CSV do ano</button></div>
    ${biz ? `<section class="panel"><h3><i class="i i-receipt-text"></i>DRE simplificado (resultado da empresa)</h3><table class="dre"><thead><tr><th></th><th>${esc(Fin.monthName(S.month))}</th><th>Ano ${y}</th></tr></thead><tbody>
      ${[["Receita bruta", "receita"], ["(−) Impostos", "impostos"], ["= Receita líquida", "liquida", "sub"], ["(−) Custos (fornecedores, frete)", "custos"], ["= Lucro bruto", "bruto", "sub"], ["(−) Pessoal (folha e pró-labore)", "pessoal"], ["(−) Outras despesas", "despesas"], ["= Lucro", "lucro", "total"]]
        .map(([l, k, cls]) => `<tr class="${cls || ""}"><td>${l}</td><td>${brl(dm[k])}</td><td>${brl(d[k])}</td></tr>`).join("")}
      <tr class="sub"><td>Margem de lucro</td><td>${Math.round(dm.margem * 100)}%</td><td>${Math.round(d.margem * 100)}%</td></tr></tbody></table>
      <p class="faint">Simplificado, pelo que foi lançado em cada categoria. Para o contador, exporte o CSV.</p></section>` : ""}
    <section class="panel"><h3>Mês a mês</h3>${Charts.columns(ms.map((m) => ({ label: Fin.monthName(m.month), short: Fin.monthName(m.month, true), a: m.income, b: m.expense })), { fmt: brl, labels: [biz ? "Faturamento" : "Receitas", "Despesas"] })}
      <div class="tablewrap"><table class="ytable"><thead><tr><th>Categoria</th>${months.map((m) => `<th>${Fin.monthName(m, true).split("/")[0]}</th>`).join("")}<th>Total</th></tr></thead><tbody>
      <tr class="sub"><td>Receitas</td>${ms.map((m) => `<td>${m.income ? money(m.income) : ""}</td>`).join("")}<td>${money(ms.reduce((s, m) => s + m.income, 0))}</td></tr>
      ${rows.map((r) => `<tr><td><i class="i i-${r.cat.icon}" style="color:${r.cat.color}"></i>${esc(r.cat.name)}</td>${r.v.map((v) => `<td>${v ? money(v) : ""}</td>`).join("")}<td>${money(r.v.reduce((s, x) => s + x, 0))}</td></tr>`).join("")}
      <tr class="total"><td>Resultado</td>${ms.map((m) => `<td class="${m.result < 0 ? "neg" : ""}">${m.income || m.expense ? money(m.result) : ""}</td>`).join("")}<td>${money(ms.reduce((s, m) => s + m.result, 0))}</td></tr></tbody></table></div></section>
    <div class="two"><section class="panel"><h3><i class="i i-repeat"></i>Gastos fixos e assinaturas</h3>
      ${subs.length ? `${subs.map((x) => `<div class="sub-row ${x.active ? "" : "old"}"><b>${esc(x.name)}</b><span>${brl(x.monthly)}/mês</span><em>${brl(x.yearly)}/ano${x.active ? "" : " · parou?"}</em></div>`).join("")}<p class="faint">Achados sozinhos: o mesmo gasto, de valor parecido, todo mês. Total: <b>${brl(subs.filter((x) => x.active).reduce((s, x) => s + x.yearly, 0))} por ano</b>.</p>` : `<p class="faint">Ainda sem gastos que se repetem todo mês (precisa de uns 3 meses de lançamentos).</p>`}</section>
    ${biz ? `<section class="panel"><h3><i class="i i-users"></i>Melhores clientes de ${y}</h3>${clients.length ? Charts.hbars(clients.map((x) => ({ label: x.c.name, value: x.v, icon: "user" })), { fmt: brl }) : `<p class="faint">Escolha o cliente nos lançamentos de receita para ver quem mais compra.</p>`}</section>`
      : `<section class="panel"><h3><i class="i i-chart-pie"></i>Categorias do ano</h3>${rows.length ? Charts.hbars(rows.slice(0, 8).map((r) => ({ label: r.cat.name, value: r.v.reduce((s, x) => s + x, 0), icon: r.cat.icon, color: r.cat.color })), { fmt: brl }) : `<p class="faint">Sem despesas.</p>`}</section>`}</div>`;
}

// ---------------------------------------------------------------- ferramentas
let imp = null; // importação em andamento
function tools() {
  const w = W(), others = S.db.wallets.filter((x) => x.id !== w.id);
  return `<div class="two">
    <section class="panel" id="import"><h3><i class="i i-file-up"></i>Importar extrato do banco</h3>
      <p class="faint">Baixe o extrato no app ou site do banco em <b>OFX</b> (quase todos têm) ou <b>CSV</b> (Nubank, Inter...). As categorias são escolhidas sozinhas e aprendem com as suas correções. O que já foi importado não se repete.</p>
      ${imp ? importPreview() : `<button class="btn primary" data-act="import"><i class="i i-folder-open"></i>Escolher arquivo</button>`}</section>
    <section class="panel"><h3><i class="i i-arrow-left-right"></i>Pró-labore e transferências entre carteiras</h3>
      ${others.length ? `<div class="form two-col"><label class="field"><span>De (${esc(w.name)})</span><select id="xFrom">${w.accounts.filter((a) => a.kind !== "card" && !a.archived).map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join("")}</select></label>
        <label class="field"><span>Para a carteira</span><select id="xW">${others.map((o) => `<option value="${o.id}">${esc(o.name)}</option>`).join("")}</select></label>
        <label class="field"><span>Valor</span><input id="xV" placeholder="0,00"></label><label class="field"><span>Data</span><input id="xD" type="date" value="${today()}"></label></div>
        <div class="row">${isBiz(w) ? `<button class="btn primary" data-act="prolabore"><i class="i i-hand-coins"></i>Pagar pró-labore</button>` : ""}<button class="btn" data-act="xfer"><i class="i i-arrow-left-right"></i>Só transferir</button></div>
        <p class="faint">${isBiz(w) ? "Pró-labore entra como despesa da empresa e como receita (salário) na carteira pessoal. \"Só transferir\" move o dinheiro sem contar como receita nem despesa." : "Move dinheiro entre carteiras sem contar como receita nem despesa."}</p>` : `<p class="faint">Crie outra carteira (por exemplo, da sua empresa) para transferir entre elas.</p>`}</section>
    <section class="panel"><h3><i class="i i-calculator"></i>Simulador de financiamento</h3><div class="form two-col"><label class="field"><span>Valor financiado</span><input id="lV" value="30.000,00"></label><label class="field"><span>Juros ao mês (%)</span><input id="lR" value="1,49"></label>
      <label class="field"><span>Parcelas</span><input id="lN" value="48"></label><label class="field"><span>Sistema</span><select id="lK"><option value="price">Price (parcela fixa)</option><option value="sac">SAC (parcela diminui)</option></select></label></div><div id="lOut" class="calcout"></div></section>
    <section class="panel"><h3><i class="i i-trending-up"></i>Simulador de juros compostos</h3><div class="form two-col"><label class="field"><span>Valor inicial</span><input id="cI" value="1.000,00"></label><label class="field"><span>Por mês</span><input id="cM" value="300,00"></label>
      <label class="field"><span>Rendimento ao ano (%)</span><input id="cR" value="10"></label><label class="field"><span>Anos</span><input id="cY" value="5"></label></div><div id="cOut" class="calcout"></div>
      <p class="faint">Só uma simulação com taxa fixa: rendimentos reais variam e têm impostos. Não é recomendação de investimento.</p></section>
  </div>`;
}
function importPreview() {
  const w = W();
  return `<div class="impbar"><b>${esc(imp.name)}</b> · ${imp.rows.length} linhas<label class="field inline"><span>Conta</span><select id="impAcc">${w.accounts.filter((a) => !a.archived).map((a) => `<option value="${a.id}" ${a.id === imp.acc ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select></label>
      ${Fin.accOf(w, imp.acc) && Fin.accOf(w, imp.acc).kind === "card" ? `<label class="swl"><span class="switch"><input type="checkbox" id="impCard" ${imp.card ? "checked" : ""}><span></span></span>É a fatura (compras positivas)</label>` : ""}</div>
    ${imp.add.length ? `<div class="imptable">${imp.add.slice(0, 300).map((t, i) => `<div class="ir"><span>${dShort(t.date)}</span><span class="d">${esc(t.desc)}</span><select data-ic="${i}"><option value="">Sem categoria</option>${w.categories.filter((c) => c.kind === t.type).map((c) => `<option value="${c.id}" ${c.id === t.cat ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select><span class="amt ${t.type}">${t.type === "in" ? "+" : "−"}${brl(t.amount)}</span></div>`).join("")}</div>`
      : `<p class="faint">Nada novo para importar (tudo já estava lançado).</p>`}
    <div class="row"><button class="btn" data-act="imp-cancel">Cancelar</button>${imp.add.length ? `<button class="btn primary" data-act="imp-go"><i class="i i-check"></i>Importar ${imp.add.length} lançamentos</button>` : ""}<span class="faint">${imp.rows.length - imp.add.length ? `${imp.rows.length - imp.add.length} já existiam e foram pulados` : ""}</span></div>`;
}
function calcs() {
  const l = $("#lOut"); if (l) {
    const r = Fin.calc.loan(Fin.parseMoney($("#lV").value) / 100, (Fin.parseMoney($("#lR").value) / 100) / 100, Math.max(1, parseInt($("#lN").value) || 1), $("#lK").value);
    l.innerHTML = isFinite(r.total) ? `<div><span>${$("#lK").value === "sac" ? "1ª parcela" : "Parcela"}</span><b>${brl(Math.round(r.first * 100))}</b></div>${$("#lK").value === "sac" ? `<div><span>Última</span><b>${brl(Math.round(r.last * 100))}</b></div>` : ""}<div><span>Total pago</span><b>${brl(Math.round(r.total * 100))}</b></div><div><span>Só de juros</span><b class="neg">${brl(Math.round(r.interest * 100))}</b></div>` : "";
  }
  const c = $("#cOut"); if (c) {
    const r = Fin.calc.compound(Fin.parseMoney($("#cI").value) / 100, Fin.parseMoney($("#cM").value) / 100, Fin.calc.monthlyRate(parseFloat(String($("#cR").value).replace(",", ".")) || 0), Math.max(1, Math.round((parseFloat(String($("#cY").value).replace(",", ".")) || 1) * 12)));
    c.innerHTML = `<div><span>No fim</span><b>${brl(Math.round(r.final * 100))}</b></div><div><span>Você guardou</span><b>${brl(Math.round(r.invested * 100))}</b></div><div><span>Rendeu</span><b class="pos">${brl(Math.round(r.interest * 100))}</b></div>`;
  }
}

// ---------------------------------------------------------------- ajustes
function settings() {
  const w = W(), biz = isBiz(w);
  return `<div class="two">
    <section class="panel"><h3><i class="i i-wallet"></i>Carteira</h3><div class="form"><label class="field"><span>Nome</span><input id="sName" value="${esc(w.name)}"></label>
      ${biz ? `<label class="field"><span>Tipo de empresa</span><select id="sBiz"><option value="mei" ${w.biz === "mei" ? "selected" : ""}>MEI</option><option value="empresa" ${w.biz !== "mei" ? "selected" : ""}>Empresa</option></select></label>${w.biz === "mei" ? `<label class="field"><span>Limite anual do MEI (R$)</span><input id="sMei" value="${money(w.settings.meiLimit || 8100000)}"></label>` : ""}` : ""}
      <div class="colors">${COLORS.map((c) => `<button style="background:${c}" class="${w.color === c ? "on" : ""}" data-wcolor="${c}"></button>`).join("")}</div></div>
      <button class="btn sm ghost danger" data-act="del-wallet"><i class="i i-trash-2"></i>Apagar esta carteira</button></section>
    <section class="panel"><div class="ph"><h3><i class="i i-landmark"></i>Contas e cartões</h3><button class="btn sm" data-act="new-acc"><i class="i i-plus"></i>Conta</button></div>
      ${w.accounts.map((a) => `<div class="arow ${a.archived ? "arch" : ""}"><i class="i i-${ACC_KIND[a.kind][1]}" style="color:${a.color || "#94a3b8"}"></i><span><b>${esc(a.name)}</b><em>${ACC_KIND[a.kind][0]}${a.kind === "card" ? ` · fecha ${a.closeDay}, vence ${a.dueDay}` : ""}${a.archived ? " · arquivada" : ""}</em></span><b>${brl(Fin.balance(w, a.id))}</b><button class="btn icon sm ghost" data-acc="${a.id}"><i class="i i-pencil"></i></button></div>`).join("")}</section>
    <section class="panel"><div class="ph"><h3><i class="i i-tags"></i>Categorias</h3><button class="btn sm" data-act="new-cat"><i class="i i-plus"></i>Categoria</button></div>
      <div class="catgrid">${w.categories.map((c) => `<button class="catchip" data-cat="${c.id}"><i class="i i-${c.icon}" style="color:${c.color}"></i>${esc(c.name)}<em>${c.kind === "in" ? "receita" : ""}</em></button>`).join("")}</div>
      ${w.rules.length ? `<p class="faint">${w.rules.length} ${w.rules.length === 1 ? "regra aprendida" : "regras aprendidas"} com as suas correções. <a href="#" data-act="clear-rules">Esquecer</a></p>` : ""}</section>
    <section class="panel"><h3><i class="i i-repeat"></i>Lançamentos que se repetem</h3>
      ${w.recurrences.length ? w.recurrences.map((r) => `<div class="arow ${r.paused ? "arch" : ""}"><i class="i i-repeat"></i><span><b>${esc(r.tpl.desc)}</b><em>${{ monthly: "todo mês", weekly: "toda semana", yearly: "todo ano" }[r.freq]} · próximo ${dBR(r.next || r.start)}${r.paused ? " · parado" : ""}</em></span><b class="${r.tpl.type}">${brl(r.tpl.amount)}</b><button class="btn sm ghost" data-rec="${r.id}">${r.paused ? "Voltar" : "Parar"}</button></div>`).join("") : `<p class="faint">Nenhum. Ao lançar, escolha "Repetir: todo mês" (ou escreva "todo mês" no lançamento rápido).</p>`}</section>
    ${biz ? `<section class="panel"><div class="ph"><h3><i class="i i-users"></i>Clientes e fornecedores</h3><button class="btn sm" data-act="new-contact"><i class="i i-plus"></i>Adicionar</button></div>${w.contacts.length ? w.contacts.map((c) => `<div class="arow"><i class="i i-${c.kind === "client" ? "user" : "package"}"></i><span><b>${esc(c.name)}</b><em>${c.kind === "client" ? "Cliente" : "Fornecedor"}</em></span><button class="btn icon sm ghost" data-delcon="${c.id}"><i class="i i-trash-2"></i></button></div>`).join("") : `<p class="faint">Cadastre para ver os melhores clientes e quem está devendo.</p>`}</section>` : ""}
    <section class="panel"><h3><i class="i i-lock"></i>Senha e cópias de segurança</h3>
      <p class="faint">${S.vault ? "Seus dados estão <b>criptografados com senha</b>. Sem a senha ninguém lê o arquivo (nem você: não existe recuperação)." : "Coloque uma senha para criptografar tudo (AES-256). Ao abrir a Central, o Arasaka Eurodólar pede a senha."}</p>
      <div class="row">${S.vault ? `<button class="btn" data-act="pw-change"><i class="i i-key-round"></i>Trocar a senha</button><button class="btn ghost" data-act="pw-off"><i class="i i-lock-open"></i>Tirar a senha</button><button class="btn ghost" data-act="lock"><i class="i i-lock"></i>Trancar agora</button>` : `<button class="btn primary" data-act="pw-on"><i class="i i-lock"></i>Colocar senha</button>`}</div>
      <p class="faint">Uma cópia é feita sozinha todo dia (as últimas 14 ficam guardadas).</p>
      <div class="row"><button class="btn sm" data-act="backups"><i class="i i-history"></i>Voltar uma cópia</button><button class="btn sm" data-act="export"><i class="i i-download"></i>Exportar tudo</button><button class="btn sm ghost" data-act="import-backup"><i class="i i-upload"></i>Importar</button></div></section>
  </div>`;
}
function accDlg(a) {
  const w = W(), isNew = !a; a = a || { name: "", kind: "bank", initial: 0, color: "#22c55e", closeDay: 1, dueDay: 10 };
  openModal(`<h3>${isNew ? "Nova conta" : "Editar conta"}</h3><div class="form two-col"><label class="field span2"><span>Nome</span><input id="aN" value="${esc(a.name)}" autofocus placeholder="Ex.: Nubank, Itaú, Carteira"></label>
    <label class="field"><span>Tipo</span><select id="aK">${Object.entries(ACC_KIND).map(([k, [l]]) => `<option value="${k}" ${a.kind === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    <label class="field"><span>Saldo inicial</span><input id="aI" value="${money(a.initial || 0)}"></label>
    <label class="field card-only"><span>Dia que fecha a fatura</span><input id="aC" type="number" min="1" max="31" value="${a.closeDay || 1}"></label><label class="field card-only"><span>Dia que vence</span><input id="aD" type="number" min="1" max="31" value="${a.dueDay || 10}"></label>
    <label class="field card-only span2"><span>Limite do cartão</span><input id="aL" value="${a.limit ? money(a.limit) : ""}" placeholder="opcional"></label></div>
    <div class="colors">${COLORS.map((c) => `<button style="background:${c}" class="${a.color === c ? "on" : ""}" data-col="${c}"></button>`).join("")}</div>
    <div class="modal-actions">${isNew ? "" : `<button class="btn ghost" data-arch>${a.archived ? "Desarquivar" : "Arquivar"}</button>`}<span class="grow"></span><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>Salvar</button></div>`);
  let color = a.color;
  const kindUI = () => $$(".card-only", box).forEach((x) => (x.style.display = $("#aK").value === "card" ? "" : "none")); kindUI(); $("#aK").onchange = kindUI;
  $$("[data-col]", box).forEach((b) => (b.onclick = () => { color = b.dataset.col; $$("[data-col]", box).forEach((x) => x.classList.toggle("on", x === b)); }));
  box.querySelector("[data-n]").onclick = closeModal;
  const ar = box.querySelector("[data-arch]"); if (ar) ar.onclick = () => { const x = Fin.accOf(w, a.id); x.archived = !x.archived; closeModal(); changed(); };
  box.querySelector("[data-y]").onclick = () => {
    const n = { ...a, name: $("#aN").value.trim() || "Conta", kind: $("#aK").value, initial: Fin.parseMoney($("#aI").value || "0") || 0, color };
    if (n.kind === "card") { n.closeDay = Math.min(31, Math.max(1, +$("#aC").value || 1)); n.dueDay = Math.min(31, Math.max(1, +$("#aD").value || 10)); n.limit = Fin.parseMoney($("#aL").value || "0") || 0; n.initial = 0; }
    if (isNew) { n.id = Fin.uid(); w.accounts.push(n); } else w.accounts[w.accounts.findIndex((x) => x.id === a.id)] = n;
    closeModal(); changed();
  };
}
function catDlg(c) {
  const w = W(), isNew = !c; c = c || { name: "", kind: "out", icon: "tag", color: "#64748b" };
  openModal(`<h3>${isNew ? "Nova categoria" : "Editar categoria"}</h3><div class="form two-col"><label class="field"><span>Nome</span><input id="cN" value="${esc(c.name)}" autofocus></label>
    <label class="field"><span>Tipo</span><select id="cK"><option value="out" ${c.kind === "out" ? "selected" : ""}>Despesa</option><option value="in" ${c.kind === "in" ? "selected" : ""}>Receita</option></select></label></div>
    <div class="iconpick">${ICONS.map((i) => `<button class="${c.icon === i ? "on" : ""}" data-ic="${i}"><i class="i i-${i}"></i></button>`).join("")}</div>
    <div class="colors">${COLORS.map((x) => `<button style="background:${x}" class="${c.color === x ? "on" : ""}" data-col="${x}"></button>`).join("")}</div>
    <div class="modal-actions">${isNew ? "" : `<button class="btn ghost danger" data-del>Apagar</button>`}<span class="grow"></span><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>Salvar</button></div>`);
  let icon = c.icon, color = c.color;
  $$("[data-ic]", box).forEach((b) => (b.onclick = () => { icon = b.dataset.ic; $$("[data-ic]", box).forEach((x) => x.classList.toggle("on", x === b)); }));
  $$("[data-col]", box).forEach((b) => (b.onclick = () => { color = b.dataset.col; $$("[data-col]", box).forEach((x) => x.classList.toggle("on", x === b)); }));
  box.querySelector("[data-n]").onclick = closeModal;
  const del = box.querySelector("[data-del]"); if (del) del.onclick = guard(async () => { const n = w.tx.filter((t) => t.cat === c.id).length; closeModal(); if (await confirmBox(`Apagar "${c.name}"?`, n ? `${n} lançamentos ficam sem categoria.` : "", "Apagar", true)) { w.categories = w.categories.filter((x) => x.id !== c.id); w.tx.forEach((t) => { if (t.cat === c.id) t.cat = null; }); delete w.budgets[c.id]; changed(); } });
  box.querySelector("[data-y]").onclick = () => { const n = { ...c, name: $("#cN").value.trim() || "Categoria", kind: $("#cK").value, icon, color }; if (isNew) { n.id = Fin.uid(); w.categories.push(n); } else w.categories[w.categories.findIndex((x) => x.id === c.id)] = n; closeModal(); changed(); };
}
function passwordDlg(mode) {
  openModal(`<h3>${mode === "on" ? "Colocar senha" : "Trocar a senha"}</h3><div class="form"><label class="field"><span>Nova senha</span><input id="p1" type="password" autofocus></label><label class="field"><span>Repita a senha</span><input id="p2" type="password"></label></div>
    <div class="banner warn"><i class="i i-triangle-alert"></i><div><b>Não existe recuperação.</b> Se esquecer a senha, os dados ficam ilegíveis para sempre (é isso que protege). Anote num lugar seguro.</div></div>
    <div class="modal-actions"><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>Salvar senha</button></div>`);
  box.querySelector("[data-n]").onclick = closeModal;
  box.querySelector("[data-y]").onclick = guard(async () => {
    if ($("#p1").value.length < 6) return toast("Use pelo menos 6 caracteres", "err");
    if ($("#p1").value !== $("#p2").value) return toast("As senhas não são iguais", "err");
    clearTimeout(saveT); await call("save", S.db); await call("vault-set", $("#p1").value); S.vault = true; closeModal(); render(); toast("Senha definida: seus dados estão criptografados", "ok");
  });
}
async function backupsDlg() {
  const list = await call("backups");
  openModal(`<h3>Cópias de segurança</h3><p class="faint">Volte o Arasaka Eurodólar como estava num dia. O estado de agora vira uma cópia antes.</p><div class="blist">${list.map((b) => `<div class="arow"><i class="i i-${b.vault ? "lock" : "history"}"></i><span><b>${dBR(b.name.match(/\d{4}-\d{2}-\d{2}/)[0])}</b><em>${Math.ceil(b.size / 1024)} KB${b.vault ? " · com senha" : ""}</em></span><button class="btn sm" data-rs="${esc(b.name)}" data-v="${b.vault ? 1 : ""}">Voltar esta</button></div>`).join("") || `<p class="faint">Nenhuma cópia ainda.</p>`}</div><div class="modal-actions"><button class="btn" data-n>Fechar</button></div>`);
  box.querySelector("[data-n]").onclick = closeModal;
  $$("[data-rs]", box).forEach((b) => (b.onclick = guard(async () => {
    const name = b.dataset.rs;
    if (!b.dataset.v) { S.db = await call("restore", name, null); closeModal(); render(); return toast("Cópia restaurada", "ok"); }
    // cópia com senha: pede a senha daquele dia (o prompt() não existe no Electron)
    openModal(`<h3>Senha da cópia</h3><div class="form"><label class="field"><span>A senha que valia nesse dia</span><input id="rpw" type="password" autofocus></label></div><div class="modal-actions"><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>Voltar a cópia</button></div>`);
    box.querySelector("[data-n]").onclick = closeModal;
    box.querySelector("[data-y]").onclick = guard(async () => { S.db = await call("restore", name, $("#rpw").value); closeModal(); render(); toast("Cópia restaurada", "ok"); });
  })));
}

// ---------------------------------------------------------------- relatórios em arquivo
function csvOf(w, filter) {
  const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const rows = w.tx.filter(filter).sort((a, b) => a.date.localeCompare(b.date)).map((t) => [dBR(t.date), q(t.desc), { in: "Receita", out: "Despesa", transfer: "Transferência" }[t.type], q((Fin.catOf(w, t.cat) || {}).name || ""), q((Fin.accOf(w, t.account) || {}).name || ""), (t.type === "out" ? "-" : "") + money(t.amount).replace(/\./g, ""), t.paid ? "Sim" : "Não"].join(";"));
  return ["Data;Descrição;Tipo;Categoria;Conta;Valor;Pago", ...rows].join("\r\n");
}
function reportHtml(w) {
  const s = Fin.monthSummary(w, S.month), t = Fin.totals(w), dre = isBiz(w) ? Fin.dre(w, S.month, S.month) : null;
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${esc(w.name)} · ${esc(Fin.monthName(S.month))}</title>
<style>body{font:14px system-ui,Segoe UI,sans-serif;max-width:820px;margin:30px auto;color:#111}h1{margin:0}h2{margin-top:28px;font-size:16px;border-bottom:2px solid #ff0000;padding-bottom:4px}table{width:100%;border-collapse:collapse}td,th{padding:6px 8px;border-bottom:1px solid #eee;text-align:left}td.n{text-align:right;font-variant-numeric:tabular-nums}.k{display:flex;gap:12px}.k div{flex:1;border:1px solid #ddd;border-radius:10px;padding:10px}.k b{display:block;font-size:20px}.neg{color:#b91c1c}.pos{color:#0f766e}@media print{body{margin:0}}</style>
<h1>${esc(w.name)}</h1><p>Relatório de ${esc(Fin.monthName(S.month))} · gerado em ${dBR(today())} pelo Arasaka Eurodólar</p>
<div class="k"><div>${isBiz(w) ? "Faturamento" : "Receitas"}<b class="pos">${brl(s.income)}</b></div><div>Despesas<b class="neg">${brl(s.expense)}</b></div><div>Resultado<b class="${s.result < 0 ? "neg" : "pos"}">${brl(s.result)}</b></div><div>Saldo nas contas<b>${brl(t.cash)}</b></div></div>
${dre ? `<h2>DRE simplificado</h2><table>${[["Receita bruta", "receita"], ["(−) Impostos", "impostos"], ["Receita líquida", "liquida"], ["(−) Custos", "custos"], ["Lucro bruto", "bruto"], ["(−) Pessoal", "pessoal"], ["(−) Outras despesas", "despesas"], ["Lucro", "lucro"]].map(([l, k]) => `<tr><td>${l}</td><td class="n">${brl(dre[k])}</td></tr>`).join("")}</table>` : ""}
<h2>Despesas por categoria</h2><table>${s.cats.map((c) => `<tr><td>${esc(c.cat.name)}</td><td class="n">${brl(c.value)}</td><td class="n">${s.expense ? Math.round((c.value / s.expense) * 100) : 0}%</td></tr>`).join("")}</table>
<h2>Lançamentos</h2><table><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th style="text-align:right">Valor</th></tr>${w.tx.filter((x) => Fin.ym(x.date) === S.month && x.type !== "transfer").sort((a, b) => a.date.localeCompare(b.date)).map((x) => `<tr><td>${dBR(x.date)}</td><td>${esc(x.desc)}${x.paid ? "" : " (pendente)"}</td><td>${esc((Fin.catOf(w, x.cat) || {}).name || "")}</td><td class="n ${x.type === "out" ? "neg" : "pos"}">${x.type === "out" ? "−" : "+"}${brl(x.amount)}</td></tr>`).join("")}</table>
<p style="color:#888;margin-top:30px">Para guardar em PDF: Ctrl+P › Salvar como PDF.</p></html>`;
}

// ---------------------------------------------------------------- cliques
function bind() {
  const fq = $("#fq"); if (fq) fq.oninput = () => { S.f.q = fq.value; const pos = fq.selectionStart; render(); const n = $("#fq"); n.focus(); n.setSelectionRange(pos, pos); };
  for (const [id, k] of [["facc", "acc"], ["fcat", "cat"], ["ftype", "type"], ["fst", "status"]]) { const el = $("#" + id); if (el) el.onchange = () => { S.f[k] = el.value; render(); }; }
  $$("[data-bud]").forEach((i) => (i.onchange = () => { const v = Fin.parseMoney(i.value || "0"); if (v > 0) W().budgets[i.dataset.bud] = v; else delete W().budgets[i.dataset.bud]; changed(); }));
  if ($("#lV")) { ["#lV", "#lR", "#lN", "#lK", "#cI", "#cM", "#cR", "#cY"].forEach((s) => ($(s).oninput = calcs)); $("#lK").onchange = calcs; calcs(); }
  const ia = $("#impAcc"); if (ia) ia.onchange = () => { imp.acc = ia.value; imp.add = Fin.importRows(W(), imp.rows, imp.acc, { cardStatement: imp.card }); render(); };
  const ic = $("#impCard"); if (ic) ic.onchange = () => { imp.card = ic.checked; imp.add = Fin.importRows(W(), imp.rows, imp.acc, { cardStatement: imp.card }); render(); };
  $$("[data-ic]").forEach((s) => s.tagName === "SELECT" && (s.onchange = () => { const t = imp.add[+s.dataset.ic]; t.cat = s.value || null; if (t.cat) Fin.learn(W(), t.desc, t.cat, t.type); }));
  const sn = $("#sName"); if (sn) sn.onchange = () => { W().name = sn.value.trim() || W().name; changed(); };
  const sb = $("#sBiz"); if (sb) sb.onchange = () => { W().biz = sb.value; changed(); };
  const sm = $("#sMei"); if (sm) sm.onchange = () => { W().settings.meiLimit = Fin.parseMoney(sm.value) || 8100000; changed(); };
}
$("#content").addEventListener("click", guard(async (e) => {
  const t = e.target.closest("[data-act],[data-go],[data-tx],[data-toggle],[data-pay],[data-w],[data-inv],[data-payinv],[data-dep],[data-goal],[data-acc],[data-cat],[data-rec],[data-delcon],[data-wcolor]"); if (!t) return;
  if (t.tagName === "A") e.preventDefault();
  const w = S.db && W();
  if (t.dataset.go) { if (t.dataset.go === "import") { S.view = "tools"; render(); return $("#import").scrollIntoView({ block: "start" }); } return go(t.dataset.go); }
  if (t.dataset.toggle) { e.stopPropagation(); const x = w.tx.find((y) => y.id === t.dataset.toggle); x.paid = !x.paid; if (x.link) for (const ww of S.db.wallets) for (const y of ww.tx) if (y.link === x.link) y.paid = x.paid; return changed(); }
  if (t.dataset.pay) { const x = w.tx.find((y) => y.id === t.dataset.pay); x.paid = true; if (x.date > today()) x.date = today(); toast(`${x.desc}: ${x.type === "in" ? "recebido" : "pago"}`, "ok"); return changed(); }
  if (t.dataset.tx) return txEditor(w.tx.find((y) => y.id === t.dataset.tx));
  if (t.dataset.w) { S.db.current = t.dataset.w; S.all = false; S.view = "overview"; persist(); return render(); }
  if (t.dataset.inv) { const [c, k] = t.dataset.inv.split("|"); S.inv = { ...(S.inv || {}), [c]: k }; return render(); }
  if (t.dataset.payinv) {
    const [c, k] = t.dataset.payinv.split("|"), inv = Fin.invoices(w, c).find((i) => i.key === k), banks = w.accounts.filter((a) => a.kind !== "card" && !a.archived);
    openModal(`<h3>Pagar a fatura de ${Fin.monthName(k)}</h3><div class="form two-col"><label class="field"><span>Valor</span><input id="pv" value="${money(inv.open)}"></label><label class="field"><span>Data</span><input id="pd" type="date" value="${today() < inv.due ? today() : inv.due}"></label>
      <label class="field span2"><span>Pagar com</span><select id="pa">${banks.map((a) => `<option value="${a.id}">${esc(a.name)} (${brl(Fin.balance(w, a.id))})</option>`).join("")}</select></label></div><div class="modal-actions"><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>Pagar</button></div>`);
    box.querySelector("[data-n]").onclick = closeModal;
    box.querySelector("[data-y]").onclick = () => { w.tx.push({ id: Fin.uid(), date: $("#pd").value, desc: `Pagamento fatura ${Fin.accOf(w, c).name}`, amount: Fin.parseMoney($("#pv").value), type: "transfer", account: $("#pa").value, toAccount: c, invoice: k, paid: true }); closeModal(); changed(); toast("Fatura paga", "ok"); };
    return;
  }
  if (t.dataset.dep) {
    const g = w.goals.find((x) => x.id === t.dataset.dep);
    openModal(`<h3>Guardar para "${esc(g.name)}"</h3><div class="form"><label class="field"><span>Valor (negativo para tirar)</span><input id="dv" autofocus></label></div><p class="faint">Só registra o quanto já guardou para a meta (o dinheiro continua na conta onde está).</p><div class="modal-actions"><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>Guardar</button></div>`);
    box.querySelector("[data-n]").onclick = closeModal;
    box.querySelector("[data-y]").onclick = () => { const v = Fin.parseMoney($("#dv").value); if (!v) return; g.deposits = g.deposits || []; g.deposits.push({ date: today(), amount: v }); closeModal(); changed(); };
    return;
  }
  if (t.dataset.goal) return goalDlg(w.goals.find((x) => x.id === t.dataset.goal));
  if (t.dataset.acc) return accDlg(Fin.accOf(w, t.dataset.acc));
  if (t.dataset.cat) return catDlg(Fin.catOf(w, t.dataset.cat));
  if (t.dataset.rec) { const r = w.recurrences.find((x) => x.id === t.dataset.rec); r.paused = !r.paused; if (!r.paused) Fin.materialize(w); else w.tx = w.tx.filter((x) => !(x.recId === r.id && !x.paid && x.date > today())); return changed(); }
  if (t.dataset.delcon) { w.contacts = w.contacts.filter((c) => c.id !== t.dataset.delcon); return changed(); }
  if (t.dataset.wcolor) { w.color = t.dataset.wcolor; return changed(); }
  switch (t.dataset.act) {
    case "csv": { const f = await call("save-file", csvOf(w, (x) => Fin.ym(x.date) === S.month), `${w.name} ${S.month}.csv`, "csv"); if (f) toast("CSV salvo (abre no Excel)", "ok"); return; }
    case "csv-year": { const y = S.month.slice(0, 4), f = await call("save-file", csvOf(w, (x) => x.date.startsWith(y)), `${w.name} ${y}.csv`, "csv"); if (f) toast("CSV salvo", "ok"); return; }
    case "report-html": { const f = await call("save-file", reportHtml(w), `${w.name} ${S.month}.html`, "html"); if (f) { toast("Relatório salvo: abra e use Ctrl+P para PDF", "ok"); call("show-file", f); } return; }
    case "new-bill": return txEditor(null, { paid: false, date: Fin.addDays(today(), 7) });
    case "das": return txEditor(null, { desc: "DAS MEI", paid: false, date: `${Fin.ym(today())}-20`, cat: (Fin.catByName(w, "impostos", "out") || {}).id, amount: 0 });
    case "new-card": return accDlg({ name: "", kind: "card", closeDay: 1, dueDay: 10, color: "#ff0000" });
    case "new-acc": return accDlg();
    case "new-cat": return catDlg();
    case "new-goal": return goalDlg();
    case "reserve-goal": w.goals.push({ id: Fin.uid(), name: isBiz(w) ? "Capital de giro" : "Reserva de emergência", icon: "shield-check", target: +t.dataset.v, deadline: Fin.addMonths(today(), 12), deposits: [] }); return changed();
    case "new-contact": {
      openModal(`<h3>Cliente ou fornecedor</h3><div class="form two-col"><label class="field"><span>Nome</span><input id="kn" autofocus></label><label class="field"><span>Tipo</span><select id="kk"><option value="client">Cliente</option><option value="supplier">Fornecedor</option></select></label></div><div class="modal-actions"><button class="btn" data-n>Cancelar</button><button class="btn primary" data-y>Adicionar</button></div>`);
      box.querySelector("[data-n]").onclick = closeModal; box.querySelector("[data-y]").onclick = () => { if ($("#kn").value.trim()) w.contacts.push({ id: Fin.uid(), name: $("#kn").value.trim(), kind: $("#kk").value }); closeModal(); changed(); }; return;
    }
    case "clear-rules": w.rules = []; return changed();
    case "del-wallet": {
      if (S.db.wallets.length < 2) return toast("Crie pelo menos outra carteira antes de apagar esta", "err");
      const others = S.db.wallets.filter((x) => x.id !== w.id);
      const cross = w.tx.filter((t) => t.link && others.some((o) => o.tx.some((y) => y.link === t.link)));
      if (cross.length && !(await confirmBox(`Apagar a carteira "${w.name}"?`, `Todos os ${w.tx.length} lançamentos dela somem. ${cross.length} ${cross.length === 1 ? "lançamento está ligado" : "lançamentos estão ligados"} a transferências ou pró-labore com outra carteira, que ${cross.length === 1 ? "vai ficar" : "vão ficar"} sem a outra ponta. (Fica uma cópia em Ajustes › Voltar uma cópia, por 14 dias.)`, "Apagar", true))) return;
      S.db.wallets = others; S.db.current = (others[0] || {}).id; S.all = false; S.view = "overview"; changed(); toast(`Carteira "${w.name}" apagada`, "ok");
      return;
    }
    case "import": { const f = await call("read-statement"); if (!f) return; const rows = /<OFX>|OFXHEADER|<STMTTRN>/i.test(f.text) ? Fin.parseOFX(f.text) : Fin.parseCSV(f.text); if (!rows.length) return toast("Não reconheci o formato do extrato (OFX ou CSV com data e valor)", "err"); const acc = (w.accounts.find((a) => a.kind === "bank" && !a.archived) || w.accounts[0]).id; imp = { name: f.name, rows, acc, card: false, add: Fin.importRows(w, rows, acc) }; return render(); }
    case "imp-cancel": imp = null; return render();
    case "imp-go": { w.tx.push(...imp.add); const n = imp.add.length; imp = null; S.view = "tx"; S.month = Fin.ym(today()); changed(); return toast(`${n} lançamentos importados`, "ok"); }
    case "prolabore": case "xfer": {
      const v = Fin.parseMoney($("#xV").value || "0"); if (!(v > 0)) return toast("Coloque o valor", "err");
      const to = S.db.wallets.find((x) => x.id === $("#xW").value), date = $("#xD").value || today(), link = Fin.uid(), toAcc = (to.accounts.find((a) => a.kind === "bank" && !a.archived) || to.accounts[0]).id, pro = t.dataset.act === "prolabore";
      w.tx.push({ id: Fin.uid(), date, desc: pro ? "Pró-labore" : `Transferência para ${to.name}`, amount: v, type: "out", account: $("#xFrom").value, cat: pro ? (Fin.catByName(w, "pró-labore", "out") || {}).id : null, paid: true, link, cross: !pro });
      to.tx.push({ id: Fin.uid(), date, desc: pro ? `Pró-labore (${w.name})` : `Transferência de ${w.name}`, amount: v, type: "in", account: toAcc, cat: pro ? (Fin.catByName(to, "salário", "in") || Fin.catByName(to, "outras receitas", "in") || {}).id : null, paid: true, link, cross: !pro });
      changed(); return toast(pro ? `Pró-labore de ${brl(v)} lançado nas duas carteiras` : "Transferido", "ok");
    }
    case "pw-on": return passwordDlg("on");
    case "pw-change": return passwordDlg("change");
    case "pw-off": if (await confirmBox("Tirar a senha?", "Os dados voltam a ficar sem criptografia neste PC.", "Tirar a senha", true)) { await call("vault-set", null); S.vault = false; render(); toast("Senha retirada", "ok"); } return;
    case "lock": return call("lock");
    case "backups": return backupsDlg();
    case "export": { const f = await call("export"); if (f) toast("Cópia exportada", "ok"); return; }
    case "import-backup": if (await confirmBox("Importar uma cópia?", "Tudo o que está aqui agora é trocado pelo arquivo (o estado atual vira uma cópia antes).", "Escolher arquivo")) { const db = await call("import-backup"); if (db) { S.db = db; render(); toast("Cópia importada", "ok"); } } return;
  }
}));
document.addEventListener("keydown", (e) => {
  if (e.target.closest("input,select,textarea") || !modal.hidden) return;
  if (e.key === "n" || e.key === "N") { e.preventDefault(); txEditor(); }
  if (e.key === "/") { e.preventDefault(); qIn.focus(); }
});
boot().catch((e) => { $("#content").innerHTML = `<div class="empty-box"><i class="i i-triangle-alert"></i><b>Não deu para abrir</b><span>${esc(e.message)}</span></div>`; });
