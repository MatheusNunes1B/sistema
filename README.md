# Clínica PetPauta

Sistema de atendimento veterinário desenvolvido para o curso Técnico em Desenvolvimento de Sistemas de Matheus Nunes de Souza. Funcionários identificam o tutor, vinculam seus pets e organizam as consultas.

## Versão publicada

Abra https://clinica-petpauta.vercel.app/login. As três contas da apresentação estão no arquivo privado `.privado/contas-producao.json` do computador de preparação.

## Acessos para avaliação

As contas abaixo acessam a versão publicada. O projeto contém dados fictícios e permite que os avaliadores cadastrem e editem registros.

| Funcionário | E-mail | Senha |
| --- | --- | --- |
| Marina Alves | funcionario1@clinica.example | tu8InVDPKil7kLKZMufawAMhwNRjj5nV |
| Caio Lima | funcionario2@clinica.example | aAGGiKAlvlKDhfsp25XExKkmvW1xUFIA |
| Lia Santos | funcionario3@clinica.example | N059iif74OZfk5PFNmWSJC7jMvlu5PPt |

## Cadastro de funcionários

1. Entre com uma conta da equipe. Na tela principal, abra **Convidar funcionário**, informe o e-mail do colega e clique em **Gerar convite**.
2. Envie o código ao colega. Ele vale por 48 horas e corresponde ao e-mail informado.
3. Na tela de entrada, o colega escolhe **Cadastro**, informa nome, e-mail, código e senha. Ao concluir, ele pode fazer login imediatamente, sem confirmação por e-mail. O Supabase cria a conta e o perfil na mesma transação.

## Demonstração neste computador

A pasta original do repositório possui uma instância local dedicada de PostgreSQL, PostgREST e Supabase Auth, preparada com cadastro público desativado. Para reiniciar depois de desligar o computador, abra o PowerShell na raiz original e inicie os serviços. Mantenha esse terminal aberto.

```powershell
node .privado/iniciar-local.cjs
```

Em outro terminal, na mesma pasta, execute `npm.cmd run dev` e abra a URL indicada. Consulte `.privado/contas.json` para escolher o acesso. A instância local e as credenciais ficam fora da entrega. Para instalar a partir do ZIP em outro computador, siga a configuração do projeto Supabase abaixo.

## Execução no Windows

Use Node.js 22.16 ou superior com npm e um projeto Supabase dedicado à atividade. Abra o PowerShell na pasta que contém `package.json`. No ZIP, essa pasta se chama `sistema`.

```powershell
npm.cmd ci
Copy-Item -LiteralPath .env.example -Destination .env
notepad.exe .env
```

Execute a cópia apenas na primeira configuração. O arquivo `.env` fica na sua máquina. No painel do Supabase, em **Authentication → Sign In / Providers**, habilite o provedor de e-mail e desative **Allow new users to sign up**. A API administrativa cria as contas iniciais e as contas dos funcionários convidados.

| Variável privada | Como preencher |
| --- | --- |
| `SUPABASE_URL` | URL do projeto dedicado, disponível em **Connect**. |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave de servidor com acesso administrativo, em **Settings → API Keys**. |
| `DATABASE_URL` | URI PostgreSQL em **Connect**, de preferência o pooler em modo **Session** se a rede usa IPv4. Substitua a senha do banco na URI, codificando caracteres reservados. Usada apenas para preparar o banco. |
| `CPF_AES_KEY` | Primeira chave de 32 bytes em Base64 gerada abaixo. |
| `CPF_HMAC_KEY` | Segunda chave de 32 bytes em Base64 gerada abaixo. |
| `CONVITE_CHAVE` | Terceira chave aleatória de 32 bytes em Base64. Assina convites para o cadastro de funcionários. |

Gere as três chaves no seu próprio terminal e copie uma linha para cada variável. Guarde as mesmas chaves durante toda a vida do banco, inclusive ao publicar.

```powershell
node -e "const c=require('node:crypto'); for(let i=0;i<3;i++) console.log(c.randomBytes(32).toString('base64'))"
```

Salve o arquivo e prepare a base. O inicializador usa o mecanismo administrativo do Supabase Auth para vincular os perfis aos IDs reais e executa os INSERTs de `saep_db.sql` com parâmetros. Use o comando do inicializador para aplicar o SQL.

