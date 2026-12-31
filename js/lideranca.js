// Minha liderança: autoavaliação nas 10 CCs e semáforo dos 21 princípios, respondido pela equipe em responder.html.
// Os textos vêm do material "ERE: 10 CCs e 21 Princípios de Liderança". As regras de quem vê o quê estão em supabase/lideranca.sql.
// LID_CC: [nome, aprendizado, as 5 frases da autoavaliação]. As 3 primeiras frases de cada CC são os comportamentos do material; as outras 2, exemplos do dia a dia.
// LID_PR: [nome, aprendizado, frase que o liderado responde]. Tudo de 1 (nunca) a 5 (sempre).
// A ordem das frases é a ordem das notas no banco: para mudar uma frase, troque o texto no mesmo lugar.
const LID_CC = [
  ["Busca de oportunidades e iniciativa", "Não basta enxergar uma oportunidade. É necessário tomar a iniciativa de aproveitá-la.", [
    "Quando vejo algo que precisa ser feito, eu faço antes que alguém me peça.",
    "Procuro no dia a dia chances de vender mais ou de atender melhor o cliente.",
    "Quando aparece uma oportunidade, eu busco o que falta para aproveitar: pessoas, material ou conhecimento.",
    "Levo ideias de melhoria para o meu chefe ou para a equipe.",
    "Quando vejo um problema fora da minha função, eu ajudo a resolver ou aviso quem resolve."]],
  ["Persistência", "Permanecer firme no objetivo, mas ser flexível na maneira de alcançá-lo. Persistência não é insistir no erro.", [
    "Quando aparece uma dificuldade grande, eu continuo buscando uma solução.",
    "Quando um jeito não funciona, eu tento outro.",
    "Faço o esforço que depende de mim, sem ficar esperando pelos outros.",
    "Termino o que comecei, mesmo quando fica difícil ou repetitivo.",
    "Depois de um resultado ruim, volto no dia seguinte com disposição para tentar de novo."]],
  ["Comprometimento", "Assumir responsabilidade pela entrega do resultado, e não somente pela realização da tarefa.", [
    "Faço um esforço a mais quando é preciso para cumprir o que combinei.",
    "Ajudo os colegas a terminar o trabalho quando o resultado depende disso.",
    "Trato o cliente pensando em fazer ele voltar, e não só em resolver a venda de hoje.",
    "Quando algo que é minha responsabilidade dá errado, eu assumo e corrijo, sem dar desculpas.",
    "Se percebo que não vou cumprir um prazo, aviso antes e combino uma saída."]],
  ["Exigência de qualidade e eficiência", "Melhorar continuamente aquilo que já fazemos, equilibrando qualidade, custo e tempo.", [
    "Procuro um jeito de fazer melhor, mais rápido ou com menor custo.",
    "Entrego o trabalho no padrão combinado, sem precisar que alguém mande refazer.",
    "Uso listas, rotinas ou procedimentos para garantir a qualidade e o prazo.",
    "Confiro o meu trabalho antes de dizer que está pronto.",
    "Cuido para evitar perda, desperdício e quebra."]],
  ["Correr riscos calculados", "Não deixar de agir por medo, nem agir de maneira irresponsável. Tomar decisões conscientes das possíveis consequências.", [
    "Antes de uma decisão importante, comparo as opções e penso no que pode dar errado.",
    "Quando decido algo com risco, já deixo pronto o que fazer se não der certo.",
    "Aceito desafios novos, mesmo sem ter certeza de que vou acertar de primeira.",
    "Testo uma ideia em tamanho pequeno antes de fazer em tudo.",
    "Não deixo de agir por medo de errar."]],
  ["Estabelecimento de metas", "Saber exatamente o que se deseja alcançar, quanto se deseja alcançar e até quando.", [
    "Tenho metas que me desafiam e que são importantes para mim.",
    "Sei dizer com clareza onde quero estar daqui a um ano ou mais.",
    "Tenho metas de curto prazo com número e data.",
    "Sei qual é a meta do meu setor neste mês e quanto falta para chegar nela.",
    "Escolho as tarefas do dia pensando no que me aproxima da meta."]],
  ["Busca de informações", "Substituir o achismo por informações, fatos e dados que permitam tomar melhores decisões.", [
    "Converso com clientes e colegas para saber o que está bom e o que falta.",
    "Procuro saber como outros setores, lojas ou concorrentes fazem melhor.",
    "Quando não sei, pergunto a quem entende do assunto.",
    "Olho os números antes de decidir ou de dar uma opinião.",
    "Confiro se uma informação está certa antes de passar adiante."]],
  ["Planejamento e monitoramento", "Definir o caminho, executar, comparar o planejado com o realizado e corrigir os desvios continuamente.", [
    "Divido um trabalho grande em partes menores, com prazo para cada uma.",
    "Comparo o que planejei com o que aconteceu e ajusto o plano.",
    "Anoto os resultados e uso essas anotações para decidir.",
    "Começo o dia sabendo quais são as minhas prioridades.",
    "Separo um horário para o que é importante, e não só para o que é urgente."]],
  ["Persuasão e rede de contatos", "Não precisamos alcançar todos os resultados sozinhos. Bons relacionamentos potencializam nossas capacidades.", [
    "Penso na melhor maneira de apresentar uma ideia para conseguir apoio.",
    "Sei quem são as pessoas que podem me ajudar a chegar ao resultado e procuro por elas.",
    "Mantenho boa relação com colegas, outros setores e fornecedores, mesmo quando não preciso de nada.",
    "Escuto a opinião do outro antes de defender a minha.",
    "Peço ajuda quando preciso e ajudo quando me pedem."]],
  ["Independência e autoconfiança", "Confiar na própria capacidade, assumir responsabilidades e agir sem depender constantemente da aprovação dos outros.", [
    "Tomo as decisões que são minhas sem depender da aprovação dos outros.",
    "Mantenho a minha opinião quando tenho bons motivos, e mudo quando aparece um fato novo.",
    "Confio que consigo fazer tarefas difíceis.",
    "Quando levo um problema ao chefe, já levo também uma sugestão de solução.",
    "Falo com respeito quando não concordo, em vez de ficar calado."]],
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
  const AP = aprUI({ B, esc, render, toast, dlg, eu: () => L.d?.token.slice(0, 6) });
  const NOME = { r: "Vermelho", y: "Amarelo", g: "Verde" }, L = { d: null, team: [], notas: null, open: "", busy: false, passo: 0 };
  const corNota = n => n >= 4 ? "g" : n >= 3 ? "y" : "r";
  const conta = c => ["r", "y", "g"].map(k => `<span class="ldc ${k}" title="${NOME[k]}">${c.filter(x => x === k).length}<span class="vh"> em ${NOME[k].toLowerCase()}</span></span>`).join("");
  const minha = () => !!L.d?.lider && isSelf();
  const pessoas = n => n === 1 ? "1 pessoa respondeu" : n + " pessoas responderam";
  const fNome = f => (f[0] === "c" ? LID_CC : LID_PR)[+f.slice(1) - 1]?.[0] || "";

  // Sem o lideranca.sql no banco, a função não existe, L.d fica vazio e nada aparece.
  async function load() {
    try { const [d, t] = await Promise.all([B.lid("lid_meu"), B.lid("lid_equipe")]); L.d = d; L.team = t || [] } catch (e) { return }
    await AP.load(); render();
  }
  const link = () => new URL("responder.html#" + L.d.token, location.href).href;

  const linha = (k, x, cor, extra = "", nota = "", corpo = "", dele = true) => {
    const on = L.open === k, foco = dele && L.d?.foco === k;
    return `<div class="ldi ${cor}"><button type="button" data-lid="abre" data-k="${k}" aria-expanded="${on}"><span>${esc(x[0])}${foco ? ` <em>trabalhando</em>` : ""}${nota ? `<small>${nota}</small>` : ""}</span><b>${extra || `<span class="vh">${NOME[cor]}</span>`} ${on ? "▴" : "▾"}</b></button>
    ${on ? `<div class="ldx"><p>${esc(x[1])}</p>${corpo}${!dele ? "" : `<button type="button" class="btn sm" data-lid="foco" data-k="${foco ? "" : k}">${foco ? "Parar de trabalhar este ponto" : "Quero trabalhar este ponto"}</button>`}</div>` : ""}</div>`;
  };
  // Primeiro o vermelho, depois o amarelo e o verde; dentro da cor, a ordem do material.
  const GRUPO = { r: "Precisa melhorar", y: "Dar atenção", g: "Está bom" };
  const lista = (cores, f, ord = cores.map((c, i) => i)) => `<div class="ldt">${["r", "y", "g"].map(k => `<div class="${k}"><b>${cores.filter(c => c === k).length}</b>${NOME[k]}</div>`).join("")}</div>`
    + ["r", "y", "g"].map(k => { const l = ord.map(i => cores[i] === k ? f(i, k) : "").join(""); return l && `<h3 class="ldg ${k}">${GRUPO[k]}</h3>${l}` }).join("");

  // Autoavaliação: 50 frases, uma CC por vez. O que já foi marcado fica guardado no celular até salvar.
  const NQ = 5, TOT = LID_CC.length * NQ, grupo = (a, i) => a.slice(i * NQ, i * NQ + NQ), media = l => l.reduce((x, y) => x + y, 0) / l.length;
  const rasc = () => "castelo-auto-" + L.d.periodo + "-" + L.d.token.slice(0, 6);
  const rascLe = () => { try { const n = JSON.parse(localStorage.getItem(rasc())); return Array.isArray(n) && n.length === TOT ? n : null } catch (e) { return null } };
  const rascPoe = n => { try { n ? localStorage.setItem(rasc(), JSON.stringify(n)) : localStorage.removeItem(rasc()) } catch (e) {} };
  const minhasNotas = () => L.d.auto?.length === TOT ? L.d.auto : null;
  // pid: o líder que o chefe está vendo; vazio, a própria pessoa.
  function vMapa(a, pid = "") {
    const m = LID_CC.map((x, i) => media(grupo(a, i))), ord = m.map((x, i) => i).sort((x, y) => m[x] - m[y] || x - y);
    return lista(m.map(corNota), (i, c) => {
      const f = grupo(a, i).map((n, q) => [n, LID_CC[i][2][q]]).sort((x, y) => x[0] - y[0]), mel = f.filter(x => x[0] < 4), bom = f.filter(x => x[0] > 3);
      const bl = (t, l) => l.length ? `<h4>${t}</h4>${l.map(([n, q]) => `<p class="ldf"><span class="ldc ${corNota(n)}">${n}</span>${esc(q)}</p>`).join("")}` : "";
      return linha((pid && pid + "|") + "c" + (i + 1), LID_CC[i], c, `${m[i].toFixed(1).replace(".", ",")}`, mel.length ? mel.length + (mel.length > 1 ? " atitudes" : " atitude") + " para melhorar" : "", bl("Para melhorar", mel) + bl(pid ? "Já faz bem" : "Já faço bem", bom), !pid);
    }, ord) + (pid ? "" : `<button type="button" class="linkbtn" data-lid="refaz">Refazer</button>`);
  }
  function vAuto() {
    const a = minhasNotas(), r = rascLe();
    if (!L.notas) return a ? vMapa(a) : L.d.perguntas !== TOT ? `<p class="sub">O questionário novo está quase pronto. Volte mais tarde.</p>`
      : `<p class="sub">São ${TOT} frases sobre as suas atitudes, 5 para cada CC. As suas respostas mostram o que melhorar. Veem o resultado você, o seu chefe e a diretoria. Dá para parar e continuar depois neste celular.</p><button type="button" class="btn pri" data-lid="refaz" style="margin-top:10px">${r ? `Continuar (${r.filter(Boolean).length} de ${TOT})` : "Fazer minha autoavaliação"}</button>`;
    const i = L.passo, x = LID_CC[i], fim = i === LID_CC.length - 1;
    return `<div class="rp" id="ldTopo"><i style="width:${L.notas.filter(Boolean).length / TOT * 100}%"></i></div><p class="sub">Parte ${i + 1} de ${LID_CC.length}. Pense nas últimas semanas: 1 é nunca, 5 é sempre.</p><h3 class="ldn">${esc(x[0])}</h3>`
      + x[2].map((q, j) => { const k = i * NQ + j; return `<div class="ldq" data-q="${k}"><p>${esc(q)}</p><div class="hum" role="group" aria-label="${esc(q)}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-lid="nota" data-i="${k}" data-n="${n}" aria-pressed="${L.notas[k] === n}">${n}</button>`).join("")}</div></div>` }).join("")
      + `<div class="acts"><button type="button" class="btn" data-lid="${i ? "volta" : "cancela"}">${i ? "Voltar" : "Parar"}</button><button type="button" class="btn pri" data-lid="${fim ? "salva" : "segue"}" ${L.busy ? "disabled" : ""}>${fim ? "Ver meu resultado" : "Continuar"}</button></div>`;
  }
  // Leva até a primeira frase sem nota da parte que está na tela.
  function falta() {
    const j = grupo(L.notas, L.passo).findIndex(n => !n); if (j < 0) return false;
    toast("Falta responder uma frase."); document.querySelector(`[data-q="${L.passo * NQ + j}"]`)?.scrollIntoView({ block: "center" }); return true;
  }
  const passo = n => { L.passo = n; render(); scrollTo(0, 0) };
  // Aprendizado: a tela inicial tem um cartão por teste; cada um abre em #lideranca/<nome>, e o voltar do celular funciona.
  const SEC = { equipe: "Avaliação de liderança", ccs: "10 CCs", disc: "Teste DISC", roda: "Roda da vida", v20: "V20" };
  const sec = () => location.hash.split("/")[1] || "";
  const vEquipe = d => `<p class="sub">A equipe responde 21 frases, sem se identificar. ${esc(lidTri(d.periodo))}. ${d.n ? pessoas(d.n) + "." : "O semáforo aparece na primeira resposta."}</p>${d.cores ? lista(d.cores, (i, c) => linha("p" + (i + 1), LID_PR[i], c)) : ""}
    <button type="button" class="btn ${d.cores ? "" : "pri"}" data-lid="qr" style="margin-top:10px">Mostrar o QR code para a equipe</button>${d.coresAntes ? `<p class="sub">Em ${esc(lidTri(d.antes))}: ${conta(d.coresAntes)}</p>` : ""}`;
  const coresCC = a => LID_CC.map((x, i) => corNota(media(grupo(a, i))));
  function vCartoes() {
    const d = L.d, a = minhasNotas(), card = (n, id, nome, sub, st, ok) => { const c = `<b class="n">${n}</b><span><b>${nome}</b><small>${sub}</small></span>${st ? `<em class="${ok ? "ok" : ""}">${st}</em>` : ""}`; return id ? `<a class="apc" href="#lideranca/${id}">${c}</a>` : `<div class="apc off">${c}</div>` };
    const pes = (n, t) => { const f = AP.feito(t), T = AP.TESTE[t]; return !AP.noAr(t) ? card(n, "", T.nome, "Responde " + T.freq, "Em breve") : card(n, t, T.nome, f ? esc(AP.resumo(t)) : "Responde " + T.freq, f && !f.refaz ? "Feito" : f ? "Fazer de novo" : "Fazer", f && !f.refaz) };
    return pes(1, "roda")
      + card(2, "equipe", SEC.equipe, d.cores ? conta(d.cores) : "A sua equipe responde, a cada 3 meses", d.cores ? pessoasN(d.n) : "Pedir", !!d.cores)
      + card(3, "ccs", SEC.ccs, a ? conta(coresCC(a)) : "Autoavaliação, a cada 3 meses", a ? "Feito" : "Fazer", !!a)
      + pes(4, "disc") + pes(5, "v20");
  }
  const pessoasN = n => n === 1 ? "1 resposta" : n + " respostas";
  const vLid = () => {
    if (!L.d?.lider && !L.team.length) return `<p class="hello">Aprendizado</p><p class="empty">Nada para mostrar aqui.</p>`;
    if (!isSelf()) return `<p class="hello">Aprendizado</p><p class="empty">Só a própria pessoa vê esta tela.</p>`;
    const d = L.d, s = sec();
    if (minha() && SEC[s]) return `<p style="margin:10px 0 0"><a class="back apv" href="#lideranca">‹ Aprendizado</a></p><p class="hello" style="margin-top:0">${SEC[s]}</p><section class="blk">${s === "equipe" ? vEquipe(d) : s === "ccs" ? vAuto() : AP.vTeste(s)}</section>`;
    return `<p class="hello">Aprendizado</p>${minha() ? `<div class="apl">${vCartoes()}</div>` : ""}
    ${L.team.length ? `<section class="blk"><div class="dbh"><h2>Líderes que acompanho</h2></div>${L.team.map(t => { const p = S.people[t.id]; return p ? `<details class="fd" data-dk="lid|${esc(t.id)}" ${dOpen("lid|" + t.id, false) ? "open" : ""}><summary><b>${esc(p.name)}</b><span class="sub">${t.cores ? conta(t.cores) : t.auto?.length === TOT ? "autoavaliação feita" : "sem respostas"}</span></summary><h3 class="ldn">O que a equipe percebe</h3>${t.cores ? `<p class="sub">${pessoas(t.n)}</p>` + lista(t.cores, (i, c) => `<div class="ldi ${c}"><p><span>${esc(LID_PR[i][0])}</span><b class="vh">${NOME[c]}</b></p></div>`) : `<p class="sub">A equipe ainda não respondeu neste trimestre.</p>`}
      <h3 class="ldn">Autoavaliação nas 10 CCs</h3>${t.auto?.length === TOT ? vMapa(t.auto, t.id) : `<p class="sub">Ainda não fez neste trimestre.</p>`}${AP.vDe(t.id)}</details>` : "" }).join("")}</section>` : ""}
    <details class="howto"><summary>Como funciona</summary><ul><li>Avaliação de liderança: a equipe dá notas de 1 a 5. A cor é a média: verde de 4 para cima, amarelo de 3 até menos de 4, vermelho abaixo de 3. Veem o semáforo o próprio líder, o chefe direto dele e a diretoria. As notas e quem respondeu, ninguém vê.</li><li>10 CCs: a nota de cada CC é a média das 5 frases dela. Tocar na CC mostra as atitudes para melhorar, que são as frases com nota de 1 a 3. Veem o próprio líder, o chefe direto dele e a diretoria.</li><li>Testes pessoais, como a Roda da vida e o V20: a pessoa escolhe se quer responder, lê antes quem vai ver e pode apagar depois. O chefe direto e a diretoria veem só o resultado de quem respondeu.</li><li>O ponto que o líder escolhe trabalhar, só ele vê.</li><li>Nada disso conta na nota nem no ranking. O líder decide o que trabalhar.</li></ul></details>`;
  };
  // O item Aprendizado do menu só aparece para quem tem algo a ver ali.
  const lidTem = () => isSelf() && (!!L.d?.lider || !!L.team.length);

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
    if (falta()) return;
    L.busy = true; render();
    try { if (!await B.lid("lid_salvar_auto", { p_notas: L.notas })) throw 0; L.d.auto = L.notas; L.notas = null; rascPoe(null); toast("Autoavaliação salva.") } catch (e) { falhou() }
    L.busy = false; L.notas ? render() : passo(0);
  }
  async function foco(k) { const o = L.d.foco; L.d.foco = k || null; render(); try { if (!await B.lid("lid_escolher", { p_foco: k })) throw 0 } catch (e) { L.d.foco = o; render(); falhou() } }

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-lid]"); if (!b || !L.d) return; const { lid, k, i, n } = b.dataset;
    if (lid === "abre") { L.open = L.open === k ? "" : k; render() }
    else if (lid === "refaz") {
      L.notas = rascLe() || [...(minhasNotas() || Array(TOT).fill(0))]; const p = L.notas.findIndex(x => !x); passo(p < 0 ? 0 : Math.floor(p / NQ));
    }
    else if (lid === "segue") { if (!falta()) passo(L.passo + 1) }
    else if (lid === "volta") passo(L.passo - 1)
    else if (lid === "nota") { L.notas[i] = +n; rascPoe(L.notas); render() }
    else if (lid === "cancela") { L.notas = null; render() }
    else if (lid === "salva") salva(); else if (lid === "foco") foco(k); else if (lid === "qr") qr();
  });
  addEventListener("hashchange", () => { if (location.hash === "#lideranca") load() });
  return { vLid, lidTem, lidLoad: load };
};
