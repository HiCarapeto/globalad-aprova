/**
 * Datas no fuso de São Paulo. O banco guarda em UTC; a tela mostra e recebe
 * no horário de Brasília (sem horário de verão desde 2019: sempre UTC−3).
 */
export const FUSO = "America/Sao_Paulo";

/** "2026-12-10T10:00" (campo datetime-local, horário de Brasília) → Date em UTC. */
export function deCampoLocal(valor: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valor.trim());
  if (!m) return null;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function partes(d: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: FUSO,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return p as Record<"year" | "month" | "day" | "hour" | "minute", string>;
}

/** Date → valor para o campo datetime-local, no horário de Brasília. */
export function paraCampoLocal(d: Date | null | undefined): string {
  if (!d) return "";
  const p = partes(d);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** "2026-12" do horário de Brasília. */
export function chaveDoMes(d: Date): string {
  const p = partes(d);
  return `${p.year}-${p.month}`;
}

/** Início e fim (exclusivo) de um mês "AAAA-MM" no horário de Brasília. */
export function intervaloDoMes(chave: string): { inicio: Date; fim: Date } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(chave);
  if (!m) return null;
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12) return null;
  const inicio = new Date(`${m[1]}-${m[2]}-01T00:00:00-03:00`);
  const proximo = mes === 12 ? `${ano + 1}-01` : `${ano}-${String(mes + 1).padStart(2, "0")}`;
  return { inicio, fim: new Date(`${proximo}-01T00:00:00-03:00`) };
}

export function somarMeses(chave: string, n: number): string {
  const [a, m] = chave.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function nomeDoMes(chave: string): string {
  const [a, m] = chave.split("-").map(Number);
  return `${MESES[m - 1]} de ${a}`;
}

/** "ter., 10/12 às 10:00" */
export function formatarDataHora(d: Date | null | undefined): string {
  if (!d) return "Sem data";
  const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, weekday: "short", day: "2-digit", month: "2-digit" }).format(d);
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(d);
  return `${dia} às ${hora}`;
}
