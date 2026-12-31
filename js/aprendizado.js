// Aprendizado: os testes pessoais do líder. As regras de quem vê o quê estão em supabase/aprendizado.sql.
// O DISC é do Castelo: frases escritas para o dia a dia da loja, não copiadas de outro teste.
// DISC_Q: 20 situações, cada uma com 4 frases. A letra diz o que a frase mede. A ordem das situações é a ordem das respostas no banco.
const DISC_NO_AR = false; // fechado até o piloto: o cartão mostra "Em breve"
const DISC_Q = [
  ["No começo do dia", { S: "Sigo a minha rotina com calma.", D: "Decido logo o que é mais urgente.", C: "Confiro como tudo ficou antes de começar.", I: "Cumprimento todo mundo e animo a equipe." }],
  ["Quando aparece um problema", { D: "Resolvo na hora.", C: "Procuro a causa antes de agir.", I: "Chamo as pessoas para achar uma saída.", S: "Mantenho a calma e ajudo quem precisa." }],
  ["Quando recebo uma meta nova", { I: "Conto para a equipe com entusiasmo.", S: "Combino com a equipe um passo de cada vez.", D: "Já quero saber como passar dela.", C: "Faço as contas e monto um plano." }],
  ["Numa reunião", { C: "Levo anotações e números.", I: "Falo bastante e deixo o clima leve.", S: "Escuto mais do que falo.", D: "Vou direto ao ponto." }],
  ["Quando preciso convencer alguém", { S: "Converso com paciência, sem pressionar.", D: "Digo com firmeza o que penso.", I: "Uso histórias e bom humor.", C: "Mostro fatos e números." }],
  ["Quando algo muda de repente", { I: "Me animo com a novidade.", C: "Quero entender os detalhes antes.", D: "Vejo uma chance de avançar.", S: "Prefiro um tempo para me adaptar." }],
  ["Com a loja cheia", { D: "Assumo o comando.", S: "Continuo firme no meu ritmo.", C: "Cuido para nada sair errado.", I: "Mantenho o ânimo das pessoas." }],
  ["Atendendo um cliente", { C: "Dou a informação exata.", D: "Resolvo rápido o que ele precisa.", S: "Escuto com paciência até o fim.", I: "Puxo conversa e faço amizade." }],
  ["Quando eu erro", { I: "Falo abertamente e procuro o lado bom.", D: "Corrijo logo e sigo em frente.", C: "Reviso tudo para descobrir onde falhei.", S: "Penso em quem foi afetado." }],
  ["Quando ensino uma tarefa", { S: "Faço junto, quantas vezes for preciso.", I: "Deixo o treino divertido.", D: "Digo o resultado que quero e deixo a pessoa fazer.", C: "Mostro o passo a passo certinho." }],
  ["Quando discordo de alguém", { D: "Falo na hora, mesmo que incomode.", I: "Uso a simpatia para aproximar as opiniões.", C: "Explico os meus motivos, um por um.", S: "Procuro um acordo que evite a briga." }],
  ["O que mais me motiva", { C: "Ver um trabalho bem-feito.", S: "Fazer parte de uma equipe unida.", I: "Ter o reconhecimento das pessoas.", D: "Vencer um desafio." }],
  ["O que mais me incomoda", { I: "Ficar muito tempo sem conversar.", D: "Demora e enrolação.", S: "Briga e clima pesado.", C: "Bagunça e falta de cuidado." }],
  ["As pessoas dizem que eu sou uma pessoa", { S: "Calma.", C: "Cuidadosa.", D: "Decidida.", I: "Comunicativa." }],
  ["Quando tenho muitas tarefas", { D: "Começo pela que dá mais resultado.", I: "Chamo mais gente para fazer comigo.", S: "Termino uma antes de começar outra.", C: "Faço uma lista e sigo a ordem." }],
  ["Quando preciso decidir", { C: "Junto as informações primeiro.", S: "Penso em como a equipe vai ficar.", D: "Decido rápido, mesmo com algum risco.", I: "Converso com os outros e sigo o que sinto." }],
  ["No trabalho em grupo", { I: "Trago alegria e ideias.", C: "Garanto que o combinado seja seguido.", S: "Apoio quem está com dificuldade.", D: "Puxo o grupo para a frente." }],
  ["Quando surge uma ideia nova", { S: "Vejo se a equipe está à vontade com ela.", D: "Quero testar já.", I: "Saio contando para todo mundo.", C: "Pergunto quanto custa e se já deu certo." }],
  ["Quando recebo uma crítica", { C: "Peço exemplos do que aconteceu.", I: "Preciso conversar sobre o assunto.", D: "Quero logo saber o que mudar.", S: "Escuto em silêncio e penso depois." }],
  ["Quando um trabalho termina bem", { D: "Já penso no próximo desafio.", C: "Anoto o que deu certo para repetir.", S: "Agradeço a quem ajudou.", I: "Comemoro com todo mundo." }],
];
// O resultado: [nome, jeito, o que faz bem, onde ter cuidado, como conversar com a pessoa].
const DISC_R = {
  D: ["Dominância", "Gosta de decidir, de agir rápido e de vencer desafios.", "Toma a frente, resolve e não desiste diante da dificuldade.", "Pode atropelar o ritmo dos outros ou parecer uma pessoa dura. Ouvir antes de decidir ajuda.", "Vá direto ao ponto, fale do resultado e dê liberdade para fazer do próprio jeito."],
  I: ["Influência", "Gosta de gente, de conversa e de contagiar a equipe.", "Anima as pessoas, faz amizade fácil e traz ideias.", "Pode se perder nos detalhes ou prometer demais. Anotar os combinados ajuda.", "Comece pela conversa, reconheça o que foi bem-feito e combine os prazos por escrito."],
  S: ["Estabilidade", "Gosta de calma, de rotina e de uma equipe unida.", "Escuta, tem paciência e termina o que começou.", "Pode demorar para aceitar mudanças ou guardar o que incomoda. Falar cedo ajuda.", "Fale com calma, avise as mudanças com antecedência e pergunte a opinião."],
  C: ["Conformidade", "Gosta de ordem, de fatos e de trabalho bem-feito.", "Planeja, confere e percebe o erro antes dos outros.", "Pode demorar para decidir ou cobrar perfeição. Combinar um prazo ajuda.", "Leve fatos e números, explique o motivo e dê tempo para pensar."],
};

