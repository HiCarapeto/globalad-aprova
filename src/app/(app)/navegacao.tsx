"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Navegacao({ itens }: { itens: { href: string; rotulo: string }[] }) {
  const caminho = usePathname();
  return (
    <nav className="nav" aria-label="Seções">
      {itens.map((i) => {
        const atual = i.href === "/" ? caminho === "/" : caminho.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={atual ? "page" : undefined}>
            {i.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
