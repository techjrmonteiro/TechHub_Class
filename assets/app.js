const DATA_URL = "./data/cursos.json";
const SITE_URL = "./data/site.json";

let DATA = {
  categorias: [],
  cursos: []
};

let SITE = {};
let searchTerm = "";
let classFilter = "ativas";

const app = document.querySelector("#main-content");
const nav = document.querySelector(".main-nav");
const menuButton = document.querySelector(".mobile-menu");

const footerYear = document.querySelector("#footer-year");

if (footerYear) {
  footerYear.textContent = new Date().getFullYear();
}


/* =========================================================
   UTILITÁRIOS
   ========================================================= */

const icon = (name, extra = "") =>
  `<i class="fa-solid ${escapeHTML(name || "fa-file")} ${extra}" aria-hidden="true"></i>`;


function escapeHTML(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


function safeURL(value = "") {
  const url = String(value).trim();

  if (!url || url === "#") {
    return "";
  }

  if (/^(https?:\/\/|mailto:|\.{0,2}\/|\/)/i.test(url)) {
    return url;
  }

  return "";
}


/**
 * Permite URLs com espaços, acentos e caracteres especiais
 * sem alterar URLs externas já válidas.
 */
function fileURL(value = "") {
  const url = safeURL(value);

  if (!url) {
    return "";
  }

  if (/^(https?:\/\/|mailto:)/i.test(url)) {
    return url;
  }

  try {
    return encodeURI(url);
  } catch {
    return url;
  }
}


/* =========================================================
   CARREGAMENTO DOS DADOS
   ========================================================= */

async function loadData() {
  try {
    const [courseResponse, siteResponse] = await Promise.all([
      fetch(DATA_URL, { cache: "no-cache" }),
      fetch(SITE_URL, { cache: "no-cache" })
    ]);

    if (!courseResponse.ok) {
      throw new Error("Falha ao carregar data/cursos.json");
    }

    DATA = await courseResponse.json();

    SITE = siteResponse.ok
      ? await siteResponse.json()
      : {};

    router();

  } catch (error) {

    app.innerHTML = `
      <section class="empty error-box">

        <div class="empty-icon">
          ${icon("fa-triangle-exclamation")}
        </div>

        <h2>Não foi possível carregar o catálogo</h2>

        <p>
          Confirme se os arquivos da pasta
          <code>data/</code>
          foram publicados corretamente e se o site está sendo aberto
          por um servidor web.
        </p>

      </section>
    `;

    console.error(error);
  }
}


/* =========================================================
   MENU MOBILE
   ========================================================= */

menuButton?.addEventListener("click", () => {

  const opened = nav.classList.toggle("open");

  menuButton.setAttribute(
    "aria-expanded",
    String(opened)
  );

  menuButton.innerHTML = icon(
    opened ? "fa-xmark" : "fa-bars"
  );
});


nav?.addEventListener("click", e => {

  if (e.target.closest("a")) {

    nav.classList.remove("open");

    menuButton?.setAttribute(
      "aria-expanded",
      "false"
    );

    if (menuButton) {
      menuButton.innerHTML = icon("fa-bars");
    }
  }
});


/* =========================================================
   CONSULTAS DOS DADOS
   ========================================================= */

function getCategory(id) {
  return DATA.categorias.find(
    x => x.id === id
  );
}


function getCourse(id) {
  return DATA.cursos.find(
    x => x.id === id
  );
}


function allClasses() {

  return DATA.cursos.flatMap(curso =>
    (curso.turmas || []).map(turma => ({
      ...turma,
      curso
    }))
  );
}


function allDisciplines() {

  return allClasses().flatMap(turma =>
    (turma.disciplinas || []).map(disciplina => ({
      ...disciplina,
      turma,
      curso: turma.curso
    }))
  );
}


/* =========================================================
   STATUS DE TURMAS E DISCIPLINAS
   ========================================================= */

function normalizeStatus(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function getClassStatus(turma) {
  const status = normalizeStatus(turma?.status || "ativa");
  if (["concluida", "concluido"].includes(status)) return "concluida";
  if (["arquivada", "arquivado"].includes(status)) return "arquivada";
  return "ativa";
}

function getDisciplineStatus(disciplina) {
  const status = normalizeStatus(disciplina?.status || "em_andamento");
  if (["concluida", "concluido"].includes(status)) return "concluida";
  if (["nao_iniciada", "nao_iniciado"].includes(status)) return "nao_iniciada";
  return "em_andamento";
}

function statusLabel(status, entity = "class") {
  if (entity === "discipline") {
    return {
      concluida: "Concluída",
      nao_iniciada: "Não iniciada",
      em_andamento: "Em andamento"
    }[status] || "Em andamento";
  }

  return {
    ativa: "Ativa",
    concluida: "Concluída",
    arquivada: "Arquivada"
  }[status] || "Ativa";
}

function statusBadge(status, entity = "class") {
  const className = entity === "discipline"
    ? `status-${status}`
    : `status-${status}`;

  return `<span class="badge status-badge ${className}">${escapeHTML(statusLabel(status, entity))}</span>`;
}

/* =========================================================
   MATERIAIS
   ========================================================= */

/**
 * Retorna todos os materiais de uma entidade.
 *
 * Nova estrutura:
 *
 * gruposMateriais: [
 *   {
 *     id,
 *     nome,
 *     descricao,
 *     icone,
 *     materiais: [...]
 *   }
 * ]
 *
 * Também mantém compatibilidade com:
 *
 * materiais: [...]
 */
function getMaterialGroups(entity) {

  if (!entity) {
    return [];
  }

  if (
    Array.isArray(entity.gruposMateriais)
  ) {
    return entity.gruposMateriais;
  }

  /*
   * Compatibilidade com a estrutura antiga.
   */
  if (
    Array.isArray(entity.materiais) &&
    entity.materiais.length
  ) {
    return [
      {
        id: "materiais",
        nome: "Materiais",
        descricao: "Materiais disponíveis.",
        icone: "fa-folder-open",
        materiais: entity.materiais
      }
    ];
  }

  return [];
}


/**
 * Conta materiais reais.
 *
 * Importante:
 * conta arquivos dentro dos grupos,
 * e não a quantidade de grupos.
 */
function countMaterials() {

  return DATA.cursos.reduce(
    (totalCursos, curso) => {

      return totalCursos +
        (curso.turmas || []).reduce(
          (totalTurmas, turma) => {

            const materiaisTurma =
              getMaterialGroups(turma)
                .reduce(
                  (total, grupo) =>
                    total +
                    (grupo.materiais || []).length,
                  0
                );

            const materiaisDisciplinas =
              (turma.disciplinas || []).reduce(
                (totalDisciplinas, disciplina) => {

                  return totalDisciplinas +
                    getMaterialGroups(disciplina)
                      .reduce(
                        (total, grupo) =>
                          total +
                          (grupo.materiais || []).length,
                        0
                      );

                },
                0
              );

            return totalTurmas +
              materiaisTurma +
              materiaisDisciplinas;

          },
          0
        );

    },
    0
  );
}


/**
 * Normaliza os arquivos de um material.
 *
 * Estrutura atual:
 * material.arquivos: [{ id, nome, tipo, url, tamanho }]
 *
 * Compatibilidade retroativa:
 * também aceita materiais antigos com url/tipo/tamanho diretamente.
 */
function getMaterialFiles(material) {
  if (!material || typeof material !== "object") {
    return [];
  }

  if (Array.isArray(material.arquivos)) {
    return material.arquivos
      .filter(arquivo => arquivo && typeof arquivo === "object")
      .map((arquivo, index) => ({
        id: arquivo.id || `${material.id || "material"}-arquivo-${index + 1}`,
        nome: arquivo.nome || arquivo.titulo || `Arquivo ${index + 1}`,
        tipo: arquivo.tipo || arquivo.extensao || "",
        url: arquivo.url || arquivo.link || "",
        tamanho: arquivo.tamanho || ""
      }));
  }

  // Compatibilidade com o formato anterior, de um único arquivo por material.
  if (material.url || material.link) {
    return [{
      id: `${material.id || "material"}-arquivo`,
      nome: material.nome || "Arquivo",
      tipo: material.tipo || "",
      url: material.url || material.link,
      tamanho: material.tamanho || ""
    }];
  }

  return [];
}


/** Retorna o ícone adequado ao tipo ou à extensão do arquivo. */
function materialIcon(file) {
  const tipo = String(file?.tipo || "").toLowerCase();
  const url = String(file?.url || "").split(/[?#]/)[0].toLowerCase();
  const nome = String(file?.nome || "").toLowerCase();
  const extension = (url || nome).match(/\.([a-z0-9]{2,5})$/)?.[1] || "";

  if (tipo.includes("url") || /^(https?:)?\/\//i.test(String(file?.url || ""))) {
    return "fa-link";
  }
  if (tipo.includes("pdf") || extension === "pdf") return "fa-file-pdf";
  if (["xlsx", "xls", "csv", "ods"].includes(extension) || /excel|planilha/.test(tipo)) return "fa-file-excel";
  if (["doc", "docx", "odt"].includes(extension) || /word/.test(tipo)) return "fa-file-word";
  if (["ppt", "pptx", "odp"].includes(extension) || /powerpoint|apresenta/.test(tipo)) return "fa-file-powerpoint";
  if (["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(extension) || /imagem/.test(tipo)) return "fa-file-image";
  if (["zip", "rar", "7z", "tar", "gz"].includes(extension) || /compactado/.test(tipo)) return "fa-file-zipper";
  if (["mp4", "mov", "avi", "mkv", "webm"].includes(extension) || /video/.test(tipo)) return "fa-file-video";
  if (["mp3", "wav", "ogg", "m4a"].includes(extension) || /audio/.test(tipo)) return "fa-file-audio";
  if (["pkt", "pka"].includes(extension) || /packet tracer/.test(tipo)) return "fa-file-code";
  if (["html", "css", "js", "json", "xml", "java", "py", "sql"].includes(extension)) return "fa-file-code";
  if (nome.includes("pasta") || tipo.includes("pasta")) return "fa-folder";

  return "fa-file-lines";
}


/**
 * Renderiza os materiais de um grupo.
 * Cada material pode conter vários arquivos em material.arquivos.
 */
function materialList(materials) {
  if (!materials?.length) {
    return `
      <div class="empty compact">
        <div class="empty-icon">${icon("fa-folder-open")}</div>
        <h2>Nenhum material cadastrado</h2>
        <p>Os arquivos adicionados a este grupo aparecerão aqui.</p>
      </div>
    `;
  }

  return `
    <div class="materials-list">
      ${materials.map(material => {
        const files = getMaterialFiles(material);

        const filesHTML = files.length
          ? `
            <div class="material-files">
              ${files.map(file => {
                const url = fileURL(file.url);
                const isExternal = /^https?:\/\//i.test(url);

                if (!url) {
                  return `
                    <div class="material-file material-file-unavailable">
                      <span class="material-file-icon">${icon(materialIcon(file))}</span>
                      <span class="material-file-name">${escapeHTML(file.nome)}</span>
                      <span class="badge badge-muted">Link indisponível</span>
                    </div>
                  `;
                }

                return `
                  <div class="material-file">
                    <span class="material-file-icon">${icon(materialIcon(file))}</span>
                    <span class="material-file-copy">
                      <strong>${escapeHTML(file.nome)}</strong>
                      <small>
                        ${escapeHTML(file.tipo || "Arquivo")}
                        ${file.tamanho ? ` · ${escapeHTML(file.tamanho)}` : ""}
                      </small>
                    </span>
                    <a
                      class="btn btn-primary btn-small"
                      href="${escapeHTML(url)}"
                      target="_blank"
                      rel="noopener noreferrer"
                      ${isExternal ? "" : 'download'}
                      aria-label="${escapeHTML(isExternal ? "Abrir" : "Baixar")} ${escapeHTML(file.nome)}"
                    >
                      ${isExternal ? "Abrir link" : "Baixar arquivo"}
                      ${icon(isExternal ? "fa-arrow-up-right-from-square" : "fa-download")}
                    </a>
                  </div>
                `;
              }).join("")}
            </div>
          `
          : `
            <span class="badge badge-muted">Em breve</span>
          `;

        return `
          <article class="material-row">
            <div class="material-type">
              ${icon(files.length ? materialIcon(files[0]) : "fa-folder-open")}
            </div>
            <div class="material-copy">
              <h3>${escapeHTML(material.nome || "Material")}</h3>
              ${material.descricao ? `<p>${escapeHTML(material.descricao)}</p>` : ""}
              ${files.length > 1 ? `<small class="material-file-count">${files.length} arquivos disponíveis</small>` : ""}
              ${filesHTML}
            </div>
          </article>
        `;
      }).join("")}
    </div>
  `;
}


/**
 * NOVA FUNÇÃO PRINCIPAL
 *
 * Renderiza os grupos de materiais.
 *
 * Exemplo:
 *
 * Apostilas
 * ├── Apostila de Revisão
 *
 * Materiais Complementares
 * └── Nenhum material
 *
 * Planilhas
 * └── ...
 */
function materialGroups(entity) {

  const groups = getMaterialGroups(entity);


  if (!groups.length) {

    return `
      <div class="empty compact">

        <div class="empty-icon">
          ${icon("fa-folder-open")}
        </div>

        <h2>Nenhum grupo de materiais cadastrado</h2>

        <p>
          Os materiais desta turma serão
          disponibilizados aqui.
        </p>

      </div>
    `;
  }


  return `
    <div class="material-groups">

      ${groups.map(group => {

        const materials =
          group.materiais || [];

        const fileCount = materials.reduce(
          (total, material) => total + getMaterialFiles(material).length,
          0
        );

        return `
          <section class="material-group">

            <div class="material-group-header">

              <div class="material-group-icon">
                ${icon(group.icone || "fa-folder-open")}
              </div>

              <div class="material-group-copy">

                <h3>
                  ${escapeHTML(
                    group.nome || "Materiais"
                  )}
                </h3>

                ${
                  group.descricao
                    ? `
                      <p>
                        ${escapeHTML(
                          group.descricao
                        )}
                      </p>
                    `
                    : ""
                }

              </div>

              <span class="material-group-count">

                ${fileCount || materials.length}

                ${
                  fileCount === 1
                    ? "arquivo"
                    : "arquivos"
                }

              </span>

            </div>

            <div class="material-group-content">

              ${
                materials.length
                  ? materialList(materials)
                  : `
                    <div class="group-empty">

                      ${icon("fa-folder-open")}

                      <span>
                        Nenhum material cadastrado
                        neste grupo.
                      </span>

                    </div>
                  `
              }

            </div>

          </section>
        `;

      }).join("")}

    </div>
  `;
}
/* =========================================================
   BREADCRUMB
   ========================================================= */

function breadcrumb(items) {

  return `
    <div class="breadcrumbs">

      <a href="#/">
        Início
      </a>

      ${items.map(item => `

        <span>

          ${
            item.href
              ? `
                <a href="${escapeHTML(item.href)}">
                  ${escapeHTML(item.label)}
                </a>
              `
              : escapeHTML(item.label)
          }

        </span>

      `).join("")}

    </div>
  `;
}


/* =========================================================
   CARD DE CURSO
   ========================================================= */

function courseCard(c) {

  const cat = getCategory(c.categoria);
  const classes = c.turmas || [];
  const firstClass = classes[0];


  return `
    <article class="course-card">

      <a
        class="course-card-link"
        href="#/curso/${escapeHTML(c.id)}"
      >

        <div class="course-card-art">

          <div class="art-glow"></div>

          <span class="course-art-icon">
            ${icon(c.icone || "fa-laptop-code")}
          </span>

          <span class="art-label">
            TECHHUB CLASS
          </span>

        </div>

        <div class="course-card-content">

          <span class="badge badge-blue">
            ${escapeHTML(cat?.nome || "Curso")}
          </span>

          <h3>
            ${escapeHTML(c.nome)}
          </h3>

          <p>
            ${escapeHTML(c.descricao)}
          </p>

          ${
            firstClass
              ? `
                <div class="class-hint">

                  ${icon("fa-users")}

                  <span>
                    Turma:
                    ${escapeHTML(firstClass.codigo)}
                  </span>

                </div>
              `
              : ""
          }

          <div class="course-card-bottom">

            <span>
              ${icon("fa-folder-open")}
              Curso
            </span>

            <span>
              ${icon("fa-graduation-cap")}
              ${escapeHTML(cat?.nome || "")}
            </span>

            <b aria-hidden="true">
              ${icon("fa-arrow-right")}
            </b>

          </div>

        </div>

      </a>

    </article>
  `;
}


/* =========================================================
   CARD DE CATEGORIA
   ========================================================= */

function categoryCard(cat) {

  const total =
    DATA.cursos.filter(
      c => c.categoria === cat.id
    ).length;


  return `
    <a
      class="category-card"
      href="#/categoria/${escapeHTML(cat.id)}"
    >

      <span class="category-icon">
        ${icon(cat.icone)}
      </span>

      <h3>
        ${escapeHTML(cat.nome)}
      </h3>

      <span class="category-count">

        ${total}

        ${
          total === 1
            ? "curso"
            : "cursos"
        }

      </span>

    </a>
  `;
}


/* =========================================================
   HOME
   ========================================================= */

function renderHome() {

  const classes =
    allClasses().length;

  const disciplines =
    allDisciplines().length;


  app.innerHTML = `

    <section class="hero">

      <div class="hero-copy">

        <span class="eyebrow">

          <span class="eyebrow-dot"></span>

          Plataforma de aprendizagem em TI

        </span>


        <div class="hero-brand">

          <img
            src="./assets/logo.svg"
            alt=""
          >

          <div>

            <span>
              Tech<strong>Hub</strong>
            </span>

            <small>
              CLASS
            </small>

          </div>

        </div>


        <h1>
          Seu futuro em tecnologia começa aqui!
        </h1>


        <p>
          ${escapeHTML(
            SITE.descricao ||
            "Cursos de TI com conteúdo organizado, acessível e direcionado para o seu desenvolvimento profissional."
          )}
        </p>


        <div class="hero-actions">

          <a
            class="btn btn-bright"
            href="#/cursos"
          >
            ${icon("fa-magnifying-glass")}
            Explorar cursos
          </a>


          <a
            class="btn btn-glass"
            href="#/categorias"
          >
            Ver categorias
            ${icon("fa-arrow-right")}
          </a>

        </div>


        <div class="hero-trust">

          <span>
            ${icon("fa-circle-check")}
            Conteúdo organizado
          </span>

          <span>
            ${icon("fa-graduation-cap")}
            Foco profissional
          </span>

        </div>

      </div>


      <div
        class="hero-visual"
        aria-hidden="true"
      >

        <div class="visual-orbit orbit-one"></div>
        <div class="visual-orbit orbit-two"></div>


        <div class="code-window">

          <div class="window-top">

            <span></span>
            <span></span>
            <span></span>

            <b>
              techhub.js
            </b>

          </div>


          <div class="code-lines">

            <i>const</i>
            <b>aprendizado</b> = {<br>

            <em>&nbsp; tecnologia:</em>
            <strong>"futuro"</strong>,<br>

            <em>&nbsp; pratica:</em>
            <strong>true</strong>,<br>

            <em>&nbsp; oportunidades:</em>
            <strong>"∞"</strong><br>

            };<br><br>

            <i>function</i>
            <b>evoluir</b>() {<br>

            &nbsp; return
            <strong>"Seu próximo nível"</strong>;<br>

            }

          </div>

        </div>


        <div class="float-chip chip-course">

          ${icon("fa-graduation-cap")}
          Cursos de TI

        </div>


        <div class="float-chip chip-files">

          ${icon("fa-folder-open")}
          Materiais organizados

        </div>


        <div class="float-chip chip-code">

          ${icon("fa-code")}
          Aprenda fazendo

        </div>

      </div>

    </section>


    <section class="stats">

      <div class="stat">

        <span class="stat-icon">
          ${icon("fa-book-open")}
        </span>

        <div>

          <strong>
            ${DATA.cursos.length}
          </strong>

          <small>
            Cursos cadastrados
          </small>

        </div>

      </div>


      <div class="stat">

        <span class="stat-icon">
          ${icon("fa-users")}
        </span>

        <div>

          <strong>
            ${classes}
          </strong>

          <small>
            Turmas cadastradas
          </small>

        </div>

      </div>


      <div class="stat">

        <span class="stat-icon">
          ${icon("fa-list-check")}
        </span>

        <div>

          <strong>
            ${disciplines}
          </strong>

          <small>
            Disciplinas técnicas
          </small>

        </div>

      </div>


      <div class="stat">

        <span class="stat-icon">
          ${icon("fa-folder-open")}
        </span>

        <div>

          <strong>
            ${countMaterials()}
          </strong>

          <small>
            Materiais cadastrados
          </small>

        </div>

      </div>

    </section>


    <section class="section">

      <div class="section-heading">

        <div>

          <span class="eyebrow eyebrow-dark">
            Encontre seu caminho
          </span>

          <h2>
            Categorias de cursos
          </h2>

          <p>
            Escolha a modalidade que combina
            com seu próximo objetivo.
          </p>

        </div>

      </div>


      <div class="category-grid">

        ${DATA.categorias
          .map(categoryCard)
          .join("")}

      </div>

    </section>


    <section class="section">

      <div class="section-heading heading-row">

        <div>

          <span class="eyebrow eyebrow-dark">
            Aprenda e avance
          </span>

          <h2>
            Cursos em destaque
          </h2>

          <p>
            Acesse cursos, turmas e seus conteúdos.
          </p>

        </div>


        <a
          class="text-link"
          href="#/cursos"
        >
          Ver todos os cursos
          ${icon("fa-arrow-right")}
        </a>

      </div>


      <div class="course-grid">

        ${DATA.cursos
          .map(courseCard)
          .join("")}

      </div>

    </section>


    <section class="cta-strip">

      <div class="cta-icon">
        ${icon("fa-lightbulb")}
      </div>

      <div>

        <h2>
          Aprendizado organizado,
          no seu ritmo.
        </h2>

        <p>
          Encontre os materiais da sua turma
          e continue desenvolvendo suas habilidades.
        </p>

      </div>


      <a
        class="btn btn-primary"
        href="#/cursos"
      >
        Acessar catálogo
        ${icon("fa-arrow-right")}
      </a>

    </section>

  `;
}


/* =========================================================
   CURSOS
   ========================================================= */

function renderCourses() {

  const q =
    searchTerm
      .trim()
      .toLocaleLowerCase("pt-BR");


  const filtered =
    DATA.cursos.filter(c =>
      !q ||
      [
        c.nome,
        c.descricao,
        getCategory(c.categoria)?.nome
      ].some(
        v =>
          (v || "")
            .toLocaleLowerCase("pt-BR")
            .includes(q)
      )
    );


  app.innerHTML = `

    ${breadcrumb([
      { label: "Cursos" }
    ])}


    <section class="page-heading">

      <span class="eyebrow eyebrow-dark">
        Catálogo completo
      </span>

      <h1>
        Explore os cursos
      </h1>

      <p>
        Pesquise por nome ou categoria
        para encontrar sua próxima etapa
        de aprendizagem.
      </p>

    </section>


    <div class="search-panel">

      <label class="search-field">

        ${icon("fa-magnifying-glass")}

        <input
          id="course-search"
          type="search"
          value="${escapeHTML(searchTerm)}"
          placeholder="Buscar cursos ou categorias..."
          aria-label="Buscar cursos"
        >

        <kbd>
          ⌕
        </kbd>

      </label>


      <span class="results-count">

        ${filtered.length}
        resultados

      </span>

    </div>


    <div class="course-grid section-grid">

      ${
        filtered.length
          ? filtered.map(courseCard).join("")
          : `
            <div class="empty full-width">

              <div class="empty-icon">
                ${icon("fa-magnifying-glass")}
              </div>

              <h2>
                Nenhum curso encontrado
              </h2>

              <p>
                Tente buscar por outro termo.
              </p>

            </div>
          `
      }

    </div>

  `;


  const input =
    document.querySelector("#course-search");


  input?.addEventListener(
    "input",
    e => {

      const pos =
        e.target.selectionStart;

      searchTerm =
        e.target.value;

      renderCourses();

      const next =
        document.querySelector("#course-search");

      next?.focus();

      next?.setSelectionRange(
        pos,
        pos
      );

    }
  );
}
/* =========================================================
   CATEGORIAS
   ========================================================= */

function renderCategories() {

  app.innerHTML = `

    ${breadcrumb([
      { label: "Categorias" }
    ])}


    <section class="page-heading">

      <span class="eyebrow eyebrow-dark">
        Organize sua jornada
      </span>

      <h1>
        Categorias
      </h1>

      <p>
        Os cursos estão organizados
        por modalidade de formação.
      </p>

    </section>


    <div class="category-grid category-grid-large">

      ${DATA.categorias
        .map(categoryCard)
        .join("")}

    </div>

  `;
}


/* =========================================================
   CATEGORIA
   ========================================================= */

function renderCategory(id) {

  const cat =
    getCategory(id);


  if (!cat) {
    return renderNotFound();
  }


  const list =
    DATA.cursos.filter(
      c => c.categoria === id
    );


  app.innerHTML = `

    ${breadcrumb([
      {
        label: "Categorias",
        href: "#/categorias"
      },
      {
        label: cat.nome
      }
    ])}


    <section class="page-heading">

      <span class="eyebrow eyebrow-dark">

        ${icon(cat.icone)}
        Categoria

      </span>

      <h1>
        ${escapeHTML(cat.nome)}
      </h1>

      <p>
        ${escapeHTML(cat.descricao)}
      </p>

    </section>


    ${
      list.length
        ? `
          <div class="course-grid">

            ${list
              .map(courseCard)
              .join("")}

          </div>
        `
        : `
          <div class="empty">

            <div class="empty-icon">
              ${icon("fa-folder-open")}
            </div>

            <h2>
              Nenhum curso cadastrado
            </h2>

            <p>
              Esta categoria ainda não possui cursos.
            </p>

          </div>
        `
    }

  `;
}


/* =========================================================
   CURSO
   ========================================================= */

function renderCourse(id) {

  const c =
    getCourse(id);


  if (!c) {
    return renderNotFound();
  }


  const cat =
    getCategory(c.categoria);

  const allCourseClasses = c.turmas || [];
  const classCounts = {
    ativas: allCourseClasses.filter(t => getClassStatus(t) === "ativa").length,
    concluidas: allCourseClasses.filter(t => getClassStatus(t) === "concluida").length,
    arquivadas: allCourseClasses.filter(t => getClassStatus(t) === "arquivada").length
  };
  const classes = allCourseClasses.filter(t => {
    if (classFilter === "todas") return true;
    return getClassStatus(t) === (
      classFilter === "concluidas" ? "concluida" :
      classFilter === "arquivadas" ? "arquivada" : "ativa"
    );
  });

  const technical =
    c.categoria === "tecnico";


  app.innerHTML = `

    ${breadcrumb([
      {
        label: "Cursos",
        href: "#/cursos"
      },
      {
        label: c.nome
      }
    ])}


    <section class="detail-hero">

      <div class="detail-icon">

        ${icon(
          c.icone ||
          "fa-laptop-code"
        )}

      </div>


      <div class="detail-copy">

        <span class="badge badge-blue">

          ${escapeHTML(
            cat?.nome || ""
          )}

        </span>


        <h1>
          ${escapeHTML(c.nome)}
        </h1>


        <p>
          ${escapeHTML(c.descricao)}
        </p>


        <div class="detail-meta">

          <span>

            ${icon("fa-circle-check")}

            ${escapeHTML(
              c.status || "Ativo"
            )}

          </span>


          <span>

            ${icon("fa-users")}

            ${allCourseClasses.length}

            ${
              allCourseClasses.length === 1
                ? "turma"
                : "turmas"
            }

          </span>


          ${
            technical
              ? `
                <span>

                  ${icon("fa-list-check")}

                  Conteúdo por disciplina

                </span>
              `
              : ""
          }

        </div>

      </div>

    </section>


    <section class="section">

      <div class="section-heading">

        <div>

          <span class="eyebrow eyebrow-dark">
            Acesso ao conteúdo
          </span>

          <h2>
            Turmas disponíveis
          </h2>

          <p>
            Abra uma turma para consultar
            seus materiais e disciplinas.
          </p>

        </div>

      </div>


      ${
        allCourseClasses.length
          ? `
            <div class="class-filter-bar" role="group" aria-label="Filtrar turmas">
              <button type="button" class="class-filter ${classFilter === "ativas" ? "active" : ""}" data-class-filter="ativas">
                Em andamento <span>${classCounts.ativas}</span>
              </button>
              <button type="button" class="class-filter ${classFilter === "concluidas" ? "active" : ""}" data-class-filter="concluidas">
                Concluídas <span>${classCounts.concluidas}</span>
              </button>
              <button type="button" class="class-filter ${classFilter === "arquivadas" ? "active" : ""}" data-class-filter="arquivadas">
                Arquivadas <span>${classCounts.arquivadas}</span>
              </button>
              <button type="button" class="class-filter ${classFilter === "todas" ? "active" : ""}" data-class-filter="todas">
                Todas <span>${allCourseClasses.length}</span>
              </button>
            </div>

            ${
              classes.length
                ? `<div class="data-list">
                    ${classes.map(t => {
                      const tStatus = getClassStatus(t);
                      const doneDisciplines = (t.disciplinas || []).filter(d => getDisciplineStatus(d) === "concluida").length;
                      return `
                        <article class="data-row">
                          <div class="row-icon">${icon("fa-users")}</div>
                          <div class="row-copy">
                            <h3>${escapeHTML(t.nome)}</h3>
                            <p>${escapeHTML(t.codigo)} · ${escapeHTML(t.periodo || "Período não informado")}</p>
                          </div>
                          <div class="row-end class-row-end">
                            ${statusBadge(tStatus)}
                            ${
                              technical && t.disciplinas?.length
                                ? `<span class="badge">${doneDisciplines}/${t.disciplinas.length} disciplinas concluídas</span>`
                                : ""
                            }
                            <a class="btn btn-primary btn-small" href="#/turma/${escapeHTML(t.id)}">
                              Abrir turma ${icon("fa-arrow-right")}
                            </a>
                          </div>
                        </article>
                      `;
                    }).join("")}
                  </div>`
                : `<div class="empty compact">
                    <div class="empty-icon">${icon("fa-users")}</div>
                    <h2>Nenhuma turma nesta categoria</h2>
                    <p>Não há turmas ${classFilter === "concluidas" ? "concluídas" : classFilter === "arquivadas" ? "arquivadas" : "em andamento"} para este curso.</p>
                  </div>`
            }
          `
          : `
            <div class="empty">
              <div class="empty-icon">${icon("fa-users")}</div>
              <h2>Nenhuma turma cadastrada</h2>
              <p>As turmas deste curso serão exibidas aqui quando forem adicionadas ao catálogo.</p>
            </div>
          `
      }

    </section>

  `;

  document.querySelectorAll("[data-class-filter]").forEach(button => {
    button.addEventListener("click", () => {
      classFilter = button.dataset.classFilter;
      renderCourse(id);
    });
  });
}


/* =========================================================
   TURMA
   ========================================================= */

function renderClass(id) {

  const t =
    allClasses().find(
      x => x.id === id
    );


  if (!t) {
    return renderNotFound();
  }


  const technical =
    t.curso.categoria === "tecnico";


  /*
   * Para cursos técnicos:
   *   Turma
   *     └── Disciplinas
   *
   * Para os demais:
   *   Turma
   *     └── Grupos de materiais
   */
  app.innerHTML = `

    ${breadcrumb([
      {
        label: t.curso.nome,
        href: `#/curso/${t.curso.id}`
      },
      {
        label: t.codigo
      }
    ])}


    <section class="page-heading">

      <span class="eyebrow eyebrow-dark">

        ${icon("fa-users")}

        Página da turma

      </span>


      <h1>
        ${escapeHTML(t.nome)}
      </h1>


      <p>
        ${escapeHTML(t.descricao || "")}
      </p>

    </section>


    <div class="detail-layout">

      <section class="content-panel">

        <div class="panel-heading">

          <div>

            <h2>
              ${
                technical
                  ? "Disciplinas da turma"
                  : "Materiais da turma"
              }
            </h2>


            <p>

              ${
                technical
                  ? "Cada disciplina possui uma página própria com seus materiais."
                  : "Os materiais estão organizados por grupos para facilitar a localização dos arquivos."
              }

            </p>

          </div>

        </div>


        ${
          technical

            ? (

              (t.disciplinas || []).length

                ? `

                  <div class="data-list">

                    ${t.disciplinas.map(d => `

                      <article class="data-row">

                        <div class="row-icon">
                          ${icon("fa-book-open")}
                        </div>


                        <div class="row-copy">

                          <h3>
                            ${escapeHTML(d.nome)}
                          </h3>


                          <p>
                            ${escapeHTML(d.cargaHoraria || "Carga horária a definir")}
                            ${d.descricao ? ` · ${escapeHTML(d.descricao)}` : ""}
                          </p>

                          <div class="discipline-row-status">
                            ${statusBadge(getDisciplineStatus(d), "discipline")}
                          </div>

                        </div>


                        <div class="row-end">

                          <a
                            class="btn btn-primary btn-small"
                            href="#/disciplina/${escapeHTML(d.id)}"
                          >
                            Ver disciplina
                            ${icon("fa-arrow-right")}
                          </a>

                        </div>

                      </article>

                    `).join("")}

                  </div>

                `

                : `

                  <div class="empty compact">

                    <div class="empty-icon">
                      ${icon("fa-book-open")}
                    </div>

                    <h2>
                      Disciplinas em breve
                    </h2>

                    <p>
                      As disciplinas desta turma
                      ainda não foram cadastradas.
                    </p>

                  </div>

                `

            )

            : materialGroups(t)

        }

      </section>


      <aside class="content-panel side-panel">

        <h2>
          Detalhes da turma
        </h2>


        <div class="detail-fact">

          <span>
            Curso
          </span>

          <strong>
            ${escapeHTML(t.curso.nome)}
          </strong>

        </div>


        <div class="detail-fact">

          <span>
            Código
          </span>

          <strong>
            ${escapeHTML(t.codigo)}
          </strong>

        </div>


        <div class="detail-fact">

          <span>
            Status
          </span>

          <strong>

            <i
              class="fa-solid fa-circle status-dot"
              aria-hidden="true"
            ></i>

            ${escapeHTML(
              t.status || "Ativa"
            )}

          </strong>

        </div>


        <div class="detail-fact">

          <span>
            Período
          </span>

          <strong>
            ${escapeHTML(
              t.periodo ||
              "Não informado"
            )}
          </strong>

        </div>

      </aside>

    </div>

  `;
}
/* =========================================================
   DISCIPLINA
   ========================================================= */

function renderDiscipline(id) {

  const d =
    allDisciplines().find(
      x => x.id === id
    );


  if (!d) {
    return renderNotFound();
  }


  app.innerHTML = `

    ${breadcrumb([
      {
        label: d.curso.nome,
        href: `#/curso/${d.curso.id}`
      },
      {
        label: d.turma.codigo,
        href: `#/turma/${d.turma.id}`
      },
      {
        label: d.nome
      }
    ])}


    <section class="page-heading">

      <span class="eyebrow eyebrow-dark">

        ${icon("fa-book-open")}

        Disciplina técnica

      </span>


      <h1>
        ${escapeHTML(d.nome)}
      </h1>


      <p>
        ${escapeHTML(d.descricao || "")}
      </p>

    </section>


    <div class="detail-layout">

      <section class="content-panel">

        <div class="panel-heading">

          <div>

            <h2>
              Materiais da disciplina
            </h2>

            <p>
              Apostilas, arquivos e recursos
              organizados por categoria.
            </p>

          </div>

        </div>


        ${materialGroups(d)}

      </section>


      <aside class="content-panel side-panel">

        <h2>
          Detalhes da disciplina
        </h2>


        <div class="detail-fact">

          <span>
            Curso
          </span>

          <strong>
            ${escapeHTML(d.curso.nome)}
          </strong>

        </div>


        <div class="detail-fact">

          <span>
            Turma
          </span>

          <strong>
            ${escapeHTML(d.turma.codigo)}
          </strong>

        </div>


        <div class="detail-fact">
          <span>Status</span>
          <strong>${statusBadge(getDisciplineStatus(d), "discipline")}</strong>
        </div>

        <div class="detail-fact">

          <span>
            Carga horária
          </span>

          <strong>
            ${escapeHTML(
              d.cargaHoraria ||
              "A definir"
            )}
          </strong>

        </div>


        <a
          class="btn btn-outline btn-block"
          href="#/turma/${escapeHTML(d.turma.id)}"
        >
          ${icon("fa-arrow-left")}
          Voltar para turma
        </a>

      </aside>

    </div>

  `;
}


/* =========================================================
   SOBRE
   ========================================================= */

function renderAbout() {

  app.innerHTML = `

    ${breadcrumb([
      {
        label: "Sobre"
      }
    ])}


    <section class="page-heading">

      <span class="eyebrow eyebrow-dark">
        Sobre a plataforma
      </span>

      <h1>
        Conhecimento que conecta
        você ao futuro.
      </h1>

      <p>
        O TechHub Class organiza cursos
        e materiais de Tecnologia da Informação
        em uma experiência simples e acessível.
      </p>

    </section>


    <div class="about-grid">

      <article class="content-panel">

        <div class="about-icon">
          ${icon("fa-diagram-project")}
        </div>

        <h2>
          Orientado a dados
        </h2>

        <p>
          Os dados de cursos, turmas,
          disciplinas e materiais ficam
          em arquivos JSON separados da
          interface. Assim, o catálogo pode
          crescer sem criar uma página HTML
          para cada item.
        </p>

      </article>


      <article class="content-panel">

        <div class="about-icon">
          ${icon("fa-cloud-arrow-up")}
        </div>

        <h2>
          Pronto para GitHub Pages
        </h2>

        <p>
          O site usa HTML, CSS e JavaScript
          sem backend. Publique os arquivos
          em um repositório e ative o
          GitHub Pages para disponibilizar
          o catálogo.
        </p>

      </article>

    </div>


    <div class="note-box">

      ${icon("fa-circle-info")}

      <span>

        Para adicionar materiais, edite
        <code>data/cursos.json</code>
        e informe a URL pública do arquivo
        no campo <code>url</code>.

      </span>

    </div>

  `;
}


/* =========================================================
   404
   ========================================================= */

function renderNotFound() {

  app.innerHTML = `

    <section class="not-found">

      <div class="not-found-symbol">
        ${icon("fa-compass")}
      </div>

      <span class="eyebrow eyebrow-dark">
        Ops! Página não encontrada
      </span>

      <h1>
        Não encontramos esse conteúdo.
      </h1>

      <p>
        O endereço pode estar incorreto
        ou o conteúdo ainda não foi cadastrado.
      </p>

      <a
        class="btn btn-primary"
        href="#/"
      >
        Voltar ao início
        ${icon("fa-arrow-right")}
      </a>

    </section>

  `;
}


/* =========================================================
   NAVEGAÇÃO
   ========================================================= */

function updateNav() {

  const hash =
    location.hash || "#/";


  document
    .querySelectorAll(".main-nav a")
    .forEach(a => {

      const href =
        a.getAttribute("href");


      a.classList.toggle(
        "active",

        href === "#/"
          ? hash === "#/"
          : hash.startsWith(href)
      );

    });
}


/* =========================================================
   ROUTER
   ========================================================= */

function router() {

  const raw =
    location.hash.replace(
      /^#\/?/,
      ""
    );


  const [path, id] =
    raw.split("/");


  if (path !== "cursos") {
    searchTerm = "";
  }


  if (!path) {

    renderHome();

  } else if (path === "cursos") {

    renderCourses();

  } else if (path === "categorias") {

    renderCategories();

  } else if (
    path === "categoria" &&
    id
  ) {

    renderCategory(id);

  } else if (
    path === "curso" &&
    id
  ) {

    renderCourse(id);

  } else if (
    path === "turma" &&
    id
  ) {

    renderClass(id);

  } else if (
    path === "disciplina" &&
    id
  ) {

    renderDiscipline(id);

  } else if (
    path === "sobre"
  ) {

    renderAbout();

  } else {

    renderNotFound();

  }


  updateNav();


  window.scrollTo({
    top: 0,
    behavior: "instant"
  });
}


/* =========================================================
   INICIALIZAÇÃO
   ========================================================= */

window.addEventListener(
  "hashchange",
  router
);

loadData();