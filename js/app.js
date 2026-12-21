{
const LV=[["diretor","Diretor"],["gerente_geral","Gerente geral"],["comprador","Comprador"],["gerente","Gerente"],["lider","Líder"],["coordenador","Coordenador"],["supervisor","Supervisor"],["colaborador","Colaborador"]];
const LVN=Object.fromEntries(LV);
const ROLE_COR={diretor:"#0a2a5e",gerente_geral:"#0b4da2",comprador:"#7a3db8",gerente:"#2f86d6",lider:"#1f7a3d",coordenador:"#c26a00",supervisor:"#0f7c8a",colaborador:"#9a9a9a"};
const LOJAS=["F01","F03","F05","F07","F09","F11","Rede"];
const LJN=l=>l==="F07"?"F07 · CD":l;
const SET_PADRAO={rede:["Comercial","Administrativo","Operacional"],loja:["Gerência","Frente de caixa","Reposição","Açougue","Padaria"],cd:["Gerência","Expedição","CPD"]};
const setCfg=()=>{const c=S.config?.setores;return c&&Array.isArray(c.rede)?{rede:c.rede,loja:c.loja||[],cd:c.cd||[]}:SET_PADRAO};
const nivel=l=>!l||l==="Rede"?"rede":l==="F07"?"cd":"loja";
const setores=l=>{const c=setCfg();return l===undefined?[...new Set([...c.rede,...c.loja,...c.cd])]:c[nivel(l)]};
const setOpts=(loja,cur)=>{const l=setores(loja);return opt("","—",cur)+(cur&&!l.includes(cur)?opt(cur,cur,cur):"")+l.map(x=>opt(x,x,cur)).join("")};
const CARTEIRAS=["Açougue","Perecíveis e padaria","Frente de caixa","Indústria (fornecedores diretos)"];
const LOJAS_META=["F01","F03","F05","F09","F11"];
const ST=[["afazer","A fazer"],["andamento","Em andamento"],["aguardando","Aguardando aprovação"],["concluida","Concluída"]];
const MES=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"],SEM=["dom","seg","ter","qua","qui","sex","sáb"];
const S={people:{},meetings:{},tasks:{},agendas:{},metas:{},config:{}};
const AG={pid:"",date:"",busy:false,ctl:null};let metaMonth="";
const F={scope:"",q:"",loja:"",setor:"",who:"",team:true,mt:"",done:false};
const B=window.Backend;
let db=null,mode="local",dict=null,sample=null,openMeet=null,me="",myLogin="",isAdmin=false,isManager=false,alerted=false,sugg=[],sugBusy=false,sugCtl=null,recState="idle",partial="";
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const iso=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>iso(new Date());
const pd=s=>{const[y,m,d]=String(s).split("-").map(Number);return new Date(y,m-1,d)};
const okDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s||""));
const addDays=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return iso(d)};
const fmt=s=>okDate(s)?pd(s).getDate()+" "+MES[pd(s).getMonth()]+" "+pd(s).getFullYear():"";
const dayCell=s=>okDate(s)?`<div class="day"><b>${pd(s).getDate()}</b><span>${MES[pd(s).getMonth()]} · ${SEM[pd(s).getDay()]}</span></div>`:`<div class="day"><b>–</b><span>sem prazo</span></div>`;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function toast(t){const e=$("#toast");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),2800)}
const rank=r=>LV.findIndex(l=>l[0]===r);
const people=()=>Object.values(S.people).sort((a,b)=>rank(a.role)-rank(b.role)||String(a.name).localeCompare(String(b.name),"pt"));
const pName=id=>S.people[id]?.name||"Sem responsável";
const pLabel=p=>p.name+" · "+(p.titulo||LVN[p.role]||"")+(p.loja?" "+LJN(p.loja):"");
const isLate=t=>(t.status==="afazer"||t.status==="andamento")&&okDate(t.due)&&t.due<today();
const approverOf=t=>S.people[t.ownerId]?.managerId||"";
function teamOf(id){const out=new Set([id]);let g=true;while(g){g=false;for(const p of Object.values(S.people))if(p.managerId&&out.has(p.managerId)&&!out.has(p.id)){out.add(p.id);g=true}}return out}
const canApprove=t=>me&&me!==t.ownerId&&(approverOf(t)===me||teamOf(me).has(t.ownerId)||(!approverOf(t)&&S.people[me]?.role==="diretor"));
const waLink=(t)=>{const p=S.people[t.ownerId];const n=String(p?.phone||"").replace(/\D/g,"");if(!n)return"";const num=n.length<=11?"55"+n:n;
  const msg=`Olá ${p.name}, a tarefa "${t.what}" ${isLate(t)?"está atrasada (prazo "+fmt(t.due)+")":"vence em "+fmt(t.due)}. Pode me atualizar sobre o andamento?`;return "https://wa.me/"+num+"?text="+encodeURIComponent(msg)};
const canSwitch=()=>isAdmin||S.people[me]?.role==="diretor"||!me;

/* armazenamento */
const LK="castelo-tarefas-v2";
function saveLocal(){try{localStorage.setItem(LK,JSON.stringify(S))}catch(e){}}
function loadLocal(){try{const d=JSON.parse(localStorage.getItem(LK)||"null");if(d)for(const k in S)S[k]=d[k]||{}}catch(e){}}
async function put(col,obj,quiet){const{id,...body}=obj;S[col][id]={id,...body};if(!quiet)render();
  if(mode==="db"){try{await db.collection(col).doc(id).set(body)}catch(e){toast(e&&e.code==="42501"?"Você não tem permissão para editar.":navigator.onLine?"Não foi possível salvar. Tente de novo.":"Sem internet: não foi salvo. Tente de novo quando voltar.")}}else saveLocal()}
async function del(col,id){delete S[col][id];render();
  if(mode==="db"){try{await db.collection(col).doc(id).delete()}catch(e){toast("Não foi possível apagar.")}}else saveLocal()}

