import { describe, expect, it } from "vitest";
import {
  alternarSalvo,
  atualizarNota,
  autoresCurtos,
  chaveArtigo,
  ehAcessoAberto,
  estaSalvo,
  filtrarBiblioteca,
  formatarData,
  formatarNumero,
  limparTitulo,
  linkArtigo,
  montarConsulta,
  paraSalvo,
  parametroOrdenacao,
  periodico,
  resumoResultados,
  validarAnos,
} from "./epmc";
import { artigos } from "../test/fixtures";

const semFiltro = { anoDe: null, anoAte: null, acessoAberto: false, ordenacao: "relevancia" as const };

describe("utilitários do Europe PMC Papers", () => {
  it("monta consulta simples", () => {
    expect(montarConsulta("crispr", semFiltro)).toBe("crispr");
  });

  it("agrupa termos com espaço entre parênteses", () => {
    expect(montarConsulta("vacina dengue", semFiltro)).toBe("(vacina dengue)");
    expect(montarConsulta("dengue OR zika", semFiltro)).toBe("dengue OR zika");
  });

  it("adiciona faixa de anos e acesso aberto", () => {
    expect(montarConsulta("cancer", { ...semFiltro, anoDe: 2020, anoAte: 2024, acessoAberto: true })).toBe(
      "cancer AND PUB_YEAR:[2020 TO 2024] AND OPEN_ACCESS:y",
    );
    expect(montarConsulta("cancer", { ...semFiltro, anoDe: 2020 })).toMatch(/PUB_YEAR:\[2020 TO \d{4}\]/);
    expect(montarConsulta("cancer", { ...semFiltro, anoAte: 2010 })).toBe("cancer AND PUB_YEAR:[1800 TO 2010]");
    expect(montarConsulta("cancer", { ...semFiltro, anoDe: 2024, anoAte: 2020 })).toBe("cancer AND PUB_YEAR:[2020 TO 2024]");
  });

  it("remove aspas da busca", () => {
    expect(montarConsulta('  "crispr"  ', semFiltro)).toBe("crispr");
  });

  it("traduz a ordenação", () => {
    expect(parametroOrdenacao("citacoes")).toBe("CITED desc");
    expect(parametroOrdenacao("recentes")).toBe("P_PDATE_D desc");
    expect(parametroOrdenacao("relevancia")).toBe("");
  });

  it("identifica artigos e acesso aberto", () => {
    expect(chaveArtigo(artigos[2])).toBe("PMC:3");
    expect(ehAcessoAberto(artigos[0])).toBe(true);
    expect(ehAcessoAberto(artigos[1])).toBe(false);
  });

  it("obtém periódico e limpa marcações do título", () => {
    expect(periodico(artigos[0])).toBe("The New England journal of medicine");
    expect(periodico(artigos[1])).toBe("N Engl J Med");
    expect(periodico(artigos[2])).toBe("Periódico não informado");
    expect(limparTitulo(artigos[1].title)).toBe("A Novel Coronavirus from Patients with Pneumonia in China, 2019.");
  });

  it("encurta lista de autores", () => {
    expect(autoresCurtos(artigos[0].authorString)).toBe("Guan WJ, Ni ZY, Hu Y e mais 1");
    expect(autoresCurtos(artigos[1].authorString)).toBe("Zhu N, Zhang D");
    expect(autoresCurtos(undefined)).toBe("Autoria não informada");
  });

  it("gera link pelo DOI ou pelo Europe PMC", () => {
    expect(linkArtigo(artigos[0])).toBe("https://doi.org/10.1056/NEJMoa2002032");
    expect(linkArtigo(artigos[2])).toBe("https://europepmc.org/article/PMC/3");
  });

  it("formata números e datas", () => {
    expect(formatarNumero(5699939)).toBe("5.699.939");
    expect(formatarData("2020-02-28")).toBe("28/02/2020");
    expect(formatarData(undefined)).toBe("");
  });

  it("salva, alterna e identifica artigos na biblioteca", () => {
    const salvo = paraSalvo(artigos[0], new Date("2026-01-01T00:00:00Z"));
    expect(salvo).toMatchObject({ chave: "MED:1", ano: "2020", acessoAberto: true, nota: "" });
    const lista = alternarSalvo([], artigos[0]);
    expect(lista).toHaveLength(1);
    expect(estaSalvo(lista, artigos[0])).toBe(true);
    expect(alternarSalvo(lista, artigos[0])).toHaveLength(0);
  });

  it("atualiza notas e filtra a biblioteca", () => {
    let lista = alternarSalvo(alternarSalvo([], artigos[0]), artigos[1]);
    lista = atualizarNota(lista, "MED:1", "Ler depois");
    expect(lista.find((s) => s.chave === "MED:1")?.nota).toBe("Ler depois");
    expect(filtrarBiblioteca(lista, "depois", false)).toHaveLength(1);
    expect(filtrarBiblioteca(lista, "novel", false)).toHaveLength(1);
    expect(filtrarBiblioteca(lista, "", true).map((s) => s.chave)).toEqual(["MED:1"]);
  });

  it("valida anos", () => {
    expect(validarAnos(null, null)).toBeNull();
    expect(validarAnos(2020, 2024)).toBeNull();
    expect(validarAnos(1500, null)).toMatch(/Informe anos/);
    expect(validarAnos(2020.5, null)).toMatch(/Informe anos/);
  });

  it("resume os resultados", () => {
    expect(resumoResultados(artigos)).toEqual({ abertos: 2, citacoes: 53754, anoMaisRecente: "2021" });
    expect(resumoResultados([]).anoMaisRecente).toBeNull();
  });
});
