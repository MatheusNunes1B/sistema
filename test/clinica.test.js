import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { normalizar, proteger, revelar } from "../server/cpf.js";
import handler from "../api/clinica.js";
process.env.CPF_AES_KEY = randomBytes(32).toString("base64");
process.env.CPF_HMAC_KEY = randomBytes(32).toString("base64");
test("CPF tem validação, cifra autenticada aleatória e índice determinístico", () => {
  const n = normalizar("529.982.247-25");
  assert.ok(n);
  for (const invalido of [
    "529.982.247-26",
    "00000000000",
    "***.***.***-25",
    "abc",
    "",
  ])
    assert.equal(normalizar(invalido), null);
  const a = proteger(n),
    b = proteger(n);
  assert.notEqual(a.cpf_cifrado, b.cpf_cifrado);
  assert.equal(a.cpf_indice, b.cpf_indice);
  assert.equal(revelar(a.cpf_cifrado), n);
  const partes = a.cpf_cifrado.split(".");
  partes[1] = Buffer.alloc(16).toString("base64");
  assert.throws(() => revelar(partes.join(".")));
});
test("operações sem cookie recebem 401, inclusive detalhes", async () => {
  for (const acao of [
    "listar",
    "salvar",
    "detalhes",
    "atividade",
    "convidar",
  ]) {
    const res = {
      setHeader() {},
      end(texto) {
        this.body = JSON.parse(texto);
      },
    };
    await handler(
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: { acao, tabela: "pets" },
      },
      res,
    );
    assert.equal(res.statusCode, 401);
  }
});
test("esquema e dados iniciais no PostgreSQL em memória", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(
    "create schema auth; create table auth.users(id uuid primary key, raw_app_meta_data jsonb, raw_user_meta_data jsonb); create role anon; create role authenticated; create role service_role bypassrls;",
  );
  const perfis = ["Ana", "Bia", "Caio"].map((nome) => ({
    id: randomUUID(),
    nome,
  }));
  for (const p of perfis)
    await db.query("insert into auth.users values ($1)", [p.id]);
  const tutores = ["52998224725", "11144477735", "12345678909"].map((n, i) => ({
    id: "10000000-0000-4000-8000-00000000000" + (i + 1),
    nome: "Tutor " + i,
    telefone: "11955550000",
    ...proteger(n),
  }));
  await db.query("select set_config('clinica.seed',$1,false)", [
    JSON.stringify({ perfis, tutores }),
  ]);
  const sql = await readFile(
    new URL("../saep_db.sql", import.meta.url),
    "utf8",
  );
  await db.exec(sql);
  const idConvidado = randomUUID();
  await db.query("insert into auth.users values ($1,$2,$3)", [
    idConvidado,
    {},
    { nome: "Colega de teste" },
  ]);
  await db.query("update auth.users set raw_app_meta_data=$1 where id=$2", [{petpauta_funcionario:true}, idConvidado]);
  assert.equal(
    (await db.query("select nome from perfis where id=$1", [idConvidado]))
      .rows[0].nome,
    "Colega de teste",
  );
  await db.query("delete from auth.users where id=$1", [idConvidado]);

  await db.query("update tutores set telefone=$1 where id=$2", [
    "11911112222",
    tutores[0].id,
  ]);
  await db.exec(sql);
  for (const table of ["perfis", "tutores", "pets", "agendamentos"])
    assert.equal(
      (await db.query("select count(*)::int as n from " + table)).rows[0].n,
      3,
    );
  const stored = (
    await db.query("select * from tutores where id=$1", [tutores[0].id])
  ).rows[0];
  assert.equal(stored.telefone, "11911112222");
  assert.equal(revelar(stored.cpf_cifrado), "52998224725");
  await assert.rejects(
    db.query("update tutores set cpf_indice=$1 where id=$2", [
      stored.cpf_indice,
      tutores[1].id,
    ]),
    { code: "23505" },
  );
  await assert.rejects(
    db.query(
      "insert into pets(nome,raca,especie,tutor_id) values ('Lua','SRD','Gato',$1)",
      [randomUUID()],
    ),
    { code: "23503" },
  );
  const consulta = (
    await db.query("select id from agendamentos order by data,hora limit 1")
  ).rows[0];
  await db.query("update agendamentos set data=current_date+60 where id=$1", [
    consulta.id,
  ]);
  const agenda = (
    await db.query(
      "select a.id,p.nome,t.telefone from agendamentos a join pets p on a.pet_id=p.id join tutores t on p.tutor_id=t.id order by a.data,a.hora",
    )
  ).rows;
  assert.equal(agenda.length, 3);
  assert.equal(agenda.at(-1).id, consulta.id);
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    for (const table of ["perfis", "tutores", "pets", "agendamentos"])
      await assert.rejects(db.query("select * from " + table), {
        code: "42501",
      });
    await assert.rejects(
      db.query("select * from validar_sessao('token',true)"),
      { code: "42501" },
    );
    await db.exec("reset role");
  }
  await db.query(
    "update perfis set sessao_hash='token',ultima_atividade=now() where id=$1",
    [perfis[0].id],
  );
  assert.equal(
    (await db.query("select * from validar_sessao('token',false)")).rows[0]
      .nome,
    "Ana",
  );
  await db.query(
    "update perfis set ultima_atividade=now()-interval '30 minutes' where id=$1",
    [perfis[0].id],
  );
  for (const tocar of [false, true])
    assert.equal(
      (await db.query("select * from validar_sessao('token',$1)", [tocar])).rows
        .length,
      0,
    );
});

test("convite é vinculado ao e-mail, assinatura e prazo", async () => {
  const { cadastrar, convidar } = await import("../server/convites.js");
  process.env.CONVITE_CHAVE = randomBytes(32).toString("base64");
  const { codigo, expira } = convidar({ email: "COLEGA@clinica.example" });
  const dados = {
    email: "colega@clinica.example",
    nome: "Colega",
    senha: "senha-ficticia",
    convite: codigo,
  };
  let payload;
  const db = {
    auth: {
      admin: {
        async createUser(p) {
          payload = p;
          return { error: null };
        },
      },
    },
  };
  await assert.rejects(
    cadastrar(db, { ...dados, email: "outro@clinica.example" }),
    { status: 403 },
  );
  await assert.rejects(cadastrar(db, { ...dados, convite: codigo + "a" }), {
    status: 403,
  });
  const agora = Date.now;
  try {
    Date.now = () => expira;
    await assert.rejects(cadastrar(db, dados), { status: 403 });
  } finally {
    Date.now = agora;
  }
  assert.equal(payload, undefined);
  await cadastrar(db, dados);
  assert.equal(payload.email_confirm, true);
  assert.equal(payload.app_metadata.petpauta_funcionario, true);
});
