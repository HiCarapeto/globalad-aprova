import { env } from "@/lib/env";

/**
 * Envio de e-mail transacional. Hoje pelo Resend (API HTTP, sem SDK);
 * para trocar de serviço, só este arquivo muda.
 */
export type Email = {
  para: string;
  assunto: string;
  html: string;
  texto: string;
};

export class FalhaNoEnvio extends Error {}

export async function enviarEmail(email: Email): Promise<void> {
  const { RESEND_API_KEY, EMAIL_REMETENTE } = env();

  if (!RESEND_API_KEY) {
    // Só acontece fora de produção (o .env exige a chave em produção)
    console.info(
      `[email] (sem RESEND_API_KEY, não enviado)\nPara: ${email.para}\nAssunto: ${email.assunto}\n\n${email.texto}\n`,
    );
    return;
  }

  const resposta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: EMAIL_REMETENTE,
      to: [email.para],
      subject: email.assunto,
      html: email.html,
      text: email.texto,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!resposta.ok) {
    const detalhe = await resposta.text().catch(() => "");
    console.error(`[email] falha ao enviar para ${email.para}: HTTP ${resposta.status} ${detalhe}`);
    throw new FalhaNoEnvio(`O serviço de e-mail recusou o envio (HTTP ${resposta.status}).`);
  }

  const { id } = (await resposta.json().catch(() => ({}))) as { id?: string };
  console.info(`[email] enviado para ${email.para} · "${email.assunto}" · id ${id ?? "?"}`);
}
