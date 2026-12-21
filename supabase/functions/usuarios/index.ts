// Função "usuarios": a gerência cria o login de cada pessoa, troca a senha ou remove o acesso.
// Ninguém precisa de e-mail: o usuário vira um endereço interno <usuario>@castelo.app, que nunca recebe mensagens.
import { createClient } from "npm:@supabase/supabase-js@2";

const DOMAIN = "castelo.app";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const loginOk = (s: string) => /^[a-z0-9][a-z0-9._-]{2,39}$/.test(s);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const asCaller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: ok, error: e1 } = await asCaller.rpc("is_manager");
  if (e1 || !ok) return json({ error: "not_manager" }, 403);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let body: Record<string, string> = {};
  try { body = await req.json(); } catch { /* corpo inválido */ }
  const action = String(body.action || "");
  const login = String(body.login || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!loginOk(login)) return json({ error: "bad_login" }, 400);
  const email = `${login}@${DOMAIN}`;

  // procura o usuário pelo e-mail interno
  const find = async () => {
    for (let page = 1; page < 50; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw error;
      const u = data.users.find((x) => x.email === email);
      if (u) return u;
      if (data.users.length < 200) return null;
    }
    return null;
  };

  try {
    if (action === "set") {
      if (password.length < 6) return json({ error: "short_password" }, 400);
      const u = await find();
      if (u) {
        const { error } = await admin.auth.admin.updateUserById(u.id, { password });
        if (error) throw error;
        return json({ ok: true, created: false });
      }
      const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) throw error;
      return json({ ok: true, created: true });
    }
    if (action === "delete") {
      const u = await find();
      if (u) { const { error } = await admin.auth.admin.deleteUser(u.id); if (error) throw error; }
      return json({ ok: true });
    }
    return json({ error: "bad_action" }, 400);
  } catch (e) {
    return json({ error: "auth", message: String((e as Error).message || e) }, 500);
  }
});
