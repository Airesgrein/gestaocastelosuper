// Minha liderança: autoavaliação nas 10 CCs e semáforo dos 21 princípios, respondido pela equipe em responder.html.
// Os textos vêm do material "ERE: 10 CCs e 21 Princípios de Liderança". As regras de quem vê o quê estão em supabase/lideranca.sql.
// [nome, aprendizado, frase que a pessoa responde de 1 (nunca) a 5 (sempre)]
const LID_CC = [
  ["Busca de oportunidades e iniciativa", "Não basta enxergar uma oportunidade. É necessário tomar a iniciativa de aproveitá-la.", "Quando vejo uma chance de melhorar o setor ou vender mais, eu ajo antes que alguém me peça."],
  ["Persistência", "Permanecer firme no objetivo, mas ser flexível na maneira de alcançá-lo. Persistência não é insistir no erro.", "Quando algo não dá certo, eu mudo o jeito de fazer, mas não desisto do objetivo."],
  ["Comprometimento", "Assumir responsabilidade pela entrega do resultado, e não somente pela realização da tarefa.", "Eu respondo pelo resultado que combinei e faço um esforço a mais quando é preciso."],
  ["Exigência de qualidade e eficiência", "Melhorar continuamente aquilo que já fazemos, equilibrando qualidade, custo e tempo.", "Eu procuro fazer melhor, mais rápido ou com menor custo aquilo que o setor já faz."],
  ["Correr riscos calculados", "Não deixar de agir por medo, nem agir de maneira irresponsável. Tomar decisões conscientes das possíveis consequências.", "Antes de decidir, eu comparo as opções e penso no que pode dar errado."],
  ["Estabelecimento de metas", "Saber exatamente o que se deseja alcançar, quanto se deseja alcançar e até quando.", "Eu sei quanto o setor precisa vender e até quando."],
  ["Busca de informações", "Substituir o achismo por informações, fatos e dados que permitam tomar melhores decisões.", "Eu decido com números e fatos, e pergunto a quem sabe quando não sei."],
  ["Planejamento e monitoramento", "Definir o caminho, executar, comparar o planejado com o realizado e corrigir os desvios continuamente.", "Eu planejo a semana, comparo o planejado com o que aconteceu e corrijo o que saiu do caminho."],
  ["Persuasão e rede de contatos", "Não precisamos alcançar todos os resultados sozinhos. Bons relacionamentos potencializam nossas capacidades.", "Eu consigo o apoio de outras pessoas e setores para chegar ao resultado."],
  ["Independência e autoconfiança", "Confiar na própria capacidade, assumir responsabilidades e agir sem depender constantemente da aprovação dos outros.", "Eu tomo as decisões que são minhas, sem esperar que o chefe resolva por mim."],
];
const LID_PR = [
  ["Não critique, não condene, não se queixe", "Corrija o comportamento sem desvalorizar a pessoa. Procure compreender o que a levou a agir daquela maneira.", "Quando eu erro, meu líder me corrige sem me diminuir."],
  ["Aprecie honesta e sinceramente", "O reconhecimento precisa ser sincero, específico e fundamentado em comportamentos reais.", "Meu líder reconhece o que eu faço bem e diz exatamente o que foi."],
  ["Desperte um forte desejo na outra pessoa", "Compreenda o que motiva cada pessoa e conecte seus interesses aos objetivos da empresa.", "Meu líder me mostra o que eu ganho quando o trabalho sai bem feito."],
  ["Torne-se verdadeiramente interessado na outra pessoa", "Demonstre interesse genuíno pelos objetivos, pelas dificuldades e pelo desenvolvimento das pessoas.", "Meu líder se interessa por mim e pelo que eu quero alcançar."],
  ["Sorria", "A expressão, a postura e a maneira como o líder chega influenciam diretamente o comportamento da equipe.", "Meu líder chega com boa disposição e recebe bem a equipe."],
  ["Lembre-se do nome da pessoa", "Chamar as pessoas pelo nome demonstra atenção, respeito e valorização.", "Meu líder me chama pelo nome."],
  ["Seja um bom ouvinte", "Escute com atenção, sem interromper e sem formular julgamentos antecipados.", "Meu líder me escuta até o fim, sem me interromper."],
  ["Fale de coisas que interessem à outra pessoa", "Adapte sua comunicação aos interesses, necessidades e objetivos de quem está ouvindo.", "Meu líder explica as coisas de um jeito que faz sentido para mim."],
  ["Deixe a outra pessoa falar boa parte da conversa", "Dê espaço para que o liderado exponha suas ideias, dificuldades e percepções.", "Nas conversas, meu líder me dá espaço para falar das minhas ideias e dificuldades."],
  ["Reconheça quando estiver errado", "Fale sobre os seus erros antes de apontar os dos outros. Isso reduz a resistência e fortalece a confiança.", "Quando meu líder erra, ele reconhece."],
  ["Dramatize suas ideias", "Use exemplos, histórias, números, comparações e demonstrações práticas para facilitar a compreensão.", "Meu líder usa exemplos ou mostra na prática o que precisa ser feito."],
  ["Deixe que a outra pessoa sinta que a ideia é dela", "Conduza o raciocínio por meio de perguntas, permitindo que a própria pessoa encontre soluções.", "Meu líder aproveita as ideias da equipe."],
  ["Evite a discussão e respeite a opinião dos outros", "O objetivo do líder não é provar que está certo, mas conduzir as pessoas à melhor solução.", "Meu líder respeita quem pensa diferente dele e não transforma isso em briga."],
  ["Apele para os mais nobres motivos", "Conecte suas orientações a motivos maiores, como a satisfação do cliente e o crescimento profissional.", "Meu líder explica por que o trabalho é importante para o cliente e para a equipe."],
  ["Comece de maneira amigável", "Inicie conversas, especialmente as mais difíceis, com respeito, tranquilidade e cordialidade.", "Mesmo em conversa difícil, meu líder começa com calma e respeito."],
  ["Faça perguntas em vez de dar ordens diretas", "Em vez de entregar todas as respostas, estimule o raciocínio, a consciência e a responsabilidade.", "Meu líder pergunta o que eu acho antes de dizer o que fazer."],
  ["Chame a atenção para os erros de maneira indireta", "Quando uma correção direta for necessária, faça com clareza e respeito, preferencialmente em particular.", "Quando precisa me corrigir, meu líder fala comigo em particular."],
  ["Elogie todo progresso, mesmo o menor", "O reconhecimento dos pequenos avanços fortalece a autoconfiança e estimula os comportamentos corretos.", "Meu líder percebe quando eu melhoro, mesmo que seja pouco."],
  ["Proporcione à outra pessoa uma boa reputação", "As pessoas tendem a se esforçar para corresponder à confiança que recebem.", "Meu líder mostra que confia em mim."],
  ["Lance um desafio", "Estimule as pessoas com desafios claros, mensuráveis e alcançáveis.", "Meu líder me dá desafios que me fazem crescer."],
  ["Celebre o êxito", "Reconheça não apenas os resultados, mas também os comportamentos que permitiram alcançá-los.", "Quando a equipe consegue um bom resultado, meu líder comemora com a gente."],
];
const lidTri = p => { const [a, t] = String(p).split("-T"); return ["", "janeiro a março", "abril a junho", "julho a setembro", "outubro a dezembro"][+t] + " de " + a };

