// Piphin Finanças como módulo do Piphin Hub: guarda as carteiras (pessoal e empresa) no PC, com senha opcional
// (criptografia AES-256-GCM), cópias de segurança diárias, lembretes de contas e ferramentas para a IA.
// Os cálculos ficam em web/js/core.js (o mesmo arquivo que a tela usa).
const fs = require("fs");
const os = require("os");
const path = require("path");

// Pastas do usuário: no Linux seguem o idioma do sistema (~/Imagens, ~/Músicas...) pelo user-dirs.dirs.
// Se a pasta em inglês já existe (sistema em inglês ou dados de antes), continua nela.
function userDir(name) { // "Pictures" | "Videos" | "Music" | "Documents" | "Downloads" | "Desktop"
  const home = os.homedir(), en = path.join(home, name);
  if (process.platform !== "linux" || fs.existsSync(en)) return en;
  const key = { Pictures: "PICTURES", Videos: "VIDEOS", Music: "MUSIC", Documents: "DOCUMENTS", Downloads: "DOWNLOAD", Desktop: "DESKTOP" }[name];
  try {
    const cfg = fs.readFileSync(path.join(process.env.XDG_CONFIG_HOME || path.join(home, ".config"), "user-dirs.dirs"), "utf8");
    const m = new RegExp(`^XDG_${key}_DIR="(.+)"`, "m").exec(cfg);
    const d = m && m[1].replace(/^\$HOME/, home);
    if (d && path.isAbsolute(d) && d !== home) return d;
  } catch { /* sem user-dirs.dirs */ }
  return en;
}
const crypto = require("crypto");

