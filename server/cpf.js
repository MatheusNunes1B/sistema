import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createHmac,
} from "node:crypto";
export function normalizar(valor) {
  const cpf = String(valor ?? "")
    .trim()
    .replace(/[.\s-]/g, "");
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return null;
  for (const n of [9, 10]) {
    const soma = [...cpf.slice(0, n)].reduce(
      (s, d, i) => s + Number(d) * (n + 1 - i),
      0,
    );
    if (((soma * 10) % 11) % 10 !== Number(cpf[n])) return null;
  }
  return cpf;
}
function chave(nome) {
  const raw = Buffer.from(process.env[nome] || "", "base64");
  if (raw.length !== 32 || process.env.CPF_AES_KEY === process.env.CPF_HMAC_KEY)
    throw Error("Configuração criptográfica inválida");
  return raw;
}
export function proteger(cpf) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", chave("CPF_AES_KEY"), iv);
  const dados = Buffer.concat([cipher.update(cpf, "utf8"), cipher.final()]);
  return {
    cpf_cifrado: [iv, cipher.getAuthTag(), dados]
      .map((b) => b.toString("base64"))
      .join("."),
    cpf_indice: createHmac("sha256", chave("CPF_HMAC_KEY"))
      .update(cpf)
      .digest("hex"),
  };
}
export function revelar(valor) {
  const [iv, tag, dados] = valor
    .split(".")
    .map((s) => Buffer.from(s, "base64"));
  const d = createDecipheriv("aes-256-gcm", chave("CPF_AES_KEY"), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(dados), d.final()]).toString();
}
