# Deploy do Global AD Aprova

Como colocar o sistema no ar, atualizar, fazer backup e mudar de VPS.

## Como está montado

```
Internet ──443──► Caddy da VPS (já instalado, cuida do HTTPS)
                     │  aprova.carapeto.eu
                     ▼
               127.0.0.1:3010 ──► contêiner app (Next.js)
                                        │ rede interna do Docker
                                        ▼
                                  contêiner db (PostgreSQL, sem porta exposta)
```

- O app e o banco rodam em Docker (`compose.yaml`). A imagem do app é gerada pelo GitHub Actions e publicada no GitHub Container Registry (`ghcr.io/hicarapeto/globalad-aprova`). A VPS só baixa a imagem pronta, sem compilar nada.
- Cada merge na `main` é publicado sozinho na VPS (ver [Atualizar](#atualizar)).
- Ao subir, o app aplica sozinho as migrações pendentes do banco.
- Imagens e vídeos não passam pela VPS: vão do navegador direto para o Drive (a partir da etapa 4).
- Na VPS atual, o HTTPS fica com o Caddy que já atende os outros sites. Numa VPS só do Aprova, o compose sobe o próprio Caddy (ver [Mudar de VPS](#mudar-de-vps)).

## Primeira instalação (VPS atual)

Todos os comandos rodam como `root` na VPS.

### 1. DNS

O registro `aprova.carapeto.eu → 195.35.3.132` já foi criado na Hostinger. Para conferir:

```bash
getent hosts aprova.carapeto.eu
```

### 2. Swap de 2 GB

A VPS não tem swap. Sem ela, um pico de memória pode derrubar os sites.

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
```

```bash
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

### 3. Docker

Instala o Docker Engine e o `docker compose` pelo repositório oficial da Docker. Não afeta o Caddy nem os sites atuais.

```bash
install -m 0755 -d /etc/apt/keyrings && curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc && chmod a+r /etc/apt/keyrings/docker.asc
```

```bash
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
```

```bash
apt-get update && apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

```bash
docker --version && docker compose version
```

> O Docker ignora as regras do `ufw` nas portas que publica. Por isso o `compose.yaml` publica o app só em `127.0.0.1` e não publica o banco. Não troque isso por `0.0.0.0`.

### 4. Código e `.env`

```bash
git clone https://github.com/HiCarapeto/globalad-aprova.git /opt/aprova
```

```bash
cd /opt/aprova && cp .env.example .env && chmod 600 .env
```

Gere a senha do banco:

```bash
openssl rand -hex 24
```

Edite o `.env` (`nano .env`) e preencha:

| Chave | Valor |
| --- | --- |
| `APP_URL` | `https://aprova.carapeto.eu` |
| `APP_TAG` | `latest`, ou `pr-<número>` para testar um pull request antes do merge |
| `POSTGRES_PASSWORD` | a senha gerada acima |
| `EMAIL_REMETENTE` | `Global AD Aprova <aprova@carapeto.eu>` (o domínio precisa estar verificado no Resend) |
| `RESEND_API_KEY` | a chave da API do Resend (veja [E-mail](#e-mail-resend)) |

`DATABASE_URL`, `DOMINIO` e `EMAIL_ACME` ficam vazias nesta VPS.

### 5. Subir o app e o banco

```bash
cd /opt/aprova && docker compose pull && docker compose up -d
```

Confira (deve responder `{"ok":true,...}`):

```bash
docker compose ps && curl -s http://127.0.0.1:3010/api/saude
```

Se a imagem não baixar (`denied` ou `unauthorized`), veja [Imagem privada no GHCR](#imagem-privada-no-ghcr).

### 6. Ligar o domínio no Caddy da VPS

Copie o Caddyfile atual, acrescente o bloco do Aprova, valide e recarregue. O `reload` não derruba os outros sites.

```bash
cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak-aprova-$(date +%Y%m%d%H%M%S)
```

```bash
printf '\n' >> /etc/caddy/Caddyfile && cat /opt/aprova/infra/caddy/vps.caddy >> /etc/caddy/Caddyfile
```

```bash
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile && systemctl reload caddy
```

Se o `validate` reclamar, restaure a cópia e me mande a mensagem:

```bash
cp "$(ls -t /etc/caddy/Caddyfile.bak-aprova-* | head -1)" /etc/caddy/Caddyfile
```

### 7. Testar de fora

Abra <https://aprova.carapeto.eu> (página "Aprova") e <https://aprova.carapeto.eu/api/saude> (`{"ok":true,...}`). O certificado pode levar alguns segundos para sair na primeira vez.

### 8. Backup diário

O script `scripts/backup.sh` grava um dump do banco em `/var/backups/aprova` (ou em `BACKUP_DIR`) e apaga os dumps com mais de 14 dias (`BACKUP_DIAS`). Agende para as 3h30:

```bash
echo '30 3 * * * root /opt/aprova/scripts/backup.sh >> /var/log/aprova-backup.log 2>&1' > /etc/cron.d/aprova-backup
```

Teste uma vez à mão:

```bash
/opt/aprova/scripts/backup.sh
```

> Pendente: copiar os dumps para fora da VPS. Os backups semanais da Hostinger ficam no mesmo provedor e não substituem essa cópia. Quando o destino for escolhido, o envio entra no mesmo script.

### 9. Primeiro admin

Sem nenhum usuário, ninguém consegue entrar para convidar os outros. O primeiro admin é criado por um comando, que manda o convite por e-mail:

```bash
cd /opt/aprova && docker compose exec app node criar-admin.mjs "Seu Nome" seu@email.com
```

Abra o e-mail, clique em **Criar minha senha** e pronto: os outros usuários são convidados pela tela **Usuários**.

Se o e-mail não chegar, o mesmo comando com `--mostrar-link` imprime o link no terminal. O link é uma credencial até ser usado: não o compartilhe.

## E-mail (Resend)

Convites, redefinições de senha e, mais tarde, os avisos de aprovação saem pelo [Resend](https://resend.com).

- **Domínio:** `carapeto.eu` está verificado no Resend. Os registros DKIM (`resend._domainkey`), SPF (`send` e `rsend`) e DMARC (`_dmarc`) estão no DNS da Hostinger.
- **Chave:** no Resend, abra **API Keys → Create API Key**, com permissão **Sending access** e domínio `carapeto.eu`. Ela aparece uma vez só. Cole direto no `.env` da VPS (`RESEND_API_KEY=`), nunca em chat ou documento.
- **Trocar de domínio** (por exemplo, para `globalad.com.br`): verifique o domínio novo no Resend, crie os registros que ele pedir no DNS desse domínio e troque `EMAIL_REMETENTE` no `.env`.
- **Trocar de serviço:** o envio fica todo em `src/lib/email/enviar.ts`.

Em produção, o app não sobe sem `RESEND_API_KEY`. Em desenvolvimento, sem a chave, os e-mails aparecem no log (`npm run dev`) em vez de serem enviados.

Para conferir os envios, use a aba **Logs** do Resend ou os logs do app:

```bash
cd /opt/aprova && docker compose logs app | grep '\[email\]'
```

## Google Drive

As imagens e os vídeos ficam no Drive compartilhado **Aprova-App** da Global AD, com uma pasta por cliente. O sistema cria a pasta quando o cliente é cadastrado e a renomeia quando o nome do cliente muda.

**Como está configurado** (no Google Cloud da Global AD):

- Projeto `aprova`, com a **Google Drive API** ativada.
- Conta de serviço `aprova-drive@aprova-516608.iam.gserviceaccount.com`, sem papéis no projeto.
- Essa conta é membro do Drive compartilhado `Aprova-App` como **Gerente de conteúdo**. Ela só enxerga esse Drive; não há delegação em todo o domínio.
- Quem é membro do `Aprova-App` vê as pastas de todos os clientes. Para alguém ver só um cliente no Drive, compartilhe com essa pessoa apenas a pasta dele.

**Levar a chave para a VPS.** A chave JSON é a senha da conta de serviço. Ela vai do seu computador direto para a VPS, nunca para o Git, chat ou e-mail.

1. Na VPS, crie a pasta:

   ```bash
   mkdir -p /opt/aprova/segredos
   ```

2. No **seu computador**, ajuste o nome do arquivo baixado e envie:

   ```bash
   scp ~/Downloads/aprova-516608-*.json root@195.35.3.132:/opt/aprova/segredos/google.json
   ```

   Sem `scp`: na VPS, rode `nano /opt/aprova/segredos/google.json`, cole o conteúdo do arquivo (aberto num editor de texto), salve com Ctrl+O e saia com Ctrl+X. Depois rode `clear`.

3. Na VPS, deixe o arquivo legível só pelo usuário do app (uid 1001 dentro do contêiner) e configure o `.env`:

   ```bash
   cd /opt/aprova && chown -R 1001:1001 segredos && chmod 700 segredos && chmod 600 segredos/google.json && sed -i '/^GOOGLE_DRIVE_ID=/d;/^GOOGLE_CREDENCIAIS=/d' .env && printf 'GOOGLE_DRIVE_ID=0AKl0-SToxpSGUk9PVA\nGOOGLE_CREDENCIAIS=/run/segredos/google.json\n' >> .env
   ```

4. Depois do próximo deploy, a tela **Clientes** mostra "Google Drive conectado: as pastas dos clientes ficam em “Aprova-App”". Se aparecer um erro, ele diz o que falta: arquivo não encontrado, chave recusada ou conta de serviço fora do Drive.

**Guarde uma cópia da chave** num cofre de senhas. Ela não entra no backup do banco e é necessária para mudar de VPS. Se a chave vazar, apague-a em **IAM → Contas de serviço → aprova-drive → Chaves** e crie outra.

Sem a configuração do Drive, os clientes são salvos normalmente, e a tela oferece "Criar pasta no Drive" para quando ela existir.

**Uploads e exibição de mídias:**

- **Upload:** o app abre uma sessão de upload no Drive e o navegador envia o arquivo direto para o Google, até 2 GB por arquivo. Se a conexão cair, o envio retoma de onde parou.
- **Organização:** os arquivos ficam em `Cliente / AAAA-MM / Título da pauta` (ou `Cliente / Gaveta / …`). O logo fica na pasta do cliente.
- **Exibição:** para mostrar imagens e vídeos no Aprova, o app busca o arquivo no Drive e repassa ao navegador na hora, sem gravar nada na VPS. Só quem pode ver o cliente consegue abrir.

## Atualizar

### Automático (padrão)

Quando um pull request entra na `main`, o GitHub Actions faz tudo sozinho:
1. verifica o código;
2. publica a imagem `sha-<commit>` (e `latest`);
3. entra na VPS como o usuário `deploy` e roda `scripts/deploy.sh`.

O script traz o código da `main`, baixa a imagem daquele commit, reinicia o app e espera o `/api/saude` responder. As migrações do banco rodam sozinhas na subida do app.

Para acompanhar, abra a aba **Actions** do repositório. O job "Deploy na VPS" mostra a saída do script e fica vermelho se o app não responder. Para refazer o deploy sem um commit novo, use **Actions → CI → Run workflow** na `main`.

A configuração é feita uma vez, em [Configurar o deploy automático](#configurar-o-deploy-automático). Sem ela, o job só mostra um aviso e não faz nada.

### À mão

```bash
sudo -u deploy /opt/aprova/scripts/deploy.sh
```

Sem argumento, o script usa o `APP_TAG` do `.env` (normalmente `latest`).

Para testar a imagem de um pull request antes do merge, use `APP_TAG=pr-<número>` no `.env` e rode:

```bash
cd /opt/aprova && sudo -u deploy docker compose pull app && sudo -u deploy docker compose up -d
```

Depois do merge, volte para `APP_TAG=latest`.

Para ver os logs:

```bash
cd /opt/aprova && docker compose logs -f app
```

### Configurar o deploy automático

Feito uma vez, como `root` na VPS. A chave criada aqui só consegue rodar o `scripts/deploy.sh`: o `authorized_keys` força esse comando e bloqueia terminal e túneis.

**1. Usuário `deploy`, dono da pasta do Aprova e com acesso ao Docker:**

```bash
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy; usermod -aG docker deploy && chown -R deploy:deploy /opt/aprova && git config --global --add safe.directory /opt/aprova && sudo -u deploy git -C /opt/aprova pull --ff-only
```

O `git pull` no fim traz o `scripts/deploy.sh` para a VPS.

**2. Chave SSH só para o deploy:**

```bash
sudo -u deploy ssh-keygen -q -t ed25519 -N '' -C github-actions-aprova -f /home/deploy/chave-github && install -d -m 700 -o deploy -g deploy /home/deploy/.ssh && echo "restrict,command=\"/opt/aprova/scripts/deploy.sh\" $(cat /home/deploy/chave-github.pub)" > /home/deploy/.ssh/authorized_keys && chown deploy:deploy /home/deploy/.ssh/authorized_keys && chmod 600 /home/deploy/.ssh/authorized_keys
```

**3. Testar a chave** (deve responder "Conexão de deploy ok"):

```bash
ssh -i /home/deploy/chave-github -o StrictHostKeyChecking=accept-new deploy@localhost teste
```

**4. Salvar três segredos no GitHub.** No repositório, abra **Settings → Secrets and variables → Actions → New repository secret** e crie:

| Nome | Valor |
| --- | --- |
| `DEPLOY_HOST` | `195.35.3.132` |
| `DEPLOY_KNOWN_HOSTS` | a saída de `ssh-keyscan -t ed25519 195.35.3.132 2>/dev/null` (uma linha) |
| `DEPLOY_SSH_KEY` | a saída de `cat /home/deploy/chave-github`, inteira, da linha `-----BEGIN` até a `-----END` |

**5. Apagar a chave privada da VPS.** Ela só precisa existir no GitHub.

```bash
rm /home/deploy/chave-github
```

**Para desligar o deploy automático:** apague o segredo `DEPLOY_SSH_KEY` no GitHub, ou esvazie o arquivo `/home/deploy/.ssh/authorized_keys` na VPS.

## Restaurar um backup

Apaga os dados atuais e restaura o dump escolhido. Pede confirmação.

```bash
/opt/aprova/scripts/restaurar.sh /var/backups/aprova/aprova-AAAAMMDD-HHMMSS.dump
```

## Mudar de VPS

Na VPS da Global AD, ou em qualquer VPS só do Aprova:

1. Instale o Docker (passo 3), clone o repositório e copie o `.env` e a pasta `segredos/` da VPS antiga.
2. No `.env`, preencha `DOMINIO` (ex.: `aprova.globalad.com.br`) e `EMAIL_ACME` (e-mail para avisos do Let's Encrypt), e ajuste `APP_URL`.
3. Suba só o banco: `docker compose up -d db`.
4. Restaure o último dump: `scripts/restaurar.sh <arquivo.dump>`.
5. Suba tudo com o proxy do próprio projeto:

   ```bash
   docker compose --profile proxy up -d
   ```

6. Aponte o DNS do domínio para a nova VPS.

## Imagem privada no GHCR

Hoje o pacote é público (herdou a visibilidade do repositório) e a VPS baixa a imagem sem login. A imagem não leva segredos: o `.env` fica de fora.

Se o repositório ou o pacote virar privado (por exemplo, na organização da Global AD), crie um token clássico com a permissão `read:packages` e faça login na VPS uma vez:

```bash
docker login ghcr.io -u HiCarapeto
```

## Desenvolvimento local

Requer Node.js 22 e Docker.

```bash
cp .env.example .env
```

No `.env`, preencha `APP_URL=http://localhost:3000`, `POSTGRES_PASSWORD`, `DATABASE_URL=postgresql://aprova:<senha>@localhost:5432/aprova` e `EMAIL_REMETENTE`. Deixe `RESEND_API_KEY` vazia: os e-mails aparecem no terminal do `npm run dev`, com os links de convite.

Para criar o primeiro admin localmente (o link aparece no terminal):

```bash
export $(grep -E '^(DATABASE_URL|APP_URL)=' .env | xargs) && node infra/docker/criar-admin.mjs "Seu Nome" voce@exemplo.com --mostrar-link
```

```bash
docker compose -f compose.yaml -f compose.dev.yaml up -d db
```

```bash
npm install && npx prisma migrate deploy && npm run dev
```

Para testar a pilha completa com HTTPS local, preencha `DOMINIO=localhost` e `EMAIL_ACME`, e rode:

```bash
docker compose --profile proxy up -d --build
```

Depois abra <https://localhost/api/saude> (o navegador vai avisar que o certificado é local).