// Roda da vida, do modelo do Castelo. [área, quadrante, perguntas]. As perguntas são só para pensar: o app guarda a nota, a área escolhida e as ações.
// RODA_SO: áreas que só a própria pessoa vê. A mesma lista está em apr_visivel, no banco, que é quem garante.
const RODA_SO = [0, 7, 11];
const RODA_COR = { Pessoal: "#ffd500", Profissional: "#8fce1c", Social: "#f36a75", Espiritual: "#00a5e8" };
const RODA = [
  ["Saúde e disposição", "Pessoal", ["Ao acordar, você sente disposição?", "Você tem energia ao longo do dia ou só em uma parte dele?", "Você se sente saudável?", "As pessoas que convivem com você cuidam da saúde?", "Você faz atividade física ou pratica algum esporte?", "Você come muito açúcar ou bebe muito refrigerante, álcool ou bebidas industrializadas?", "Você sente algum desconforto no corpo ao longo do dia?", "Como é o seu sono? Você acorda com a sensação de ter descansado?", "Com o cuidado que você tem hoje, você acredita que chega bem aos 80 anos?"]],
  ["Autoconhecimento", "Pessoal", ["O quanto você se conhece hoje?", "Você conhece as suas forças e fraquezas? Sabe o que precisa melhorar?", "Quais frases norteiam a sua vida?", "Qual é o seu principal talento?", "Você sabe qual é a sua missão e quais são os seus valores?", "Quando você conhece alguém, você está sendo você?"]],
  ["Equilíbrio emocional", "Pessoal", ["Você tem um bom domínio sobre as suas emoções?", "Quando alguém fecha você no trânsito, o que acontece?", "Como você fica quando alguém diz algo que mexe com você?", "Você entende os seus sentimentos com facilidade?", "Você percebe quando uma decisão sua vem do que está sentindo?", "Quando algo sai do planejado, isso tira a sua energia ou você decide rápido?", "Como você reage quando alguém cobra você?", "Você retruca as pessoas com facilidade?"]],
  ["Realização e propósito", "Profissional", ["O quanto você percebe que a sua vida tem um propósito maior?", "O seu trabalho faz parte da sua missão?", "No fim do dia, você percebe que a sua entrega foi valiosa?", "O dinheiro que você ganha com o seu trabalho vale a pena?", "Você sente realização no trabalho ou trabalhar é uma dor?", "O que você produz enche você de orgulho?", "Como você se sente quando perguntam do seu trabalho?"]],
  ["Recursos financeiros", "Profissional", ["O seu dinheiro oscila muito de um mês para o outro?", "Você às vezes gasta demais e depois se arrepende?", "Você perde o sono por falta de dinheiro?", "Você paga pequenos luxos com crédito ou cheque especial?", "Você tem alguma reserva?", "Se parasse de trabalhar hoje, por quanto tempo manteria o seu padrão de vida?", "Você controla o seu dinheiro em uma planilha, com metas?", "Você tem mais de uma fonte de renda?", "Você tem ideia do que fazer para dobrar o seu patrimônio?", "Você está feliz com a sua estratégia financeira?"]],
  ["Desenvolvimento intelectual", "Profissional", ["Você escuta as pessoas para aprender com elas?", "Você se desenvolve nas áreas em que tem talento?", "O quanto você lê, estuda e pesquisa sobre a sua área?", "Você tem investido em algum curso ou mentoria?", "Você já teve um mentor?", "A quantidade de livros que leu no último ano deixou você feliz?", "O quanto você busca melhorar as suas habilidades?"]],
  ["Família", "Social", ["A família é um valor importante para você? Como tem investido a sua atenção nela?", "Qual é a qualidade do tempo que passa com a sua família?", "Quando chega em casa, você dá atenção à família ou fica no celular?", "Você marca programas e participa quando convidam você?", "Você sente orgulho quando fala da sua família?", "Você tem afinidade com a sua família?", "As suas lembranças em família são boas?", "Você gosta de construir lembranças com a sua família?"]],
  ["Relacionamento amoroso", "Social", ["Um relacionamento amoroso é importante para você?", "Se você não está com alguém, o quanto isso importa para você?", "Qual é a qualidade do tempo que vocês passam juntos?", "Você está presente na vida dessa pessoa? E ela na sua?", "Você sente falta de alguma coisa que vocês faziam?"]],
  ["Vida social", "Social", ["Você tem tempo na semana para estar com outras pessoas?", "Você recebe ou visita amigos?", "Você sente que faz parte de algum grupo?", "Você tem alguma rotina com pessoas fora do trabalho?", "Você mantém contato com amigos antigos?", "A sua vida social é boa ou pode melhorar?", "Você tem amigos em quem confia?"]],
  ["Contribuição social", "Espiritual", ["O quanto você contribui para um mundo melhor?", "No último ano, você ajudou alguém com trabalho, dinheiro ou um gesto simples?", "Você tem parado para ouvir quem precisa de ajuda?", "Você dedica algum tempo a ajudar outras pessoas?", "O seu trabalho contribui com a sociedade?", "Você influencia outras pessoas a fazer o bem?", "Que mensagem positiva você deixaria para as pessoas?"]],
  ["Legado", "Espiritual", ["Do modo que vive hoje, como você vai ser lembrado ou lembrada?", "Você é exemplo para outras pessoas?", "Você é importante para as pessoas à sua volta?", "Você sente que tem um impacto positivo na vida delas?", "A sua história pode servir de exemplo para outras gerações?", "Que mensagem você deixaria para o mundo?", "Você vai deixar coisas importantes para as pessoas?"]],
  ["Relação com algo maior", "Espiritual", ["Você acredita que existe algo maior?", "Você sente conexão com esse algo maior?", "Você tem tido tempo para essa conexão?", "O que essa conexão significa para você?", "Você tem alguma rotina para isso?", "Isso traz força e sabedoria para você?", "Você confia nesse algo maior como uma força para a vida?"]],
];

