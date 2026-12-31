// Agenda de visitas às lojas. A visita aparece em Atividades; na loja, abre o checklist de cada setor.
// "visitas": id = <quem visita>~<código>, com loja, setores, dia, hora, rep ("", semanal, quinzenal ou mensal), aviso (a loja vê ou é surpresa),
// fora (dias tirados da repetição), ate (último dia da repetição) e fim ({dia: quando terminou}).
// O checklist feito na visita guarda visitaId e visitaDia. As mesmas regras estão em supabase/visitas.sql: mude nos dois.
window.visitasUI = ({ S, esc, render, toast, put, del, uid, me, eu, acc, today, addDays, pd, iso, pad, okDate, wkEnd, nrm, cap, dayName, dm, quando, depKey, LJN, corLoja, lojas, setores, pName, openForm, actions, opt, CK, ckTem, ckRascunho, ckComeca, ckFazer, ckVer, ckCor, pctBR, ligado }) => {
  const REP = [["", "Não"], ["semanal", "Toda semana"], ["quinzenal", "A cada 15 dias"], ["mensal", "Todo mês"]], REPN = Object.fromEntries(REP);
  const V = { id: "", dia: "" }; // a visita aberta na tela
  const naRede = l => !l || l === "Rede";
  const donoDe = v => v.id.split("~")[0];

  /* quem visita: diretoria, gerente geral, compradores, coordenador da rede, gerentes (o da loja, só nas outras lojas) e, pelo título na ficha, prevenção de perdas e compras */
  const visita = p => !!p && (["diretor", "gerente_geral", "comprador", "gerente"].includes(p.role) || (p.role === "coordenador" && naRede(p.loja)) || /^gerente.*(prevenc|compra)/.test(nrm(p.titulo)));
  const daLoja = p => p?.role === "gerente" && !naRede(p.loja);
  const lojasDe = p => lojas().filter(l => !(daLoja(p) && l === p.loja));
  const pode = () => ligado() && !!me() && me() === eu() && visita(S.people[me()]);

  /* dias da visita */
  function* serie(v, inteira) {
    if (!v.rep) { yield v.dia; return }
    const a = pd(v.dia);
    for (let n = 0; n < 600; n++) {
      let d;
      if (v.rep === "mensal") { // o mesmo dia do mês; no mês mais curto, o último dia; se cair no domingo, segunda
        const m = new Date(a.getFullYear(), a.getMonth() + n, 1), z = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
        m.setDate(Math.min(a.getDate(), z)); d = iso(m); if (n && !m.getDay()) d = addDays(d, 1);
      } else d = addDays(v.dia, n * (v.rep === "quinzenal" ? 14 : 7));
      if (!inteira && v.ate && d > v.ate) return;
      if (inteira || !(v.fora || []).includes(d)) yield d;
    }
  }
  const temDia = (v, d) => { for (const x of serie(v)) { if (x === d) return true; if (x > d) return false } return false };
  const feitos = (v, d) => Object.values(S.checklists).filter(c => c.visitaId === v.id && c.visitaDia === d);
  const doSetor = (v, d, s) => feitos(v, d).filter(c => c.setor === s).sort((a, b) => String(b.feitoEm).localeCompare(String(a.feitoEm)))[0];
  const feita = (v, d) => !!v.fim?.[d] || v.setores.every(s => doSetor(v, d, s));
  const temAlgo = (v, d) => feita(v, d) || feitos(v, d).length > 0;

  // As visitas que entram na lista de uma pessoa: as que ela faz e, para quem está vendo, as avisadas na loja ou no setor dela.
  function visitasDe(pid) {
    const a = acc();
    return Object.values(S.visitas).filter(v => v.loja && okDate(v.dia) && Array.isArray(v.setores)).map(v => ({ v, minha: donoDe(v) === pid }))
      .filter(({ v, minha }) => minha || (pid === me() && v.aviso && v.loja === a.loja && (a.nivel === "gerente" || (a.nivel === "setor" && !!a.setor && v.setores.some(s => depKey(s) === a.setor)))));
  }
  const nomeDe = v => S.people[donoDe(v)]?.name || v.quemNome || "Colega";
  function linhaDe(v, dia, minha) {
    const done = feita(v, dia), quem = minha ? "" : nomeDe(v);
    return { k: "vi", kd: "dia", id: v.id, due: dia, hora: v.hora || "", done, inf: !minha, surpresa: !v.aviso, nota: [], v,
      txt: `Visita ${LJN(v.loja)}${quem ? " de " + quem : ""}: ${v.setores.join(", ")}`, row: m => row(v, dia, minha, done, m) };
  }
  // Na que se repete, a que não foi feita sai da lista quando chega o dia da seguinte.
  const passou = (v, dia) => { if (v.rep) for (const d of serie(v, true)) if (d > dia) return d <= today(); return false };
  // Os dias mostrados: a última que ficou para trás, as desta semana e só a próxima depois dela.
  function itens(pid) {
    const td = today(), we = wkEnd(), out = [];
    for (const { v, minha } of visitasDe(pid)) {
      let tras = "";
      for (const d of serie(v)) {
        if (d < td) { tras = d; continue }
        out.push(linhaDe(v, d, minha));
        if (d > we) break;
      }
      if (tras && minha && !feita(v, tras) && !passou(v, tras)) out.push(linhaDe(v, tras, minha));
    }
    return out;
  }
  const doDia = (pid, d) => visitasDe(pid).filter(({ v }) => temDia(v, d)).map(({ v, minha }) => linhaDe(v, d, minha));

  /* telas */
  const selo = l => { const [f, t] = corLoja(l); return `<span class="lj" style="background:${f};color:${t}">${esc(LJN(l))}</span>` };
  function row(v, dia, minha, done, modo) {
    const meu = minha && donoDe(v) === me() && me() === eu(), k = `${esc(v.id)}|${dia}`, late = dia < today() && !done;
    const nota = [v.setores.map(esc).join(", "), minha && (v.aviso ? "loja avisada" : "surpresa"), minha && v.rep && REPN[v.rep].toLowerCase()].filter(Boolean).join(" · ");
    return `<div class="trow vi ${late ? "late" : ""} ${done ? "ok" : ""}" ${meu ? `data-vi="${k}" role="button" tabindex="0"` : ""}><span class="td">${quando({ due: dia, hora: v.hora }, modo)}</span>
    <span class="tx"><b>Visita</b> ${selo(v.loja)}${minha ? "" : ` de ${esc(nomeDe(v))}`}<small>${nota}</small></span>
    ${done ? `<span class="sub">✓ Feita</span>` : meu && dia <= today() ? `<button type="button" class="btn sm pri" data-vi="${k}">${temAlgo(v, dia) ? "Continuar" : "Começar"}</button>` : `<span></span>`}</div>`;
  }
  const aberta = () => { const v = V.id && S.visitas[V.id]; return pode() && v && donoDe(v) === me() ? v : null };
  function tela() {
    const v = aberta(), dia = V.dia, d = ckRascunho();
    if (CK.fazer && d) return ckFazer(d); CK.fazer = false;
    if (CK.ver && S.checklists[CK.ver]) return ckVer(S.checklists[CK.ver], "Visita"); CK.ver = "";
    const done = feita(v, dia), cedo = dia > today(), faltam = v.setores.filter(s => !doSetor(v, dia, s));
    const linha = s => {
      const c = doSetor(v, dia, s), and = d && d.visitaId === v.id && d.visitaDia === dia && d.setor === s;
      if (c) return `<button type="button" class="ckl" data-ckver="${esc(c.id)}"><b>${esc(s)}</b><b class="flag ${ckCor(c.pct)}">${pctBR(c.pct)}</b><span class="meter ${ckCor(c.pct)}"><i style="width:${c.pct}%"></i></span><small>${c.acertos} de ${c.conferidos} pontos${c.rascunho ? " · rascunho" : ""}</small></button>`;
      return `<div class="person"><div><b>${esc(s)}</b><div class="meta"><span>${!ckTem(s) ? "este setor ainda não tem pontos no Checklist" : and ? `${d.itens.filter(i => i.r).length} de ${d.itens.length} pontos marcados` : "checklist ainda não feito"}</span></div></div>
      <div class="st">${and ? `<button type="button" class="btn sm pri" data-ckcont>Continuar</button>` : ckTem(s) && !cedo && !done ? `<button type="button" class="btn sm pri" data-vick="${esc(s)}" ${d ? "disabled" : ""}>Começar</button>` : ""}</div></div>`;
    };
    const outro = d && !(d.visitaId === v.id && d.visitaDia === dia);
    return `<button class="back" data-vivolta>← Atividades</button>
    <div class="hd vih"><p class="hello">Visita ${selo(v.loja)}</p>${temAlgo(v, dia) ? "" : `<button type="button" class="btn sm" data-vimuda>Mudar ou excluir</button>`}</div>
    <p class="sub">${esc(cap(dayName(dia)))}, ${dm(dia)}${v.hora ? " às " + esc(v.hora) : ""} · ${v.aviso ? "loja avisada" : "surpresa, a loja não vê"}${v.rep ? " · " + REPN[v.rep].toLowerCase() : ""}</p>
    ${outro ? `<div class="warnbox dtop"><span>Há outro checklist em andamento: <b>${esc(d.setor)} · ${esc(LJN(d.loja))}</b>. Termine ou descarte antes de começar outro.</span><button type="button" class="btn sm" data-ckcont>Abrir</button></div>` : ""}
    <section class="grp"><h2><span>Checklist do setor</span><span>${v.setores.length - faltam.length} de ${v.setores.length}</span></h2>${v.setores.map(linha).join("")}</section>
    ${done ? `<div class="okbox">Visita feita ✓</div>` : cedo ? `<p class="sub">O checklist abre no dia da visita.</p>` : `<button type="button" class="btn pri vifim" data-vifim>Terminar visita</button>`}`;
  }

  // Marcar (sem id) ou mudar uma visita. Na que se repete, muda só o dia aberto ou ele e os próximos.
  function form(v, dia) {
    const p = S.people[me()], L = lojasDe(p), x = v ? { ...v, dia } : { loja: "", setores: [], dia: today(), hora: "09:00", rep: "", aviso: true };
    const ch = (nome, val, txt, on, tipo = "radio", est = "") => `<label class="op" ${est}><input type="${tipo}" name="${nome}" value="${esc(val)}" ${on ? "checked" : ""}><span>${txt}</span></label>`;
    const sets = loja => loja ? setores(loja).filter(s => s !== "Gerência").map(s => ch("part", s, esc(s) + (ckTem(s) ? "" : " <small>sem pontos</small>"), x.setores.includes(s), "checkbox")).join("") : `<p class="sub">Escolha a loja primeiro.</p>`;
    const serieToda = v && v.rep;
    const ler = () => document.querySelector("#dlg form [name=esc]")?.value || "tudo";
    // Tira da repetição o dia aberto, ou ele e os próximos.
    const corta = so => so ? put("visitas", { ...v, fora: [...(v.fora || []), dia] }) : dia === v.dia ? del("visitas", v.id) : put("visitas", { ...v, ate: addDays(dia, -1) });
    openForm(`<form class="f vif"><h3>${v ? "Mudar visita" : "Marcar visita"}</h3>
    ${serieToda ? `<label>Mudar ou excluir<select name="esc">${opt("so", "Só esta visita", "so")}${opt("prox", "Esta e as próximas", "so")}</select></label>` : ""}
    <fieldset><legend>Loja</legend><div class="ops">${L.map(l => ch("vloja", l, esc(LJN(l)), x.loja === l, "radio", `style="--c:${corLoja(l)[0]};--t:${corLoja(l)[1]}"`)).join("")}</div></fieldset>
    <fieldset><legend>Setores</legend><div class="ops" id="viSet">${sets(x.loja)}</div></fieldset>
    <div class="two"><label>Dia<input type="date" name="dia" required min="${today()}" value="${esc(x.dia < today() ? today() : x.dia)}"></label><label>Hora<input type="time" name="hora" required value="${esc(x.hora || "")}"></label></div>
    <fieldset id="viRep" ${serieToda ? "hidden" : ""}><legend>Repetir</legend><div class="ops">${REP.map(([k, n]) => ch("rep", k, n, (x.rep || "") === k)).join("")}</div></fieldset>
    <fieldset><legend>Avisar a loja?</legend><div class="ops">${ch("aviso", "1", "Sim, avisar", x.aviso)}${ch("aviso", "", "Não, é surpresa", !x.aviso)}</div></fieldset>
    <p class="sub">Avisada: o gerente e os líderes dos setores veem a visita em Atividades. Surpresa: só você, seus chefes e a diretoria.</p>${actions(!!v)}</form>`,
    d => {
      if (!L.includes(d.vloja)) { toast("Escolha a loja."); return false }
      if (!d._parts.length) { toast("Escolha pelo menos um setor."); return false }
      if (!okDate(d.dia) || d.dia < today()) { toast("Escolha hoje ou um dia à frente."); return false }
      const n = { quemNome: p.name || "", loja: d.vloja, setores: d._parts, dia: d.dia, hora: d.hora || "", rep: REPN[d.rep] ? d.rep : "", aviso: !!d.aviso }, so = serieToda && d.esc === "so";
      if (so) n.rep = "";
      if (v && !so && (!serieToda || dia === v.dia)) put("visitas", { ...n, id: v.id, criadaEm: v.criadaEm || "" });
      else { put("visitas", { ...n, id: me() + "~" + uid(), criadaEm: new Date().toISOString() }); if (v) corta(so) }
      V.id = ""; toast(v ? "Visita mudada" : n.aviso ? "Visita marcada. A loja já vê em Atividades." : "Visita surpresa marcada."); render();
    },
    () => { const so = ler() === "so"; if (!serieToda) del("visitas", v.id); else corta(so); V.id = ""; toast(serieToda && !so ? "Visitas excluídas daqui para a frente" : "Visita excluída"); render() });
    const f = document.querySelector("#dlg form");
    f.addEventListener("change", e => {
      if (e.target.name === "vloja") { x.setores = [...f.querySelectorAll("[name=part]:checked")].map(i => i.value); f.querySelector("#viSet").innerHTML = sets(e.target.value) }
      if (e.target.name === "esc") f.querySelector("#viRep").hidden = e.target.value === "so";
    });
  }

  document.addEventListener("click", e => {
    const b = e.target.closest("#main [data-vi],#main [data-vivolta],#main [data-vimuda],#main [data-vick],#main [data-vifim],#main #viNova"); if (!b) return; const d = b.dataset, v = aberta();
    if (b.id === "viNova") { form(); return }
    if (d.vi) { [V.id, V.dia] = d.vi.split("|"); CK.fazer = false; CK.ver = ""; location.hash = "tarefas"; render(); scrollTo(0, 0); return }
    if (d.vivolta !== undefined) { V.id = ""; render(); scrollTo(0, 0); return }
    if (!v) return;
    if (d.vimuda !== undefined) form(v, V.dia);
    // O gerente disputa o ranking com a loja que visita: o checklist dele aparece, mas não entra na nota.
    else if (d.vick) ckComeca(v.loja, d.vick, { visitaId: v.id, visitaDia: V.dia, ...(daLoja(S.people[me()]) ? { semNota: true } : {}) });
    else {
      const f = v.setores.filter(s => !doSetor(v, V.dia, s));
      if (f.length && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = `Falta ${f.join(", ")}. Terminar assim mesmo?`; return }
      put("visitas", { ...v, fim: { ...v.fim, [V.dia]: new Date().toISOString() } }); V.id = ""; render(); scrollTo(0, 0); toast("Visita terminada");
    }
  });
  document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches?.("#main .trow[data-vi]")) e.target.click() });

  const botao = () => pode() ? `<button type="button" class="btn sm" id="viNova">+ Visita</button>` : "";
  return { itens, doDia, aberta, tela, botao };
};
