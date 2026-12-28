import type { Artigo } from "../types/epmc";

export const artigos: Artigo[] = [
  {
    id: "1",
    source: "MED",
    title: "Clinical Characteristics of Coronavirus Disease 2019 in China.",
    authorString: "Guan WJ, Ni ZY, Hu Y, Liang WH.",
    journalInfo: { journal: { title: "The New England journal of medicine" } },
    pubYear: "2020",
    firstPublicationDate: "2020-02-28",
    abstractText: "Resumo do primeiro artigo.",
    isOpenAccess: "Y",
    citedByCount: 19122,
    doi: "10.1056/NEJMoa2002032",
    pubTypeList: { pubType: ["Journal Article"] },
    keywordList: { keyword: ["COVID-19", "China"] },
  },
  {
    id: "2",
    source: "MED",
    title: "A <i>Novel</i> Coronavirus from Patients with Pneumonia in China, 2019.",
    authorString: "Zhu N, Zhang D.",
    journalTitle: "N Engl J Med",
    pubYear: "2020",
    isOpenAccess: "N",
    citedByCount: 18524,
  },
  {
    id: "3",
    source: "PMC",
    pmcid: "PMC3",
    title: "Twelve years of SAMtools and BCFtools.",
    pubYear: "2021",
    isOpenAccess: "Y",
    citedByCount: 16108,
    abstractText: "Resumo do terceiro artigo.",
  },
];

export function respostaBusca(lista: Artigo[] = artigos, hitCount = 45, nextCursorMark = "CURSOR2") {
  return { hitCount, nextCursorMark, resultList: { result: lista } };
}
