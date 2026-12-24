// Piphin Finanças · núcleo: contas, saldos, faturas de cartão, recorrências, parcelas, orçamentos, metas, DRE, assinaturas,
// lançamento rápido em português e importação de extratos (OFX/CSV). Usado pela tela e pelo motor (IA).
// Dinheiro sempre em CENTAVOS (inteiros); datas em "AAAA-MM-DD".
(function (root) {
  "use strict";
  // ---------------------------------------------------------------- utilidades
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const parseDate = (s) => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return iso(d); };
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate(); // m: 0-11
  // soma meses mantendo o dia (31/01 + 1 mês = 28 ou 29/02)
  const addMonths = (s, n, day) => { const d = parseDate(s); const t = new Date(d.getFullYear(), d.getMonth() + n, 1); t.setDate(Math.min(day || d.getDate(), daysInMonth(t.getFullYear(), t.getMonth()))); return iso(t); };
  const ym = (s) => String(s).slice(0, 7);
  const ymAdd = (k, n) => { const [y, m] = k.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const monthName = (k, short) => { const [y, m] = k.split("-").map(Number); const d = new Date(y, m - 1, 15); if (!short) return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); const n = d.toLocaleDateString("pt-BR", { month: "short" }); return (/^[a-zç]{3}.$/.test(n) ? n.slice(0, 3) : n) + "/" + String(y).slice(2); };
  const brl = (c, opts = {}) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", ...(opts.compact ? { notation: "compact", maximumFractionDigits: 1 } : {}) });
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  // "1.234,56", "1234.56", "R$ 1.234", "-50" -> centavos
  function parseMoney(s) {
    let t = String(s).replace(/[^\d,.-]/g, "");
    const neg = t.startsWith("-"); t = t.replace(/-/g, "");
    if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
    else if (/\.\d{3}(\.|$)/.test(t) && !/\.\d{1,2}$/.test(t)) t = t.replace(/\./g, "");
    else t = t.replace(/,/g, "");
    const v = Math.round(parseFloat(t) * 100);
    return isFinite(v) ? (neg ? -v : v) : NaN;
  }

  // ---------------------------------------------------------------- carteira nova (pessoal ou empresa)
  const C = (name, icon, color, kind) => ({ id: uid(), name, icon, color, kind });
  function defaultCategories(type) {
    const inc = type === "business"
      ? [["Vendas", "store", "#22c55e"], ["Serviços", "briefcase", "#14b8a6"], ["Outras receitas", "coins", "#84cc16"]]
      : [["Salário", "banknote", "#22c55e"], ["Freelance e extras", "laptop", "#14b8a6"], ["Rendimentos", "trending-up", "#84cc16"], ["Reembolsos", "undo-2", "#06b6d4"], ["Outras receitas", "coins", "#10b981"]];
    const exp = type === "business"
      ? [["Impostos (DAS/Simples)", "landmark", "#ef4444"], ["Fornecedores e mercadorias", "package", "#f97316"], ["Folha de pagamento", "users", "#f59e0b"], ["Pró-labore", "hand-coins", "#eab308"],
        ["Aluguel e condomínio", "building-2", "#a855f7"], ["Marketing", "megaphone", "#ec4899"], ["Software e assinaturas", "laptop", "#6366f1"], ["Contador", "calculator", "#8b5cf6"],
        ["Taxas e maquininha", "credit-card", "#64748b"], ["Equipamentos", "hammer", "#0ea5e9"], ["Frete e transporte", "bus", "#06b6d4"], ["Outras despesas", "receipt", "#94a3b8"]]
      : [["Moradia", "home", "#a855f7"], ["Mercado", "shopping-cart", "#f97316"], ["Restaurantes e delivery", "utensils", "#ef4444"], ["Transporte", "car", "#0ea5e9"], ["Contas da casa", "zap", "#eab308"],
        ["Saúde", "heart-pulse", "#f43f5e"], ["Educação", "graduation-cap", "#6366f1"], ["Lazer", "gamepad-2", "#ec4899"], ["Compras", "shopping-bag", "#d946ef"], ["Assinaturas", "tv", "#8b5cf6"],
        ["Impostos e taxas", "landmark", "#64748b"], ["Pets", "paw-print", "#f59e0b"], ["Viagem", "plane", "#06b6d4"], ["Presentes e doações", "gift", "#14b8a6"], ["Outras despesas", "receipt", "#94a3b8"]];
    return [...inc.map(([n, i, c]) => C(n, i, c, "in")), ...exp.map(([n, i, c]) => C(n, i, c, "out"))];
  }
  function newWallet(name, type = "personal", opts = {}) {
    const w = { id: uid(), name, type, biz: type === "business" ? opts.biz || "mei" : null, color: opts.color || (type === "business" ? "#3b82f6" : "#8b5cf6"), created: today(),
      accounts: [{ id: uid(), name: type === "business" ? "Conta PJ" : "Conta corrente", kind: "bank", initial: 0, color: "#22c55e" }],
      categories: defaultCategories(type), tx: [], recurrences: [], budgets: {}, goals: [], contacts: [], rules: [], settings: { meiLimit: 8100000 } };
    w.accounts.push({ id: uid(), name: "Dinheiro", kind: "cash", initial: 0, color: "#84cc16" });
    return w;
  }
  const catOf = (w, id) => w.categories.find((c) => c.id === id);
  const accOf = (w, id) => w.accounts.find((a) => a.id === id);
  const catByName = (w, name, kind) => { const n = norm(name); return w.categories.find((c) => norm(c.name) === n && (!kind || c.kind === kind)) || w.categories.find((c) => norm(c.name).includes(n) && (!kind || c.kind === kind)); };

  // ---------------------------------------------------------------- saldos
  // efeito de uma transação no saldo de uma conta (só as pagas contam no saldo de hoje)
  function effect(t, accId) {
    if (t.type === "in") return t.account === accId ? t.amount : 0;
    if (t.type === "out") return t.account === accId ? -t.amount : 0;
    if (t.type === "transfer") return (t.account === accId ? -t.amount : 0) + (t.toAccount === accId ? t.amount : 0);
    return 0;
  }
  function balance(w, accId, { until = null, includePending = false } = {}) {
    const a = accOf(w, accId); let b = a ? a.initial || 0 : 0;
    for (const t of w.tx) { if ((!t.paid && !includePending) || (until && t.date > until)) continue; b += effect(t, accId); }
    return b;
  }
  // patrimônio: contas (cartão entra negativo = o que se deve) + metas guardadas ficam nas próprias contas
  function totals(w, opts) {
    const per = w.accounts.filter((a) => !a.archived).map((a) => ({ acc: a, balance: balance(w, a.id, opts) }));
    return { per, total: per.reduce((s, x) => s + x.balance, 0), cash: per.filter((x) => x.acc.kind !== "card").reduce((s, x) => s + x.balance, 0), debt: per.filter((x) => x.acc.kind === "card").reduce((s, x) => s + Math.min(0, x.balance), 0) };
  }

  // ---------------------------------------------------------------- mês: receitas, despesas, categorias
  // pelo "regime de competência": a data da compra (no cartão também), sem transferências
  function monthSummary(w, month, { paidOnly = false } = {}) {
    let inc = 0, exp = 0; const byCat = {};
    for (const t of w.tx) {
      if (ym(t.date) !== month || t.type === "transfer" || (paidOnly && !t.paid) || t.cross) continue;
      if (t.type === "in") inc += t.amount; else { exp += t.amount; byCat[t.cat || "_"] = (byCat[t.cat || "_"] || 0) + t.amount; }
    }
    const cats = Object.entries(byCat).map(([id, v]) => ({ cat: catOf(w, id) || { id, name: "Sem categoria", color: "#94a3b8", icon: "tag" }, value: v })).sort((a, b) => b.value - a.value);
    return { month, income: inc, expense: exp, result: inc - exp, cats };
  }
  const history = (w, month, n = 12) => Array.from({ length: n }, (_, i) => monthSummary(w, ymAdd(month, i - n + 1)));

  // ---------------------------------------------------------------- cartão de crédito
  // compra entra na fatura que fecha no "dia de fechamento": até o dia anterior ao fechamento vai para a fatura deste mês
  function invoiceOf(card, date) {
    const d = parseDate(date), close = card.closeDay || 1, due = card.dueDay || 10;
    let y = d.getFullYear(), m = d.getMonth();
    if (d.getDate() >= close) m += 1; // passou do fechamento: próxima fatura
    const closeDate = new Date(y, m, Math.min(close, daysInMonth(y, ((m % 12) + 12) % 12)));
    const dueDate = new Date(closeDate.getFullYear(), closeDate.getMonth() + (due <= close ? 1 : 0), 1);
    dueDate.setDate(Math.min(due, daysInMonth(dueDate.getFullYear(), dueDate.getMonth())));
    return { key: iso(closeDate).slice(0, 7), close: iso(closeDate), due: iso(dueDate) };
  }
  function invoices(w, cardId) {
    const card = accOf(w, cardId); if (!card) return [];
    const map = new Map();
    for (const t of w.tx) {
      if (t.account !== cardId || t.type !== "out") continue;
      const inv = invoiceOf(card, t.date);
      const e = map.get(inv.key) || { ...inv, total: 0, items: [] };
      e.total += t.amount; e.items.push(t); map.set(inv.key, e);
    }
    const paidTo = w.tx.filter((t) => t.type === "transfer" && t.toAccount === cardId);
    const list = [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
    // pagamentos: transferências para o cartão marcadas com a fatura (ou, sem marca, abatem da mais antiga em aberto)
    const pay = {}; for (const p of paidTo) if (p.paid) pay[p.invoice || "_"] = (pay[p.invoice || "_"] || 0) + p.amount;
    let loose = pay._ || 0;
    for (const inv of list) { inv.paid = pay[inv.key] || 0; if (inv.paid < inv.total && loose > 0) { const x = Math.min(loose, inv.total - inv.paid); inv.paid += x; loose -= x; } inv.open = inv.total - inv.paid; inv.status = inv.open <= 0 ? "paga" : inv.close > today() ? "aberta" : inv.due < today() ? "atrasada" : "fechada"; }
    return list;
  }

  // ---------------------------------------------------------------- recorrências e parcelas
  // gera as ocorrências que faltam (até hoje + horizonte) como lançamentos pendentes; devolve os novos
  function materialize(w, horizon = 45) {
    const end = addDays(today(), horizon), created = [];
    for (const r of w.recurrences) {
      if (r.paused) continue;
      let d = r.next || r.start;
      while (d <= end && (!r.until || d <= r.until)) {
        if (!w.tx.some((t) => t.recId === r.id && t.date === d)) {
          const t = { ...r.tpl, id: uid(), date: d, recId: r.id, paid: false };
          w.tx.push(t); created.push(t);
        }
        d = r.freq === "weekly" ? addDays(d, 7) : r.freq === "yearly" ? addMonths(d, 12, r.day) : addMonths(d, 1, r.day);
      }
      r.next = d;
    }
    return created;
  }
  // compra parcelada: N lançamentos, um por mês (no cartão, cada um cai na fatura do mês certo)
  function installments(base, n) {
    const group = uid(), per = Math.floor(base.amount / n), rest = base.amount - per * n, day = parseDate(base.date).getDate();
    return Array.from({ length: n }, (_, i) => ({ ...base, id: uid(), amount: per + (i === 0 ? rest : 0), date: addMonths(base.date, i, day), group, inst: `${i + 1}/${n}`, desc: `${base.desc} (${i + 1}/${n})`, paid: base.paid !== false }));
  }

  // ---------------------------------------------------------------- contas a pagar e a receber
  function agenda(w, { from = addDays(today(), -60), to = addDays(today(), 30) } = {}) {
    const t0 = today();
    return w.tx.filter((t) => !t.paid && t.type !== "transfer" && t.date >= from && t.date <= to && !(accOf(w, t.account) || {}).kind?.includes("card"))
      .map((t) => ({ ...t, overdue: t.date < t0, dueToday: t.date === t0 })).sort((a, b) => a.date.localeCompare(b.date));
  }
  // previsão do saldo dia a dia (o que está pendente e as recorrências entram)
  function forecast(w, days = 90) {
    const start = today(), accs = w.accounts.filter((a) => a.kind !== "card" && !a.archived).map((a) => a.id);
    let bal = accs.reduce((s, id) => s + balance(w, id), 0);
    const out = [{ date: start, balance: bal }];
    // recorrências ainda não geradas além do horizonte
    const future = w.tx.filter((t) => !t.paid && t.date >= start);
    const rec = []; for (const r of w.recurrences) { if (r.paused) continue; let d = r.next || r.start; const end = addDays(start, days); while (d <= end && (!r.until || d <= r.until)) { if (!w.tx.some((t) => t.recId === r.id && t.date === d)) rec.push({ ...r.tpl, date: d, paid: false }); d = r.freq === "weekly" ? addDays(d, 7) : r.freq === "yearly" ? addMonths(d, 12, r.day) : addMonths(d, 1, r.day); } }
    // faturas de cartão em aberto saem da conta no vencimento
    const cardDue = []; for (const a of w.accounts.filter((x) => x.kind === "card")) for (const inv of invoices(w, a.id)) if (inv.open > 0 && inv.due >= start) cardDue.push({ date: inv.due, amount: inv.open });
    for (let i = 1; i <= days; i++) {
      const d = addDays(start, i);
      for (const t of [...future, ...rec]) if (t.date === d && accs.includes(t.account)) bal += t.type === "in" ? t.amount : t.type === "out" ? -t.amount : 0;
      for (const c of cardDue) if (c.date === d) bal -= c.amount;
      out.push({ date: d, balance: bal });
    }
    return out;
  }

  // ---------------------------------------------------------------- orçamentos e metas
  function budgets(w, month) {
    const s = monthSummary(w, month), dayFrac = month === ym(today()) ? new Date().getDate() / daysInMonth(+month.slice(0, 4), +month.slice(5) - 1) : 1;
    return Object.entries(w.budgets || {}).filter(([, v]) => v > 0).map(([cat, limit]) => {
      const spent = (s.cats.find((c) => c.cat.id === cat) || { value: 0 }).value;
      return { cat: catOf(w, cat) || { name: "?", color: "#94a3b8", icon: "tag" }, limit, spent, pct: spent / limit, pace: dayFrac ? spent / dayFrac : spent, over: spent > limit, warn: spent / limit >= 0.8 || spent / dayFrac > limit * 1.05 };
    }).sort((a, b) => b.pct - a.pct);
  }
  function goalStatus(g) {
    const saved = (g.deposits || []).reduce((s, d) => s + d.amount, 0), left = Math.max(0, g.target - saved);
    let perMonth = null;
    if (g.deadline) { const months = Math.max(1, Math.round((parseDate(g.deadline) - new Date()) / (30.44 * 86400000))); perMonth = Math.ceil(left / months); }
    return { saved, left, pct: g.target ? Math.min(1, saved / g.target) : 0, perMonth };
  }
  // média das despesas dos últimos 3 meses fechados (para a reserva de emergência)
  function avgExpense(w, months = 3) { const h = history(w, ymAdd(ym(today()), -1), months); return Math.round(h.reduce((s, m) => s + m.expense, 0) / months); }

  // ---------------------------------------------------------------- empresa: DRE e MEI
  function dre(w, from, to) {
    const tx = w.tx.filter((t) => t.date.slice(0, 7) >= from && t.date.slice(0, 7) <= to && t.type !== "transfer" && !t.cross);
    const sum = (f) => tx.filter(f).reduce((s, t) => s + t.amount, 0);
    const cname = (t) => norm((catOf(w, t.cat) || {}).name);
    const receita = sum((t) => t.type === "in");
    const impostos = sum((t) => t.type === "out" && /imposto|das|simples|taxa/.test(cname(t)) && !/maquininha/.test(cname(t)));
    const custos = sum((t) => t.type === "out" && /fornecedor|mercadoria|frete/.test(cname(t)));
    const pessoal = sum((t) => t.type === "out" && /folha|pro-labore|pró-labore|pro labore/.test(cname(t)));
    const despesas = sum((t) => t.type === "out") - impostos - custos - pessoal;
    const liquida = receita - impostos, bruto = liquida - custos, lucro = bruto - pessoal - despesas;
    return { receita, impostos, liquida, custos, bruto, pessoal, despesas, lucro, margem: receita ? lucro / receita : 0 };
  }
  function mei(w, year = new Date().getFullYear()) {
    const rev = w.tx.filter((t) => t.type === "in" && !t.cross && t.date.startsWith(String(year))).reduce((s, t) => s + t.amount, 0);
    const limit = (w.settings && w.settings.meiLimit) || 8100000, now = new Date(), frac = year === now.getFullYear() ? (now.getMonth() + now.getDate() / 31) / 12 : 1;
    return { year, revenue: rev, limit, pct: rev / limit, projected: frac ? Math.round(rev / frac) : rev, left: limit - rev };
  }

  // ---------------------------------------------------------------- gastos fixos e assinaturas descobertos no histórico
  function subscriptions(w) {
    const since = ym(addDays(today(), -200)), groups = new Map();
    for (const t of w.tx) {
      if (t.type !== "out" || t.date < since + "-01" || t.group) continue;
      const k = norm(t.desc).replace(/\d+/g, "").replace(/\s*\(.*\)\s*$/, "").trim(); if (k.length < 3) continue;
      const g = groups.get(k) || []; g.push(t); groups.set(k, g);
    }
    const out = [];
    for (const [k, list] of groups) {
      const months = new Set(list.map((t) => ym(t.date)));
      if (months.size < 3 || list.length > months.size * 1.25) continue; // uma vez por mês (não o mercado de toda semana)
      const amounts = list.map((t) => t.amount).sort((a, b) => a - b), med = amounts[Math.floor(amounts.length / 2)];
      if (amounts.filter((a) => Math.abs(a - med) <= med * 0.08).length < list.length * 0.8) continue; // quase o mesmo valor todo mês
      const last = list.reduce((a, b) => (a.date > b.date ? a : b));
      out.push({ name: last.desc.replace(/\s*\(\d+\/\d+\)$/, ""), monthly: med, yearly: med * 12, months: months.size, last: last.date, cat: last.cat, active: last.date >= addDays(today(), -40) });
    }
    return out.sort((a, b) => b.monthly - a.monthly);
  }

  // ---------------------------------------------------------------- dicas do mês (fatos, sem conselho de investimento)
  function insights(w, month) {
    const cur = monthSummary(w, month), prev = [1, 2, 3].map((i) => monthSummary(w, ymAdd(month, -i))), tips = [];
    for (const c of cur.cats.slice(0, 6)) {
      const avg = prev.reduce((s, p) => s + ((p.cats.find((x) => x.cat.id === c.cat.id) || {}).value || 0), 0) / 3;
      if (avg > 5000 && c.value > avg * 1.3) tips.push({ kind: "up", icon: "trending-up", text: `${c.cat.name}: ${brl(c.value)} este mês, ${Math.round((c.value / avg - 1) * 100)}% acima da média dos últimos 3 meses (${brl(Math.round(avg))}).` });
      else if (avg > 5000 && c.value < avg * 0.7 && month < ym(today())) tips.push({ kind: "down", icon: "trending-down", text: `${c.cat.name}: ${brl(c.value)}, ${Math.round((1 - c.value / avg) * 100)}% abaixo da média. Boa!` });
    }
    const big = w.tx.filter((t) => ym(t.date) === month && t.type === "out" && !t.cross).sort((a, b) => b.amount - a.amount)[0];
    if (big) tips.push({ kind: "info", icon: "receipt", text: `Maior gasto do mês: ${big.desc} (${brl(big.amount)}).` });
    const subs = subscriptions(w).filter((s) => s.active);
    if (subs.length) tips.push({ kind: "info", icon: "repeat", text: `${subs.length} ${subs.length === 1 ? "gasto fixo" : "gastos fixos e assinaturas"} somam ${brl(subs.reduce((s, x) => s + x.monthly, 0))}/mês, ou ${brl(subs.reduce((s, x) => s + x.yearly, 0))} por ano.` });
    if (month === ym(today())) {
      const pend = w.tx.filter((t) => ym(t.date) === month && !t.paid && t.type !== "transfer" && !t.cross);
      const endBal = cur.income - cur.expense;
      if (pend.length) tips.push({ kind: endBal >= 0 ? "ok" : "warn", icon: endBal >= 0 ? "circle-check" : "triangle-alert", text: `Contando o que ainda vai entrar e sair, o mês fecha ${endBal >= 0 ? "com sobra de" : "no vermelho em"} ${brl(Math.abs(endBal))}.` });
    }
    return tips;
  }

  // ---------------------------------------------------------------- categorizar sozinho (regras aprendidas + palavras-chave)
  const KEYWORDS = [
    [/ifood|rappi|restaurante|lanchonete|pizzaria|pizza|hamburguer|hamburgueria|lanche|acai|sorvete|churrascaria|sushi|esfiha|pastelaria|burger|mc ?donald|bk |habib|outback|padaria|cafeteria|starbucks|delivery/, "restaurante"],
    [/uber|99 ?(app|pop|taxi)|cabify|posto|shell|ipiranga|petrobras|br mania|combustivel|estacionamento|sem parar|conectcar|metro|onibus|bilhete unico|pedagio/, "transporte"],
    [/netflix|spotify|prime video|amazon prime|disney|hbo|max\.com|globoplay|youtube premium|deezer|apple\.com|icloud|google one|paramount|crunchyroll|xbox game pass|playstation plus|chatgpt|openai|claude/, "assinatura"],
    [/mercado|supermercado|carrefour|assai|atacadao|pao de acucar|extra |dia %|sams club|big |hortifruti|sacolao|zaffari|guanabara|condor|savegnago/, "mercado"],
    [/farmacia|drogasil|droga raia|pague menos|panvel|drogaria|hospital|clinica|laboratorio|dentista|unimed|amil|hapvida|sulamerica/, "saude"],
    [/enel|sabesp|copel|cemig|light|celesc|coelba|cpfl|energisa|equatorial|comgas|claro|vivo|tim |oi |net |sky |internet|telefone/, "contas"],
    [/aluguel|condominio|iptu|imobiliaria/, "moradia"],
    [/steam|epic games|playstation|xbox|nintendo|riot|cinema|ingresso|show|teatro|parque|bar /, "lazer"],
    [/amazon|mercado ?livre|mercadolivre|shopee|magalu|magazine luiza|americanas|aliexpress|shein|casas bahia|kabum|renner|riachuelo|c&a|zara|centauro|netshoes/, "compras"],
    [/escola|faculdade|universidade|curso|udemy|alura|livraria/, "educa"],
    [/petshop|pet shop|petz|cobasi|veterinari|racao/, "pet"],
    [/hotel|airbnb|booking|latam|gol |azul |decolar|123milhas|passagem/, "viage"],
    [/salario|pagamento de salario|folha|holerite/, "salario"],
    [/rendimento|juros|dividendo|cdb|tesouro/, "rendimento"],
    [/\bdas\b|simples nacional|darf|receita federal|inss|iss |icms/, "imposto"],
    [/stone|cielo|getnet|rede |pagseguro|sumup|mercado pago tarifa|tarifa|taxa/, "taxa"],
    [/contabil|contador|contabilidade/, "contador"],
    [/meta ads|facebook ads|google ads|anuncio/, "marketing"],
  ];
  function guessCategory(w, desc, type) {
    const n = norm(desc);
    const rule = (w.rules || []).find((r) => n.includes(r.match) && (!r.type || r.type === type));
    if (rule && catOf(w, rule.cat)) return rule.cat;
    for (const [re, key] of KEYWORDS) if (re.test(n + " ")) { const c = w.categories.find((x) => x.kind === type && norm(x.name).includes(key)); if (c) return c.id; }
    return null;
  }
  // a pessoa corrigiu a categoria: guarda a regra (as 2-3 primeiras palavras da descrição)
  function learn(w, desc, cat, type) {
    const words = norm(desc).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().split(" ").filter((x) => x.length > 2 && !/^\d+$/.test(x)).slice(0, 2).join(" ");
    if (words.length < 3) return;
    w.rules = (w.rules || []).filter((r) => r.match !== words); w.rules.unshift({ match: words, cat, type }); w.rules = w.rules.slice(0, 500);
  }

  // ---------------------------------------------------------------- lançamento rápido em português
  // "mercado 120,50 ontem" · "+ salário 3500 dia 5" · "netflix 55,90 todo mês" · "geladeira 3000 em 10x no nubank" · "uber 23,90 pendente"
  function quickParse(w, text) {
    let s = " " + String(text).trim() + " ", type = "out", date = today(), n = 1, rec = null, paid = true, account = null;
    if (/^\s*\+|\b(recebi|recebido|entrada|receita|salario|salário)\b/i.test(s)) type = "in";
    s = s.replace(/^\s*[+-]\s*/, " ");
    const take = (re, fn) => { const m = s.match(re); if (m) { fn(m); s = s.replace(m[0], " "); } };
    take(/\b(em|de)?\s*(\d{1,2})\s*x\b/i, (m) => (n = Math.max(1, Math.min(48, +m[2]))));
    take(/\b(todo|toda|todos os|todas as|por)\s+(m[eê]s|semana|ano)\b|\bmensal(mente)?\b|\bsemanal(mente)?\b|\banual(mente)?\b/i, (m) => (rec = /semana|semanal/i.test(m[0]) ? "weekly" : /ano|anual/i.test(m[0]) ? "yearly" : "monthly"));
    take(/\b(pendente|a pagar|a receber|vou pagar|vence)\b/i, () => (paid = false));
    take(/\banteontem\b/i, () => (date = addDays(today(), -2)));
    take(/\bontem\b/i, () => (date = addDays(today(), -1)));
    take(/\bamanh[aã]\b/i, () => { date = addDays(today(), 1); paid = false; });
    take(/\bhoje\b/i, () => (date = today()));
    take(/\b(?:dia|em|no dia)\s+(\d{1,2})(?:\/(\d{1,2})(?:\/(\d{2,4}))?)?\b/i, (m) => {
      const d = new Date(); const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : d.getFullYear(), mo = m[2] ? +m[2] - 1 : d.getMonth();
      date = iso(new Date(y, mo, Math.min(+m[1], daysInMonth(y, mo)))); if (date > today()) paid = false;
    });
    take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, (m) => { const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : new Date().getFullYear(); date = iso(new Date(y, +m[2] - 1, +m[1])); if (date > today()) paid = false; });
    // conta pelo nome: "no nubank", "no cartão inter", "na conta pj"
    for (const a of [...w.accounts].sort((x, y) => y.name.length - x.name.length)) {
      const an = norm(a.name); const re = new RegExp(`\\b(no|na|pelo|pela|com o|com a|cartao|cartão)?\\s*${an.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (re.test(norm(s))) { account = a.id; s = norm(s).replace(re, " "); break; }
    }
    let amount = NaN;
    take(/(?:r\$\s*)?(-?\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|-?\d+(?:[.,]\d{1,2})?)(?!\s*x)/i, (m) => (amount = Math.abs(parseMoney(m[1]))));
    const desc = s.replace(/\b(no|na|de|em|com|reais|r\$)\s*$/i, "").replace(/\s+/g, " ").trim() || (type === "in" ? "Receita" : "Despesa");
    const descCap = desc.charAt(0).toUpperCase() + desc.slice(1);
    const acc = account ? accOf(w, account) : null;
    if (!account) account = (w.accounts.find((a) => a.kind === "bank" && !a.archived) || w.accounts[0] || {}).id;
    return { ok: isFinite(amount) && amount > 0, type, amount, desc: descCap, date, installments: n, recurrence: rec, paid: acc && acc.kind === "card" ? true : paid, account, cat: guessCategory(w, descCap, type) };
  }

  // ---------------------------------------------------------------- importar extratos
  function parseOFX(text) {
    const out = [];
    const tag = (blk, t) => { const m = new RegExp(`<${t}>([^<\\r\\n]*)`, "i").exec(blk); return m ? m[1].trim() : ""; };
    for (const blk of String(text).split(/<STMTTRN>/i).slice(1)) {
      const d = tag(blk, "DTPOSTED"), amt = parseFloat(tag(blk, "TRNAMT").replace(",", "."));
      if (!d || !isFinite(amt)) continue;
      out.push({ date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, amount: Math.round(amt * 100), desc: (tag(blk, "MEMO") || tag(blk, "NAME") || "Lançamento").replace(/\s+/g, " "), fitid: tag(blk, "FITID") });
    }
    return out;
  }
  // CSV de bancos (Nubank: date,title,amount · Nubank conta: Data,Valor,Identificador,Descrição · Inter: Data Lançamento;Histórico;Descrição;Valor;Saldo)
  function parseCSV(text) {
    const lines = String(text).replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return [];
    const hi = lines.findIndex((l) => /data|date/i.test(l) && /valor|amount|value/i.test(l));
    if (hi < 0) return [];
    const sep = (lines[hi].match(/;/g) || []).length > (lines[hi].match(/,/g) || []).length ? ";" : ",";
    const split = (l) => { const r = []; let cur = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { r.push(cur); cur = ""; } else cur += ch; } r.push(cur); return r.map((x) => x.trim()); };
    const head = split(lines[hi]).map(norm);
    // o primeiro nome da lista que existir (a ordem diz a preferência: "descrição" antes de "histórico")
    const col = (...names) => { for (const n of names) { const i = head.findIndex((h) => h === n || h.includes(n)); if (i >= 0) return i; } return -1; };
    const cd = col("data lancamento", "data", "date"), cv = col("valor", "amount", "value"), cdesc = col("descricao", "title", "historico", "description", "estabelecimento"), cid = col("identificador", "id");
    const out = [];
    for (const l of lines.slice(hi + 1)) {
      const c = split(l); const ds = c[cd] || "";
      let date = null;
      if (/^\d{4}-\d{2}-\d{2}/.test(ds)) date = ds.slice(0, 10);
      else if (/^\d{2}\/\d{2}\/\d{4}/.test(ds)) date = `${ds.slice(6, 10)}-${ds.slice(3, 5)}-${ds.slice(0, 2)}`;
      const v = parseMoney(c[cv] || "");
      if (!date || !isFinite(v)) continue;
      out.push({ date, amount: v, desc: (c[cdesc] || "Lançamento").replace(/\s+/g, " "), fitid: cid >= 0 ? c[cid] : "" });
    }
    // fatura de cartão do Nubank vem com compras positivas: quem chama decide o sinal pela conta (cartão)
    return out;
  }
  // transforma linhas do extrato em lançamentos da conta (sem repetir o que já foi importado)
  function importRows(w, rows, accId, { cardStatement = false } = {}) {
    const acc = accOf(w, accId), isCard = acc && acc.kind === "card";
    const seen = new Set(w.tx.filter((t) => t.fitid).map((t) => t.fitid));
    const sig = new Set(w.tx.filter((t) => t.account === accId).map((t) => `${t.date}|${t.amount}|${norm(t.desc)}`));
    const add = [];
    for (const r of rows) {
      let v = r.amount;
      if (isCard && cardStatement) v = -v; // na fatura, compra vem positiva
      if (isCard && v > 0) continue; // pagamento da fatura: entra pela conta do banco
      const type = v >= 0 ? "in" : "out", amount = Math.abs(v), fid = r.fitid ? `${accId}:${r.fitid}` : null;
      if (!amount || (fid && seen.has(fid)) || sig.has(`${r.date}|${amount}|${norm(r.desc)}`)) continue;
      add.push({ id: uid(), date: r.date, desc: r.desc, amount, type, account: accId, cat: guessCategory(w, r.desc, type), paid: true, fitid: fid, imported: true });
      if (fid) seen.add(fid); sig.add(`${r.date}|${amount}|${norm(r.desc)}`);
    }
    return add;
  }

  // ---------------------------------------------------------------- calculadoras (simulações)
  const calc = {
    // juros compostos com aporte mensal; taxa ao mês
    compound(initial, monthly, rate, months) { let v = initial, inv = initial; const pts = [{ m: 0, v, inv }]; for (let i = 1; i <= months; i++) { v = v * (1 + rate) + monthly; inv += monthly; pts.push({ m: i, v, inv }); } return { final: v, invested: inv, interest: v - inv, pts }; },
    // financiamento: Price (parcela fixa) ou SAC (amortização fixa)
    loan(principal, rate, months, kind = "price") {
      const rows = []; let bal = principal, total = 0;
      const pmt = rate ? (principal * rate) / (1 - Math.pow(1 + rate, -months)) : principal / months;
      for (let i = 1; i <= months; i++) { const j = bal * rate; const amort = kind === "sac" ? principal / months : pmt - j; const p = amort + j; bal -= amort; total += p; rows.push({ i, payment: p, interest: j, amort, balance: Math.max(0, bal) }); }
      return { rows, total, interest: total - principal, first: rows[0] ? rows[0].payment : 0, last: rows.length ? rows[rows.length - 1].payment : 0 };
    },
    // quanto guardar por mês para chegar a um valor (com rendimento opcional)
    saving(target, months, rate = 0) { return rate ? (target * rate) / (Math.pow(1 + rate, months) - 1) : target / months; },
    // taxa anual -> mensal equivalente
    monthlyRate(annualPct) { return Math.pow(1 + annualPct / 100, 1 / 12) - 1; },
  };

  // ---------------------------------------------------------------- dados de exemplo (para conhecer o app)
  function demo() {
    const p = newWallet("Pessoal", "personal"), b = newWallet("Minha Loja (MEI)", "business", { biz: "mei" });
    const card = { id: uid(), name: "Nubank", kind: "card", initial: 0, closeDay: 3, dueDay: 10, limit: 800000, color: "#8b5cf6" };
    p.accounts[0].name = "Banco Inter"; p.accounts[0].initial = 250000; p.accounts.push(card, { id: uid(), name: "Poupança", kind: "savings", initial: 800000, color: "#14b8a6" });
    b.accounts[0].initial = 420000;
    const cid = (w, k) => catByName(w, k).id, bank = p.accounts[0].id, rnd = (a, z) => Math.round(a + Math.random() * (z - a));
    for (let i = 5; i >= 0; i--) {
      const m = ymAdd(ym(today()), -i), day = (d) => `${m}-${pad(Math.min(d, 28))}`, past = (d) => day(d) <= today();
      const add = (w, t) => w.tx.push({ id: uid(), paid: past(+t.date.slice(8)), ...t });
      add(p, { date: day(5), desc: "Salário", amount: 520000, type: "in", account: bank, cat: cid(p, "salário") });
      add(p, { date: day(10), desc: "Aluguel", amount: 160000, type: "out", account: bank, cat: cid(p, "moradia") });
      add(p, { date: day(15), desc: "Conta de luz Enel", amount: rnd(14000, 23000), type: "out", account: bank, cat: cid(p, "contas") });
      add(p, { date: day(12), desc: "Internet Vivo Fibra", amount: 11990, type: "out", account: bank, cat: cid(p, "contas") });
      for (const [d, desc, a, z, c] of [[3, "Mercado Assaí", 38000, 62000, "mercado"], [17, "Carrefour", 21000, 45000, "mercado"], [8, "iFood", 4500, 9800, "restaurantes"], [21, "iFood", 3900, 8700, "restaurantes"], [6, "Uber", 1800, 4500, "transporte"], [19, "Posto Shell", 15000, 24000, "transporte"], [25, "Drogasil", 3000, 9000, "saúde"], [14, "Steam", 2000, 12000, "lazer"]])
        add(p, { date: day(d), desc, amount: rnd(a, z), type: "out", account: card.id, cat: cid(p, c), paid: true });
      add(p, { date: day(7), desc: "Netflix", amount: 5590, type: "out", account: card.id, cat: cid(p, "assinaturas"), paid: true });
      add(p, { date: day(11), desc: "Spotify", amount: 2190, type: "out", account: card.id, cat: cid(p, "assinaturas"), paid: true });
      // pagamento da fatura do cartão (sai do banco no vencimento)
      if (i > 0) { const inv = invoices(p, card.id).find((x) => x.due.startsWith(m)); if (inv && inv.total) p.tx.push({ id: uid(), date: inv.due, desc: "Pagamento fatura Nubank", amount: inv.total, type: "transfer", account: bank, toAccount: card.id, invoice: inv.key, paid: inv.due <= today() }); }
      // empresa
      for (let k = 0; k < rnd(6, 10); k++) add(b, { date: day(rnd(1, 28)), desc: ["Venda balcão", "Venda Instagram", "Pedido WhatsApp", "Encomenda"][k % 4], amount: rnd(8000, 65000), type: "in", account: b.accounts[0].id, cat: cid(b, "vendas") });
      add(b, { date: day(20), desc: "DAS MEI", amount: 7690, type: "out", account: b.accounts[0].id, cat: cid(b, "impostos") });
      add(b, { date: day(9), desc: "Fornecedor tecidos", amount: rnd(60000, 110000), type: "out", account: b.accounts[0].id, cat: cid(b, "fornecedores") });
      add(b, { date: day(16), desc: "Meta Ads", amount: rnd(8000, 20000), type: "out", account: b.accounts[0].id, cat: cid(b, "marketing") });
      add(b, { date: day(13), desc: "Taxa maquininha Stone", amount: rnd(2000, 6000), type: "out", account: b.accounts[0].id, cat: cid(b, "taxas") });
    }
    p.tx.push(...installments({ date: addDays(today(), -40), desc: "Geladeira", amount: 329000, type: "out", account: card.id, cat: cid(p, "compras") }, 10));
    p.budgets[cid(p, "restaurantes")] = 25000; p.budgets[cid(p, "mercado")] = 110000; p.budgets[cid(p, "lazer")] = 15000;
    p.goals.push({ id: uid(), name: "Reserva de emergência", icon: "shield-check", target: 1800000, deadline: addMonths(today(), 18), deposits: [{ date: addDays(today(), -60), amount: 300000 }, { date: addDays(today(), -30), amount: 150000 }] });
    p.goals.push({ id: uid(), name: "Viagem para o Nordeste", icon: "plane", target: 600000, deadline: addMonths(today(), 8), deposits: [{ date: addDays(today(), -15), amount: 90000 }] });
    p.recurrences.push({ id: uid(), freq: "monthly", start: `${ym(addMonths(today(), 1))}-05`, day: 5, tpl: { desc: "Salário", amount: 520000, type: "in", account: bank, cat: cid(p, "salário") } });
    b.contacts.push({ id: uid(), name: "Maria Costa", kind: "client" }, { id: uid(), name: "Tecidos Brasil Ltda", kind: "supplier" });
    b.tx.push({ id: uid(), date: addDays(today(), 6), desc: "Encomenda Maria Costa (a receber)", amount: 45000, type: "in", account: b.accounts[0].id, cat: cid(b, "vendas"), paid: false, contact: b.contacts[0].id });
    b.tx.push({ id: uid(), date: addDays(today(), -2), desc: "Boleto Tecidos Brasil", amount: 98000, type: "out", account: b.accounts[0].id, cat: cid(b, "fornecedores"), paid: false, contact: b.contacts[1].id });
    return [p, b];
  }

  const api = { uid, iso, today, parseDate, addDays, addMonths, ym, ymAdd, monthName, brl, norm, parseMoney, newWallet, defaultCategories, catOf, accOf, catByName,
    balance, totals, monthSummary, history, invoiceOf, invoices, materialize, installments, agenda, forecast, budgets, goalStatus, avgExpense, dre, mei, subscriptions, insights,
    guessCategory, learn, quickParse, parseOFX, parseCSV, importRows, calc, demo };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Fin = api;
})(typeof window !== "undefined" ? window : globalThis);
