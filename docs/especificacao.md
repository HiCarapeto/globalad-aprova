# Global AD Aprova — Especificação do sistema

Versão de 2 de dezembro de 2026. Documento original (editável): https://claude.ai/artifact/MZVjpM5s3uTzphF4RaLtUJ

**Alterações de 3 de dezembro de 2026** (decididas durante as etapas 2, 3 e 6; ainda não estão no documento original):

- Arquivos: um único Drive compartilhado da Global AD (`Aprova-App`), com uma pasta por cliente, em vez de um Drive por cliente. A conta de serviço é membro desse Drive, sem delegação em todo o domínio. Quem precisa ver só um cliente no Drive recebe acesso apenas à pasta dele.
- Nova tabela `sessoes`, para "sair de todos os dispositivos" e para desativar um usuário encerrar as sessões na hora.
- Fluxo de aprovação (etapa 6):
  - Pedido de ajuste na pauta: ela volta para Rascunho, e o comentário do cliente aparece em destaque para a equipe.
  - A equipe pode produzir a peça antes, mas ela só vai para o cliente com a pauta aprovada.
  - O cliente (aprovador) aprova a publicação inteira ou rede por rede, pede ajuste, reprova, coloca em stand by, retoma, cancela, guarda na gaveta e pede para usar um conteúdo da gaveta.
  - A equipe envia, aprova em nome do cliente, guarda na gaveta, agenda saindo da gaveta, coloca em stand by, cancela e marca como publicada.
  - Gaveta: a marcação na pauta continua; a peça de gaveta aprovada vai para o status "Na gaveta".
  - Cada envio congela uma versão, e o cliente sempre vê a última versão enviada. Edições depois do envio aparecem como "alterações não enviadas" até a equipe enviar a nova versão; uma peça aprovada e reenviada volta para "em aprovação".
  - Status geral, nesta ordem: em aprovação, em ajuste, em produção, stand by, aprovada (inclui gaveta), publicada. Redes reprovadas ou canceladas não contam, a não ser que todas estejam assim.
  - Os outros usuários do cliente só leem.
  - E-mails: ao aprovador quando algo entra em aprovação (um por envio), ao responsável quando o cliente decide, e ao aprovador quando a equipe aprova em nome dele. A notificação no app fica lida quando a pessoa abre a publicação.
  - A tabela `eventos` é protegida no banco por um gatilho: UPDATE, DELETE e TRUNCATE são recusados.

**Protótipo de referência:** a fonte para o desenvolvimento é o arquivo `docs/referencia/aprova-artefato.html`, uma cópia congelada do protótipo exportada em 2 de dezembro de 2026. A versão viva, que a Neka pode continuar alterando, está em https://claude.ai/artifact/Ee4Sjbg4p2fBpkadAEJ6Hk (só abre para quem tem acesso no claude.ai). Se o protótipo mudar e a mudança precisar entrar no sistema, exporte o HTML de novo e substitua o arquivo.

## Visão geral

O Global AD Aprova sai do artefato que a Neka criou no Claude e vira um sistema próprio, construído em três fases. A Fase 1 substitui o app atual. A Fase 2 traz o planejamento. A Fase 3 traz automações. A base visual e as simulações por rede do artefato continuam: o que muda é o modelo de dados, o login e onde os arquivos ficam.

| Tema | Decisão |
| --- | --- |
| Unidade de trabalho | Uma **publicação** (pauta) com uma **variante por rede**, como no Metricool. Antes era um conteúdo por rede. |
| Aprovação da pauta | Cada pauta é aprovada individualmente, sem esperar o calendário inteiro. |
| Aprovação da peça | Uma publicação por vez, sem aprovação em lote. O cliente aprova tudo de uma vez ou rede por rede. |
| Aprovadores | Aprovador único por cliente. A equipe pode aprovar em nome do cliente, registrando data, meio e prova. |
| Login | Conta com e-mail e senha. Só admins criam usuários. A senha é definida pela própria pessoa, por link de convite. |
| Arquivos | Imagens e vídeos num Drive compartilhado da Global AD (`Aprova-App`), com uma pasta por cliente. |
| Dados | Banco de dados na VPS: usuários, clientes, publicações, histórico. |
| Avisos | E-mail para o cliente e para o responsável da equipe. WhatsApp fica para depois. |
| Publicação nas redes | Fora do escopo por enquanto. O sistema não publica nem se integra ao Metricool. |
| Código | GitHub pessoal durante o protótipo, depois uma organização da Global AD. |

