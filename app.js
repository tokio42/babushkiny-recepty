/* Бабушкины рецепты — логика интерфейса. Без фреймворков, работает и с file:// */
(() => {
  "use strict";

  const BOOK = window.RECIPE_BOOK;
  const CATS = BOOK.categories;
  const RECIPES = BOOK.recipes;
  const byId = new Map(RECIPES.map(r => [r.id, r]));
  const catByName = new Map(CATS.map(c => [c.name, c]));
  const catBySlug = new Map(CATS.map(c => [c.slug, c]));

  const $ = (s, el = document) => el.querySelector(s);
  const app = $("#app");
  const els = {
    listScroller: $("#listScroller"), detailScroller: $("#detailScroller"),
    listNavbar: $("#listNavbar"), detailNavbar: $("#detailNavbar"),
    listTitle: $("#listTitle"), listSubtitle: $("#listSubtitle"), listSmallTitle: $("#listSmallTitle"),
    detailSmallTitle: $("#detailSmallTitle"), backLabel: $("#backLabel"),
    listBody: $("#listBody"), chips: $("#chips"), sidebarNav: $("#sidebarNav"),
    search: $("#search"), searchClear: $("#searchClear"),
    recipe: $("#recipe"), favBtn: $("#favBtn"), shareBtn: $("#shareBtn"), backBtn: $("#backBtn"),
    randomBtn: $("#randomBtn"), toast: $("#toast"),
  };

  /* ---------- Хранилище (может быть недоступно в приватном режиме) ---------- */
  const store = {
    get(k, fallback) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* без сохранения */ } },
  };
  let favs = new Set(store.get("fav", []));
  const saveFavs = () => store.set("fav", [...favs]);
  const getChecks = id => new Set(store.get("checks:" + id, []));
  const setChecks = (id, set) => store.set("checks:" + id, [...set]);

  /* ---------- Утилиты ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => s.toLowerCase().replace(/ё/g, "е");
  const plural = (n, one, few, many) => {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  };
  const recipesWord = n => `${n} ${plural(n, "рецепт", "рецепта", "рецептов")}`;
  const isWide = () => matchMedia("(min-width: 1100px)").matches;
  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ICONS = {
    chevron: '<svg class="row-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
    heart: '<svg class="row-heart" viewBox="0 0 24 24" aria-label="В избранном"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z"/></svg>',
  };

  const catIcon = c => `<span class="row-icon" data-color="${c.color}" aria-hidden="true">${c.icon}</span>`;

  /* ---------- Поиск ---------- */
  const stemTokens = q => norm(q).split(/[^a-zа-я0-9іїєґ]+/i).filter(Boolean).map(t => (t.length >= 5 ? t.slice(0, -2) : t));
  function searchRecipes(q) {
    const tokens = stemTokens(q);
    if (!tokens.length) return [];
    const out = [];
    for (const r of RECIPES) {
      if (!tokens.every(t => r.search.includes(t))) continue;
      const t = norm(r.title);
      let score = 0;
      for (const tok of tokens) {
        if (t.startsWith(tok)) score += 6;
        else if (new RegExp("(^|[^а-яa-z])" + tok).test(t)) score += 4;
        else if (t.includes(tok)) score += 2;
      }
      out.push({ r, score });
    }
    return out.sort((a, b) => b.score - a.score || a.r.title.localeCompare(b.r.title, "ru")).map(x => x.r);
  }
  function highlight(text, tokens) {
    if (!tokens.length) return esc(text);
    const n = norm(text);
    const marks = new Array(text.length).fill(false);
    for (const tok of tokens) {
      let i = n.indexOf(tok);
      while (i !== -1) { for (let k = i; k < i + tok.length; k++) marks[k] = true; i = n.indexOf(tok, i + tok.length); }
    }
    let html = "", open = false;
    for (let i = 0; i < text.length; i++) {
      if (marks[i] && !open) { html += "<mark>"; open = true; }
      if (!marks[i] && open) { html += "</mark>"; open = false; }
      html += esc(text[i]);
    }
    return html + (open ? "</mark>" : "");
  }

  /* ---------- Состояние и маршруты ---------- */
  // Маршруты (простые #имя — так их пропускает и хостинг артефактов):
  // #vse  #razdely  #izbrannoe  #c-<раздел>  #r-<рецепт>
  const state = {
    list: { type: "all" },    // что показано в колонке списка
    recipeId: null,
    query: "",
    scroll: {},
    stack: [],               // откуда пришли — для кнопки «Назад»
  };
  const listKey = l => l.type + (l.slug ? ":" + l.slug : "");

  function parseHash() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
    if (h.startsWith("r-") && byId.has(h.slice(2))) return { recipe: h.slice(2) };
    if (h.startsWith("c-") && catBySlug.has(h.slice(2))) return { list: { type: "cat", slug: h.slice(2) } };
    if (h === "razdely") return { list: { type: "cats" } };
    if (h === "izbrannoe") return { list: { type: "fav" } };
    return { list: { type: "all" } };
  }
  const hashFor = l => l.type === "cat" ? `#c-${l.slug}` : l.type === "cats" ? "#razdely" : l.type === "fav" ? "#izbrannoe" : "#vse";
  const curHash = () => location.hash || "#vse";

  function route() {
    const p = parseHash();
    if (p.recipe !== state.recipeId || !p.recipe) closeCook();
    if (p.recipe) {
      const r = byId.get(p.recipe);
      if (!state.recipeId && state.list.type === "all" && !state.query && state.stack.length === 0) {
        // Открыли ссылку на рецепт напрямую — список показываем его раздел
        state.list = { type: "cat", slug: catByName.get(r.cat).slug };
      }
      if (!els.listBody.childElementCount) renderList();
      openRecipe(p.recipe);
      setView("detail");
    } else {
      const changed = listKey(p.list) !== listKey(state.list);
      if (changed) state.scroll[listKey(state.list)] = els.listScroller.scrollTop;
      state.list = p.list;
      if (changed && state.query) clearSearch(false);
      renderList();
      if (changed) els.listScroller.scrollTop = state.scroll[listKey(state.list)] || 0;
      setView("list");
      if (!isWide()) document.title = "Бабушкины рецепты";
    }
    renderNav();
  }

  function setView(v) {
    app.dataset.view = v;
    // Недоступную панель прячем от скринридеров и клавиатуры (на узких экранах)
    const wide = isWide();
    $(".pane-list").inert = !wide && v === "detail";
    $(".pane-detail").inert = !wide && v === "list";
  }

  // Свои переходы кладём в history с пометкой, чтобы «Назад» знал, что есть куда вернуться
  function go(hash) {
    if (curHash() === hash) { route(); return; }
    state.stack.push(curHash());
    location.hash = hash;           // дальше сработает hashchange → route()
  }
  function replaceTo(hash) {
    if (curHash() === hash) { route(); return; }
    location.replace(hash);
  }
  function onHashChange() {
    const st = state.stack;
    if (st.length && st[st.length - 1] === curHash()) st.pop();   // это был шаг назад
    route();
  }

  /* ---------- Навигация: сайдбар, чипы, таб-бар ---------- */
  function renderNav() {
    const l = state.list;
    const cur = (cond) => (cond ? ' aria-current="page"' : "");
    els.sidebarNav.innerHTML = `
      <div class="side-group">
        <a class="side-link" href="#vse"${cur(l.type === "all" || l.type === "cats")}>
          <span class="row-icon" data-color="red" aria-hidden="true">📖</span>Все рецепты<span class="count">${RECIPES.length}</span></a>
        <a class="side-link" href="#izbrannoe"${cur(l.type === "fav")}>
          <span class="row-icon" data-color="pink" aria-hidden="true">❤️</span>Избранное<span class="count">${favs.size || ""}</span></a>
      </div>
      <div class="side-group">
        <div class="side-label">Разделы</div>
        ${CATS.map(c => `<a class="side-link" href="#c-${c.slug}"${cur(l.type === "cat" && l.slug === c.slug)}>${catIcon(c)}${esc(c.name)}<span class="count">${c.count}</span></a>`).join("")}
      </div>`;

    els.chips.innerHTML =
      `<button class="chip" role="tab" data-href="#vse" aria-selected="${l.type === "all"}">Все</button>` +
      CATS.filter(c => c.count > 1).map(c =>
        `<button class="chip" role="tab" data-href="#c-${c.slug}" aria-selected="${l.type === "cat" && l.slug === c.slug}"><span class="em" aria-hidden="true">${c.icon}</span>${esc(c.name)}</button>`).join("");
    const sel = $('.chip[aria-selected="true"]', els.chips);
    // Только горизонтальная прокрутка ленты (scrollIntoView сдвигал бы весь экран)
    if (sel) els.chips.scrollLeft = sel.offsetLeft - (els.chips.clientWidth - sel.offsetWidth) / 2;
    els.chips.hidden = l.type === "cats" || l.type === "fav" || !!state.query;

    const tab = l.type === "cats" ? "cats" : l.type === "fav" ? "fav" : "all";
    document.querySelectorAll(".tab").forEach(t => {
      if (t.dataset.tab === tab) t.setAttribute("aria-current", "page"); else t.removeAttribute("aria-current");
    });
  }
  els.chips.addEventListener("click", e => {
    const b = e.target.closest(".chip");
    if (b) go(b.dataset.href);
  });

  /* ---------- Колонка списка ---------- */
  function rowHtml(r, tokens = [], showIcon = true) {
    const c = catByName.get(r.cat);
    const selected = r.id === state.recipeId ? " selected" : "";
    let sub;
    if (tokens.length) {
      const hit = r.ings.find(i => tokens.some(t => norm(i).includes(t)));
      sub = hit && !tokens.every(t => norm(r.title).includes(t))
        ? highlight(r.ings.slice(0, 4).includes(hit) ? r.ings.slice(0, 4).join(", ") : hit + ", " + r.ings.slice(0, 2).join(", "), tokens)
        : esc(r.cat);
    } else {
      sub = esc(r.ings.slice(0, 4).join(", ") || (r.steps ? `${r.steps} ${plural(r.steps, "шаг", "шага", "шагов")}` : r.cat));
    }
    return `<li class="row has-thumb${selected}"><a href="#r-${r.id}" data-id="${r.id}">
      <span class="thumb" data-color="${c.color}">${Art.dish(r)}</span>
      <span class="row-text"><span class="row-title">${highlight(r.title, tokens)}</span><span class="row-sub">${sub}</span></span>
      ${favs.has(r.id) ? ICONS.heart : ""}${ICONS.chevron}</a></li>`;
  }

  function renderList() {
    const l = state.list;
    const q = state.query.trim();
    let title, subtitle, body;

    if (q) {
      const res = searchRecipes(q);
      const tokens = stemTokens(q);
      title = "Поиск";
      subtitle = res.length ? `Нашлось: ${recipesWord(res.length)}` : "";
      body = res.length
        ? `<div class="group"><ul class="rows">${res.map(r => rowHtml(r, tokens)).join("")}</ul></div>`
        : `<div class="empty"><div class="empty-icon" aria-hidden="true">🔍</div><h3>Ничего не нашлось</h3>
           <p>По запросу «${esc(q)}» рецептов нет. Попробуйте название продукта, например «творог» или «яблоки».</p></div>`;
    } else if (l.type === "cats") {
      title = "Разделы";
      subtitle = `${CATS.length} ${plural(CATS.length, "раздел", "раздела", "разделов")} тетради`;
      body = `<div class="tiles">${CATS.map(c => `
        <a class="tile" href="#c-${c.slug}" data-color="${c.color}">
          <span class="tile-top">${catIcon(c)}<span class="tile-count">${c.count}</span></span>
          <span class="tile-name">${esc(c.name)}</span></a>`).join("")}</div>`;
    } else if (l.type === "fav") {
      const list = RECIPES.filter(r => favs.has(r.id));
      title = "Избранное";
      subtitle = list.length ? recipesWord(list.length) : "";
      body = list.length
        ? `<div class="group"><ul class="rows">${list.map(r => rowHtml(r)).join("")}</ul></div>`
        : `<div class="empty"><div class="empty-icon" aria-hidden="true">🤍</div><h3>Пока пусто</h3>
           <p>Откройте рецепт и нажмите на сердечко вверху. Он появится здесь, чтобы не искать его снова.</p>
           <button type="button" data-go="#vse">Открыть все рецепты</button></div>`;
    } else if (l.type === "cat") {
      const c = catBySlug.get(l.slug);
      const list = RECIPES.filter(r => r.cat === c.name);
      title = c.name;
      subtitle = recipesWord(list.length);
      body = `<div class="group"><ul class="rows">${list.map(r => rowHtml(r, [], false)).join("")}</ul></div>`;
    } else {
      title = "Бабушкины рецепты";
      subtitle = `${recipesWord(RECIPES.length)} из тетради`;
      body = CATS.map(c => {
        const list = RECIPES.filter(r => r.cat === c.name);
        return `<section class="group" aria-label="${esc(c.name)}">
          <div class="group-head"><h3>${esc(c.name)}</h3>${list.length > 6 ? `<a href="#c-${c.slug}">Все ${list.length}</a>` : ""}</div>
          <ul class="rows">${list.slice(0, 6).map(r => rowHtml(r, [], false)).join("")}</ul></section>`;
      }).join("");
    }

    els.listTitle.textContent = title;
    els.listSmallTitle.textContent = title;
    els.listSubtitle.textContent = subtitle;
    els.listSubtitle.hidden = !subtitle;
    els.listBody.innerHTML = body;
  }

  els.listBody.addEventListener("click", e => {
    const b = e.target.closest("[data-go]");
    if (b) go(b.dataset.go);
  });

  /* ---------- Поиск: ввод ---------- */
  let searchTimer;
  els.search.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = els.search.value;
      els.searchClear.hidden = !state.query;
      renderList();
      renderNav();
      els.listScroller.scrollTop = 0;
    }, 90);
  });
  els.search.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      const first = $(".row a", els.listBody);
      if (first) { els.search.blur(); go(first.getAttribute("href")); }
    }
    if (e.key === "Escape") clearSearch(true);
  });
  function clearSearch(render) {
    els.search.value = "";
    state.query = "";
    els.searchClear.hidden = true;
    if (render) { renderList(); renderNav(); }
  }
  els.searchClear.addEventListener("click", () => { clearSearch(true); els.search.focus(); });

  /* ---------- Рецепт ---------- */
  function splitIng(html) {
    const parts = html.split(" — ");
    if (parts.length === 2) return `<span class="txt">${parts[0]} <span class="qty">${parts[1]}</span></span>`;
    return `<span class="txt">${html}</span>`;
  }

  function ingListHtml(r, items, offset) {
    const checks = getChecks(r.id);
    return `<ul class="ing">${items.map((it, i) => {
      const k = offset + i;
      return `<li><button type="button" data-ing="${k}" aria-pressed="${checks.has(k)}"><span class="check">${ICONS.check}</span>${splitIng(it)}</button></li>`;
    }).join("")}</ul>`;
  }

  function buildSections(r) {
    // Собираем блоки в секции по подписям из тетради
    const sections = [];
    let cur = { label: null, blocks: [] };
    for (const b of r.blocks) {
      if (b.t === "label") {
        if (cur.label || cur.blocks.length) sections.push(cur);
        cur = { label: b.text, blocks: [] };
      } else cur.blocks.push(b);
    }
    if (cur.label || cur.blocks.length) sections.push(cur);
    return sections;
  }

  function cookSteps(r) {
    const steps = [];
    for (const s of buildSections(r)) {
      for (const b of s.blocks) if (b.t === "ol") b.items.forEach(html => steps.push({ html, label: /^приготовление/i.test(s.label || "") ? "" : s.label }));
    }
    return steps;
  }

  function recipeBodyHtml(r) {
    let ingOffset = 0;
    let out = "";
    let notes = "";
    for (const s of buildSections(r)) {
      const label = s.label || "";
      const isNote = /^(заметки|советы|отличия)/i.test(label);
      let inner = "";
      for (const b of s.blocks) {
        if (b.t === "p") inner += `<p>${b.html}</p>`;
        else if (b.t === "ol") inner += `<ol class="steps">${b.items.map(i => `<li>${i}</li>`).join("")}</ol>`;
        else if (b.t === "ul" && b.role === "ing" && !isNote) { inner += ingListHtml(r, b.items, ingOffset); ingOffset += b.items.length; }
        else if (b.t === "ul") inner += `<ul class="plain">${b.items.map(i => `<li>${i}</li>`).join("")}</ul>`;
        else if (b.t === "table") inner += `<div class="table-wrap"><table><thead><tr>${b.head.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${b.rows.map(row => `<tr>${row.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      }
      if (isNote) { notes += `<div class="notes"><h3>${esc(label)}</h3><div class="prose">${inner}</div></div>`; continue; }
      const hasIng = s.blocks.some(b => b.t === "ul" && b.role === "ing");
      const head = label
        ? `<div class="section-head"><h3>${esc(label)}</h3>${hasIng ? `<button type="button" class="reset-checks" hidden>Сбросить</button>` : ""}</div>`
        : "";
      out += `<section class="section prose">${head}${inner}</section>`;
    }
    return out + notes;
  }

  function factsHtml(r) {
    const f = [];
    if (r.ingCount) f.push(`<li><b>${r.ingCount}</b> ${plural(r.ingCount, "продукт", "продукта", "продуктов")}</li>`);
    if (r.steps) f.push(`<li><b>${r.steps}</b> ${plural(r.steps, "шаг", "шага", "шагов")}</li>`);
    if (r.extra) {
      r.extra.split(/(?<=\.)\s+(?=[А-ЯA-Z«])/).forEach(x => {
        const m = x.match(/^(Духовка|Время[^:]*|Стакан):\s*(.+?)\.?$/);
        if (m) f.push(`<li>${m[1] === "Духовка" ? "🔥" : m[1] === "Стакан" ? "🥛" : "⏱"} <b>${esc(m[2])}</b></li>`);
      });
    }
    return f.length ? `<ul class="facts">${f.join("")}</ul>` : "";
  }

  function extraNote(r) {
    // Пояснения из строки источника, которые не являются «Духовка/Время»
    if (!r.extra) return "";
    const rest = r.extra.split(/(?<=\.)\s+(?=[А-ЯA-Z«])/).filter(x => !/^(Духовка|Время[^:]*|Стакан):/.test(x)).join(" ");
    return rest ? `<p class="source">${esc(rest)}</p>` : "";
  }

  function moreHtml(r) {
    const list = RECIPES.filter(x => x.cat === r.cat);
    if (list.length < 2) return "";
    const i = list.indexOf(r);
    const pick = [];
    for (let k = 1; k <= Math.min(4, list.length - 1); k++) pick.push(list[(i + k) % list.length]);
    const c = catByName.get(r.cat);
    return `<div class="more group"><div class="group-head"><h3>Ещё: ${esc(r.cat.toLowerCase())}</h3>
      <a href="#c-${c.slug}">Все ${list.length}</a></div>
      <ul class="rows">${pick.map(x => rowHtml(x, [], false)).join("")}</ul></div>`;
  }

  let lastRenderedId = null;
  function openRecipe(id) {
    const r = byId.get(id);
    const c = catByName.get(r.cat);
    const prevId = state.recipeId;
    state.recipeId = id;
    document.title = r.title + " — Бабушкины рецепты";

    if (lastRenderedId !== id) {
      els.recipe.innerHTML = `
        <div class="recipe-hero" data-color="${c.color}" role="img" aria-label="Рисунок: ${esc(r.title)}">${Art.dish(r)}</div>
        <a class="recipe-cat" href="#c-${c.slug}" data-color="${c.color}">${catIcon(c)}${esc(c.name)}</a>
        <h2 class="recipe-title" id="recipeTitle">${esc(r.title)}</h2>
        ${r.uncertain ? `<span class="uncertain">Название в тетради читается неуверенно</span>` : ""}
        ${factsHtml(r)}
        ${r.steps >= 2 ? `<button class="cook-cta" type="button" id="cookStart">${ICONS.play}Готовить по шагам</button>` : ""}
        ${recipeBodyHtml(r)}
        ${extraNote(r)}
        <p class="source">Тетрадь: ${esc(r.src)}, стр. ${esc(r.pages)}. Знак <span class="unk">?</span> — слово в тетради разобрать не удалось.</p>
        ${moreHtml(r)}`;
      lastRenderedId = id;
      els.detailScroller.scrollTop = 0;
      updateResetButtons();
      if (!reducedMotion() && prevId !== null) {
        els.recipe.classList.remove("enter");
        void els.recipe.offsetWidth;
        els.recipe.classList.add("enter");
      }
    }
    els.detailSmallTitle.textContent = r.title;
    els.backLabel.textContent = backLabelText();
    syncFav();
    // Подсветка выбранной строки в списке (широкий экран)
    els.listBody.querySelectorAll(".row.selected").forEach(x => x.classList.remove("selected"));
    els.listBody.querySelectorAll(`a[data-id="${CSS.escape(id)}"]`).forEach(a => a.parentElement.classList.add("selected"));
    onScroll(els.detailScroller, els.detailNavbar, els.detailSmallTitle, $("#recipeTitle"));
  }

  function backLabelText() {
    const l = state.list;
    if (state.query) return "Поиск";
    if (l.type === "cat") return catBySlug.get(l.slug).name;
    if (l.type === "fav") return "Избранное";
    if (l.type === "cats") return "Разделы";
    return "Рецепты";
  }

  function showWelcome() {
    if (state.recipeId) return;
    els.recipe.innerHTML = `<div class="empty welcome"><div>
      <div class="empty-icon" aria-hidden="true">📖</div>
      <h3>Выберите рецепт</h3>
      <p>Слева весь список. Можно искать по продуктам: напишите «тыква» или «кефир».</p>
      <button type="button" id="welcomeRandom">Открыть случайный</button></div></div>`;
  }

  // Отметки продуктов
  els.recipe.addEventListener("click", e => {
    const ing = e.target.closest("[data-ing]");
    if (ing) { toggleIng(+ing.dataset.ing); return; }
    if (e.target.closest(".reset-checks")) {
      setChecks(state.recipeId, new Set());
      els.recipe.querySelectorAll("[data-ing]").forEach(b => b.setAttribute("aria-pressed", "false"));
      updateResetButtons();
      return;
    }
    if (e.target.closest("#cookStart")) openCook();
    if (e.target.closest("#welcomeRandom")) randomRecipe();
  });
  function toggleIng(k) {
    const id = state.recipeId;
    const set = getChecks(id);
    set.has(k) ? set.delete(k) : set.add(k);
    setChecks(id, set);
    document.querySelectorAll(`[data-ing="${k}"]`).forEach(b => b.setAttribute("aria-pressed", String(set.has(k))));
    if (navigator.vibrate && set.has(k)) navigator.vibrate(8);
    updateResetButtons();
  }
  function updateResetButtons() {
    const any = getChecks(state.recipeId).size > 0;
    els.recipe.querySelectorAll(".reset-checks").forEach(b => (b.hidden = !any));
  }

  /* ---------- Избранное и «Поделиться» ---------- */
  function syncFav() {
    const on = favs.has(state.recipeId);
    els.favBtn.setAttribute("aria-pressed", String(on));
    els.favBtn.setAttribute("aria-label", on ? "Убрать из избранного" : "Добавить в избранное");
  }
  els.favBtn.addEventListener("click", () => {
    const id = state.recipeId;
    if (!id) return;
    const on = !favs.has(id);
    on ? favs.add(id) : favs.delete(id);
    saveFavs();
    syncFav();
    els.favBtn.classList.remove("pop"); void els.favBtn.offsetWidth;
    if (on) els.favBtn.classList.add("pop");
    if (navigator.vibrate) navigator.vibrate(on ? 12 : 6);
    toast(on ? "Добавлено в избранное" : "Убрано из избранного");
    renderList(); renderNav(); openRecipe(id);
  });

  els.shareBtn.addEventListener("click", async () => {
    const r = byId.get(state.recipeId);
    if (!r) return;
    const url = location.href;
    if (navigator.share) {
      try { await navigator.share({ title: r.title, text: r.title + " — бабушкин рецепт", url }); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); toast("Ссылка скопирована"); }
    catch { toast("Не удалось скопировать ссылку"); }
  });

  let toastTimer;
  function toast(text) {
    els.toast.textContent = text;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 1800);
  }

  /* ---------- Назад и случайный рецепт ---------- */
  els.backBtn.addEventListener("click", goBack);
  function goBack() {
    if (state.stack.length) history.back();
    else replaceTo(hashFor(state.list));
  }

  function randomRecipe() {
    let pool = RECIPES;
    if (state.list.type === "cat") pool = RECIPES.filter(r => r.cat === catBySlug.get(state.list.slug).name);
    if (state.list.type === "fav" && favs.size) pool = RECIPES.filter(r => favs.has(r.id));
    const filtered = pool.filter(r => r.id !== state.recipeId && r.steps > 0);
    if (filtered.length) pool = filtered;
    const r = pool[Math.floor(Math.random() * pool.length)] || RECIPES[0];
    if (!reducedMotion()) els.randomBtn.animate([{ transform: "rotate(0)" }, { transform: "rotate(360deg)" }], { duration: 500, easing: "cubic-bezier(.32,.72,0,1)" });
    go("#r-" + r.id);
  }
  els.randomBtn.addEventListener("click", randomRecipe);

  /* ---------- Навбар: большой заголовок уходит в маленький ---------- */
  function onScroll(scroller, navbar, small, big) {
    const y = scroller.scrollTop;
    navbar.classList.toggle("scrolled", y > 4);
    const threshold = big ? big.offsetTop + big.offsetHeight - parseFloat(getComputedStyle(scroller).paddingTop) : 40;
    small.classList.toggle("show", y > threshold);
  }
  const bindScroll = (scroller, navbar, small, bigFn) => {
    let ticking = false;
    scroller.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { onScroll(scroller, navbar, small, bigFn()); ticking = false; });
    }, { passive: true });
  };
  bindScroll(els.listScroller, els.listNavbar, els.listSmallTitle, () => els.listTitle);
  bindScroll(els.detailScroller, els.detailNavbar, els.detailSmallTitle, () => $("#recipeTitle"));

  /* ---------- Свайп назад от левого края (в режиме «на экране Домой») ---------- */
  const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  if (standalone) {
    const detail = $(".pane-detail"), list = $(".pane-list");
    let sx = 0, sy = 0, dx = 0, active = false, decided = false;
    detail.addEventListener("touchstart", e => {
      if (isWide() || app.dataset.view !== "detail") return;
      const t = e.touches[0];
      if (t.clientX > 24) return;
      sx = t.clientX; sy = t.clientY; dx = 0; active = true; decided = false;
    }, { passive: true });
    detail.addEventListener("touchmove", e => {
      if (!active) return;
      const t = e.touches[0];
      dx = Math.max(0, t.clientX - sx);
      if (!decided) {
        if (Math.abs(t.clientY - sy) > Math.abs(dx)) { active = false; return; }
        decided = true; detail.classList.add("dragging"); list.classList.add("dragging");
      }
      const w = detail.offsetWidth;
      detail.style.transform = `translate3d(${dx}px,0,0)`;
      list.style.transform = `translate3d(${-28 + (dx / w) * 28}%,0,0)`;
    }, { passive: true });
    detail.addEventListener("touchend", () => {
      if (!active) return;
      active = false;
      detail.classList.remove("dragging"); list.classList.remove("dragging");
      detail.style.transform = ""; list.style.transform = "";
      if (dx > detail.offsetWidth * 0.33) goBack();
    });
  }

  /* ---------- Режим готовки ---------- */
  const cook = {
    el: $("#cook"), stage: $("#cookStage"), bar: $("#cookBar"), count: $("#cookCount"),
    prev: $("#cookPrev"), next: $("#cookNext"), title: $("#cookTitle"),
    ingBtn: $("#cookIngBtn"), ing: $("#cookIng"), close: $("#cookClose"),
    steps: [], i: 0, lock: null, lastFocus: null,
  };

  async function requestWakeLock() {
    try { if ("wakeLock" in navigator) cook.lock = await navigator.wakeLock.request("screen"); } catch { /* не поддерживается */ }
  }
  document.addEventListener("visibilitychange", () => {
    if (!cook.el.hidden && document.visibilityState === "visible") requestWakeLock();
  });

  function openCook() {
    const r = byId.get(state.recipeId);
    cook.steps = cookSteps(r);
    cook.i = 0;
    cook.title.textContent = r.title;
    cook.lastFocus = document.activeElement;
    // Продукты для шторки
    const ingBlocks = r.blocks.filter(b => b.t === "ul" && b.role === "ing");
    let off = 0;
    cook.ing.innerHTML = ingBlocks.map(b => { const h = ingListHtml(r, b.items, off); off += b.items.length; return h; }).join("");
    cook.ingBtn.hidden = !ingBlocks.length;
    cook.ing.hidden = true;
    cook.ingBtn.setAttribute("aria-expanded", "false");
    cook.el.hidden = false;
    cook.el.classList.remove("closing");
    app.inert = true;
    renderStep(0);
    requestWakeLock();
    cook.next.focus();
  }
  function closeCook() {
    if (cook.el.hidden) return;
    cook.el.classList.add("closing");
    const done = () => { cook.el.hidden = true; cook.el.classList.remove("closing"); };
    reducedMotion() ? done() : setTimeout(done, 320);
    app.inert = false;
    if (cook.lock) { cook.lock.release().catch(() => {}); cook.lock = null; }
    // Отметки могли поменяться в шторке
    els.recipe.querySelectorAll("[data-ing]").forEach(b => b.setAttribute("aria-pressed", String(getChecks(state.recipeId).has(+b.dataset.ing))));
    updateResetButtons();
    if (cook.lastFocus) cook.lastFocus.focus({ preventScroll: true });
  }

  function stepNode(i) {
    const n = document.createElement("div");
    const total = cook.steps.length;
    if (i >= total) {
      n.className = "cook-step done-step";
      n.innerHTML = `<div class="cook-act-pic big" data-color="${catByName.get(byId.get(state.recipeId).cat).color}" aria-hidden="true">${Art.dish(byId.get(state.recipeId))}</div><p>Приятного аппетита!</p>`;
      return n;
    }
    const s = cook.steps[i];
    n.className = "cook-step";
    const act = Art.action(s.html);
    const tm = Art.timer(s.html);
    n.innerHTML =
      (act ? `<div class="cook-act"><div class="cook-act-pic">${act.svg}</div><span class="act-tag">${esc(act.label)}</span></div>` : "") +
      `<div class="num">Шаг ${i + 1} из ${total}${s.label ? `. ${esc(s.label)}` : ""}</div><p>${s.html}</p>` +
      (tm ? `<div><button type="button" class="timer-btn" data-secs="${tm.secs}" data-label="${esc(tm.label)}" data-step="${i + 1}">${ICONS.clock}Таймер на ${esc(tm.label)}</button></div>` : "");
    return n;
  }

  function renderStep(i, dir = 0) {
    const total = cook.steps.length;
    i = Math.max(0, Math.min(total, i));
    // Быстрые нажатия: старые шаги, которые ещё уезжают, убираем сразу
    while (cook.stage.children.length > 1) cook.stage.firstElementChild.remove();
    const old = cook.stage.firstElementChild;
    const node = stepNode(i);
    if (old && dir && !reducedMotion()) {
      old.classList.add(dir > 0 ? "out-next" : "out-prev");
      node.classList.add(dir > 0 ? "in-next" : "in-prev");
      old.addEventListener("animationend", () => old.remove(), { once: true });
      setTimeout(() => old.remove(), 600);
    } else if (old) old.remove();
    cook.stage.appendChild(node);
    cook.i = i;
    cook.bar.style.width = `${(Math.min(i + 1, total) / total) * 100}%`;
    cook.count.textContent = i >= total ? "Готово" : `${i + 1} / ${total}`;
    cook.prev.disabled = i === 0;
    cook.next.setAttribute("aria-label", i >= total ? "Закрыть" : i === total - 1 ? "Завершить" : "Следующий шаг");
  }
  /* ---------- Таймер ---------- */
  const tmr = { el: $("#cookTimer"), end: 0, int: null, audio: null, step: 0 };
  const fmt = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  function startTimer(secs, step) {
    try { tmr.audio = tmr.audio || new (window.AudioContext || window.webkitAudioContext)(); tmr.audio.resume(); } catch { /* без звука */ }
    tmr.end = Date.now() + secs * 1000;
    tmr.step = step;
    clearInterval(tmr.int);
    tmr.int = setInterval(tickTimer, 250);
    tmr.el.classList.remove("done");
    tmr.el.hidden = false;
    tickTimer();
  }
  function stopTimer() { clearInterval(tmr.int); tmr.int = null; tmr.el.hidden = true; tmr.el.classList.remove("done"); }
  function tickTimer() {
    const left = (tmr.end - Date.now()) / 1000;
    if (left <= 0) {
      clearInterval(tmr.int); tmr.int = null;
      tmr.el.classList.add("done");
      tmr.el.innerHTML = `${ICONS.clock}<span>Время вышло (шаг ${tmr.step})</span><button type="button" data-timer="stop">Ок</button>`;
      beep();
      if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
      if (cook.el.hidden) toast(`Таймер шага ${tmr.step}: время вышло`);
      return;
    }
    tmr.el.innerHTML = `${ICONS.clock}<span>${fmt(left)}</span><button type="button" data-timer="stop">Стоп</button>`;
  }
  function beep() {
    const a = tmr.audio; if (!a) return;
    try {
      for (let k = 0; k < 3; k++) {
        const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + k * 0.45;
        o.frequency.value = 880; o.type = "sine";
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
        o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + 0.4);
      }
    } catch { /* без звука */ }
  }
  tmr.el.addEventListener("click", e => { if (e.target.closest("[data-timer]")) stopTimer(); });
  cook.stage.addEventListener("click", e => {
    const b = e.target.closest(".timer-btn");
    if (b) { startTimer(+b.dataset.secs, +b.dataset.step); toast(`Таймер на ${b.dataset.label} запущен`); }
  });

  cook.next.addEventListener("click", () => (cook.i >= cook.steps.length ? closeCook() : renderStep(cook.i + 1, 1)));
  cook.prev.addEventListener("click", () => renderStep(cook.i - 1, -1));
  cook.close.addEventListener("click", closeCook);
  cook.el.addEventListener("click", e => { if (e.target === cook.el) closeCook(); });
  cook.ingBtn.addEventListener("click", () => {
    const open = cook.ing.hidden;
    cook.ing.hidden = !open;
    cook.ingBtn.setAttribute("aria-expanded", String(open));
    cook.ingBtn.textContent = open ? "Скрыть" : "Продукты";
  });
  cook.ing.addEventListener("click", e => {
    const b = e.target.closest("[data-ing]");
    if (b) toggleIng(+b.dataset.ing);
  });
  // Свайп по шагам
  (() => {
    let sx = 0, sy = 0, on = false;
    cook.stage.addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; on = true; }, { passive: true });
    cook.stage.addEventListener("touchend", e => {
      if (!on) return; on = false;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0 && cook.i < cook.steps.length) renderStep(cook.i + 1, 1);
      if (dx > 0 && cook.i > 0) renderStep(cook.i - 1, -1);
    });
  })();

  /* ---------- Клавиатура (Mac, iPad с клавиатурой) ---------- */
  document.addEventListener("keydown", e => {
    if (!cook.el.hidden) {
      if (e.key === "Escape") { e.preventDefault(); closeCook(); }
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); cook.next.click(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); if (cook.i > 0) renderStep(cook.i - 1, -1); }
      if (e.key === "Tab") { // держим фокус внутри окна
        const f = [...cook.el.querySelectorAll("button:not([disabled]):not([hidden])")].filter(b => b.offsetParent);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
    if (!typing && (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f"))) {
      e.preventDefault();
      if (app.dataset.view === "detail" && !isWide()) replaceTo(hashFor(state.list));
      setTimeout(() => els.search.focus(), 50);
    }
    if (!typing && e.key === "Escape" && app.dataset.view === "detail" && !isWide()) goBack();
  });

  /* ---------- Подсветка строки при касании (как в iOS) ---------- */
  document.addEventListener("touchstart", e => {
    const a = e.target.closest(".row > a");
    if (a) a.classList.add("pressed");
  }, { passive: true });
  ["touchend", "touchcancel", "touchmove"].forEach(t =>
    document.addEventListener(t, () => document.querySelectorAll(".pressed").forEach(x => x.classList.remove("pressed")), { passive: true }));

  // Клик по строке списка — считаем переходом внутри приложения (чтобы «Назад» работал через history)
  document.addEventListener("click", e => {
    const a = e.target.closest("a[href^='#']");
    if (a && !/^#(r-|c-|vse$|razdely$|izbrannoe$)/.test(a.getAttribute("href"))) return;
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const href = a.getAttribute("href");
    // Переход между списками на телефоне не копит историю «Назад»
    if (!href.startsWith("#r-") && !curHash().startsWith("#r-")) { replaceTo(href); return; }
    go(href);
  });

  /* ---------- Старт ---------- */
  // Внутри чужой рамки (claude.ai) собственный адрес страницы наружу не годится
  if (window.top !== window) els.shareBtn.hidden = true;
  window.addEventListener("hashchange", onHashChange);
  matchMedia("(min-width: 1100px)").addEventListener("change", () => { setView(app.dataset.view); showWelcome(); });
  // Первый показ — без анимации «въезда»
  app.classList.add("no-anim");
  route();
  showWelcome();
  requestAnimationFrame(() => requestAnimationFrame(() => app.classList.remove("no-anim")));

  // Офлайн-режим: кэш на кухне без интернета (только по http/https)
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
