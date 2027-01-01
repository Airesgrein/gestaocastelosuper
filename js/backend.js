// Liga o app ao Supabase (login e banco), à função de IA e ao reconhecimento de voz do navegador.
// Expõe window.Backend com a mesma forma que o app já usava: db.collection(c).doc(id).set/delete e onSnapshot.
(() => {
  const cfg = window.CASTELO_CONFIG || {};
  const configured = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);
  const sb = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true },
  }) : null;

  /* ---------- login ---------- */
  const auth = {
    configured,
    async session() { if (!sb) return null; const { data } = await sb.auth.getSession(); return data.session; },
    onChange(fn) { if (sb) sb.auth.onAuthStateChange((_e, s) => fn(s)); },
    // O usuário (ex.: paulo.f01) vira o e-mail interno paulo.f01@castelo.app, que nunca recebe mensagens.
    toEmail(login) { login = String(login || "").trim().toLowerCase(); return login.includes("@") ? login : login + "@castelo.app"; },
    async signIn(login, password) { const { error } = await sb.auth.signInWithPassword({ email: auth.toEmail(login), password }); if (error) throw error; },
    async setPassword(password) { const { error } = await sb.auth.updateUser({ password }); if (error) throw error; },
    async signOut() { await sb.auth.signOut(); },
    async isMember() { const { data, error } = await sb.rpc("is_member"); if (error) throw error; return !!data; },
    // As regras que deixam os relatórios da semana privados (supabase/evolucao.sql) já estão no banco?
    async privateNotes() { try { const { data, error } = await sb.rpc("relatorio_privado_v2"); return !error && data === true; } catch (e) { return false; } },
    // As regras das visitas (supabase/visitas.sql) já estão no banco?
    async visitasOk() { try { const { data, error } = await sb.rpc("visitas_ok"); return !error && data === true; } catch (e) { return false; } },
    // As regras das listas de produtos da semana (supabase/produtos-semana.sql) já estão no banco?
    async produtosOk() { try { const { data, error } = await sb.rpc("produtos_semana_ok"); return !error && data === true; } catch (e) { return false; } },
    async isManager() { const { data, error } = await sb.rpc("is_manager"); if (error) return false; return !!data; },
  };

  /* ---------- logins da equipe (só gerência) ---------- */
  async function callFn(name, body) {
    const s = await auth.session();
    const r = await fetch(cfg.SUPABASE_URL + "/functions/v1/" + name, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: cfg.SUPABASE_ANON_KEY, Authorization: "Bearer " + (s?.access_token || "") },
      body: JSON.stringify(body),
    });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) { const x = new Error(out.error || "erro"); x.code = out.error || "error"; throw x; }
    return out;
  }
  const users = {
    set: (login, password) => callFn("usuarios", { action: "set", login, password }),
    remove: login => callFn("usuarios", { action: "delete", login }),
  };

  /* ---------- banco: uma tabela "docs" (col, id, data) ---------- */
  const listeners = {};      // col -> [{cb, err}]
  const cache = {};          // col -> Map(id -> data)
  let channel = null;
  const emit = (col, fromCache) => {
    const m = cache[col]; if (!m) return;
    const snap = { docs: [...m].map(([id, data]) => ({ id, data: () => data })), metadata: { fromCache: !!fromCache } };
    for (const l of listeners[col] || []) l.cb(snap);
  };
  const LS = "castelo-cache-";
  const saveCache = col => { try { localStorage.setItem(LS + col, JSON.stringify([...cache[col]])) } catch (e) {} };
  const loadCache = col => { try { const a = JSON.parse(localStorage.getItem(LS + col) || "null"); if (a) cache[col] = new Map(a) } catch (e) {} };

  function ensureChannel() {
    if (channel || !sb) return;
    channel = sb.channel("docs-live").on("postgres_changes", { event: "*", schema: "public", table: "docs" }, p => {
      const row = p.eventType === "DELETE" ? p.old : p.new; if (!row || !row.col) return;
      const m = cache[row.col] || (cache[row.col] = new Map());
      if (p.eventType === "DELETE") m.delete(row.id); else m.set(row.id, row.data || {});
      saveCache(row.col); emit(row.col);
    }).subscribe(status => { if (status === "SUBSCRIBED") for (const c in listeners) load(c); });
  }
  async function load(col) {
    const out = new Map(); let from = 0; const step = 1000;
    for (;;) {
      const { data, error } = await sb.from("docs").select("id,data").eq("col", col).range(from, from + step - 1);
      if (error) throw error;
      for (const r of data) out.set(r.id, r.data || {});
      if (data.length < step) break; from += step;
    }
    cache[col] = out; saveCache(col); emit(col);
  }
  const err = e => { const x = new Error(e && e.message || "erro"); x.code = e && e.code; return x; };
  const db = {
    collection(col) {
      return {
        doc(id) {
          return {
            async set(body) {
              (cache[col] || (cache[col] = new Map())).set(id, body); saveCache(col);
              const { error } = await sb.from("docs").upsert({ col, id, data: body, updated_at: new Date().toISOString() });
              if (error) throw err(error);
            },
            async delete() {
              cache[col]?.delete(id); saveCache(col);
              const { error } = await sb.from("docs").delete().eq("col", col).eq("id", id);
              if (error) throw err(error);
            },
          };
        },
        onSnapshot(cb, onErr) {
          (listeners[col] || (listeners[col] = [])).push({ cb, err: onErr });
          loadCache(col); if (cache[col]) emit(col, true);
          ensureChannel();
          load(col).catch(e => onErr && onErr(e));
        },
      };
    },
  };

  /* ---------- IA ---------- */
  const sample = {
    async json(prompt, { signal } = {}) {
      const s = await auth.session();
      let r;
      try {
        r = await fetch(cfg.SUPABASE_URL + "/functions/v1/ia", {
          method: "POST", signal,
          headers: { "Content-Type": "application/json", apikey: cfg.SUPABASE_ANON_KEY, Authorization: "Bearer " + (s?.access_token || "") },
          body: JSON.stringify({ prompt }),
        });
      } catch (e) { const x = new Error("rede"); x.code = e.name === "AbortError" ? "cancelled" : "network"; throw x; }
      const body = await r.json().catch(() => ({}));
      if (!r.ok) {
        // 404: a função "ia" não foi publicada. BOOT_ERROR ou 5xx sem motivo: a função não sobe, quase sempre por falta da chave ANTHROPIC_API_KEY.
        const x = new Error(body.error || "erro"); x.status = r.status;
        x.code = r.status === 429 ? "rate_limited" : body.error || (r.status === 404 ? "not_deployed" : body.code === "BOOT_ERROR" || r.status >= 500 ? "not_ready" : "error");
        throw x;
      }
      const t = String(body.text || "");
      const a = t.indexOf("["), b = t.lastIndexOf("]");
      try { return JSON.parse(a >= 0 && b > a ? t.slice(a, b + 1) : t); }
      catch (e) { const x = new Error("json"); x.code = "invalid_json"; throw x; }
    },
  };

  /* ---------- voz (Web Speech API) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const dict = SR ? (() => {
    let rec = null, want = false, h = { state: () => {}, partial: () => {}, final: () => {} };
    const set = s => h.state({ state: s });
    return {
      onState(f) { h.state = f }, onPartial(f) { h.partial = f }, onFinal(f) { h.final = f },
      start({ language } = {}) {
        return new Promise((res, rej) => {
          rec = new SR(); rec.lang = language || "pt-BR"; rec.continuous = true; rec.interimResults = true; want = true;
          rec.onstart = () => { rec._on = true; set("listening"); res(); };
          rec.onresult = ev => {
            let interim = "";
            for (let i = ev.resultIndex; i < ev.results.length; i++) {
              const r = ev.results[i];
              if (r.isFinal) h.final({ text: " " + r[0].transcript.trim() }); else interim += r[0].transcript;
            }
            h.partial({ text: interim });
          };
          rec.onerror = e => {
            if (e.error === "not-allowed" || e.error === "service-not-allowed") { want = false; const x = new Error("mic"); x.code = "not_granted"; rej(x); }
          };
          // O Chrome para sozinho depois de um silêncio: recomeça enquanto a pessoa não tocar em Parar.
          rec.onend = () => { if (want) { try { rec.start() } catch (e) { want = false; rec._on = false; set("idle") } } else { rec._on = false; set("idle"); } };
          try { rec.start() } catch (e) { const x = new Error("mic"); x.code = "unavailable"; rej(x); }
        });
      },
      // Para de verdade: se o navegador (iPhone) não avisar que parou, força o fim depois de 1,5 s.
      async stop() { want = false; const r = rec; try { r && r.stop() } catch (e) {} setTimeout(() => { if (r === rec && r && r._on) { try { r.abort() } catch (e) {} r._on = false; set("idle"); } }, 1500); },
    };
  })() : null;

  // Nome, cargo e loja de todos, só para escolher quem convidar (função do banco em supabase/convites.sql).
  const directory = async () => { if (!sb) return []; const { data, error } = await sb.rpc("pessoas_convite"); if (error) throw error; return data || []; };

  // Minha liderança: tudo passa por funções do banco (supabase/lideranca.sql).
  const lid = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data; };

  // Histórico de vendas (supabase/vendas.sql). Fica fora do "docs": a tela só recebe os totais da loja escolhida.
  const vendas = sb ? {
    resumo: loja => lid("vendas_resumo", { p_loja: loja }),
    dias: (loja, de, ate) => lid("vendas_dias", { p_loja: loja, p_de: de, p_ate: ate }),
    lanca: (loja, setor, dia, valores) => lid("lanca_dia", { p_loja: loja, p_setor: setor, p_dia: dia, p_valores: valores }),
    async grava(rows) { const { error } = await sb.from("vendas").upsert(rows, { onConflict: "loja,dia,dep,cat" }); if (error) throw err(error); },
  } : null;

  // A quebra de cada dia (supabase/quebras.sql), no mesmo formato das vendas.
  const quebras = sb ? {
    resumo: loja => lid("quebras_resumo", { p_loja: loja }),
    dias: (loja, de, ate) => lid("quebras_dias", { p_loja: loja, p_de: de, p_ate: ate }),
    // Os produtos (supabase/quebras-produtos.sql): uma troca por mês, e a consulta só ao abrir a categoria.
    gravaProdutos: (mes, tipo, rows) => lid("quebras_produtos_grava", { p_mes: mes, p_tipo: tipo, p_rows: rows }),
    produtos: (loja, mes, dep) => lid("quebras_produtos_top", { p_loja: loja, p_mes: mes, p_dep: dep }),
    async grava(rows) { const { error } = await sb.from("quebras").upsert(rows, { onConflict: "loja,dia,dep,cat" }); if (error) throw err(error); },
  } : null;

  window.Backend = { auth, db, directory, lid, vendas, quebras, sample, dict, users, configured };
})();