// V20, da ferramenta do Castelo: a visão de 20 anos. [chave, nome, sobre o quê, perguntas]. Os gestores veem a parte profissional;
// o resto (V20_ABRE) nasce fechado e só aparece para eles se a pessoa abrir. Quem garante é apr_visivel, no banco.
const V20 = [
  ["pessoal", "Pessoal", "Saúde, estilo de vida, hábitos e conquistas", ["Como você quer que esteja a sua saúde daqui a 20 anos?", "Que hábitos e rotinas você quer ter até lá?", "Onde e como você quer estar morando?", "Que experiências e conquistas você quer viver até lá, como viagens, hobbies e aprendizados?", "Como você quer se sentir no dia a dia?"]],
  ["profissional", "Profissional", "Carreira, resultados, impacto e renda", ["Qual vai ser a sua função daqui a 20 anos?", "Que impacto o seu trabalho vai ter no mercado ou na comunidade?", "Qual vai ser o seu nível de renda e patrimônio?", "Que habilidades você quer ter dominado até lá?", "Que legado profissional você quer deixar?"]],
  ["relacional", "Relacional", "Família, amizades e conexões", ["Como vai estar a sua vida em família daqui a 20 anos?", "Você quer ter filhos ou netos? Como vai ser a relação com eles?", "Como vão ser as suas amizades?", "Que tipo de pessoa você quer ter por perto, e por quê?", "Que tradições ou momentos especiais você quer manter ou criar?"]],
  ["espiritual", "Espiritual", "Fé, valores e missão de vida", ["Como vai ser a sua relação com Deus ou com a sua fé?", "Que valores você quer viver e transmitir todos os dias?", "Que missão ou propósito maior você quer estar cumprindo?", "Que práticas espirituais ou de reflexão vão fazer parte da sua rotina?", "Como você quer que as pessoas descrevam a sua vida e o seu caráter?"]],
];
const V20_ABRE = [["pessoal", "A área pessoal e as metas dela"], ["relacional", "A área relacional e as metas dela"], ["espiritual", "A área espiritual e as metas dela"], ["carta", "A carta do futuro"]];

