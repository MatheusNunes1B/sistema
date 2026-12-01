import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { falhar, campo, resultado, registros } from "../server/registros.js";
import { cadastrar, convidar } from "../server/convites.js";
const opcoes = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};
const hash = (t) => createHash("sha256").update(t).digest("hex");
function cookie(res, t, req) {
  const secure = process.env.VERCEL || req.socket?.encrypted;
  res.setHeader(
    "Set-Cookie",
    "clinica=" +
      t +
      "; HttpOnly; SameSite=Strict; Path=/" +
      (secure ? "; Secure" : "") +
      (t ? "" : "; Max-Age=0"),
  );
}
async function corpo(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = req.body || "";
  if (!raw)
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 16000) falhar(413, "Formulário muito grande.");
    }
  try {
    return JSON.parse(raw);
  } catch {
    falhar(400, "Formulário inválido.");
  }
}
async function executar(req, res) {
  if (req.method !== "POST") falhar(405, "Use POST.");
  if (
    !req.headers["content-type"]?.startsWith("application/json") ||
    req.headers["sec-fetch-site"] === "cross-site"
  )
    falhar(403, "Origem inválida.");
  const d = await corpo(req);
  if (!d || typeof d !== "object") falhar(400, "Formulário inválido.");
  const cliente = () =>
    createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      opcoes,
    );

  if (d.acao === "cadastrar") return cadastrar(cliente(), d);
  if (d.acao === "login") {
    const auth = cliente().auth;
    const { data, error } = await auth.signInWithPassword({
      email: campo(d, "email", 254),
      password: typeof d.senha === "string" ? d.senha : "",
    });
    if (error) falhar(401, "E-mail ou senha inválidos");
    const id = data.user.id;
    await auth.signOut({ scope: "local" });
    const t = randomBytes(32).toString("hex");
    const p = await resultado(
      cliente()
        .from("perfis")
        .update({
          sessao_hash: hash(t),
          ultima_atividade: new Date().toISOString(),
        })
        .eq("id", id)
        .select("nome")
        .maybeSingle(),
    );
    if (!p) falhar(403, "Acesso restrito aos funcionários.");
    cookie(res, t, req);
    return p;
  }
  const token = (req.headers.cookie || "").match(
    /(?:^|;\s*)clinica=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  if (d.acao === "sair") {
    if (token)
      await resultado(
        cliente()
          .from("perfis")
          .update({ sessao_hash: null, ultima_atividade: null })
          .eq("sessao_hash", hash(token)),
      );
    cookie(res, "", req);
    return {};
  }
  if (!token) falhar(401, "Sessão expirada. Entre novamente.");
  const db = cliente();
  const p = (
    await resultado(
      db.rpc("validar_sessao", {
        token_hash: hash(token),
        tocar: d.acao !== "sessao",
      }),
    )
  )[0];
  if (!p) {
    cookie(res, "", req);
    falhar(401, "Sessão expirada. Entre novamente.");
  }
  if (["sessao", "atividade"].includes(d.acao))
    return { nome: p.nome, expira: Date.parse(p.ultima_atividade) + 1800000 };
  if (d.acao === "convidar") return convidar(d);
  return registros(db, d);
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    const data = await executar(req, res);
    res.statusCode = 200;
    res.end(JSON.stringify(data));
  } catch (e) {
    res.statusCode = e.status || 500;
    res.end(
      JSON.stringify({
        erro: e.status
          ? e.message
          : "Serviço indisponível. Confira a configuração do servidor.",
      }),
    );
  }
}