// O app chama com o que a tela usa dele; responder.html só aproveita os textos acima.
window.lidUI = ({ B, S, esc, render, toast, dlg, dOpen, isSelf }) => {
  const NOME = { r: "Vermelho", y: "Amarelo", g: "Verde" }, L = { d: null, team: [], notas: null, open: "", busy: false };
  const corNota = n => n >= 4 ? "g" : n >= 3 ? "y" : "r";
  const conta = c => ["r", "y", "g"].map(k => `<span class="ldc ${k}" title="${NOME[k]}">${c.filter(x => x === k).length}<span class="vh"> em ${NOME[k].toLowerCase()}</span></span>`).join("");
  const minha = () => !!L.d?.lider && isSelf();
  const pessoas = n => n === 1 ? "1 pessoa respondeu" : n + " pessoas responderam";
  const fNome = f => (f[0] === "c" ? LID_CC : LID_PR)[+f.slice(1) - 1]?.[0] || "";

  // Sem o lideranca.sql no banco, a função não existe, L.d fica vazio e nada aparece.
  async function load() {
    try { const [d, t] = await Promise.all([B.lid("lid_meu"), B.lid("lid_equipe")]); L.d = d; L.team = t || []; render() } catch (e) {}
  }
  const link = () => new URL("responder.html#" + L.d.token, location.href).href;

  const linha = (k, x, cor, extra = "") => {
    const on = L.open === k, foco = L.d.foco === k;
    return `<div class="ldi ${cor}"><button type="button" data-lid="abre" data-k="${k}" aria-expanded="${on}"><span>${esc(x[0])}${foco ? ` <em>trabalhando</em>` : ""}</span><b>${extra || `<span class="vh">${NOME[cor]}</span>`} ${on ? "▴" : "▾"}</b></button>
    ${on ? `<div class="ldx"><p>${esc(x[1])}</p><button type="button" class="btn sm" data-lid="foco" data-k="${foco ? "" : k}">${foco ? "Parar de trabalhar este ponto" : "Quero trabalhar este ponto"}</button></div>` : ""}</div>`;
  };
  // Primeiro o vermelho, depois o amarelo e o verde; dentro da cor, a ordem do material.
  const GRUPO = { r: "Precisa melhorar", y: "Dar atenção", g: "Está bom" };
  const lista = (cores, f) => `<div class="ldt">${["r", "y", "g"].map(k => `<div class="${k}"><b>${cores.filter(c => c === k).length}</b>${NOME[k]}</div>`).join("")}</div>`
    + ["r", "y", "g"].map(k => { const l = cores.map((c, i) => c === k ? f(i, c) : "").join(""); return l && `<h3 class="ldg ${k}">${GRUPO[k]}</h3>${l}` }).join("");

  function vAuto() {
    const a = L.d.auto;
    if (!L.notas) return a ? lista(a.map(corNota), (i, c) => linha("c" + (i + 1), LID_CC[i], c, a[i] + " de 5")) + `<button type="button" class="linkbtn" data-lid="refaz">Refazer</button>`
      : `<p class="sub">São 10 frases sobre você. Só você vê o resultado.</p><button type="button" class="btn pri" data-lid="refaz" style="margin-top:10px">Fazer minha autoavaliação</button>`;
    return `<p class="sub">Pense nas últimas semanas. 1 é nunca, 5 é sempre. Só você vê.</p>` + LID_CC.map((x, i) => `<div class="ldq"><p>${i + 1}. ${esc(x[2])}</p><div class="hum" role="group" aria-label="${esc(x[0])}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-lid="nota" data-i="${i}" data-n="${n}" aria-pressed="${L.notas[i] === n}">${n}</button>`).join("")}</div></div>`).join("")
      + `<div class="acts"><button type="button" class="btn pri" data-lid="salva" ${L.busy ? "disabled" : ""}>Salvar</button><button type="button" class="btn" data-lid="cancela">Cancelar</button></div>`;
  }
  const vLid = () => {
    if (!L.d?.lider && !L.team.length) return `<p class="hello">Minha liderança</p><p class="empty">Nada para mostrar aqui.</p>`;
    if (!isSelf()) return `<p class="hello">Minha liderança</p><p class="empty">Só a própria pessoa vê esta tela.</p>`;
    const d = L.d;
    return `<p class="hello">Minha liderança</p>${minha() ? `<p class="sub">${esc(lidTri(d.periodo))}. Recomeça a cada 3 meses.</p><div class="cols">
    <section class="blk"><div class="dbh"><h2>O que a equipe percebe</h2><span class="sub">${d.n ? pessoas(d.n) : ""}</span></div>
      ${d.cores ? lista(d.cores, (i, c) => linha("p" + (i + 1), LID_PR[i], c)) : `<p class="sub">A equipe responde 21 frases, sem se identificar. O semáforo aparece na primeira resposta.</p>`}
      <button type="button" class="btn ${d.cores ? "" : "pri"}" data-lid="qr" style="margin-top:10px">Mostrar o QR code para a equipe</button>
      ${d.coresAntes ? `<p class="sub">Em ${esc(lidTri(d.antes))}: ${conta(d.coresAntes)}</p>` : ""}</section>
    <section class="blk"><div class="dbh"><h2>Minha autoavaliação</h2><span class="sub">10 CCs</span></div>${vAuto()}</section></div>` : ""}
    ${L.team.length ? `<section class="blk"><div class="dbh"><h2>Líderes que acompanho</h2></div>${L.team.map(t => { const p = S.people[t.id]; return p ? `<details class="fd" data-dk="lid|${esc(t.id)}" ${dOpen("lid|" + t.id, false) ? "open" : ""}><summary><b>${esc(p.name)}</b><span class="sub">${t.cores ? conta(t.cores) : "sem respostas"}</span></summary>${t.cores ? `<p class="sub">${pessoas(t.n)}</p>` + lista(t.cores, (i, c) => `<div class="ldi ${c}"><p><span>${esc(LID_PR[i][0])}</span><b class="vh">${NOME[c]}</b></p></div>`) : `<p class="sub">A equipe ainda não respondeu neste trimestre.</p>`}</details>` : "" }).join("")}</section>` : ""}
    <details class="howto"><summary>Como funciona</summary><ul><li>A equipe dá notas de 1 a 5. A cor é a média: verde de 4 para cima, amarelo de 3 até menos de 4, vermelho abaixo de 3.</li><li>Veem o semáforo o próprio líder, o chefe direto dele e a diretoria. As notas e quem respondeu, ninguém vê.</li><li>A autoavaliação e o ponto escolhido, só o próprio líder vê.</li><li>Nada disso conta na nota nem no ranking. O líder decide o que trabalhar.</li></ul></details>`;
  };
  // Uma linha só no Meu dia.
  const vLidHome = () => {
    if (!isSelf() || (!L.d?.lider && !L.team.length)) return "";
    const d = L.d;
    return `<a class="ldh" href="#lideranca"><b>Minha liderança</b><span>${d?.cores ? conta(d.cores) : d?.lider && !d.auto ? "fazer autoavaliação" : "abrir"} ›</span>${d?.foco ? `<small>Trabalhando: ${esc(fNome(d.foco))}</small>` : ""}</a>`;
  };

  let qrLib = null;
  const qrLoad = () => qrLib || (qrLib = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "js/vendor/qrcode.js"; s.onload = () => ok(window.qrcode); s.onerror = () => { qrLib = null; s.remove(); no(new Error("qr")) }; document.head.append(s) }));
  async function qr() {
    let svg = ""; const u = link();
    try { const q = (await qrLoad())(0, "M"); q.addData(u); q.make(); svg = q.createSvgTag({ cellSize: 6, margin: 24, scalable: true }) } catch (e) {}
    dlg.innerHTML = `<div class="f"><h3>Pedir a resposta da equipe</h3><p class="sub">Cada pessoa aponta a câmera do próprio celular. Não precisa de cadastro nem de senha.</p>${svg ? `<div class="ldqr">${svg}</div>` : `<p class="sub">Não foi possível desenhar o QR code. Use o link.</p>`}
    <div class="fa"><button type="button" class="btn" data-cp>Copiar o link</button><div class="r"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent("Responda sobre a minha liderança. São 21 frases, sem se identificar: " + u)}">WhatsApp</a><button type="button" class="btn pri" data-x>Fechar</button></div></div></div>`;
    dlg.showModal(); dlg.querySelector("[data-x]").onclick = () => { dlg.close(); load() };
    dlg.querySelector("[data-cp]").onclick = async () => { try { await navigator.clipboard.writeText(u); toast("Link copiado.") } catch (e) { toast("Não foi possível copiar. Use o WhatsApp.") } };
  }
  const falhou = () => toast(navigator.onLine ? "Não foi possível salvar. Tente de novo." : "Sem internet: não foi salvo.");
  async function salva() {
    const f = L.notas.findIndex(n => !n); if (f >= 0) { toast("Falta responder a frase " + (f + 1) + "."); return }
    L.busy = true; render();
    try { if (!await B.lid("lid_salvar_auto", { p_notas: L.notas })) throw 0; L.d.auto = L.notas; L.notas = null; toast("Autoavaliação salva.") } catch (e) { falhou() }
    L.busy = false; render();
  }
  async function foco(k) { const o = L.d.foco; L.d.foco = k || null; render(); try { if (!await B.lid("lid_escolher", { p_foco: k })) throw 0 } catch (e) { L.d.foco = o; render(); falhou() } }

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-lid]"); if (!b || !L.d) return; const { lid, k, i, n } = b.dataset;
    if (lid === "abre") { L.open = L.open === k ? "" : k; render() }
    else if (lid === "refaz") { L.notas = L.d.auto ? [...L.d.auto] : Array(10).fill(0); render() }
    else if (lid === "nota") { L.notas[i] = +n; render() }
    else if (lid === "cancela") { L.notas = null; render() }
    else if (lid === "salva") salva(); else if (lid === "foco") foco(k); else if (lid === "qr") qr();
  });
  addEventListener("hashchange", () => { if (location.hash === "#lideranca") load() });
  return { vLid, vLidHome, lidLoad: load };
};