// eu(): código curto da pessoa logada, para o rascunho no celular.
window.aprUI = ({ B, esc, render, toast, dlg, eu }) => {
  const A = { meu: null, team: {}, t: "", i: 0, r: null, area: null, // vazio: ainda não mexeu, vale a de menor nota; 0: preferiu não escolher
    acoes: ["", "", ""], aceito: false, busy: false };
  const TESTE = {
    disc: { nome: "Teste DISC", n: DISC_Q.length, freq: "uma vez por ano", tempo: "20 perguntas, uns 5 minutos", oque: "Mostra o seu jeito de agir, de falar e de decidir. Não existe perfil melhor que outro." },
    roda: { nome: "Roda da vida", n: RODA.length, freq: "a cada 6 meses", tempo: "12 áreas, uns 15 minutos", oque: "Você dá uma nota de 1 a 10 para cada área da sua vida e escolhe uma para melhorar." },
    v20: { nome: "V20", n: 7, freq: "uma vez por ano", tempo: "7 partes, uns 40 minutos. Dá para parar e continuar depois neste celular", oque: "Como você quer que esteja a sua vida daqui a 20 anos: os seus sonhos e as metas dos 3 primeiros anos." },
  };
  const data = s => s.split("-").reverse().join("/");
  const noAr = t => !!A.meu && (t !== "disc" || DISC_NO_AR);
  const feito = t => noAr(t) ? A.meu[t] : null;

  // Sem o aprendizado.sql no banco, A.meu fica vazio e os testes aparecem como "Em breve".
  async function load() { try { const [m, t] = await Promise.all([B.lid("apr_meu"), B.lid("apr_equipe")]); A.meu = m || {}; A.team = t || {} } catch (e) {} }

  // O que já foi respondido fica neste celular até salvar.
  const rasc = t => "castelo-apr-" + t + "-" + eu();
  const rascLe = t => { try { const x = JSON.parse(localStorage.getItem(rasc(t))); return t === "v20" ? (x?.r?.areas ? x : null) : Array.isArray(x?.r) && x.r.length === TESTE[t].n ? x : null } catch (e) { return null } };
  const rascPoe = t => { try { localStorage.setItem(rasc(t), JSON.stringify({ r: A.r, i: A.i, area: A.area, acoes: A.acoes })) } catch (e) {} };
  const rascTira = t => { try { localStorage.removeItem(rasc(t)) } catch (e) {} };

  // ---- DISC
  const pontos = r => Object.fromEntries([..."DISC"].map(l => [l, r.reduce((s, x) => s + (x[0] === l) - (x[1] === l), 0)]));
  const ordem = p => [..."DISC"].sort((a, b) => p[b] - p[a]);
  const discForte = p => { const o = ordem(p), top = o.filter(l => p[l] === p[o[0]]); return top.length > 2 ? "Perfil equilibrado" : top.map(l => DISC_R[l][0]).join(" e ") };
  function discRes(p) {
    const o = ordem(p), top = o.filter(l => p[l] === p[o[0]]), mostra = top.length > 1 ? top : o.slice(0, 2);
    return `<div class="apb">${[..."DISC"].map(l => { const v = Math.round((p[l] + 20) * 2.5); return `<div><span>${DISC_R[l][0]}</span><i><b style="width:${v}%"></b></i><em>${v}</em></div>` }).join("")}</div>
    <p class="sub">De 0 a 100. No meio, 50, a pessoa usa aquele jeito tanto quanto os outros.</p>
    ${mostra.map((l, i) => { const [n, j, b, c, f] = DISC_R[l]; return `<div class="apr"><h3>${top.includes(l) ? "Mais forte" : "Em seguida"}: ${n}</h3><p>${j}</p><h4>O que faz bem</h4><p>${b}</p><h4>Onde ter cuidado</h4><p>${c}</p><h4>Como conversar com quem é assim</h4><p>${f}</p></div>` }).join("")}
    <p class="sub">É um ponto de partida para conversar. Não mede capacidade e, sozinho, não serve para contratar, promover ou desligar.</p>`;
  }
  function discQ() {
    const [t, f] = DISC_Q[A.i], [m, n] = A.r[A.i] || "  ";
    return `<p class="sub">Marque a frase mais parecida com você e a menos parecida.</p><h3 class="ldn">${esc(t)}</h3><div class="apq"><div class="h"><span></span><span>Mais</span><span>Menos</span></div>${Object.entries(f).map(([l, x]) => `<div><p>${esc(x)}</p>${[["m", m, "Mais", "+"], ["n", n, "Menos", "−"]].map(([k, v, r, s]) => `<button type="button" data-tst="${k}" data-l="${l}" aria-pressed="${v === l}" aria-label="${r} parecida: ${esc(x)}">${s}</button>`).join("")}</div>`).join("")}</div>`;
  }

  // ---- Roda da vida. dele: true quando é o chefe olhando. A nota pode vir vazia: são as áreas que só a própria pessoa vê.
  function rodaSvg(ns) {
    const pt = (r, a) => [160 + r * Math.sin(a), 160 - r * Math.cos(a)].map(x => x.toFixed(1)).join(" "), P = Math.PI / 6;
    const setor = (r, i) => `M160 160L${pt(r, i * P)}A${r} ${r} 0 0 1 ${pt(r, (i + 1) * P)}Z`;
    return `<svg class="rvd" viewBox="0 0 320 320" role="img" aria-label="Roda da vida: ${ns.map((n, i) => n ? RODA[i][0] + " " + n : "").filter(Boolean).join(", ")}">${ns.map((n, i) => `<path d="${setor(150, i)}" class="f"/>${n ? `<path d="${setor(n * 15, i)}" fill="${RODA_COR[RODA[i][1]]}"/>` : ""}`).join("")}${[30, 60, 90, 120, 150].map(r => `<circle cx="160" cy="160" r="${r}" class="g"/>`).join("")}${ns.map((n, i) => { const [x, y] = pt(135, (i + .5) * P).split(" "); return `<path d="M160 160L${pt(150, i * P)}" class="g"/>${n ? `<text x="${x}" y="${+y + 5}"${n >= 9 ? ' class="k"' : ""}>${n}</text>` : ""}` }).join("")}</svg>`;
  }
  function rodaRes(d, dele) {
    const l = d.notas.map((n, i) => [n, i]).filter(x => x[0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return rodaSvg(d.notas) + (d.area ? `<div class="apr"><h3>Quer melhorar: ${RODA[d.area - 1][0]}</h3>${d.acoes?.length ? `<ol>${d.acoes.map(x => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}${!dele && RODA_SO.includes(d.area - 1) ? `<p class="sub">Só você vê esta escolha.</p>` : ""}</div>` : "")
      + `<div class="rvl">${l.map(([n, i]) => `<div><i style="background:${RODA_COR[RODA[i][1]]}"></i><span>${RODA[i][0]}${!dele && RODA_SO.includes(i) ? ` <small>só você vê</small>` : ""}</span><b>${n}</b></div>`).join("")}</div>${dele ? `<p class="sub">Saúde e disposição, Relacionamento amoroso e Relação com algo maior são particulares e não aparecem aqui para ninguém.</p>` : ""}`;
  }
  function rodaQ() {
    if (A.i === RODA.length) {
      const min = A.r.indexOf(Math.min(...A.r)), a = A.area ?? min + 1, so = RODA_SO.includes(a - 1);
      return rodaSvg(A.r) + `<div class="f apf"><label>Qual área você quer melhorar?<select id="ap-area"><option value="0">Prefiro não escolher agora</option>${RODA.map((x, i) => `<option value="${i + 1}" ${a === i + 1 ? "selected" : ""}>${x[0]} (${A.r[i]})</option>`).join("")}</select></label>${!a ? "</div>" : `<p class="sub">${so ? "Só você vê esta escolha e o que escrever abaixo." : "O seu chefe e a diretoria veem esta escolha e o que você escrever abaixo."}</p>
      ${[0, 1, 2].map(k => `<label>${k + 1}ª coisa que vou fazer<input id="ap-${k}" maxlength="200" autocomplete="off" value="${esc(A.acoes[k])}"></label>`).join("")}</div>`}`;
    }
    const [n, q, ps] = RODA[A.i];
    return `<h3 class="ldn"><i class="rvc" style="background:${RODA_COR[q]}"></i>${n}</h3><p class="sub">${RODA_SO.includes(A.i) ? "Só você vê a nota desta área." : "Leia, pense e dê a nota. As perguntas são só para você pensar."}</p><ul class="rvp">${ps.map(x => `<li>${esc(x)}</li>`).join("")}</ul><p><b>Que nota você dá para esta área?</b></p><div class="rvn" role="group" aria-label="Nota para ${n}">${Array.from({ length: 10 }, (x, k) => `<button type="button" data-tst="nota" data-n="${k + 1}" aria-pressed="${A.r[A.i] === k + 1}">${k + 1}</button>`).join("")}</div>`;
  }

  // ---- V20: 4 áreas, a carta, as metas e o que mostrar. A.r tem o mesmo formato que vai para o banco.
  const META = () => ({ area: "profissional", oque: "", numero: "", quando: "", guardiao: "" });
  const v20Novo = () => ({ areas: Object.fromEntries(V20.map(x => [x[0], ["", "", "", "", ""]])), carta: "", metas: [META(), META(), META()], abre: [] });
  const v20Nome = k => V20.find(x => x[0] === k)?.[1] || "";
  const abreLista = ab => `<div class="v2a">${V20_ABRE.map(([k, n]) => `<label class="apk"><input type="checkbox" id="ap-ab-${k}" ${ab.includes(k) ? "checked" : ""}><span>${n}</span></label>`).join("")}</div>`;
  const campo = (id, v, max, rows) => `<textarea id="ap-${id}" rows="${rows}" maxlength="${max}">${esc(v)}</textarea>`;
  function v20Q() {
    const r = A.r, i = A.i;
    if (i < 4) { const [k, n, s, q] = V20[i], pro = k === "profissional"; return `<h3 class="ldn">${n}</h3><p class="sub">${s}. ${pro ? "O seu chefe e a diretoria veem esta parte." : "Só você vê, a não ser que escolha mostrar no final."} Pode deixar em branco o que não quiser responder.</p><div class="f apf">${q.map((x, j) => `<label>${esc(x)}${campo("a-" + k + "-" + j, r.areas[k][j], 1000, 2)}</label>`).join("")}</div>` }
    if (i === 4) return `<h3 class="ldn">A carta do futuro</h3><p>Escreva como se já estivesse vivendo daqui a 20 anos. Descreva um dia inteiro: onde está, com quem está, o que faz e como se sente.</p><p class="sub">Só você vê, a não ser que escolha mostrar no final.</p><div class="f apf"><label>Hoje eu acordei e${campo("carta", r.carta, 6000, 12)}</label></div>`;
    if (i === 5) return `<h3 class="ldn">As metas dos 3 primeiros anos</h3><p>O que precisa acontecer nos próximos 3 anos para você chegar lá? Pense primeiro em quem você precisa se tornar.</p><p class="sub">As metas profissionais o seu chefe e a diretoria veem. As outras, só se você mostrar a área.</p>${r.metas.map((m, j) => `<div class="apr f v2m"><h3>Meta ${j + 1}</h3><label>Área<select id="ap-m-${j}-area">${V20.map(x => `<option value="${x[0]}" ${m.area === x[0] ? "selected" : ""}>${x[1]}</option>`).join("")}</select></label><label>O quê<input id="ap-m-${j}-oque" maxlength="200" autocomplete="off" value="${esc(m.oque)}"></label><label>Que número quer atingir<input id="ap-m-${j}-numero" maxlength="80" autocomplete="off" value="${esc(m.numero)}"></label><label>Até quando<input type="date" id="ap-m-${j}-quando" value="${esc(m.quando)}"></label><label>Guardião: quem vai cobrar você<input id="ap-m-${j}-guardiao" maxlength="80" autocomplete="off" value="${esc(m.guardiao)}"></label></div>`).join("")}${r.metas.length < 5 ? `<button type="button" class="btn sm" data-tst="mais" style="margin-top:10px">Mais uma meta</button>` : ""}`;
    return `<h3 class="ldn">O que você quer mostrar?</h3><p>O seu chefe e a diretoria já veem a área profissional e as metas dela. Marque o que mais eles podem ver, para ajudar você a chegar lá.</p>${abreLista(r.abre)}<p class="sub">O que ficar sem marcar só você vê, e ninguém é avisado. Você pode mudar isso depois.</p>`;
  }
  // d vem do banco; para o chefe, já sem o que a pessoa não abriu.
  function v20Res(d, dele) {
    const bl = (t, c, k) => `<details class="fd" data-dk="v20|${k}"><summary><b>${t}</b></summary>${c}</details>`;
    const metas = (d.metas || []).map(m => `<div class="apr"><h3>${esc(m.oque)}</h3><p class="sub">${[v20Nome(m.area), m.numero && esc(m.numero), m.quando && "até " + data(m.quando), m.guardiao && "guardião: " + esc(m.guardiao)].filter(Boolean).join(" · ")}</p></div>`).join("");
    return (metas ? `<h4 class="ldn">Metas dos 3 primeiros anos</h4>${metas}` : "")
      + V20.map(([k, n, , q]) => { const l = q.map((x, j) => d.areas?.[k]?.[j] && `<h4>${esc(x)}</h4><p class="v2t">${esc(d.areas[k][j])}</p>`).filter(Boolean).join(""); return l && bl(n, `<div class="apr">${l}</div>`, k) }).join("")
      + (d.carta ? bl("A carta do futuro", `<div class="apr"><p class="v2t">${esc(d.carta)}</p></div>`, "carta") : "")
      + (dele ? `<p class="sub">Aparecem a parte profissional e o que mais a pessoa quis mostrar.</p>` : `<h4 class="ldn">O que o seu chefe e a diretoria veem</h4><p class="sub">A área profissional, as metas dela e o que estiver marcado aqui.</p>${abreLista(d.abre)}`);
  }
  const v20Tem = r => r.carta.trim() || r.metas.some(m => m.oque.trim()) || Object.values(r.areas).some(a => a.some(x => x.trim()));

  const ultimo = () => A.t === "roda" ? RODA.length : TESTE[A.t].n - 1;
  const pronto = () => A.t === "v20" ? A.i < 6 || !!v20Tem(A.r) : A.i >= A.r.length || (A.t === "roda" ? !!A.r[A.i] : /^[DISC]{2}$/.test(A.r[A.i] || ""));
  function vTeste(t) {
    const T = TESTE[t], f = feito(t);
    if (!noAr(t)) return `<p class="empty">Este teste ainda não está pronto.</p>`;
    if (A.t === t && A.r) return `<div class="rp"><i style="width:${Math.min(A.i, T.n) / T.n * 100}%"></i></div><p class="sub">${A.i < T.n ? `${A.i + 1} de ${T.n}` : "Última parte"}</p>${{ disc: discQ, roda: rodaQ, v20: v20Q }[t]()}
      <div class="acts" style="margin-top:14px"><button type="button" class="btn" data-tst="${A.i ? "volta" : "para"}">${A.i ? "Voltar" : "Parar"}</button><button type="button" class="btn pri" data-tst="${A.i === ultimo() ? "salva" : "segue"}" ${A.busy ? "disabled" : ""}>${A.i === ultimo() ? "Ver meu resultado" : "Continuar"}</button></div>`;
    if (f && A.t !== t) return `<p class="sub">Feito em ${data(f.feito)}. ${f.refaz ? "Já dá para fazer de novo." : `Dá para fazer de novo a partir de ${data(f.volta)}.`}</p>${f.refaz ? `<button type="button" class="btn pri" data-tst="aviso" data-t="${t}" style="margin:8px 0">Fazer de novo</button>` : ""}
      ${t === "disc" ? discRes(pontos(f.respostas)) : t === "roda" ? rodaRes(f.respostas) : v20Res(f.respostas)}<button type="button" class="linkbtn" data-tst="apaga" data-t="${t}">Apagar minhas respostas</button>`;
    const r = rascLe(t);
    return `<p>${T.oque}</p><p class="sub">${T.tempo}. Responde ${T.freq}.</p><div class="apr"><h3>Antes de começar, leia</h3><ul>
      <li>${{ disc: "<b>O seu chefe direto e a diretoria vão ver o seu resultado.</b> Eles veem o perfil, não o que você marcou em cada pergunta.", roda: "<b>O seu chefe direto e a diretoria vão ver o seu resultado.</b> Eles veem as notas, a área que você quer melhorar e o que vai fazer.", v20: "<b>O seu chefe direto e a diretoria vão ver a parte profissional</b>, com as metas dela e o que você escrever sobre renda e patrimônio." }[t]}</li>
      ${t === "roda" ? `<li>Saúde e disposição, Relacionamento amoroso e Relação com algo maior ficam só para você.</li>` : t === "v20" ? `<li>Família, fé, saúde, vida pessoal e a carta começam só para você. No final, você escolhe se quer mostrar alguma parte.</li>` : ""}
      <li>Você escolhe se quer responder. Se não quiser, ninguém recebe aviso e nada muda para você.</li><li>Depois você pode apagar as suas respostas quando quiser.</li></ul>
      <label class="apk"><input type="checkbox" id="ap-ok" ${A.aceito ? "checked" : ""}><span>Li e concordo que o meu chefe direto e a diretoria vejam ${{ disc: "o meu resultado", roda: "o meu resultado, menos essas três áreas", v20: "a parte profissional e o que eu escolher mostrar" }[t]}.</span></label></div>
      <div class="acts"><a class="btn" href="#lideranca">Agora não</a><button type="button" class="btn pri" data-tst="comeca" data-t="${t}" ${A.aceito ? "" : "disabled"}>${r ? "Continuar de onde parei" : "Começar"}</button></div>`;
  }
  // Um resumo de uma linha para o cartão da tela inicial.
  const resumo = t => { const f = feito(t); return !f ? "" : t === "disc" ? discForte(pontos(f.respostas)) : t === "v20" ? "A sua visão de 20 anos" : f.respostas.area ? "Quer melhorar: " + RODA[f.respostas.area - 1][0] : "Feito" };
  // O que o chefe vê de uma pessoa. Quem não fez não aparece como falta.
  const vDe = pid => { const x = A.team[pid] || {}; return (DISC_NO_AR && x.disc ? `<h3 class="ldn">DISC</h3><p class="sub">Feito em ${data(x.disc.feito)}</p>` + discRes(x.disc.pontos) : "") + (x.roda ? `<h3 class="ldn">Roda da vida</h3><p class="sub">Feita em ${data(x.roda.feito)}</p>` + rodaRes(x.roda, true) : "") + (x.v20 ? `<h3 class="ldn">V20</h3><p class="sub">Feito em ${data(x.v20.feito)}</p>` + v20Res(x.v20, true) : "") };

  async function salva() {
    const t = A.t, min = t === "roda" && A.r.indexOf(Math.min(...A.r)) + 1;
    A.busy = true; render();
    try {
      if (!await B.lid("apr_salvar", { p_teste: t, p_respostas: t === "disc" ? A.r : t === "v20" ? { ...A.r, metas: A.r.metas.filter(m => m.oque.trim()) } : { notas: A.r, area: A.area ?? min, acoes: A.area === 0 ? [] : A.acoes.filter(x => x.trim()) }, p_aceito: A.aceito })) throw 0;
      rascTira(t); A.t = ""; A.r = null; A.aceito = false; toast("Respostas salvas."); await load();
    } catch (e) { toast(navigator.onLine ? "Não foi possível salvar. Tente de novo." : "Sem internet: não foi salvo.") }
    A.busy = false; render(); scrollTo(0, 0);
  }
  function apaga(t) {
    dlg.innerHTML = `<div class="f"><h3>Apagar as suas respostas?</h3><p class="sub">O resultado some para você, para o seu chefe e para a diretoria. Não dá para desfazer.</p><div class="fa"><div class="r"><button type="button" class="btn" data-x>Voltar</button><button type="button" class="btn pri" data-ok>Apagar</button></div></div></div>`;
    dlg.showModal(); dlg.querySelector("[data-x]").onclick = () => dlg.close();
    dlg.querySelector("[data-ok]").onclick = async () => { dlg.close(); try { if (!await B.lid("apr_apagar", { p_teste: t })) throw 0; delete A.meu[t]; rascTira(t); toast("Respostas apagadas.") } catch (e) { toast("Não foi possível apagar. Tente de novo.") } render(); scrollTo(0, 0) };
  }

  const vai = i => { A.i = i; if (A.r) rascPoe(A.t); render(); scrollTo(0, 0) };
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-tst]"); if (!b || A.busy) return; const { tst, t, l, n } = b.dataset;
    if (tst === "aviso") { A.t = t; A.r = null; A.aceito = false; vai(0) }
    else if (tst === "comeca") {
      if (!A.aceito) return; const r = rascLe(t); A.t = t; A.r = r ? r.r : t === "v20" ? v20Novo() : Array(TESTE[t].n).fill(t === "disc" ? "" : 0); A.area = r?.area ?? null; A.acoes = r?.acoes || ["", "", ""];
      const p = t === "v20" ? (r?.i || 0) : t === "disc" ? A.r.findIndex(x => !/^[DISC]{2}$/.test(x)) : A.r.findIndex(x => !x); vai(p < 0 ? ultimo() : p);
    }
    else if (tst === "m" || tst === "n") {
      let [x, y] = A.r[A.i] || "  "; if (tst === "m") { x = l; if (y === l) y = " " } else { y = l; if (x === l) x = " " }
      A.r[A.i] = x + y; rascPoe(A.t); render();
    }
    else if (tst === "nota") { A.r[A.i] = +n; rascPoe(A.t); render() }
    else if (tst === "segue" || tst === "salva") { if (!pronto()) toast(A.t === "disc" ? "Marque uma em Mais e outra em Menos." : A.t === "v20" ? "Escreva pelo menos uma resposta." : "Falta dar a nota desta área."); else tst === "salva" ? salva() : vai(A.i + 1) }
    else if (tst === "mais") { A.r.metas.push(META()); rascPoe("v20"); render() }
    else if (tst === "volta") vai(A.i - 1);
    else if (tst === "para") { A.t = ""; A.r = null; A.aceito = false; location.hash = "#lideranca" }
    else if (tst === "apaga") apaga(t);
  });
  document.addEventListener("input", e => {
    const { id, value } = e.target, x = /^ap-/.test(id || "") && A.r ? id.split("-").slice(1) : null; if (!x) return;
    if (A.t === "roda" && /^[0-2]$/.test(x[0])) A.acoes[x[0]] = value;
    else if (A.t === "v20" && x[0] === "a") A.r.areas[x[1]][x[2]] = value;
    else if (A.t === "v20" && x[0] === "carta") A.r.carta = value;
    else if (A.t === "v20" && x[0] === "m") A.r.metas[x[1]][x[2]] = value;
    else return;
    rascPoe(A.t);
  });
  // Abrir ou fechar uma parte do V20 para os gestores: antes de salvar, fica no rascunho; depois, muda na hora no banco.
  async function abre(k, on) {
    const f = A.t === "v20" && A.r ? null : A.meu.v20.respostas, r = f || A.r, antes = r.abre; r.abre = antes.filter(x => x !== k).concat(on ? k : []);
    if (!f) return rascPoe("v20");
    try { if (!await B.lid("apr_abrir", { p_abre: r.abre })) throw 0; toast(on ? "Os seus gestores já podem ver." : "Agora só você vê.") } catch (e) { r.abre = antes; toast("Não foi possível mudar. Tente de novo."); render() }
  }
  document.addEventListener("change", e => { if (e.target.id === "ap-ok") { A.aceito = e.target.checked; render() } else if (/^ap-ab-/.test(e.target.id)) abre(e.target.id.slice(6), e.target.checked);
    else if (e.target.id === "ap-area") { A.area = +e.target.value; rascPoe("roda"); render() } });
  // Ao sair da tela do teste, o aceite recomeça; o que já foi marcado continua guardado.
  addEventListener("hashchange", () => { if (!/^#lideranca\/(disc|roda|v20)$/.test(location.hash)) { A.t = ""; A.r = null; A.aceito = false } });
  return { load, vTeste, vDe, resumo, noAr, feito, TESTE };
};