const act=x=>x.status==="afazer"||x.status==="andamento";
const isSoon=t=>act(t)&&!isLate(t)&&okDate(t.due)&&t.due<=addDays(today(),3);
const NAV=[["meudia","Meu dia"],["agenda","Agenda"],["tarefas","Tarefas"],["reunioes","Reuniões"],["metas","Metas"],["pessoas","Equipe"]];
function stats(){
  const v=view(),nAp=me?Object.values(S.tasks).filter(x=>x.status==="aguardando"&&canApprove(x)).length:0;
  $("#bnav").innerHTML=NAV.map(([k,n])=>`<a href="#${k}" ${v===k?'aria-current="page"':""}><i></i>${n}${k==="meudia"&&nAp?`<span class="bd">${nAp}</span>`:""}</a>`).join("");
  $("#sampleBar").hidden=!Object.values(S).some(c=>Object.values(c).some(x=>x.sample));
  const sw=canSwitch();$("#meSel").hidden=!sw;$("#meLbl").hidden=!sw;
  $("#meWho").textContent=myLogin?(S.people[myPerson()]?.name||myLogin):"";
  $("#meSel").innerHTML=`<option value="">Escolha a pessoa</option>`+people().map(p=>`<option value="${esc(p.id)}" ${p.id===me?"selected":""}>${esc(pLabel(p))}</option>`).join("");
}
const normLogin=v=>String(v||"").trim().toLowerCase();
const myPerson=()=>{if(!myLogin)return"";const p=Object.values(S.people).find(p=>normLogin(p.login)===myLogin);return p?p.id:""};
function vHome(){
  if(!me||!S.people[me])return `<p class="hello">Bom dia!</p><p class="empty" style="padding-top:8px">${isAdmin?`Seu usuário ainda não está ligado a ninguém da Equipe. Cadastre-se na aba Equipe com o usuário ${esc(myLogin)}, ou escolha uma pessoa em "Ver como".`:`Escolha seu nome em "Ver como", lá em cima.`}${people().length?"":" Antes, cadastre a equipe na aba Equipe."}</p>`;
  const P=S.people[me],t=Object.values(S.tasks),td=today(),wk=addDays(td,7),srt=(a,b)=>(a.due||"9999").localeCompare(b.due||"9999");
  const mine=t.filter(x=>x.ownerId===me&&act(x)).sort(srt),team=teamOf(me);
  const late=mine.filter(isLate),week=mine.filter(x=>!isLate(x)&&okDate(x.due)&&x.due<=wk),later=mine.filter(x=>!isLate(x)&&!(okDate(x.due)&&x.due<=wk));
  const ap=t.filter(x=>x.status==="aguardando"&&canApprove(x)).sort(srt);
  const tLate=t.filter(x=>x.ownerId!==me&&team.has(x.ownerId)&&isLate(x)).sort(srt);
  const mineWait=t.filter(x=>x.ownerId===me&&x.status==="aguardando");
  const D=["domingo","segunda","terça","quarta","quinta","sexta","sábado"][new Date().getDay()];
  const g=[["late","Minhas atrasadas",late],["","Minhas para esta semana",week],["wait","Para eu aprovar",ap],["late","Atrasadas da minha equipe",tLate],["","Minhas mais adiante",later],["wait","Minhas esperando aprovação",mineWait]].filter(x=>x[2].length);
  const agd=S.agendas[me+"_"+td],keys=(agd?.items||[]).filter(i=>i.key).sort((a,b)=>String(a.hora).localeCompare(String(b.hora)));
  const agBox=`<section class="grp"><h2><span>Minhas tarefas do dia (agenda)</span><span>${keys.filter(i=>i.done).length}/${keys.length}</span></h2>${keys.length?keys.map(i=>`<div class="ag key ${i.done?"ok":""}"><b>${esc(i.hora)}</b><span class="agt">${esc(i.txt)}</span><div class="agb"><button class="ib ck" data-hdone="${esc(i.id)}" aria-pressed="${!!i.done}" aria-label="Feita">✓</button></div></div>`).join(""):`<p class="empty" style="padding:12px 0">${agd&&(agd.items||[]).length?"Marque de 2 a 4 atividades da agenda como tarefas do dia.":"Você ainda não planejou seu dia."} <a href="#agenda">Abrir minha agenda</a></p>`}</section>`;
  return `<p class="hello">Olá, ${esc(String(P.name).split(" ")[0])}</p><p class="sub">${esc(LVN[P.role]||"")}${P.loja?" · "+esc(LJN(P.loja)):""} · ${D}, ${esc(fmt(td))}</p>
  <div class="stats"><div class="stat late"><b>${late.length}</b><span>atrasadas</span></div><div class="stat"><b>${week.length}</b><span>vencem na semana</span></div><div class="stat wait"><b>${ap.length}</b><span>para aprovar</span></div><div class="stat late"><b>${tLate.length}</b><span>atrasadas da equipe</span></div></div>`
  +agBox+(g.length?g.map(([c,h,l])=>`<section class="grp ${c}"><h2><span>${h}</span><span>${l.length}</span></h2>${l.map(x=>taskRow(x)).join("")}</section>`).join(""):`<p class="empty">Tudo em dia. Nenhuma tarefa 5W2H aberta para você.</p>`);
}
function vLojas(){
  const t=Object.values(S.tasks);
  const rows=LOJAS.map(l=>{const x=t.filter(y=>y.loja===l),op=x.filter(act),lt=op.filter(isLate),dn=x.filter(y=>y.status==="concluida"),ok=dn.filter(y=>!okDate(y.due)||(y.doneAt||y.requestedAt||"")<=y.due),wt=x.filter(y=>y.status==="aguardando").length;
    const pct=dn.length?Math.round(ok.length/dn.length*100):null;
    return `<tr data-loja="${esc(l)}"><td><b>${esc(LJN(l))}</b></td><td class="n">${op.length}</td><td class="n">${lt.length?`<b class="r">${lt.length}</b>`:"0"}</td><td class="n">${wt}</td><td class="n">${pct===null?"–":pct+"%"}${pct===null?"":`<div class="meter"><i style="width:${pct}%"></i></div>`}</td></tr>`}).join("");
  return `<h2 class="lvl-h" style="margin-top:36px">Tarefas por loja</h2><p class="sub">Toque numa unidade para ver as tarefas dela. "No prazo" é a parte das concluídas que foi entregue até o prazo.</p>
  <table class="lt"><thead><tr><th>Unidade</th><th class="n">Abertas</th><th class="n">Atras.</th><th class="n">Aprov.</th><th class="n">No prazo</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function taskRow(t,small){
  const p=S.people[t.ownerId],m=S.meetings[t.meetingId],wa=waLink(t);
  let side="";
  if(t.status==="afazer"||t.status==="andamento")side=`<select class="pill" data-st="${esc(t.id)}" data-s="${esc(t.status)}" aria-label="Andamento">${ST.slice(0,2).map(([k,n])=>`<option value="${k}" ${t.status===k?"selected":""}>${n}</option>`).join("")}</select><button class="btn sm ok" data-fin="${esc(t.id)}">Concluí</button>${isLate(t)&&wa?`<a class="btn sm" href="${esc(wa)}" target="_blank" rel="noopener">Cobrar no WhatsApp</a>`:""}`;
  else if(t.status==="aguardando")side=canApprove(t)?`<button class="btn sm pri" data-apr="${esc(t.id)}">Aprovar</button><button class="btn sm" data-rej="${esc(t.id)}">Devolver</button>`:`<span class="flag b">Aguardando ${esc(approverOf(t)?pName(approverOf(t)):"aprovação")}</span>`;
  else side=`<span class="flag g">Aprovada${t.approvedBy?" por "+esc(pName(t.approvedBy)):""}</span>`;
  return `<div class="row ${isLate(t)?"late":isSoon(t)?"soon":t.status==="aguardando"?"wait":t.status==="concluida"?"done":""}">${dayCell(t.due)}
  <div><button class="tt" data-edit="${esc(t.id)}">${esc(t.what)}</button>
  ${t.why?`<div class="why"><i>Por quê:</i> ${esc(t.why)}</div>`:""}${t.kpi?`<div class="why"><i>Indicador:</i> ${esc(t.kpi)}</div>`:""}
  <div class="meta"><span><em>${esc(pName(t.ownerId))}</em>${p?" · "+esc(LVN[p.role]||""):""}</span>${t.loja||t.setor?`<span class="tag">${esc([LJN(t.loja||""),t.setor].filter(Boolean).join(" · "))}</span>`:""}${!small&&m?`<span>Reunião: ${esc(m.title)}</span>`:""}${isLate(t)?`<span class="flag r">atrasada</span>`:""}${t.returnNote?`<span class="flag r">Devolvida: ${esc(t.returnNote)}</span>`:""}</div></div>
  <div class="st">${side}</div></div>`;
}

function filtered(){
  let t=Object.values(S.tasks);
  if(F.scope==="minhas"&&me)t=t.filter(x=>x.ownerId===me);
  if(F.scope==="equipe"&&me){const s=teamOf(me);t=t.filter(x=>s.has(x.ownerId))}
  if(F.scope==="aprovar")t=t.filter(x=>x.status==="aguardando"&&(!me||canApprove(x)));
  if(F.q){const q=F.q.toLowerCase();t=t.filter(x=>[x.what,x.why,x.kpi,pName(x.ownerId)].join(" ").toLowerCase().includes(q))}
  if(F.loja)t=t.filter(x=>x.loja===F.loja);if(F.setor)t=t.filter(x=>x.setor===F.setor);
  if(F.who){const s=F.team?teamOf(F.who):new Set([F.who]);t=t.filter(x=>s.has(x.ownerId))}
  if(F.mt)t=t.filter(x=>x.meetingId===F.mt);
  return t.sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999"));
}
function vTasks(){
  if(!F.scope)F.scope=me?"minhas":"todas";
  const o=(v,l,c)=>`<option value="${esc(v)}" ${c===v?"selected":""}>${esc(l)}</option>`;
  const nAp=Object.values(S.tasks).filter(x=>x.status==="aguardando"&&(!me||canApprove(x))).length;
  const chips=[["minhas","Minhas"],["equipe","Minha equipe"],["aprovar","Para aprovar"+(nAp?" ("+nAp+")":"")],["todas","Todas"]].filter(c=>me||c[0]==="todas"||c[0]==="aprovar");
  const t=filtered(),td=today(),wk=addDays(td,7),act=x=>x.status==="afazer"||x.status==="andamento";
  const g=[["late","Atrasadas",t.filter(isLate)],["","Próximos 7 dias",t.filter(x=>act(x)&&!isLate(x)&&okDate(x.due)&&x.due<=wk)],["","Mais adiante",t.filter(x=>act(x)&&okDate(x.due)&&x.due>wk)],["","Sem prazo",t.filter(x=>act(x)&&!okDate(x.due))],["wait","Aguardando aprovação",t.filter(x=>x.status==="aguardando")]];
  if(F.done)g.push(["","Concluídas",t.filter(x=>x.status==="concluida").reverse()]);
  const gs=g.filter(x=>x[2].length),nF=[F.loja,F.setor,F.who,F.done].filter(Boolean).length;
  return `<div class="chips" role="group" aria-label="Mostrar">${chips.map(([k,n])=>`<button class="chip" data-scope="${k}" aria-pressed="${F.scope===k}">${n}</button>`).join("")}</div>
  <div class="srch"><input type="search" id="fq" placeholder="Buscar tarefa ou pessoa" value="${esc(F.q)}" aria-label="Buscar"><button class="btn" id="bFil" aria-expanded="${!!F.open}">Filtrar${nF?" ("+nF+")":""}</button></div>
  ${F.open?`<div class="fpanel"><div class="filters">
  <select id="floja" aria-label="Loja">${o("","Todas as lojas",F.loja)}${LOJAS.map(l=>o(l,LJN(l),F.loja)).join("")}</select>
  <select id="fsetor" aria-label="Setor">${o("","Todos os setores",F.setor)}${setores().map(l=>o(l,l,F.setor)).join("")}</select>
  <select id="fwho" aria-label="Pessoa">${o("","Todas as pessoas",F.who)}${people().map(p=>o(p.id,pLabel(p),F.who)).join("")}</select>
  <label class="chk"><input type="checkbox" id="fteam" ${F.team?"checked":""}> e equipe</label>
  <label class="chk"><input type="checkbox" id="fdone" ${F.done?"checked":""}> mostrar concluídas</label></div>
  <div class="acts" style="padding-bottom:12px"><button class="btn pri sm" id="bFilOk">Aplicar</button><button class="btn sm" id="bFilClr">Limpar</button></div></div>`:""}`
  +(gs.length?gs.map(([c,h,l])=>`<section class="grp ${c}"><h2><span>${h}</span><span>${l.length}</span></h2>${l.map(x=>taskRow(x)).join("")}</section>`).join("")
  :`<p class="empty">${!Object.keys(S.tasks).length?"Nenhuma tarefa ainda. Cadastre as pessoas, registre uma reunião e anote ou grave o que foi combinado.":F.scope==="aprovar"?"Nada esperando sua aprovação.":"Nenhuma tarefa aberta aqui."}</p>`);
}

const noAI=`<span class="sub">A IA ainda não está ligada neste app. Você pode criar as tarefas à mão.</span>`;
const noMic=`<p class="sub">A gravação funciona no Chrome do Android. No iPhone, toque no microfone do teclado dentro da caixa abaixo para ditar, ou cole o texto.</p>`;
function vMeets(){
  if(openMeet&&S.meetings[openMeet])return vMeet(S.meetings[openMeet]);
  const ms=Object.values(S.meetings).sort((a,b)=>b.date.localeCompare(a.date));
  if(!ms.length)return `<p class="empty">Nenhuma reunião registrada. Toque em "Nova reunião" para abrir a ata, gravar e receber as tarefas sugeridas.</p>`;
  return ms.map(m=>{const t=Object.values(S.tasks).filter(x=>x.meetingId===m.id),d=t.filter(x=>x.status==="concluida").length,l=t.filter(isLate).length,pct=t.length?Math.round(d/t.length*100):0;
    return `<div class="card">${dayCell(m.date)}<div><button class="tt" data-meet="${esc(m.id)}">${esc(m.title)}</button>
    <div class="meta">${m.loja?`<span class="tag">${esc(LJN(m.loja))}</span>`:""}<span>Conduzida por ${esc(pName(m.leaderId))}</span><span>${t.length} tarefa${t.length===1?"":"s"}, ${d} concluída${d===1?"":"s"}</span>${l?`<span class="flag r">${l} atrasada${l===1?"":"s"}</span>`:""}</div>
    <div class="bar"><i style="width:${pct}%"></i></div></div><div class="st"><button class="btn sm" data-meet="${esc(m.id)}">Abrir</button></div></div>`}).join("");
}
function vMeet(m){
  const t=Object.values(S.tasks).filter(x=>x.meetingId===m.id).sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999"));
  return `<button class="back" data-meet="">← Todas as reuniões</button>
  <div class="mt">${dayCell(m.date)}<h2>${esc(m.title)}</h2><div class="meta">${m.loja?`<span class="tag">${esc(LJN(m.loja))}</span>`:""}<span>Conduzida por ${esc(pName(m.leaderId))}</span>${(m.participants||[]).length?`<span>Participantes: ${esc(m.participants.map(pName).join(", "))}</span>`:""}</div>
  <div class="acts" style="margin-top:10px"><button class="btn sm" data-emeet="${esc(m.id)}">Editar reunião</button><button class="btn sm pri" data-addt="${esc(m.id)}">+ Tarefa manual</button></div></div>
  <section class="panel"><h3>Gravação e ata</h3>${dict?recBtn("reunião"):noMic}
  <textarea id="trans" rows="7" placeholder="O que foi falado na reunião aparece aqui. Você também pode digitar ou colar.">${esc(m.transcript||"")}</textarea>
  <div class="acts" style="margin-top:8px">${sample?`<button class="btn pri" id="bSug" ${sugBusy?"disabled":""}>${sugBusy?"Lendo a reunião…":"Sugerir tarefas"}</button>${sugBusy?`<button class="btn" id="bSugStop">Parar</button>`:""}`:noAI}</div>
  <div id="sugs">${sugHTML()}</div></section>
  <section class="panel"><h3>Tarefas desta reunião (${t.length})</h3>${t.length?t.map(x=>taskRow(x,1)).join(""):`<p class="empty" style="padding:8px 0">Nenhuma tarefa ainda.</p>`}</section>`;
}
function sugHTML(){
  if(!sugg.length)return"";
  const o=(v,l,c)=>`<option value="${esc(v)}" ${c===v?"selected":""}>${esc(l)}</option>`;
  return `<p class="sub" style="margin-top:12px">Revise, ajuste e marque as que quer criar.</p>`+sugg.map((s,i)=>`<div class="sug ${s.on?"on":""}" data-i="${i}">
  <label class="chk"><input type="checkbox" data-son="${i}" ${s.on?"checked":""}> <b>Criar esta tarefa</b></label>
  <input data-sf="what" data-i="${i}" value="${esc(s.what)}" aria-label="O quê">
  <input data-sf="why" data-i="${i}" value="${esc(s.why)}" placeholder="Por quê (qual meta)" aria-label="Por quê">
  <input data-sf="kpi" data-i="${i}" value="${esc(s.kpi)}" placeholder="Indicador" aria-label="Indicador">
  <div class="two"><select data-sf="ownerId" data-i="${i}" aria-label="Responsável">${o("","Responsável…",s.ownerId)}${people().map(p=>o(p.id,pLabel(p),s.ownerId)).join("")}</select><input type="date" data-sf="due" data-i="${i}" value="${esc(s.due)}" aria-label="Prazo"></div></div>`).join("")
  +`<div class="acts" style="margin-top:10px"><button class="btn pri" id="bSugAdd">Criar ${sugg.filter(s=>s.on).length} tarefa(s)</button><button class="btn" id="bSugX">Descartar sugestões</button></div>`;
}

/* agenda do dia */
let agDirty=false,agTimer=null;
const agKey=()=>(AG.pid||me)+"_"+(AG.date||today());
const agDoc=()=>S.agendas[agKey()]||{id:agKey(),personId:AG.pid||me,date:AG.date||today(),transcript:"",items:[]};
function agSave(patch,quiet){const a=agDoc();put("agendas",{...a,...patch,id:agKey(),personId:AG.pid||me,date:AG.date||today(),updatedAt:new Date().toISOString()},quiet)}
function saveAgTrans(){const e=$("#agTrans");if(!e)return;clearTimeout(agTimer);agDirty=false;if((agDoc().transcript||"")!==e.value)agSave({transcript:e.value},true)}
function vAgenda(){
  if(!AG.pid)AG.pid=me;if(!AG.date)AG.date=today();
  const o=(v,l,c)=>`<option value="${esc(v)}" ${c===v?"selected":""}>${esc(l)}</option>`;
  const head=`<p class="hello">Agenda do dia</p><p class="sub">Planeje o dia hora a hora logo cedo e escolha de 2 a 4 atividades como tarefas do dia.</p>
  <div class="filters"><select id="agP" aria-label="Pessoa">${o("","Escolha a pessoa",AG.pid)}${people().map(p=>o(p.id,pLabel(p),AG.pid)).join("")}</select>
  <button class="btn sm" data-agd="-1" aria-label="Dia anterior">←</button><input type="date" id="agD" value="${esc(AG.date)}" aria-label="Data"><button class="btn sm" data-agd="1" aria-label="Próximo dia">→</button>${AG.date!==today()?`<button class="btn sm" data-agd="0">Hoje</button>`:""}</div>`;
  if(!AG.pid||!S.people[AG.pid])return head+`<p class="empty">Escolha a pessoa para ver ou montar a agenda.</p>`;
  const a=agDoc(),items=[...(a.items||[])].sort((x,y)=>String(x.hora).localeCompare(String(y.hora))),nk=items.filter(i=>i.key).length;
  const rows=items.map(i=>`<div class="ag ${i.key?"key":""} ${i.done?"ok":""}"><input type="time" data-ah="${esc(i.id)}" value="${esc(i.hora)}" aria-label="Hora"><input class="agt" data-at="${esc(i.id)}" value="${esc(i.txt)}" aria-label="Atividade" maxlength="200">
  <div class="agb"><button class="ib" data-akey="${esc(i.id)}" aria-pressed="${!!i.key}" title="Tarefa do dia" aria-label="Tarefa do dia">★</button><button class="ib ck" data-hdone="${esc(i.id)}" aria-pressed="${!!i.done}" aria-label="Feita">✓</button><button class="ib" data-adel="${esc(i.id)}" aria-label="Remover">×</button></div></div>`).join("");
  const msg=!items.length?"":nk<2?`<div class="warnbox">Marque com ★ de 2 a 4 atividades como tarefas do dia (agora: ${nk}).</div>`:nk>4?`<div class="warnbox">São ${nk} tarefas do dia. O combinado é de 2 a 4.</div>`:`<div class="okbox">${nk} tarefas do dia escolhidas, ${items.filter(i=>i.key&&i.done).length} feitas.</div>`;
  return head+`<section class="panel"><h3>Fale o seu dia</h3>${dict?recBtn("meu dia"):`<p class="sub">No iPhone, use o microfone do teclado dentro da caixa abaixo.</p>`}
  <textarea id="agTrans" rows="4" placeholder="Ex.: Às 7h confiro a abertura dos caixas, às 8h reviso a ruptura da mercearia, às 10h reunião com o açougue…">${esc(a.transcript||"")}</textarea>
  <div class="acts" style="margin-top:8px">${sample?`<button class="btn pri" id="bAgSug" ${AG.busy?"disabled":""}>${AG.busy?"Montando a agenda…":"Montar agenda pela fala"}</button>${AG.busy?`<button class="btn" id="bAgStop">Parar</button>`:""}`:noAI}</div></section>
  <section class="panel"><h3>Agenda de ${esc(pName(AG.pid))} · ${esc(fmt(AG.date))}</h3>${msg}${rows||`<p class="empty" style="padding:8px 0">Nenhuma atividade ainda. Fale o seu dia ou adicione abaixo.</p>`}
  <form class="agadd" id="agAdd"><input type="time" name="h" required value="${esc(nextHour(items))}" aria-label="Hora"><input name="t" required maxlength="200" placeholder="Nova atividade" aria-label="Nova atividade"><button class="btn">Adicionar</button></form></section>`;
}
function nextHour(items){const l=items.length?String(items[items.length-1].hora||"07:00"):"06:00";const h=Math.min(23,(parseInt(l)||6)+1);return pad(h)+":00"}
function agItems(fn){const a=agDoc();agSave({items:fn([...(a.items||[]).map(i=>({...i}))])})}
const aiErr=(e,what)=>{const c=e&&e.code;if(c==="cancelled")return;toast(c==="rate_limited"?"Muitos pedidos agora. Tente em alguns minutos.":c==="invalid_json"?"Não consegui entender a resposta. Tente de novo.":c==="not_member"?"Seu e-mail não está liberado para usar a IA.":c==="network"?"Sem internet agora. Tente de novo.":"Não foi possível "+what+" agora. Tente de novo.")};
async function agSuggest(){
  saveAgTrans();const txt=(agDoc().transcript||$("#agTrans")?.value||"").trim();
  if(txt.length<20){toast("Fale ou escreva seu dia antes.");return}
  const P=S.people[AG.pid];
  const prompt=`Você organiza a agenda diária de um ${LVN[P?.role]||"gestor"} de supermercado${P?.loja?" (loja "+LJN(P.loja)+")":""}. Data: ${AG.date}.
O texto abaixo é o que a pessoa falou sobre o que vai fazer hoje (pode ter erros de reconhecimento de voz):
"""${txt.slice(-20000)}"""
Transforme em agenda hora a hora. Use horários no formato HH:MM; se a pessoa não disse o horário, distribua de forma razoável ao longo do expediente, na ordem em que falou. Escreva cada atividade curta, começando com verbo. Marque como tarefaDoDia de 2 a 4 atividades mais importantes para o resultado da loja.
Responda apenas com um array JSON assim: [{"hora":"07:00","atividade":"Conferir abertura dos caixas","tarefaDoDia":true}]`;
  AG.busy=true;AG.ctl=new AbortController();render();
  try{const r=await sample.json(prompt,{signal:AG.ctl.signal});
    const arr=(Array.isArray(r)?r:[]).slice(0,30).map(x=>({id:uid(),hora:/^\d{1,2}:\d{2}$/.test(String(x.hora||""))?String(x.hora).padStart(5,"0"):"",txt:String(x.atividade||"").slice(0,200),key:!!x.tarefaDoDia,done:false})).filter(x=>x.txt);
    if(arr.length){agItems(it=>it.concat(arr));toast(arr.length+" atividade(s) na agenda")}else toast("Não encontrei atividades no texto.");
  }catch(e){aiErr(e,"montar")}
  AG.busy=false;render();
}

/* metas de faturamento */
const BRL=n=>Number(n||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL",maximumFractionDigits:0});
const parseBRL=v=>{const t=String(v||"").replace(/[^\d,.-]/g,"");if(!t)return 0;const n=t.includes(",")?t.replace(/\./g,"").replace(",","."):t.replace(/\.(?=\d{3}(\D|$))/g,"");return Math.max(0,Math.round(Number(n)||0))};
const curMonth=()=>today().slice(0,7);
const prevMonth=m=>{const[y,mm]=m.split("-").map(Number);const d=new Date(y,mm-2,1);return d.getFullYear()+"-"+pad(d.getMonth()+1)};
const MESL=m=>{const[y,mm]=m.split("-").map(Number);return ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"][mm-1]+" de "+y};
const metaDoc=()=>S.metas[metaMonth]||{id:metaMonth,global:0,respId:"",lojas:{}};
function metaSave(patch){const m=metaDoc();put("metas",{...m,...patch,id:metaMonth})}
function vMetas(){
  if(!metaMonth)metaMonth=curMonth();
  const m=metaDoc(),L=m.lojas||{},sum=LOJAS_META.reduce((a,l)=>a+(+L[l]?.meta||0),0),real=LOJAS_META.reduce((a,l)=>a+(+L[l]?.real||0),0);
  const dirs=people().filter(p=>p.role==="diretor"||p.role==="gerente_geral");
  const diff=m.global-sum,pctG=m.global?Math.round(real/m.global*100):0;
  const o=(v,l,c)=>`<option value="${esc(v)}" ${c===v?"selected":""}>${esc(l)}</option>`;
  const rows=LOJAS_META.map(l=>{const x=L[l]||{},pc=x.meta?Math.round((+x.real||0)/x.meta*100):null,sh=m.global&&x.meta?Math.round(x.meta/m.global*1000)/10:null;
    return `<tr><td><b>${esc(l)}</b>${sh!==null?`<div class="sub" style="font-size:12px">${String(sh).replace(".",",")}% da meta</div>`:""}</td><td><input class="money" inputmode="numeric" data-mm="${l}" value="${x.meta?esc(BRL(x.meta)):""}" placeholder="R$ 0" aria-label="Meta ${l}"></td><td><input class="money" inputmode="numeric" data-mr="${l}" value="${x.real?esc(BRL(x.real)):""}" placeholder="R$ 0" aria-label="Realizado ${l}"></td><td class="n">${pc===null?"–":`<b>${pc}%</b><div class="meter"><i style="width:${Math.min(100,pc)}%"></i></div>`}</td></tr>`}).join("");
  return `<p class="hello">Meta de faturamento</p><p class="sub">O diretor comercial responde pela meta total; ela é distribuída entre as lojas. O CD (F07) não tem meta de venda.</p>
  <div class="filters"><input type="month" id="mMonth" value="${esc(metaMonth)}" aria-label="Mês"><select id="mResp" aria-label="Responsável pela meta total">${o("","Responsável pela meta total",m.respId||"")}${dirs.map(p=>o(p.id,pLabel(p),m.respId||"")).join("")}</select></div>
  <label style="display:grid;gap:4px;font-weight:600;font-size:14px;max-width:420px">Meta total de ${esc(MESL(metaMonth))}<input class="money" inputmode="numeric" id="mGlobal" value="${m.global?esc(BRL(m.global)):""}" placeholder="R$ 0" style="font-size:24px;font-weight:800;text-align:left"></label>
  <div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="stat"><b>${pctG}%</b><span>atingido · ${esc(BRL(real))}</span></div><div class="stat ${diff?"late":""}"><b style="font-size:clamp(20px,3vw,30px)">${esc(BRL(Math.abs(diff)))}</b><span>${diff>0?"falta distribuir":diff<0?"distribuído a mais":"tudo distribuído"}</span></div></div>
  <div class="acts" style="margin-top:12px"><button class="btn sm" id="mEq">Dividir igual entre as lojas</button><button class="btn sm" id="mPrev">Usar proporção do mês anterior</button></div>
  <div class="scroll"><table class="lt mtab"><thead><tr><th>Loja</th><th class="n">Meta</th><th class="n">Realizado</th><th class="n">Atingido</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function metaDistribute(kind){
  const m=metaDoc();if(!m.global){toast("Informe a meta total primeiro.");return}
  let w=LOJAS_META.map(()=>1);
  if(kind==="prev"){const p=S.metas[prevMonth(metaMonth)];const pw=LOJAS_META.map(l=>+(p?.lojas?.[l]?.real||p?.lojas?.[l]?.meta||0));if(pw.some(x=>x>0))w=pw;else{toast("O mês anterior não tem valores. Dividi igual.")}}
  const tw=w.reduce((a,b)=>a+b,0),L={...(m.lojas||{})};let acc=0;
  LOJAS_META.forEach((l,i)=>{const v=i===LOJAS_META.length-1?m.global-acc:Math.round(m.global*w[i]/tw);acc+=v;L[l]={...(L[l]||{}),meta:v}});
  metaSave({lojas:L});toast("Meta distribuída entre as lojas");
}

function vPeople(){
  const ps=people();
  const head=isManager?`<div class="filters"><button class="btn pri" id="bPerson">Nova pessoa</button><button class="btn" id="bImport">Importar planilha</button><button class="btn" id="bSetores">Setores</button></div><p class="sub">Só entra no app quem tem usuário e senha cadastrados aqui. Se alguém esquecer a senha, abra a ficha da pessoa e defina uma nova.</p>`:`<p class="sub">Só a gerência (diretores e gerente geral) cadastra pessoas e senhas.</p>`;
  if(!ps.length)return head+`<p class="empty">Cadastre a equipe: usuário e senha, cargo, loja, setor, a quem responde e o WhatsApp.</p>`;
  const ORD=["diretor","gerente_geral","coordenador","gerente","supervisor","comprador","lider","colaborador"];
  const areaOf=p=>nivel(p.loja)==="rede"?(setCfg().rede.includes(p.setor)?p.setor:"Sem setor"):"Operacional";
  const areas=[...setCfg().rede,"Sem setor"],lojaRank=l=>{const i=LOJAS.indexOf(l||"Rede");return l==="Rede"||!l?-1:i};
  return head+areas.map(ar=>{const l=ps.filter(p=>areaOf(p)===ar).sort((x,y)=>ORD.indexOf(x.role)-ORD.indexOf(y.role)||lojaRank(x.loja)-lojaRank(y.loja)||String(x.name).localeCompare(String(y.name),"pt"));if(!l.length)return"";
    return `<h2 class="lvl-h">${esc(ar)} <small class="sub">${l.length}</small></h2>`+l.map(p=>{const t=Object.values(S.tasks).filter(x=>x.ownerId===p.id&&(x.status==="afazer"||x.status==="andamento")),late=t.filter(isLate).length;
    return `<div class="person" style="border-left:6px solid ${ROLE_COR[p.role]||"var(--line)"};padding-left:12px"><div><button class="tt" data-eperson="${esc(p.id)}">${esc(p.name)}</button><div class="meta"><span class="rl" style="color:${ROLE_COR[p.role]||"inherit"}">${esc(p.titulo||LVN[p.role]||"")}</span><span class="tag">${esc([LJN(p.loja||""),p.setor].filter(Boolean).join(" · "))}</span>${p.carteira?`<span>Compras: ${esc(p.carteira)}</span>`:""}${S.people[p.managerId]?`<span>Responde a ${esc(pName(p.managerId))}</span>`:""}${p.login?`<span>usuário: ${esc(p.login)}</span>`:`<span class="flag r">sem usuário: não consegue entrar</span>`}${p.phone?"":`<span>sem WhatsApp</span>`}</div></div>
    <button class="btn sm" data-seep="${esc(p.id)}">${t.length} aberta${t.length===1?"":"s"}${late?`, <span style="color:var(--red)">${late} atrasada${late===1?"":"s"}</span>`:""}</button></div>`}).join("")}).join("")
    +`<p class="sub" style="margin-top:18px">${ORD.map(k=>[k,LVN[k]]).map(([k,n])=>`<span style="display:inline-flex;align-items:center;gap:6px;margin-right:14px"><i style="width:12px;height:12px;background:${ROLE_COR[k]};display:inline-block"></i>${n}</span>`).join("")}</p>`;
}

function view(){const h=location.hash.slice(1);return NAV.some(n=>n[0]===h)?h:"meudia"}
let ptrDown=false,pendR=false;
addEventListener("pointerdown",()=>{ptrDown=true},true);
addEventListener("pointerup",()=>{ptrDown=false;if(pendR)setTimeout(()=>{if(pendR){pendR=false;render()}},0)},true);
addEventListener("pointercancel",()=>{ptrDown=false},true);
function render(){
  if($("#app").hidden)return;
  if(ptrDown){pendR=true;return}pendR=false;
  stats();const v=view();
  const ae=document.activeElement,keep=ae&&ae.id&&(ae.id==="fq"||ae.id==="trans"||ae.id==="agTrans")?[ae.id,ae.selectionStart,ae.selectionEnd,ae.scrollTop]:null;
  const tr=$("#trans");const draft=tr?tr.value:null;const atr=$("#agTrans"),adraft=atr&&agDirty?atr.value:null;
  $("#main").innerHTML=v==="meudia"?vHome():v==="agenda"?vAgenda():v==="metas"?vMetas()+vLojas():v==="reunioes"?vMeets():v==="pessoas"?vPeople():vTasks();
  const tr2=$("#trans");if(tr2&&draft!==null&&transDirty)tr2.value=draft;const atr2=$("#agTrans");if(atr2&&adraft!==null)atr2.value=adraft;
  if(keep){const e=$("#"+keep[0]);if(e){e.focus();try{e.setSelectionRange(keep[1],keep[2])}catch(x){}e.scrollTop=keep[3]}}
}
let transDirty=false,transTimer=null;
function saveTrans(){const m=S.meetings[openMeet],e=$("#trans");if(!m||!e)return;clearTimeout(transTimer);transDirty=false;if((m.transcript||"")!==e.value)put("meetings",{...m,transcript:e.value},true)}

/* alerta ao abrir */
function maybeAlert(){
  if(alerted||!me||!S.people[me])return;alerted=true;
  const late=Object.values(S.tasks).filter(x=>x.ownerId===me&&isLate(x)),ap=Object.values(S.tasks).filter(x=>x.status==="aguardando"&&canApprove(x));
  const teamLate=Object.values(S.tasks).filter(x=>x.ownerId!==me&&teamOf(me).has(x.ownerId)&&isLate(x));
  if(!late.length&&!ap.length&&!teamLate.length)return;
  dlg.innerHTML=`<div class="f alert"><h3>Atenção, ${esc(S.people[me].name.split(" ")[0])}</h3>
  ${late.length?`<p><b style="color:var(--red)">Você tem ${late.length} tarefa${late.length>1?"s":""} atrasada${late.length>1?"s":""}:</b></p><ul>${late.map(t=>`<li>${esc(t.what)} <span class="sub">(prazo ${esc(fmt(t.due))})</span></li>`).join("")}</ul>`:""}
  ${teamLate.length?`<p><b>Sua equipe tem ${teamLate.length} tarefa${teamLate.length>1?"s":""} atrasada${teamLate.length>1?"s":""}.</b></p>`:""}
  ${ap.length?`<p><b style="color:var(--blue)">${ap.length} tarefa${ap.length>1?"s":""} esperando sua aprovação.</b></p>`:""}
  <div class="fa"><span></span><div class="r"><button class="btn" data-x>Fechar</button><button class="btn pri" id="goA">Ver agora</button></div></div></div>`;
  dlg.showModal();dlg.querySelector("[data-x]").onclick=()=>dlg.close();
  $("#goA").onclick=()=>{dlg.close();location.hash="meudia";render()};
}

/* formulários */
const dlg=$("#dlg");
const opt=(v,l,c)=>`<option value="${esc(v)}" ${c===v?"selected":""}>${esc(l)}</option>`;
const actions=e=>`<div class="fa">${e?`<button type="button" class="btn del" data-del>Excluir</button>`:"<span></span>"}<div class="r"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri">Salvar</button></div></div>`;
function openForm(html,onSubmit,onDelete){
  dlg.innerHTML=html;dlg.showModal();const f=dlg.querySelector("form");
  f.addEventListener("submit",e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));d._parts=[...f.querySelectorAll("input[name=part]:checked")].map(i=>i.value);if(onSubmit(d)!==false)dlg.close()});
  f.querySelector("[data-x]").onclick=()=>dlg.close();
  const b=f.querySelector("[data-del]");if(b)b.onclick=()=>{if(b.dataset.sure){onDelete();dlg.close()}else{b.dataset.sure=1;b.textContent="Confirmar exclusão"}};
  const fs=()=>{if(f.loja&&f.setor){const cur=f.setor.value;f.setor.innerHTML=setOpts(f.loja.value,setores(f.loja.value).includes(cur)?cur:"")}};if(f.loja)f.loja.addEventListener("change",fs);
  const ow=f.querySelector("[name=ownerId]");if(ow)ow.onchange=()=>{const p=S.people[ow.value];if(p){if(p.loja)f.loja.value=p.loja;fs();if(p.setor)f.setor.innerHTML=setOpts(f.loja.value,p.setor)}};
}
function taskForm(id,preMeet){
  const m=S.meetings[preMeet];
  const t=S.tasks[id]||{what:"",why:"",kpi:"",ownerId:"",due:addDays(today(),7),loja:m?.loja||"",setor:"",status:"afazer",meetingId:preMeet||""};
  const ms=Object.values(S.meetings).sort((a,b)=>b.date.localeCompare(a.date));
  openForm(`<form class="f"><h3>${id?"Editar tarefa":"Nova tarefa"}</h3>
  <label>O que fazer<input name="what" required maxlength="200" value="${esc(t.what)}"></label>
  <label>Por que fazer <small>qual meta queremos atingir</small><input name="why" maxlength="300" value="${esc(t.why)}" placeholder="Ex.: reduzir a fila para bater a meta de 4 min de espera"></label>
  <label>Indicador que vai mexer<input name="kpi" maxlength="120" value="${esc(t.kpi)}" placeholder="Ex.: tempo médio de fila, quebra, ruptura"></label>
  <div class="two"><label>Quem<select name="ownerId" required>${opt("","Escolha…",t.ownerId)}${people().map(p=>opt(p.id,pLabel(p),t.ownerId)).join("")}</select></label>
  <label>Até quando<input type="date" name="due" required value="${esc(t.due)}"></label></div>
  <div class="two"><label>Loja<select name="loja">${opt("","—",t.loja)}${LOJAS.map(l=>opt(l,LJN(l),t.loja)).join("")}</select></label>
  <label>Setor<select name="setor">${setOpts(t.loja,t.setor)}</select></label></div>
  <label>Reunião de origem<select name="meetingId">${opt("","Fora de reunião",t.meetingId)}${ms.map(x=>opt(x.id,x.title+" · "+fmt(x.date),t.meetingId)).join("")}</select></label>
  ${people().length?"":`<p class="sub">Cadastre pessoas na aba Equipe para escolher o responsável.</p>`}
  ${actions(!!id)}</form>`,
  d=>{put("tasks",{...t,id:id||uid(),what:d.what.trim(),why:d.why.trim(),kpi:d.kpi.trim(),ownerId:d.ownerId,due:d.due,loja:d.loja,setor:d.setor,meetingId:d.meetingId,createdAt:t.createdAt||new Date().toISOString(),createdBy:t.createdBy||me});toast("Tarefa salva")},
  ()=>{del("tasks",id);toast("Tarefa excluída")});
}
function meetForm(id){
  const m=S.meetings[id]||{title:"",date:today(),loja:S.people[me]?.loja||"",leaderId:me,participants:[]};
  openForm(`<form class="f"><h3>${id?"Editar reunião":"Nova reunião"}</h3>
  <label>Assunto<input name="title" required maxlength="160" value="${esc(m.title)}" placeholder="Ex.: Reunião semanal de gerentes"></label>
  <div class="two"><label>Data<input type="date" name="date" required value="${esc(m.date)}"></label><label>Loja<select name="loja">${opt("","—",m.loja)}${LOJAS.map(l=>opt(l,LJN(l),m.loja)).join("")}</select></label></div>
  <label>Quem conduz<select name="leaderId">${opt("","—",m.leaderId)}${people().map(p=>opt(p.id,pLabel(p),m.leaderId)).join("")}</select></label>
  <label>Participantes</label><div class="parts">${people().map(p=>`<label><input type="checkbox" name="part" value="${esc(p.id)}" ${(m.participants||[]).includes(p.id)?"checked":""}>${esc(p.name)}</label>`).join("")||`<span class="sub">Nenhuma pessoa cadastrada.</span>`}</div>
  ${actions(!!id)}</form>`,
  d=>{const nid=id||uid();put("meetings",{...m,id:nid,title:d.title.trim(),date:d.date,loja:d.loja,leaderId:d.leaderId,participants:d._parts});if(!id){openMeet=nid;sugg=[];location.hash="reunioes"}render();toast("Reunião salva")},
  ()=>{del("meetings",id);openMeet=null;toast("Reunião excluída. As tarefas continuam na lista.")});
}
function personForm(id){
  const p=S.people[id]||{name:"",login:"",role:"colaborador",loja:"",setor:"",managerId:"",phone:""},ex=id?teamOf(id):new Set();
  if(!isManager){toast("Só a gerência altera a Equipe.");return}
  const online=mode==="db";
  openForm(`<form class="f"><h3>${id?"Editar pessoa":"Nova pessoa"}</h3>
  <label>Nome<input name="name" required maxlength="100" value="${esc(p.name)}"></label>
  <div class="two"><label>Usuário <small>para entrar no app</small><input name="login" required maxlength="40" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="ex.: paulo.f01" value="${esc(p.login||"")}" ${p.login&&online?"readonly":""}></label>
  <label>${p.login?"Nova senha <small>deixe em branco para manter</small>":"Senha inicial <small>mínimo 6</small>"}<input name="password" type="text" autocomplete="off" autocapitalize="none" minlength="6" maxlength="72" ${p.login||!online?"":"required"}></label></div>
  <div class="two"><label>Cargo<select name="role">${LV.map(([k,n])=>opt(k,n,p.role)).join("")}</select></label><label>WhatsApp <small>com DDD</small><input name="phone" inputmode="tel" maxlength="20" value="${esc(p.phone)}" placeholder="(41) 99999-0000"></label></div>
  <div class="two"><label>Loja<select name="loja">${opt("","—",p.loja)}${LOJAS.map(l=>opt(l,LJN(l),p.loja)).join("")}</select></label><label>Setor<select name="setor">${setOpts(p.loja,p.setor)}</select></label></div>
  <label>Carteira de compras <small>só para compradores</small><select name="carteira">${opt("","—",p.carteira||"")}${CARTEIRAS.map(c=>opt(c,c,p.carteira||"")).join("")}</select></label>
  <label>Responde a <small>é quem aprova as tarefas desta pessoa</small><select name="managerId">${opt("","Ninguém (topo)",p.managerId)}${people().filter(x=>!ex.has(x.id)).map(x=>opt(x.id,pLabel(x),p.managerId)).join("")}</select></label>
  <p class="err" id="pErr" role="alert" style="color:var(--red);font-weight:600;margin:0"></p>
  ${actions(!!id)}</form>`,
  d=>{const login=normLogin(d.login),pw=d.password||"";
    const err=t=>{$("#pErr").textContent=t;return false};
    if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(login))return err("Usuário: de 3 a 40 letras sem acento, números, ponto ou traço.");
    if(Object.values(S.people).some(x=>x.id!==id&&normLogin(x.login)===login))return err("Esse usuário já é de outra pessoa.");
    if(pw&&pw.length<6)return err("A senha precisa ter pelo menos 6 caracteres.");
    const nid=id||uid();
    const save=()=>{put("people",{...p,id:nid,name:d.name.trim(),login,role:d.role,phone:d.phone.trim(),loja:d.loja,setor:d.setor,carteira:d.carteira||"",managerId:d.managerId});if(login===myLogin){me=nid;AG.pid=nid}};
    if(!online||!pw){save();toast("Pessoa salva");return}
    const btn=dlg.querySelector("button.pri");btn.disabled=true;btn.textContent="Salvando…";
    B.users.set(login,pw).then(r=>{save();dlg.close();toast(r.created?"Login criado. Passe o usuário e a senha para "+d.name.trim().split(" ")[0]+".":"Senha trocada")})
      .catch(e=>{btn.disabled=false;btn.textContent="Salvar";err(e.code==="not_manager"?"Só a gerência pode criar logins.":"Não foi possível criar o login agora. Tente de novo.")});
    return false},
  ()=>{del("people",id);if(online&&p.login)B.users.remove(p.login).catch(()=>{});toast("Pessoa excluída")});
}