## Arquitetura e infraestrutura

A VPS roda o app e o banco; imagens e vídeos vão do navegador direto para a pasta do cliente no Drive compartilhado, sem passar pela VPS. O app só abre a sessão de upload no Drive e guarda o id do arquivo no banco.

```mermaid
flowchart LR
    nav["Navegador<br/>equipe e clientes"]
    gh["GitHub<br/>código e histórico"]
    subgraph vps["VPS · Docker"]
        proxy["Proxy HTTPS (Caddy)"]
        app["App (Next.js)<br/>telas, API e regras"]
        db[("PostgreSQL<br/>usuários, publicações e histórico")]
        proxy --> app --> db
    end
    drive["Google Drive<br/>Drive compartilhado Aprova-App<br/>uma pasta por cliente"]
    mail["Serviço de e-mail<br/>Resend ou Brevo"]
    nav --> proxy
    nav == "mídias vão direto do navegador para o Drive" ==> drive
    app -- "cria pastas, abre sessão de upload, lê miniaturas" --> drive
    app -- "convites e avisos" --> mail
    gh -- deploy --> vps
```

| Peça | Escolha sugerida | Por quê |
| --- | --- | --- |
| Aplicação | Next.js com TypeScript | Telas e API no mesmo projeto |
| Banco | PostgreSQL, com Prisma | Relacional, combina com publicação → variantes → versões |
| Proxy | Caddy | HTTPS automático com Let's Encrypt, quase sem configuração |
| Arquivos | Google Drive API com uma conta de serviço que é membro (Gerente de conteúdo) do Drive compartilhado `Aprova-App` | Cria a pasta de cada cliente e abre o upload resumable, sem precisar de delegação em todo o domínio |
| E-mail | Resend ou Brevo | Plano gratuito, boa entrega com SPF e DKIM |
| Hospedagem | VPS pessoal na Hostinger no protótipo, VPS da Global AD depois | Tudo em Docker: migrar = copiar `.env`, restaurar o banco, subir os contêineres |
| Código e deploy | GitHub; `git pull` + `docker compose up -d`, depois GitHub Actions | Aprovou o PR, publica |
| Backup | Dump diário do banco, guardado fora da VPS | O banco é a única coisa que não está no Drive |

As tecnologias são sugestões; podem ser trocadas se houver motivo.

## Usuários, papéis e login

Só um admin cria usuários, e ninguém recebe senha por e-mail: a pessoa recebe um convite e cria a própria senha. O cadastro aberto do artefato atual (o cliente se cadastra e espera liberação) deixa de existir.

| Papel | O que faz | Clientes que vê |
| --- | --- | --- |
| Admin | Tudo da equipe, mais criar, editar e desativar usuários e clientes, e manter o calendário geral de datas | Todos |
| Equipe | Cria pautas e publicações, sobe mídias, envia para aprovação, aprova em nome do cliente, marca como publicado | Os clientes atribuídos a ela |
| Cliente | Vê as pautas e publicações enviadas, aprova, pede ajuste, reprova, usa a gaveta | Só os clientes atribuídos a ele (normalmente um) |

**Cadastro de usuário (admin):** nome, e-mail, papel e clientes com acesso. Ao salvar, o sistema envia o convite.

**Convite e senha:**

1. O e-mail traz um link único que vence em 72 horas.
2. A pessoa abre o link e cria a senha (mínimo de 10 caracteres). A senha é guardada com hash (argon2 ou bcrypt), nunca em texto.
3. Se o link vencer, o admin reenvia o convite pela tela de usuários.
4. "Esqueci minha senha" usa o mesmo mecanismo: um link único com validade de 1 hora.

**Entrar com Google (opcional, só para a equipe):** como a Global AD usa Google Workspace, a equipe pode entrar com a conta @globalad. Clientes continuam com e-mail e senha.

