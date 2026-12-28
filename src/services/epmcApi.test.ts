import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, buscarArtigos, montarUrl } from "./epmcApi";
import { artigos, respostaBusca } from "../test/fixtures";

const filtros = { anoDe: null, anoAte: null, acessoAberto: false, ordenacao: "relevancia" as const };

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn().mockResolvedValue({ ok: status >= 200 && status < 300, status, json: async () => body });
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("serviço da API do Europe PMC", () => {
  it("monta a URL com parâmetros", () => {
    const url = new URL(montarUrl("cancer", filtros));
    expect(url.origin + url.pathname).toBe("https://www.ebi.ac.uk/europepmc/webservices/rest/search");
    expect(url.searchParams.get("query")).toBe("cancer");
    expect(url.searchParams.get("format")).toBe("json");
    expect(url.searchParams.get("resultType")).toBe("core");
    expect(url.searchParams.get("pageSize")).toBe("20");
    expect(url.searchParams.get("cursorMark")).toBe("*");
    expect(url.searchParams.has("sort")).toBe(false);
  });

  it("inclui ordenação e cursor", () => {
    const url = new URL(montarUrl("cancer", { ...filtros, ordenacao: "citacoes" }, "ABC", 10));
    expect(url.searchParams.get("sort")).toBe("CITED desc");
    expect(url.searchParams.get("cursorMark")).toBe("ABC");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  it("retorna artigos, total e próximo cursor", async () => {
    mockFetch(respostaBusca());
    const r = await buscarArtigos("covid", filtros);
    expect(r.artigos).toHaveLength(3);
    expect(r.hitCount).toBe(45);
    expect(r.nextCursorMark).toBe("CURSOR2");
  });

  it("descarta artigos inválidos", async () => {
    mockFetch(respostaBusca([...artigos, { id: "x" } as never]));
    expect((await buscarArtigos("covid", filtros)).artigos).toHaveLength(3);
  });

  it("falha com formato inesperado", async () => {
    mockFetch({ foo: 1 });
    await expect(buscarArtigos("covid", filtros)).rejects.toThrow("Formato inesperado");
  });

  it("informa erros HTTP", async () => {
    mockFetch({}, 500);
    await expect(buscarArtigos("covid", filtros)).rejects.toBeInstanceOf(ApiError);
  });

  it("informa falha de conexão", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(buscarArtigos("covid", filtros)).rejects.toThrow("Sem conexão");
  });

  it("informa JSON inválido", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => { throw new Error("x"); } }));
    await expect(buscarArtigos("covid", filtros)).rejects.toThrow("JSON válido");
  });
});
