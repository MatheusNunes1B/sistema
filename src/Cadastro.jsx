import React, { useState } from "react";
import { api } from "./app.js";

export function Cadastro({ concluido }) {
  const [erro, setErro] = useState(""),
    [ocupado, setOcupado] = useState(false);
  async function enviar(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setErro("");
    if (d.senha !== d.confirmacao) {
      setErro("As senhas precisam ser iguais.");
      return;
    }
    setOcupado(true);
    try {
      await api("cadastrar", {
        nome: d.nome,
        email: d.email,
        convite: d.convite,
        senha: d.senha,
      });
      concluido(d.email);
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }
  return (
    <>
      <h1>Cadastro</h1>
      <p>Use o e-mail e o código do convite que recebeu da clínica.</p>
      <form onSubmit={enviar}>
        <label>
          Nome completo
          <input name="nome" autoComplete="name" required maxLength={160} />
        </label>
        <label>
          E-mail do convite
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            maxLength={254}
          />
        </label>
        <label>
          Código do convite
          <input name="convite" required maxLength={90} spellCheck={false} />
        </label>
        <label>
          Senha (mínimo de 8 caracteres)
          <input
            type="password"
            name="senha"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>
        <label>
          Confirmar senha
          <input
            type="password"
            name="confirmacao"
            autoComplete="new-password"
            required
          />
        </label>
        {erro && <p role="alert">{erro}</p>}
        <button className="primary" disabled={ocupado}>
          {ocupado ? "Cadastrando…" : "Criar conta"}
        </button>
      </form>
    </>
  );
}

export function Convite() {
  const [convite, setConvite] = useState(null),
    [erro, setErro] = useState(""),
    [ocupado, setOcupado] = useState(false);
  async function gerar(e) {
    e.preventDefault();
    const email = new FormData(e.currentTarget).get("email");
    setOcupado(true);
    setErro("");
    setConvite(null);
    try {
      setConvite(await api("convidar", { email }));
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }
  return (
    <details className="panel convite">
      <summary>Convidar funcionário</summary>
      <form onSubmit={gerar}>
        <label>
          E-mail do colega
          <input
            type="email"
            name="email"
            required
            maxLength={254}
            onChange={() => setConvite(null)}
          />
        </label>
        <button disabled={ocupado} className="primary">
          Gerar convite
        </button>
      </form>
      {erro && <p role="alert">{erro}</p>}
      {convite && (
        <div>
          <p>
            Compartilhe este código com <strong>{convite.email}</strong>. O
            convite vale por 48 horas. O colega deve abrir a aba Cadastro na
            tela de entrada.
          </p>
          <label>
            Código gerado
            <input
              readOnly
              value={convite.codigo}
              onFocus={(e) => e.target.select()}
            />
          </label>
        </div>
      )}
    </details>
  );
}