```powershell
npm.cmd run preparar
notepad.exe .privado\contas.json
npm.cmd run dev
```

Acesse **http://localhost:5173** ou a porta indicada pelo Vite. Escolha uma das contas do arquivo privado. O servidor de desenvolvimento atende tanto o React quanto a função em `/api/clinica`. Encerre-o com Ctrl+C. A preparação pode ser repetida e preserva os dados editados.

## Verificação e publicação

```powershell
npm.cmd test
npm.cmd run build
```

O build gera os arquivos do frontend em `dist`. Para testar o sistema completo localmente, use `npm.cmd run dev`. Para publicar, importe a raiz do projeto na Vercel, selecione **Vite**, use `npm run build` e a saída `dist`. Em **Settings → Environment Variables**, configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CPF_AES_KEY`, `CPF_HMAC_KEY` e `CONVITE_CHAVE` no ambiente **Production**, com os mesmos valores usados na preparação. Faça um novo deploy após qualquer alteração de ambiente. As rotas internas são encaminhadas ao React e a rota da API é executada como função Node.js. O frontend dispensa variáveis públicas.

## Como explicar o sistema

1. Entre com uma senha incorreta e depois com a conta do arquivo privado. Na tela principal, identifique o funcionário e abra **Tutores**.
2. Cadastre um tutor com nome, CPF fictício válido e telefone. Busque pelo nome. Edite somente o telefone e atualize a página. Na tabela, confira o CPF mascarado.
3. Em **Pets**, cadastre um pet e selecione o tutor. Em **Agendamentos**, escolha esse pet, a data, o horário e o motivo. O tutor da consulta vem do cadastro do pet.
4. Abra **Ver detalhes**. Confira os dados e altere a data da consulta. Recarregue a página e mostre a nova posição na ordem cronológica.
5. Saia e tente acessar `/agendamentos` pela barra de endereço. Explique que o servidor também verifica o funcionário e limita a sessão a 30 minutos de inatividade.
6. Abra o DER e acompanhe os dois relacionamentos de um para muitos, de tutor para pet e de pet para agendamento. Mostre no SQL a cifra autenticada armazenada em `cpf_cifrado` e o índice único de `cpf_indice`.

## Segurança e organização

O navegador usa um cookie de sessão HttpOnly. O servidor verifica o login no Supabase Auth, mantém somente o hash do identificador da sessão no perfil e verifica o prazo antes de atender às operações. Cada funcionário tem uma sessão ativa por vez. A renovação de tokens do Supabase não prolonga essa sessão. O acesso às tabelas é restrito e a Row Level Security está habilitada.

A API normaliza e valida o CPF. A criptografia AES-256-GCM usa um IV aleatório a cada gravação e uma chave exclusiva do servidor. Um HMAC separado permite detectar duplicações mesmo quando os IVs são diferentes. O CPF enviado em branco na edição preserva o valor já registrado. Datas e horários são valores civis da clínica em São Paulo.

| Caminho | Conteúdo |
| --- | --- |
| `src/` | Interface React e estilos. |
| `api/` | Entrada da função Vercel. |
| `saep_db.sql` | Estrutura, vínculos, restrições, permissões e dados iniciais. |
| `scripts/preparar.js` | Vinculação ao Auth e preparação parametrizada. |
| `.privado/contas.json` | Credenciais locais de demonstração, após preparar o banco. |
| `documentacao.pdf` e `der.pdf` | Documentação e modelo visual, na raiz da entrega. |


## Gerar a entrega

Na raiz do repositório com os dois PDFs e o build conferido, execute o comando abaixo. O arquivo “Matheus Nunes de Souza.zip” é salvo na Área de Trabalho, ou em `entrega/` quando a Área de Trabalho está indisponível. O script inclui o SQL tanto no topo do ZIP quanto na pasta de código usada pelo inicializador.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\entregar.ps1
```

Para gerar outro ZIP a partir de uma entrega extraída, copie os dois PDFs da pasta superior para a pasta de código antes de executar o script.

```powershell
Copy-Item -LiteralPath ..\documentacao.pdf, ..\der.pdf -Destination .
```
