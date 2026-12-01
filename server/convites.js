import { createHmac, timingSafeEqual } from "node:crypto";
import { campo, falhar } from "./registros.js";

function emailCadastro(d) {
  const email = campo(d, "email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    falhar(400, "Informe um e-mail válido.");
  return email;
}
function assinatura(email, expira) {
  const chave = Buffer.from(process.env.CONVITE_CHAVE || "", "base64");
  if (chave.length !== 32) throw Error("Chave de convite indisponível");
  return createHmac("sha256", chave)
    .update(JSON.stringify([email, expira]))
    .digest("base64url");
}
export function convidar(d) {
  const email = emailCadastro(d);
  const expira = Date.now() + 48 * 3600000;
  return { email, expira, codigo: expira + "." + assinatura(email, expira) };
}
export async function cadastrar(db, d) {
  const email = emailCadastro(d);
  const nome = campo(d, "nome", 160);
  const codigo = campo(d, "convite", 90);
  const [prazo] = codigo.split(".");
  const expira = Number(prazo);
  const esperado = Buffer.from(prazo + "." + assinatura(email, expira));
  const recebido = Buffer.from(codigo);
  if (
    !/^\d{13}$/.test(prazo) ||
    Date.now() >= expira ||
    recebido.length !== esperado.length ||
    !timingSafeEqual(recebido, esperado)
  )
    falhar(403, "Convite inválido ou expirado para este e-mail.");
  if (
    typeof d.senha !== "string" ||
    d.senha.length < 8 ||
    Buffer.byteLength(d.senha) > 72
  )
    falhar(400, "Use uma senha de pelo menos 8 caracteres e até 72 bytes.");
  const { error } = await db.auth.admin.createUser({
    email,
    password: d.senha,
    email_confirm: true,
    app_metadata: { petpauta_funcionario: true },
    user_metadata: { nome },
  });
  if (error) {
    if (["email_exists", "user_already_exists"].includes(error.code))
      falhar(409, "Este e-mail já tem uma conta.");
    if (error.status === 400 || error.status === 422)
      falhar(400, "Confira o e-mail e a senha do cadastro.");
    throw error;
  }
  return { nome };
}