/* importar a equipe de uma planilha (colar do Excel ou arquivo .csv) */
const nrm=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
const COLS={name:["nome"],login:["usuario","login","user"],password:["senha","senha inicial","password"],role:["cargo","funcao"],loja:["loja","unidade","filial"],setor:["setor","departamento"],chefe:["chefe","responde a","gestor","lider","superior"],phone:["whatsapp","telefone","celular","fone"],carteira:["carteira","carteira de compras"]};
function parseSheet(txt){
  txt=String(txt||"").replace(/^\uFEFF/,"").replace(/\r/g,"");const lines=txt.split("\n").filter(l=>l.trim());if(lines.length<2)return{rows:[],err:"Cole o cabeçalho e pelo menos uma linha."};
  const sep=lines[0].includes("\t")?"\t":lines[0].split(";").length>lines[0].split(",").length?";":",";
  const split=l=>{const out=[];let cur="",q=false;for(let i=0;i<l.length;i++){const c=l[i];if(c==='"'){if(q&&l[i+1]==='"'){cur+='"';i++}else q=!q}else if(c===sep&&!q){out.push(cur);cur=""}else cur+=c}out.push(cur);return out.map(x=>x.trim())};
  const head=split(lines[0]).map(nrm),idx={};
  for(const k in COLS)idx[k]=head.findIndex(h=>COLS[k].some(n=>h===n||h.startsWith(n)));
  if(idx.name<0||idx.login<0)return{rows:[],err:"A primeira linha precisa ter pelo menos as colunas Nome e Usuário."};
  const roleOf=v=>{const t=nrm(v);if(!t)return"colaborador";const f=LV.find(([k,n])=>nrm(n)===t||k===t.replace(/\s+/g,"_"));if(f)return f[0];if(t.includes("gerente geral"))return"gerente_geral";for(const[k,n]of LV)if(k!=="gerente_geral"&&t.startsWith(nrm(n).slice(0,5)))return k;return null};
  const lojaOf=v=>{const t=String(v||"").toUpperCase().replace(/\s/g,"");if(!t)return"";const m=t.match(/^F?0*(\d{1,2})/);if(t.startsWith("REDE"))return"Rede";if(m){const c="F"+String(+m[1]).padStart(2,"0");if(LOJAS.includes(c))return c}return null};
  const setorOf=v=>{const t=nrm(v);if(!t)return"";if(t.includes("caixa"))return"Frente de caixa";if(t.startsWith("opera"))return"Operacional";if(t.startsWith("admin"))return"Administrativo";if(t.includes("repos"))return"Reposição";const f=setores().find(x=>nrm(x)===t||nrm(x).startsWith(t)||t.startsWith(nrm(x).split(" ")[0]));return f||null};
  const cartOf=v=>{const t=nrm(v);if(!t)return"";return CARTEIRAS.find(x=>nrm(x).startsWith(t.slice(0,5)))||null};
  const g=(r,k)=>idx[k]>=0?(r[idx[k]]||""):"";
  const rows=lines.slice(1).map(l=>{const r=split(l),e=[],w=[];
    const o={name:g(r,"name"),login:normLogin(g(r,"login")),password:g(r,"password"),roleTxt:g(r,"role"),role:roleOf(g(r,"role")),loja:lojaOf(g(r,"loja")),setor:setorOf(g(r,"setor")),chefe:g(r,"chefe"),phone:g(r,"phone"),carteira:cartOf(g(r,"carteira"))};
    if(!o.name)e.push("sem nome");if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(o.login))e.push("usuário inválido");
    if(o.password&&o.password.length<6)e.push("senha com menos de 6");if(o.role===null){w.push("cargo "+o.roleTxt+" conta como Colaborador");o.role="colaborador"}
    if(o.loja===null){w.push("loja em branco");o.loja=""}if(o.setor===null){w.push("setor em branco");o.setor=""}if(o.carteira===null)o.carteira="";
    o.e=e;o.w=w;return o}).filter(o=>o.name||o.login);
  const seen={};for(const o of rows){if(seen[o.login])o.e.push("usuário repetido");seen[o.login]=1}
  return{rows};
}
function importForm(){
  if(!isManager){toast("Só a gerência altera a Equipe.");return}
  let parsed={rows:[]};
  dlg.innerHTML=`<form class="f"><h3>Importar planilha</h3>
  <p class="sub">No Excel, selecione o cabeçalho e as linhas, copie e cole abaixo. Colunas: <b>Nome, Usuário, Senha, Cargo, Loja, Setor, Chefe, WhatsApp, Carteira</b>. Nome e Usuário são obrigatórios. Em Chefe, use o usuário ou o nome do chefe. Também dá para escolher um arquivo .csv.</p>
  <textarea id="impTxt" rows="7" placeholder="Nome&#9;Usuário&#9;Senha&#9;Cargo&#9;Loja&#9;Setor&#9;Chefe&#9;WhatsApp"></textarea>
  <input type="file" id="impFile" accept=".csv,.txt,text/csv,text/plain" aria-label="Arquivo CSV">
  <div id="impPrev"></div><p class="err" id="impErr" role="alert" style="color:var(--red);font-weight:600;margin:0"></p>
  <div class="fa"><span class="sub" id="impProg"></span><div class="r"><button type="button" class="btn" data-x>Cancelar</button><button class="btn pri" id="impGo" disabled>Importar</button></div></div></form>`;
  dlg.showModal();const f=dlg.querySelector("form");f.querySelector("[data-x]").onclick=()=>dlg.close();
  const show=()=>{parsed=parseSheet($("#impTxt").value);$("#impErr").textContent=parsed.err||"";const r=parsed.rows,bad=r.filter(o=>o.e.length);
    const exists=o=>Object.values(S.people).some(p=>normLogin(p.login)===o.login);
    $("#impPrev").innerHTML=r.length?`<p class="sub"><b>${r.length}</b> pessoa(s): ${r.filter(o=>!o.e.length&&!exists(o)).length} novas, ${r.filter(o=>!o.e.length&&exists(o)).length} já cadastradas (serão atualizadas), ${bad.length} com problema (serão puladas).</p><div class="scroll" style="max-height:220px;overflow:auto"><table class="lt"><thead><tr><th>Nome</th><th>Usuário</th><th>Cargo</th><th>Loja</th><th>Situação</th></tr></thead><tbody>${r.map(o=>`<tr><td>${esc(o.name)}</td><td>${esc(o.login)}</td><td>${esc(LVN[o.role]||"")}</td><td>${esc(LJN(o.loja))}</td><td>${o.e.length?`<b class="r">${esc(o.e.join(", "))}</b>`:(exists(o)?"atualizar":"nova")+(o.w.length?" · "+esc(o.w.join(", ")):"")}${!o.e.length&&!o.password&&!exists(o)?" · sem senha":""}</td></tr>`).join("")}</tbody></table></div>`:"";
    $("#impGo").disabled=!r.some(o=>!o.e.length)};
  $("#impTxt").addEventListener("input",show);
  $("#impFile").onchange=e=>{const file=e.target.files[0];if(!file)return;const rd=new FileReader();rd.onload=()=>{let t=String(rd.result||"");if(/\uFFFD/.test(t)){const r2=new FileReader();r2.onload=()=>{$("#impTxt").value=String(r2.result||"");show()};r2.readAsText(file,"windows-1252");return}$("#impTxt").value=t;show()};rd.readAsText(file,"utf-8")};
  f.addEventListener("submit",async e=>{e.preventDefault();const ok=parsed.rows.filter(o=>!o.e.length);if(!ok.length)return;
    const go=$("#impGo");go.disabled=true;let n=0,logins=0,fail=[];
    const byLogin={};for(const p of Object.values(S.people))if(p.login)byLogin[normLogin(p.login)]=p.id;
    for(const o of ok)if(!byLogin[o.login])byLogin[o.login]=uid();
    const findBoss=c=>{const t=normLogin(c);if(!t)return"";if(byLogin[t])return byLogin[t];const nn=nrm(c),hit=x=>nrm(x.name)===nn||nrm(x.name).startsWith(nn+" ");const byName=ok.find(hit);if(byName)return byLogin[byName.login];const p=Object.values(S.people).find(hit);return p?p.id:""};
    for(const o of ok){
      $("#impProg").textContent=`Cadastrando ${n+1} de ${ok.length}…`;
      if(o.password&&mode==="db"){try{await B.users.set(o.login,o.password);logins++}catch(err){fail.push(o.name);continue}}
      const id=byLogin[o.login],old=S.people[id]||{};const boss=findBoss(o.chefe);
      put("people",{...old,id,name:o.name,login:o.login,role:o.role,titulo:o.roleTxt&&nrm(o.roleTxt)!==nrm(LVN[o.role])?o.roleTxt:(old.titulo||""),loja:o.loja||old.loja||"",setor:o.setor||old.setor||"",carteira:o.carteira||old.carteira||"",phone:o.phone||old.phone||"",managerId:boss&&boss!==id?boss:(old.managerId||"")},true);n++;
    }
    render();dlg.close();
    toast(`${n} pessoa(s) cadastrada(s), ${logins} login(s) criado(s)`+(fail.length?`. Falhou: ${fail.slice(0,3).join(", ")}${fail.length>3?"…":""}`:""));
  });
}

