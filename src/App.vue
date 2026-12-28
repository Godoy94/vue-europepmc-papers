<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import StatePanel from "./components/StatePanel.vue";
import { useLocalStorage } from "./composables/useLocalStorage";
import { ApiError, buscarArtigos } from "./services/epmcApi";
import type { Artigo, ArtigoSalvo, Filtros, Ordenacao } from "./types/epmc";
import {
  SUGESTOES,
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
  periodico,
  resumoResultados,
  validarAnos,
} from "./utils/epmc";

const POR_PAGINA = 20;

const biblioteca = useLocalStorage<ArtigoSalvo[]>("europepmc-papers:biblioteca", []);
const ultimaBusca = useLocalStorage<string>("europepmc-papers:ultima-busca", "CRISPR");

const termo = ref(ultimaBusca.value || "CRISPR");
const anoDe = ref<number | null>(null);
const anoAte = ref<number | null>(null);
const acessoAberto = ref(false);
const ordenacao = ref<Ordenacao>("relevancia");

const artigos = ref<Artigo[]>([]);
const total = ref(0);
const cursores = ref<string[]>(["*"]);
const proximoCursor = ref<string | undefined>(undefined);
const pagina = ref(1);
const carregando = ref(false);
const erro = ref<string | null>(null);
const erroFiltro = ref<string | null>(null);
const buscou = ref(false);
const consultaAtual = ref("");
let seq = 0;

const expandidos = ref<string[]>([]);
const aba = ref<"resultados" | "biblioteca">("resultados");
const buscaBiblioteca = ref("");
const somenteAbertosBiblioteca = ref(false);

const filtros = computed<Filtros>(() => ({
  anoDe: anoOuNulo(anoDe.value),
  anoAte: anoOuNulo(anoAte.value),
  acessoAberto: acessoAberto.value,
  ordenacao: ordenacao.value,
}));
const resumo = computed(() => resumoResultados(artigos.value));
const bibliotecaFiltrada = computed(() => filtrarBiblioteca(biblioteca.value, buscaBiblioteca.value, somenteAbertosBiblioteca.value));
const temProxima = computed(() => !!proximoCursor.value && proximoCursor.value !== cursores.value[pagina.value - 1] && pagina.value * POR_PAGINA < total.value);

