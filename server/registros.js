import { normalizar, proteger, revelar } from "./cpf.js";
export function falhar(status, message) {
  throw Object.assign(new Error(message), { status });
}
export function campo(d, k, max = 160) {
  if (typeof d[k] !== "string" || !d[k].trim() || d[k].trim().length > max)
    falhar(400, "Confira o campo " + k + ".");
  return d[k].trim();
}
function uuid(v) {
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v || ""))
    falhar(400, "Registro inválido.");
  return v;
}
export async function resultado(q) {
  const { data, error } = await q;
  if (error) {
    if (error.code === "23505") falhar(409, "CPF já cadastrado.");
    if (["23503", "23514", "22007", "22008", "22P02"].includes(error.code))
      falhar(
        400,
        "Dados inválidos. Confira os campos e o vínculo selecionado.",
      );
    if (error.code === "PGRST116") falhar(404, "Registro não encontrado.");
    throw Error("Banco indisponível");
  }
  return data;
}
export async function registros(db, d) {
  if (d.acao === "detalhes") {
    const a = await resultado(
      db
        .from("agendamentos")
        .select(
          "id,data,hora,motivo,pets(nome,especie,raca,tutores(nome,telefone,cpf_cifrado))",
        )
        .eq("id", uuid(d.id))
        .single(),
    );
    const t = a.pets.tutores;
    t.cpf = revelar(t.cpf_cifrado).replace(
      /(\d{3})(\d{3})(\d{3})(\d{2})/,
      "$1.$2.$3-$4",
    );
    delete t.cpf_cifrado;
    return a;
  }
  if (!["tutores", "pets", "agendamentos"].includes(d.tabela))
    falhar(400, "Tabela inválida.");
  const tabela = db.from(d.tabela);
  if (d.acao === "listar") {
    if (d.tabela === "tutores") {
      let q = tabela
        .select("id,nome,telefone,cpf_cifrado")
        .order("nome")
        .order("id");
      if (d.busca)
        q = q.ilike(
          "nome",
          "%" + campo(d, "busca").replace(/[\\%_]/g, "\\$&") + "%",
        );
      return (await resultado(q)).map(({ cpf_cifrado, ...t }) => ({
        ...t,
        cpf: "***.***.***-" + revelar(cpf_cifrado).slice(-2),
      }));
    }
    if (d.tabela === "pets")
      return resultado(
        tabela
          .select("id,nome,especie,raca,tutor_id,tutores(nome)")
          .order("nome")
          .order("id"),
      );
    return resultado(
      tabela
        .select("id,data,hora,motivo,pet_id,pets(nome,tutores(nome))")
        .order("data")
        .order("hora")
        .order("id"),
    );
  }
  if (d.acao !== "salvar") falhar(400, "Operação inválida.");
  let campos;
  if (d.tabela === "tutores") {
    const telefone = campo(d, "telefone", 30).replace(/[()\s-]/g, "");
    if (!/^\d{10,11}$/.test(telefone))
      falhar(400, "Informe um telefone com DDD.");
    campos = { nome: campo(d, "nome"), telefone };
    if (!d.id || d.cpf) {
      const cpf = normalizar(d.cpf);
      if (!cpf) falhar(400, "CPF inválido.");
      Object.assign(campos, proteger(cpf));
    }
  } else if (d.tabela === "pets") {
    campos = {
      nome: campo(d, "nome"),
      especie: campo(d, "especie"),
      raca: campo(d, "raca"),
      tutor_id: uuid(d.tutor_id),
    };
  } else {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data)) falhar(400, "Data inválida.");
    campos = { data: d.data };
    if (!d.id) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora))
        falhar(400, "Horário inválido.");
      Object.assign(campos, {
        hora: d.hora,
        pet_id: uuid(d.pet_id),
        motivo: campo(d, "motivo", 1000),
      });
    }
  }
  const q = d.id
    ? tabela.update(campos).eq("id", uuid(d.id))
    : tabela.insert(campos);
  return resultado(q.select("id").single());
}