function setoresForm(){
  if(!isManager){toast("Só a gerência altera os setores.");return}
  const c=setCfg(),used=new Set([...Object.values(S.people).map(p=>p.setor),...Object.values(S.tasks).map(t=>t.setor)].filter(Boolean));
  const ta=(n,l,h)=>`<label>${l} <small>${h}</small><textarea name="${n}" rows="5">${esc(c[n].join("\n"))}</textarea></label>`;
  openForm(`<form class="f"><h3>Setores</h3><p class="sub">Um setor por linha, na ordem em que devem aparecer. Renomear ou apagar não muda quem já está no setor; ajuste essas pessoas e tarefas depois.</p>
  ${ta("rede","Rede","para quem tem loja Rede: diretoria e escritório")}${ta("loja","Supermercados","F01, F03, F05, F09 e F11")}${ta("cd","Centro de distribuição","F07")}
  <p class="sub">Em uso hoje: ${esc([...used].join(", ")||"nenhum")}</p>${actions(false)}</form>`,
  d=>{const L=k=>[...new Set(String(d[k]).split("\n").map(x=>x.trim().slice(0,60)).filter(Boolean))];const v={rede:L("rede"),loja:L("loja"),cd:L("cd")};
    if(!v.rede.length||!v.loja.length||!v.cd.length){toast("Deixe pelo menos um setor em cada grupo.");return false}
    put("config",{id:"setores",...v});toast("Setores salvos")});
}
function rejectForm(t){
  openForm(`<form class="f"><h3>Devolver tarefa</h3><p class="sub">${esc(t.what)}</p><label>O que falta<input name="note" required maxlength="200"></label>${actions(false)}</form>`,
  d=>{put("tasks",{...t,status:"andamento",returnNote:d.note.trim(),requestedAt:""});toast("Tarefa devolvida para "+pName(t.ownerId))});
}