**Sessão:** cookie seguro (httpOnly), com validade de 30 dias e opção de sair de todos os dispositivos. Desativar um usuário encerra as sessões dele na hora.

**Envio de e-mail:** um serviço transacional (Resend ou Brevo, ambos com plano gratuito), com o domínio da Global AD configurado (SPF e DKIM) para os e-mails não caírem no spam. O mesmo serviço envia convites, redefinições de senha e avisos de aprovação.

## Modelo de dados

O centro do modelo é a dupla publicação → variantes: a publicação guarda a pauta e o texto-base (o "Modelo", como no Metricool), e cada variante herda esse texto até alguém sobrescrevê-lo para a sua rede. Toda tabela tem `id`, `criado_em`, `atualizado_em`. As tabelas principais têm também `excluido_em`, para ter lixeira em vez de apagar de vez.

**Fase 1**

| Tabela | Campos principais | Observações |
| --- | --- | --- |
| `usuarios` | nome, e-mail, papel (admin, equipe, cliente), hash da senha, status (convidado, ativo, desativado), id do Google | E-mail único |
| `usuarios_clientes` | usuário, cliente | Quais clientes cada pessoa vê |
| `tokens` | usuário, tipo (convite, redefinição), hash do token, vence em, usado em | O token em si só existe no link do e-mail |
| `sessoes` | usuário, hash do token, vence em, IP, navegador | Uma linha por login. Apagar as linhas encerra as sessões na hora ("sair de todos os dispositivos", desativar usuário, redefinir senha) |
| `clientes` | nome, @, segmento, cor, logo, site, cidade, redes atendidas, id da pasta no Drive, aprovador, responsável da equipe | Aprovador = um usuário do tipo cliente. A pasta fica dentro do Drive compartilhado `Aprova-App` |
| `publicacoes` | cliente, título, briefing da pauta, categoria, KPI, objetivo, data-base, legenda-modelo, recado ao cliente, nota interna, gaveta (sim/não), status da pauta, responsável | O status geral é calculado a partir das variantes |
| `variantes` | publicação, rede, formato, título na rede, legenda (vazia = herda o modelo), data de publicação (vazia = herda a data-base), CTA, link, campos do formato (enquete, evento, subtítulo), impulsionamento (sim/não, valor, dias), link da peça no Drive, status, versão atual | Uma por rede dentro da publicação |
| `midias` | publicação ou variante, id do arquivo no Drive, tipo (imagem, vídeo), uso (peça, capa do vídeo, prova de aprovação), ordem, nome, tamanho, miniatura | Mídia na publicação = mídia-modelo, herdada pelas variantes |
| `versoes` | variante, número, cópia da legenda, das mídias e dos campos | Mostra exatamente o que o cliente aprovou em cada versão |
| `eventos` | publicação ou variante, ação, status anterior, status novo, comentário, versão, autor, papel do autor, em nome do cliente (sim/não), meio, data informada, mídia de prova | É o histórico e a trilha de auditoria. Nunca é editado nem apagado |
| `notificacoes` | destinatário, evento, lida em, e-mail enviado em | Uma linha por pessoa avisada |

**Fase 2**

| Tabela | Campos principais | Observações |
| --- | --- | --- |
| `datas` | escopo (geral ou cliente), cliente, data, título, descrição, repete todo ano (sim/não), cor, origem (manual ou iCal) | Datas comemorativas e datas do cliente |
| `calendarios_ical` | escopo, cliente, URL, nome, cor, última sincronização | Para importar feriados de um Google Agenda, por exemplo |
| `notas_calendario` | escopo (geral ou cliente), cliente, data de início, data de fim, texto, cor, visível ao cliente (sim/não) | "Semana de Black Friday", "cliente de férias" |
| `links_compartilhados` | cliente, hash do token, vence em, criado por, revogado em | Calendário só de leitura, sem login |

## Fluxos de status

Há duas aprovações em sequência: primeiro a pauta (a ideia), depois a peça de cada rede. Cada pauta e cada variante anda sozinha, então o cliente pode aprovar uma pauta hoje e as outras amanhã sem travar a produção.

