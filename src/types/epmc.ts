export type Ordenacao = "relevancia" | "citacoes" | "recentes";

export interface Filtros {
  anoDe: number | null;
  anoAte: number | null;
  acessoAberto: boolean;
  ordenacao: Ordenacao;
}

export interface Artigo {
  id: string;
  source: string;
  pmid?: string;
  pmcid?: string;
  doi?: string;
  title: string;
  authorString?: string;
  journalTitle?: string;
  journalInfo?: { journal?: { title?: string; medlineAbbreviation?: string } };
  pubYear?: string;
  firstPublicationDate?: string;
  abstractText?: string;
  isOpenAccess?: string;
  citedByCount?: number;
  keywordList?: { keyword?: string[] };
  pubTypeList?: { pubType?: string[] };
  language?: string;
}

export interface ResultadoBusca {
  hitCount: number;
  nextCursorMark?: string;
  artigos: Artigo[];
}

export interface ArtigoSalvo {
  chave: string;
  titulo: string;
  autores: string;
  ano: string;
  periodico: string;
  doi?: string;
  acessoAberto: boolean;
  nota: string;
  salvoEm: string;
}