/* sugestão de tarefas pela IA */
async function suggest(){
  const m=S.meetings[openMeet];saveTrans();const txt=(m?.transcript||$("#trans")?.value||"").trim();
  if(txt.length<40){toast("Grave ou escreva mais da reunião antes de pedir sugestões.");return}
  const ps=people().map(p=>({id:p.id,nome:p.name,cargo:LVN[p.role],loja:p.loja,setor:p.setor}));
  const prompt=`Você ajuda um supermercado a transformar a transcrição de uma reunião em tarefas no formato 5W2H enxuto.
Data da reunião: ${m.date}. Hoje: ${today()}. Loja: ${m.loja||"não informada"}.
Pessoas cadastradas (use o id exato no campo responsavelId; deixe "" se não der para saber):
${JSON.stringify(ps)}
Transcrição (pode ter erros de reconhecimento de voz):
"""${txt.slice(-60000)}"""
Liste somente compromissos concretos combinados na reunião. Responda apenas com um array JSON, em português, assim:
[{"oQue":"ação curta começando com verbo","porQue":"motivo e meta que a ação ajuda a atingir","indicador":"indicador que vai mexer","responsavelId":"id ou vazio","prazo":"AAAA-MM-DD ou vazio"}]
Se um prazo for relativo (ex.: "até sexta"), converta para data a partir da data da reunião. Se não houver tarefas, responda [].`;
  sugBusy=true;sugCtl=new AbortController();render();
  try{const r=await sample.json(prompt,{signal:sugCtl.signal});
    const arr=Array.isArray(r)?r:[];
    sugg=arr.slice(0,30).map(x=>({on:true,what:String(x.oQue||"").slice(0,200),why:String(x.porQue||"").slice(0,300),kpi:String(x.indicador||"").slice(0,120),ownerId:S.people[String(x.responsavelId||"")]?String(x.responsavelId):"",due:okDate(x.prazo)?String(x.prazo):addDays(m.date,7)})).filter(x=>x.what);
    toast(sugg.length?sugg.length+" tarefa(s) sugerida(s)":"Nenhuma tarefa encontrada na conversa.");
  }catch(e){aiErr(e,"sugerir")}
  sugBusy=false;render();
}
function addSugg(){const m=S.meetings[openMeet];let n=0;
  for(const s of sugg.filter(s=>s.on&&s.what)){const p=S.people[s.ownerId];put("tasks",{id:uid(),what:s.what,why:s.why,kpi:s.kpi,ownerId:s.ownerId,due:s.due,loja:p?.loja||m.loja||"",setor:p?.setor||"",status:"afazer",meetingId:m.id,createdAt:new Date().toISOString(),createdBy:me});n++}
  sugg=[];render();toast(n+" tarefa(s) criada(s)")}

