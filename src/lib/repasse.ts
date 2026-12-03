import { baixarArquivo, baixarMiniatura } from "@/lib/google/drive";

/** Quadro mostrado enquanto o Drive ainda gera a miniatura de um vídeo. */
const AGUARDANDO_MINIATURA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<rect width="400" height="400" fill="#242228"/>
<circle cx="200" cy="170" r="44" fill="none" stroke="#a8a3ae" stroke-width="6"/>
<path d="M188 148v44l36-22z" fill="#a8a3ae"/>
<text x="200" y="262" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" font-weight="bold" fill="#ffffff">Vídeo</text>
<text x="200" y="298" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" fill="#a8a3ae">miniatura em processamento</text>
</svg>`;

function imagem(resposta: Response, cache: string): Response {
  return new Response(resposta.body, {
    headers: { "Content-Type": resposta.headers.get("content-type") ?? "image/jpeg", "Cache-Control": cache },
  });
}

/**
 * Repassa um arquivo do Drive para o navegador, sem gravar na VPS.
 * Com ?miniatura=1, devolve sempre uma imagem para listas:
 * - a miniatura do Drive, quando ele já gerou;
 * - num vídeo sem miniatura ainda, a capa (se houver) ou um quadro de espera,
 *   sem cache, para a miniatura de verdade aparecer quando ficar pronta;
 * - numa imagem sem miniatura, a própria imagem.
 */
export async function repassarDoDrive(
  driveId: string,
  pedido: Request,
  opcoes: { tipo: "imagem" | "video"; capaDriveId?: string | null } = { tipo: "imagem" },
): Promise<Response> {
  const url = new URL(pedido.url);
  if (url.searchParams.get("miniatura") === "1") {
    const mini = await baixarMiniatura(driveId).catch(() => null);
    if (mini?.body) return imagem(mini, "private, max-age=3600");
    if (opcoes.tipo === "video") {
      if (opcoes.capaDriveId) {
        const capa =
          (await baixarMiniatura(opcoes.capaDriveId).catch(() => null)) ??
          (await baixarArquivo(opcoes.capaDriveId).catch(() => null));
        if (capa?.ok && capa.body) return imagem(capa, "private, max-age=60");
      }
      return new Response(AGUARDANDO_MINIATURA, {
        headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" },
      });
    }
  }
  const resposta = await baixarArquivo(driveId, pedido.headers.get("range"));
  if (!resposta.ok && resposta.status !== 206) {
    console.error(`[midia] Drive respondeu HTTP ${resposta.status} para ${driveId}`);
    return new Response("Arquivo indisponível no Drive.", { status: 502 });
  }
  const cabecalhos = new Headers({ "Cache-Control": "private, max-age=3600", "Accept-Ranges": "bytes" });
  for (const h of ["content-type", "content-length", "content-range"]) {
    const v = resposta.headers.get(h);
    if (v) cabecalhos.set(h, v);
  }
  return new Response(resposta.body, { status: resposta.status, headers: cabecalhos });
}
