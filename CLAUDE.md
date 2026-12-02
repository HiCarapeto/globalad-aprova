# Global AD Aprova

Sistema de planejamento e aprovação de conteúdo de redes sociais da Global AD (agência). A equipe cria pautas e publicações; o cliente aprova a pauta e depois a peça de cada rede.

## Antes de qualquer tarefa

- Leia `docs/especificacao.md`. Ela é a fonte de verdade para modelo de dados, fluxos de status, papéis e fases.
- O protótipo funcional está em `docs/referencia/aprova-artefato.html`. Use-o como referência de telas, textos e, principalmente, das simulações por rede (Instagram, Facebook, LinkedIn, X, TikTok, YouTube). Ele grava num banco do próprio claude.ai (`window.claude.use('db')`): essa parte não se aproveita, só a interface e as regras.
- Trabalhe na fase e na etapa combinadas. Não adiante funcionalidades de fases seguintes sem pedir.
- Se a especificação e o protótipo discordarem, vale a especificação. Se a especificação estiver ambígua ou incompleta, pergunte antes de decidir.

## Regras

- Toda configuração em `.env`. O repositório tem só um `.env.example` com as chaves e sem valores.
- `.env`, chaves de conta de serviço do Google (`*.json` de credenciais) e dumps do banco nunca vão para o Git. Confira o `.gitignore` antes de cada commit.
- Imagens e vídeos nunca ficam na VPS: o backend abre uma sessão de upload resumable no Drive compartilhado do cliente e o navegador envia o arquivo direto para o Google. O banco guarda só o id do arquivo no Drive e os metadados.
- Senhas: só hash (argon2 ou bcrypt). Convites e redefinição de senha por link de uso único com validade; o token fica só no link, o banco guarda o hash.
- A tabela de eventos (histórico de aprovação) é só de inclusão: nunca editar nem apagar linhas.
- Exclusões de publicações, variantes e clientes são lógicas (`excluido_em`), para existir lixeira.
- Uma etapa por pull request, com descrição do que mudou e de como testar.
- Tudo roda em Docker (`docker compose`), para a migração da VPS pessoal para a VPS da Global AD ser só copiar `.env`, restaurar o banco e subir os contêineres.

## Idioma

- Interface, mensagens ao usuário, e-mails e documentação em português do Brasil.
- Código pode usar nomes em português ou inglês, mas de forma consistente dentro do projeto; siga o que já existir.
