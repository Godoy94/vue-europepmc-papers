import type { Artigo, Filtros, ResultadoBusca } from "../types/epmc";
import { montarConsulta, parametroOrdenacao } from "../utils/epmc";

export const EPMC_BASE = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";

export class ApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function ehAborto(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

export function montarUrl(termo: string, filtros: Filtros, cursorMark = "*", pageSize = 20): string {
  const params = new URLSearchParams({
    query: montarConsulta(termo, filtros),
    format: "json",
    resultType: "core",
    pageSize: String(pageSize),
    cursorMark,
  });
  const sort = parametroOrdenacao(filtros.ordenacao);
  if (sort) params.set("sort", sort);
  return `${EPMC_BASE}?${params.toString()}`;
}

export async function buscarArtigos(
  termo: string,
  filtros: Filtros,
  cursorMark = "*",
  pageSize = 20,
  signal?: AbortSignal,
): Promise<ResultadoBusca> {
  let response: Response;
  try {
    response = await fetch(montarUrl(termo, filtros, cursorMark, pageSize), {
      signal,
      headers: { Accept: "application/json" },
    });
  } catch (err) {
    if (ehAborto(err)) throw err;
    throw new ApiError("Sem conexão com o Europe PMC. Verifique sua internet e tente novamente.");
  }
  if (!response.ok) throw new ApiError(`Erro ${response.status} ao consultar o Europe PMC.`, response.status);
  let data: { hitCount?: unknown; nextCursorMark?: unknown; resultList?: { result?: unknown } } | null;
  try {
    data = (await response.json()) as typeof data;
  } catch {
    throw new ApiError("A resposta do Europe PMC não é um JSON válido.");
  }
  if (!data || !data.resultList || !Array.isArray(data.resultList.result)) {
    throw new ApiError("Formato inesperado na resposta do Europe PMC.");
  }
  const artigos = (data.resultList.result as Artigo[]).filter((a) => a && typeof a.id === "string" && typeof a.title === "string");
  return {
    hitCount: typeof data.hitCount === "number" ? data.hitCount : artigos.length,
    nextCursorMark: typeof data.nextCursorMark === "string" ? data.nextCursorMark : undefined,
    artigos,
  };
}
