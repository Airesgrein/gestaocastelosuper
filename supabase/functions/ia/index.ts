// Função "ia": recebe um pedido do app e devolve a resposta do Claude.
// A chave da Anthropic fica só aqui, nos segredos do Supabase (ANTHROPIC_API_KEY).
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const MODEL = Deno.env.get("CLAUDE_MODEL") ?? "claude-opus-5-5";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  // Só quem está cadastrado no app pode usar a IA.
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: ok, error } = await sb.rpc("is_member");
  if (error || !ok) return json({ error: "not_member" }, 403);

  let prompt = "";
  try {
    prompt = String((await req.json()).prompt ?? "");
  } catch { /* corpo inválido */ }
  if (prompt.length < 10 || prompt.length > 300_000) return json({ error: "bad_prompt" }, 400);

  try {
    const res = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: "Você ajuda a gestão de uma rede de supermercados. Responda somente com o JSON pedido, sem texto antes ou depois.",
      messages: [{ role: "user", content: prompt }],
    } as any);
    if (res.stop_reason === "refusal") return json({ error: "refused" }, 422);
    const text = res.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    return json({ text });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: "rate_limited" }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "bad_key" }, 500);
    if (e instanceof Anthropic.APIError) return json({ error: "api", status: e.status }, 502);
    return json({ error: "unknown" }, 500);
  }
});