```mermaid
flowchart LR
    subgraph Pauta
        r[Rascunho] --> pa[Pauta em aprovação] --> pok[Pauta aprovada]
        pa -- "ajuste: a equipe edita e reenvia" --> r
    end
    subgraph Peça["Peça · uma variante por rede"]
        ep[Em produção] --> va[Peça em aprovação] --> ok[Aprovada] --> pub[Publicada]
        va -- "pede ajuste" --> aj[Ajuste solicitado]
        aj -- "nova versão" --> ep
    end
    pok -- "a peça entra em produção" --> ep
```

Em qualquer etapa: stand by, gaveta, reprovar ou cancelar.

**Regras**

- Pedir ajuste e reprovar exigem comentário, na pauta e na peça.
- O cliente aprova a publicação inteira (todas as variantes em aprovação) ou rede por rede.
- Reprovar encerra aquela pauta ou variante. Para recomeçar, a equipe duplica.
- Editar uma peça já aprovada gera nova versão e a devolve para aprovação.
- Mudar a data de uma peça aprovada: a equipe escolhe se precisa de nova aprovação.
- Gaveta: a peça fica aprovada e sem data. O cliente pede para usar e a equipe agenda.
- "Publicada" é marcada pela equipe, à mão, enquanto o sistema não publica sozinho.

**Status geral da publicação** (calculado, nunca editado): se alguma variante está em aprovação, "Em aprovação"; se alguma está em ajuste, "Em ajuste"; quando todas estão aprovadas, "Aprovada"; quando todas estão publicadas, "Publicada". Em casos mistos, o card mostra o resumo, por exemplo "2 de 3 redes aprovadas".

**Aprovar em nome do cliente** (só equipe e admin):

- Obrigatórios: data e hora da aprovação e meio (call, WhatsApp, e-mail, reunião presencial, outro).
- Opcionais: observação e print ou arquivo como prova, salvo na pasta do cliente no Drive.
- O histórico grava quem registrou e em nome de quem: "Aprovado por Fulana em nome de Cliente X, via WhatsApp, em 02/12 às 15h".
- O cliente recebe um e-mail avisando da aprovação registrada em nome dele.

## Fase 1 — MVP: substituir o app atual

A Fase 1 está pronta quando a equipe consegue rodar um mês inteiro de um cliente real no sistema, da pauta à peça aprovada, sem voltar ao artefato. Tudo o que o artefato da Neka já faz entra aqui, adaptado ao modelo de publicação com variantes.

**Base e acesso**

- [ ] Projeto em Docker (app, banco, proxy com HTTPS), configuração em `.env`, rodando na VPS
- [ ] Login com e-mail e senha, convite por link, "Esqueci minha senha"
- [ ] Tela de usuários (admin): criar, editar papel e clientes, reenviar convite, desativar
- [ ] Tela de clientes (admin): dados da marca, redes atendidas, aprovador, responsável da equipe; ao criar, o sistema cria a pasta do cliente no Drive compartilhado `Aprova-App`
- [ ] Permissões: cada pessoa só vê os clientes atribuídos a ela

**Pauta e publicação**

- [ ] Criar pauta: título, briefing, data-base, redes, categoria, KPI, objetivo
- [ ] Enviar a pauta para aprovação; o cliente aprova, pede ajuste ou reprova cada pauta individualmente
- [ ] Editor no estilo Metricool: aba **Modelo** com legenda e mídia-base, e uma aba por rede que herda o modelo e pode sobrescrevê-lo (formato, legenda, mídia, data, campos do formato)
- [ ] Prévia com as simulações do artefato da Neka, uma aba por rede
- [ ] Capa do vídeo nas variantes de vídeo, visível na prévia e aprovada junto
- [ ] Contador de caracteres e de hashtags por rede
- [ ] Nota interna (só a equipe vê) separada do recado ao cliente
- [ ] Versões: cada reenvio gera uma versão nova, e o histórico mostra o que foi aprovado em cada uma
- [ ] Upload de imagens e vídeos direto do navegador para a pasta do cliente no Drive
- [ ] Duplicar publicação e lixeira (excluir sem apagar de vez)

**Aprovação**

