// Metas: o plano central do mês (#metas). Diretoria e rede veem as lojas; o gerente, os setores da loja dele; o líder, as categorias do setor dele.
// Regras da diretoria (01/01/2027): primeiro a meta; depois quem não lançou a venda do dia; o 5W2H daqui vira atividade; o calendário usa as cores das canetas da folha da parede.
// As duas listas de 10 produtos ficam em "prodsem" (supabase/produtos-semana.sql), uma por loja, setor e semana. O líder digita olhando o BI.
window.metasUI = ({ B, S, esc, render, toast, dlg, put, me, acc, opt, MU, DEPS, DEP_COR, LOJAS_META, LJN, MESL, SEM, GLV, depKey, depName, corLoja, faixa, today, addDays, pd, iso, pad, fmt, dm, cap, dayName, curMonth, prevMonth, wkStart, parseNum, BRL, dashSets, rsFilhos, goalProg, diaGoals, diaSem, diaFalta, diaForm, podeDia, DIAS_LANCA, isDir, isLate, act, taskRow, bandOf, dOpen, waTo, people, howBox, novaAcao, pbiForm, goalImportForm, goalForm, pdfNovo, pdfAbre, mes, setMes, quem, prodOk }) => {
  const ON = { me: null, onde: "" };
  const soma = l => l.reduce((a, b) => a + b, 0), fimMes = m => iso(new Date(+m.slice(0, 4), +m.slice(5), 0));
  const diasDe = m => Array.from({ length: +fimMes(m).slice(8) }, (_, i) => m + "-" + pad(i + 1));
  const diaT = d => SEM[pd(d).getDay()] + " " + pd(d).getDate(), superP = (loja, mo) => +S.config[`supermeta-${mo}-${loja}`]?.pct || 0;
  const arr = v => { const p = v >= 1e5 ? 1000 : 100; return Math.floor(v / p + 1e-6) * p }; // para baixo: 519.700 não aparece como a meta de 520.000 batida

  /* ---------- onde a pessoa está ---------- */
  // "" são todas as lojas, "F01" a loja e "F01|padaria" o setor.
  const temDep = k => DEPS.some(d => d[0] === k);
  const raiz = () => { const a = acc(); return a.lanca || !["gerente", "setor"].includes(a.nivel) ? "" : a.nivel === "setor" && temDep(a.setor) && LOJAS_META.includes(a.loja) ? a.loja + "|" + a.setor : a.loja };
  function onde() { const r = raiz(); if (ON.me !== me() || !ON.onde.startsWith(r)) { ON.me = me(); ON.onde = r } return ON.onde }
  const nomeDe = o => { const [l, d] = o.split("|"); return !l ? "Todas as lojas" : d ? depName(d, d) + " da " + LJN(l) : LJN(l) };
  // Os setores (loja|setor) de dentro de um lugar. Quem é da rede com setores marcados na ficha vê só os dele.
  function setoresDe(o) {
    const [l, d] = o.split("|"), a = acc(), meus = k => a.nivel !== "rede" || a.lanca || a.setores.has("*") || !a.setores.size || a.setores.has(k);
    return (l ? [l] : LOJAS_META).filter(x => LOJAS_META.includes(x)).flatMap(x => DEPS.map(k => k[0]).filter(k => d ? k === d : meus(k)).map(k => x + "|" + k));
  }

  /* ---------- contas ---------- */
  function conta(o, mo) {
    const gs = dashSets("faturamento", o, mo).flat(); if (!gs.length) return null;
    const P = gs.map(g => ({ g, p: goalProg(g) })), meta = soma(gs.map(g => +g.alvo || 0)); if (!(meta > 0)) return null;
    // A supermeta usa o % da loja em todos os setores e categorias. Na rede, só aparece quando todas as lojas têm a delas.
    const sem = [...new Set(gs.map(g => g.loja))].filter(l => !superP(l, mo)), mais = g => 1 + superP(g.loja, mo) / 100;
    const temDia = gs.some(g => Object.keys(g.diaria || {}).length), hoje = soma(gs.map(g => +(g.diaria || {})[today()] || 0));
    const L = P.filter(x => x.p.n && x.p.esp !== null), real = soma(L.map(x => x.p.real)), esp = soma(L.map(x => x.p.esp)), last = L.map(x => x.p.last).sort().pop() || "";
    const resta = diasDe(mo).filter(d => d > last && (!temDia || gs.some(g => +(g.diaria || {})[d] > 0))).length;
    const sup = sem.length ? null : soma(gs.map(g => (+g.alvo || 0) * mais(g)));
    const fecha = esp > 0 ? last >= fimMes(mo) || !resta ? real : real / esp * meta : null;
    return { meta, sup, sem, temDia, hoje, hojeS: sem.length ? null : soma(gs.map(g => (+(g.diaria || {})[today()] || 0) * mais(g))), real, esp, last, resta, atras: esp - real, fecha, cor: fecha === null ? "" : sup !== null && fecha >= sup - .005 ? "a" : fecha >= meta - .005 ? "v" : "r" };
  }
  // Um quadradinho por dia: azul bateu a supermeta, verde bateu a meta, vermelho ficou abaixo; tracejado falta lançar.
  function cores(o, mo) {
    const gs = dashSets("faturamento", o, mo).flat(); if (!gs.some(g => Object.keys(g.diaria || {}).length)) return null;
    const by = {}; for (const g of gs) { const k = g.loja + "|" + depKey(g.setor); (by[k] = by[k] || []).push(g) }
    return diasDe(mo).map(d => {
      const m = soma(gs.map(g => +(g.diaria || {})[d] || 0)), sm = soma(gs.map(g => (+(g.diaria || {})[d] || 0) * (1 + superP(g.loja, mo) / 100))), tem = g => (g.real || {})[d] !== undefined, r = soma(gs.map(g => +(g.real || {})[d] || 0));
      if (!(m > 0)) return { d, c: "x", t: "não abre" };
      if (d > today() || d === today() && !gs.some(tem)) return { d, c: d === today() ? "h" : "", t: "meta " + BRL(m) };
      if (Object.values(by).some(l => soma(l.map(g => +(g.diaria || {})[d] || 0)) > 0 && !l.some(tem))) return { d, c: "f", t: "falta lançar" + (r > 0 ? " algum setor" : "") };
      const c = sm > m + .005 && r >= sm - .005 ? "a" : r >= m - .005 ? "v" : "r";
      return { d, c, t: `vendeu ${BRL(r)}, meta ${BRL(m)}: ${{ a: "bateu a supermeta", v: "bateu a meta", r: "ficou abaixo" }[c]}` };
    });
  }
  function calend(o, mo, nome, cor) {
    const l = cores(o, mo); if (!l) return ""; const v = (pd(mo + "-01").getDay() + 6) % 7, n = c => l.filter(x => x.c === c).length;
    return `<div class="mcal"><h3 ${cor ? `data-dc style="--dc:${cor}"` : ""}>${esc(nome)}</h3><div class="mcg">${["S", "T", "Q", "Q", "S", "S", "D"].map(x => `<small aria-hidden="true">${x}</small>`).join("")}${"<span></span>".repeat(v)}${l.map(x => `<button type="button" class="c-${x.c || "n"}" data-pm="cal" data-v="${esc(cap(dayName(x.d)) + ", " + dm(x.d) + ": " + x.t)}" aria-label="${esc(dm(x.d) + ": " + x.t)}">${+x.d.slice(8)}</button>`).join("")}</div>
    <p class="sub">${[[n("a"), "azul"], [n("v"), "verde"], [n("r"), "vermelho"]].map(([q, t]) => `${q} ${t}`).join(" · ")}${n("f") ? ` · ${n("f")} sem lançar` : ""}</p></div>`;
  }

  /* ---------- quem não lançou ---------- */
  // Só contam as metas lançadas no app, como em "Quem lançou o dia". Cada setor, com os dias que faltam dentro do prazo.
  function pend(o) {
    if (!B.vendas) return [];
    return setoresDe(o).map(k => {
      const [l, d] = k.split("|"), dias = []; for (let i = DIAS_LANCA; i > 0; i--) { const x = addDays(today(), -i), g = diaGoals(l, d, x); if (g.some(y => y.origem === "app") && diaFalta(l, d, x) && !diaSem(g, x)) dias.push(x) }
      return { k, loja: l, dep: d, dias };
    }).filter(x => x.dias.length);
  }
  const diasT = l => l.length === 1 && l[0] === addDays(today(), -1) ? "ontem, " + diaT(l[0]) : l.map(diaT).join(", ");
  // O que esta pessoa mesma tem de lançar: aparece no número vermelho do menu e no aviso ao abrir o app.
  const meus = () => { const a = acc(); return ["gerente", "setor"].includes(a.nivel) ? pend(raiz().split("|")[0] === a.loja ? raiz() : a.loja).filter(x => x.loja === a.loja && podeDia(x.loja, x.dep)) : [] };
  const badge = () => raiz() === "" ? pend("").length : meus().length;
  function avisar(k, tipo) {
    const [l, d] = k.split("|"), p = pend(k)[0], ps = people().filter(x => x.loja === l && x.id !== me() && (x.role === "gerente" || x.role === "lider" && depKey(x.setor) === d)).sort((a, b) => (b.role === "lider") - (a.role === "lider"));
    const falta = tipo === "prod" ? `as duas listas de produtos da semana do setor ${depName(d, d)} da ${l} ainda não foram atualizadas` : !p ? "" : `a venda de ${p.dias.map(x => dayName(x) + ", " + dm(x)).join("; ")}, do setor ${depName(d, d)} da ${l}, ainda não foi lançada`;
    if (!falta) { toast("Esse setor já lançou."); render(); return }
    const txt = x => `Olá ${String(x.name).split(" ")[0]}, ${falta} no app. ${x.role === "gerente" ? "Pode acompanhar com o líder agora" : "Pode fazer isso agora"}, por favor?`;
    dlg.innerHTML = `<div class="f"><h3>Avisar ${esc(depName(d, d))} da ${esc(LJN(l))}</h3><p class="sub">O botão abre o WhatsApp com a mensagem pronta. É só tocar em enviar.</p>
    ${ps.map(x => { const w = waTo(x.id, txt(x)); return `<div class="pmln"><span><b>${esc(x.name)}</b><small>${esc(GLV[x.role] || "")}</small></span>${w ? `<a class="btn pri sm" href="${esc(w)}" target="_blank" rel="noopener">WhatsApp</a>` : `<span class="sub">sem número na ficha</span>`}</div>` }).join("") || `<p class="empty">Não há líder nem gerente cadastrado para este setor na Equipe.</p>`}
    ${ps.length ? `<p class="sub">Mensagem: “${esc(txt(ps[0]))}”</p>` : ""}<div class="fa"><span></span><div class="r"><button type="button" class="btn" data-x>Fechar</button></div></div></div>`;
    abre();
  }
  const abre = () => { if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; dlg.querySelectorAll("[data-x]").forEach(b => { b.onclick = () => dlg.close() }) };

  /* ---------- plano do mês: as ações do 5W2H, em lista completa ---------- */
  const FX = { atras: "Atrasadas", hoje: "Hoje", semana: "Esta semana", prox: "Próximas do mês", feitas: "Feitas" };
  function acoes(o, mo) {
    const [l, d] = o.split("|"), cur = mo === curMonth();
    return Object.values(S.tasks).filter(t => t.planId && ["afazer", "andamento", "aguardando", "concluida"].includes(t.status) && (String(t.due).slice(0, 7) === mo || cur && isLate(t)) && (!l || t.loja === l) && (!d || depKey(t.setor) === d))
      .sort((a, b) => String(a.due).localeCompare(b.due) || String(a.hora || "~").localeCompare(b.hora || "~")).map(t => ({ t, b: act(t) ? bandOf({ due: t.due, fim: t.fim }) : "feitas" }));
  }
  function plano(o, mo) {
    const [l, d] = o.split("|"), A = acoes(o, mo), n = b => A.filter(x => x.b === b).length, grupo = t => d ? "" : l ? depName(depKey(t.setor), t.setor || "Loja") : t.loja && t.loja !== "Rede" ? LJN(t.loja) : "Rede";
    const faixas = Object.keys(FX).filter(n).map(b => {
      const L = A.filter(x => x.b === b), by = new Map(); for (const x of L) { const g = grupo(x.t); by.set(g, (by.get(g) || []).concat([x.t])) }
      return `<details class="band b-${b === "feitas" ? "mais" : b}" data-dk="pm|${b}" ${dOpen("pm|" + b, true) ? "open" : ""}><summary><span>${FX[b]}</span><b>${L.length}</b></summary><div class="bb k5">${[...by].sort((a, c) => a[0].localeCompare(c[0], "pt")).map(([g, l]) => (g ? `<h3>${esc(g)}</h3>` : "") + l.map(t => taskRow(t)).join("")).join("")}</div></details>`;
    }).join("");
    return `<section class="blk pmk"><div class="dbh"><h2>Plano do mês (5W2H)</h2><button type="button" class="btn sm pri" data-pm="acao">+ Ação</button></div>
    <p class="sub">${A.length ? `${A.length} ${A.length > 1 ? "ações" : "ação"} no mês · ${n("feitas")} ${n("feitas") === 1 ? "feita" : "feitas"}${n("atras") ? ` · <b class="r">${n("atras")} ${n("atras") > 1 ? "atrasadas" : "atrasada"}</b>` : ""}. Cada ação também aparece em Atividades de quem vai fazer.` : "Ainda não há ações neste mês. Cada ação colocada aqui vira atividade de quem vai fazer."}</p>${faixas}</section>`;
  }

  /* ---------- as duas listas de 10 produtos ---------- */
  // Uma vez por semana, na segunda ou na sexta (diretoria, 01/01/2027). Atrasa quando a sexta termina sem a lista. Para mudar o prazo, troque PRAZO (5 = sexta).
  const PRAZO = 5, TOP = 10, prods = () => Object.values(S.prodsem || {}), prodDe = (k, w) => (S.prodsem || {})[k.replace("|", "~") + "~" + w];
  const LIS = { queda: ["10 produtos com queda na venda", "Em relação ao mesmo mês do ano passado."], giro: ["10 produtos com estoque e sem giro", "Têm estoque e quase não vendem."] };
  const temProd = x => !!x && ["queda", "giro"].every(t => (x[t] || []).length);
  function prodSt(k) {
    const w = wkStart(today()), ant = addDays(w, -7), x = prodDe(k, w), [l, d] = k.split("|"), ja = prods().filter(y => y.loja === l && y.dep === d).sort((a, b) => b.semana.localeCompare(a.semana));
    const fim = addDays(w, PRAZO - 1), ok = temProd(x), tarde = !ok && (today() > fim || ja.length > 0 && ja[ja.length - 1].semana <= ant && !temProd(prodDe(k, ant)));
    return { w, x: x || ja[0], ok, tarde, fim };
  }
  const queda = i => i.ant > 0 ? (i.ano - i.ant) / i.ant * 100 : 0, pct = v => (v > 0 ? "+" : "") + String(Math.round(v * 10) / 10).replace(".", ",") + "%", num = v => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  const podeProd = k => { const [l, d] = k.split("|"); return prodOk() && podeDia(l, d) };
  function produtos(o) {
    if (!prodOk()) return isDir() && B.vendas ? `<section class="blk"><div class="dbh"><h2>Produtos da semana</h2></div><p class="sub">Falta preparar o banco: rode o arquivo produtos-semana.sql no Supabase e abra o app de novo.</p></section>` : "";
    const K = setoresDe(o); if (!K.length) return ""; const E = K.map(k => [k, prodSt(k)]), ok = E.filter(x => x[1].ok).length, um = K.length === 1 ? E[0] : null, tarde = E.filter(x => x[1].tarde);
    const st = um ? um[1].ok ? "Atualizado nesta semana" : um[1].tarde ? `<b class="r">Atrasado: o prazo era sexta-feira</b>` : "Atualizar até sexta, " + esc(dm(um[1].fim)) : `${ok} de ${K.length} setores atualizaram nesta semana`;
    return `<section class="blk"><div class="dbh"><h2>Produtos da semana</h2>${um && podeProd(um[0]) ? `<button type="button" class="btn sm ${um[1].ok ? "" : "pri"}" data-pm="prodl" data-v="${esc(um[0])}">Atualizar</button>` : ""}</div><p class="sub">${st}</p>
    ${!um && tarde.length ? tarde.map(([k]) => `<div class="pmln"><span><b>${esc(nomeCurto(k, o))}</b><small>não atualizou até sexta</small></span><button type="button" class="btn sm del" data-pm="avisaprod" data-v="${esc(k)}">Avisar</button></div>`).join("") : ""}
    <div class="pmg">${Object.entries(LIS).map(([t, [n]]) => `<button type="button" data-pm="prod" data-t="${t}">${esc(n)}</button>`).join("")}</div></section>`;
  }
  const nomeCurto = (k, o) => { const [l, d] = k.split("|"); return (o ? "" : l + " ") + depName(d, d) };
  function prodVer(t) {
    const o = onde(), K = setoresDe(o), bloco = k => {
      const s = prodSt(k), l = s.x?.[t] || [], q = t === "queda", ord = l.map((i, n) => ({ ...i, n0: n })).sort((a, b) => q ? queda(a) - queda(b) : b.est - a.est);
      const corpo = !l.length ? `<p class="sub">Ainda sem lista.</p>` : `<p class="sub">Semana de ${esc(dm(s.x.semana))}${s.x.semana !== s.w ? " (não é a desta semana)" : ""}${s.x.por ? ", por " + esc(quem(s.x.por)) : ""}</p><div class="scroll"><table class="lt"><thead><tr><th>Produto</th>${q ? `<th class="n">${esc(s.x.semana.slice(0, 4))}</th><th class="n">${+s.x.semana.slice(0, 4) - 1}</th><th class="n">Queda</th>` : `<th class="n">Estoque</th>`}<th></th></tr></thead><tbody>${ord.map((i, n) => `<tr><td>${n + 1}. ${esc(i.n)}</td>${q ? `<td class="n">${esc(BRL(i.ano))}</td><td class="n">${esc(BRL(i.ant))}</td><td class="n"><b class="r">${pct(queda(i))}</b></td>` : `<td class="n">${esc(num(i.est))}</td>`}<td class="n"><button type="button" class="btn sm" data-ac="${esc(i.n)}" aria-label="Criar ação para ${esc(i.n)}">+ Ação</button></td></tr>`).join("")}</tbody></table></div>`;
      const bt = podeProd(k) ? `<button type="button" class="btn sm" data-lp="${esc(k)}">Atualizar</button>` : "";
      return K.length === 1 ? corpo + bt : `<details class="dep"><summary><span class="dn" ${faixa(k.split("|")[1])}>${esc(nomeCurto(k, o))}</span><span class="dl">${s.ok ? "atualizado" : s.tarde ? `<b class="r">atrasado</b>` : "até sexta"}</span></summary>${corpo}${bt}</details>`;
    };
    dlg.innerHTML = `<div class="f"><h3>${esc(LIS[t][0])}</h3><p class="sub">${esc(nomeDe(o))}. ${esc(LIS[t][1])}</p>${K.map(bloco).join("")}<div class="fa"><span></span><div class="r"><button type="button" class="btn" data-x>Fechar</button></div></div></div>`; abre();
    dlg.querySelectorAll("[data-ac]").forEach(b => { b.onclick = () => { dlg.close(); novaAcao((t === "queda" ? "Recuperar a venda de " : "Girar o estoque de ") + b.dataset.ac) } });
    dlg.querySelectorAll("[data-lp]").forEach(b => { b.onclick = () => prodForm(b.dataset.lp) });
  }
  function prodForm(k) {
    if (!podeProd(k)) return; const [l, d] = k.split("|"), w = wkStart(today()), x = prodDe(k, w) || {}, y = +w.slice(0, 4), val = v => v === undefined ? "" : esc(String(v).replace(".", ","));
    const mesA = MESL(today().slice(0, 7)).split(" ")[0], yy = +today().slice(0, 4);
    const lin = (t, i) => { const p = (x[t] || [])[i] || {}, c = (f, ph, v) => `<input name="${t}_${f}${i}" inputmode="decimal" autocomplete="off" placeholder="${ph}" aria-label="${ph}, produto ${i + 1}" value="${val(v)}">`; return `<div class="pmp ${t}"><span>${i + 1}</span><input name="${t}_n${i}" maxlength="80" autocomplete="off" placeholder="Produto" aria-label="Produto ${i + 1}" value="${esc(p.n || "")}">${t === "queda" ? c("ano", "R$ " + yy, p.ano) + c("ant", "R$ " + (yy - 1), p.ant) + `<b data-q="${i}"></b>` : c("est", "Estoque", p.est)}</div>` };
    dlg.innerHTML = `<form class="f"><h3>Produtos da semana</h3><p class="sub">${esc(depName(d, d))} da ${esc(LJN(l))}, semana de ${esc(dm(w))}. Copie do BI.</p>
    <fieldset><legend>10 produtos com queda na venda</legend><p class="sub">A venda de ${esc(mesA)} deste ano e a de ${esc(mesA)} do ano passado. O app calcula a queda.</p>${Array.from({ length: TOP }, (_, i) => lin("queda", i)).join("")}</fieldset>
    <fieldset><legend>10 produtos com estoque e sem giro</legend><p class="sub">O produto e quanto há em estoque.</p>${Array.from({ length: TOP }, (_, i) => lin("giro", i)).join("")}</fieldset>
    <div class="fa"><span></span><div class="r"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div></form>`; abre();
    const f = dlg.querySelector("form"), le = (t, c, i) => f[`${t}_${c}${i}`].value.trim();
    const conta = () => { for (let i = 0; i < TOP; i++) { const a = parseNum(le("queda", "ano", i)), b = parseNum(le("queda", "ant", i)), e = f.querySelector(`[data-q="${i}"]`), q = a !== null && b > 0 ? (a - b) / b * 100 : null; e.textContent = q === null ? "" : pct(q); e.className = q < 0 ? "r" : "" } };
    f.addEventListener("input", conta); conta();
    f.addEventListener("submit", async e => {
      e.preventDefault(); const out = { queda: [], giro: [] };
      for (const [t, cs] of [["queda", ["ano", "ant"]], ["giro", ["est"]]]) for (let i = 0; i < TOP; i++) {
        const n = le(t, "n", i), v = cs.map(c => le(t, c, i)); if (!n && v.every(z => !z)) continue;
        const nums = v.map(z => z ? parseNum(z) : null), ruim = !n ? "n" : cs.find((c, j) => nums[j] === null || nums[j] < 0 || c === "ant" && !(nums[j] > 0));
        if (ruim) { toast(`Complete o produto ${i + 1} da lista de ${t === "queda" ? "queda" : "estoque"}.`); f[`${t}_${ruim}${i}`].focus(); return }
        if (t === "queda" && nums[0] >= nums[1]) { toast(`O produto ${i + 1} não teve queda. Confira os valores.`); f[`queda_ano${i}`].focus(); return }
        out[t].push({ n, ...Object.fromEntries(cs.map((c, j) => [c, nums[j]])) });
      }
      if (!out.queda.length && !out.giro.length) { toast("Preencha pelo menos um produto."); return }
      const b = f.querySelector(".btn.pri"); b.disabled = true;
      const r = await put("prodsem", { id: `${l}~${d}~${w}`, loja: l, dep: d, semana: w, ...out, por: me(), em: new Date().toISOString() }, true);
      if (r === false) { b.disabled = false; return } dlg.close(); render(); toast(temProd(out) ? "Listas da semana salvas" : "Salvo. Falta preencher a outra lista.");
    });
  }

  /* ---------- folhas para imprimir ---------- */
  // As 5 principais ações do setor no dia, para preencher à caneta (diretoria, 01/01/2027).
  async function pdf5(k, d) {
    const [l, dep] = k.split("|"), p = await pdfNovo("As 5 principais ações do dia", "O líder preenche à caneta no começo do dia e marca o que foi feito."), H = p.W / 2, D = p.d;
    [[LJN(l), corLoja(l)], [depName(dep, dep), DEP_COR[dep]]].forEach(([n, [bg, fg]], j) => { D.setFillColor(bg); D.rect(p.L + j * H, p.y, H, 30, "F"); p.txt(n, p.L + (j + .5) * H, p.y + 21, { s: 18, b: 1, c: fg, a: "center" }) }); p.y += 42;
    const mo = d.slice(0, 7), gs = d ? dashSets("faturamento", k, mo).flat() : [], m = soma(gs.map(g => +(g.diaria || {})[d] || 0)), sp = d ? superP(l, mo) : 0;
    const C = [["Data", d ? cap(dayName(d)) + ", " + dm(d) : ""], ["Meta do dia", m ? BRL(m) : "", "#1f7a3d"], ["Supermeta do dia", m && sp ? BRL(m * (1 + sp / 100)) : "", "#0b4da2"], ["Líder", ""]], w = (p.W - 24) / 4;
    C.forEach(([n, v, c], j) => { const x = p.L + j * (w + 8); D.setDrawColor("#93a0b6"); D.setLineWidth(.8); D.roundedRect(x, p.y, w, 48, 5, 5, "S"); p.txt(n, x + 8, p.y + 15, { s: 9.5, c: "#4c5869" }); if (v) p.txt(v, x + 8, p.y + 36, { s: 13, b: 1, c: c || "#16202f" }) }); p.y += 60;
    const X = [0, 32, 300, 395, 463, p.W].map(x => p.L + x), h = Math.min(104, (785 - p.y - 26) / 5); D.setFillColor(DEP_COR[dep][0]); D.rect(p.L, p.y, p.W, 26, "F");
    ["", "O que fazer", "Quem", "Até que horas", "Feito"].forEach((t, j) => p.txt(t, j > 3 ? (X[j] + X[j + 1]) / 2 : X[j] + 6, p.y + 17, { s: 10, b: 1, c: DEP_COR[dep][1], a: j > 3 ? "center" : "left" })); p.y += 26;
    for (let i = 0; i < 5; i++) { D.setDrawColor("#8a94a3"); D.setLineWidth(.8); for (let j = 0; j < 5; j++) D.rect(X[j], p.y, X[j + 1] - X[j], h, "S"); p.txt(String(i + 1), (X[0] + X[1]) / 2, p.y + h / 2 + 8, { s: 22, b: 1, a: "center" }); D.setLineWidth(1.5); D.setDrawColor("#16202f"); D.roundedRect((X[4] + X[5]) / 2 - 11, p.y + h / 2 - 11, 22, 22, 3, 3, "S"); p.y += h }
    return p.fim(["acoes", d || "em-branco", l.toLowerCase(), dep].join("-"));
  }
  function imprimir(t, b) {
    const K = setoresDe(onde()); if (!K.length) { toast("Escolha uma loja com setores."); return } const mo = mes(), cinco = t === "5";
    if (!cinco && K.length === 1) { MU.formFolhas(...K[0].split("|"), mo, b); return }
    // O total da loja, só para quem vê os quatro setores dela: diretoria, gerente e rede com todos os setores.
    const am = addDays(today(), 1), O = cinco ? K : [...new Set(K.map(k => k.split("|")[0]))].flatMap(l => { const x = K.filter(k => k.startsWith(l + "|")); return x.length === DEPS.length ? [l + "|", ...x] : x });
    dlg.innerHTML = `<form class="f"><h3>${cinco ? "Folha das 5 ações do dia" : "Folha da meta"}</h3><p class="sub">${cinco ? "Uma folha A4 por setor e por dia, para preencher à caneta." : "Uma folha A4 por categoria, ou uma só com o total da loja, para preencher à caneta."}</p>
    ${K.length > 1 ? `<label>${cinco ? "Setor" : "Folha"}<select name="k">${O.map(k => opt(k, k.endsWith("|") ? (onde() ? "" : k.slice(0, -1) + " ") + "Total da loja" : nomeCurto(k, onde()), "")).join("")}</select></label>` : `<input type="hidden" name="k" value="${esc(K[0])}">`}
    ${cinco ? `<label>Dia<select name="d">${opt(today(), "Hoje, " + dm(today()), today())}${opt(am, "Amanhã, " + dm(am), "")}${opt("", "Sem data, para tirar cópias", "x")}</select></label>` : ""}
    <div class="fa"><span></span><div class="r"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">${cinco ? "Montar PDF" : "Continuar"}</button></div></div></form>`; abre();
    const f = dlg.querySelector("form"); f.onsubmit = e => { e.preventDefault(); const k = f.k.value, d = cinco ? f.d.value : ""; dlg.close(); cinco ? pdfAbre(() => pdf5(k, d), b) : MU.formFolhas(...k.split("|"), mo, b) };
  }

  /* ---------- um botão só para lançar ---------- */
  function lancar() {
    const dir = isDir(), K = setoresDe(raiz()).filter(k => podeDia(...k.split("|"))), P = setoresDe(raiz()).filter(podeProd), lojas = [...new Set(K.map(k => k.split("|")[0]))], db = MU.temTabela();
    const it = (id, n, s, on = true) => on ? `<button type="button" class="pmln" data-l="${id}"><span><b>${n}</b><small>${s}</small></span><i aria-hidden="true">›</i></button>` : "";
    const G = [["Todo dia", it("dia", "Venda do dia", "por categoria", K.length)], ["Toda semana", it("prod", "Produtos da semana", "queda na venda e estoque sem giro", P.length)],
      ["Todo mês", dir ? it("meta", "Meta e supermeta", "por loja, setor ou categoria") + it("quebra", "Limite de quebra", "em R$ ou em % da venda", db && !!B.quebras) : ""],
      ["Importar arquivo", dir ? it("vendas", "Vendas", "relatório do sistema, por dia", db) + it("perda", "Perda identificada", "até a linha de produto", db && !!B.quebras) + it("perda", "Perda não identificada", "resultado do inventário", db && !!B.quebras) + it("pbi", "Power BI", "metas e vendas do dia") + it("excel", "Metas do Excel", "planilha modelo") : ""],
      ["Conferir", it("cad", "Metas cadastradas", dir ? "ver, corrigir ou excluir" : "todas as categorias")]].filter(x => x[1]);
    dlg.innerHTML = `<div class="f"><h3>Lançar</h3>${G.map(([t, h]) => `<h4>${t}</h4>${h}`).join("")}<div class="fa"><span></span><div class="r"><button type="button" class="btn" data-x>Fechar</button></div></div></div>`; abre();
    const faz = { dia: () => escolhe("Venda do dia", lojas, x => diaForm(x + "|" + (K.length === 1 ? K[0].split("|")[1] : ""))), prod: () => escolhe("Produtos da semana", P, prodForm), meta: () => db ? MU.abre("") : goalForm(), quebra: () => MU.abre("q"), vendas: () => MU.formArq(false), perda: () => MU.formArq(true), pbi: pbiForm, excel: goalImportForm, cad: () => { location.hash = "metas/cadastro" } };
    dlg.querySelectorAll("[data-l]").forEach(b => { b.onclick = () => { dlg.close(); faz[b.dataset.l]() } });
  }
  function escolhe(t, l, fn) {
    if (l.length === 1) { fn(l[0]); return }
    const nm = x => x.includes("|") ? nomeCurto(x, raiz()) : LJN(x);
    dlg.innerHTML = `<div class="f"><h3>${esc(t)}</h3>${l.map(x => `<button type="button" class="pmln" data-e="${esc(x)}"><span><b>${esc(nm(x))}</b></span><i aria-hidden="true">›</i></button>`).join("")}<div class="fa"><span></span><div class="r"><button type="button" class="btn" data-x>Fechar</button></div></div></div>`; abre();
    dlg.querySelectorAll("[data-e]").forEach(b => { b.onclick = () => { dlg.close(); fn(b.dataset.e) } });
  }

  /* ---------- a tela ---------- */
  const COR = { a: ["az", "supermeta"], v: ["g", "meta"], r: ["r", "abaixo"] };
  function tela() {
    const mo = mes(), r = raiz(), o = onde(), [l, d] = o.split("|"), cur = mo === curMonth(), c = conta(o, mo), pass = mo < curMonth();
    const F7 = Object.values(S.goals).some(g => g.loja === "F07"), sel = (!r ? `<select data-pmsel="loja" aria-label="Loja">${opt("", "Todas as lojas", l)}${[...LOJAS_META, ...(F7 ? ["F07"] : [])].map(x => opt(x, LJN(x), l)).join("")}</select>` : "") + (l && !r.includes("|") && LOJAS_META.includes(l) ? `<select data-pmsel="dep" aria-label="Setor">${opt("", "Todos os setores", d || "")}${DEPS.map(x => opt(x[0], x[1], d || "")).join("")}</select>` : "");
    const topo = `<div class="hd"><p class="hello">Metas</p><button type="button" class="btn pri" data-pm="lancar" style="margin-left:auto">+ Lançar</button></div><p class="sub">${esc(nomeDe(o))}</p>
    <div class="filters mnav"><button class="btn sm" data-gm="-1" aria-label="Mês anterior">‹</button><b>${esc(cap(MESL(mo)))}</b><button class="btn sm" data-gm="1" aria-label="Próximo mês">›</button>${sel}</div>`;
    const par = (a, b) => `<div class="pm2">${[a, b].map(([t, v, k]) => `<div><small>${t}</small>${v === null ? `<span class="sub">${k}</span>` : `<b class="${k}">${esc(BRL(v))}</b>`}</div>`).join("")}</div>`;
    const semS = c && c.sem.length ? l || c.sem.length > 3 ? "ainda sem supermeta" : "falta em " + c.sem.join(" e ") : "";
    const meta = `<section class="blk"><div class="dbh"><h2>Meta estabelecida</h2></div>${!c ? `<p class="empty">Ainda não há meta em ${esc(MESL(mo))}.</p>` : par(["Meta do mês", c.meta, "g"], ["Supermeta do mês", c.sup, c.sup === null ? semS : "az"])
      + (cur && c.temDia ? c.hoje > 0 ? par(["Meta de hoje", c.hoje, "g"], ["Supermeta de hoje", c.hojeS, c.hojeS === null ? semS : "az"]) : `<p class="sub">Hoje não há meta: a loja não abre.</p>` : "")}</section>`;
    return topo + meta + (cur ? falta(o) : "") + quanto(o, mo, c, pass) + calendarios(o, mo) + produtos(o)
      + (setoresDe(o).length ? `<section class="blk"><div class="dbh"><h2>Folhas para o setor</h2></div><div class="pmg"><button type="button" data-pm="imp" data-t="5">As 5 ações do dia</button><button type="button" data-pm="imp" data-t="m">A meta de cada dia</button></div></section>` : "")
      + plano(o, mo) + howBox("metas"); // a lista completa das ações é a parte mais comprida: fica por último
  }
  function falta(o) {
    if (!B.vendas || !setoresDe(o).length) return ""; const l = pend(o), eu = raiz().includes("|"), tem = setoresDe(o).some(k => { const [x, d] = k.split("|"); return [1, 2, 3].some(i => diaGoals(x, d, addDays(today(), -i)).some(g => g.origem === "app")) }); if (!tem) return "";
    const ver = isDir() && !o ? `<details class="howto" data-dk="pm|quem" ${dOpen("pm|quem", false) ? "open" : ""}><summary>Ver quem lançou, dia a dia</summary>${vQuem()}</details>` : "";
    if (!l.length) return `<section class="blk pmok"><b>✓ ${eu ? "A venda está em dia" : "Todos os setores lançaram a venda"}</b>${ver}</section>`;
    return `<section class="blk pmal"><div class="dbh"><h2>${eu ? "Falta lançar a venda" : "Não lançaram a venda"}</h2><span class="sub">${eu ? "" : `${l.length} de ${setoresDe(o).length} setores`}</span></div>${l.map(x => `<div class="pmln"><span><b>${esc(eu ? cap(diasT(x.dias)) : nomeCurto(x.k, o))}</b><small>${esc(eu ? "todas as categorias do setor" : diasT(x.dias))}</small></span><span class="pmb">${eu ? "" : `<button type="button" class="btn sm del" data-pm="avisa" data-v="${esc(x.k)}">Avisar</button>`}${podeDia(x.loja, x.dep) ? `<button type="button" class="btn sm ${eu ? "pri" : ""}" data-dia="${esc(x.k)}">Lançar</button>` : ""}</span></div>`).join("")}${ver}</section>`;
  }
  let vQuem = () => "";
  function quanto(o, mo, c, pass) {
    if (!c || mo > curMonth()) return ""; const l = rsFilhos("faturamento", o, mo).map(f => ({ ...f, c: conta(f.onde, mo) })).filter(f => f.c), [lj, d] = o.split("|");
    if (c.fecha === null) return `<section class="blk"><div class="dbh"><h2>Quanto falta para bater</h2></div><p class="sub">Aparece depois da primeira venda lançada no mês.</p></section>`;
    const fim = pass || !c.resta, lin = (n, x, cor, k, t) => { const q = x.fecha === null ? "" : COR[x.cor], m = x.resta ? Math.ceil(x.atras / x.resta / 10) * 10 : 0; return `<tr ${t ? `class="tot"` : ""}><td>${k ? `<button type="button" class="tt" data-pm="ir" data-v="${esc(k)}" ${cor ? `data-dc style="--dc:${cor}"` : ""}>${esc(n)}</button>` : `<span ${cor ? `data-dc style="--dc:${cor}"` : ""}>${esc(n)}</span>`}</td>${fim ? `<td class="n">${esc(BRL(x.meta))}</td>` : `<td class="n">${x.fecha === null ? "–" : x.atras > .5 ? `<b>+${esc(BRL(m))}</b>` : `<span class="g">no ritmo</span>`}</td>`}<td class="n">${q ? `<b class="${q[0]}">${esc(BRL(fim ? x.fecha : arr(x.fecha)))}</b><small class="${q[0]}">${q[1]}</small>` : `<span class="sub">sem venda</span>`}</td></tr>` };
    return `<section class="blk"><div class="dbh"><h2>${fim ? "Como o mês fechou" : "Quanto falta para bater"}</h2><span class="sub">vendas até ${esc(dm(c.last))}</span></div><table class="lt pmt"><thead><tr><th>${!lj ? "Loja" : d ? "Categoria" : "Setor"}</th><th class="n">${fim ? "Meta" : "A mais por dia"}</th><th class="n">${fim ? "Vendeu" : "Deve fechar em"}</th></tr></thead><tbody>${l.map(f => lin(f.nome, f.c, f.cor, d ? "" : f.onde)).join("")}${lin("Total", c, "", "", true)}</tbody></table>
    ${fim ? "" : `<p class="sub">${c.atras > .5 ? `Até ${esc(dm(c.last))} faltaram ${esc(BRL(c.atras))}. ` : ""}"A mais por dia" soma na meta de cada um dos ${c.resta} dias que faltam.</p>`}</section>`;
  }
  // Calendário em cores: a diretoria e o comercial veem um por loja; o gerente, um por setor; o líder, o do setor e os das categorias.
  function calendarios(o, mo) {
    const [l, d] = o.split("|"), f = rsFilhos("faturamento", o, mo), tot = calend(o, mo, !l ? "Todas as lojas" : d ? depName(d, d) : "Loja toda", l ? d ? DEP_COR[d]?.[0] : corLoja(l)[0] : ""), cs = f.map(x => calend(x.onde, mo, x.nome, x.cor)).join(""); if (!tot && !cs) return "";
    return `<section class="blk"><div class="dbh"><h2>O mês em cores</h2></div><p class="sub">Azul bateu a supermeta, verde bateu a meta, vermelho ficou abaixo. Tracejado: falta lançar. Toque no dia para ver os valores.</p>${d ? tot + (cs ? `<details class="howto" data-dk="pm|cats" ${dOpen("pm|cats", false) ? "open" : ""}><summary>Por categoria</summary><div class="mcs">${cs}</div></details>` : "") : `<div class="mcs">${l ? cs + tot : cs}</div>`}</section>`;
  }

  function clica(e) {
    const b = e.target.closest("[data-pm]"); if (!b) return false; const v = b.dataset.v, t = b.dataset.t;
    ({ lancar, cal: () => toast(v), avisa: () => avisar(v), avisaprod: () => avisar(v, "prod"), acao: () => novaAcao(""), prod: () => prodVer(t), prodl: () => prodForm(v), imp: () => imprimir(t, b), ir: () => { ON.onde = v; render(); scrollTo(0, 0) } })[b.dataset.pm]?.(); return true;
  }
  function muda(e) { const k = e.target.dataset.pmsel; if (!k) return false; const l = onde().split("|")[0]; ON.onde = k === "loja" ? e.target.value : l + (e.target.value ? "|" + e.target.value : ""); render(); return true }
  // Aviso ao abrir o app, para o líder e o gerente que não lançaram.
  const alerta = () => { const m = meus(); return m.length ? `Falta lançar a venda de ${m.length === 1 ? diasT(m[0].dias) : m.map(x => depName(x.dep, x.dep)).join(", ")}` : "" };
  return { tela, clica, muda, badge, alerta, quem: f => { vQuem = f } };
};
