// Cria (ou reconvida) um admin e manda o convite por e-mail.
// Uso, na pasta do projeto na VPS:
//   docker compose exec app node criar-admin.mjs "Nome Sobrenome" email@exemplo.com
// Opção --mostrar-link: imprime o link em vez de (ou além de) mandar o e-mail.
// O link é uma credencial até ser usado: não compartilhe.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import pg from "pg";

const args = process.argv.slice(2);
const mostrarLink = args.includes("--mostrar-link");
const [nome, emailBruto] = args.filter((a) => !a.startsWith("--"));

function sair(mensagem) {
  console.error(mensagem);
  process.exit(1);
}

if (!nome || !emailBruto) sair('Uso: node criar-admin.mjs "Nome Sobrenome" email@exemplo.com [--mostrar-link]');
const email = emailBruto.trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) sair(`E-mail inválido: ${emailBruto}`);

const { DATABASE_URL, APP_URL, RESEND_API_KEY, EMAIL_REMETENTE } = process.env;
if (!DATABASE_URL || !APP_URL) sair("DATABASE_URL e APP_URL precisam estar definidas (rode dentro do contêiner app).");
if (!RESEND_API_KEY && !mostrarLink) sair("RESEND_API_KEY não definida. Configure o .env ou use --mostrar-link.");

const VALIDADE_MS = 72 * 60 * 60 * 1000;
const cliente = new pg.Client({ connectionString: DATABASE_URL });
await cliente.connect();

try {
  await cliente.query("BEGIN");
  const existente = await cliente.query("SELECT id, status, papel FROM usuarios WHERE email = $1", [email]);
  let usuarioId;
  if (existente.rowCount) {
    const u = existente.rows[0];
    if (u.status === "ativo") sair(`${email} já tem acesso ativo (${u.papel}). Para trocar a senha, use "Esqueci minha senha".`);
    usuarioId = u.id;
    await cliente.query(
      "UPDATE usuarios SET nome = $1, papel = 'admin', status = 'convidado', atualizado_em = now() WHERE id = $2",
      [nome.trim(), usuarioId],
    );
    console.log(`Usuário ${email} já existia (${u.status}); virou admin convidado.`);
  } else {
    usuarioId = randomUUID();
    await cliente.query(
      "INSERT INTO usuarios (id, nome, email, papel, status, atualizado_em) VALUES ($1, $2, $3, 'admin', 'convidado', now())",
      [usuarioId, nome.trim(), email],
    );
    console.log(`Admin ${email} criado.`);
  }

  // Invalida convites anteriores e emite um novo
  await cliente.query(
    "UPDATE tokens SET vence_em = now(), atualizado_em = now() WHERE usuario_id = $1 AND usado_em IS NULL AND vence_em > now()",
    [usuarioId],
  );
  const token = randomBytes(32).toString("base64url");
  await cliente.query(
    "INSERT INTO tokens (id, usuario_id, tipo, hash_token, vence_em, atualizado_em) VALUES ($1, $2, 'convite', $3, $4, now())",
    [randomUUID(), usuarioId, createHash("sha256").update(token).digest("hex"), new Date(Date.now() + VALIDADE_MS)],
  );
  await cliente.query("COMMIT");

  const link = `${APP_URL.replace(/\/+$/, "")}/convite/${token}`;

  if (RESEND_API_KEY) {
    const resposta = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: EMAIL_REMETENTE,
        to: [email],
        subject: "Seu acesso de admin ao Global AD Aprova",
        text: `Olá!\n\nSeu acesso de admin ao Global AD Aprova foi criado. Crie a sua senha neste link (vale por 72 horas e só pode ser usado uma vez):\n${link}\n`,
        html: `<p>Olá!</p><p>Seu acesso de admin ao <b>Global AD Aprova</b> foi criado.</p><p><a href="${link}">Criar minha senha</a></p><p style="color:#6b6570;font-size:13px">O link vale por 72 horas e só pode ser usado uma vez.</p>`,
      }),
      signal: AbortSignal.timeout(15_000),
    }).catch((e) => ({ ok: false, status: "sem resposta", text: async () => e.message }));
    if (resposta.ok) console.log(`Convite enviado para ${email}. Confira a caixa de entrada (e o spam).`);
    else console.error(`O e-mail não saiu (HTTP ${resposta.status}): ${await resposta.text()}`);
  }
  if (mostrarLink) console.log(`\nLink do convite (não compartilhe):\n${link}\n`);
} catch (e) {
  await cliente.query("ROLLBACK").catch(() => {});
  throw e;
} finally {
  await cliente.end();
}
