import { db } from "@/lib/db";
import { podeVerCliente } from "@/lib/clientes";
import { repassarDoDrive } from "@/lib/repasse";
import { obterSessao } from "@/lib/sessao";

export const dynamic = "force-dynamic";

/** Logo do cliente, repassado do Drive. */
export async function GET(pedido: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await obterSessao();
  if (!sessao) return new Response("Entre de novo.", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(await podeVerCliente(sessao.usuario, id)))
    return new Response("Não encontrado.", { status: 404 });
  const cliente = await db().cliente.findUnique({ where: { id }, select: { logoDriveId: true } });
  if (!cliente?.logoDriveId) return new Response("Sem logo.", { status: 404 });
  return repassarDoDrive(cliente.logoDriveId, pedido);
}
