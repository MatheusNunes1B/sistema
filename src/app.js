export async function api(acao, dados = {}) {
  const r = await fetch("/api/clinica", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...dados, acao }),
  });
  const data = await r.json();
  if (!r.ok) {
    if (r.status === 401 && acao !== "login")
      window.dispatchEvent(new Event("expirou"));
    throw Error(data.erro || "Falha ao consultar o servidor.");
  }
  return data;
}
export const dataBR = (v) => (v ? v.split("-").reverse().join("/") : "");
export const telefoneBR = (v) =>
  v.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");
