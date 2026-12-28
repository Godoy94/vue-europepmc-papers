import type { Artigo, ArtigoSalvo, Filtros } from "../types/epmc";

export const ANO_MINIMO = 1800;

export function escaparTermo(termo: string): string {
  return termo.replace(/["\\]/g, " ").replace(/\s+/g, " ").trim();
}

export function montarConsulta(termo: string, filtros: Filtros): string {
  const base = escaparTermo(termo);
  const partes = [base.includes(" ") && !/\b(AND|OR|NOT)\b/.test(base) ? `(${base})` : base];
  const de = filtros.anoDe;
  const ate = filtros.anoAte;
  if (de || ate) {
    const inicio = de ?? ANO_MINIMO;
    const fim = ate ?? new Date().getFullYear() + 2;
    partes.push(`PUB_YEAR:[${Math.min(inicio, fim)} TO ${Math.max(inicio, fim)}]`);
  }
  if (filtros.acessoAberto) partes.push("OPEN_ACCESS:y");
  return partes.filter(Boolean).join(" AND ");
}

export function parametroOrdenacao(ordenacao: Filtros["ordenacao"]): string {
  if (ordenacao === "citacoes") return "CITED desc";
  if (ordenacao === "recentes") return "P_PDATE_D desc";
  return "";
}

export function chaveArtigo(a: Pick<Artigo, "id" | "source">): string {
  return `${a.source}:${a.id}`;
}

export function ehAcessoAberto(a: Artigo): boolean {
  return a.isOpenAccess === "Y";
}

export function periodico(a: Artigo): string {
  return a.journalInfo?.journal?.title ?? a.journalTitle ?? "Periódico não informado";
}

export function limparTitulo(titulo: string): string {
  return titulo.replace(/<[^>]+>/g, "").trim();
}

export function autoresCurtos(autores?: string, maximo = 3): string {
  if (!autores) return "Autoria não informada";
  const lista = autores
    .replace(/\.$/, "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (lista.length <= maximo) return lista.join(", ");
  return `${lista.slice(0, maximo).join(", ")} e mais ${lista.length - maximo}`;
}

export function linkArtigo(a: Artigo): string {
  if (a.doi) return `https://doi.org/${a.doi}`;
  return `https://europepmc.org/article/${a.source}/${a.id}`;
}

export function formatarNumero(valor: number): string {
  return new Intl.NumberFormat("pt-BR").format(valor);
}

export function formatarData(iso?: string): string {
  if (!iso) return "";
  const [ano, mes, dia] = iso.split("-");
  if (!ano) return "";
  return dia && mes ? `${dia}/${mes}/${ano}` : mes ? `${mes}/${ano}` : ano;
}

export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function filtrarBiblioteca(lista: ArtigoSalvo[], busca: string, somenteAbertos: boolean): ArtigoSalvo[] {
  const termo = normalizar(busca.trim());
  return lista.filter((a) => {
    const casa =
      !termo ||
      normalizar(a.titulo).includes(termo) ||
      normalizar(a.autores).includes(termo) ||
      normalizar(a.nota).includes(termo) ||
      normalizar(a.periodico).includes(termo);
    return casa && (!somenteAbertos || a.acessoAberto);
  });
}

export function paraSalvo(a: Artigo, agora = new Date()): ArtigoSalvo {
  return {
    chave: chaveArtigo(a),
    titulo: limparTitulo(a.title),
    autores: a.authorString ?? "",
    ano: a.pubYear ?? "",
    periodico: periodico(a),
    doi: a.doi,
    acessoAberto: ehAcessoAberto(a),
    nota: "",
    salvoEm: agora.toISOString(),
  };
}

export function alternarSalvo(lista: ArtigoSalvo[], artigo: Artigo): ArtigoSalvo[] {
  const chave = chaveArtigo(artigo);
  if (lista.some((s) => s.chave === chave)) return lista.filter((s) => s.chave !== chave);
  return [paraSalvo(artigo), ...lista];
}

export function estaSalvo(lista: ArtigoSalvo[], artigo: Pick<Artigo, "id" | "source">): boolean {
  const chave = chaveArtigo(artigo);
  return lista.some((s) => s.chave === chave);
}

export function atualizarNota(lista: ArtigoSalvo[], chave: string, nota: string): ArtigoSalvo[] {
  return lista.map((s) => (s.chave === chave ? { ...s, nota } : s));
}

export function validarAnos(de: number | null, ate: number | null): string | null {
  const maximo = new Date().getFullYear() + 2;
  for (const ano of [de, ate]) {
    if (ano !== null && (!Number.isInteger(ano) || ano < ANO_MINIMO || ano > maximo)) {
      return `Informe anos entre ${ANO_MINIMO} e ${maximo}.`;
    }
  }
  return null;
}

export function resumoResultados(artigos: Artigo[]) {
  if (!artigos.length) return { abertos: 0, citacoes: 0, anoMaisRecente: null as string | null };
  const anos = artigos.map((a) => Number(a.pubYear)).filter((n) => Number.isFinite(n));
  return {
    abertos: artigos.filter(ehAcessoAberto).length,
    citacoes: artigos.reduce((acc, a) => acc + (a.citedByCount ?? 0), 0),
    anoMaisRecente: anos.length ? String(Math.max(...anos)) : null,
  };
}

export const SUGESTOES = ["inteligência artificial medicina", "CRISPR", "vacina dengue", "microbioma intestinal", "Alzheimer"];
