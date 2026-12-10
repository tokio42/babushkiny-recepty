/* Бабушкины рецепты — рисованные иллюстрации блюд и анимации действий.
   Всё рисуется кодом (SVG), без внешних картинок. */
(() => {
  "use strict";

  /* ---------- Палитра продуктов ---------- */
  const C = {
    plate: "#FFFFFF", plateRim: "#E4DED6", plateIn: "#F4F0EA",
    dough: "#F3CD8C", crust: "#D99545", crustDark: "#B66A2C", bake: "#E8AE5E",
    cream: "#FFF6E6", creamShade: "#F2E3C8", white: "#FFFFFF",
    choco: "#5E3522", cocoa: "#8A5A3B", honey: "#E2A13A",
    berry: "#C2264F", cherry: "#8E1B3A", apricot: "#F4A340", pumpkin: "#E7832A",
    apple: "#A9CB5B", appleRed: "#D9473A", banana: "#F3D56B", poppy: "#3A3436", raisin: "#5A2E2A",
    tomato: "#E2483B", cucumber: "#4F9A4A", eggplant: "#5D3B78", zucchini: "#B6D27A",
    cabbage: "#D5E7AE", beet: "#8E1F4A", carrot: "#F08A2C", pepper: "#E5533D", pear: "#D9C55B", plum: "#5B3A73",
    potato: "#EFCB6E", meat: "#9C5230", meatDark: "#7A3A1E", fish: "#C9D4DC", herb: "#5DA85A", onion: "#F1E6D6",
    cheese: "#F7D36A", egg: "#FFD24A", sauce: "#C8432E", glass: "#DCEBF2", glassEdge: "#B9CFDA",
    metal: "#C9CDD2", metalDark: "#9AA1A8", wood: "#C08A55", woodDark: "#9A6A3D", amber: "#C98A2B",
    milk: "#FBFBF7", water: "#8EC5E6", fire: "#FF8A3D", fireHot: "#FFD25A", ink: "#3B3B40",
  };

  /* ---------- Утилиты ---------- */
  let uid = 0;
  const id = p => `${p}${++uid}`;
  const hash = s => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9 >>> 0) / 4294967296);
  const svg = (vb, body, cls = "") => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;
  const ell = (cx, cy, rx, ry, fill, extra = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
  const circ = (cx, cy, r, fill, extra = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
  const path = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
  const stroke = (d, color, w = 3, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  // Передняя «лента» цилиндра между y1 и y2
  const band = (cx, rx, ry, y1, y2, fill) => path(`M${cx - rx} ${y1}A${rx} ${ry} 0 0 0 ${cx + rx} ${y1}V${y2}A${rx} ${ry} 0 0 1 ${cx - rx} ${y2}Z`, fill);

  const shadow = (rx = 80, cy = 124) => ell(100, cy, rx, 11, "#000", 'opacity=".13"');
  const plate = () => shadow() + ell(100, 113, 88, 25, C.plateRim) + ell(100, 110, 88, 25, C.plate) + ell(100, 111, 64, 17, C.plateIn);
  const board = () => shadow(84) + path("M14 104 L36 86 H186 L166 104 Z", C.wood) + path("M14 104 H166 V112 H14 Z", C.woodDark) + path("M166 104 L186 86 V94 L166 112 Z", C.woodDark);

  /* ---------- Цвет начинки по составу ---------- */
  const FLAVORS = [
    [/вишн/, C.cherry], [/клубн|малин|ягод|смородин/, C.berry], [/тыкв/, C.pumpkin], [/абрикос/, C.apricot],
    [/банан/, C.banana], [/яблок|шарлотк/, C.apple], [/груш/, C.pear], [/слив/, C.plum], [/мак/, C.poppy],
    [/шокол|какао|праг|муравей|картошк|малыш/, C.choco], [/мёд|мед[ао]в|рыжик|пряник/, C.honey],
    [/повидл|варень|джем/, C.berry], [/творо|сырок|сырк/, C.cream], [/изюм/, C.raisin],
  ];
  const VEG = [
    [/помидор|томат|аджик|кобра|хреновин/, C.tomato], [/огур/, C.cucumber], [/синеньк|синие|баклаж|синих/, C.eggplant],
    [/кабач/, C.zucchini], [/капуст/, C.cabbage], [/свёкл|свекл|бурак|буряк/, C.beet], [/морков/, C.carrot],
    [/перец|перц/, C.pepper], [/груш/, C.pear], [/абрикос/, C.apricot], [/слив/, C.plum], [/фасол/, "#B5543C"], [/горчиц/, "#D9A520"],
  ];
  const pick = (text, table, fallback) => { for (const [re, c] of table) if (re.test(text)) return c; return fallback; };

  /* ---------- Тип блюда ---------- */
  const TYPES = [
    [/пицц/, "pizza"], [/паск|пасх|кулич/, "paska"], [/солянк/, "casserole"],
    [/безе|зефир|снежк/, "meringue"], [/пирожн|эклер|корзиноч|лебед/, "pastry"], [/селёдочн|селедочн/, "sauce"],
    [/рулет|рулеты/, "roll"], [/наполеон|торт|бисквит|сметанник|муравейник|рыжик/, "cake"],
    [/пирожк|чебурек|беляш/, "pirozhki"], [/шарлотк|пирог|утопленник|бурма/, "pie"],
    [/блин|оладь|оладуш|драник/, "pancakes"], [/пончик/, "donuts"], [/бублик/, "bagels"],
    [/рогалик/, "crescents"], [/булочк|плетёнк|плетенк|пироги/, "buns"],
    [/хворост|вергун/, "twists"], [/кекс/, "loaf"],
    [/печень|коржик|пряник|вафел|орешк|грибочк|сигарет|цыбулячк|сухарик|шарики|семенул/, "cookies"],
    [/вареник|пельмен/, "dumplings"], [/запеканк/, "casserole"],
    [/суфле|желе/, "glass"], [/петушк|леденц/, "lollipop"],
    [/трюфел|конфет|колбаск|шоколад|халв|батончик/, "candies"],
    [/суп|капустняк/, "soup"], [/салат/, "salad"], [/шашлык/, "skewer"],
    [/котлет/, "patties"], [/рыб|сельд|селёд|сёмг/, "fish"],
    [/квас|вино|ликёр|ликер|коньяк|водк|брага|напит|настойк/, "bottle"],
    [/крем/, "creamBowl"], [/майонез|соус|горчиц|паст|масло|приправ/, "sauce"],
    [/бутерброд|гренк/, "toast"], [/помидор.*(фарш|шуб|тюльпан)|тюльпан/, "tomatoes"],
    [/украшен/, "flower"], [/сгущ|варень|аджик|икр|хреновин|огурц|помидор|капуст|синие|синеньк|кабачк|груш|фасол/, "jar"],
    [/голубц|рагу|плов|картоф|вулкан|овощ|язык|окорочк|морков/, "stew"],
  ];
  const BY_CAT = {
    "Выпечка": "cookies", "Торты": "cake", "Пироги": "pie", "Завтраки": "pancakes", "Горячее": "stew", "Супы": "soup",
    "Салаты": "salad", "Закуски": "toast", "Заготовки": "jar", "Десерты": "glass", "Конфеты": "candies", "Кремы": "creamBowl",
    "Торты без выпечки": "cake", "Соусы": "sauce", "Тесто": "dumplings", "Гарниры": "stew", "Рыба": "fish", "Напитки": "bottle",
    "Украшения": "flower", "Справочное": "notebook", "Народные средства": "bottle", "Разное": "notebook",
  };
  function dishType(r) {
    const t = r.title.toLowerCase();
    if (r.cat === "Справочное" || r.cat === "Разное") return "notebook";
    if (r.cat === "Закуски" && /баклаж|синеньк|синие/.test(t)) return "eggplant";
    if (r.cat === "Закуски" && /рулет/.test(t)) return "roll";
    for (const [re, type] of TYPES) if (re.test(t)) return type;
    return BY_CAT[r.cat] || "notebook";
  }

  /* ---------- Рисунки блюд (viewBox 0 0 200 140) ---------- */
  const D = {};

  D.cake = (r, t) => {
    const thin = /наполеон|мед|рыжик|муравей/.test(t.text);
    const sponge = t.flavor === C.choco ? C.cocoa : /мед|рыжик/.test(t.text) ? C.honey : C.dough;
    const creamC = t.flavor === C.choco ? "#7A4A30" : C.cream;
    let s = plate(), y = 56, n = thin ? 7 : 3, h = thin ? 6 : 14;
    for (let i = 0; i < n; i++) {
      s += band(100, 58, 16, y, y + h, sponge);
      y += h;
      if (i < n - 1) { s += band(100, 58, 16, y, y + (thin ? 2.5 : 4), creamC); y += thin ? 2.5 : 4; }
    }
    s += band(100, 58, 16, 56, 59, "rgba(255,255,255,.25)");
    const top = /наполеон/.test(t.text) ? C.dough : t.flavor === C.choco ? C.choco : C.cream;
    s += ell(100, 56, 58, 16, top);
    if (/наполеон|муравей/.test(t.text)) {
      const rnd = rng(hash(r.id));
      for (let i = 0; i < 40; i++) s += circ(56 + rnd() * 88, 47 + rnd() * 18, 1.6 + rnd() * 1.4, /муравей/.test(t.text) ? C.poppy : C.crust, 'opacity=".8"');
    } else {
      const dec = t.flavor && t.flavor !== C.choco && t.flavor !== C.cream ? t.flavor : C.berry;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        s += ell(100 + Math.cos(a) * 42, 56 + Math.sin(a) * 10, 6, 3, C.white) + circ(100 + Math.cos(a) * 42, 53 + Math.sin(a) * 10, 3.4, dec);
      }
      if (t.flavor === C.choco) s += stroke("M66 58 q8 6 16 0 t16 0 t16 0 t16 0", C.cream, 2.4, 'opacity=".7"');
    }
    return s;
  };

  D.pie = (r, t) => {
    const fill = t.flavor || C.apple, k = id("pc");
    let s = plate() + band(100, 66, 19, 82, 98, C.crust) + ell(100, 82, 66, 19, C.crustDark) + ell(100, 82, 60, 16, fill);
    s += `<clipPath id="${k}"><ellipse cx="100" cy="82" rx="60" ry="16"/></clipPath><g clip-path="url(#${k})">`;
    if (/шарлотк|утопленник|тёрт|терт/.test(t.text)) {
      s += ell(100, 82, 60, 16, C.bake);
      const rnd = rng(hash(r.id));
      for (let i = 0; i < 14; i++) s += circ(46 + rnd() * 108, 70 + rnd() * 24, 2 + rnd() * 2, C.crust, 'opacity=".7"');
    } else {
      for (let i = -4; i <= 4; i++) s += stroke(`M${100 + i * 16 - 20} 62 l40 40`, C.bake, 6) + stroke(`M${100 + i * 16 + 20} 62 l-40 40`, C.bake, 6);
    }
    s += `</g>` + `<ellipse cx="100" cy="82" rx="62" ry="17" fill="none" stroke="${C.bake}" stroke-width="5"/>`;
    return s;
  };

  D.pirozhki = (r, t) => {
    let s = plate();
    const one = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})">${ell(0, 4, 30, 14, C.crustDark)}${ell(0, 0, 30, 15, C.crust)}${ell(-6, -5, 16, 5, "#fff", 'opacity=".25"')}${stroke("M-24 1 q6 -4 12 0 t12 0 t12 0 t12 0", C.crustDark, 2, 'opacity=".6"')}</g>`;
    if (/чебурек/.test(t.text)) {
      s += path("M44 104 A56 40 0 0 1 156 104 Z", C.bake) + stroke("M48 104 H152", C.crustDark, 3) + stroke("M60 80 q20 -16 40 -14", "#fff", 3, 'opacity=".3"');
      for (let x = 52; x < 150; x += 8) s += circ(x, 103, 2, C.crustDark, 'opacity=".5"');
      return s;
    }
    return s + one(70, 96, -8) + one(130, 96, 8) + one(100, 82, 0);
  };

  D.cookies = (r, t) => {
    const rnd = rng(hash(r.id));
    const dough = t.flavor === C.choco ? C.cocoa : /пряник/.test(t.text) ? C.honey : /сыр/.test(t.text) ? C.cheese : C.bake;
    const dot = t.flavor && ![C.choco, C.cream].includes(t.flavor) ? t.flavor : /орех|грибоч/.test(t.text) ? C.crustDark : C.choco;
    let s = plate();
    const spots = [[66, 100], [100, 104], [134, 100], [80, 84], [120, 84]];
    for (const [x, y] of spots) {
      s += ell(x, y + 3, 19, 8, C.crustDark) + ell(x, y, 19, 8, dough);
      if (/сигарет|вафел/.test(t.text)) s += stroke(`M${x - 14} ${y} h28`, C.crust, 2) + stroke(`M${x - 10} ${y - 4} h20 M${x - 10} ${y + 4} h20`, C.crust, 1.5);
      else for (let i = 0; i < 3; i++) s += circ(x - 9 + rnd() * 18, y - 3 + rnd() * 6, 1.8, dot);
    }
    return s;
  };

  D.loaf = (r, t) => {
    const rnd = rng(hash(r.id));
    let s = plate();
    s += path("M52 106 L58 70 Q100 58 142 70 L148 106 Z", C.crust);
    s += path("M58 70 Q60 40 100 40 Q140 40 142 70 Q100 58 58 70 Z", C.bake);
    s += stroke("M80 56 Q100 46 120 56", C.crustDark, 3);
    for (let i = 0; i < 9; i++) s += ell(60 + rnd() * 80, 76 + rnd() * 26, 2.6, 2, t.flavor === C.cream ? C.raisin : (t.flavor || C.raisin));
    for (let i = 0; i < 30; i++) s += circ(64 + rnd() * 72, 44 + rnd() * 16, 1, C.white, 'opacity=".9"');
    return s;
  };

  D.paska = (r, t) => {
    const rnd = rng(hash(r.id));
    if (/творожн/.test(t.text)) {
      let s = plate() + path("M64 106 L76 46 H124 L136 106 Z", C.cream) + path("M124 46 L136 106 H120 L112 46 Z", C.creamShade);
      s += stroke("M86 64 V88 M78 76 H94", C.berry, 4) + stroke("M108 70 l8 10 l-8 10", C.raisin, 3);
      return s;
    }
    let s = plate() + band(100, 34, 10, 52, 104, C.crust) + band(100, 34, 10, 52, 58, "rgba(0,0,0,.08)");
    s += path("M66 52 A34 10 0 0 1 134 52 Q134 40 100 30 Q66 40 66 52 Z", C.white);
    s += path("M68 54 q4 10 8 0 q4 14 9 0 q5 8 10 0 q5 12 10 0 q5 8 10 0 q4 10 9 0 q4 6 8 -2 A34 10 0 0 1 68 54 Z", C.white);
    const cols = [C.berry, C.apricot, C.apple, "#5AA9E6", C.banana];
    for (let i = 0; i < 18; i++) s += `<rect x="${76 + rnd() * 48}" y="${34 + rnd() * 20}" width="3.4" height="1.6" rx=".8" fill="${cols[i % 5]}" transform="rotate(${rnd() * 180} ${100} ${44})"/>`;
    return s;
  };

  D.buns = (r, t) => {
    let s = plate();
    const bun = (x, y, w) => ell(x, y + 6, w, w * .42, C.crustDark) + path(`M${x - w} ${y + 6} A${w} ${w * .9} 0 0 1 ${x + w} ${y + 6} Z`, C.crust) + ell(x - w * .3, y - w * .35, w * .35, w * .16, "#fff", 'opacity=".28"');
    if (/плетёнк|плетенк/.test(t.text)) {
      s += path("M48 104 Q100 54 152 104 Z", C.crust);
      for (let i = 0; i < 5; i++) s += ell(64 + i * 18, 92 - Math.sin(i / 4 * Math.PI) * 14, 13, 8, C.bake, `transform="rotate(${i % 2 ? 25 : -25} ${64 + i * 18} ${92 - Math.sin(i / 4 * Math.PI) * 14})"`);
      return s;
    }
    return s + bun(72, 94, 22) + bun(128, 94, 22) + bun(100, 80, 24);
  };

  D.bagels = () => {
    let s = plate();
    const b = (x, y) => ell(x, y + 3, 26, 12, C.crustDark) + ell(x, y, 26, 12, C.crust) + ell(x, y - 1, 9, 4, C.plateIn) + ell(x - 8, y - 6, 9, 2.5, "#fff", 'opacity=".3"');
    return s + b(72, 100) + b(128, 100) + b(100, 84);
  };

  D.crescents = (r, t) => {
    let s = plate();
    const c = (x, y, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -1 : 1} 1)">${path("M-30 4 Q-20 -22 10 -16 Q28 -10 30 6 Q14 -4 0 -2 Q-16 0 -30 4 Z", C.crust)}${stroke("M-14 -10 l4 10 M0 -14 l2 12 M14 -12 l-1 10", C.crustDark, 2)}</g>`;
    return s + c(74, 102, false) + c(126, 100, true) + c(100, 84, false);
  };

  D.pancakes = (r, t) => {
    let s = plate();
    const col = /морков/.test(t.text) ? C.carrot : /драник/.test(t.text) ? C.potato : C.bake;
    if (/оладь|оладуш|драник/.test(t.text)) {
      const sp = [[70, 102], [104, 106], [136, 100], [86, 88], [120, 86]];
      for (const [x, y] of sp) s += ell(x, y + 3, 18, 7, C.crust) + ell(x, y, 18, 7, col) + ell(x - 4, y - 2, 7, 2, "#fff", 'opacity=".3"');
      return s + ell(100, 70, 12, 5, C.white) + ell(100, 68, 8, 3, C.cream);
    }
    for (let i = 0; i < 6; i++) { const y = 104 - i * 6; s += ell(100 + (i % 2 ? 2 : -2), y + 2, 56, 15, C.crust) + ell(100 + (i % 2 ? 2 : -2), y, 56, 15, col); }
    s += ell(100, 74, 56, 15, C.bake);
    const top = t.flavor && t.flavor !== C.cream ? t.flavor : C.honey;
    s += path("M70 72 Q86 62 100 70 Q114 78 132 70 Q120 84 100 80 Q82 82 70 72 Z", top, 'opacity=".85"');
    if (/творог|клубник/.test(t.text)) s += circ(112, 66, 5, C.berry) + circ(94, 64, 4.5, C.berry);
    else s += `<rect x="92" y="62" width="14" height="9" rx="2" fill="#FFE59A"/>`;
    return s;
  };

  D.donuts = () => {
    let s = plate();
    const d = (x, y) => {
      let g = ell(x, y + 3, 24, 11, C.crustDark) + ell(x, y, 24, 11, C.crust) + ell(x, y - 1, 7, 3, C.plateIn);
      for (let i = 0; i < 14; i++) { const a = i * 2.4; g += circ(x + Math.cos(a) * 16, y - 1 + Math.sin(a) * 6, 1.2, C.white); }
      return g;
    };
    return s + d(72, 100) + d(128, 100) + d(100, 84);
  };

  D.twists = (r) => {
    const rnd = rng(hash(r.id));
    let s = plate();
    for (let i = 0; i < 6; i++) {
      const x = 50 + i * 18, y = 86 + (i % 2) * 12;
      s += path(`M${x} ${y} q10 -10 20 0 q10 10 20 0 l-4 8 q-10 10 -20 0 q-10 -10 -16 0 Z`, C.bake, `transform="rotate(${-20 + rnd() * 40} ${x + 20} ${y})"`);
    }
    for (let i = 0; i < 50; i++) s += circ(50 + rnd() * 100, 78 + rnd() * 30, .9, C.white);
    return s;
  };

  D.roll = (r, t) => {
    const sponge = t.flavor === C.choco ? C.cocoa : C.dough;
    const fill = /лаваш|краб|сыр|пикант/.test(t.text) ? "#F28B82" : t.flavor && t.flavor !== C.cream ? t.flavor : C.cream;
    const outer = /яичн|лаваш|сыр/.test(t.text) ? C.egg : sponge;
    let s = plate();
    s += path("M40 66 H116 A16 24 0 0 1 116 114 H40 A16 24 0 0 1 40 66 Z", outer);
    s += ell(40, 90, 16, 24, C.crust, 'opacity=".25"');
    s += `<g transform="translate(140 90)">${ell(0, 0, 28, 28, outer)}${stroke("M0 0 a4 4 0 0 1 8 0 a8 8 0 0 1 -16 0 a12 12 0 0 1 24 0 a16 16 0 0 1 -32 0 a20 20 0 0 1 40 0", fill, 3.4)}</g>`;
    for (let i = 0; i < 20; i++) s += circ(48 + (i * 37) % 70, 72 + (i * 13) % 36, 1, C.white, 'opacity=".8"');
    return s;
  };

  D.dumplings = () => {
    let s = plate();
    const v = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})">${path("M-24 6 A24 20 0 0 1 24 6 Z", "#F6EBD6")}${stroke("M-22 2 q2 -4 4 0 q2 -6 4 -2 q2 -6 4 -2 q2 -6 4 -2 q2 -6 4 -2 q2 -6 4 -2 q2 -4 4 0 q2 -4 4 2", "#E3D2B2", 2)}${ell(-6, -6, 8, 3, "#fff", 'opacity=".5"')}</g>`;
    return s + v(70, 100, -6) + v(128, 102, 8) + v(98, 88, 0) + v(78, 80, -12) + ell(126, 80, 12, 6, C.white) + ell(126, 78, 7, 3, C.cream);
  };

  D.casserole = (r, t) => {
    const body = /баклаж|солянк/.test(t.text) ? "#C98E5A" : /пельмен/.test(t.text) ? "#EED9AE" : C.cream;
    let s = plate();
    s += path("M60 70 L140 70 L154 86 L74 86 Z", C.bake) + path("M74 86 L154 86 V108 H74 Z", body) + path("M60 70 L74 86 V108 L60 92 Z", C.creamShade);
    s += stroke("M74 92 H154", C.crust, 2, 'opacity=".4"') + stroke("M74 100 H154", C.crust, 2, 'opacity=".25"');
    if (t.flavor === C.apple) for (let i = 0; i < 4; i++) s += ell(84 + i * 18, 77, 7, 3, C.apple, 'opacity=".9"');
    return s;
  };

  D.glass = (r, t) => {
    const a = t.flavor === C.choco ? C.choco : t.flavor || C.berry, b = C.cream;
    let s = shadow(44, 126);
    s += path("M70 34 H130 L124 108 Q100 118 76 108 Z", C.glass, 'opacity=".75"');
    const layers = /двухцвет|шокол/.test(t.text) ? [b, C.cocoa, b, C.cocoa] : [a, b, a];
    let y = 104;
    const k = id("gl");
    s += `<clipPath id="${k}"><path d="M70 34 H130 L124 108 Q100 118 76 108 Z"/></clipPath><g clip-path="url(#${k})">`;
    for (const c of layers) { s += `<rect x="60" y="${y - 16}" width="80" height="17" fill="${c}"/>`; y -= 16; }
    s += `</g>` + ell(100, y + 1, 26, 5, layers[layers.length - 1]) + path(`M86 ${y} q14 -18 28 0 q-6 -4 -14 2 q-8 -6 -14 -2 Z`, C.white);
    s += circ(102, y - 12, 4, C.berry) + stroke("M70 34 L76 108 M130 34 L124 108", C.glassEdge, 2) + stroke("M78 42 L82 96", "#fff", 3, 'opacity=".6"');
    return s;
  };

  D.meringue = (r, t) => {
    const col = /зефир/.test(t.text) ? "#F9D3DC" : C.white;
    let s = plate();
    const m = (x, y, w) => path(`M${x - w} ${y} Q${x - w} ${y - w * .9} ${x} ${y - w * 1.6} Q${x + w * .2} ${y - w * .9} ${x + w} ${y} Z`, col) + stroke(`M${x - w * .6} ${y - 3} Q${x} ${y - w * .8} ${x + w * .2} ${y - w * 1.3}`, C.creamShade, 2);
    return s + m(72, 104, 18) + m(128, 104, 18) + m(100, 92, 20);
  };

  D.pastry = (r, t) => {
    let s = plate();
    if (/корзиноч/.test(t.text)) {
      for (const x of [72, 128]) s += path(`M${x - 24} 90 L${x - 18} 106 H${x + 18} L${x + 24} 90 Z`, C.bake) + ell(x, 90, 24, 7, C.crust) + path(`M${x - 18} 90 q4 -16 18 -18 q14 2 18 18 Z`, C.cream) + circ(x, 70, 5, C.berry);
      return s;
    }
    if (/лебед/.test(t.text)) {
      s += path("M60 104 Q60 82 100 82 Q140 82 140 104 Z", C.bake) + path("M66 92 Q100 70 134 92 Q100 100 66 92 Z", C.cream);
      s += stroke("M84 86 Q70 60 84 52 Q96 48 92 60", C.crust, 5) + path("M92 58 l8 2 l-8 3 Z", C.carrot);
      return s;
    }
    if (/картошк/.test(t.text)) {
      for (const [x, y] of [[72, 98], [128, 98], [100, 84]]) s += ell(x, y, 24, 13, C.cocoa) + ell(x - 6, y - 5, 9, 3, "#fff", 'opacity=".15"') + circ(x - 8, y - 6, 3.5, C.cream) + circ(x + 8, y - 6, 3.5, C.cream);
      return s;
    }
    for (const y of [100, 82]) s += path(`M50 ${y} q0 -12 14 -12 h72 q14 0 14 12 q0 10 -14 10 h-72 q-14 0 -14 -10 Z`, C.bake) + path(`M54 ${y - 6} q2 -6 12 -6 h68 q10 0 12 6 q-4 4 -12 4 h-68 q-8 0 -12 -4 Z`, C.choco);
    return s;
  };

  D.candies = (r, t) => {
    let s = plate();
    if (/колбаск/.test(t.text)) {
      s += path("M42 92 H150 A12 18 0 0 1 150 128 H42 A12 18 0 0 1 42 92 Z", C.choco, 'transform="translate(0 -18)"');
      s += `<g transform="translate(150 92)">${ell(0, 0, 12, 18, "#7A4A30")}</g>`;
      for (let i = 0; i < 16; i++) s += `<rect x="${50 + (i * 23) % 90}" y="${80 + (i * 7) % 20}" width="6" height="4" rx="1" fill="#E8C68A" transform="rotate(${i * 30} ${53 + (i * 23) % 90} ${82 + (i * 7) % 20})"/>`;
      return s;
    }
    const balls = [[70, 100], [100, 104], [130, 100], [85, 86], [115, 86]];
    for (const [x, y] of balls) s += circ(x, y, 13, /халв/.test(t.text) ? "#D9B98A" : C.cocoa) + circ(x - 4, y - 5, 4, "#fff", 'opacity=".18"');
    s += `<g transform="translate(138 74) rotate(-18)">${path("M-14 -8 H14 V8 H-14 Z", C.berry)}${path("M-14 -8 L-24 -14 V14 L-14 8 Z", "#E0607E")}${path("M14 -8 L24 -14 V14 L14 8 Z", "#E0607E")}${stroke("M-14 0 H14", "#fff", 1.5, 'opacity=".6"')}</g>`;
    return s;
  };

  D.lollipop = () => {
    let s = shadow(40, 126);
    for (const [x, rot, c] of [[78, -12, C.amber], [122, 12, C.tomato]]) {
      s += `<g transform="rotate(${rot} ${x} 120)">${stroke(`M${x} 120 V70`, "#EDE6DA", 4)}${path(`M${x - 22} 60 q2 -26 22 -30 q12 0 14 10 l10 -4 l-4 12 q4 14 -10 20 q-18 10 -32 -8 Z`, c, 'opacity=".9"')}${circ(x + 4, 42, 2.4, C.ink)}${ell(x - 8, 50, 6, 3, "#fff", 'opacity=".4"')}</g>`;
    }
    return s;
  };

  D.soup = (r, t) => {
    const col = /томат/.test(t.text) ? C.tomato : /капуст/.test(t.text) ? "#E9B35A" : "#E8C27A";
    let s = shadow(70, 126) + path("M36 76 A64 44 0 0 0 164 76 Z", "#3C6E9E") + path("M36 76 A64 44 0 0 0 164 76 Z", "#fff", 'opacity=".1"');
    s += ell(100, 76, 64, 18, "#2E5880") + ell(100, 77, 58, 15, col);
    const rnd = rng(hash(r.id));
    for (let i = 0; i < 10; i++) s += circ(56 + rnd() * 88, 70 + rnd() * 12, 2.2 + rnd() * 2, i % 3 ? C.herb : C.carrot);
    s += stroke("M84 56 q-6 -8 0 -16 t0 -16", "#fff", 3, 'opacity=".5"') + stroke("M110 54 q-6 -8 0 -16 t0 -16", "#fff", 3, 'opacity=".4"');
    return s;
  };

  D.salad = (r, t) => {
    const rnd = rng(hash(r.id));
    const pal = [C.tomato, C.cucumber, C.egg, C.cabbage, C.carrot, C.beet, "#F28B82", C.herb];
    let s = shadow(70, 126) + path("M38 74 A62 40 0 0 0 162 74 Z", "#E5EEF2") + ell(100, 74, 62, 18, "#CFDDE4") + ell(100, 72, 56, 14, "#EAF2D9");
    for (let i = 0; i < 26; i++) {
      const x = 56 + rnd() * 88, y = 62 + rnd() * 16, c = pal[(hash(r.id + i) >>> 3) % pal.length];
      s += `<rect x="${x}" y="${y}" width="${6 + rnd() * 6}" height="${5 + rnd() * 4}" rx="2" fill="${c}" transform="rotate(${rnd() * 90} ${x} ${y})"/>`;
    }
    return s + path("M84 62 q6 -14 16 -10 q-4 8 -16 10 Z", C.herb);
  };

  D.skewer = () => {
    let s = plate() + stroke("M34 112 L170 62", "#D8C3A0", 4);
    const cols = [C.meat, C.onion, C.meatDark, C.pepper, C.meat, C.onion, C.meatDark];
    cols.forEach((c, i) => { const x = 50 + i * 17, y = 106 - i * 6.2; s += `<rect x="${x - 9}" y="${y - 10}" width="18" height="20" rx="5" fill="${c}" transform="rotate(-20 ${x} ${y})"/>`; });
    return s + path("M130 104 q10 -10 22 -4 q-8 10 -22 4 Z", C.herb);
  };

  D.patties = (r, t) => {
    const col = /рыб/.test(t.text) ? "#C98E5A" : /орех|геркул/.test(t.text) ? "#B9874F" : C.meat;
    let s = plate();
    for (const [x, y] of [[72, 98], [128, 98], [100, 84]]) s += ell(x, y + 4, 24, 11, C.meatDark) + ell(x, y, 24, 11, col) + stroke(`M${x - 12} ${y - 2} l8 -4 M${x - 2} ${y + 2} l10 -5 M${x + 6} ${y + 4} l8 -4`, C.meatDark, 2, 'opacity=".6"');
    return s + path("M136 78 q10 -12 22 -6 q-8 12 -22 6 Z", C.herb) + circ(64, 80, 6, C.tomato);
  };

  D.fish = (r, t) => {
    let s = plate();
    if (/котлет|драник|суфле/.test(t.text)) return D.patties(r, t);
    s += path("M46 96 Q86 66 132 92 L156 76 L152 100 L158 120 L132 104 Q86 126 46 96 Z", /сельд|посол/.test(t.text) ? "#8FA3B3" : "#E2A36A");
    s += circ(62, 92, 3, C.ink) + stroke("M78 86 q4 10 0 20 M96 84 q4 12 0 24", "#fff", 2, 'opacity=".5"');
    s += circ(140, 70, 12, C.banana) + circ(140, 70, 9, "#FFF3B0") + stroke("M140 61 V79 M131 70 H149", C.banana, 1.5);
    if (/мандарин/.test(t.text)) s += circ(70, 74, 9, C.apricot);
    return s;
  };

  D.stew = (r, t) => {
    const rnd = rng(hash(r.id));
    let s = plate();
    const base = /плов/.test(t.text) ? "#F1E2B8" : /голубц|капуст/.test(t.text) ? C.cabbage : /морков/.test(t.text) ? C.carrot : C.potato;
    if (/вулкан/.test(t.text)) {
      s += path("M54 106 Q70 50 100 44 Q130 50 146 106 Z", C.potato) + path("M84 52 Q100 40 116 52 Q110 70 100 62 Q92 72 84 52 Z", C.tomato) + stroke("M70 80 q10 6 20 0 t20 0 t20 0", C.white, 3, 'opacity=".8"');
      return s;
    }
    for (let i = 0; i < 22; i++) {
      const x = 56 + rnd() * 88, y = 86 + rnd() * 20;
      s += `<rect x="${x}" y="${y}" width="11" height="9" rx="3" fill="${i % 4 === 0 ? C.meat : i % 7 === 0 ? C.pepper : base}" transform="rotate(${rnd() * 60} ${x} ${y})"/>`;
    }
    if (/кукуруз|горош|плов/.test(t.text)) for (let i = 0; i < 10; i++) s += circ(60 + rnd() * 80, 90 + rnd() * 16, 2.6, i % 2 ? C.banana : C.herb);
    return s + path("M120 82 q8 -10 18 -6 q-6 10 -18 6 Z", C.herb) + path("M70 84 q-2 -10 8 -12 q2 8 -8 12 Z", C.herb);
  };

  D.jar = (r, t) => {
    const fill = pick(t.text, VEG, t.flavor || C.tomato);
    const rnd = rng(hash(r.id));
    const k = id("jr");
    let s = shadow(44, 126);
    const body = "M66 40 H134 Q142 40 142 50 V112 Q142 122 132 122 H68 Q58 122 58 112 V50 Q58 40 66 40 Z";
    s += path(body, C.glass, 'opacity=".9"');
    s += `<clipPath id="${k}"><path d="${body}"/></clipPath><g clip-path="url(#${k})"><rect x="50" y="52" width="100" height="80" fill="${fill}"/>`;
    const piece = /огур/.test(t.text) ? (x, y) => ell(x, y, 7, 16, "#3E7E3A") : /помидор/.test(t.text) ? (x, y) => circ(x, y, 12, "#C9372B") : (x, y) => circ(x, y, 4, "#fff", 'opacity=".18"');
    for (let i = 0; i < 9; i++) s += piece(66 + rnd() * 68, 64 + rnd() * 52);
    if (/помидор|огур|капуст/.test(t.text)) s += path("M80 70 q4 -10 10 -4 q-4 6 -10 4 Z M112 96 q6 -8 10 -2 q-6 6 -10 2 Z", C.herb);
    s += `</g>` + stroke("M70 50 V112", "#fff", 4, 'opacity=".45"');
    s += `<rect x="62" y="28" width="76" height="14" rx="4" fill="${C.metal}"/>` + `<rect x="62" y="38" width="76" height="4" fill="${C.metalDark}"/>`;
    s += path("M60 30 Q100 14 140 30 L138 40 Q100 30 62 40 Z", /варень|груш|абрикос|сгущ/.test(t.text) ? "#E25B5B" : "#F2EDE4", 'opacity=".95"');
    if (/варень|груш|абрикос/.test(t.text)) for (let x = 68; x < 136; x += 12) s += circ(x, 31 + Math.abs(100 - x) / 12, 2, "#fff");
    s += stroke("M64 40 Q100 46 136 40", C.metalDark, 2);
    return s;
  };

  D.bottle = (r, t) => {
    const liq = /вишн|ягод|шиповн/.test(t.text) ? C.cherry : /квас|хлеб|брага|кофе|44|коньяк/.test(t.text) ? "#7A4A22" : /хрен|водк|спирт|чеснок/.test(t.text) ? "#EEF3E8" : C.amber;
    let s = shadow(60, 126);
    const k = id("bt");
    const b = "M78 30 H92 V50 Q110 58 110 76 V116 Q110 122 104 122 H66 Q60 122 60 116 V76 Q60 58 78 50 Z";
    s += path(b, C.glass, 'opacity=".9"') + `<clipPath id="${k}"><path d="${b}"/></clipPath><g clip-path="url(#${k})"><rect x="54" y="70" width="64" height="60" fill="${liq}" opacity=".9"/></g>`;
    s += `<rect x="76" y="20" width="18" height="12" rx="3" fill="${C.wood}"/>` + stroke("M66 80 V112", "#fff", 3, 'opacity=".5"');
    s += `<rect x="64" y="88" width="42" height="18" rx="2" fill="#FFF8EC"/>` + stroke("M70 97 H100", C.ink, 1.5, 'opacity=".4"');
    s += path("M124 84 H156 L150 120 H130 Z", C.glass, 'opacity=".9"') + path("M126 96 H154 L150 120 H130 Z", liq, 'opacity=".9"') + stroke("M124 84 L130 120 M156 84 L150 120", C.glassEdge, 1.5);
    if (/вишн|ягод/.test(t.text)) s += circ(150, 80, 5, C.cherry) + stroke("M150 75 q2 -8 8 -10", C.herb, 1.5);
    return s;
  };

  D.creamBowl = (r, t) => {
    let s = shadow(60, 126) + path("M46 76 A54 40 0 0 0 154 76 Z", "#E9EEF1") + ell(100, 76, 54, 15, "#D5DEE3") + ell(100, 76, 48, 12, C.cream);
    s += path("M74 74 Q80 50 100 42 Q120 50 126 74 Q112 62 100 66 Q88 62 74 74 Z", C.cream) + stroke("M84 66 Q100 52 116 66", C.creamShade, 2.5);
    s += stroke("M130 70 L160 34", C.metalDark, 4) + ell(162, 30, 6, 10, C.metal, 'transform="rotate(40 162 30)"');
    return s;
  };

  D.sauce = (r, t) => {
    const col = /майонез|сметан|масло|паста|творож/.test(t.text) ? (/сельд|селёд/.test(t.text) ? "#F1D9C8" : C.cream) : /горчиц/.test(t.text) ? "#D9A520" : /яблок|хрен/.test(t.text) ? "#EEE3C2" : C.sauce;
    let s = shadow(56, 126) + path("M52 78 A48 34 0 0 0 148 78 Z", "#F1EEE9") + ell(100, 78, 48, 13, "#DED8CF") + ell(100, 78, 42, 10, col);
    s += stroke("M84 76 q16 -8 32 0", "#fff", 2.5, 'opacity=".5"');
    s += stroke("M120 78 L162 46", C.wood, 5) + ell(116, 80, 10, 5, C.wood);
    if (/сельд|селёд/.test(t.text)) s += path("M54 108 h40 l-6 10 h-30 Z", "#F6F1E8") ;
    return s;
  };

  D.toast = (r, t) => {
    const rnd = rng(hash(r.id));
    let s = plate();
    const sl = (x, y, rot) => {
      let g = `<g transform="translate(${x} ${y}) rotate(${rot})">${path("M-26 14 V-6 Q-30 -20 -16 -22 Q0 -30 16 -22 Q30 -20 26 -6 V14 Z", C.crust)}${path("M-22 10 V-5 Q-25 -16 -14 -18 Q0 -25 14 -18 Q25 -16 22 -5 V10 Z", "#F6D7A0")}`;
      g += path("M-20 8 V-4 Q-20 -14 0 -16 Q20 -14 20 -4 V8 Z", /сыр|улёт|улет/.test(t.text) ? C.cheese : C.cream, 'opacity=".95"');
      for (let i = 0; i < 4; i++) g += circ(-12 + rnd() * 24, -8 + rnd() * 14, 3, i % 2 ? C.tomato : C.herb);
      return g + "</g>";
    };
    return s + sl(76, 96, -8) + sl(126, 94, 8);
  };

  D.tomatoes = () => {
    let s = plate();
    for (const [x, y] of [[72, 98], [128, 98], [100, 82]]) s += circ(x, y, 18, C.tomato) + ell(x, y - 8, 14, 6, C.cream) + path(`M${x - 4} ${y - 18} l4 -6 l4 6 Z`, C.herb) + ell(x - 7, y + 2, 4, 6, "#fff", 'opacity=".2"');
    return s;
  };

  D.eggplant = () => {
    let s = plate();
    for (const [x, y, rot] of [[72, 98, -10], [128, 98, 10], [100, 84, 0]]) s += `<g transform="translate(${x} ${y}) rotate(${rot})">${ell(0, 0, 28, 10, C.eggplant)}${ell(0, -2, 24, 7, "#E7D7B8")}${stroke("M-18 -2 H18", C.carrot, 3)}${circ(-10, -4, 1.6, C.herb)}${circ(8, -5, 1.6, C.herb)}</g>`;
    return s;
  };

  D.pizza = () => {
    let s = plate() + ell(100, 92, 70, 20, C.crust) + ell(100, 90, 62, 17, C.sauce) + path("M48 90 Q60 76 80 80 Q96 72 112 80 Q132 74 150 88 Q140 102 118 100 Q96 106 74 100 Q54 100 48 90 Z", C.cheese);
    for (const [x, y] of [[70, 88], [100, 84], [130, 90], [86, 98], [116, 98]]) s += ell(x, y, 8, 4, "#C2412F") + circ(x + 10, y - 4, 2.4, C.herb);
    return s;
  };

  D.flower = () => {
    let s = plate();
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; s += ell(100 + Math.cos(a) * 18, 86 + Math.sin(a) * 7, 14, 6, C.white, `transform="rotate(${a * 57.3} ${100 + Math.cos(a) * 18} ${86 + Math.sin(a) * 7})"`); }
    s += circ(100, 86, 7, C.egg) + path("M44 100 q20 -16 40 -4 q-20 10 -40 4 Z", C.herb) + path("M156 100 q-20 -16 -40 -4 q20 10 40 4 Z", C.cucumber);
    return s + circ(66, 110, 8, C.beet) + circ(134, 110, 8, C.beet);
  };

  D.notebook = () => {
    let s = shadow(70, 124);
    s += path("M30 46 Q64 36 100 46 V118 Q64 108 30 118 Z", "#FFFDF7") + path("M100 46 Q136 36 170 46 V118 Q136 108 100 118 Z", "#FBF6EA");
    s += stroke("M100 46 V118", "#E3D9C6", 2);
    for (let i = 0; i < 6; i++) { s += stroke(`M40 ${60 + i * 9} Q64 ${54 + i * 9} 90 ${60 + i * 9}`, "#9BB3D4", 1.4, 'opacity=".7"'); s += stroke(`M110 ${60 + i * 9} Q134 ${54 + i * 9} 160 ${60 + i * 9}`, "#9BB3D4", 1.4, 'opacity=".7"'); }
    s += stroke("M44 60 q8 -4 14 0 t14 0", C.ink, 1.6, 'opacity=".6"') + stroke("M114 69 q10 -4 20 0", C.ink, 1.6, 'opacity=".6"');
    s += `<rect x="128" y="20" width="8" height="56" rx="2" fill="${C.berry}" transform="rotate(35 132 48)"/>`;
    return s;
  };

  /* ---------- Публичное API: картинка блюда ---------- */
  const cache = new Map();
  function dish(r) {
    if (cache.has(r.id)) return cache.get(r.id);
    const text = (r.title + " " + (r.ings || []).join(" ")).toLowerCase();
    const t = { text, flavor: pick(text, FLAVORS, null) };
    const type = dishType(r);
    const body = (D[type] || D.notebook)(r, t);
    const out = svg("0 0 200 140", body, "dish-svg");
    cache.set(r.id, out);
    return out;
  }

  /* ==========================================================
     Анимации действий для режима готовки (viewBox 0 0 160 120)
     ========================================================== */
  const bowl = (fill = C.cream) => ell(80, 106, 50, 8, "#000", 'opacity=".12"') + path("M30 70 A50 36 0 0 0 130 70 Z", "#7DA7C9") + ell(80, 70, 50, 13, "#5F8DB3") + ell(80, 71, 44, 10, fill);

  const A = {
    whisk: () => bowl("#FFF1D6") +
      `<g class="ax-foam">${circ(66, 68, 5, C.white)}${circ(80, 72, 6, C.white)}${circ(94, 67, 4, C.white)}</g>` +
      `<g class="ax-whisk">${stroke("M80 6 V30", C.wood, 6)}${stroke("M80 30 Q62 52 80 74 Q98 52 80 30 M80 30 Q70 54 80 74 Q90 54 80 30", C.metalDark, 2.4)}</g>`,
    mix: () => bowl("#F3CD8C") +
      stroke("M56 70 q24 -10 48 0 q-24 8 -48 0", "#D99545", 2, 'class="ax-swirl"') +
      `<g class="ax-spoon">${stroke("M80 70 L112 14", C.wood, 6)}${ell(78, 72, 9, 5, C.woodDark)}</g>`,
    knife: () => board() +
      `<g transform="translate(0 -6)">${path("M44 86 Q44 76 54 76 H112 Q120 76 120 86 Z", C.carrot)}${path("M112 76 l16 -6 l-4 10 l6 4 Z", C.herb)}</g>` +
      `<g class="ax-slices">${ell(32, 82, 4, 6, C.carrot)}${ell(22, 84, 4, 6, C.carrot)}</g>` +
      `<g class="ax-knife">${path("M30 20 H96 Q100 34 92 46 H30 Z", C.metal)}${path("M96 26 H130 Q136 26 136 32 V36 Q136 42 130 42 H96 Z", C.ink)}${stroke("M34 24 H90", "#fff", 2, 'opacity=".6"')}</g>`,
    grate: () => ell(80, 112, 46, 6, "#000", 'opacity=".12"') + ell(80, 106, 40, 8, "#E9E4DD") +
      `<g class="ax-shreds">${[60, 72, 84, 96].map((x, i) => stroke(`M${x} 74 l-2 8`, C.carrot, 3, `style="animation-delay:${i * .15}s"`)).join("")}</g>` +
      path("M58 104 L66 14 H94 L102 104 Z", C.metal) + Array.from({ length: 12 }, (_, i) => ell(70 + (i % 3) * 10, 30 + Math.floor(i / 3) * 16, 3, 2, C.metalDark)).join("") +
      `<rect x="72" y="4" width="16" height="12" rx="4" fill="${C.ink}"/>` +
      `<g class="ax-carrot">${path("M104 40 L132 28 Q140 30 138 38 L110 54 Z", C.carrot)}${path("M136 30 l10 -10 l-2 12 l10 0 Z", C.herb)}</g>`,
    fry: () => ell(80, 104, 56, 8, "#000", 'opacity=".12"') + stroke("M128 82 L156 70", C.ink, 7) +
      ell(76, 84, 54, 16, "#3A3A3F") + ell(76, 81, 48, 12, "#6B6B70") + ell(76, 82, 44, 10, "#D9B85A", 'opacity=".55"') +
      `<g class="ax-jiggle">${ell(62, 80, 12, 6, C.crust)}${ell(90, 80, 12, 6, C.bake)}</g>` +
      `<g class="ax-pop">${circ(48, 82, 2.4, "#FFF4C2")}${circ(104, 84, 2, "#FFF4C2")}${circ(76, 88, 2, "#FFF4C2")}</g>` +
      `<g class="ax-sizzle">${stroke("M50 60 q-4 -6 0 -12 t0 -12", "#B0B0B6", 2.2)}${stroke("M76 56 q-4 -6 0 -12 t0 -12", "#B0B0B6", 2.2)}${stroke("M102 60 q-4 -6 0 -12 t0 -12", "#B0B0B6", 2.2)}</g>`,
    boil: () => ell(80, 112, 54, 7, "#000", 'opacity=".12"') + path("M30 52 H130 V100 Q130 110 120 110 H40 Q30 110 30 100 Z", "#C45B4B") +
      `<rect x="22" y="56" width="12" height="6" rx="3" fill="${C.ink}"/><rect x="126" y="56" width="12" height="6" rx="3" fill="${C.ink}"/>` +
      ell(80, 52, 50, 10, "#A54637") + ell(80, 53, 45, 7, C.water) +
      `<g class="ax-bubbles">${[58, 72, 88, 102].map((x, i) => circ(x, 54, 3, "#fff", `style="animation-delay:${i * .3}s"`)).join("")}</g>` +
      `<g class="ax-steam">${[60, 80, 100].map((x, i) => stroke(`M${x} 38 q-6 -8 0 -16 t0 -16`, "#B9C2CC", 3, `style="animation-delay:${i * .4}s"`)).join("")}</g>`,
    oven: () => ell(80, 114, 54, 6, "#000", 'opacity=".12"') + `<rect x="24" y="14" width="112" height="98" rx="10" fill="#D9DCE0"/>` +
      `<rect x="24" y="14" width="112" height="18" rx="10" fill="#C3C7CD"/>` + [44, 60, 76].map(x => circ(x, 23, 4, C.ink)).join("") +
      `<rect x="36" y="40" width="88" height="60" rx="6" fill="#2D2D33"/>` +
      `<rect class="ax-glow" x="40" y="44" width="80" height="52" rx="4" fill="${C.fire}"/>` +
      path("M52 84 H108 L104 90 H56 Z", C.metalDark) + path("M58 84 Q58 66 80 64 Q102 66 102 84 Z", C.bake) +
      `<g class="ax-heat">${[60, 80, 100].map((x, i) => stroke(`M${x} 60 q-4 -5 0 -10`, C.fireHot, 2.2, `style="animation-delay:${i * .3}s"`)).join("")}</g>`,
    knead: () => board() + `<g class="ax-dough">${path("M50 86 Q50 56 80 54 Q110 56 110 86 Z", C.dough)}${ell(70, 66, 10, 4, "#fff", 'opacity=".35"')}</g>` +
      [36, 120, 130, 44].map((x, i) => circ(x, 80 + (i % 2) * 6, 1.6, C.white)).join(""),
    roll: () => board() + `<g class="ax-sheet">${ell(80, 86, 46, 9, C.dough)}</g>` +
      `<g class="ax-pin">${`<rect x="40" y="64" width="80" height="16" rx="8" fill="${C.wood}"/>`}${`<rect x="18" y="68" width="24" height="8" rx="4" fill="${C.woodDark}"/>`}${`<rect x="118" y="68" width="24" height="8" rx="4" fill="${C.woodDark}"/>`}${stroke("M46 68 H114", "#fff", 2, 'opacity=".35"')}</g>`,
    grinder: () => ell(80, 114, 46, 6, "#000", 'opacity=".12"') + path("M44 40 H96 V74 H44 Z", C.metal) + path("M56 18 H84 L80 40 H60 Z", C.metalDark) +
      path("M96 48 H122 V66 H96 Z", C.metal) + circ(126, 57, 9, C.metalDark) +
      `<g class="ax-crank">${stroke("M40 57 H18 V40", C.ink, 5)}${circ(18, 36, 6, C.wood)}</g>` +
      `<g class="ax-strands">${[118, 124, 130].map((x, i) => stroke(`M${x} 66 q2 10 -2 20 t2 20`, C.meat, 4, `style="animation-delay:${i * .2}s"`)).join("")}</g>` +
      ell(124, 108, 22, 5, "#E9E4DD"),
    jar: () => ell(80, 114, 40, 6, "#000", 'opacity=".12"') + path("M50 40 H110 Q118 40 118 48 V104 Q118 112 110 112 H50 Q42 112 42 104 V48 Q42 40 50 40 Z", C.glass) +
      `<rect x="44" y="56" width="72" height="54" rx="6" fill="${C.tomato}" opacity=".9"/>` + stroke("M52 50 V100", "#fff", 4, 'opacity=".5"') +
      `<g class="ax-lid">${`<rect x="44" y="24" width="72" height="14" rx="4" fill="${C.metal}"/>`}${stroke("M50 31 H110", C.metalDark, 2)}</g>` +
      `<g class="ax-steam">${[64, 96].map((x, i) => stroke(`M${x} 18 q-5 -6 0 -12`, "#B9C2CC", 2.4, `style="animation-delay:${i * .5}s"`)).join("")}</g>`,
    pour: () => bowl(C.milk) + `<rect class="ax-level" x="40" y="64" width="80" height="10" rx="5" fill="${C.water}" opacity=".5"/>` +
      `<rect class="ax-stream" x="77" y="30" width="6" height="40" rx="3" fill="${C.water}"/>` +
      `<g class="ax-jug">${path("M76 6 H120 L116 40 Q100 50 84 40 Z", "#E9EEF1")}${path("M76 6 L68 14 L80 16 Z", "#E9EEF1")}${stroke("M118 14 q14 4 0 20", "#C8D2D8", 5)}</g>`,
    cool: () => ell(80, 112, 46, 6, "#000", 'opacity=".12"') + ell(80, 104, 44, 9, "#E9E4DD") + path("M52 100 V78 Q80 70 108 78 V100 Q80 108 52 100 Z", C.bake) +
      `<g class="ax-snow">${stroke("M80 18 V58 M62 28 L98 48 M98 28 L62 48", "#7FB9E6", 4)}${stroke("M80 18 l-5 5 M80 18 l5 5 M80 58 l-5 -5 M80 58 l5 -5", "#7FB9E6", 3)}</g>`,
    wait: () => `<g class="ax-hourglass">${path("M56 14 H104 V22 Q104 44 84 60 Q104 76 104 98 V106 H56 V98 Q56 76 76 60 Q56 44 56 22 Z", "#E9EEF1")}${`<rect x="50" y="8" width="60" height="8" rx="3" fill="${C.wood}"/><rect x="50" y="104" width="60" height="8" rx="3" fill="${C.wood}"/>`}${path("M62 26 H98 Q96 42 80 54 Q64 42 62 26 Z", C.honey, 'class="ax-sandtop"')}${path("M64 102 Q66 86 80 80 Q94 86 96 102 Z", C.honey, 'class="ax-sandbot"')}${stroke("M80 56 V100", C.honey, 2, 'class="ax-sandfall"')}</g>`,
    spread: () => ell(80, 112, 54, 7, "#000", 'opacity=".12"') + band(80, 52, 12, 74, 96, C.dough) + ell(80, 74, 52, 12, C.dough) +
      ell(80, 74, 46, 9, C.cream, 'class="ax-cream"') +
      `<g class="ax-spatula">${path("M60 64 H96 Q100 64 100 68 V72 H60 Z", C.metal)}${stroke("M98 66 L136 42", C.ink, 5)}</g>`,
    sprinkle: () => ell(80, 112, 50, 7, "#000", 'opacity=".12"') + ell(80, 104, 46, 10, "#E9E4DD") + ell(80, 102, 38, 7, C.bake) +
      `<g class="ax-grains">${[66, 74, 82, 90].map((x, i) => circ(x, 52, 1.8, C.white, `style="animation-delay:${i * .18}s"`)).join("")}</g>` +
      `<g class="ax-shaker">${path("M64 10 H96 V44 Q96 50 90 50 H70 Q64 50 64 44 Z", "#F2F2F2")}${`<rect x="62" y="6" width="36" height="10" rx="4" fill="${C.metalDark}"/>`}${[72, 80, 88].map(x => circ(x, 11, 1.4, C.ink)).join("")}</g>`,
  };

  const ACTIONS = [
    ["grinder", /мясоруб|перекрут|прокрут/, "Мясорубка"],
    ["roll", /раскат/, "Раскатать"],
    ["grate", /натер|тёрк|терк/, "Натереть"],
    ["whisk", /взб/, "Взбить"],
    ["knead", /замес|вымес|месить/, "Замесить"],
    ["spread", /промаз|смаз|обмаз|намаз|прослои|пропит/, "Промазать"],
    ["jar", /банк|закат|стерил|закрут/, "В банки"],
    ["oven", /духов|выпек|испеч|печь(?![а-яё])|запек/, "В духовку"],
    ["fry", /жар|обжар|подрум|фритюр/, "Обжарить"],
    ["boil", /вар|кипя|кипят|туш/, "Варить"],
    ["knife", /нарез|порез|рез[ая]т|наруб|нашинк|разрез|крош/, "Нарезать"],
    ["pour", /зали|налить|полить|влить|добав.*(молок|вод|кефир)/, "Залить"],
    ["cool", /остуд|охлад|холодильн|морозил|застыт/, "Остудить"],
    ["wait", /настоя|постоя|оставить|выдерж|отстоя|подоше|подня/, "Подождать"],
    ["mix", /смеш|переме|размеш|соедин|добав/, "Смешать"],
    ["sprinkle", /посол|посып|присып|сахар|соль/, "Посыпать"],
  ];

  function action(stepHtml) {
    const text = stepHtml.replace(/<[^>]+>/g, "").toLowerCase();
    for (const [key, re, label] of ACTIONS) if (re.test(text)) return { key, label, svg: svg("0 0 160 120", A[key](), `act-svg act-${key}`) };
    return null;
  }

  /* ---------- Время в шаге → таймер ---------- */
  function timer(stepHtml) {
    const text = stepHtml.replace(/<[^>]+>/g, "").replace(/⁠/g, "");
    const m = text.match(/(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*(мин|час|ч\.)/i);
    if (!m) return null;
    const n = parseFloat(m[1].replace(",", "."));
    const unit = /час|ч\./i.test(m[3]) ? 3600 : 60;
    const secs = Math.round(n * unit);
    if (!secs || secs > 6 * 3600) return null;
    const label = `${m[1]}${m[2] ? "–" + m[2] : ""} ${unit === 60 ? "мин" : /час/.test(m[3]) ? plural(n, "час", "часа", "часов") : "ч"}`;
    return { secs, label };
  }
  const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c; };

  window.Art = { dish, dishType, action, timer };
})();
