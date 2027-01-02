// Lançar meta: a tela com o histórico de vendas e a meta de faturamento por loja, setor e categoria (#lancar), e a leitura do arquivo de vendas.
// As vendas ficam na tabela "vendas" do banco (supabase/vendas.sql), que só a diretoria lê. Nada delas entra no repositório.
window.metaUI = ({ B, S, esc, render, toast, dlg, put, uid, meId, isDir, depKey, depName, DEPS, setNome, people, curMonth, today, MESL, LJN, nrm, parseNum, iso, pd, pad, fmt, faixa, DEP_COR, corLoja, pdfNovo, pdfAbre }) => {
  const LJ = ["F01", "F03", "F05", "F07", "F09", "F11"];
  const L = { ini: null, loja: "F01", mes: "", h: {}, v: {}, sp: {}, aberto: {}, salvando: false, falta: false, erro: "" }; // h: resumo de cada loja; v: o que foi digitado, por loja e mês; sp: o % digitado da supermeta
  const V = B.vendas;
  // A perda não identificada (inventário) fica na mesma tabela da identificada, com esta marca no nome da categoria. Nas telas as duas se somam; para contar só a identificada, SOMA_NI = false (e enviar os arquivos de novo).
  const NI = " [NI]", SOMA_NI = true, semNI = c => c.endsWith(NI) ? c.slice(0, -NI.length) : c;
  const VQ = B.quebras && {
    grava: B.quebras.grava, gravaProdutos: B.quebras.gravaProdutos,
    async resumo(l) { const r = await B.quebras.resumo(l); const inv = new Set(r.mes.filter(x => x[1].endsWith(NI)).map(x => x[2])); return { ...r, inv, mes: r.mes.filter(x => SOMA_NI || !x[1].endsWith(NI)).map(([d, c, ...x]) => [d, semNI(c), ...x]) } },
    async dias(...a) { return (await B.quebras.dias(...a)).map(([d, c, dia, v]) => [d, semNI(c), dia, v, c.endsWith(NI)]) }, // o último diz se é não identificada
  };

  /* ---------- nomes ---------- */
  // "1 - AL PESADO" (arquivo) e "Alimentação pesado" (metas da planilha) são a mesma categoria.
  const catK = s => nrm(s).replace(/^\d+\s*[-–]?\s*/, "").replace(/^alimentacao\b/, "al").replace(/[^a-z0-9]+/g, " ").trim();
  const NOME = { "al diet light": "Alimentação diet/light", "paes terceirizados": "Pães terceirizados" };
  const catN = s => NOME[catK(s)] || (t => t[0].toUpperCase() + t.slice(1))(String(s).trim().toLowerCase().replace(/^al /, "alimentação "));
  // Desconsideradas no app inteiro (histórico, meta e realizado): na Padaria só valem estas duas categorias (diretoria, 31/12/2026), e venda sem categoria não entra.
  const PADARIA = ["producao produtos vendidos", "paes terceirizados"];
  const fora = (dep, cat) => { const k = catK(cat); return k === "sem categoria" || dep === "padaria" && !PADARIA.includes(k) };

  /* ---------- meses e dias ---------- */
  const soma = l => l.reduce((a, b) => a + b, 0);
  const mais = (m, n) => { const d = pd(m + "-01"); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7) };
  const fimMes = m => iso(new Date(+m.slice(0, 4), +m.slice(5), 0));
  const diasDe = m => Array.from({ length: +fimMes(m).slice(8) }, (_, i) => m + "-" + pad(i + 1));
  const curto = m => MESL(m).slice(0, 3) + " " + m.slice(0, 4);
  // O histórico cobre o mês inteiro? (tolera feriado no começo e o arquivo tirado na véspera do fim)
  const cheio = (h, m) => !!h.ate && h.de <= m + "-05" && h.ate >= m + "-" + pad(+fimMes(m).slice(8) - 3);
  const pascoa = y => { const a = y % 19, b = y / 100 | 0, c = y % 100, d = (19 * b + b - (b / 4 | 0) - ((b - ((b + 8) / 25 | 0) + 1) / 3 | 0) + 15) % 30, e = (32 + 2 * (b % 4) + 2 * (c / 4 | 0) - d - c % 4) % 7, f = d + e - 7 * ((a + 11 * d + 22 * e) / 451 | 0) + 114; return new Date(y, (f / 31 | 0) - 1, f % 31 + 1) };
  const movel = (y, n) => { const d = pascoa(y); d.setDate(d.getDate() + n); return iso(d) };
  const FIXOS = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"];
  // Dias em que a loja não deve abrir, pelo que ela fez da última vez: domingos (as últimas 4 semanas) e feriados.
  function fechados(h, mes) {
    const abriu = new Set(h.dias), no = d => d >= h.de && d <= h.ate, out = new Set();
    const ult = []; for (let d = pd(h.ate), i = 0; i < 28; i++, d.setDate(d.getDate() - 1)) if (d.getDay() === 0) ult.push(iso(d));
    const dom = !ult.some(d => abriu.has(d)), y = +mes.slice(0, 4);
    const antes = f => [1, 2, 3].map(n => f(y - n)).filter(no); // o mesmo dia nos anos anteriores que o histórico cobre, do mais novo ao mais velho
    for (const d of diasDe(mes)) {
      if (dom && pd(d).getDay() === 0) { out.add(d); continue }
      const md = d.slice(5), a = antes(a => a + "-" + md).filter(x => pd(x).getDay() !== 0 || abriu.has(x)), f = a.map(x => !abriu.has(x));
      if (FIXOS.includes(md) ? f[0] : f.length > 1 && f.every(Boolean)) { out.add(d); continue }
      for (const n of [-2, 0, 60]) if (d === movel(y, n)) { const p = antes(a => movel(a, n)); if (p.length && !abriu.has(p[0])) out.add(d) } // Sexta-feira Santa, Páscoa e Corpus Christi
    }
    return { dias: out, dom };
  }

  /* ---------- contas ---------- */
  // Divide um valor inteiro na proporção dos pesos, sem perder nenhum real.
  function dist(total, w) {
    let t = soma(w); if (!(t > 0)) { w = w.map(() => 1); t = w.length } if (!w.length) return [];
    const x = w.map(p => total * p / t), o = x.map(Math.floor); let f = Math.round(total - soma(o));
    x.map((v, i) => [v - o[i], i]).sort((a, b) => b[0] - a[0]).slice(0, f).forEach(([, i]) => o[i]++); return o;
  }
  // Metas em valores redondos, conforme o tamanho: de 10 em 10 mil a partir de 1 milhão, de mil em mil a partir de 100 mil, de 500 em 500 a partir de 10 mil e de 100 em 100 abaixo disso.
  const passo = v => v >= 1e6 ? 10000 : v >= 1e5 ? 1000 : v >= 1e4 ? 500 : 100;
  const redondo = v => v > 0 ? Math.max(100, Math.round(v / passo(v)) * passo(v)) : 0;
  // Reparte um total em valores redondos que somam exatamente o total. A sobra do arredondamento vai primeiro para quem tem o passo menor.
  function distR(total, w) {
    const t = soma(w); if (!(t > 0)) w = w.map(() => 1);
    const x = w.map(p => total * p / soma(w)), o = x.map(redondo), n = x.filter(v => v > 0).length; let D = total - soma(o);
    if (total % 100 || total < n * 1000) return dist(total, w); // valor ainda pela metade de digitar, ou pequeno demais para arredondar
    const ps = [100, 500, 1000, 10000];
    ps.forEach((s, i) => {
      const ult = i === ps.length - 1; let q = ult ? D : D % ps[i + 1]; if (!ult && Math.abs(q) > ps[i + 1] / 2) q -= Math.sign(q) * ps[i + 1];
      let c = x.map((v, j) => j).filter(j => o[j] > 0 && passo(x[j]) === s); if (!c.length || ult) c = x.map((v, j) => j).filter(j => x[j] > 0 && passo(x[j]) <= s);
      while (q && c.length) { // um passo de cada vez, para quem o arredondamento mais afastou da conta exata
        const g = Math.sign(q), u = Math.min(Math.abs(q), ult ? Math.max(...c.map(j => passo(x[j]))) : s), p = c.filter(j => o[j] + g * u > 0 && passo(x[j]) <= u), r = p.filter(j => redondo(o[j] + g * u) === o[j] + g * u), l = r.length ? r : p; if (!l.length) break;
        const j = l.sort((a, b) => g * ((x[b] - o[b]) - (x[a] - o[a])) || x[b] - x[a])[0]; o[j] += g * u; q -= g * u; D -= g * u;
      }
    });
    if (D) { const j = x.indexOf(Math.max(...x)); o[j] += D } return o;
  }
  // As linhas da loja no mês: cada categoria com a venda dos dois anos anteriores e a base de comparação.
  function quadro(loja, mes) {
    const h = L.h[loja], a1 = mais(mes, -12), a2 = mais(mes, -24), C = {};
    for (const [dep, cat, m, v] of h.mes) { const k = catK(cat); if (fora(dep, cat)) continue; const c = C[dep + "|" + k] = C[dep + "|" + k] || { k: dep + "|" + k, dep, ck: k, cat, m: {} }; c.m[m] = (c.m[m] || 0) + +v }
    for (const [dep, cat, v] of h.par || []) { const c = C[dep + "|" + catK(cat)]; if (c) c.par = (c.par || 0) + +v }
    const ms = [...new Set(h.mes.map(x => x[2]))].filter(m => m < mes && cheio(h, m)).sort().slice(-3);
    const ano = cheio(h, a1), base = ano ? [a1] : ms, bt = ano ? MESL(a1) : ms.length ? `Média de ${curto(ms[0]).slice(0, 3)} a ${curto(ms[ms.length - 1])}` : "";
    const l = Object.values(C).map(c => ({ ...c, a2: cheio(h, a2) ? Math.max(0, c.m[a2] || 0) : null, b: base.length ? Math.max(0, soma(base.map(m => c.m[m] || 0)) / base.length) : 0 }));
    const total = m => soma(h.mes.filter(x => x[2] === m && !fora(x[0], x[1])).map(x => +x[3]));
    return { h, ano, a1, a2, bt, total, tem2: ano && cheio(h, a2), ms, tudo: Object.values(C), l: l.filter(c => c.b > 0 || soma(ms.map(m => c.m[m] || 0)) > 0).sort((a, b) => b.b - a.b) };
  }
  // Crescimento sobre o mesmo mês do ano anterior. O último mês, se ainda não fechou, é comparado até o mesmo dia.
  const meio = (h, m) => m === h.ate.slice(0, 7) && h.ate < fimMes(m);
  const vend = (l, m) => soma(l.map(c => c.m[m] || 0)), antes = (h, l, m) => cheio(h, mais(m, -12)) ? meio(h, m) ? soma(l.map(c => c.par || 0)) : vend(l, mais(m, -12)) : null;
  const pc = (v, b) => { const x = Math.round((v / b - 1) * 1000) / 10; return (x > 0 ? "+" : "") + String(x).replace(".", ",") + "%" };
  function cresce(h, l, ms) { const x = ms.filter(m => antes(h, l, m) > 0); return x.length ? pc(soma(x.map(m => vend(l, m))), soma(x.map(m => antes(h, l, m)))) : "" }
  const daMeta = (loja, mes, c) => Object.values(S.goals).find(g => g.status === "ativa" && g.tipo === "faturamento" && g.loja === loja && g.inicio === mes + "-01" && g.fim === fimMes(mes)
    && (c ? depKey(g.setor) === c.dep && !!g.categoria && catK(g.categoria) === c.ck : !g.setor && !g.categoria));
  const linhas = q => L.loja === "F07" ? [{ k: "loja", dep: "", b: 0 }] : q.l;
  const salvo = q => Object.fromEntries(linhas(q).map(c => [c.k, Math.round(+daMeta(L.loja, L.mes, L.loja === "F07" ? null : c)?.alvo || 0)]));
  // O digitado; sem nada digitado, a meta que já está no app.
  const vals = q => { const s = salvo(q), e = L.v[L.loja + L.mes] || {}; return Object.fromEntries(linhas(q).map(c => [c.k, e[c.k] ?? s[c.k]])) };
  // Reparte um total entre as categorias (primeiro por setor, para cada setor também ficar redondo), na proporção de antes de digitar.
  function reparte(q, dep, total) {
    const v = vals(q), a = L.ini.v, l = linhas(q).filter(c => !dep || c.dep === dep), ok = l.every(c => a[c.k] > 0 || !(c.b > 0)) && l.some(c => a[c.k] > 0), w = c => ok ? a[c.k] : c.b;
    const ds = [...new Set(l.map(c => c.dep))], td = distR(total, ds.map(d => soma(l.filter(c => c.dep === d).map(w))));
    ds.forEach((d, i) => { const m = l.filter(c => c.dep === d); distR(td[i], m.map(w)).forEach((x, j) => { v[m[j].k] = x }) }); L.v[L.loja + L.mes] = v;
  }
  // Mudar uma categoria ou um setor pode deixar a soma fora do passo (1.595.000). Nada muda sozinho: a tela oferece arredondar.
  function sobra(q) { const v = vals(q), t = soma(Object.values(v)), ds = [...new Set(q.l.map(c => c.dep))]; return L.loja !== "F07" && t > 0 && [t, ...ds.map(d => soma(q.l.filter(c => c.dep === d).map(c => v[c.k])))].some(x => redondo(x) !== x) ? redondo(t) : 0 }

  // Supermeta: um % a mais sobre a meta total da loja, um por loja e mês (diretoria, 01/01/2027). O valor não é arredondado como o da meta.
  const supK = () => "supermeta-" + L.mes + "-" + L.loja, supS = () => +S.config[supK()]?.pct || 0, supT = p => p ? String(p).replace(".", ",") : "";
  const supN = () => { const t = L.sp[supK()]; if (t === undefined) return supS(); if (!t.trim()) return 0; const n = parseNum(t); return n === null || n < 0 || n > 100 ? null : n }; // null: não dá para usar o que foi digitado
  const supV = tot => { const p = supN(); return p && tot > 0 ? N(tot * (1 + p / 100)) : "–" };

  /* ---------- tela ---------- */
  const N = n => n ? Math.round(n).toLocaleString("pt-BR") : "";
  const R = n => "R$ " + Math.round(n || 0).toLocaleString("pt-BR");
  const inteiro = v => +String(v).replace(/,\d*$/, "").replace(/\D/g, "") || 0;
  const P = (v, b) => { if (!(v > 0 && b > 0)) return ""; const x = Math.round((v / b - 1) * 1000) / 10; return (x > 0 ? "+" : "") + String(x).replace(".", ",") + "%" };
  async function carrega(loja) {
    if (L.h[loja] || L["c" + loja]) return; L["c" + loja] = true;
    try { L.h[loja] = await V.resumo(loja); L.erro = "" } catch (e) { if (/PGRST202|42883|42P01/.test(e.code || "")) L.falta = true; else { L.erro = "Não foi possível ler as vendas. Verifique a internet."; } }
    if (!L.erro) L["c" + loja] = false; render();
  }
  const campoP = (id, v, rot, cls = "") => `<input class="money ${cls}" id="lmp-${esc(id)}" data-lm-k="${esc(id)}" data-lm-pct inputmode="text" autocomplete="off" placeholder="%" value="${esc(v)}" aria-label="${esc(rot)}, em % de crescimento">`;
  const campo = (id, v, rot, cls = "") => `<input class="money ${cls}" id="lm-${esc(id)}" data-lm-k="${esc(id)}" inputmode="numeric" autocomplete="off" placeholder="0" value="${esc(v)}" aria-label="${esc(rot)}">`;
  // Venda de comparação e o crescimento que a pessoa usa para decidir; tocar nele abre os meses.
  const ref = (q, id, l, b) => { const m = q.tem2 ? cresce(q.h, l, [q.a1]) : "", t = cresce(q.h, l, q.ms); return `<small class="sub">${esc(q.ano ? curto(q.a1) : q.bt.toLowerCase())}: ${esc(R(b))}</small><button type="button" class="lmh" data-lm="hist" data-k="${esc(id)}">${m || t ? `Cresceu ${[m && `<b>${esc(m)}</b> em ${esc(curto(q.a1))}`, t && `<b>${esc(t)}</b> em 3 meses`].filter(Boolean).join(" · ")}` : "Ver meses"}</button>` };
  const grupo = (q, id) => id === "loja" ? q.tudo : id.startsWith("d:") ? q.l.filter(c => c.dep === id.slice(2)) : q.l.filter(c => c.k === id);
  function historico(id) {
    const q = quadro(L.loja, L.mes), h = q.h, l = grupo(q, id), ms = [...new Set(h.mes.map(x => x[2]))].filter(m => cheio(h, m) || meio(h, m)).sort().reverse(), com = ms.filter(m => antes(h, l, m) !== null), lista = (com.length ? com : ms).slice(0, 24);
    const cel = (v, a) => a > 0 ? `<b class="${v >= a ? "g" : "r"}">${esc(pc(v, a))}</b>` : "–", x = com.slice(0, 12);
    const nome = id === "loja" ? "Loja toda" : id.startsWith("d:") ? depName(id.slice(2), id.slice(2)) : catN(l[0].cat);
    dlg.innerHTML = `<form class="f" method="dialog"><h3>${esc(nome)} · ${esc(LJN(L.loja))}</h3><p class="sub">${com.length ? "Venda de cada mês e o crescimento sobre o mesmo mês do ano anterior." : "Esta loja ainda não tem o mesmo mês do ano anterior para comparar."}</p>
    <table class="lt lmt2"><thead><tr><th>Mês</th><th class="n">Ano anterior</th><th class="n">Venda</th><th class="n">Cresceu</th></tr></thead><tbody>${x.length > 1 ? `<tr class="tot"><td>${x.length} meses</td><td class="n">${esc(N(soma(x.map(m => antes(h, l, m)))))}</td><td class="n">${esc(N(soma(x.map(m => vend(l, m)))))}</td><td class="n">${cel(soma(x.map(m => vend(l, m))), soma(x.map(m => antes(h, l, m))))}</td></tr>` : ""}${lista.map(m => `<tr><td>${esc(curto(m))}${meio(h, m) ? `<div class="sub">até dia ${+h.ate.slice(8)}</div>` : ""}</td><td class="n">${esc(N(antes(h, l, m)) || "–")}</td><td class="n">${esc(N(vend(l, m)) || "–")}</td><td class="n">${cel(vend(l, m), antes(h, l, m))}</td></tr>`).join("")}</tbody></table>
    <div class="fa"><span></span><div class="r"><button class="btn">Fechar</button></div></div></form>`; dlg.showModal(); dlg.scrollTop = 0;
  }
  function tela() {
    if (!isDir()) return `<p class="empty">Só a diretoria lança a meta. Veja as metas em <a href="#metas">Metas</a>.</p>`;
    if (!L.mes) L.mes = +today().slice(8) > 20 ? mais(curMonth(), 1) : curMonth(); // no fim do mês, a meta a lançar é a do mês seguinte
    const top = `<p class="hello">Lançar meta</p><p class="sub"><a href="#metas">Voltar para Metas</a></p>${VQ ? `<div class="chips" role="group" aria-label="Qual meta">${[["", "Faturamento"], ["q", "Eficiência operacional"]].map(([k, n]) => `<button type="button" class="chip" data-lq="aba" data-k="${k}" aria-pressed="${Q.on === !!k}">${n}</button>`).join("")}</div>` : ""}`;
    if (VQ && Q.on) return top + telaQ();
    if (L.falta) return top + `<div class="warnbox"><b>Falta preparar o banco.</b> Rode o arquivo vendas.sql no Supabase e abra o app de novo.</div>`;
    const nav = `<div class="filters mnav"><select id="lmLoja" aria-label="Loja">${LJ.map(l => `<option value="${l}" ${l === L.loja ? "selected" : ""}>${esc(LJN(l))}</option>`).join("")}</select><button class="btn sm" data-lm="-1" aria-label="Mês anterior">‹</button><b>${esc(MESL(L.mes).replace(/^./, c => c.toUpperCase()))}</b><button class="btn sm" data-lm="1" aria-label="Próximo mês">›</button></div>`;
    const h = L.h[L.loja];
    if (L.erro) return top + nav + `<p class="empty">${esc(L.erro)} <button class="btn sm" data-lm="denovo">Tentar de novo</button></p>`;
    if (!h) { carrega(L.loja); return top + nav + `<p class="empty">Carregando as vendas…</p>` }
    if (!h.ate) return top + nav + `<p class="empty">Ainda não há vendas da ${esc(LJN(L.loja))} no app. <button class="btn pri" data-lm="arq">Enviar arquivo de vendas</button></p>`;
    const q = quadro(L.loja, L.mes), cd = L.loja === "F07", v = vals(q), tb = soma(q.l.map(c => c.b)), tv = soma(Object.values(v)), so = sobra(q);
    const deps = [...new Set(q.l.map(c => c.dep))].sort((a, b) => DEPS.findIndex(d => d[0] === a) - DEPS.findIndex(d => d[0] === b));
    const row = (id, nome, val, cls, btn, dep) => { const l = grupo(q, id), b = soma(l.map(c => c.b)); return `<div class="lmr ${cls}"><div>${btn ? `<button type="button" class="tt" data-lm="abre" data-k="${esc(id.slice(2))}" ${faixa(dep)} aria-expanded="${!!L.aberto[id.slice(2)]}">${L.aberto[id.slice(2)] ? "▾" : "▸"} ${esc(nome)}</button>` : `<span>${esc(nome)}</span>`}${ref(q, id, l, b)}</div>${campo(id, N(val), "Meta de " + nome)}${campoP(id, P(val, b), "Meta de " + nome)}</div>` };
    const dom = +(h.dom.find(x => x[0] === q.a1) || [])[1] || 0, fe = fechados(h, L.mes);
    const nota = cd ? "" : [!q.ano && q.bt ? `Esta loja não tem ${MESL(q.a1)} completo, por isso a comparação é com a média dos últimos meses.` : "",
      q.ano && fe.dom && dom > 0 ? `Em ${MESL(q.a1)} a loja abriu aos domingos e vendeu ${R(dom)} neles (${String(Math.round(dom / q.total(q.a1) * 1000) / 10).replace(".", ",")}% do mês). Nas últimas 4 semanas não abriu, então a meta fica nos outros dias.` : ""].filter(Boolean).map(t => `<p class="sub">${esc(t)}</p>`).join("");
    return top + nav + `<section class="blk lmt" style="border-top:5px solid ${corLoja(L.loja)[0]}">
      <div class="${cd ? "" : "lmg"}"><label>Meta ${cd ? "do mês" : "da loja"} (R$)${campo("loja", N(tv), "Meta da loja", "big")}</label>${cd ? "" : `<label>Crescer (%)${campoP("loja", P(tv, tb), "Meta da loja", "big")}</label>`}</div>
      <div id="lmArr" ${so ? "" : "hidden"}><button type="button" class="btn sm" data-lm="redondo">Arredondar para ${esc(R(so))}</button></div>
      ${cd ? `<p class="sub">${esc(curto(q.a1))}: ${esc(R(q.total(q.a1)))}<br>${esc(curto(q.a2))}: ${esc(R(q.total(q.a2)))}</p><button type="button" class="lmh" data-lm="hist" data-k="loja">Ver meses</button><p class="sub">Lance só nos meses em que quiser. Sem meta, o app não cobra.</p>` : `<div class="lmrf">${ref(q, "loja", q.tudo, tb)}</div>`}${nota}
      <div class="lmg lmsp"><div><span>Supermeta (R$)</span><output id="lmSupV" for="lmSup">${esc(supV(tv))}</output></div><label>A mais (%)<input class="money big" id="lmSup" inputmode="decimal" autocomplete="off" placeholder="%" value="${esc(L.sp[supK()] ?? supT(supS()))}" aria-label="Supermeta: % a mais sobre a meta da loja"></label></div></section>
      ${cd ? "" : `<p class="sub">Digite em R$ ou em %: um calcula o outro, em valores redondos. Toque no crescimento para ver mês a mês.</p><div class="lmr lmc"><span></span><small>Meta (R$)</small><small>Crescer</small></div>`
      + deps.map(d => { const l = q.l.filter(c => c.dep === d); return `<div class="lmd">${row("d:" + d, depName(d, d), soma(l.map(c => v[c.k])), "", true, d)}${L.aberto[d] ? l.map(c => row(c.k, catN(c.cat), v[c.k], "cat")).join("") : ""}</div>` }).join("")}
      <div class="lms"><span class="sub" id="lmSt">${estado(q)}</span><button class="btn" data-lm="imp">Imprimir metas</button><button class="btn pri" data-lm="salva" ${L.salvando ? "disabled" : ""}>${L.salvando ? "Salvando…" : "Salvar meta"}</button></div>
      <div class="lmf"><span class="sub">Vendas até ${esc(fmt(h.ate))}</span><button class="btn sm" data-lm="arq">Atualizar vendas</button></div>`;
  }
  function estado(q) {
    const s = salvo(q), v = vals(q), ts = soma(Object.values(s)), mudou = supN() !== supS() || Object.keys(v).some(k => v[k] !== s[k]);
    return mudou ? (ts ? "Há mudanças que ainda não foram salvas." : "Ainda não foi salva.") : ts ? "Meta salva." : "Sem meta neste mês.";
  }
  // Refaz os números na tela sem mexer no campo em que a pessoa está digitando.
  function pinta(q) {
    const v = vals(q), l = linhas(q), val = { loja: soma(Object.values(v)) }, b = {};
    for (const c of l) { val[c.k] = v[c.k]; b[c.k] = c.b; if (c.dep) { const d = "d:" + c.dep; val[d] = (val[d] || 0) + v[c.k]; b[d] = (b[d] || 0) + c.b } }
    b.loja = soma(l.map(c => c.b));
    for (const e of document.querySelectorAll("[data-lm-k]")) if (e !== document.activeElement) { const k = e.dataset.lmK; e.value = "lmPct" in e.dataset ? P(val[k], b[k]) : N(val[k]) }
    const so = sobra(q), ar = document.querySelector("#lmArr"); if (ar) { ar.hidden = !so; ar.firstElementChild.textContent = "Arredondar para " + R(so) }
    const sv = document.querySelector("#lmSupV"); if (sv) sv.textContent = supV(val.loja);
    const s = document.querySelector("#lmSt"); if (s) s.textContent = estado(q);
  }
  document.addEventListener("input", e => {
    if (e.target.id === "lmSup" && L.h[L.loja]) { L.sp[supK()] = e.target.value; pinta(quadro(L.loja, L.mes)); return }
    const k = e.target.dataset?.lmK; if (!k || !L.h[L.loja]) return; const q = quadro(L.loja, L.mes), id = [k, L.loja, L.mes].join("|");
    // A proporção é a de antes de começar a digitar: "1", "16", "160"… no meio do caminho não podem arredondar as categorias.
    if (L.ini?.id !== id) L.ini = { id, v: vals(q) };
    const dep = k === "loja" ? "" : k.startsWith("d:") ? k.slice(2) : null; let t;
    if ("lmPct" in e.target.dataset) { const p = parseNum(e.target.value), b = soma(k === "loja" ? q.l.map(c => c.b) : grupo(q, k).map(c => c.b)); if (p === null || p <= -100 || !(b > 0)) return; t = redondo(b * (1 + p / 100)) }
    else t = redondo(inteiro(e.target.value));
    if (dep === null || L.loja === "F07") L.v[L.loja + L.mes] = { ...vals(q), [k]: t }; else reparte(q, dep, t);
    pinta(q);
  });
  document.addEventListener("change", e => {
    const t = e.target; if (t.dataset?.lmK) L.ini = null;
    if (t.id === "lmLoja") { L.loja = t.value; render(); return }
    if (t.dataset?.lmK && L.h[L.loja]) { t.blur(); pinta(quadro(L.loja, L.mes)) }
  });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-lm]"); if (!b) return; const a = b.dataset.lm;
    if (a === "arq") formArq(); else if (a === "imp") formImp(); else if (a === "hist") historico(b.dataset.k); else if (a === "redondo") { const q = quadro(L.loja, L.mes), t = sobra(q); L.ini = { v: vals(q) }; reparte(q, "", t); L.ini = null; pinta(q) } else if (a === "salva") salva(); else if (a === "denovo") { L.erro = ""; L["c" + L.loja] = false; render() }
    else if (a === "abre") { L.aberto[b.dataset.k] = !L.aberto[b.dataset.k]; render() } else { L.mes = mais(L.mes, +a); render() }
  });

  /* ---------- eficiência operacional: o limite de quebra ---------- */
  // A quebra de cada dia fica na tabela "quebras" (supabase/quebras.sql), só para a diretoria. O limite vira uma meta "quebra" por categoria: vale o % (pctVenda) sobre a venda real.
  const Q = { on: false, h: {}, v: {}, c: {}, ini: null, falta: false, erro: "", salvando: false };
  const LQ = LJ.filter(l => l !== "F07"), qk = () => L.loja + L.mes, p2 = x => x > 0 ? (Math.round(x * 10000) / 100).toFixed(2).replace(".", ",") : "";
  const metaQ = (loja, mes, dep, ck) => Object.values(S.goals).find(g => g.status === "ativa" && g.tipo === "quebra" && g.loja === loja && g.inicio === mes + "-01" && g.fim === fimMes(mes) && !!g.categoria && depKey(g.setor) === dep && catK(g.categoria) === ck);
  async function carregaQ(loja) {
    if (Q.h[loja] || Q.c[loja]) return; Q.c[loja] = true;
    try { Q.h[loja] = await VQ.resumo(loja); Q.erro = "" } catch (e) { if (/PGRST202|42883|42P01/.test(e.code || "")) Q.falta = true; else Q.erro = "Não foi possível ler as quebras. Verifique a internet." }
    if (!Q.erro) Q.c[loja] = false; render();
  }
  // Cada categoria com a venda esperada no mês (a meta de faturamento salva ou, sem ela, a venda de comparação), a quebra dos meses anteriores e o limite salvo.
  function quadroQ() {
    const loja = L.loja, mes = L.mes, q = quadro(loja, mes), h = Q.h[loja], C = {}, a1 = mais(mes, -12);
    const linha = (dep, cat) => { const k = dep + "|" + catK(cat); return C[k] = C[k] || { k, dep, ck: catK(cat), cat, m: {}, s: {}, venda: 0 } };
    for (const c of q.tudo) { const x = linha(c.dep, c.cat); x.s = c.m; x.venda = Math.round(+daMeta(loja, mes, c)?.alvo || q.l.find(y => y.k === c.k)?.b || 0) }
    for (const [dep, cat, m, v] of h.mes) if (!fora(dep, cat)) { const x = linha(dep, cat); x.m[m] = (x.m[m] || 0) + +v }
    const ok = m => cheio(h, m) && cheio(q.h, m) && (!SOMA_NI || h.inv.has(m)), // sem o inventário do mês, a quebra está incompleta e não serve de comparação
       ms = [...new Set(h.mes.map(x => x[2]))].filter(m => m < mes && ok(m)).sort().slice(-3);
    const l = Object.values(C).filter(c => c.venda > 0 || ms.some(m => c.m[m])).sort((a, b) => b.venda - a.venda);
    for (const c of l) { const g = metaQ(loja, mes, c.dep, c.ck); c.lim = g ? Math.round((+g.pctVenda || 0) / 100 * c.venda) : 0; c.hist = soma(ms.map(m => c.m[m] || 0)) / Math.max(1, soma(ms.map(m => c.s[m] || 0))) * c.venda }
    return { l, ms, a1: ok(a1) ? a1 : "", h, comMeta: l.some(c => daMeta(loja, mes, c)) };
  }
  const valsQ = q => { const e = Q.v[qk()] || {}; return Object.fromEntries(q.l.map(c => [c.k, e[c.k] ?? c.lim])) };
  const grupoQ = (q, id) => q.l.filter(c => id === "loja" || (id.startsWith("d:") ? c.dep === id.slice(2) : c.k === id));
  const campoQ = (id, v, pct, rot, cls = "") => `<input class="money ${cls}" id="lq-${pct ? "p-" : ""}${esc(id)}" data-lq-k="${esc(id)}" ${pct ? "data-lq-pct" : ""} inputmode="${pct ? "decimal" : "numeric"}" autocomplete="off" placeholder="${pct ? "%" : "0"}" value="${esc(v)}" aria-label="Limite de quebra: ${esc(rot)}, em ${pct ? "% da venda" : "reais"}">`;
  function refQ(q, l, rs) {
    const tx = ms => { const v = soma(l.flatMap(c => ms.map(m => c.s[m] || 0))), x = soma(l.flatMap(c => ms.map(m => c.m[m] || 0))); return v > 0 ? `<b>${p2(x / v) || "0"}%</b>${rs ? ` (${esc(R(x))})` : ""}` : "" };
    const a = q.a1 && tx([q.a1]), b = q.ms.length && tx(q.ms); return `<small class="sub">Venda esperada: ${esc(R(soma(l.map(c => c.venda))))}${a ? `<br>Quebrou ${a} em ${esc(curto(q.a1))}` : ""}${b ? `<br>Quebrou ${b} de ${esc(curto(q.ms[0]).slice(0, 3))} a ${esc(curto(q.ms[q.ms.length - 1]))}` : ""}</small>`;
  }
  const estadoQ = q => { const v = valsQ(q); return q.l.some(c => v[c.k] !== c.lim) ? "Há mudanças que ainda não foram salvas." : q.l.some(c => c.lim) ? "Limite salvo." : "Sem limite neste mês." };
  function telaQ() {
    if (L.loja === "F07") L.loja = "F01";
    const nav = `<div class="filters mnav"><select id="lmLoja" aria-label="Loja">${LQ.map(l => `<option value="${l}" ${l === L.loja ? "selected" : ""}>${esc(LJN(l))}</option>`).join("")}</select><button class="btn sm" data-lm="-1" aria-label="Mês anterior">‹</button><b>${esc(MESL(L.mes).replace(/^./, c => c.toUpperCase()))}</b><button class="btn sm" data-lm="1" aria-label="Próximo mês">›</button></div>`;
    if (Q.falta) return `<div class="warnbox"><b>Falta preparar o banco.</b> Rode o arquivo quebras.sql no Supabase e abra o app de novo.</div>`;
    if (Q.erro || L.erro) return nav + `<p class="empty">${esc(Q.erro || L.erro)} <button class="btn sm" data-lq="denovo">Tentar de novo</button></p>`;
    if (!L.h[L.loja] || !Q.h[L.loja]) { carrega(L.loja); carregaQ(L.loja); return nav + `<p class="empty">Carregando…</p>` }
    const h = Q.h[L.loja], arq = `<div class="lmf"><span class="sub">${h.ate ? "Quebra até " + esc(fmt(h.ate)) : "Ainda não há quebra da " + esc(LJN(L.loja)) + " no app"}</span><button class="btn ${h.ate ? "sm" : "pri"}" data-lq="arq">${h.ate ? "Atualizar quebra" : "Enviar arquivo de quebra"}</button></div>`;
    if (!L.h[L.loja].ate) return nav + `<p class="empty">Envie primeiro as vendas da ${esc(LJN(L.loja))}, em Faturamento: o limite é um % da venda.</p>` + arq;
    const q = quadroQ(), v = valsQ(q), t = l => soma(l.map(c => v[c.k])), pct = l => { const x = soma(l.map(c => c.venda)); return x > 0 ? p2(t(l) / x) : "" }, deps = DEPS.map(d => d[0]).filter(d => q.l.some(c => c.dep === d));
    const row = (id, nome, cls, dep) => { const l = grupoQ(q, id), a = L.aberto[dep]; return `<div class="lmr ${cls}"><div>${dep ? `<button type="button" class="tt" data-lm="abre" data-k="${esc(dep)}" ${faixa(dep)} aria-expanded="${!!a}">${a ? "▾" : "▸"} ${esc(nome)}</button>` : `<span>${esc(nome)}</span>`}${refQ(q, l)}</div>${campoQ(id, N(t(l)), 0, nome)}${campoQ(id, pct(l), 1, nome)}</div>` };
    return nav + `<section class="blk lmt" style="border-top:5px solid ${corLoja(L.loja)[0]}"><div class="lmg"><label>Limite de quebra (R$)${campoQ("loja", N(t(q.l)), 0, "loja", "big")}</label><label>Da venda (%)${campoQ("loja", pct(q.l), 1, "loja", "big")}</label></div><div class="lmrf">${refQ(q, q.l, true)}</div>${q.comMeta ? "" : `<p class="sub">A meta de faturamento deste mês ainda não foi salva: a conta usa a venda de comparação.</p>`}</section>
      <p class="sub">Digite em R$ ou em %: um calcula o outro. O que vale no mês é o %, sobre a venda que acontecer.</p><div class="lmr lmc"><span></span><small>Limite (R$)</small><small>% da venda</small></div>
      ${deps.map(d => `<div class="lmd">${row("d:" + d, depName(d, d), "", d)}${L.aberto[d] ? grupoQ(q, "d:" + d).map(c => row(c.k, catN(c.cat), "cat")).join("") : ""}</div>`).join("")}
      <div class="lms"><span class="sub" id="lqSt">${estadoQ(q)}</span><button class="btn pri" data-lq="salva" ${Q.salvando ? "disabled" : ""}>${Q.salvando ? "Salvando…" : "Salvar limite"}</button></div>${arq}`;
  }
  function pintaQ(q) {
    const v = valsQ(q);
    for (const e of document.querySelectorAll("[data-lq-k]")) if (e !== document.activeElement) { const l = grupoQ(q, e.dataset.lqK), t = soma(l.map(c => v[c.k])), b = soma(l.map(c => c.venda)); e.value = "lqPct" in e.dataset ? b > 0 ? p2(t / b) : "" : N(t) }
    const s = document.querySelector("#lqSt"); if (s) s.textContent = estadoQ(q);
  }
  document.addEventListener("input", e => {
    const k = e.target.dataset?.lqK; if (!k || !Q.h[L.loja] || !L.h[L.loja]) return; const q = quadroQ(), id = k + qk();
    if (Q.ini?.id !== id) Q.ini = { id, v: valsQ(q) }; // a proporção é a de antes de começar a digitar
    const l = grupoQ(q, k).filter(c => c.venda > 0), pct = "lqPct" in e.target.dataset, n = pct ? parseNum(e.target.value) : inteiro(e.target.value); if (!l.length || n === null || n < 0 || pct && n > 100) return;
    const t = redondo(pct ? soma(l.map(c => c.venda)) * n / 100 : n), w = [c => Q.ini.v[c.k], c => c.hist, c => c.venda].find(f => soma(l.map(f)) > 0), x = t > 0 ? distR(t, l.map(w)) : l.map(() => 0);
    Q.v[qk()] = { ...valsQ(q), ...Object.fromEntries(l.map((c, i) => [c.k, x[i]])) }; pintaQ(q);
  });
  document.addEventListener("change", e => { if (e.target.dataset?.lqK && Q.h[L.loja]) { Q.ini = null; e.target.blur(); pintaQ(quadroQ()) } });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-lq]"); if (!b) return; const a = b.dataset.lq;
    if (a === "aba") { Q.on = !!b.dataset.k; render() } else if (a === "arq") formArq(true); else if (a === "salva") salvaQ(); else if (a === "denovo") { Q.erro = L.erro = ""; Q.c = {}; L["c" + L.loja] = false; render() }
  });
  const donoDe = (loja, dep) => (people().find(p => p.loja === loja && p.role === "lider" && depKey(p.setor) === dep) || people().find(p => p.loja === loja && p.role === "gerente"))?.id || "";
  const docQ = (loja, mes, dep, cat) => { const agora = new Date().toISOString(), g = metaQ(loja, mes, dep, catK(cat)); return g ? { ...g, updatedAt: agora, updatedBy: meId() } : { id: uid(), tipo: "quebra", titulo: "", loja, setor: setNome({ loja, dep, nome: depName(dep, dep) }), categoria: catN(cat), alvo: 0, pctVenda: 0, unidade: "R$", dir: "<", agg: "soma", inicio: mes + "-01", fim: fimMes(mes), ownerId: donoDe(loja, dep), status: "ativa", origem: "app", real: {}, createdBy: meId(), createdAt: agora } };
  // De 20 em 20, para a internet do celular dar conta.
  async function gravaDocs(docs) { let ok = true; for (let i = 0; i < docs.length; i += 20) if ((await Promise.all(docs.slice(i, i + 20).map(d => put("goals", d, true)))).includes(false)) ok = false; return ok }
  async function salvaQ() {
    const loja = L.loja, mes = L.mes, q = quadroQ(), v = valsQ(q), h = q.h, l = q.l.filter(c => v[c.k] > 0 || metaQ(loja, mes, c.dep, c.ck)); if (!q.l.some(c => v[c.k] > 0)) { toast("Digite o limite primeiro."); return }
    Q.salvando = true; render(); let dias = [];
    if (h.ate && mes + "-01" <= h.ate && fimMes(mes) >= h.de) try { dias = await VQ.dias(loja, mes + "-01", fimMes(mes)) } catch (e) { Q.salvando = false; render(); toast("Não foi possível ler a quebra do mês. Tente de novo."); return }
    const ok = await gravaDocs(l.map(c => { const g = docQ(loja, mes, c.dep, c.cat); return { ...g, alvo: v[c.k], pctVenda: c.venda > 0 ? Math.round(v[c.k] / c.venda * 1e8) / 1e6 : 0, ...realQ(g, dias, c.dep, c.ck) } })); Q.salvando = false;
    if (!ok) { render(); toast("Nem tudo foi salvo. Toque em Salvar de novo."); return }
    delete Q.v[loja + mes]; render(); toast(`Limite de quebra de ${curto(mes)} da ${LJN(loja)} salvo`);
  }
  const realQ = (g, dias, dep, ck) => ({ real: junta(g, SOMA_NI ? dias : dias.filter(x => !x[4]), dep, ck), realNi: junta({ real: g?.realNi }, dias.filter(x => x[4]), dep, ck) });
  // Depois do envio: o realizado das metas de quebra. No mês atual e no anterior, a categoria que ainda não tem limite também entra, para a barra aparecer.
  async function realizaQ(rows) {
    // Lê de volta do banco, onde estão as duas perdas: o arquivo traz só uma.
    const by = {}, novo = mais(curMonth(), -1); const tem = new Set(Object.values(S.goals).filter(g => g.status === "ativa" && g.origem === "app" && g.tipo === "quebra").map(g => g.loja + g.inicio.slice(0, 7)));
    for (const k of new Set(rows.map(r => r.loja + r.dia.slice(0, 7)))) if (!k.startsWith("F07") && (k.slice(3) >= novo || tem.has(k))) try { by[k] = await VQ.dias(k.slice(0, 3), k.slice(3) + "-01", fimMes(k.slice(3))) } catch (e) { return -1 }
    const docs = [];
    for (const k in by) {
      const loja = k.slice(0, 3), mes = k.slice(3), cats = new Map(by[k].map(x => [x[0] + "|" + catK(x[1]), x])); if (loja === "F07") continue;
      for (const g of Object.values(S.goals)) if (g.status === "ativa" && g.origem === "app" && g.tipo === "quebra" && g.loja === loja && g.inicio === mes + "-01" && g.categoria) { const c = depKey(g.setor) + "|" + catK(g.categoria); if (!cats.has(c)) cats.set(c, [depKey(g.setor), g.categoria]) }
      for (const [dep, cat] of cats.values()) { const g = metaQ(loja, mes, dep, catK(cat)); if (!g && mes < novo) continue; const x = realQ(g, by[k], dep, catK(cat)); if (g && ["real", "realNi"].every(c => Object.keys(x[c]).every(d => (g[c] || {})[d] === x[c][d]))) continue; docs.push({ ...docQ(loja, mes, dep, cat), ...x }) }
    }
    return await gravaDocs(docs) ? docs.length : -1;
  }
  // Os relatórios de perda só trazem os dias em que houve perda. Completa com zero: o que sumiu desde o último envio e, em cada mês, o último dia do período, para o % usar a venda do período todo.
  async function completaQ(A) {
    const ontem = (d => { d.setDate(d.getDate() - 1); return iso(d) })(pd(today())), ate = A.per[1] < ontem ? A.per[1] : ontem, de = A.per[0], ni = A.tipo === "ni", tem = new Set(A.rows.map(r => [r.loja, r.dia, r.dep, catK(r.cat)].join("|"))), z = []; let some = 0;
    const zera = (loja, dia, dep, cat) => { const k = [loja, dia, dep, catK(cat)].join("|"); if (tem.has(k) || fora(dep, cat)) return false; tem.add(k); z.push({ loja, dep, cat, dia, valor: 0 }); return true };
    if (ate < de) return 0;
    for (const loja of new Set(A.rows.map(r => r.loja))) {
      const antes = (await VQ.dias(loja, de, ate)).filter(x => x[4] === ni);
      for (const [dep, cat, dia, v] of antes) if (zera(loja, dia, dep, cat) && +v) some++;
      const c = new Map([...antes, ...A.rows.filter(r => r.loja === loja).map(r => [r.dep, r.cat])].map(x => [x[0] + "|" + catK(x[1]), x]));
      for (let m = de.slice(0, 7); m <= ate.slice(0, 7); m = mais(m, 1)) for (const [dep, cat] of c.values()) zera(loja, fimMes(m) < ate ? fimMes(m) : ate, dep, cat);
    }
    A.rows.push(...z); return some;
  }
  // Os 10 produtos que mais perderam na categoria: null enquanto carrega. Lê o departamento de uma vez e guarda até o próximo envio.
  let PR = {};
  function topProdutos(loja, mes, dep, cat) {
    const k = [loja, mes, dep].join("|");
    if (!PR[k]) { const g = PR; g[k] = { l: null }; B.quebras.produtos(loja, mes, dep).then(l => { g[k].l = l }, e => { g[k].l = []; g[k].erro = !/PGRST202|42883|42P01/.test(e.code || ""); if (g[k].erro) setTimeout(() => { delete g[k] }, 15000) }).then(render) }
    return PR[k].erro ? { erro: true } : PR[k].l && PR[k].l.filter(x => catK(x[0]) === catK(cat));
  }
  // Venda e quebra saem no mesmo formato. Compara o arquivo com a venda dos mesmos dias que já está no app, para um não entrar no lugar do outro.
  async function trocado(rows, quebra) {
    const l = rows[0].loja, x = rows.filter(r => r.loja === l), ate = x.reduce((a, r) => r.dia > a ? r.dia : a, ""), d = pd(ate); d.setDate(d.getDate() - 30); const de = iso(d);
    const dias = await V.dias(l, de, ate), ds = new Set(dias.map(y => y[2])), a = Math.abs(soma(x.filter(r => ds.has(r.dia)).map(r => r.valor))), b = soma(dias.map(y => +y[3])); if (!(b > 0) || !a) return false;
    return quebra ? a / b > .4 : a / b < .2;
  }

  /* ---------- salvar ---------- */
  // A venda real de cada dia, para uma meta: categoria, ou a loja toda (F07).
  const realDe = (dias, dep, ck) => { const o = {}; for (const [d, c, dia, v] of dias) if (dia < today() && !fora(d, c) && (!dep || d === dep && catK(c) === ck)) o[dia] = Math.round(((o[dia] || 0) + +v) * 100) / 100; return o };
  // Junta o realizado do relatório ao que já estava na meta. Num dia que o relatório trouxe, vale só ele (sem linha na categoria, a venda foi zero). O que o líder digitou continua em "lanc".
  function junta(g, dias, dep, ck) {
    const x = realDe(dias, dep, ck), veio = new Set(dias.filter(d => d[2] < today() && (!dep || d[0] === dep)).map(d => d[2])), real = { ...(g?.real || {}) };
    for (const d of Object.keys(real)) if (veio.has(d)) real[d] = 0;
    return { ...real, ...x };
  }
  function porDia(h, mes, dep, alvo) {
    const f = fechados(h, mes).dias, ini = pd(h.ate), n = Array(7).fill(0), w = Array(7).fill(0), ab = new Set(h.dias);
    for (let i = 0; i < 91; i++, ini.setDate(ini.getDate() - 1)) if (ab.has(iso(ini))) n[ini.getDay()]++;
    for (const [d, dow, v] of h.sem) if (d === dep) w[dow] += Math.max(0, +v);
    const med = w.map((x, i) => n[i] ? x / n[i] : 0), ds = diasDe(mes), p = ds.map(d => f.has(d) ? 0 : med[pd(d).getDay()]);
    const x = dist(Math.round(alvo * 100), soma(p) > 0 ? p : ds.map(d => f.has(d) ? 0 : 1)); return Object.fromEntries(ds.map((d, i) => [d, x[i] / 100]));
  }
  async function salva() {
    const loja = L.loja, mes = L.mes, h = L.h[loja], q = quadro(loja, mes), v = vals(q), cd = loja === "F07", l = linhas(q).filter(c => v[c.k] > 0), zero = linhas(q).filter(c => !v[c.k] && daMeta(loja, mes, cd ? null : c)).length;
    if (!l.length) { toast("Digite a meta primeiro."); return }
    const sk = supK(), sp = supN(); if (sp === null) { toast("Na supermeta, digite um % entre 0 e 100."); return }
    const grava = async () => sp === supS() || await put("config", { id: sk, pct: sp, loja, mes, por: meId(), at: new Date().toISOString() }, true) !== false;
    const s0 = salvo(q); if (sp !== supS() && linhas(q).every(c => v[c.k] === s0[c.k])) { // só a supermeta mudou: as metas ficam como estão
      L.salvando = true; render(); const ok = await grava(); L.salvando = false; if (ok) { delete L.sp[sk]; toast(sp ? `Supermeta de ${curto(mes)} da ${LJN(loja)} salva` : `Supermeta de ${curto(mes)} da ${LJN(loja)} retirada`) } render(); return }
    L.salvando = true; render(); let dias = [];
    if (mes + "-01" <= h.ate && fimMes(mes) >= h.de) try { dias = await V.dias(loja, mes + "-01", fimMes(mes)) } catch (e) { L.salvando = false; render(); toast("Não foi possível ler as vendas do mês. Tente de novo."); return }
    const dono = dep => (dep && people().find(p => p.loja === loja && p.role === "lider" && depKey(p.setor) === dep) || people().find(p => p.loja === loja && p.role === "gerente"))?.id || "";
    const docs = l.map(c => {
      const g = daMeta(loja, mes, cd ? null : c), agora = new Date().toISOString(), base = g ? { ...g, updatedAt: agora, updatedBy: meId() } : { id: uid(), tipo: "faturamento", titulo: "", loja, setor: cd ? "" : setNome({ loja, dep: c.dep, nome: depName(c.dep, c.dep) }), categoria: cd ? "" : catN(c.cat), pctVenda: 0, unidade: "R$", dir: ">", agg: "soma", inicio: mes + "-01", fim: fimMes(mes), ownerId: dono(c.dep), status: "ativa", createdBy: meId(), createdAt: agora };
      return { ...base, origem: "app", alvo: v[c.k], diaria: cd ? {} : porDia(h, mes, c.dep, v[c.k]), real: junta(g, dias, c.dep, c.ck) };
    });
    const ok = await Promise.all([...docs.map(d => put("goals", d, true)), grava()]); L.salvando = false;
    if (ok.includes(false)) { render(); toast("Nem tudo foi salvo. Toque em Salvar de novo."); return }
    delete L.v[loja + mes]; delete L.sp[sk]; render(); toast(`Meta de ${curto(mes)} da ${LJN(loja)} salva` + (zero ? `. ${zero} em branco ficaram como estavam` : ""));
  }

  /* ---------- imprimir ---------- */
  // As metas gravadas de uma loja no mês. Categorias com o setor delas; sem nenhuma (F07), só a da loja.
  function gravadas(loja, mes) {
    const l = Object.values(S.goals).filter(g => g.status === "ativa" && g.tipo === "faturamento" && g.loja === loja && g.inicio === mes + "-01" && g.fim === fimMes(mes) && +g.alvo > 0), c = l.filter(g => g.categoria);
    const k = c.map(g => ({ dep: depKey(g.setor), ck: catK(g.categoria), nome: catN(g.categoria), v: +g.alvo })).sort((a, b) => b.v - a.v), t = l.find(g => !g.categoria && !g.setor);
    return { l: k, total: k.length ? soma(k.map(x => x.v)) : +t?.alvo || 0 };
  }
  async function pdfMetas(mes, lojas, dep, comp) {
    if (comp) for (const l of lojas) if (!L.h[l]) L.h[l] = await V.resumo(l);
    const M = lojas.map(loja => {
      const g = gravadas(loja, mes), q = comp && L.h[loja]?.ate ? quadro(loja, mes) : null, l = g.l.filter(x => !dep || x.dep === dep);
      const base = f => q && loja !== "F07" ? soma(q.l.filter(f).map(c => c.b)) : 0;
      return { loja, l, q, base, sp: superDe(loja, mes), total: dep ? soma(l.map(x => x.v)) : g.total, bt: base(c => !dep || c.dep === dep) };
    }).filter(m => m.total > 0);
    const oque = dep ? depName(dep, dep) : "", uma = M.length === 1, sup = M.some(m => m.sp);
    const p = await pdfNovo(["Metas de " + MESL(mes), oque, uma ? LJN(M[0].loja) : ""].filter(Boolean).join(" · "), comp ? "Meta de faturamento do mês e quanto ela cresce sobre a venda usada na comparação." : "Meta de faturamento do mês."), X = comp ? [sup ? 395 : 350, 478, p.R - 10] : [0, 0, p.R - 10], SX = comp ? X[0] : X[2], VX = sup ? SX - 100 : SX;
    const sv = (v, pct) => pct ? R(v * (1 + pct / 100)) : "–"; // a supermeta usa o % da loja em todos os níveis
    const cresce = (v, b) => comp && b > 0 ? P(v, b) || "0%" : "";
    // Faixa colorida: loja ou setor. Linha: categoria, com um traço da cor do setor. O nome vem sempre escrito, para valer também em preto e branco.
    const faixaP = (n, v, b, [bg, fg], h, s, pct) => { p.d.setFillColor(bg); p.d.rect(p.L, p.y, p.W, h, "F"); const y = p.y + h / 2 + s * .36; p.txt(n, p.L + 10, y, { s, b: 1, c: fg }); p.txt(R(v), VX, y, { s: sup ? Math.min(s, 13) : s, b: 1, c: fg, a: "right" }); if (sup) p.txt(sv(v, pct), SX, y, { s: Math.min(s, 13), b: 1, c: fg, a: "right" }); if (comp) { p.txt(b > 0 ? R(b) : "–", X[1], y, { s: 10, c: fg, a: "right" }); p.txt(cresce(v, b) || "–", X[2], y, { s, b: 1, c: fg, a: "right" }) } p.y += h };
    const linhaP = (n, v, b, cor, pct) => { p.d.setFillColor(cor); p.d.rect(p.L, p.y, 5, 19, "F"); p.txt(n, p.L + 14, p.y + 13, { s: 10.5 }); p.txt(R(v), VX, p.y + 13, { s: 10.5, b: 1, a: "right" }); if (sup) p.txt(sv(v, pct), SX, p.y + 13, { s: 10.5, b: 1, c: CANETA.azul, a: "right" }); if (comp) { p.txt(b > 0 ? R(b) : "–", X[1], p.y + 13, { s: 10, c: "#5f6b7d", a: "right" }); p.txt(cresce(v, b) || "–", X[2], p.y + 13, { s: 10.5, a: "right" }) } p.y += 19; p.linha(p.y) };
    const topo = q => { p.txt("Meta", VX, p.y + 9, { s: 9, b: 1, c: "#5f6b7d", a: "right" }); if (sup) p.txt("Supermeta", SX, p.y + 9, { s: 9, b: 1, c: "#5f6b7d", a: "right" }); if (comp) { p.txt(q ? (q.ano ? "Venda " + curto(q.a1) : q.bt) : "Comparação", X[1], p.y + 9, { s: 9, b: 1, c: "#5f6b7d", a: "right" }); p.txt("Crescer", X[2], p.y + 9, { s: 9, b: 1, c: "#5f6b7d", a: "right" }) } p.y += 15 };
    // Várias lojas: primeiro o quadro com todas.
    if (!uma) { topo(null); for (const m of M) { faixaP(LJN(m.loja), m.total, m.bt, corLoja(m.loja), 26, 12, m.sp); p.y += 4 } p.d.setDrawColor("#24364f"); p.d.setLineWidth(1); p.d.rect(p.L, p.y, p.W, 28, "S"); const tv = soma(M.map(m => m.total)); p.txt("Total", p.L + 10, p.y + 18.5, { s: 13, b: 1 }); p.txt(R(tv), VX, p.y + 18.5, { s: 13, b: 1, a: "right" }); if (sup) p.txt(M.every(m => m.sp) ? R(soma(M.map(m => m.total * (1 + m.sp / 100)))) : "–", SX, p.y + 18.5, { s: 13, b: 1, a: "right" }); p.y += 40 }
    M.filter(m => uma || m.l.length).forEach((m, i) => {
      if (!uma) { p.d.addPage(); p.y = 46; p.txt("Metas de " + MESL(mes) + (oque ? " · " + oque : ""), p.L, p.y, { s: 9.5, c: "#5f6b7d" }); p.y += 14 }
      topo(m.q); faixaP(LJN(m.loja) + (oque ? " · " + oque : ""), m.total, m.bt, corLoja(m.loja), 32, 14, m.sp); p.y += 8;
      for (const d of DEPS.map(x => x[0]).filter(d => m.l.some(x => x.dep === d))) {
        const l = m.l.filter(x => x.dep === d), cor = DEP_COR[d]; p.cabe(24 + Math.min(3, l.length) * 19, () => topo(m.q));
        if (!dep) faixaP(depName(d, d), soma(l.map(x => x.v)), m.base(c => c.dep === d), cor, 24, 11.5, m.sp); else { p.d.setFillColor(cor[0]); p.d.rect(p.L, p.y, p.W, 5, "F"); p.y += 5 }
        for (const x of l) { p.cabe(19, () => topo(m.q)); linhaP(x.nome, x.v, m.base(c => c.dep === d && c.ck === x.ck), cor[0], m.sp) } p.y += 8;
      }
    });
    return p.fim(["metas", mes, uma ? M[0].loja.toLowerCase() : "lojas", dep].filter(Boolean).join("-"));
  }
  function formImp() {
    if (supN() !== supS() || Object.keys(L.v[L.loja + L.mes] || {}).length && Object.entries(salvo(quadro(L.loja, L.mes))).some(([k, v]) => L.v[L.loja + L.mes][k] !== v)) { toast("Salve a meta antes de imprimir."); return }
    const mes = L.mes, G = Object.fromEntries(LJ.map(l => [l, gravadas(l, mes)])), com = LJ.filter(l => G[l].total > 0); if (!com.length) { toast("Ainda não há meta salva em " + MESL(mes) + "."); return }
    const o = (v, t, s) => `<option value="${esc(v)}" ${v === s ? "selected" : ""}>${esc(t)}</option>`;
    dlg.innerHTML = `<form class="f"><h3>Imprimir metas</h3><p class="sub">${esc(MESL(mes).replace(/^./, c => c.toUpperCase()))}, com as metas já salvas.</p>
    <label>Loja<select name="loja">${com.length > 1 ? o("", "Todas as lojas", "x") : ""}${com.map(l => o(l, LJN(l), L.loja)).join("")}</select></label>
    <label>O que imprimir<select name="dep"></select></label>
    <label class="chk"><input type="checkbox" name="comp" checked> Mostrar a venda do ano anterior e o %</label>
    <div class="fa"><span></span><div class="r"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Montar PDF</button></div></div></form>`;
    dlg.showModal(); const f = dlg.querySelector("form"), lj = () => f.loja.value ? [f.loja.value] : com, itens = () => lj().flatMap(l => G[l].l);
    const deps = () => { const a = f.dep.value, t = new Set(itens().map(x => x.dep)); f.dep.innerHTML = o("", "Loja geral", "") + DEPS.filter(d => t.has(d[0])).map(d => o(d[0], d[1], a)).join(""); f.dep.closest("label").hidden = !t.size };
    f.loja.onchange = deps; deps(); f.querySelector("[data-x]").onclick = () => dlg.close();
    f.addEventListener("submit", e => { e.preventDefault(); const a = [mes, lj(), f.dep.value, f.comp.checked]; dlg.close(); comSuper(a[1], mes, () => pdfAbre(() => pdfMetas(...a), document.querySelector('[data-lm="imp"]'))) });
  }

  // Antes de imprimir: se falta a supermeta de alguma loja, diz qual e o que fazer. Com todas salvas, segue direto. A F07 é pontual e não entra.
  function comSuper(lojas, mes, segue) {
    const falta = lojas.filter(l => l !== "F07" && !superDe(l, mes)); if (!falta.length) { segue(); return }
    const dig = falta.filter(l => (L.sp["supermeta-" + mes + "-" + l] || "").trim()), nm = l => l.map(LJN).join(", ");
    dlg.innerHTML = `<form class="f"><h3>Falta a supermeta</h3><div class="warnbox"><b>${esc(nm(falta))}: sem supermeta salva em ${esc(MESL(mes))}.</b> ${dig.length ? `O % da ${esc(nm(dig))} foi digitado, mas não foi salvo.` : ""}</div>
    <p class="sub">${isDir() ? `Em Lançar meta, preencha "A mais (%)" e toque em Salvar meta, uma loja de cada vez.` : "Quem lança a supermeta é a diretoria."} Se imprimir agora, sai só a meta.</p>
    <div class="fa"><span></span><div class="r"><button type="button" class="btn" data-so>Imprimir só a meta</button>${isDir() ? `<button class="btn pri">Lançar a supermeta</button>` : `<button class="btn pri">Cancelar</button>`}</div></div></form>`;
    dlg.showModal(); const f = dlg.querySelector("form"); f.querySelector("[data-so]").onclick = () => { dlg.close(); segue() };
    f.addEventListener("submit", e => { e.preventDefault(); dlg.close(); if (!isDir()) return; L.loja = falta[0]; L.mes = mes; Q.on = false; location.hash = "lancar"; render(); setTimeout(() => document.querySelector("#lmSup")?.focus(), 300) });
  }
  // Folhas para a parede do setor: uma A4 por categoria, com a meta do mês e a de cada dia. Quem imprime é o próprio líder (diretoria, 01/01/2027).
  function metasDoSetor(loja, dep, mes) {
    const by = {}; for (const g of Object.values(S.goals)) if (g.status === "ativa" && g.tipo === "faturamento" && g.loja === loja && g.categoria && depKey(g.setor) === dep && g.inicio <= fimMes(mes) && g.fim >= mes + "-01" && +g.alvo > 0) { const k = catK(g.categoria); if (!by[k] || g.origem === "app") by[k] = g }
    return Object.entries(by).map(([ck, g]) => ({ ck, nome: catN(g.categoria), v: +g.alvo, dias: g.diaria || {} })).sort((a, b) => b.v - a.v);
  }
  // A loja toda: a soma das categorias de todos os setores (setor vazio).
  const metaDaLoja = (loja, mes) => { const l = DEPS.flatMap(d => metasDoSetor(loja, d[0], mes)), dias = {}; for (const x of l) for (const [d, v] of Object.entries(x.dias)) dias[d] = (dias[d] || 0) + (+v || 0); return l.length ? [{ ck: "", nome: "Loja geral", v: soma(l.map(x => x.v)), dias }] : [] };
  const folhasDe = (loja, dep, mes) => dep ? metasDoSetor(loja, dep, mes) : metaDaLoja(loja, mes);
  // O líder escreve à caneta, em cada dia, quanto vendeu: azul bateu a supermeta, verde bateu a meta, vermelha ficou abaixo (diretoria, 01/01/2027).
  // A supermeta da categoria usa o % da loja. Sem supermeta lançada, a folha sai só com a meta.
  const CANETA = { azul: "#0b4da2", verde: "#1f7a3d", vermelha: "#c8102e" }, superDe = (loja, mes) => +S.config["supermeta-" + mes + "-" + loja]?.pct || 0;
  async function pdfFolhas(loja, dep, mes) {
    const l = folhasDe(loja, dep, mes), cor = dep ? DEP_COR[dep] : corLoja(loja), faixas = [[LJN(loja), corLoja(loja)], ...(dep ? [[depName(dep, dep), cor]] : [])], sp = superDe(loja, mes), t = "Meta de " + MESL(mes), st = l.some(x => soma(Object.values(x.dias)) > 0) ? "No fim do dia, escreva à caneta quanto vendeu, na cor do resultado." : `Quanto ${dep ? "esta categoria" : "a loja"} precisa vender no mês.`;
    const p = await pdfNovo(t, st), M = p.L + p.W / 2, H = p.W / faixas.length, cabeTxt = (x, s, w0) => { p.d.setFont("helvetica", "bold"); p.d.setFontSize(s); const w = p.d.getTextWidth(x); return w > w0 ? s * w0 / w : s };
    l.forEach((x, i) => {
      if (i) p.folha(t, st);
      faixas.forEach(([n, [bg, fg]], j) => { p.d.setFillColor(bg); p.d.rect(p.L + j * H, p.y, H, 30, "F"); p.txt(n, p.L + (j + .5) * H, p.y + 21, { s: 18, b: 1, c: fg, a: "center" }) }); p.y += 30;
      p.txt(x.nome, M, p.y + 42, { s: cabeTxt(x.nome, 38, p.W), b: 1, a: "center" }); p.y += 56;
      const V = [["Meta do mês", x.v, CANETA.verde], ...(sp ? [["Supermeta do mês", x.v * (1 + sp / 100), CANETA.azul]] : [])], lv = p.W / V.length;
      V.forEach(([n, v, c], j) => { const cx = p.L + (j + .5) * lv; p.txt(n, cx, p.y + 11, { s: 12, c: "#16202f", a: "center" }); p.txt(R(v), cx, p.y + 44, { s: cabeTxt(R(v), 34, lv - 12), b: 1, c, a: "center" }) }); p.y += 58;
      const ds = diasDe(mes), v = ds.map(d => Math.round(+x.dias[d] || 0)); if (!soma(v)) return;
      const C = [...(sp ? [["azul", "bateu a supermeta do dia"]] : []), ["verde", "bateu a meta do dia"], ["vermelha", "ficou abaixo da meta"]], lc = p.W / C.length;
      C.forEach(([n, q], j) => { const a = p.L + j * lc; p.d.setFillColor(CANETA[n]); p.d.rect(a, p.y + 2, 10, 22, "F"); p.txt("Caneta " + n, a + 16, p.y + 11, { s: 11.5, b: 1, c: CANETA[n] }); p.txt(q, a + 16, p.y + 24, { s: 10.5 }) }); p.y += 34;
      // O domingo aparece em todas as lojas; onde não abre, vem escrito (diretoria, 01/01/2027).
      const w = p.W / 7, cel = ds.map((d, j) => ({ n: j + 1, v: v[j], k: (pd(ds[0]).getDay() + 6) % 7 + j })), nl = (cel[cel.length - 1].k / 7 | 0) + 1, h = Math.min(92, (794 - p.y - 20) / nl);
      p.d.setFillColor(cor[0]); p.d.rect(p.L, p.y, p.W, 20, "F"); ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"].forEach((n, j) => p.txt(n, p.L + w * (j + .5), p.y + 14, { s: 11, b: 1, c: cor[1], a: "center" })); p.y += 20;
      for (const c of cel) {
        const a = p.L + c.k % 7 * w, b = p.y + (c.k / 7 | 0) * h; p.d.setDrawColor("#8a94a3"); p.d.setLineWidth(.7);
        if (!c.v) { p.d.setFillColor("#eef1f5"); p.d.rect(a, b, w, h, "FD"); p.txt(String(c.n), a + 5, b + 14, { s: 11.5, b: 1, c: "#5f6b7d" }); p.txt("não abre", a + w / 2, b + h / 2 + 8, { s: 10, c: "#5f6b7d", a: "center" }); continue }
        p.d.rect(a, b, w, h, "S"); p.txt(String(c.n), a + 5, b + 14, { s: 11.5, b: 1 });
        p.txt("Meta " + N(c.v), a + w - 4, b + 12, { s: 8, b: 1, c: CANETA.verde, a: "right" }); if (sp) p.txt("Super " + N(c.v * (1 + sp / 100)), a + w - 4, b + 23, { s: 8, b: 1, c: CANETA.azul, a: "right" });
      } p.y += nl * h;
    });
    return p.fim(["metas", mes, loja.toLowerCase(), dep || "geral"].join("-"), t);
  }
  // No departamento saem todas as categorias num PDF só, uma folha para cada (diretoria, 02/01/2027).
  function formFolhas(loja, dep, mes, b) {
    if (!folhasDe(loja, dep, mes).length) { toast("Ainda não há meta por categoria em " + MESL(mes) + "."); return }
    comSuper([loja], mes, () => pdfAbre(() => pdfFolhas(loja, dep, mes), b));
  }

  /* ---------- arquivo de vendas ---------- */
  // Relatório do Sysmo em árvore: Empresa, Ano, Departamento, Categoria e uma linha por dia. São 80 MB de XML aberto, por isso lê aos pedaços.
  // Na quebra aceita também os dois relatórios de perda, como saem do Sysmo: "PERDA IDENTIFICADA POR DIA" (C.O.E., Empresa, Departamento, Categoria e uma linha por dia)
  // e o de inventário (Empresa, Departamento, Categoria e um total por data do inventário, negativo quando falta mercadoria).
  // Os dois podem vir abertos por produto. A identificada por produto e sem o dia só serve para a lista de produtos, e de um mês só.
  async function leArq(file, qb, anda) {
    const u8 = new Uint8Array(await file.arrayBuffer()), dv = new DataView(u8.buffer), td = new TextDecoder();
    let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error("zip");
    const ent = {}; let p = dv.getUint32(e + 16, true);
    for (let i = dv.getUint16(e + 10, true); i > 0; i--) { const nl = dv.getUint16(p + 28, true); ent[td.decode(u8.subarray(p + 46, p + 46 + nl))] = { m: dv.getUint16(p + 10, true), cs: dv.getUint32(p + 20, true), us: dv.getUint32(p + 24, true), off: dv.getUint32(p + 42, true) }; p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true) }
    const fluxo = x => { const o = x.off + 30 + dv.getUint16(x.off + 26, true) + dv.getUint16(x.off + 28, true), b = new Blob([u8.subarray(o, o + x.cs)]).stream(); return (x.m ? b.pipeThrough(new DecompressionStream("deflate-raw")) : b).pipeThrough(new TextDecoderStream()).getReader() };
    const ent1 = document.createElement("textarea"), txt = s => { if (!s.includes("&")) return s; ent1.innerHTML = s; return ent1.value };
    const ss = []; if (ent["xl/sharedStrings.xml"]) { const r = fluxo(ent["xl/sharedStrings.xml"]); let t = ""; for (;;) { const { done, value } = await r.read(); if (done) break; t += value } for (const m of t.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)) ss.push(txt([...(m[1] || "").matchAll(/<t\b[^>]*>([^<]*)<\/t>/g)].map(x => x[1]).join(""))) }
    const aba = Object.keys(ent).filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort()[0]; if (!aba) throw new Error("aba");
    const out = new Map(), at = { emp: "", dep: "", cat: "" }; let total = null, cab = false, lido = 0, resto = "", foraLoja = new Set(), soLinhas = 0;
    let tipo = "", per = null, grupo = false, semDia = false; const pr = new Map(), hoje = today(); // tipo: "id" perda identificada, "ni" não identificada, "" o formato das vendas
    const poe = (dep, cat, dia, v) => { if (at.outro) return; const id = [at.emp, dia, dep, cat].join("|"), o = out.get(id); if (o) o.valor += v; else out.set(id, { loja: at.emp, dep, cat, dia, valor: v }) };
    const dataDe = x => { const m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(x); return m ? m[3] + "-" + m[2] + "-" + m[1] : "" };
    const produto = (cod, nome, mes, v) => { if (at.outro) return; const id = [at.emp, mes, at.dep, at.cat, cod].join("|"), o = pr.get(id); if (o) o.valor += v; else pr.set(id, { loja: at.emp, mes, dep: at.dep, cat: at.cat, cod: String(cod), nome, valor: v }) };
    const linhaQ = (s, n, cod) => { // true quando a linha é de um dos relatórios de perda
      const p = s.find(x => /^per[ií]odo de /i.test(x)); if (p && !per) { const d = p.match(/\d{2}\/\d{2}\/\d{4}/g); if (d?.length === 2) per = d.map(dataDe) }
      const ce = s.find(x => /^c\.o\.e\.\s*:/i.test(x)); if (ce) { at.outro = !/^\D*2600\b/.test(ce); at.emp = at.dep = at.cat = at.dia = ""; return true } // só o 2600 (perda, roubo e deterioração) é quebra (diretoria, 31/12/2026)
      const k = s.find(x => /^(dia|data( do invent[aá]rio)?)\s*:/i.test(x));
      if (k) { const t = /^data do/i.test(k) ? "ni" : "id"; if (tipo && tipo !== t || !dataDe(k)) throw new Error("formato"); tipo = t }
      if (k && tipo === "id" && k === s[0] && n === null) { at.dia = dataDe(k); return true } // o dia como grupo, com os produtos dentro
      const inv = tipo === "ni" && /^\d{2}\/\d{2}\/\d{4}$/.test(s[0] || "");
      if (!k && at.cat && cod !== null && s.length > 1 && (inv || tipo !== "ni" && /^\d+$/.test(s[0]))) { // linha de produto
        if (!per || at.emp && !at.dep) throw new Error("arvore"); const v = n || 0, dia = inv ? dataDe(s[0]) : at.dia;
        if (!inv) { tipo = "id"; soLinhas += v; if (!dia) semDia = true; else if (at.emp) poe(at.dep, at.cat, dia, v) }
        if (at.emp && !(dia >= hoje)) produto(cod, s[s.length - 1], (dia || per[0]).slice(0, 7), inv ? -v : v); return true;
      }
      if (per && n === null && /^\d{2}\/\d{2}\/\d{4}$/.test(s[0] || "")) return true; // a data de emissão, no alto de cada página
      if (k && tipo === "id") { if (at.emp && (!at.dep || !at.cat)) throw new Error("arvore"); soLinhas += n || 0; if (at.emp) poe(at.dep, at.cat, dataDe(k), n || 0); return true } // há dia sem custo: a célula vem vazia
      if (k) { at.dia = dataDe(k); grupo = true; return true }
      const t = s.find(x => /^total /i.test(x)); if (!t || !tipo) return false;
      if (n === null) return true;
      if (/^total geral selecionado/i.test(t)) total = n; else if (/^total geral/i.test(t)) total ??= n;
      else if (/^total da data do invent/i.test(t) && grupo) { grupo = false; soLinhas += n; if (at.emp && (!at.dep || !at.cat)) throw new Error("setor"); if (at.emp) poe(at.dep, at.cat, at.dia, -n) }
      return true;
    };
    const linha = xml => {
      const t = [], ns = []; let n = null, nq = null; const texto = x => { t.push(x); if (/[a-z]{2}/i.test(x)) nq = null }; // nq: o número depois do último texto (o código do produto vem antes do nome)
      for (const m of xml.matchAll(/<c\b([^>]*[^/>])>(?:<f[^>]*>[^<]*<\/f>)?(?:<v>([^<]*)<\/v>|<is>([\s\S]*?)<\/is>)/g)) {
        const ty = /\bt="(\w+)"/.exec(m[1])?.[1];
        if (ty === "s") { if (qb && per && m[2] === "0") continue; texto(ss[+m[2]] || "") } else if (ty === "inlineStr") texto(txt((m[3] || "").replace(/<[^>]+>/g, ""))); else if (ty === "str") texto(txt(m[2] || "")); else if (m[2] !== undefined) { n = nq = +m[2]; ns.push(n) }
      }
      let s = t.map(x => x.trim()).filter(x => x && x !== "-");
      // Nos relatórios de perda o nome do grupo pode não ser o primeiro texto da linha.
      if (qb) { if (linhaQ(s, nq, ns.length ? ns[0] : null)) return; const i = s.findIndex(x => /^(empresa|departamento|categoria)\s*:/i.test(x)); if (i > 0) s = s.slice(i) }
      // Na quebra o título da coluna de valor pode ser outro: a lista começa na primeira Empresa.
      if (!cab) { if (qb ? /^empresa\s*:/i.test(s[0] || "") : s.some(x => /^valor total da sa/i.test(x))) cab = true; if (!qb || !cab) return }
      const k = s[0] || "", val = x => x.slice(x.indexOf(":") + 1).trim();
      if (/^empresa\s*:/i.test(k)) { const c = /F(\d{2})\s*$/.exec(k)?.[1]; at.emp = c && LJ.includes("F" + c) ? "F" + c : ""; if (!at.emp) foraLoja.add(val(k)); at.dep = at.cat = "" }
      else if (/^ano\s*:/i.test(k)) at.dep = at.cat = "";
      else if (/^departamento\s*:/i.test(k)) { at.dep = depKey(val(k)); at.cat = "" }
      else if (/^categoria\s*:/i.test(k)) { at.cat = val(k).replace(/^\d+\s*-?\s*/, "").trim() || "SEM CATEGORIA"; at.dia = "" }
      else if (/^\d{2}\/\d{2}\/\d{4}/.test(k)) {
        if (n === null || !Number.isFinite(n)) throw new Error("valor"); soLinhas += n;
        if (!at.emp) return; if (!at.dep || !at.cat) throw new Error("arvore");
        const dia = k.slice(6, 10) + "-" + k.slice(3, 5) + "-" + k.slice(0, 2); poe(at.dep, at.cat, dia, n);
      } else if (!s.length && n !== null) total = n; // a última linha é o total geral
    };
    const r = fluxo(ent[aba]);
    for (;;) {
      const { done, value } = await r.read(); if (done) break; lido += value.length; resto += value;
      const f = resto.lastIndexOf("</row>"); if (f < 0) continue;
      for (const m of resto.slice(0, f + 6).matchAll(/<row\b[^>]*[^/>]>[\s\S]*?<\/row>/g)) linha(m[0]);
      resto = resto.slice(f + 6); anda(Math.min(99, Math.round(lido / ent[aba].us * 100)));
    }
    if (!cab || !out.size && !pr.size || tipo && !per) throw new Error("formato");
    if (tipo && !pr.size) throw new Error("produto"); // só entram os relatórios que vão até o produto (diretoria, 31/12/2026)
    if (semDia && per[0].slice(0, 7) !== per[1].slice(0, 7)) throw new Error("periodo");
    if (pr.size && per[0].slice(8) !== "01") throw new Error("inicio");
    const cent = x => ({ ...x, valor: Math.round(x.valor * 100) / 100 });
    return { tipo, per, semDia, prod: [...pr.values()].map(cent), rows: [...out.values()].map(cent), total, soma: Math.round(soLinhas * 100) / 100, fora: [...foraLoja] };
  }
  function formArq(qb) {
    if (!isDir()) return; let A = null; const nome = qb ? "quebra" : "vendas";
    dlg.innerHTML = `<form class="f"><h3>Atualizar ${nome}</h3><p class="sub">${qb ? "Envie um de cada vez, como saem do sistema (.xlsx): <b>Perda identificada por dia</b> e o resultado do <b>inventário</b> por departamento e categoria (não identificada). Com os produtos, o app mostra os que mais perderam." : "Use o relatório de vendas por loja, ano, departamento, categoria e dia (.xlsx)."} Pode repetir quando quiser: o dia que mudou é corrigido e nada duplica.</p>
    <label>Arquivo<input type="file" id="vdFile" accept=".xlsx"></label><div id="vdPrev" role="status"></div>
    <div class="fa"><span></span><div class="r"><button type="button" class="btn" data-x>Fechar</button><button class="btn pri" id="vdGo" disabled>Gravar no app</button></div></div></form>`;
    dlg.showModal(); const f = dlg.querySelector("form"), pv = f.querySelector("#vdPrev"), go = f.querySelector("#vdGo"), diz = t => { pv.innerHTML = `<p class="sub">${t}</p>` };
    f.querySelector("[data-x]").onclick = () => dlg.close();
    f.querySelector("#vdFile").onchange = async e => {
      const file = e.target.files[0]; A = null; go.disabled = true; if (!file) return; diz("Lendo o arquivo…");
      try { A = await leArq(file, qb, n => diz(`Lendo o arquivo: ${n}%`)) } catch (x) { diz(x.message === "setor" ? "<b>Falta o departamento e a categoria.</b> Exporte o inventário por empresa, departamento, categoria e data." : x.message === "produto" ? "<b>Este relatório para na categoria.</b> Nada foi gravado. Exporte até a linha de produto." : x.message === "periodo" ? "<b>Este relatório cobre mais de um mês e não traz o dia.</b> Nada foi gravado. Exporte um mês de cada vez, de preferência com o dia." : x.message === "inicio" ? "<b>O período precisa começar no dia 1.</b> Nada foi gravado. Exporte o mês desde o primeiro dia." : `<b>Não consegui ler este arquivo.</b> Confira se é ${qb ? "o de perda identificada por dia ou o do inventário" : "o relatório de vendas por loja, ano, departamento, categoria e dia"}, em .xlsx.`); return }
      if (A.total !== null && Math.abs(A.total - A.soma) > 1) { diz(`<b>A soma dos dias (${esc(R(A.soma))}) não bate com o total do arquivo (${esc(R(A.total))}).</b> Nada foi gravado. Exporte de novo.`); A = null; return }
      if (qb && !A.tipo && A.soma < 0) { A.soma = -A.soma; if (A.total !== null) A.total = -A.total; for (const x of A.rows) x.valor = -x.valor || 0 } // o relatório traz a perda negativa; no app ela é positiva
      try { if (!A.tipo && await trocado(A.rows, qb)) { diz(`<b>Este arquivo parece ser de ${qb ? "vendas" : "quebra"}, não de ${nome}.</b> Os valores não combinam com a venda dos mesmos dias. Nada foi gravado.`); A = null; return } } catch (x) { diz("Não foi possível conferir com as vendas do app. Verifique a internet e escolha o arquivo de novo."); A = null; return }
      const foraQ = r => fora(r.dep, r.cat) || !!A.tipo && !DEPS.some(d => d[0] === r.dep); // na perda aparece setor que não vende, como o uso geral
      const hj = today(); A.desc = {}; let deHoje = 0; A.rows = A.rows.filter(r => { if (r.dia >= hj) { deHoje += r.valor; return false } if (!foraQ(r)) return true; const k = depName(r.dep, r.dep) + ": " + (catK(r.cat) === "sem categoria" ? "sem categoria" : catN(r.cat).toLowerCase()); A.desc[k] = (A.desc[k] || 0) + r.valor; return false }); let some = 0; A.prod = (A.prod || []).filter(r => !foraQ(r));
      if (A.tipo && !A.semDia) try { some = await completaQ(A) } catch (x) { diz(/PGRST202|42883|42P01/.test(x.code || "") ? "<b>Falta preparar o banco.</b> Rode o arquivo quebras.sql no Supabase." : "Não foi possível conferir com a quebra do app. Verifique a internet e escolha o arquivo de novo."); A = null; return }
      const by = {}; for (const r of A.semDia ? A.prod.map(r => ({ ...r, dia: A.per[0] })) : A.rows) { const o = by[r.loja] = by[r.loja] || { v: 0, de: r.dia, ate: r.dia }; o.v += r.valor; if (r.dia < o.de) o.de = r.dia; if (r.dia > o.ate) o.ate = r.dia }
      pv.innerHTML = `${A.tipo ? `<p><b>${A.tipo === "ni" ? "Perda não identificada (inventário)" : "Perda identificada"}${A.semDia ? ", só os produtos" : ""}</b></p>` : ""}<table class="lt"><tbody>${Object.keys(by).sort().map(l => `<tr><td><b>${esc(LJN(l))}</b><div class="sub">${A.semDia ? `${esc(fmt(A.per[0]))} a ${esc(fmt(A.per[1]))}` : `${esc(fmt(by[l].de))} a ${esc(fmt(by[l].ate))}`}</div></td><td class="n">${esc(R(by[l].v))}</td></tr>`).join("")}</tbody></table>${some ? `<p class="sub">${some} valor(es) enviados antes não estão mais neste relatório e serão zerados.</p>` : ""}${A.total !== null ? `<p class="sub">A soma dos dias confere com o total do arquivo.</p>` : ""}${Object.keys(A.desc).length ? `<p class="sub">Desconsideradas e já fora dos valores acima: ${esc(Object.entries(A.desc).map(([k, v]) => k + " (" + R(v) + ")").join("; "))}.</p>` : ""}${A.tipo && Math.abs(deHoje) >= 1 ? `<p class="sub">O dia de hoje (${esc(R(deHoje))}) entra quando você enviar de novo a partir de amanhã.</p>` : ""}${A.semDia ? `<p class="sub">Como não traz o dia, este relatório só atualiza a lista de produtos. A barra continua usando o de perda por dia.</p>` : ""}${A.fora.length ? `<p class="sub">Fora: ${esc(A.fora.join(", "))}.</p>` : ""}`;
      go.disabled = !A.rows.length && !A.prod.length;
    };
    f.addEventListener("submit", async e => {
      e.preventDefault(); if (!A) return; go.disabled = true; const T = A.rows;
      try { for (let i = 0; i < T.length; i += 2000) { diz(`Gravando: ${Math.round(i / T.length * 100)}%. Não feche o app.`); await (qb ? VQ : V).grava(T.slice(i, i + 2000).map(r => A.tipo === "ni" ? { ...r, cat: r.cat + NI } : r)) } }
      catch (x) { diz(x.code === "42501" ? `<b>Só a diretoria grava ${qb ? "a quebra" : "as vendas"}.</b>` : "<b>A gravação parou no meio.</b> Verifique a internet e toque em Gravar de novo: nada duplica."); go.disabled = false; return }
      let semTab = false;
      if (A.prod?.length) try { diz("Gravando os produtos…"); for (const m of new Set(A.prod.map(r => r.mes))) await VQ.gravaProdutos(m, A.tipo, A.prod.filter(r => r.mes === m)); PR = {} }
      catch (x) { if (!/PGRST202|42883|42P01/.test(x.code || "")) { diz("<b>A gravação dos produtos parou no meio.</b> Verifique a internet e toque em Gravar de novo: nada duplica."); go.disabled = false; return } semTab = true }
      if (semTab && A.semDia) { diz("<b>Falta preparar o banco.</b> Rode o arquivo quebras-produtos.sql no Supabase e envie de novo."); return }
      if (A.semDia) { dlg.close(); render(); toast("Produtos gravados"); return }
      diz("Atualizando o realizado das metas…"); if (qb) { Q.h = {}; Q.c = {} } else { L.h = {}; for (const l of LJ) L["c" + l] = false } const n = await (qb ? realizaQ : realiza)(T), G = qb ? A.tipo === "ni" ? "Perda não identificada gravada" : A.tipo ? "Perda identificada gravada" : "Quebra gravada" : "Vendas gravadas", SP = semTab ? ". Para os produtos, falta rodar o quebras-produtos.sql" : "";
      dlg.close(); render(); toast(n < 0 ? G + ", mas o realizado das metas não foi atualizado. Envie o arquivo de novo." : G + (n ? ` e ${n} meta(s) atualizada(s)` : "") + SP);
    });
  }
  // O realizado das metas lançadas por aqui sai do arquivo de vendas. As outras metas (planilha, Power BI) não são tocadas.
  async function realiza(rows) {
    const by = {}; for (const r of rows) (by[r.loja + r.dia.slice(0, 7)] = by[r.loja + r.dia.slice(0, 7)] || []).push([r.dep, r.cat, r.dia, r.valor]);
    const p = [];
    for (const g of Object.values(S.goals)) {
      if (g.status !== "ativa" || g.origem !== "app" || g.tipo !== "faturamento") continue; const d = by[g.loja + g.inicio.slice(0, 7)]; if (!d) continue;
      const x = junta(g, d, depKey(g.setor), catK(g.categoria)); if (Object.keys(x).every(k => (g.real || {})[k] === x[k])) continue; p.push(put("goals", { ...g, real: x }, true));
    }
    const ok = await Promise.all(p); return ok.includes(false) ? -1 : p.length;
  }
  // A venda da loja nos mesmos dias do ano anterior, do dia 1 até "ate": undefined enquanto carrega, null se não deu para ler.
  const AA = {};
  function anoAntes(loja, mes, ate) {
    const y = d => (+d.slice(0, 4) - 1) + d.slice(4), k = loja + ate; if (k in AA) return AA[k]; AA[k] = undefined;
    const fim = y(ate).endsWith("-02-29") ? y(ate).slice(0, 8) + "28" : y(ate);
    V.dias(loja, y(mes + "-01"), fim).then(l => { AA[k] = soma(l.filter(x => !fora(x[0], x[1])).map(x => +x[3] || 0)) }, () => { AA[k] = null }).then(render);
  }
  return { tela, topProdutos, formFolhas, formArq, anoAntes, abre: q => { if (VQ) Q.on = !!q; location.hash = "lancar"; render(); scrollTo(0, 0) }, temTabela: () => !!V && !L.falta };
};