exports.activate = (ctx) => {
  const F = require(path.join(ctx.dir, "web", "js", "core.js"));
  const PLAIN = path.join(ctx.dataDir, "financas.json"), VAULT = path.join(ctx.dataDir, "financas.cofre"), BACKUPS = path.join(ctx.dataDir, "copias");
  let db = null, key = null, salt = null; // key: chave da senha (só na memória, enquanto destrancado)
  const hasVault = () => fs.existsSync(VAULT);
  const empty = () => ({ version: 1, wallets: [], current: null, updatedAt: null });

  // ---------------------------------------------------------------- criptografia (senha -> chave com scrypt; AES-256-GCM)
  const derive = (pw, s) => crypto.scryptSync(String(pw).normalize("NFC"), s, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  function seal(obj) {
    const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key, iv);
    const data = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
    return JSON.stringify({ app: "piphin-financas", v: 1, kdf: "scrypt", salt: salt.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") });
  }
  function open(text, pw) {
    const j = JSON.parse(text), s = Buffer.from(j.salt, "base64"), k = derive(pw, s);
    const d = crypto.createDecipheriv("aes-256-gcm", k, Buffer.from(j.iv, "base64"));
    d.setAuthTag(Buffer.from(j.tag, "base64"));
    let plain;
    try { plain = Buffer.concat([d.update(Buffer.from(j.data, "base64")), d.final()]).toString("utf8"); } catch { throw new Error("Senha errada"); }
    return { db: JSON.parse(plain), key: k, salt: s };
  }

  // ---------------------------------------------------------------- disco: grava num arquivo temporário e troca (não corrompe se o PC desligar no meio)
  function writeAtomic(file, text) {
    const tmp = file + ".tmp", fd = fs.openSync(tmp, "w");
    try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } // chega ao disco antes da troca
    fs.renameSync(tmp, file);
  }
  let lastBackupDay = null;
  function backup() {
    const src = hasVault() ? VAULT : PLAIN;
    if (!fs.existsSync(src)) return;
    fs.mkdirSync(BACKUPS, { recursive: true });
    const day = F.today();
    fs.copyFileSync(src, path.join(BACKUPS, `financas-${day}${path.extname(src)}`));
    lastBackupDay = day;
    const all = fs.readdirSync(BACKUPS).filter((f) => /^financas-\d{4}-\d{2}-\d{2}\./.test(f)).sort();
    for (const f of all.slice(0, Math.max(0, all.length - 14))) fs.rmSync(path.join(BACKUPS, f), { force: true });
  }
  function save() {
    db.updatedAt = new Date().toISOString();
    if (key) { writeAtomic(VAULT, seal(db)); if (fs.existsSync(PLAIN)) fs.rmSync(PLAIN, { force: true }); }
    else writeAtomic(PLAIN, JSON.stringify(db));
    if (lastBackupDay !== F.today()) { try { backup(); } catch (e) { ctx.log("cópia", e.message); } }
  }
  function load() {
    if (hasVault()) return false; // precisa da senha
    const read = (f) => { const d = JSON.parse(fs.readFileSync(f, "utf8")); if (!d || !Array.isArray(d.wallets)) throw new SyntaxError("sem carteiras"); return d; };
    try { db = read(PLAIN); }
    catch (e) {
      db = null;
      if (e instanceof SyntaxError) { // arquivo estragado: guarda ao lado e volta para a cópia mais nova
        ctx.log("financas.json estragado", e.message);
        try { fs.copyFileSync(PLAIN, PLAIN + ".estragado"); } catch { /* sem disco */ }
        let copies = []; try { copies = fs.readdirSync(BACKUPS).filter((f) => /^financas-.*\.json$/.test(f)).sort().reverse(); } catch { /* sem cópias */ }
        for (const f of copies) { try { db = read(path.join(BACKUPS, f)); break; } catch { /* tenta a anterior */ } }
      }
      if (!db) db = empty();
    }
    return true;
  }
  load();
  const locked = () => !db;
  const need = () => { if (locked()) throw new Error("O Finanças está trancado com senha: abra o módulo e digite a senha"); };

  // ---------------------------------------------------------------- chamadas da tela
  ctx.handle("status", () => ({ locked: locked(), vault: hasVault() || !!key, empty: !locked() && !db.wallets.length, backups: fs.existsSync(BACKUPS) ? fs.readdirSync(BACKUPS).length : 0 }));
  ctx.handle("unlock", (pw) => { const r = open(fs.readFileSync(VAULT, "utf8"), pw); db = r.db; key = r.key; salt = r.salt; lockBackups(); checkBills(); return true; });
  ctx.handle("lock", () => { if (!key) throw new Error("Defina uma senha primeiro"); db = null; key = null; ctx.emit("locked", true); return true; });
  ctx.handle("load", () => { need(); return db; });
  ctx.handle("save", (next) => { need(); db = next; save(); return db.updatedAt; });
  // ligar, trocar ou tirar a senha
  ctx.handle("vault-set", (pw) => {
    need();
    if (pw) { salt = crypto.randomBytes(16); key = derive(pw, salt); } else { key = null; salt = null; if (hasVault()) fs.rmSync(VAULT, { force: true }); }
    save();
    if (key) lockBackups();
    return { vault: !!key };
  });
  // com senha, as cópias antigas (que estavam abertas) também são trancadas, ao criar a senha ou ao destrancar
  function lockBackups() {
    if (!fs.existsSync(BACKUPS)) return;
    for (const f of fs.readdirSync(BACKUPS)) {
      if (!/^financas-\d{4}-\d{2}-\d{2}\.json$/.test(f)) continue;
      const src = path.join(BACKUPS, f), dst = src.replace(/\.json$/, ".cofre");
      try { if (!fs.existsSync(dst)) writeAtomic(dst, seal(JSON.parse(fs.readFileSync(src, "utf8")))); fs.rmSync(src, { force: true }); }
      catch (e) { ctx.log("cópia", f, e.message); }
    }
  }
  ctx.handle("backups", () => (fs.existsSync(BACKUPS) ? fs.readdirSync(BACKUPS).filter((f) => f.startsWith("financas-")).sort().reverse().map((f) => ({ name: f, size: fs.statSync(path.join(BACKUPS, f)).size, vault: f.endsWith(".cofre") })) : []));
  ctx.handle("restore", (name, pw) => {
    const f = path.join(BACKUPS, path.basename(name)), text = fs.readFileSync(f, "utf8");
    const next = f.endsWith(".cofre") ? open(text, pw || "").db : JSON.parse(text);
    if (!next || !Array.isArray(next.wallets)) throw new Error("Cópia inválida");
    if (db) { try { backup(); } catch { /* sem cópia */ } } // guarda o estado atual antes de voltar
    db = next; save(); return db;
  });
  ctx.handle("export", async () => {
    need();
    const f = await ctx.host.saveDialog({ title: "Exportar tudo (cópia de segurança)", defaultPath: path.join(userDir("Documents"), `piphin-financas-${F.today()}.json`), filters: [{ name: "Cópia do Piphin Finanças", extensions: ["json"] }] });
    if (!f) return null; fs.writeFileSync(f, JSON.stringify(db, null, 1)); return f;
  });
  ctx.handle("import-backup", async () => {
    need();
    const r = await ctx.host.openDialog({ title: "Importar uma cópia do Finanças", properties: ["openFile"], filters: [{ name: "Cópia", extensions: ["json"] }] });
    if (!r || !r[0]) return null;
    const next = JSON.parse(fs.readFileSync(r[0], "utf8"));
    if (!next || !Array.isArray(next.wallets)) throw new Error("Esse arquivo não é uma cópia do Finanças");
    try { backup(); } catch { /* sem cópia */ }
    db = next; save(); return db;
  });
  // extrato do banco: devolve o texto (OFX costuma vir em Latin-1)
  ctx.handle("read-statement", async () => {
    const r = await ctx.host.openDialog({ title: "Escolha o extrato do banco (OFX ou CSV)", properties: ["openFile"], filters: [{ name: "Extrato", extensions: ["ofx", "csv", "txt"] }] });
    if (!r || !r[0]) return null;
    const buf = fs.readFileSync(r[0]); let text = buf.toString("utf8");
    if (text.includes("�") || /CHARSET:\s*1252|ENCODING:\s*USASCII/i.test(text)) text = buf.toString("latin1");
    return { name: path.basename(r[0]), text };
  });
  ctx.handle("save-file", async (content, defaultName, ext) => {
    const f = await ctx.host.saveDialog({ title: "Salvar", defaultPath: path.join(userDir("Documents"), defaultName), filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
    if (!f) return null; fs.writeFileSync(f, (ext === "csv" ? "﻿" : "") + content, "utf8"); return f;
  });
  ctx.handle("show-file", (f) => ctx.host.showItem(f));

  // ---------------------------------------------------------------- lembretes: contas que vencem hoje ou amanhã (com o Hub aberto)
  const NOTIFIED = path.join(ctx.dataDir, "lembretes.json");
  let notified = {}; try { notified = JSON.parse(fs.readFileSync(NOTIFIED, "utf8")); } catch { /* nenhum */ }
  function checkBills() {
    if (locked()) return;
    const t0 = F.today(), t1 = F.addDays(t0, 1), lines = [];
    for (const w of db.wallets) {
      for (const t of w.tx) {
        if (t.paid || t.type === "transfer" || (t.date !== t0 && t.date !== t1)) continue;
        const acc = F.accOf(w, t.account); if (acc && acc.kind === "card") continue;
        const k = `${t.id}|${t.date}`; if (notified[k]) continue;
        notified[k] = t0; lines.push(`${t.type === "in" ? "Receber" : "Pagar"} ${F.brl(t.amount)} · ${t.desc} (${t.date === t0 ? "hoje" : "amanhã"}${db.wallets.length > 1 ? " · " + w.name : ""})`);
      }
      // faturas de cartão vencendo
      for (const a of w.accounts.filter((x) => x.kind === "card")) for (const inv of F.invoices(w, a.id)) {
        if (inv.open <= 0 || (inv.due !== t0 && inv.due !== t1)) continue;
        const k = `fatura|${a.id}|${inv.key}|${inv.due}`; if (notified[k]) continue;
        notified[k] = t0; lines.push(`Fatura ${a.name}: ${F.brl(inv.open)} (${inv.due === t0 ? "vence hoje" : "vence amanhã"})`);
      }
    }
    for (const k of Object.keys(notified)) if (notified[k] < F.addDays(t0, -10)) delete notified[k];
    try { fs.writeFileSync(NOTIFIED, JSON.stringify(notified)); } catch { /* sem disco */ }
    if (lines.length) ctx.host.notify(lines.length === 1 ? "Conta para hoje/amanhã" : `${lines.length} contas para hoje/amanhã`, lines.slice(0, 4).join("\n") + (lines.length > 4 ? `\n+${lines.length - 4}` : "")).catch(() => {});
  }
  setTimeout(checkBills, 60000);
  const billTimer = setInterval(checkBills, 3 * 3600000);
  ctx.onStop(() => clearInterval(billTimer));

  // ---------------------------------------------------------------- ferramentas para a IA
  const findWallet = (name) => { const n = F.norm(name || ""); return (n && (db.wallets.find((w) => F.norm(w.name) === n) || db.wallets.find((w) => F.norm(w.name).includes(n)))) || db.wallets.find((w) => w.id === db.current) || db.wallets[0]; };
  const oneWallet = (name) => { const w = findWallet(name); if (!w) throw new Error("Ainda não há nenhuma carteira: abra o Finanças e crie a primeira"); return w; };
  const r2 = (c) => Math.round(c) / 100;
  ctx.handle("tool:finance_overview", (a = {}) => {
    need();
    const month = a.month || F.ym(F.today());
    return { month, currency: "BRL", wallets: db.wallets.filter((w) => !a.wallet || w === findWallet(a.wallet)).map((w) => {
      const s = F.monthSummary(w, month), t = F.totals(w);
      return { name: w.name, kind: w.type === "business" ? "empresa" : "pessoal", balance_now: r2(t.total), card_debt: r2(-t.debt), income: r2(s.income), expenses: r2(s.expense), result: r2(s.result),
        top_expenses: s.cats.slice(0, 6).map((c) => ({ category: c.cat.name, value: r2(c.value) })),
        due_next_7_days: F.agenda(w, { from: F.addDays(F.today(), -30), to: F.addDays(F.today(), 7) }).map((x) => ({ date: x.date, what: x.desc, value: r2(x.amount), kind: x.type === "in" ? "receber" : "pagar", overdue: x.overdue })),
        budgets: F.budgets(w, month).map((b) => ({ category: b.cat.name, limit: r2(b.limit), spent: r2(b.spent) })),
        goals: w.goals.map((g) => { const st = F.goalStatus(g); return { name: g.name, target: r2(g.target), saved: r2(st.saved) }; }),
        fixed_costs_and_subscriptions: F.subscriptions(w).filter((x) => x.active).map((x) => ({ name: x.name, monthly: r2(x.monthly) })),
        ...(w.type === "business" ? { dre_month: Object.fromEntries(Object.entries(F.dre(w, month, month)).map(([k, v]) => [k, k === "margem" ? Math.round(v * 100) + "%" : r2(v)])), ...(w.biz === "mei" ? { mei_year: (() => { const m = F.mei(w); return { revenue: r2(m.revenue), limit: r2(m.limit), used: Math.round(m.pct * 100) + "%" }; })() } : {}) } : {}) };
    }), note: "Valores em reais. A IA não dá recomendação de investimento." };
  });
  ctx.handle("tool:list_transactions", (a = {}) => {
    need();
    if (!db.wallets.length) return { wallet: null, count: 0, transactions: [] };
    const w = oneWallet(a.wallet), q = F.norm(a.query || ""), month = a.month;
    const list = w.tx.filter((t) => (!month || F.ym(t.date) === month) && (!q || F.norm(t.desc).includes(q) || F.norm((F.catOf(w, t.cat) || {}).name).includes(q))).sort((x, y) => y.date.localeCompare(x.date)).slice(0, Math.min(200, a.limit || 50));
    return { wallet: w.name, count: list.length, transactions: list.map((t) => ({ date: t.date, description: t.desc, value: r2(t.amount), type: { in: "receita", out: "despesa", transfer: "transferência" }[t.type], category: (F.catOf(w, t.cat) || {}).name || null, account: (F.accOf(w, t.account) || {}).name, paid: !!t.paid })) };
  });
  ctx.handle("tool:add_transaction", async (a = {}) => {
    need();
    const w = oneWallet(a.wallet), text = a.text || `${a.type === "income" ? "+ " : ""}${a.description || ""} ${a.value || ""} ${a.date ? "dia " + a.date.split("-").reverse().join("/") : ""}`;
    const p = F.quickParse(w, text);
    if (!p.ok) throw new Error("Não entendi o valor. Exemplo: \"mercado 120,50 ontem\"");
    if (a.category) { const c = F.catByName(w, a.category, p.type); if (c) p.cat = c.id; }
    const resp = await ctx.host.messageBox({ message: `A IA quer lançar ${p.type === "in" ? "uma receita" : "uma despesa"} no Finanças`, detail: `${p.desc} · ${F.brl(p.amount)}${p.installments > 1 ? ` em ${p.installments}x` : ""}\n${p.date.split("-").reverse().join("/")} · ${(F.catOf(w, p.cat) || {}).name || "sem categoria"} · ${(F.accOf(w, p.account) || {}).name} · carteira ${w.name}`, buttons: ["Lançar", "Cancelar"], cancelId: 1 });
    if (resp !== 0) return { added: false, reason: "A pessoa não confirmou." };
    const base = { id: F.uid(), date: p.date, desc: p.desc, amount: p.amount, type: p.type, account: p.account, cat: p.cat, paid: p.paid };
    const add = p.installments > 1 ? F.installments(base, p.installments) : [base];
    if (p.recurrence) { const r = { id: F.uid(), freq: p.recurrence, start: F.addMonths(p.date, 1), day: F.parseDate(p.date).getDate(), tpl: { desc: p.desc, amount: p.amount, type: p.type, account: p.account, cat: p.cat } }; w.recurrences.push(r); }
    w.tx.push(...add); save(); ctx.emit("changed", true);
    return { added: true, wallet: w.name, count: add.length, description: p.desc, value: r2(p.amount), date: p.date, category: (F.catOf(w, p.cat) || {}).name || null, recurring: p.recurrence || null };
  });
};