- [ ] Fila "Para aprovar" do cliente, uma publicação por vez
- [ ] Aprovar a publicação inteira ou rede por rede; pedir ajuste e reprovar exigem comentário
- [ ] Gaveta, stand by e cancelar, como no artefato
- [ ] Aprovar em nome do cliente (equipe): data e hora, meio (call, WhatsApp, e-mail, reunião, outro), observação e print como prova
- [ ] Aviso por e-mail ao cliente quando algo entra em aprovação, e ao responsável da equipe quando o cliente decide
- [ ] Notificações dentro do app, como no artefato

**Visualização** (já existem no artefato)

- [ ] Calendário do mês, kanban, por rede, grade do feed e lista, com filtros por rede e status
- [ ] Início do cliente, histórico com busca, exportar PDF e copiar resumo para e-mail
- [ ] Tutorial de boas-vindas do cliente

## Fase 2 — Planejamento

A Fase 2 transforma o calendário em ferramenta de planejamento: datas importantes já marcadas, notas de contexto e mudanças de data sem abrir a publicação.

- [ ] **Calendário geral de datas** (admin): feriados e datas comemorativas cadastrados uma vez e visíveis para todos os clientes, com opção de repetir todo ano
- [ ] **Datas do cliente** (equipe): aniversário da empresa, lançamentos, eventos do setor
- [ ] **Criar pauta a partir de uma data**: botão na data do calendário, já com título e data-base preenchidos
- [ ] **Importar calendário iCal** (como no Metricool): colar o link público de um Google Agenda, com nome e cor
- [ ] **Notas no calendário** por dia ou período, internas ou visíveis ao cliente
- [ ] **Visão semanal** além da mensal
- [ ] **Busca no topo do calendário**: filtra o calendário por palavra na legenda, título, hashtag ou briefing
- [ ] **Arrastar no calendário** para mudar a data; se a peça já estava aprovada, o sistema pergunta se precisa de nova aprovação
- [ ] **Calendário compartilhável por link**: só leitura, sem login, com validade e opção de revogar

## Fase 3 — Automação e extras

A Fase 3 reduz trabalho manual e cobrança de aprovação. Nada aqui bloqueia o uso do sistema; a ordem pode mudar conforme a dor do dia a dia.

- [ ] **Prazo de aprovação** por publicação, com lembrete automático por e-mail para o cliente e para o responsável da equipe (por exemplo, 2 dias antes e no dia)
- [ ] **Resumo diário por e-mail** para a equipe: o que está parado, o que vence hoje
- [ ] **Escolher arquivos do Drive** no editor, sem baixar e subir de novo
- [ ] **Importar pautas por planilha (CSV)**, como o Importar CSV do Metricool
- [ ] **Avisos por WhatsApp**, pela API oficial do WhatsApp Business (paga por conversa)
- [ ] **Migração** para a VPS e a organização do GitHub da Global AD

## Fora do escopo por enquanto

- Publicar automaticamente nas redes e integrar com o Metricool
- Primeiro comentário, localização e marcação de colaboradores (só fazem sentido com publicação automática)
- Mais de um aprovador por cliente e regras de aprovação (um ou todos)
- Aprovação em lote
- Duplicar publicações para outros clientes (o calendário geral de datas cobre esse uso)
- Métricas e relatórios de desempenho dos posts

## Ordem das etapas

Uma etapa por pull request, testada na VPS antes de seguir.

1. Esqueleto: Docker, banco, proxy com HTTPS, deploy na VPS
2. Login, convite, redefinição de senha e tela de usuários
3. Clientes e criação automática da pasta do cliente no Drive compartilhado
4. Pauta, publicação, variantes e upload para o Drive
5. Simulações por rede, portadas do artefato (`docs/referencia/aprova-artefato.html`)
6. Fluxo de aprovação, eventos, aprovação em nome do cliente e e-mails
7. Calendário, kanban, gaveta, histórico, PDF e resumo por e-mail
8. Teste com um cliente real durante um mês

**Pendências fora do código:** projeto no Google Cloud da Global AD com uma conta de serviço adicionada como Gerente de conteúdo ao Drive compartilhado `Aprova-App` (necessário a partir da etapa 3); conta no serviço de e-mail com o domínio configurado (necessário a partir da etapa 2).