function anoOuNulo(valor: number | string | null): number | null {
  if (valor === null || valor === "" || valor === undefined) return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function mensagem(err: unknown): string {
  return err instanceof ApiError ? err.message : "Não foi possível buscar os artigos.";
}

async function carregarPagina(indice: number) {
  const atual = ++seq;
  carregando.value = true;
  erro.value = null;
  try {
    const resultado = await buscarArtigos(termo.value, filtros.value, cursores.value[indice] ?? "*", POR_PAGINA);
    if (atual !== seq) return;
    artigos.value = resultado.artigos;
    total.value = resultado.hitCount;
    proximoCursor.value = resultado.nextCursorMark;
    pagina.value = indice + 1;
    expandidos.value = [];
  } catch (err) {
    if (atual !== seq) return;
    if (err instanceof DOMException && err.name === "AbortError") return;
    artigos.value = [];
    erro.value = mensagem(err);
  } finally {
    if (atual === seq) carregando.value = false;
  }
}

async function buscar() {
  if (!termo.value.trim()) {
    erroFiltro.value = "Digite um termo para buscar.";
    return;
  }
  const problema = validarAnos(anoDe.value, anoAte.value);
  if (problema) {
    erroFiltro.value = problema;
    return;
  }
  erroFiltro.value = null;
  ultimaBusca.value = termo.value.trim();
  consultaAtual.value = montarConsulta(termo.value, filtros.value);
  cursores.value = ["*"];
  buscou.value = true;
  aba.value = "resultados";
  await carregarPagina(0);
}

async function proximaPagina() {
  if (!temProxima.value || !proximoCursor.value) return;
  if (cursores.value.length === pagina.value) cursores.value = [...cursores.value, proximoCursor.value];
  await carregarPagina(pagina.value);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function paginaAnterior() {
  if (pagina.value <= 1) return;
  await carregarPagina(pagina.value - 2);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function usarSugestao(s: string) {
  termo.value = s;
  void buscar();
}

function alternarResumo(a: Artigo) {
  const chave = chaveArtigo(a);
  expandidos.value = expandidos.value.includes(chave) ? expandidos.value.filter((c) => c !== chave) : [...expandidos.value, chave];
}

function alternarBiblioteca(a: Artigo) {
  biblioteca.value = alternarSalvo(biblioteca.value, a);
}

function removerSalvo(chave: string) {
  biblioteca.value = biblioteca.value.filter((s) => s.chave !== chave);
}

function salvarNota(chave: string, evento: Event) {
  biblioteca.value = atualizarNota(biblioteca.value, chave, (evento.target as HTMLTextAreaElement).value);
}

function limparFiltros() {
  anoDe.value = null;
  anoAte.value = null;
  acessoAberto.value = false;
  ordenacao.value = "relevancia";
  void buscar();
}

onMounted(() => {
  void buscar();
});
</script>

<template>
  <div class="app-shell">
    <header class="hero">
      <div class="hero-inner">
        <div class="brand">
          <span class="logo" aria-hidden="true">🧬</span>
          <div>
            <h1>Europe PMC Papers</h1>
            <p class="subtitle">Buscador de artigos biomédicos no Europe PMC com biblioteca pessoal</p>
          </div>
        </div>
        <div class="hero-stats" aria-label="Resumo">
          <span v-if="buscou && !erro">{{ formatarNumero(total) }} resultados</span>
          <span>📚 {{ biblioteca.length }} na biblioteca</span>
        </div>
      </div>
    </header>

    <section class="busca-area" aria-label="Busca e filtros">
      <form class="busca-form" role="search" @submit.prevent="buscar">
        <div class="field campo-termo">
          <label for="termo">Termo de busca</label>
          <input id="termo" v-model="termo" type="search" placeholder="Ex.: CRISPR, vacina, Alzheimer" />
        </div>
        <div class="field">
          <label for="ano-de">Ano inicial</label>
          <input id="ano-de" v-model.number="anoDe" type="number" min="1800" placeholder="Ex.: 2018" />
        </div>
        <div class="field">
          <label for="ano-ate">Ano final</label>
          <input id="ano-ate" v-model.number="anoAte" type="number" min="1800" placeholder="Ex.: 2026" />
        </div>
        <div class="field">
          <label for="ordenacao">Ordenar por</label>
          <select id="ordenacao" v-model="ordenacao">
            <option value="relevancia">Relevância</option>
            <option value="citacoes">Mais citados</option>
            <option value="recentes">Mais recentes</option>
          </select>
        </div>
        <label class="check">
          <input v-model="acessoAberto" type="checkbox" />
          Somente acesso aberto
        </label>
        <div class="busca-acoes">
          <button type="submit" class="btn btn-primary">Buscar</button>
          <button type="button" class="btn" @click="limparFiltros">Limpar filtros</button>
        </div>
      </form>
      <p v-if="erroFiltro" class="erro-inline" role="alert">{{ erroFiltro }}</p>
      <div class="sugestoes" aria-label="Sugestões de busca">
        <span class="muted small">Sugestões:</span>
        <button v-for="s in SUGESTOES" :key="s" type="button" class="chip" @click="usarSugestao(s)">{{ s }}</button>
      </div>
    </section>

    <nav class="abas" aria-label="Seções">
      <button type="button" class="aba" :class="{ active: aba === 'resultados' }" :aria-pressed="aba === 'resultados'" @click="aba = 'resultados'">
        Resultados
      </button>
      <button type="button" class="aba" :class="{ active: aba === 'biblioteca' }" :aria-pressed="aba === 'biblioteca'" data-aba="biblioteca" @click="aba = 'biblioteca'">
        Minha biblioteca ({{ biblioteca.length }})
      </button>
    </nav>

    <main v-if="aba === 'resultados'" class="conteudo">
      <StatePanel v-if="carregando" kind="loading" message="Buscando artigos no Europe PMC…" />
      <StatePanel v-else-if="erro" kind="error" :message="erro" @retry="carregarPagina(pagina - 1)" />
      <StatePanel v-else-if="!artigos.length" kind="empty" message="Nenhum artigo encontrado. Tente outro termo ou remova filtros." />
      <template v-else>
        <div class="resultados-head">
          <p class="muted small" aria-live="polite">
            Página {{ pagina }} · {{ artigos.length }} artigos de {{ formatarNumero(total) }} ·
            {{ resumo.abertos }} em acesso aberto nesta página · {{ formatarNumero(resumo.citacoes) }} citações somadas
          </p>
          <code class="consulta" title="Consulta enviada ao Europe PMC">{{ consultaAtual }}</code>
        </div>
        <ol class="lista-artigos" :start="(pagina - 1) * POR_PAGINA + 1">
          <li v-for="a in artigos" :key="chaveArtigo(a)" class="artigo">
            <div class="artigo-topo">
              <h2 class="artigo-titulo">
                <a :href="linkArtigo(a)" target="_blank" rel="noopener">{{ limparTitulo(a.title) }}</a>
              </h2>
              <button
                type="button"
                class="icon-btn"
                :class="{ ativo: estaSalvo(biblioteca, a) }"
                :aria-pressed="estaSalvo(biblioteca, a)"
                :aria-label="(estaSalvo(biblioteca, a) ? 'Remover da biblioteca: ' : 'Salvar na biblioteca: ') + limparTitulo(a.title)"
                @click="alternarBiblioteca(a)"
              >
                {{ estaSalvo(biblioteca, a) ? "★" : "☆" }}
              </button>
            </div>
            <p class="artigo-meta">
              <span>{{ autoresCurtos(a.authorString) }}</span>
              <span class="periodico">{{ periodico(a) }}</span>
              <span v-if="a.pubYear">{{ a.pubYear }}</span>
              <span v-if="a.firstPublicationDate" class="muted">{{ formatarData(a.firstPublicationDate) }}</span>
            </p>
            <div class="artigo-tags">
              <span v-if="ehAcessoAberto(a)" class="tag tag-aberto">Acesso aberto</span>
              <span class="tag">{{ formatarNumero(a.citedByCount ?? 0) }} citaç{{ (a.citedByCount ?? 0) === 1 ? "ão" : "ões" }}</span>
              <span v-for="t in (a.pubTypeList?.pubType ?? []).slice(0, 2)" :key="t" class="tag">{{ t }}</span>
              <span v-if="a.doi" class="tag tag-doi">DOI: {{ a.doi }}</span>
            </div>
            <div v-if="a.abstractText" class="resumo-artigo">
              <button
                type="button"
                class="link-btn"
                :aria-expanded="expandidos.includes(chaveArtigo(a))"
                @click="alternarResumo(a)"
              >
                {{ expandidos.includes(chaveArtigo(a)) ? "Ocultar resumo ▲" : "Mostrar resumo ▼" }}
              </button>
              <p v-if="expandidos.includes(chaveArtigo(a))" class="resumo-texto">{{ a.abstractText }}</p>
            </div>
            <p v-else class="muted small">Resumo não disponível.</p>
            <ul v-if="a.keywordList?.keyword?.length" class="palavras" aria-label="Palavras-chave">
              <li v-for="k in a.keywordList.keyword.slice(0, 6)" :key="k">{{ k }}</li>
            </ul>
          </li>
        </ol>
        <div class="paginacao">
          <button type="button" class="btn" :disabled="pagina <= 1" @click="paginaAnterior">← Anterior</button>
          <span>Página {{ pagina }}</span>
          <button type="button" class="btn" :disabled="!temProxima" @click="proximaPagina">Próxima →</button>
        </div>
      </template>
    </main>

    <main v-else class="conteudo" data-testid="biblioteca">
      <section class="panel">
        <div class="panel-head">
          <h2>Minha biblioteca</h2>
          <button v-if="biblioteca.length" type="button" class="btn small-btn" @click="biblioteca = []">Limpar biblioteca</button>
        </div>
        <div class="filters">
          <div class="field">
            <label for="busca-biblioteca">Buscar na biblioteca</label>
            <input id="busca-biblioteca" v-model="buscaBiblioteca" type="search" placeholder="Título, autor, periódico ou nota" />
          </div>
          <label class="check">
            <input v-model="somenteAbertosBiblioteca" type="checkbox" />
            Somente acesso aberto
          </label>
        </div>
        <StatePanel v-if="!biblioteca.length" kind="empty" message="Sua biblioteca está vazia. Salve artigos com a estrela ☆ nos resultados." />
        <StatePanel v-else-if="!bibliotecaFiltrada.length" kind="empty" message="Nenhum artigo salvo corresponde à busca." />
        <ul v-else class="lista-salvos">
          <li v-for="s in bibliotecaFiltrada" :key="s.chave" class="salvo">
            <div class="artigo-topo">
              <h3>
                <a :href="s.doi ? 'https://doi.org/' + s.doi : 'https://europepmc.org/article/' + s.chave.replace(':', '/')" target="_blank" rel="noopener">{{ s.titulo }}</a>
              </h3>
              <button type="button" class="icon-btn" :aria-label="'Remover da biblioteca: ' + s.titulo" @click="removerSalvo(s.chave)">✕</button>
            </div>
            <p class="artigo-meta muted small">
              <span>{{ autoresCurtos(s.autores) }}</span>
              <span class="periodico">{{ s.periodico }}</span>
              <span v-if="s.ano">{{ s.ano }}</span>
              <span v-if="s.acessoAberto" class="tag tag-aberto">Acesso aberto</span>
            </p>
            <label class="nota-label" :for="'nota-' + s.chave">Anotação pessoal</label>
            <textarea :id="'nota-' + s.chave" class="nota" rows="2" :value="s.nota" placeholder="Escreva uma nota sobre este artigo…" @change="salvarNota(s.chave, $event)"></textarea>
          </li>
        </ul>
      </section>
    </main>

    <footer class="rodape">
      <p>Dados públicos da <a href="https://europepmc.org/RestfulWebService" target="_blank" rel="noopener">API REST do Europe PMC</a> · sem chave de API</p>
    </footer>
  </div>
</template>
