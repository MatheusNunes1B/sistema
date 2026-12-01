import React, { useEffect, useRef, useState } from "react";
import { Plus, Search, X, Pencil, Eye, ClipboardList } from "lucide-react";
import { api, dataBR, telefoneBR } from "./app.js";
const singular = { tutores: "tutor", pets: "pet", agendamentos: "agendamento" };
function Dialogo({ titulo, fechar, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={fechar}>
      <header>
        <h2>{titulo}</h2>
        <button aria-label="Fechar" onClick={fechar}>
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
function Campos({ tabela, row, opcoes }) {
  const input = (nome, label, tipo = "text", obrigatorio = true) => (
    <label>
      {label}
      <input
        type={tipo}
        name={nome}
        required={obrigatorio}
        defaultValue={row[nome] || ""}
        maxLength={160}
      />
    </label>
  );
  const select = (nome, label) => (
    <label>
      {label}
      <select
        aria-label={label}
        name={nome}
        required
        defaultValue={row[nome] || ""}
      >
        <option value="">Selecione</option>
        {opcoes.map((x) => (
          <option key={x.id} value={x.id}>
            {x.nome}
            {x.tutores ? " · " + x.tutores.nome : ""}
          </option>
        ))}
      </select>
    </label>
  );
  if (tabela === "tutores")
    return (
      <>
        {input("nome", "Nome completo")}
        <label>
          {row.id ? "Novo CPF (deixe em branco para manter o atual)" : "CPF"}
          <input
            name="cpf"
            required={!row.id}
            inputMode="numeric"
            maxLength={14}
            placeholder={row.id ? row.cpf : "000.000.000-00"}
          />
        </label>
        {input("telefone", "Telefone com DDD", "tel")}
      </>
    );
  if (tabela === "pets")
    return (
      <>
        {input("nome", "Nome do pet")}
        {input("especie", "Espécie")}
        {input("raca", "Raça")}
        {select("tutor_id", "Tutor responsável")}
      </>
    );
  return (
    <>
      {!row.id && select("pet_id", "Pet")}
      {input("data", "Data", "date")}
      {!row.id && (
        <>
          {input("hora", "Horário", "time")}
          <label>
            Motivo da consulta
            <textarea name="motivo" required maxLength={1000} />
          </label>
        </>
      )}
    </>
  );
}
export default function Registros({ tabela }) {
  const [lista, setLista] = useState([]),
    [opcoes, setOpcoes] = useState([]),
    [termo, termoSet] = useState(""),
    [busca, filtrar] = useState(""),
    [versao, reler] = useState(0);
  const [row, editar] = useState(null),
    [detalhe, detalhar] = useState(null),
    [erro, avisar] = useState(""),
    [falha, setFalha] = useState(""),
    [ocupado, salvando] = useState(false),
    [carregando, carregar] = useState(true),
    [sucesso, confirmar] = useState("");
  useEffect(() => {
    let ativo = true;
    carregar(true);
    avisar("");
    const rel = { pets: "tutores", agendamentos: "pets" }[tabela];
    Promise.all([
      api("listar", { tabela, busca }),
      rel ? api("listar", { tabela: rel }) : [],
    ])
      .then(([l, o]) => {
        if (ativo) {
          setLista(l);
          setOpcoes(o);
        }
      })
      .catch((e) => {
        if (ativo) avisar(e.message);
      })
      .finally(() => {
        if (ativo) carregar(false);
      });
    return () => {
      ativo = false;
    };
  }, [tabela, busca, versao]);
  const abrir = (r) => {
    setFalha("");
    editar(r);
  };
  async function salvar(e) {
    e.preventDefault();
    const valores = Object.fromEntries(new FormData(e.currentTarget));
    salvando(true);
    setFalha("");
    try {
      await api("salvar", { tabela, id: row.id, ...valores });
      editar(null);
      confirmar("Dados salvos com sucesso.");
      reler((x) => x + 1);
    } catch (e) {
      setFalha(e.message);
    } finally {
      salvando(false);
    }
  }
  async function detalhes(id) {
    try {
      detalhar(await api("detalhes", { id }));
    } catch (e) {
      avisar(e.message);
    }
  }
  const cols = {
    tutores: ["Nome completo", "CPF", "Telefone"],
    pets: ["Nome", "Espécie", "Raça", "Tutor"],
    agendamentos: ["Data", "Horário", "Pet", "Tutor"],
  }[tabela];
  const pendente = tabela !== "tutores" && !opcoes.length;
  const pet = detalhe?.pets,
    t = pet?.tutores;
  return (
    <>
      <div className="page-title">
        <div>
          <p className="eyebrow">ATENDIMENTO</p>
          <h1>{tabela[0].toUpperCase() + tabela.slice(1)}</h1>
        </div>
        <button
          className="primary"
          disabled={carregando || pendente}
          onClick={() => abrir({})}
        >
          <Plus size={18} />
          Novo {singular[tabela]}
        </button>
      </div>
      {erro && <p role="alert">{erro}</p>}
      {sucesso && <p role="status">{sucesso}</p>}
      {pendente && !carregando && !erro && (
        <p>Cadastre um {tabela === "pets" ? "tutor" : "pet"} primeiro.</p>
      )}
      <section className="panel">
        {tabela === "tutores" && (
          <form
            className="busca"
            onSubmit={(e) => {
              e.preventDefault();
              filtrar(termo.trim());
            }}
          >
            <label>
              Buscar por nome
              <input
                value={termo}
                onChange={(e) => termoSet(e.target.value)}
                placeholder="Nome do tutor"
              />
            </label>
            <button>
              <Search size={16} />
              Buscar
            </button>
            {(busca || termo) && (
              <button
                type="button"
                onClick={() => {
                  termoSet("");
                  filtrar("");
                }}
              >
                Limpar
              </button>
            )}
          </form>
        )}
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {cols.concat("Ações").map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lista.map((r) => {
                const cells =
                  tabela === "tutores"
                    ? [r.nome, r.cpf, telefoneBR(r.telefone)]
                    : tabela === "pets"
                      ? [r.nome, r.especie, r.raca, r.tutores.nome]
                      : [
                          dataBR(r.data),
                          r.hora.slice(0, 5),
                          r.pets.nome,
                          r.pets.tutores.nome,
                        ];
                return (
                  <tr key={r.id}>
                    {cells.map((v, i) => (
                      <td key={i}>{v}</td>
                    ))}
                    <td>
                      <div className="acoes">
                        {tabela === "agendamentos" && (
                          <button onClick={() => detalhes(r.id)}>
                            <Eye size={15} />
                            Ver detalhes
                          </button>
                        )}
                        <button onClick={() => abrir(r)}>
                          <Pencil size={15} />
                          {tabela === "agendamentos"
                            ? "Alterar data"
                            : "Editar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {carregando ? (
          <p className="empty">Carregando…</p>
        ) : (
          !lista.length && (
            <p className="empty">
              <ClipboardList /> Nenhum registro encontrado.
            </p>
          )
        )}
      </section>
      {row && (
        <Dialogo
          titulo={(row.id ? "Editar " : "Novo ") + singular[tabela]}
          fechar={() => editar(null)}
        >
          <form onSubmit={salvar}>
            <Campos {...{ row, tabela, opcoes }} />
            {falha && <p role="alert">{falha}</p>}
            <footer>
              <button type="button" onClick={() => editar(null)}>
                Cancelar
              </button>
              <button className="primary" disabled={ocupado}>
                Salvar
              </button>
            </footer>
          </form>
        </Dialogo>
      )}
      {detalhe && (
        <Dialogo titulo="Detalhes do agendamento" fechar={() => detalhar(null)}>
          <dl>
            {[
              [
                "Data e horário",
                dataBR(detalhe.data) + " às " + detalhe.hora.slice(0, 5),
              ],
              ["Motivo", detalhe.motivo],
              ["Pet", pet.nome],
              ["Espécie", pet.especie],
              ["Raça", pet.raca],
              ["Tutor", t.nome],
              ["CPF", t.cpf],
              ["Telefone", telefoneBR(t.telefone)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Dialogo>
      )}
    </>
  );
}