/* gravação */
function recBtn(what){const live=recState!=="idle";return `<button class="recbig ${live?"":"idle"}" id="bRec" aria-label="${live?"Parar gravação":"Gravar "+what}">${live?`<b id="recT">${recClock()}</b><span>Parar</span>`:"<b>● Gravar</b><span>"+what+"</span>"}</button><p class="reccap">${live?"Gravando. Fale normalmente; o texto aparece abaixo.":"Toque para gravar. A fala vira texto automaticamente."}</p><div class="partial" id="partial">${esc(partial)}</div>`}
let recStart=0,recTick=null;
const recClock=()=>{const s=recStart?Math.floor((Date.now()-recStart)/1000):0;return (s>=3600?Math.floor(s/3600)+":":"")+pad(Math.floor(s/60)%60)+":"+pad(s%60)};
function toggleRec(){
  if(!dict)return;
  if(recState!=="idle"){dict.stop().catch(()=>{});return}
  dict.start({language:"pt-BR"}).catch(e=>{const c=e&&e.code;if(c==="not_granted")toast("Microfone não permitido. Libere nas configurações do navegador, ou digite o texto.");else{toast("Gravação indisponível neste celular. Use o microfone do teclado.");dict=null;render()}});
}

/* eventos */
$("#bTask").onclick=()=>taskForm(null,view()==="reunioes"&&openMeet?openMeet:"");
$("#bMeet").onclick=()=>meetForm();
$("#meSel").onchange=e=>{me=e.target.value;try{localStorage.setItem(LK+"-me",me)}catch(x){}F.scope="";AG.pid=me;alerted=false;render();maybeAlert()};
$("#bOut").onclick=async()=>{try{await B.auth.signOut()}catch(e){}try{for(const k of Object.keys(localStorage))if(k.startsWith("castelo-"))localStorage.removeItem(k)}catch(e){}location.reload()};
$("#bClear").onclick=e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent="Confirmar: apagar exemplos";return}
  for(const c in S)for(const x of Object.values(S[c]))if(x.sample)del(c,x.id);if(me&&!S.people[me])me="";b.textContent="Apagar exemplos";delete b.dataset.sure;toast("Exemplos apagados")};
