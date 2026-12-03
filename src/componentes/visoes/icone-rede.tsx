import type { Rede } from "@/generated/prisma/enums";

/** Ícones das redes, iguais aos do protótipo. */
const CAMINHOS: Record<Rede, string> = {
  instagram: `<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6" fill="currentColor"/>`,
  facebook: `<path d="M17 3h-3a4.5 4.5 0 0 0-4.5 4.5V10H7v3.5h2.5V21H13v-7.5h3l.6-3.5H13V7.8c0-.6.4-1 1-1h3z"/>`,
  linkedin: `<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V16.5M8 7.5v.01M11.5 16.5v-6M11.5 13c0-1.6 1-2.6 2.4-2.6s2.1.9 2.1 2.6v3.5"/>`,
  x: `<path d="M4 4h4.2L20 20h-4.2z"/><path d="M19.5 4l-6.6 7.2M4.5 20l6.6-7.2"/>`,
  tiktok: `<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.6 2.3 4.6 5 5"/>`,
  youtube: `<path d="M2.6 16.8a23 23 0 0 1 0-9.6 2 2 0 0 1 1.5-1.5 48 48 0 0 1 15.8 0 2 2 0 0 1 1.5 1.5 23 23 0 0 1 0 9.6 2 2 0 0 1-1.5 1.5 48 48 0 0 1-15.8 0 2 2 0 0 1-1.5-1.5z"/><path d="M10 9.2v5.6l4.8-2.8z"/>`,
};

export function IconeRede({ rede, tamanho = 16 }: { rede: Rede; tamanho?: number }) {
  return (
    <svg
      className="ni"
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: CAMINHOS[rede] }}
    />
  );
}
