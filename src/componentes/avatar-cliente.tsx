import { iniciais } from "@/lib/regras-clientes";

/** Logo do cliente (repassado do Drive) ou, sem logo, a cor com as iniciais. */
export function AvatarCliente({
  nome,
  cor,
  id,
  logo,
}: {
  nome: string;
  cor: string | null;
  id?: string;
  logo?: string | null;
}) {
  if (id && logo)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="avatar avatar-logo" src={`/api/clientes/${id}/logo?v=${encodeURIComponent(logo)}`} alt="" />
    );
  return (
    <span className="avatar" style={{ background: cor ?? "var(--surface-2)" }} aria-hidden="true">
      {iniciais(nome)}
    </span>
  );
}