const main=$("#main");
main.addEventListener("click",e=>{if(e.target.closest("input,select"))return;const tr=e.target.closest("tr[data-loja]");if(tr){Object.assign(F,{loja:tr.dataset.loja,scope:"todas",who:"",setor:""});location.hash="tarefas";return}const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.edit)taskForm(d.edit);else if(d.scope){F.scope=d.scope;render()}
  else if(d.meet!==undefined){if(openMeet)saveTrans();openMeet=d.meet||null;sugg=[];render();scrollTo(0,0)}
  else if(d.emeet)meetForm(d.emeet);else if(d.addt)taskForm(null,d.addt);
  else if(d.fin){const t=S.tasks[d.fin];put("tasks",{...t,status:"aguardando",requestedAt:today(),returnNote:""});toast(approverOf(t)?"Enviada para "+pName(approverOf(t))+" aprovar":"Enviada para aprovação")}
  else if(d.apr){const t=S.tasks[d.apr];put("tasks",{...t,status:"concluida",approvedBy:me,doneAt:today()});toast("Conclusão aprovada")}
  else if(d.rej)rejectForm(S.tasks[d.rej]);
  else if(b.id==="bPerson")personForm();else if(b.id==="bImport")importForm();else if(b.id==="bSetores")setoresForm();else if(d.eperson)personForm(d.eperson);
  else if(d.seep){F.who=d.seep;F.team=false;F.scope="todas";location.hash="tarefas"}
  else if(b.id==="bRec")toggleRec();else if(b.id==="bSug")suggest();else if(b.id==="bSugStop")sugCtl?.abort();
  else if(b.id==="bFil"||b.id==="bFilOk"){F.open=!F.open;render()}else if(b.id==="bFilClr"){Object.assign(F,{loja:"",setor:"",who:"",team:true,done:false});render()}
  else if(d.agd!==undefined){saveAgTrans();AG.date=d.agd==="0"?today():addDays(AG.date||today(),+d.agd);render()}
  else if(d.akey)agItems(it=>it.map(i=>i.id===d.akey?{...i,key:!i.key}:i));
  else if(d.hdone){const pid=view()==="meudia"?me:(AG.pid||me),date=view()==="meudia"?today():(AG.date||today());const k=pid+"_"+date,a=S.agendas[k];if(a)put("agendas",{...a,items:(a.items||[]).map(i=>i.id===d.hdone?{...i,done:!i.done}:i)})}
  else if(d.adel)agItems(it=>it.filter(i=>i.id!==d.adel));
  else if(b.id==="bAgSug")agSuggest();else if(b.id==="bAgStop")AG.ctl?.abort();
  else if(b.id==="mEq")metaDistribute("eq");else if(b.id==="mPrev")metaDistribute("prev");
  else if(b.id==="bSugAdd")addSugg();else if(b.id==="bSugX"){sugg=[];render()}});
