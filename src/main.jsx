import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  PawPrint,
  LayoutDashboard,
  Users,
  CalendarDays,
  LogOut,
  Cat,
  Stethoscope,
  Leaf,
  Eye,
  EyeOff,
  Clock3,
} from "lucide-react";
import { Cadastro, Convite } from "./Cadastro";
import Registros from "./Registros";
import { api, dataBR } from "./app.js";
import "./style.css";
const modulos = [
  { rota: "inicio", nome: "Visão geral", Icon: LayoutDashboard },
  {
    rota: "tutores",
    nome: "Tutores",
    Icon: Users,
    desc: "Cadastros e contatos dos responsáveis.",
  },
  {
    rota: "pets",
    nome: "Pets",
    Icon: PawPrint,
    desc: "Pacientes e seus tutores responsáveis.",
  },
  {
    rota: "agendamentos",
    nome: "Agendamentos",
    Icon: CalendarDays,
    desc: "Consultas, horários e retornos.",
  },
];
function Marca() {
  return (
    <div className="marca">
      <span>
        <PawPrint size={25} />
      </span>
      <div>
        Clínica PetPauta<small>MEDICINA VETERINÁRIA</small>
      </div>
    </div>
  );
}
function Login({ entrar, erroInicial }) {
  const [cadastro, mostrarCadastro] = useState(false);
  const [emailCriado, setEmailCriado] = useState("");
  const [erro, setErro] = useState(erroInicial),
    [busy, setBusy] = useState(false),
    [ver, setVer] = useState(false);
  async function enviar(e) {
    e.preventDefault();
    setBusy(true);
    setErro("");
    try {
      entrar(
        await api("login", Object.fromEntries(new FormData(e.currentTarget))),
      );
    } catch (e) {
      setErro(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <div className="login-shell">
        <aside className="login-art">
          <Marca />
          <div className="emblema">
            <Cat size={94} strokeWidth={1.15} />
            <Leaf className="leaf" size={40} />
          </div>
          <div>
            <p className="eyebrow">CLÍNICA PETPAUTA</p>
            <h2>
              Gestão de
              <br />
              atendimento.
            </h2>
          </div>
        </aside>
        <section className="login-form">
          <div className="iconbox">
            <Stethoscope />
          </div>
          <p className="eyebrow">ÁREA DO FUNCIONÁRIO</p>
          <div
            className="abas-acesso"
            role="group"
            aria-label="Acesso à clínica"
          >
            <button
              type="button"
              aria-pressed={!cadastro}
              onClick={() => {
                mostrarCadastro(false);
                setErro("");
              }}
            >
              Login
            </button>
            <button
              type="button"
              aria-pressed={cadastro}
              onClick={() => {
                mostrarCadastro(true);
                setErro("");
                setEmailCriado("");
              }}
            >
              Cadastro
            </button>
          </div>
          {cadastro ? (
            <Cadastro
              concluido={(email) => {
                setEmailCriado(email);
                mostrarCadastro(false);
              }}
            />
          ) : (
            <>
              <h1>Entrar</h1>
              {emailCriado && (
                <p role="status">Conta criada. Entre com seu e-mail e senha.</p>
              )}
              <p>Acesse com sua conta da clínica.</p>
              <form onSubmit={enviar}>
                <label>
                  E-mail
                  <input
                    type="email"
                    defaultValue={emailCriado}
                    name="email"
                    placeholder="seu@email.com"
                    autoComplete="username"
                    required
                  />
                </label>
                <label>
                  Senha
                  <span className="password">
                    <input
                      type={ver ? "text" : "password"}
                      name="senha"
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      aria-label={ver ? "Ocultar senha" : "Mostrar senha"}
                      onClick={() => setVer(!ver)}
                    >
                      {ver ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </span>
                </label>
                {erro && <p role="alert">{erro}</p>}
                <button disabled={busy} className="primary">
                  {busy ? "Entrando…" : "Entrar"}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
function Inicio({ nome, ir }) {
  const [agenda, set] = useState(null),
    [erro, avisar] = useState("");
  useEffect(() => {
    let vivo = true;
    api("listar", { tabela: "agendamentos" })
      .then((r) => {
        if (vivo) set(r);
      })
      .catch((e) => {
        if (vivo) avisar(e.message);
      });
    return () => {
      vivo = false;
    };
  }, []);
  const hoje = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
  const proximos = agenda?.filter((a) => a.data >= hoje).slice(0, 4);
  return (
    <>
      <div className="welcome">
        <div>
          <p className="eyebrow">PAINEL DA CLÍNICA</p>
          <h1>Olá, {nome.split(" ")[0]}.</h1>
          <p>Confira os atendimentos e acesse os cadastros da clínica.</p>
        </div>
        <div className="welcome-mark">
          <Stethoscope size={75} strokeWidth={1.2} />
        </div>
      </div>
      <Convite />
      <h2 className="section-heading">Acesso rápido</h2>
      <div className="cards">
        {modulos.slice(1).map(({ rota, nome, desc, Icon }, i) => (
          <a
            href={"/" + rota}
            onClick={(e) => {
              e.preventDefault();
              ir(rota);
            }}
            key={rota}
            className={"card cor" + i}
          >
            <span className="iconbox">
              <Icon />
            </span>
            <h3>{nome}</h3>
            <p>{desc}</p>
          </a>
        ))}
      </div>
      <section className="panel">
        <header className="panelhead">
          <div>
            <CalendarDays />
            <h2>Próximos agendamentos</h2>
          </div>
          <button onClick={() => ir("agendamentos")}>Ver agenda</button>
        </header>
        {erro ? (
          <p role="alert">{erro}</p>
        ) : !agenda ? (
          <p className="empty">Carregando…</p>
        ) : !proximos.length ? (
          <p className="empty">Nenhuma consulta prevista.</p>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {["Data", "Horário", "Pet", "Tutor"].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {proximos.map((a) => (
                  <tr key={a.id}>
                    <td>{dataBR(a.data)}</td>
                    <td>{a.hora.slice(0, 5)}</td>
                    <td>{a.pets.nome}</td>
                    <td>{a.pets.tutores.nome}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
function App() {
  const [user, setUser] = useState(null),
    [pronto, prontificar] = useState(false),
    [rota, setRota] = useState(location.pathname.slice(1)),
    [aviso, avisar] = useState("");
  function ir(r, replace = false) {
    history[replace ? "replaceState" : "pushState"]({}, "", "/" + r);
    setRota(r);
  }
  useEffect(() => {
    function pop() {
      setRota(location.pathname.slice(1));
    }
    function fim() {
      setUser(null);
      avisar("Sessão expirada. Entre novamente.");
      ir("login", true);
    }
    window.addEventListener("popstate", pop);
    window.addEventListener("expirou", fim);
    api("sessao")
      .then(setUser)
      .catch((e) => {
        avisar(e.message.includes("expirada") ? "" : e.message);
      })
      .finally(() => prontificar(true));
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("expirou", fim);
    };
  }, []);
  useEffect(() => {
    if (!pronto) return;
    if (!user && rota !== "login") ir("login", true);
    if (user && !modulos.some((m) => m.rota === rota)) ir("inicio", true);
  }, [user, pronto, rota]);
  useEffect(() => {
    if (!user) return;
    let timer,
      ultimo = 0,
      ativo = true;
    function marcar(expira) {
      clearTimeout(timer);
      timer = setTimeout(verificar, Math.max(0, expira - Date.now() + 100));
    }
    async function verificar() {
      try {
        const p = await api("sessao");
        if (ativo) marcar(p.expira);
      } catch {
        if (ativo) timer = setTimeout(verificar, 5000);
      }
    }
    async function atividade() {
      if (Date.now() - ultimo < 10000) return;
      ultimo = Date.now();
      try {
        const p = await api("atividade");
        if (ativo) marcar(p.expira);
      } catch {}
    }
    const eventos = ["pointerdown", "keydown", "pointermove", "scroll"];
    verificar();
    eventos.forEach((e) =>
      window.addEventListener(e, atividade, { passive: true }),
    );
    return () => {
      ativo = false;
      clearTimeout(timer);
      eventos.forEach((e) => window.removeEventListener(e, atividade));
    };
  }, [user]);
  if (!pronto) return <main className="empty">Abrindo a clínica…</main>;
  if (!user)
    return (
      <Login
        erroInicial={aviso}
        entrar={(u) => {
          avisar("");
          setUser(u);
          ir("inicio", true);
        }}
      />
    );
  const atual = modulos.find((m) => m.rota === rota) || modulos[0];
  return (
    <div className="shell">
      <aside className="sidebar">
        <Marca />
        <p className="navlabel">NAVEGAÇÃO</p>
        <nav>
          {modulos.map(({ rota: r, nome, Icon }) => (
            <a
              key={r}
              aria-current={atual.rota === r ? "page" : undefined}
              href={"/" + r}
              onClick={(e) => {
                e.preventDefault();
                ir(r);
              }}
            >
              <Icon size={19} />
              {nome}
            </a>
          ))}
        </nav>
        <div className="account">
          <b>{user.nome}</b>
          <button
            onClick={async () => {
              try {
                await api("sair");
                avisar("");
                setUser(null);
                ir("login", true);
              } catch (e) {
                avisar(e.message);
              }
            }}
          >
            <LogOut size={16} />
            Sair
          </button>
        </div>
      </aside>
      <main className="content">
        <header className="top">
          <span>
            Clínica PetPauta <b>/</b> {atual.nome}
          </span>
          <span>
            <Clock3 size={15} /> Horário de São Paulo
          </span>
        </header>
        <div className="workspace">
          {aviso && <p role="alert">{aviso}</p>}
          {atual.rota === "inicio" ? (
            <Inicio nome={user.nome} ir={ir} />
          ) : (
            <Registros key={atual.rota} tabela={atual.rota} />
          )}
        </div>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
