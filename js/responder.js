// Página do liderado: abre pelo link ou QR code do líder, sem login. Guarda no celular só um código sorteado, para não responder duas vezes.
(() => {
  const C = window.CASTELO_CONFIG, el = document.querySelector("#r"), tk = location.hash.slice(1), K = "castelo-resp";
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ROT = ["Nunca", "Raramente", "Às vezes", "Quase sempre", "Sempre"];
  let ap = ""; try { ap = localStorage.getItem(K) || "" } catch (e) {}
  if (!ap) { ap = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join(""); try { localStorage.setItem(K, ap) } catch (e) {} }
  let quem = null, i = -1, busy = false, erro = ""; const n = Array(21).fill(0);
  const rpc = async (f, b) => { const r = await fetch(C.SUPABASE_URL + "/rest/v1/rpc/" + f, { method: "POST", headers: { "Content-Type": "application/json", apikey: C.SUPABASE_ANON_KEY }, body: JSON.stringify(b) }); if (!r.ok) throw new Error(r.status); return r.json() };
  const msg = (t, s, b = "") => { el.innerHTML = `<p class="hello">${t}</p><p class="rt">${s}</p>${b}` };

  function draw() {
    if (i < 0) return msg("Como é o seu líder no dia a dia?", `Você vai responder sobre <b>${esc(quem.nome)}</b>. São 21 frases, com nota de 1 a 5, e leva poucos minutos.`,
      `<ul class="rl2"><li>O app não pede nem guarda o seu nome.</li><li>Seu líder, o chefe dele e a diretoria veem só uma cor para cada ponto e quantas pessoas responderam.</li><li>A cor é a média da equipe e já aparece na primeira resposta.</li></ul><button class="btn pri rb" data-go>Começar</button>`);
    if (i > 20) return msg("Tudo respondido", "Depois de enviar, não dá para mudar.", `${erro ? `<p class="err" role="alert">${erro}</p>` : ""}<button class="btn pri rb" data-env ${busy ? "disabled" : ""}>${busy ? "Enviando…" : "Enviar"}</button><button class="linkbtn" data-volta>Voltar</button>`);
    el.innerHTML = `<div class="rp"><i style="width:${(i + 1) / 21 * 100}%"></i></div><p class="sub">${i + 1} de 21</p><p class="rq">${esc(LID_PR[i][2])}</p>
    <div class="ro">${ROT.map((t, x) => `<button type="button" data-n="${x + 1}" aria-pressed="${n[i] === x + 1}"><b>${x + 1}</b>${t}</button>`).join("")}</div>${i ? `<button class="linkbtn" data-volta>Voltar</button>` : ""}`;
  }
  const fim = { ok: ["Obrigado!", "Sua resposta foi enviada, sem o seu nome. Pode fechar esta página."], repetida: ["Você já respondeu", "Este celular já respondeu sobre este líder neste trimestre."],
    link: ["Link não encontrado", "Peça ao seu líder para mostrar o QR code de novo."], cheio: ["Respostas encerradas", "Este líder já recebeu todas as respostas deste trimestre."] };
  async function envia() {
    busy = true; erro = ""; draw(); let r = "";
    try { r = await rpc("lid_responder", { p_token: tk, p_aparelho: ap, p_notas: n }) } catch (e) {}
    busy = false; if (fim[r]) return msg(...fim[r]); erro = navigator.onLine ? "Não foi possível enviar. Tente de novo." : "Sem internet. Tente de novo quando voltar."; draw();
  }
  el.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || busy) return;
    if (b.dataset.n) { n[i] = +b.dataset.n; i++; draw() } else if ("go" in b.dataset) { i = 0; draw() } else if ("volta" in b.dataset) { i--; draw() } else if ("env" in b.dataset) envia(); else if ("de" in b.dataset) abre();
  });
  async function abre() {
    msg("Abrindo…", "");
    try { quem = tk ? await rpc("lid_abrir", { p_token: tk }) : null } catch (e) { return msg("Não foi possível abrir", "Confira a internet e tente de novo.", `<button class="btn pri rb" data-de>Tentar de novo</button>`) }
    quem ? draw() : msg(...fim.link);
  }
  abre();
})();
