import type { Email } from "./enviar";

/** Escapa texto para HTML. */
function h(texto: string): string {
  return texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function primeiroNome(nome: string) {
  return nome.trim().split(/\s+/)[0] || nome;
}

/** Moldura comum: simples, legível em qualquer cliente de e-mail. */
function moldura(titulo: string, corpo: string): string {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(titulo)}</title></head>
<body style="margin:0;padding:24px 12px;background:#f7f4f5;font-family:Arial,Helvetica,sans-serif;color:#111013">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e4dde0;border-radius:12px">
      <tr><td style="padding:28px 28px 8px">
        <div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#b25a80;font-weight:bold">Global AD Aprova</div>
      </td></tr>
      <tr><td style="padding:8px 28px 28px;font-size:15px;line-height:1.55">${corpo}</td></tr>
    </table>
    <p style="font-size:12px;color:#6b6570;max-width:520px;margin:16px auto 0">Você recebeu este e-mail porque alguém da Global AD cadastrou o seu endereço no Aprova. Se não esperava por ele, pode ignorar.</p>
  </td></tr></table>
</body></html>`;
}

function botao(link: string, rotulo: string) {
  return `<p style="margin:24px 0"><a href="${h(link)}" style="display:inline-block;background:#ff93bb;color:#111013;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">${h(rotulo)}</a></p>
<p style="font-size:13px;color:#6b6570">Se o botão não funcionar, copie e cole este endereço no navegador:<br><span style="word-break:break-all">${h(link)}</span></p>`;
}

export function emailDeConvite(p: { nome: string; para: string; link: string; validadeHoras: number }): Email {
  const assunto = "Seu acesso ao Global AD Aprova";
  const texto = `Olá, ${primeiroNome(p.nome)}!

A Global AD criou um acesso para você no Aprova, onde as pautas e as publicações são enviadas para aprovação.

Para entrar, crie a sua senha neste link:
${p.link}

O link vale por ${p.validadeHoras} horas e só pode ser usado uma vez. Se ele vencer, peça um novo convite ao atendimento da Global AD.`;
  const html = moldura(
    assunto,
    `<p style="margin:0 0 12px">Olá, ${h(primeiroNome(p.nome))}!</p>
<p style="margin:0 0 12px">A Global AD criou um acesso para você no <b>Aprova</b>, onde as pautas e as publicações são enviadas para aprovação.</p>
<p style="margin:0">Para entrar, crie a sua senha:</p>
${botao(p.link, "Criar minha senha")}
<p style="margin:0;font-size:13px;color:#6b6570">O link vale por ${p.validadeHoras} horas e só pode ser usado uma vez. Se ele vencer, peça um novo convite ao atendimento da Global AD.</p>`,
  );
  return { para: p.para, assunto, html, texto };
}

export function emailDeRedefinicao(p: { nome: string; para: string; link: string; validadeMinutos: number }): Email {
  const assunto = "Redefinir sua senha do Global AD Aprova";
  const texto = `Olá, ${primeiroNome(p.nome)}!

Recebemos um pedido para redefinir a sua senha do Aprova. Para criar uma senha nova, use este link:
${p.link}

O link vale por ${p.validadeMinutos} minutos e só pode ser usado uma vez. Se você não pediu, ignore este e-mail: a sua senha atual continua valendo.`;
  const html = moldura(
    assunto,
    `<p style="margin:0 0 12px">Olá, ${h(primeiroNome(p.nome))}!</p>
<p style="margin:0">Recebemos um pedido para redefinir a sua senha do <b>Aprova</b>.</p>
${botao(p.link, "Criar uma senha nova")}
<p style="margin:0;font-size:13px;color:#6b6570">O link vale por ${p.validadeMinutos} minutos e só pode ser usado uma vez. Se você não pediu, ignore este e-mail: a sua senha atual continua valendo.</p>`,
  );
  return { para: p.para, assunto, html, texto };
}

/** Aviso do fluxo de aprovação: uma lista de itens e um botão para abrir. */
export function emailDeAviso(p: {
  nome: string;
  para: string;
  assunto: string;
  abertura: string;
  itens: string[];
  link: string;
  rotuloBotao: string;
}): Email {
  const texto = `Olá, ${primeiroNome(p.nome)}!

${p.abertura}

${p.itens.map((i) => `- ${i}`).join("\n")}

Abrir no Aprova: ${p.link}`;
  const html = moldura(
    p.assunto,
    `<p style="margin:0 0 12px">Olá, ${h(primeiroNome(p.nome))}!</p>
<p style="margin:0 0 12px">${h(p.abertura)}</p>
<ul style="margin:0 0 4px;padding-left:20px">${p.itens.map((i) => `<li style="margin:4px 0">${h(i)}</li>`).join("")}</ul>
${botao(p.link, p.rotuloBotao)}`,
  );
  return { para: p.para, assunto: p.assunto, html, texto };
}
