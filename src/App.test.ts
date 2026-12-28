import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App.vue";
import { artigos, respostaBusca } from "./test/fixtures";

function resposta(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function instalarFetch(opcoes: { falha?: boolean; vazio?: boolean } = {}) {
  const fn = vi.fn(async (url: string) => {
    if (opcoes.falha) return resposta(503, {});
    if (opcoes.vazio) return resposta(200, respostaBusca([], 0));
    const u = new URL(url);
    if (u.searchParams.get("cursorMark") === "CURSOR2") return resposta(200, respostaBusca([artigos[2]], 45, "CURSOR2"));
    return resposta(200, respostaBusca());
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

async function montar() {
  const wrapper = mount(App);
  await flushPromises();
  return wrapper;
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("App do Europe PMC Papers", () => {
  it("busca o termo inicial ao abrir", async () => {
    const fn = instalarFetch();
    const wrapper = await montar();
    expect(String(fn.mock.calls[0][0])).toContain("query=CRISPR");
    expect(wrapper.findAll(".artigo")).toHaveLength(3);
    expect(wrapper.text()).toContain("45 resultados");
  });

  it("busca um novo termo", async () => {
    const fn = instalarFetch();
    const wrapper = await montar();
    await wrapper.find("#termo").setValue("vacina dengue");
    await wrapper.find(".busca-form").trigger("submit");
    await flushPromises();
    const ultima = new URL(String(fn.mock.calls.at(-1)![0]));
    expect(ultima.searchParams.get("query")).toBe("(vacina dengue)");
    expect(localStorage.getItem("europepmc-papers:ultima-busca")).toBe('"vacina dengue"');
  });

  it("usa sugestões", async () => {
    const fn = instalarFetch();
    const wrapper = await montar();
    await wrapper.findAll(".chip")[1].trigger("click");
    await flushPromises();
    expect(new URL(String(fn.mock.calls.at(-1)![0])).searchParams.get("query")).toBe("CRISPR");
  });

  it("aplica filtros de ano, acesso aberto e ordenação", async () => {
    const fn = instalarFetch();
    const wrapper = await montar();
    await wrapper.find("#termo").setValue("cancer");
    await wrapper.find("#ano-de").setValue(2020);
    await wrapper.find("#ano-ate").setValue(2024);
    await wrapper.find("#ordenacao").setValue("citacoes");
    await wrapper.find(".busca-form .check input").setValue(true);
    await wrapper.find(".busca-form").trigger("submit");
    await flushPromises();
    const u = new URL(String(fn.mock.calls.at(-1)![0]));
    expect(u.searchParams.get("query")).toBe("cancer AND PUB_YEAR:[2020 TO 2024] AND OPEN_ACCESS:y");
    expect(u.searchParams.get("sort")).toBe("CITED desc");
  });

  it("valida termo vazio e anos inválidos", async () => {
    instalarFetch();
    const wrapper = await montar();
    await wrapper.find("#termo").setValue("  ");
    await wrapper.find(".busca-form").trigger("submit");
    expect(wrapper.text()).toContain("Digite um termo");
    await wrapper.find("#termo").setValue("cancer");
    await wrapper.find("#ano-de").setValue(1200);
    await wrapper.find(".busca-form").trigger("submit");
    expect(wrapper.text()).toContain("Informe anos");
  });

  it("limpa filtros", async () => {
    const fn = instalarFetch();
    const wrapper = await montar();
    await wrapper.find("#ano-de").setValue(2020);
    await wrapper.findAll("button").find((b) => b.text() === "Limpar filtros")!.trigger("click");
    await flushPromises();
    expect(new URL(String(fn.mock.calls.at(-1)![0])).searchParams.get("query")).toBe("CRISPR");
    expect((wrapper.find("#ano-de").element as HTMLInputElement).value).toBe("");
  });

  it("expande e oculta o resumo", async () => {
    instalarFetch();
    const wrapper = await montar();
    expect(wrapper.find(".resumo-texto").exists()).toBe(false);
    const botao = wrapper.find(".link-btn");
    await botao.trigger("click");
    expect(wrapper.find(".resumo-texto").text()).toContain("Resumo do primeiro artigo.");
    expect(botao.attributes("aria-expanded")).toBe("true");
    await botao.trigger("click");
    expect(wrapper.find(".resumo-texto").exists()).toBe(false);
  });

  it("mostra quando não há resumo e limpa marcações do título", async () => {
    instalarFetch();
    const wrapper = await montar();
    expect(wrapper.text()).toContain("Resumo não disponível.");
    expect(wrapper.text()).toContain("A Novel Coronavirus");
    expect(wrapper.html()).not.toContain("&lt;i&gt;");
  });

  it("pagina com cursor", async () => {
    const fn = instalarFetch();
    const wrapper = await montar();
    const proxima = wrapper.findAll(".paginacao button")[1];
    expect(wrapper.findAll(".paginacao button")[0].attributes("disabled")).toBeDefined();
    await proxima.trigger("click");
    await flushPromises();
    expect(new URL(String(fn.mock.calls.at(-1)![0])).searchParams.get("cursorMark")).toBe("CURSOR2");
    expect(wrapper.text()).toContain("Página 2");
    expect(wrapper.findAll(".artigo")).toHaveLength(1);
    await wrapper.findAll(".paginacao button")[0].trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Página 1");
  });

  it("mostra erro e tenta novamente", async () => {
    instalarFetch({ falha: true });
    const wrapper = await montar();
    expect(wrapper.find(".state-error").exists()).toBe(true);
    expect(wrapper.text()).toContain("Erro 503");
    instalarFetch();
    await wrapper.find(".state-error button").trigger("click");
    await flushPromises();
    expect(wrapper.findAll(".artigo")).toHaveLength(3);
  });

  it("mostra estado vazio", async () => {
    instalarFetch({ vazio: true });
    const wrapper = await montar();
    expect(wrapper.find(".state-empty").exists()).toBe(true);
  });

  it("salva artigos na biblioteca e persiste", async () => {
    instalarFetch();
    const wrapper = await montar();
    await wrapper.find(".artigo .icon-btn").trigger("click");
    expect(JSON.parse(localStorage.getItem("europepmc-papers:biblioteca") ?? "[]")).toHaveLength(1);
    await wrapper.find('[data-aba="biblioteca"]').trigger("click");
    const bib = wrapper.find('[data-testid="biblioteca"]');
    expect(bib.findAll(".salvo")).toHaveLength(1);
    expect(bib.text()).toContain("Clinical Characteristics");
  });

  it("anota, filtra e remove da biblioteca", async () => {
    localStorage.setItem(
      "europepmc-papers:biblioteca",
      JSON.stringify([
        { chave: "MED:1", titulo: "Artigo aberto", autores: "A", ano: "2020", periodico: "P", acessoAberto: true, nota: "", salvoEm: "" },
        { chave: "MED:2", titulo: "Artigo fechado", autores: "B", ano: "2019", periodico: "Q", acessoAberto: false, nota: "", salvoEm: "" },
      ]),
    );
    instalarFetch();
    const wrapper = await montar();
    await wrapper.find('[data-aba="biblioteca"]').trigger("click");
    const nota = wrapper.find(".nota");
    await nota.setValue("Importante");
    await nota.trigger("change");
    expect(JSON.parse(localStorage.getItem("europepmc-papers:biblioteca") ?? "[]")[0].nota).toBe("Importante");
    await wrapper.find("#busca-biblioteca").setValue("importante");
    expect(wrapper.findAll(".salvo")).toHaveLength(1);
    await wrapper.find("#busca-biblioteca").setValue("");
    await wrapper.find('[data-testid="biblioteca"] .check input').setValue(true);
    expect(wrapper.findAll(".salvo")).toHaveLength(1);
    await wrapper.find('[data-testid="biblioteca"] .check input').setValue(false);
    await wrapper.find('[aria-label="Remover da biblioteca: Artigo fechado"]').trigger("click");
    expect(wrapper.findAll(".salvo")).toHaveLength(1);
    await wrapper.findAll("button").find((b) => b.text() === "Limpar biblioteca")!.trigger("click");
    expect(wrapper.find('[data-testid="biblioteca"] .state-empty').exists()).toBe(true);
  });

  it("marca a estrela de artigos já salvos", async () => {
    localStorage.setItem(
      "europepmc-papers:biblioteca",
      JSON.stringify([{ chave: "MED:1", titulo: "x", autores: "", ano: "", periodico: "", acessoAberto: true, nota: "", salvoEm: "" }]),
    );
    instalarFetch();
    const wrapper = await montar();
    expect(wrapper.find(".artigo .icon-btn").text()).toBe("★");
  });
});
