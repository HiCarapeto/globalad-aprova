import { db } from "@/lib/db";
import { midiaVisivel } from "@/lib/publicacoes";
import { repassarDoDrive } from "@/lib/repasse";
import { obterSessao } from "@/lib/sessao";

export const dynamic = "force-dynamic";

/** Imagem ou vídeo de uma publicação, repassado do Drive. */
export async function GET(pedido: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await obterSessao();
  if (!sessao) return new Response("Entre de novo.", { status: 401 });
  const { id } = await params;
  const midia = /^[0-9a-f-]{36}$/i.test(id) ? await midiaVisivel(sessao.usuario, id) : null;
  if (!midia) return new Response("Não encontrado.", { status: 404 });

  // Num vídeo de uma rede, a capa serve de miniatura enquanto o Drive processa
  const capa =
    midia.tipo === "video" && midia.varianteId
      ? await db().midia.findFirst({
          where: { varianteId: midia.varianteId, uso: "capa", excluidoEm: null },
          select: { driveId: true },
        })
      : null;
  return repassarDoDrive(midia.driveId, pedido, { tipo: midia.tipo, capaDriveId: capa?.driveId });
}
