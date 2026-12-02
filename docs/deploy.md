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

## Atualizar

Depois que um pull request é aprovado e entra na `main`, o GitHub publica a imagem `latest`. Na VPS:

```bash
cd /opt/aprova && git pull && docker compose pull && docker compose up -d
```

O `git pull` traz mudanças no `compose.yaml` e nos scripts. A imagem traz o código do app. As migrações do banco rodam sozinhas na subida.

Para testar um pull request antes do merge, use `APP_TAG=pr-<número>` no `.env` e rode os mesmos comandos (com `git checkout <branch>` no lugar do `git pull`, se o PR mudar o compose). Depois do merge, volte para `APP_TAG=latest`.

Para ver os logs:

```bash
cd /opt/aprova && docker compose logs -f app
```

## Restaurar um backup

Apaga os dados atuais e restaura o dump escolhido. Pede confirmação.

```bash
/opt/aprova/scripts/restaurar.sh /var/backups/aprova/aprova-AAAAMMDD-HHMMSS.dump
```

## Mudar de VPS

Na VPS da Global AD, ou em qualquer VPS só do Aprova:

1. Instale o Docker (passo 3), clone o repositório e copie o `.env` da VPS antiga.
2. No `.env`, preencha `DOMINIO` (ex.: `aprova.globalad.com.br`) e `EMAIL_ACME` (e-mail para avisos do Let's Encrypt), e ajuste `APP_URL`.
3. Suba só o banco: `docker compose up -d db`.
4. Restaure o último dump: `scripts/restaurar.sh <arquivo.dump>`.
5. Suba tudo com o proxy do próprio projeto:

   ```bash
   docker compose --profile proxy up -d
   ```

6. Aponte o DNS do domínio para a nova VPS.

## Imagem privada no GHCR

O GitHub cria o pacote da imagem como privado na primeira publicação. Como o código já é público e a imagem não leva segredos (o `.env` fica de fora), o mais simples é torná-la pública: no GitHub, em **Packages → globalad-aprova → Package settings → Change visibility → Public**.

Se preferir manter privada, crie um token clássico com a permissão `read:packages` e faça login na VPS uma vez:

```bash
docker login ghcr.io -u HiCarapeto
```

## Desenvolvimento local

Requer Node.js 22 e Docker.

```bash
cp .env.example .env
```

No `.env`, preencha `APP_URL=http://localhost:3000`, `POSTGRES_PASSWORD` e `DATABASE_URL=postgresql://aprova:<senha>@localhost:5432/aprova`.

```bash
docker compose -f compose.yaml -f compose.dev.yaml up -d db
```

```bash
npm install && npm run dev
```

Para testar a pilha completa com HTTPS local, preencha `DOMINIO=localhost` e `EMAIL_ACME`, e rode:

```bash
docker compose --profile proxy up -d --build
```

Depois abra <https://localhost/api/saude> (o navegador vai avisar que o certificado é local).