main.addEventListener("change",e=>{const t=e.target,d=t.dataset;
  if(t.id==="agP"){saveAgTrans();AG.pid=t.value;render();return}if(t.id==="agD"){saveAgTrans();if(okDate(t.value))AG.date=t.value;render();return}if(t.id==="agTrans"){saveAgTrans();return}
  if(d.ah){agItems(it=>it.map(i=>i.id===d.ah?{...i,hora:t.value}:i));return}if(d.at){agItems(it=>it.map(i=>i.id===d.at?{...i,txt:t.value.trim()}:i));return}
  if(t.id==="mMonth"){if(/^\d{4}-\d{2}$/.test(t.value))metaMonth=t.value;render();return}if(t.id==="mResp"){metaSave({respId:t.value});return}
  if(t.id==="mGlobal"){metaSave({global:parseBRL(t.value)});return}
  if(d.mm||d.mr){const l=d.mm||d.mr,m=metaDoc(),L={...(m.lojas||{})};L[l]={...(L[l]||{}),[d.mm?"meta":"real"]:parseBRL(t.value)};metaSave({lojas:L});return}
  if(d.st){const x=S.tasks[d.st];if(x)put("tasks",{...x,status:t.value});return}
  if(d.son!==undefined){sugg[+d.son].on=t.checked;render();return}
  if(d.sf){sugg[+d.i][d.sf]=t.value;return}
  const map={floja:"loja",fsetor:"setor",fwho:"who"};if(map[t.id]){F[map[t.id]]=t.value;render()}
  else if(t.id==="fteam"){F.team=t.checked;render()}else if(t.id==="fdone"){F.done=t.checked;render()}else if(t.id==="trans")saveTrans()});
main.addEventListener("submit",e=>{if(e.target.id==="agAdd"){e.preventDefault();const f=e.target;const h=f.h.value,t=f.t.value.trim();if(!t)return;agItems(it=>it.concat([{id:uid(),hora:h,txt:t,key:false,done:false}]));setTimeout(()=>$("#agAdd [name=t]")?.focus(),0)}});
main.addEventListener("input",e=>{const t=e.target;if(t.id==="fq"){F.q=t.value;render()}else if(t.id==="trans"){transDirty=true;clearTimeout(transTimer);transTimer=setTimeout(saveTrans,2500)}else if(t.id==="agTrans"){agDirty=true;clearTimeout(agTimer);agTimer=setTimeout(saveAgTrans,2500)}else if(t.dataset.sf)sugg[+t.dataset.i][t.dataset.sf]=t.value});
addEventListener("hashchange",()=>{if(view()!=="reunioes"&&openMeet){saveTrans()}saveAgTrans();render();scrollTo(0,0)});

/* instalar no celular */
let instEvt=null;
const instBtns=()=>[$("#bInstall"),$("#bInstall2")];
const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
const isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent);
addEventListener("beforeinstallprompt",e=>{e.preventDefault();instEvt=e;instBtns().forEach(b=>b.classList.add("on"))});
if(isIOS&&!standalone)instBtns().forEach(b=>b.classList.add("on"));
instBtns().forEach(b=>b.onclick=async()=>{
  if(instEvt){instEvt.prompt();const r=await instEvt.userChoice;instEvt=null;if(r.outcome==="accepted")instBtns().forEach(x=>x.classList.remove("on"));return}
  dlg.innerHTML=`<div class="f"><h3>Instalar no iPhone</h3><ol><li>Abra este endereço no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).</li><li>Toque em <b>Adicionar à Tela de Início</b> e em <b>Adicionar</b>.</li></ol><div class="fa"><span></span><button class="btn pri" data-x>Entendi</button></div></div>`;
  dlg.showModal();dlg.querySelector("[data-x]").onclick=()=>dlg.close();
});
if("serviceWorker" in navigator){
  // Versão nova publicada: o app troca sozinho e recarrega, sem precisar limpar nada.
  const had=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(had&&!reloaded){reloaded=true;location.reload()}});
  addEventListener("load",()=>navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(reg=>{
    const check=()=>reg.update().catch(()=>{});setInterval(check,5*60*1000);
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")check()});
  }).catch(()=>{}));
}

/* entrada */
const gate=$("#gate"),appEl=$("#app");
let gMode="in";
function showGate(msg){appEl.hidden=true;gate.hidden=false;$("#gErr").textContent=msg||"";}
function setMode(m){gMode=m;$("#gGo").textContent=m==="new"?"Salvar nova senha":"Entrar";$("#gPass").autocomplete=m==="in"?"current-password":"new-password";$("#gateSub").textContent=m==="new"?"Escolha a nova senha.":"Entre com o usuário e a senha que a gerência cadastrou para você.";$("#gEmail").closest("label").hidden=m==="new"}
$("#gateForm").addEventListener("submit",async e=>{e.preventDefault();const lg=normLogin($("#gEmail").value),pw=$("#gPass").value;
  if(gMode!=="new"&&lg.length<3){$("#gErr").textContent="Escreva seu usuário.";return}
  if(pw.length<6){$("#gErr").textContent="A senha tem pelo menos 6 caracteres.";return}
  const b=$("#gGo");b.disabled=true;$("#gErr").textContent="";
  try{
    if(gMode==="new"){await B.auth.setPassword(pw);history.replaceState(null,"",location.pathname);setMode("in");await enter();return}
    await B.auth.signIn(lg,pw);await enter();
  }catch(err){const m=String(err&&err.message||"");$("#gErr").textContent=/Invalid login/i.test(m)?"Usuário ou senha não conferem.":navigator.onLine?"Não foi possível entrar agora. Tente de novo.":"Sem internet agora."}
  finally{b.disabled=false}});

let started=false;
async function enter(){
  const s=await B.auth.session();if(!s){showGate();return}
  const em=String(s.user.email||"").toLowerCase();myLogin=em.endsWith("@castelo.app")?em.split("@")[0]:em.split("@")[0];
  let ok=false;try{ok=await B.auth.isMember()}catch(e){ok=navigator.onLine?false:true}
  if(!ok){await B.auth.signOut();showGate("O usuário "+myLogin+" ainda não está cadastrado na Equipe. Fale com a gerência.");return}
  gate.hidden=true;appEl.hidden=false;if(started){render();return}started=true;
  db=B.db;sample=B.configured?B.sample:null;dict=B.dict;mode="db";
  if(dict){
    dict.onState(({state})=>{if(state==="listening"&&!recStart){recStart=Date.now();clearInterval(recTick);recTick=setInterval(()=>{const e=$("#recT");if(e)e.textContent=recClock()},1000)}if(state==="idle"){recStart=0;clearInterval(recTick);partial="";saveTrans();saveAgTrans()}recState=state;render()});
    dict.onPartial(({text})=>{partial=text;const p=$("#partial");if(p)p.textContent=text});
    dict.onFinal(({text})=>{const e=$("#trans")||$("#agTrans");if(!e)return;e.value=(e.value?e.value:"")+(e.value?text:text.trimStart());e.scrollTop=e.scrollHeight;if(e.id==="trans"){transDirty=true;clearTimeout(transTimer);transTimer=setTimeout(saveTrans,4000)}else{agDirty=true;clearTimeout(agTimer);agTimer=setTimeout(saveAgTrans,4000)}});
  }
  isAdmin=false;B.auth.isManager().then(v=>{isManager=v;render()});
  const bar=$("#statusBar");const got={};const timer=setTimeout(()=>{bar.hidden=false;bar.textContent="Ainda carregando os dados. Se demorar, verifique a internet."},10000);
  render();
  for(const c of["people","meetings","tasks","agendas","metas","config"])db.collection(c).onSnapshot(snap=>{const o={};for(const d of snap.docs)o[d.id]={id:d.id,...d.data()};
      if(c==="meetings"&&transDirty&&openMeet&&o[openMeet])o[openMeet]={...o[openMeet],transcript:$("#trans")?.value??o[openMeet].transcript};
      if(c==="agendas"&&agDirty){const k=agKey();if(o[k])o[k]={...o[k],transcript:$("#agTrans")?.value??o[k].transcript}}
      S[c]=o;
      if(c==="people"){const mp=myPerson();isAdmin=!mp;if(mp&&(!me||!canSwitch()))me=mp;if(!me){try{const sv=localStorage.getItem(LK+"-me");if(sv&&S.people[sv])me=sv}catch(e){}}if(me&&!S.people[me])me=mp;if(!AG.pid)AG.pid=me}
      if(!snap.metadata.fromCache){got[c]=1;if(got.people&&got.meetings&&got.tasks&&got.agendas&&got.metas){clearTimeout(timer);bar.hidden=true;maybeAlert()}}render()},
    ()=>{clearTimeout(timer);bar.hidden=false;bar.textContent=navigator.onLine?"Não foi possível ler os dados agora. Recarregue mais tarde.":"Sem internet: mostrando o que estava salvo neste celular."});
}

/* início */
if(!B.configured){
  // Sem Supabase configurado: modo de demonstração, dados só neste aparelho.
  gate.hidden=true;appEl.hidden=false;isAdmin=true;isManager=true;loadLocal();try{me=localStorage.getItem(LK+"-me")||""}catch(e){}dict=B.dict;
  if(dict){dict.onState(({state})=>{recState=state;if(state==="listening"&&!recStart){recStart=Date.now();recTick=setInterval(()=>{const e=$("#recT");if(e)e.textContent=recClock()},1000)}if(state==="idle"){recStart=0;clearInterval(recTick);partial=""}render()});dict.onPartial(({text})=>{partial=text;const p=$("#partial");if(p)p.textContent=text});dict.onFinal(({text})=>{const e=$("#trans")||$("#agTrans");if(e){e.value+=text;e.dispatchEvent(new Event("input",{bubbles:true}))}})}
  $("#bOut").hidden=true;const bar=$("#statusBar");bar.hidden=false;bar.textContent="Modo de demonstração: o banco ainda não foi ligado, então os dados ficam só neste aparelho.";
  render();
}else{
  if(/type=recovery/.test(location.hash)){setMode("new");showGate()}
  else{setMode("in");B.auth.session().then(s=>s?enter():showGate()).catch(()=>showGate())}
  B.auth.onChange(s=>{if(s&&/type=recovery/.test(location.hash)){setMode("new");showGate()}});
}
}
