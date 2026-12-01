import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { proteger, normalizar } from "../server/cpf.js";
const env = process.env;
const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
}).auth.admin;
const db = new pg.Client({ connectionString: env.DATABASE_URL });
const priv = new URL("../.privado/", import.meta.url);
const arquivo = new URL("contas.json", priv);
async function preparar() {
  await db.connect();
  await db.query("begin");
  await db.query(
    "select pg_advisory_xact_lock(hashtext('clinica-folha-seed'))",
  );
  await mkdir(priv, { recursive: true });
  let contas;
  try {
    contas = JSON.parse(await readFile(arquivo, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    contas = ["Marina Alves", "Caio Lima", "Lia Santos"].map((nome, i) => ({
      nome,
      email: "funcionario" + (i + 1) + "@clinica.example",
      senha: randomBytes(18).toString("base64url"),
    }));
    await writeFile(arquivo, JSON.stringify(contas, null, 2), {
      flag: "wx",
      mode: 0o600,
    });
  }
  const perfis = [];
  for (const c of contas) {
    const existing = await db.query(
      "select id from auth.users where lower(email)=lower($1)",
      [c.email],
    );
    let id = existing.rows[0]?.id;
    if (!id) {
      const { data, error } = await admin.createUser({
        email: c.email,
        password: c.senha,
        email_confirm: true,
        user_metadata: { nome: c.nome },
      });
      if (error) throw Error("Falha ao criar funcionário no Auth");
      id = data.user.id;
    } else {
      const auth = createClient(
        env.SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } },
      ).auth;
      if (
        (await auth.signInWithPassword({ email: c.email, password: c.senha }))
          .error
      )
        throw Error("Recupere o contas.json original para este projeto");
      await auth.signOut({ scope: "local" });
    }
    perfis.push({ id, nome: c.nome });
  }
  const tutores = ["Ana Prado", "Rafael Costa", "Beatriz Melo"].map(
    (nome, i) => ({
      id: "10000000-0000-4000-8000-00000000000" + (i + 1),
      nome,
      telefone: "1195555010" + (i + 1),
      ...proteger(normalizar(["52998224725", "11144477735", "12345678909"][i])),
    }),
  );
  await db.query("select set_config('clinica.seed',$1,true)", [
    JSON.stringify({ perfis, tutores }),
  ]);
  await db.query(
    await readFile(new URL("../saep_db.sql", import.meta.url), "utf8"),
  );
  await db.query("notify pgrst,'reload schema'");
  await db.query("commit");
  console.log("Banco preparado. Acessos em .privado/contas.json.");
}
try {
  await preparar();
} catch (e) {
  console.error(
    "Preparação interrompida.",
    e.code ||
      (e.message.startsWith("Recupere")
        ? e.message
        : "Verifique a configuração e a conexão."),
  );
  process.exitCode = 1;
} finally {
  await db.end();
}
