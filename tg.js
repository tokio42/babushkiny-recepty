/* Бабушкины рецепты — слой для Telegram Mini App.
   Включается только внутри Telegram; на обычном сайте ничего не делает. */
(() => {
  "use strict";
  const tg = window.Telegram && window.Telegram.WebApp;
  if (!tg || !tg.initData) return;               // открыто не в Telegram

  const BOT = "babushkiny_retsepty_bot";          // юзернейм бота для ссылок «Поделиться»
  const root = document.documentElement;
  const app = document.getElementById("app");
  const $ = s => document.querySelector(s);

  root.classList.add("tg");
  tg.ready();
  tg.expand();
  try { tg.disableVerticalSwipes(); } catch { /* старые клиенты */ }   // свайп вниз не закрывает приложение при прокрутке

  /* ---------- Тема: светлая/тёмная как в Telegram ---------- */
  function applyTheme() {
    root.dataset.theme = tg.colorScheme === "dark" ? "dark" : "light";
    const bg = getComputedStyle(document.body).backgroundColor;
    const hex = rgbToHex(bg);
    try { tg.setHeaderColor(hex); tg.setBackgroundColor(hex); tg.setBottomBarColor && tg.setBottomBarColor(hex); } catch { /* старые клиенты */ }
  }
  function rgbToHex(rgb) {
    const m = rgb.match(/\d+/g);
    if (!m) return "#F2F2F7";
    return "#" + m.slice(0, 3).map(n => (+n).toString(16).padStart(2, "0")).join("");
  }
  applyTheme();
  tg.onEvent("themeChanged", applyTheme);

  /* ---------- Кнопка «Назад» Telegram вместо своей ---------- */
  const narrow = () => !matchMedia("(min-width: 1100px)").matches;
  function syncBack() {
    const cookOpen = !$("#cook").hidden;
    const inDetail = app.dataset.view === "detail" && narrow();
    if (cookOpen || inDetail) tg.BackButton.show(); else tg.BackButton.hide();
  }
  tg.BackButton.onClick(() => {
    if (!$("#cook").hidden) { $("#cookClose").click(); return; }
    $("#backBtn").click();
  });
  new MutationObserver(syncBack).observe(app, { attributes: true, attributeFilter: ["data-view"] });
  new MutationObserver(syncBack).observe($("#cook"), { attributes: true, attributeFilter: ["hidden"] });
  syncBack();

  /* ---------- Подтверждение закрытия, пока идёт готовка ---------- */
  new MutationObserver(() => {
    if (!$("#cook").hidden) tg.enableClosingConfirmation(); else tg.disableClosingConfirmation();
  }).observe($("#cook"), { attributes: true, attributeFilter: ["hidden"] });

  /* ---------- Отдача в руку ---------- */
  const haptic = (kind, style) => { try { tg.HapticFeedback[kind](style); } catch { /* нет вибро */ } };
  document.addEventListener("click", e => {
    if (e.target.closest("[data-ing]")) haptic("selectionChanged");
    else if (e.target.closest("#favBtn")) haptic("notificationOccurred", "success");
    else if (e.target.closest("#cookNext, #cookPrev, .chip, .tab")) haptic("impactOccurred", "light");
    else if (e.target.closest(".timer-btn, #cookStart")) haptic("impactOccurred", "medium");
  }, true);

  /* ---------- «Поделиться»: ссылка сразу на рецепт внутри бота ---------- */
  const shareBtn = $("#shareBtn");
  shareBtn.hidden = false;
  shareBtn.addEventListener("click", e => {
    e.stopImmediatePropagation();
    const id = (location.hash.match(/^#r-(.+)$/) || [])[1];
    const title = ($("#recipeTitle") || {}).textContent || "Бабушкины рецепты";
    const link = `https://t.me/${BOT}?startapp=${id ? "r-" + id : "vse"}`;
    const url = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(title + " — бабушкин рецепт")}`;
    tg.openTelegramLink(url);
  }, true);

  /* ---------- Открытие по ссылке t.me/бот?startapp=r-oladushki ---------- */
  const start = tg.initDataUnsafe && tg.initDataUnsafe.start_param;
  if (start && /^(r-|c-|vse$|razdely$|izbrannoe$)/.test(start) && !location.hash) {
    location.hash = "#" + start;
  }

  /* ---------- Таймер: уведомление в чате недоступно, поэтому вибрация + звук ---------- */
  // Встроенный таймер страницы работает, пока Mini App открыт. Здесь только подсказка один раз.
  document.addEventListener("click", e => {
    if (!e.target.closest(".timer-btn")) return;
    try {
      if (!localStorage.getItem("tg-timer-hint")) {
        localStorage.setItem("tg-timer-hint", "1");
        tg.showAlert("Таймер работает, пока рецепты открыты в Telegram. Не закрывайте окно до сигнала.");
      }
    } catch { /* без памяти */ }
  });
})();
