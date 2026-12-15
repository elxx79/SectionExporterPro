// =============================================================================
//  SECTION EXPORTER PRO  v2.5
//  Универсальный экспортёр секций для Adobe InDesign
// -----------------------------------------------------------------------------
//  Что делает:
//   1) Находит все связанные файлы (палитра Links) и определяет, к какому
//      заголовку-разделителю относится каждый объект — по его положению
//      на странице. Файлы копируются в папки с именами заголовков.
//   2) Собирает текст между разделителями и сохраняет его в .rtf-файлы
//      (открываются в Word на любой системе) с именем первого заголовка.
//   3) Ведёт подробный лог операций рядом с папкой экспорта.
//
//  Чем эта версия отличается от исходной «зашитой»:
//   + Диалог настроек на ScriptUI: стиль-разделитель, роли стилей, опции —
//     больше не нужно править код под каждый новый журнал.
//   + Ни одного жёстко зашитого имени стиля: роли задаются списками через
//     запятую, а префикс «~» включает совпадение по части имени
//     (регистр не важен), например: «~цитата» ловит «Цитата» и «Цитата нов.».
//   + Unicode-RTF: весь не-ASCII текст экранируется как \uNNNN, поэтому
//     файлы корректно открываются на любой локали Word (кириллица,
//     китайский, армянский — без привязки к Windows-1251).
//   + Классификация текста на уровне АБЗАЦА, а не целого фрейма: цитата
//     внутри фрейма с основой больше не «растворяется» в основе.
//   + [v2.1] Сбор текста в ПОРЯДКЕ ЧТЕНИЯ истории (story): разделитель,
//     стоящий в середине фрейма/колонки, корректно открывает новую секцию,
//     а продолжение статьи в другом фрейме не «прилипает» к чужому
//     заголовку, оказавшемуся выше на странице (колоночный фильтр по X).
//   + [v2.2] Сборка RTF группируется ПО ИСТОРИЯМ: сегменты одной колонки
//     или фрейма всегда стоят подряд — текст одного фрейма больше не может
//     быть прерван вставкой из другого (сортировка по «якорю» истории).
//   + [v2.3] Список ИСКЛЮЧАЕМЫХ стилей (рубрика, колонтитул, колонцифра):
//     такие абзацы не попадают в файл и НЕ разрывают текст вокруг себя.
//     Основной текст, разделённый адресным блоком или врезкой, склеивается
//     в один непрерывный кусок. Точное имя стиля теперь имеет приоритет
//     над «~подстрокой», поэтому «Адресный блок» не может попасть в «Основу».
//   + [v2.4] «Открывающая полоса»: фото на всю страницу (обычно чётную,
//     левую) относится к заголовку на СЛЕДУЮЩЕЙ странице разворота,
//     а не к предыдущей статье. Срабатывает только на «чистой» полосе
//     без заголовков и без текста других секций.
//   + [v2.5] Осмысленные ИМЕНА ФАЙЛОВ по содержанию: подпись к фото из
//     вёрстки → XMP-описание файла → заголовок статьи. Шаблон имени с
//     токенами, транслитерация, CSV-таблица «было → стало».
//     ВАЖНО: переименовываются только КОПИИ в папках экспорта —
//     оригиналы на диске и связи документа остаются нетронутыми.
//   + Палитра прогресса, аккуратная обработка ошибок, дедупликация копий,
//     безопасные имена для Windows/macOS, внешний файл конфигурации.
//
//  Внешний конфиг (необязателен): положите рядом со скриптом файл
//  «SectionExporterPro.config.txt» со строками вида «ключ = значение»,
//  чтобы зафиксировать настройки для всей редакции. Последний выбор
//  пользователя дополнительно запоминается в папке userData.
// =============================================================================

//@target InDesign

(function () {

  // ---------------------------------------------------------------------------
  // 0. Проверка окружения
  // ---------------------------------------------------------------------------

  if (!app.documents.length) {
    alert("Откройте документ InDesign перед запуском скрипта.");
    return;
  }

  var doc = app.activeDocument;

  // Порядок ролей внутри итогового RTF по умолчанию
  var ROLE_KEYS = ["title", "subhead", "body", "quote", "author", "address", "other"];

  // Соответствие роли и массива фреймов в записи заголовка
  var ROLE_FIELD = {
    title:   "titleFrames",
    subhead: "subheadFrames",
    body:    "bodyFrames",
    quote:   "quoteFrames",
    author:  "authorFrames",
    address: "addressFrames",
    other:   "otherFrames"
  };

  // ---------------------------------------------------------------------------
  // 1. Мелкие утилиты (ES3-совместимые)
  // ---------------------------------------------------------------------------

  function trim(s) {
    return String(s == null ? "" : s).replace(/^\s+|\s+$/g, "");
  }

  function lc(s) {
    return String(s == null ? "" : s).toLowerCase();
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function timeStamp() {
    var d = new Date();
    return (
      d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) +
      " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds())
    );
  }

  function timeStampForFile() {
    var d = new Date();
    return (
      d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) +
      "_" + pad2(d.getHours()) + "-" + pad2(d.getMinutes())
    );
  }

  // ---------------------------------------------------------------------------
  // 2. Конфигурация: умолчания + внешний файл + память последнего запуска
  // ---------------------------------------------------------------------------

  function defaultConfig() {
    return {
      headingStyle: "Заг Руфо",
      "role.title":   "Заголовок",
      "role.subhead": "Подзаг,Подзаголовок",
      "role.body":    "Основа,Основа без висяков",
      "role.quote":   "~цитата",
      "role.author":  "Автор,Автор сжатый",
      "role.address": "~адрес",
      // Стили, которые НИКОГДА не попадают в текстовый файл (колонтитулы,
      // рубрики, номера страниц, служебные пометки). Такой абзац просто
      // пропускается и НЕ разрывает основной текст вокруг себя.
      "role.exclude": "Рубрика,~рубрика,~колонтитул,~колонцифра,~номер страницы",
      // Стили подписей к фото — источник «что изображено» для имён файлов.
      // В текстовый файл подписи не попадают (если не добавить их в роли).
      "role.caption": "~подпись,~подрисун,~фото,~cutline",
      // --- Переименование копий изображений ---
      renameImages: "false",
      renameTemplate: "{nn}_{section}_{caption}",
      renameSource: "caption,xmp,orig", // порядок поиска описания кадра
      renameMaxLen: "70",
      translitNames: "false",       // кириллица → латиница в именах файлов
      captionMaxDist: "90",         // радиус поиска подписи вокруг кадра, pt
      writeRenameMap: "true",       // CSV-таблица «было → стало»
      copyImages: "true",
      exportText: "true",
      includeOther: "false",
      copyEachInstance: "false",
      writeLog: "true",
      openFolder: "false",
      yTolerance: "2",
      // «Открывающая полоса»: фото занимает целую (обычно чётную/левую)
      // страницу, а заголовок статьи стоит на СЛЕДУЮЩЕЙ странице разворота.
      // Такое фото относится к заголовку ВПЕРЁД, а не к прошлой статье.
      lookAheadImages: "true",
      lookAheadPages: "1",     // на сколько страниц вперёд смотреть
      openerRatio: "0.55",     // какую долю площади страницы занимает «полоса»
      lookAheadTopZone: "0.6", // заголовок должен быть в верхней части страницы
      lookAheadSameSpreadOnly: "false", // true — только в пределах разворота
      fileOrder: "title,subhead,body,quote,author,address,other"
    };
  }

  function parseBool(v) {
    v = lc(trim(v));
    return v === "1" || v === "true" || v === "yes" || v === "да" || v === "on";
  }

  // Разбор простого «ключ = значение» конфига. Строки с #, ; и // — комментарии.
  function parseConfigText(txt) {
    var map = {};
    if (!txt) { return map; }
    var lines = String(txt).replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    for (var i = 0; i < lines.length; i++) {
      var line = trim(lines[i]);
      if (!line) { continue; }
      if (line.charAt(0) === "#" || line.charAt(0) === ";") { continue; }
      if (line.substring(0, 2) === "//") { continue; }
      var eq = line.indexOf("=");
      if (eq < 1) { continue; }
      var key = trim(line.substring(0, eq));
      var val = trim(line.substring(eq + 1));
      if (key.length) { map[lc(key)] = val; }
    }
    return map;
  }

  // Наложить значения карты на объект конфигурации (только известные ключи).
  function applyConfigMap(cfg, map) {
    for (var key in cfg) {
      if (cfg.hasOwnProperty(key) && map.hasOwnProperty(lc(key))) {
        cfg[key] = map[lc(key)];
      }
    }
  }

  function readTextFile(file) {
    try {
      if (!file || !file.exists) { return null; }
      if (!file.open("r")) { return null; }
      var txt = file.read();
      file.close();
      return txt;
    } catch (e) {
      return null;
    }
  }

  function scriptFolder() {
    try {
      if ($.fileName) {
        return File($.fileName).parent;
      }
    } catch (e) {}
    return null;
  }

  function userConfigFile() {
    try {
      var dir = new Folder(Folder.userData.fsName + "/SectionExporterPro");
      if (!dir.exists) { dir.create(); }
      return new File(dir.fsName + "/config.txt");
    } catch (e) {
      return null;
    }
  }

  function loadConfig() {
    var cfg = defaultConfig();

    // 1) конфиг рядом со скриптом — настройки «по умолчанию» для редакции
    var sf = scriptFolder();
    if (sf) {
      var scriptCfgFile = new File(sf.fsName + "/SectionExporterPro.config.txt");
      applyConfigMap(cfg, parseConfigText(readTextFile(scriptCfgFile)));
    }

    // 2) память последнего запуска пользователя (имеет приоритет)
    var uc = userConfigFile();
    if (uc && uc.exists) {
      applyConfigMap(cfg, parseConfigText(readTextFile(uc)));
    }

    return cfg;
  }

  function saveUserConfig(cfg) {
    var uc = userConfigFile();
    if (!uc) { return; }
    try {
      uc.encoding = "UTF-8";
      if (!uc.open("w")) { return; }
      uc.write("﻿\n");
      uc.write("# Section Exporter Pro — последний выбор настроек\n");
      for (var key in cfg) {
        if (cfg.hasOwnProperty(key)) {
          uc.write(key + " = " + cfg[key] + "\n");
        }
      }
      uc.close();
    } catch (e) {}
  }

  // ---------------------------------------------------------------------------
  // 3. Стили документа (включая стили внутри групп)
  // ---------------------------------------------------------------------------

  // Собирает ВСЕ абзацные стили документа: allParagraphStyles раскрывает группы,
  // поэтому стиль «Группа/Стиль» находится так же легко, как и одиночный.
  function collectParagraphStyles(documentRef) {
    var list = [];
    var all = documentRef.allParagraphStyles;
    for (var i = 0; i < all.length; i++) {
      var st = all[i];
      var nm = "";
      try { nm = st.name; } catch (e) { continue; }
      if (!nm || nm.charAt(0) === "[") { continue; } // служебные стили пропускаем
      var label = nm;
      try {
        var grp = st.parent;
        if (grp && grp !== documentRef && grp.name) {
          label = grp.name + " / " + nm;
        }
      } catch (e2) {}
      list.push({ style: st, name: nm, label: label });
    }
    list.sort(function (a, b) {
      var la = lc(a.label), lb = lc(b.label);
      if (la < lb) { return -1; }
      if (la > lb) { return 1; }
      return 0;
    });
    return list;
  }

  // Находит стиль-разделитель по имени (без учёта регистра; сначала точное
  // совпадение по имени, затем — по подписи «Группа / Имя»).
  function resolveHeadingStyle(styleList, wanted) {
    var w = lc(trim(wanted));
    var i;
    for (i = 0; i < styleList.length; i++) {
      if (lc(styleList[i].name) === w) { return styleList[i]; }
    }
    for (i = 0; i < styleList.length; i++) {
      if (lc(styleList[i].label) === w) { return styleList[i]; }
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 4. Роли стилей: «точное имя» или «~подстрока»
  // ---------------------------------------------------------------------------

  function buildMatchers(spec) {
    var out = [];
    var parts = String(spec == null ? "" : spec).split(",");
    for (var i = 0; i < parts.length; i++) {
      var v = trim(parts[i]);
      if (!v) { continue; }
      if (v.charAt(0) === "~") {
        out.push({ contains: true, value: lc(trim(v.substring(1))) });
      } else {
        out.push({ contains: false, value: lc(v) });
      }
    }
    return out;
  }

  function buildRoleRules(cfg) {
    var rules = [];
    for (var i = 0; i < ROLE_KEYS.length; i++) {
      var key = ROLE_KEYS[i];
      rules.push({ role: key, matchers: buildMatchers(cfg["role." + key]) });
    }
    return rules;
  }

  // Список исключаемых стилей (в файл не попадают вообще)
  function buildExcludeMatchers(cfg) {
    return buildMatchers(cfg["role.exclude"]);
  }

  function matchesAny(styleName, matchers) {
    var n = lc(styleName);
    if (!n || !matchers) { return false; }
    var i;
    // Точное имя имеет приоритет над «~подстрокой»
    for (i = 0; i < matchers.length; i++) {
      if (!matchers[i].contains && n === matchers[i].value) { return true; }
    }
    for (i = 0; i < matchers.length; i++) {
      if (matchers[i].contains && n.indexOf(matchers[i].value) !== -1) { return true; }
    }
    return false;
  }

  // К какой роли относится стиль с данным именем (или null — «не наша» роль).
  // ВАЖНО: сначала проверяются ТОЧНЫЕ совпадения по всем ролям и только
  // потом — «~подстроки». Иначе «Адресный блок» мог бы попасть в «Основу»
  // из-за широкого шаблона вроде «~основ» и разорвать основной текст.
  function roleForStyle(styleName, rules) {
    var n = lc(styleName);
    if (!n) { return null; }
    var i, j;

    // Проход 1: точные имена
    for (i = 0; i < rules.length; i++) {
      var msExact = rules[i].matchers;
      for (j = 0; j < msExact.length; j++) {
        if (!msExact[j].contains && n === msExact[j].value) { return rules[i].role; }
      }
    }

    // Проход 2: совпадение по части имени
    for (i = 0; i < rules.length; i++) {
      var ms = rules[i].matchers;
      for (j = 0; j < ms.length; j++) {
        if (ms[j].contains && n.indexOf(ms[j].value) !== -1) { return rules[i].role; }
      }
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 5. Диалог настроек (ScriptUI)
  // ---------------------------------------------------------------------------

  function showSettingsDialog(cfg, styleList) {
    var dlg = new Window("dialog", "Section Exporter Pro — настройки");
    dlg.orientation = "column";
    dlg.alignChildren = ["fill", "top"];
    dlg.spacing = 12;
    dlg.margins = 16;

    // --- Стиль-разделитель ---
    var pHead = dlg.add("panel", undefined, "Стиль-разделитель (начало новой секции)");
    pHead.orientation = "column";
    pHead.alignChildren = ["fill", "top"];
    pHead.margins = 12;
    pHead.spacing = 6;

    var labels = [];
    var preselect = 0;
    var wanted = lc(trim(cfg.headingStyle));
    for (var i = 0; i < styleList.length; i++) {
      labels.push(styleList[i].label);
      if (lc(styleList[i].name) === wanted) { preselect = i; }
    }
    var dd = pHead.add("dropdownlist", undefined, labels);
    dd.preferredSize.width = 430;
    if (labels.length) { dd.selection = preselect; }
    pHead.add("statictext", undefined, "Стили из групп показаны как «Группа / Имя».");

    // --- Роли стилей ---
    var pRoles = dlg.add("panel", undefined, "Роли стилей (через запятую; «~фрагмент» — по части имени)");
    pRoles.orientation = "column";
    pRoles.alignChildren = ["fill", "top"];
    pRoles.margins = 12;
    pRoles.spacing = 6;

    var roleInputs = {};
    var roleCaptions = {
      title: "Заголовок материала",
      subhead: "Подзаголовок / лид",
      body: "Основной текст",
      quote: "Цитаты",
      author: "Автор",
      address: "Адресный блок",
      other: "Прочие стили (резерв)"
    };
    var excludeInput = null;
    for (var ri = 0; ri < ROLE_KEYS.length; ri++) {
      var rk = ROLE_KEYS[ri];
      var row = pRoles.add("group");
      row.orientation = "row";
      row.alignChildren = ["left", "center"];
      var cap = row.add("statictext", undefined, roleCaptions[rk]);
      cap.preferredSize.width = 170;
      var et = row.add("edittext", undefined, cfg["role." + rk] || "");
      et.preferredSize.width = 250;
      roleInputs[rk] = et;
    }

    // --- Исключения ---
    var pEx = dlg.add("panel", undefined, "Не включать в текстовый файл");
    pEx.orientation = "column";
    pEx.alignChildren = ["fill", "top"];
    pEx.margins = 12;
    pEx.spacing = 6;

    var rowEx = pEx.add("group");
    rowEx.orientation = "row";
    rowEx.alignChildren = ["left", "center"];
    var capEx = rowEx.add("statictext", undefined, "Исключить стили");
    capEx.preferredSize.width = 170;
    excludeInput = rowEx.add("edittext", undefined, cfg["role.exclude"] || "");
    excludeInput.preferredSize.width = 250;
    pEx.add("statictext", undefined,
      "Рубрики, колонтитулы, колонцифры. Такой абзац пропускается и НЕ разрывает основной текст.");

    var rowCap = pEx.add("group");
    rowCap.orientation = "row";
    rowCap.alignChildren = ["left", "center"];
    var capCap = rowCap.add("statictext", undefined, "Стили подписей к фото");
    capCap.preferredSize.width = 170;
    var captionInput = rowCap.add("edittext", undefined, cfg["role.caption"] || "");
    captionInput.preferredSize.width = 250;

    // --- Переименование изображений ---
    var pRen = dlg.add("panel", undefined, "Переименование копий изображений");
    pRen.orientation = "column";
    pRen.alignChildren = ["fill", "top"];
    pRen.margins = 12;
    pRen.spacing = 6;

    var cbRename = pRen.add("checkbox", undefined,
      "Давать файлам осмысленные имена (по подписи, XMP и заголовку статьи)");
    cbRename.value = parseBool(cfg.renameImages);

    var rowTpl = pRen.add("group");
    rowTpl.orientation = "row";
    rowTpl.alignChildren = ["left", "center"];
    var capTpl = rowTpl.add("statictext", undefined, "Шаблон имени");
    capTpl.preferredSize.width = 170;
    var tplInput = rowTpl.add("edittext", undefined, cfg.renameTemplate || "");
    tplInput.preferredSize.width = 250;

    pRen.add("statictext", undefined,
      "Токены: {nn} номер, {section} заголовок, {caption} подпись/XMP, {page} страница, {orig} исходное имя.");

    var cbTranslit = pRen.add("checkbox", undefined, "Транслитерировать кириллицу в именах файлов");
    cbTranslit.value = parseBool(cfg.translitNames);
    var cbMap = pRen.add("checkbox", undefined, "Сохранить таблицу «было → стало» (CSV)");
    cbMap.value = parseBool(cfg.writeRenameMap);
    pRen.add("statictext", undefined,
      "Переименовываются только КОПИИ в папках экспорта — оригиналы и связи документа не трогаются.");

    // --- Опции ---
    var pOpt = dlg.add("panel", undefined, "Опции");
    pOpt.orientation = "column";
    pOpt.alignChildren = ["left", "top"];
    pOpt.margins = 12;
    pOpt.spacing = 6;

    var cbImages = pOpt.add("checkbox", undefined, "Копировать связанные файлы (изображения, PDF и др.)");
    cbImages.value = parseBool(cfg.copyImages);
    var cbText = pOpt.add("checkbox", undefined, "Экспортировать текст секций в .rtf (Unicode, для Word)");
    cbText.value = parseBool(cfg.exportText);
    var cbOther = pOpt.add("checkbox", undefined, "Складывать нераспознанные стили в блок «Прочее»");
    cbOther.value = parseBool(cfg.includeOther);
    var cbAhead = pOpt.add("checkbox", undefined,
      "Открывающее фото на всю полосу относить к заголовку на следующей странице");
    cbAhead.value = parseBool(cfg.lookAheadImages);
    var cbDup = pOpt.add("checkbox", undefined, "Копировать каждый повтор одного файла заново");
    cbDup.value = parseBool(cfg.copyEachInstance);
    var cbLog = pOpt.add("checkbox", undefined, "Вести лог операций (export-log.txt)");
    cbLog.value = parseBool(cfg.writeLog);
    var cbOpen = pOpt.add("checkbox", undefined, "Открыть папку по завершении");
    cbOpen.value = parseBool(cfg.openFolder);

    // --- Кнопки ---
    var gBtn = dlg.add("group");
    gBtn.orientation = "row";
    gBtn.alignment = ["right", "center"];
    var btnOk = gBtn.add("button", undefined, "Запустить", { name: "ok" });
    var btnCancel = gBtn.add("button", undefined, "Отмена", { name: "cancel" });
    btnOk.preferredSize.width = 110;
    btnCancel.preferredSize.width = 90;
    dlg.defaultElement = btnOk;
    dlg.cancelElement = btnCancel;

    if (dlg.show() !== 1) {
      return null; // пользователь отменил
    }

    // Забираем значения обратно в конфиг.
    if (dd.selection) {
      cfg.headingStyle = dd.selection.text;
      if (cfg.headingStyle.indexOf(" / ") !== -1) {
        // Для сравнения со стилями храним короткое имя (после « / »)
        var parts = cfg.headingStyle.split(" / ");
        cfg.headingStyle = parts[parts.length - 1];
      }
    }
    for (var k2 = 0; k2 < ROLE_KEYS.length; k2++) {
      var rk2 = ROLE_KEYS[k2];
      cfg["role." + rk2] = roleInputs[rk2].text;
    }
    if (excludeInput) { cfg["role.exclude"] = excludeInput.text; }
    cfg["role.caption"] = captionInput.text;
    cfg.renameImages = String(cbRename.value);
    cfg.renameTemplate = tplInput.text;
    cfg.translitNames = String(cbTranslit.value);
    cfg.writeRenameMap = String(cbMap.value);
    cfg.copyImages = String(cbImages.value);
    cfg.exportText = String(cbText.value);
    cfg.includeOther = String(cbOther.value);
    cfg.copyEachInstance = String(cbDup.value);
    cfg.lookAheadImages = String(cbAhead.value);
    cfg.writeLog = String(cbLog.value);
    cfg.openFolder = String(cbOpen.value);
    cfg.selectedStyleIndex = String(dd.selection ? dd.selection.index : 0);

    return cfg;
  }

  // ---------------------------------------------------------------------------
  // 6. Имена файлов и папок: безопасно и для Windows, и для macOS
  // ---------------------------------------------------------------------------

  function getSafeName(name) {
    name = String(name == null ? "" : name);
    name = name.replace(/[\r\n\t]+/g, " ");
    name = trim(name);
    if (!name) { name = "Без_заголовка"; }
    // Символы, запрещённые в именах файлов (Windows + кросс-платформенно)
    name = name.replace(/[\\\/:\*\?"<>\|;]/g, "_");
    // Хвостовые точки/пробелы недопустимы в Windows
    name = name.replace(/[\. ]+$/g, "");
    // Зарезервированные имена устройств Windows
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name)) {
      name = "_" + name;
    }
    if (name.length > 80) {
      name = name.substring(0, 80);
    }
    return name;
  }

  // ---------------------------------------------------------------------------
  // 6b. Имена изображений «по содержанию»
  // ---------------------------------------------------------------------------

  var TRANSLIT = {
    "а":"a","б":"b","в":"v","г":"g","д":"d","е":"e","ё":"e","ж":"zh","з":"z",
    "и":"i","й":"y","к":"k","л":"l","м":"m","н":"n","о":"o","п":"p","р":"r",
    "с":"s","т":"t","у":"u","ф":"f","х":"h","ц":"ts","ч":"ch","ш":"sh",
    "щ":"sch","ъ":"","ы":"y","ь":"","э":"e","ю":"yu","я":"ya"
  };

  function translit(text) {
    var s = String(text == null ? "" : text);
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      var low = ch.toLowerCase();
      if (TRANSLIT.hasOwnProperty(low)) {
        var rep = TRANSLIT[low];
        // сохраняем заглавную букву
        if (ch !== low && rep.length) {
          rep = rep.charAt(0).toUpperCase() + rep.substring(1);
        }
        out.push(rep);
      } else {
        out.push(ch);
      }
    }
    return out.join("");
  }

  // Короткая осмысленная выжимка из фразы: убираем служебные слова,
  // кавычки и хвостовые уточнения, оставляем суть подписи.
  var STOP_WORDS = {
    "и":1,"в":1,"во":1,"на":1,"с":1,"со":1,"из":1,"от":1,"до":1,"по":1,"за":1,
    "у":1,"к":1,"о":1,"об":1,"для":1,"при":1,"над":1,"под":1,"же":1,"бы":1,
    "а":1,"но":1,"или":1,"как":1,"что":1,"это":1,"тот":1,"та":1,"те":1,"the":1,
    "a":1,"an":1,"of":1,"in":1,"on":1,"at":1,"and":1,"for":1,"to":1,"with":1,
    "фото":1,"фотография":1,"снимок":1,"изображение":1,"иллюстрация":1
  };

  function summarize(text, maxWords) {
    var s = String(text == null ? "" : text);
    s = s.replace(/[\u000A\u000D\u0003\u0007\u0008]+/g, " "); // перевод строк и спецсимволы InDesign
    s = s.replace(/[«»"'`„“”]/g, " ");
    s = s.replace(/\s+/g, " ");
    s = trim(s);
    if (!s.length) { return ""; }

    // Отрезаем типовые хвосты вроде «Фото: Иван Петров»
    s = s.replace(/\s*(фото|снимок|photo|foto)\s*[:—-].*$/i, "");
    s = trim(s);

    var words = s.split(" ");
    var picked = [];
    for (var i = 0; i < words.length && picked.length < maxWords; i++) {
      var w = trim(words[i]).replace(/^[^0-9A-Za-zА-Яа-яЁё]+|[^0-9A-Za-zА-Яа-яЁё]+$/g, "");
      if (!w.length) { continue; }
      if (picked.length && STOP_WORDS[lc(w)]) { continue; } // первое слово не режем
      picked.push(w);
    }
    return picked.join(" ");
  }

  // Достаём описание кадра из XMP-метаданных связанного файла.
  function xmpDescription(link) {
    var vals = [];
    var md = null;
    try { md = link.linkXmp; } catch (eX) { md = null; }
    if (!md) { return ""; }

    var props = ["description", "documentTitle", "keywords"];
    for (var i = 0; i < props.length; i++) {
      try {
        var v = md[props[i]];
        if (v && trim(String(v)).length) { vals.push(String(v)); }
      } catch (eP) {}
    }
    if (!vals.length) {
      // запасной путь — прямой запрос к пространству имён Dublin Core
      try {
        var dc = md.getProperty("http://purl.org/dc/elements/1.1/", "dc:description[1]");
        if (dc && trim(String(dc)).length) { vals.push(String(dc)); }
      } catch (eDC) {}
    }
    return vals.length ? vals[0] : "";
  }

  // Сборка имени файла по шаблону с токенами {nn} {section} {caption}
  // {page} {orig} {source}
  function buildImageName(tpl, tokens, maxLen, useTranslit) {
    var name = String(tpl == null ? "" : tpl);
    for (var key in tokens) {
      if (!tokens.hasOwnProperty(key)) { continue; }
      var val = tokens[key] == null ? "" : String(tokens[key]);
      // экранируем доллар, чтобы replace не съел спецпоследовательности
      val = val.replace(/\$/g, "$$$$");
      name = name.replace(new RegExp("\\{" + key + "\\}", "g"), val);
    }
    // пустые токены оставляют двойные разделители — схлопываем
    name = name.replace(/[ _\-]*\{[a-z]+\}[ _\-]*/gi, "");
    name = name.replace(/[_\-]{2,}/g, "_");
    name = name.replace(/\s+/g, " ");
    name = trim(name).replace(/^[_\-\s]+|[_\-\s]+$/g, "");

    if (useTranslit) {
      name = translit(name);
      name = name.replace(/\s+/g, "_");
    }

    name = getSafeName(name);
    if (maxLen > 0 && name.length > maxLen) {
      name = trim(name.substring(0, maxLen)).replace(/[_\-\s]+$/g, "");
    }
    if (!name.length) { name = "image"; }
    return name;
  }

  // Папка назначения + файл без перезаписи существующих данных
  function ensureFolder(root, folderName) {
    var folder = new Folder(root.fsName + "/" + folderName);
    if (!folder.exists) {
      if (!folder.create()) {
        throw new Error("Не удалось создать папку: " + folder.fsName);
      }
    }
    return folder;
  }

  // newBaseName — имя БЕЗ расширения (необязательно); расширение
  // всегда берётся у исходного файла.
  function getDestinationFile(root, folderName, sourceFile, newBaseName) {
    var folder = ensureFolder(root, folderName);
    var baseName = sourceFile.displayName || sourceFile.name;

    if (newBaseName && trim(newBaseName).length) {
      var dotSrc = baseName.lastIndexOf(".");
      var extSrc = dotSrc > 0 ? baseName.substring(dotSrc) : "";
      baseName = newBaseName + extSrc;
    }

    var dest = new File(folder.fsName + "/" + baseName);
    var counter = 1;
    while (dest.exists) {
      var dot = baseName.lastIndexOf(".");
      var nameOnly = dot > 0 ? baseName.substring(0, dot) : baseName;
      var ext = dot > 0 ? baseName.substring(dot) : "";
      dest = new File(folder.fsName + "/" + nameOnly + "_" + counter + ext);
      counter++;
    }
    return dest;
  }

  // ---------------------------------------------------------------------------
  // 7. Unicode-RTF: работает в Word на любой локали
  // ---------------------------------------------------------------------------

  // Весь текст вне ASCII уходит в \uNNNN — кодовая страница больше не важна.
  function toRtf(text) {
    var s = String(text == null ? "" : text);
    s = s.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var code = s.charCodeAt(i);
      if (code === 92 || code === 123 || code === 125) {
        out.push("\\" + s.charAt(i));
      } else if (code === 10) {
        out.push("\\par\n");
      } else if (code === 9) {
        out.push("\\tab ");
      } else if (code < 32) {
        // прочие управляющие символы в RTF не нужны
      } else if (code < 128) {
        out.push(s.charAt(i));
      } else if (code >= 55296 && code <= 56319 && i + 1 < s.length) {
        // суррогатная пара (символ вне BMP) — RTF16 её не хранит, заменяем
        var low = s.charCodeAt(i + 1);
        if (low >= 56320 && low <= 57343) { i++; }
        out.push("?");
      } else {
        var u = code > 32767 ? code - 65536 : code; // RTF ждёт знаковое 16-бит
        out.push("\\u" + u + "?");
      }
    }
    return "{\\rtf1\\ansi\\deff0\n{\\fonttbl{\\f0\\fnil Arial;}}\n\\fs24\n" + out.join("") + "\n}";
  }

  function saveTextToFile(root, folderName, baseName, contents) {
    var folder = ensureFolder(root, folderName);
    var safeBase = getSafeName(baseName || folderName || "Без_заголовка");
    var dest = new File(folder.fsName + "/" + safeBase + ".rtf");
    var counter = 1;
    while (dest.exists) {
      dest = new File(folder.fsName + "/" + safeBase + "_" + counter + ".rtf");
      counter++;
    }
    var rtf = toRtf(contents); // после экранирования содержимое чисто ASCII
    if (!dest.open("w")) {
      throw new Error("Не удалось открыть файл для записи: " + dest.fsName);
    }
    dest.write(rtf);
    dest.close();
    return dest;
  }

  // ---------------------------------------------------------------------------
  // 8. Палитра прогресса
  // ---------------------------------------------------------------------------

  var progress = {
    win: null,
    bar: null,
    msg: null,
    open: function () {
      try {
        var w = new Window("palette", "Section Exporter Pro", undefined, { closeButton: false });
        w.orientation = "column";
        w.alignChildren = ["fill", "top"];
        w.margins = 16;
        w.spacing = 8;
        this.msg = w.add("statictext", undefined, "Подготовка…");
        this.msg.preferredSize.width = 420;
        this.bar = w.add("progressbar", undefined, 0, 0, 100);
        this.bar.preferredSize.width = 420;
        this.bar.preferredSize.height = 10;
        this.win = w;
        w.show();
      } catch (e) {
        this.win = null;
      }
    },
    set: function (pct, text) {
      try {
        if (!this.win) { return; }
        this.bar.value = Math.max(0, Math.min(100, pct));
        if (text) { this.msg.text = text; }
        this.win.update();
      } catch (e) {}
    },
    close: function () {
      try { if (this.win) { this.win.close(); } } catch (e) {}
      this.win = null;
    }
  };

  // ---------------------------------------------------------------------------
  // 9. Загружаем конфиг и список стилей, показываем диалог
  // ---------------------------------------------------------------------------

  var cfg = loadConfig();
  var styleList = collectParagraphStyles(doc);

  if (!styleList.length) {
    alert("В документе нет ни одного абзацного стиля.");
    return;
  }

  cfg = showSettingsDialog(cfg, styleList);
  if (!cfg) { return; } // отмена

  var headingEntry = null;
  if (cfg.selectedStyleIndex) {
    var idx = parseInt(cfg.selectedStyleIndex, 10);
    if (!isNaN(idx) && idx >= 0 && idx < styleList.length) {
      headingEntry = styleList[idx];
    }
  }
  if (!headingEntry) {
    headingEntry = resolveHeadingStyle(styleList, cfg.headingStyle);
  }
  if (!headingEntry) {
    alert('Стиль-разделитель "' + cfg.headingStyle + '" не найден в документе.');
    return;
  }
  cfg.headingStyle = headingEntry.name;
  var headingStyle = headingEntry.style;

  saveUserConfig(cfg);

  var roleRules = buildRoleRules(cfg);
  var excludeMatchers = buildExcludeMatchers(cfg);
  var captionMatchers = buildMatchers(cfg["role.caption"]);

  var renameImages = parseBool(cfg.renameImages);
  var renameTemplate = trim(cfg.renameTemplate) || "{nn}_{section}_{caption}";
  var translitNames = parseBool(cfg.translitNames);
  var writeRenameMap = parseBool(cfg.writeRenameMap);
  var renameMaxLen = parseInt(cfg.renameMaxLen, 10);
  if (isNaN(renameMaxLen) || renameMaxLen < 10) { renameMaxLen = 70; }
  var captionMaxDist = parseFloat(cfg.captionMaxDist);
  if (isNaN(captionMaxDist) || captionMaxDist <= 0) { captionMaxDist = 90; }

  var renameSources = [];
  (function () {
    var parts = String(cfg.renameSource || "caption,xmp,orig").split(",");
    for (var i = 0; i < parts.length; i++) {
      var v = lc(trim(parts[i]));
      if (v) { renameSources.push(v); }
    }
  })();
  var Y_TOL = parseFloat(cfg.yTolerance);
  if (isNaN(Y_TOL) || Y_TOL < 0) { Y_TOL = 2; }
  var copyImages = parseBool(cfg.copyImages);
  var exportText = parseBool(cfg.exportText);
  var includeOther = parseBool(cfg.includeOther);
  var copyEachInstance = parseBool(cfg.copyEachInstance);
  var writeLog = parseBool(cfg.writeLog);
  var openFolder = parseBool(cfg.openFolder);

  var lookAheadImages = parseBool(cfg.lookAheadImages);
  var lookAheadSameSpreadOnly = parseBool(cfg.lookAheadSameSpreadOnly);
  var lookAheadPages = parseInt(cfg.lookAheadPages, 10);
  if (isNaN(lookAheadPages) || lookAheadPages < 1) { lookAheadPages = 1; }
  var openerRatio = parseFloat(cfg.openerRatio);
  if (isNaN(openerRatio) || openerRatio <= 0) { openerRatio = 0.55; }
  var lookAheadTopZone = parseFloat(cfg.lookAheadTopZone);
  if (isNaN(lookAheadTopZone) || lookAheadTopZone <= 0) { lookAheadTopZone = 0.6; }

  // Порядок блоков в RTF: из конфига + добиваем пропущенные роли в конец.
  var fileOrder = [];
  var seenRole = {};
  var orderParts = String(cfg.fileOrder || "").split(",");
  var oi;
  for (oi = 0; oi < orderParts.length; oi++) {
    var rv = lc(trim(orderParts[oi]));
    if (ROLE_FIELD[rv] && !seenRole[rv]) {
      fileOrder.push(rv);
      seenRole[rv] = true;
    }
  }
  for (oi = 0; oi < ROLE_KEYS.length; oi++) {
    if (!seenRole[ROLE_KEYS[oi]]) {
      fileOrder.push(ROLE_KEYS[oi]);
    }
  }

  // ---------------------------------------------------------------------------
  // 10. Корневая папка экспорта
  // ---------------------------------------------------------------------------

  var rootFolder = Folder.selectDialog(
    "Выберите корневую папку для экспорта изображений и текста"
  );
  if (!rootFolder) { return; }

  // ---------------------------------------------------------------------------
  // 11. Лог
  // ---------------------------------------------------------------------------

  var logLines = [];
  function log(msg) {
    logLines.push("[" + timeStamp() + "] " + msg);
  }
  log("Section Exporter Pro v2.5 — старт");
  log("Документ: " + (function () { try { return doc.name; } catch (e) { return "?"; } })());
  log("Стиль-разделитель: " + cfg.headingStyle);
  log("Корневая папка: " + rootFolder.fsName);

  progress.open();

  // ---------------------------------------------------------------------------
  // 12. Основной конвейер (в защитном try/finally, чтобы закрыть прогресс)
  // ---------------------------------------------------------------------------

  var stats = {
    totalLinks: 0,
    itemsTotal: 0,
    copied: 0,
    reused: 0,
    skippedNoHeading: 0,
    skippedNoFile: 0,
    linksNoFile: 0,
    linksNoPage: 0,
    linksBadStatus: 0,
    textFiles: 0,
    emptyRanges: 0,
    storiesSeen: 0,
    excludedParas: 0,
    unknownStyleParas: 0,
    lookAhead: 0,
    renamed: 0,
    namedByCaption: 0,
    namedByXmp: 0
  };

  var unknownStyleNames = {}; // имя стиля → сколько абзацев не распознано
  var pageHasSectionText = {}; // номер страницы → на ней есть текст какой-то секции

  try {

    // Состояние «открытого» текстового сегмента и его сброс объявлены здесь,
    // на уровне функции (ExtendScript ненадёжен с функциями внутри блоков).
    var seg = { heading: null, role: null, buf: "", page: 0, y: 0, seq: 0, story: "" };

    function flushStorySeg() {
      if (seg.heading && seg.role && trim(seg.buf).length) {
        var arr = seg.heading[ROLE_FIELD[seg.role]];
        var prev = arr.length ? arr[arr.length - 1] : null;

        // СКЛЕЙКА: если предыдущий кусок этой же секции — та же роль и та же
        // история, значит между ними была лишь вставка чужого стиля
        // (адресный блок, рубрика, врезка). Текст должен остаться единым,
        // поэтому дописываем в предыдущий кусок, а не создаём новый.
        if (prev && prev.story === seg.story && prev.role === seg.role) {
          prev.text += seg.buf;
        } else {
          arr.push({
            pageIndex: seg.page,
            y: seg.y,
            seq: seg.seq++,
            story: seg.story,
            role: seg.role,
            text: seg.buf
          });
        }
      }
      seg.buf = "";
    }

    // ---- 12.1 Собираем заголовки-разделители --------------------------------
    progress.set(2, "Поиск заголовков-разделителей…");

    var headings = [];
    var sepMap = {}; // «id истории : индекс абзаца» → запись заголовка
    var stories = doc.stories;
    var seqGlobal = 0;

    // Кэш геометрии страниц: границы, разворот, чётность.
    var pageInfoCache = {};

    function pageInfo(pageRef) {
      var idx;
      try { idx = pageRef.documentOffset; } catch (ePidx) { return null; }
      if (pageInfoCache[idx]) { return pageInfoCache[idx]; }

      var inf = { index: idx, top: 0, left: 0, height: 1, width: 1, spread: -1, evenName: false };
      try {
        var b = pageRef.bounds; // [y1, x1, y2, x2]
        inf.top = b[0];
        inf.left = b[1];
        inf.height = Math.abs(b[2] - b[0]) || 1;
        inf.width = Math.abs(b[3] - b[1]) || 1;
      } catch (eB) {}
      try { inf.spread = pageRef.parent.index; } catch (eSp) {}
      try {
        var nm = parseInt(String(pageRef.name).replace(/[^0-9]/g, ""), 10);
        inf.evenName = !isNaN(nm) && nm % 2 === 0;
      } catch (eNmP) {}
      pageInfoCache[idx] = inf;
      return inf;
    }

    for (var s = 0; s < stories.length; s++) {
      var story = stories[s];
      var parasInStory;
      try { parasInStory = story.paragraphs; } catch (eStory) { continue; }

      for (var pi = 0; pi < parasInStory.length; pi++) {
        var para = parasInStory[pi];
        try {
          if (para.appliedParagraphStyle !== headingStyle) { continue; }

          // пустые абзацы в стиле разделителя (служебные отбивки) — не секции
          var rawHeadText = "";
          try { rawHeadText = para.contents; } catch (eRawH) { rawHeadText = ""; }
          if (!trim(rawHeadText).length) { continue; }

          var tf = null;
          try {
            if (para.insertionPoints.length > 0 &&
                para.insertionPoints[0].parentTextFrames.length > 0) {
              tf = para.insertionPoints[0].parentTextFrames[0];
            }
          } catch (eTF) {}

          if (!tf || !tf.parentPage) { continue; } // не на обычной странице

          var gbH = tf.geometricBounds;
          var y;
          try {
            y = para.lines.length > 0 ? para.lines[0].baseline : gbH[0];
          } catch (eY) {
            y = gbH[0];
          }

          var pInfH = pageInfo(tf.parentPage);
          var yRatioH = 0;
          if (pInfH) { yRatioH = (y - pInfH.top) / pInfH.height; }

          var recH = {
            para: para,
            storyId: String(story.id),
            paraIndex: para.index,
            pageIndex: tf.parentPage.documentOffset,
            spread: pInfH ? pInfH.spread : -1,
            yRatio: yRatioH,
            y: y,
            x: gbH[1],
            seq: seqGlobal++,
            text: para.contents,
            titleFrames: [], subheadFrames: [], bodyFrames: [],
            quoteFrames: [], authorFrames: [], addressFrames: [],
            otherFrames: []
          };
          headings.push(recH);
          try { sepMap[recH.storyId + ":" + recH.paraIndex] = recH; } catch (eMap) {}
        } catch (ePS) {}
      }
    }

    if (!headings.length) {
      progress.close();
      alert('В документе нет абзацев со стилем "' + cfg.headingStyle +
            '" на обычных страницах.');
      return;
    }

    // Сортировка: страница → вертикаль → колонка (x) → порядок обхода
    headings.sort(function (a, b) {
      if (a.pageIndex !== b.pageIndex) { return a.pageIndex - b.pageIndex; }
      if (a.y !== b.y) { return a.y - b.y; }
      if (a.x !== b.x) { return a.x - b.x; }
      return a.seq - b.seq;
    });

    var headingsByPage = {};
    for (var hIdx = 0; hIdx < headings.length; hIdx++) {
      var h = headings[hIdx];
      var key = h.pageIndex;
      if (!headingsByPage[key]) { headingsByPage[key] = []; }
      headingsByPage[key].push(h);
    }
    log("Найдено заголовков-разделителей: " + headings.length);

    // ---- 12.2 Поиск заголовка для произвольной точки документа --------------
    // На странице: ближайший заголовок ВЫШЕ точки (с допуском Y_TOL).
    // При равных условиях предпочитаем заголовок ИЗ ТОЙ ЖЕ КОЛОНКИ:
    // заголовок соседней колонки не должен перехватывать текст,
    // который идёт ниже него, но в другой колонке.
    // Если выше нет — первый на странице. Если на странице их нет —
    // последний заголовок до этой точки в документе.
    var X_TOL = 18; // допуск колоночного фильтра по горизонтали, pt

    function findHeadingForPoint(pageIndex, y, x) {
      var chosen = null;
      var pageHeads = headingsByPage[pageIndex];

      if (pageHeads && pageHeads.length) {
        var pool = [];
        for (var i = 0; i < pageHeads.length; i++) {
          var hh = pageHeads[i];
          if (hh.y <= y + Y_TOL) { pool.push(hh); } else { break; }
        }
        if (!pool.length) { return pageHeads[0]; }

        // Колоночный фильтр: оставляем заголовки, левый край которых
        // не правее левого края точки (с допуском).
        if (typeof x === "number") {
          var colPool = [];
          for (var c = 0; c < pool.length; c++) {
            if (pool[c].x <= x + X_TOL) { colPool.push(pool[c]); }
          }
          if (colPool.length) { pool = colPool; }
        }

        return pool[pool.length - 1]; // ближайший сверху (список отсортирован)
      }

      for (var j = 0; j < headings.length; j++) {
        var g = headings[j];
        if (g.pageIndex < pageIndex ||
            (g.pageIndex === pageIndex && g.y <= y + Y_TOL)) {
          chosen = g;
        } else {
          break;
        }
      }
      return chosen;
    }

    // ---- 12.3 Связи: сбор и копирование -------------------------------------
    var links = doc.links;
    stats.totalLinks = links.length;
    var items = [];

    for (var li = 0; li < links.length; li++) {
      var link = links[li];
      if (!link.isValid) { continue; }

      progress.set(15 + Math.round(25 * li / Math.max(1, links.length)),
                   "Анализ связей: " + (li + 1) + " из " + links.length);

      try {
        if (link.status && link.status !== LinkStatus.NORMAL) {
          stats.linksBadStatus++;
        }
      } catch (eSt) {}

      var fileObj = null;
      try {
        if (link.filePath) {
          fileObj = link.filePath instanceof File ? link.filePath : new File(link.filePath);
        }
      } catch (eFile) { fileObj = null; }
      if (!fileObj) { stats.linksNoFile++; }

      // поднимаемся по цепочке родителей до PageItem
      var parent = link.parent;
      var pageItem = null;
      while (parent && parent !== doc) {
        try {
          if (parent.hasOwnProperty("geometricBounds") &&
              parent.hasOwnProperty("parentPage")) {
            pageItem = parent;
            break;
          }
        } catch (ePI) {}
        parent = parent.parent;
      }

      if (!pageItem || !pageItem.parentPage) {
        stats.linksNoPage++;
        continue;
      }

      var gb;
      try { gb = pageItem.geometricBounds; } catch (eGB) { continue; }

      // Доля площади страницы, которую занимает объект: по ней отличаем
      // «открывающую полосу» от обычной иллюстрации внутри статьи.
      var pInfI = pageInfo(pageItem.parentPage);
      var itemH = Math.abs(gb[2] - gb[0]);
      var itemW = Math.abs(gb[3] - gb[1]);
      var coverage = 0;
      if (pInfI) {
        coverage = (itemH * itemW) / (pInfI.height * pInfI.width);
      }

      items.push({
        link: link,
        file: fileObj,
        pageRef: pageItem.parentPage,
        pageIndex: pageItem.parentPage.documentOffset,
        spread: pInfI ? pInfI.spread : -1,
        evenPage: pInfI ? pInfI.evenName : false,
        coverage: coverage,
        isOpener: coverage >= openerRatio,
        y: gb[0],
        x: gb[1],
        bottom: gb[2],
        right: gb[3]
      });
    }

    stats.itemsTotal = items.length;
    log("Связей всего: " + stats.totalLinks + "; объектов на страницах: " + items.length);

    // Порядок чтения: нумерация {nn} внутри статьи должна быть стабильной
    items.sort(function (a, b) {
      if (a.pageIndex !== b.pageIndex) { return a.pageIndex - b.pageIndex; }
      if (a.y !== b.y) { return a.y - b.y; }
      return a.x - b.x;
    });

    // Само копирование выполняется ПОСЛЕ разбора текста (см. 12.5): чтобы
    // отличить «открывающую полосу» от иллюстрации внутри статьи, нужно
    // знать, есть ли на странице текст какой-либо секции.

    // ---- 12.4 Текст: привязка в ПОРЯДКЕ ЧТЕНИЯ, по историям ------------------
    //
    // Вместо перебора фреймов идём по историям (story) и абзацам в порядке
    // чтения. Это устраняет три класса ошибок, из-за которых в основной
    // текст подмешивался текст из других фреймов:
    //   • Разделитель, стоящий в середине фрейма или колонки, теперь
    //     корректно ОТКРЫВАЕТ НОВУЮ секцию — текст после него больше
    //     не уезжает в RTF предыдущего заголовка.
    //   • Продолжение статьи в следующем фрейме наследует секцию потока,
    //     а не «прилипает» к чужому заголовку, оказавшемуся выше на странице.
    //   • Абзацы, разорванные на стыке фреймов, перебираются один раз
    //     на уровне истории и больше не задваиваются.
    if (exportText) {
      progress.set(62, "Разбор текста по историям…");

      var allStories = doc.stories;

      for (var si = 0; si < allStories.length; si++) {
        var st = allStories[si];

        if (si % 8 === 0) {
          progress.set(62 + Math.round(20 * si / Math.max(1, allStories.length)),
                       "Истории: " + si + " из " + allStories.length);
        }

        var paras;
        try { paras = st.paragraphs; } catch (eStory2) { continue; }
        if (!paras || !paras.length) { continue; }

        var sid = "";
        try { sid = String(st.id); } catch (eSid) { continue; }

        stats.storiesSeen++;

        // «Текущая секция» внутри истории: переключается разделителями.
        var curHeading = null;
        var lastPage = -1, lastY = 0, lastX = 0;
        seg.heading = null; seg.role = null; seg.buf = "";

        for (var qi = 0; qi < paras.length; qi++) {
          var pp;
          try { pp = paras[qi]; } catch (eGet2) { continue; }

          // 1) Разделитель в потоке: открывает новую секцию прямо здесь,
          //    даже если стоит в середине фрейма или колонки.
          var isSep = false;
          try { isSep = pp.appliedParagraphStyle === headingStyle; } catch (eHS2) {}
          if (isSep) {
            flushStorySeg();
            var sepKey = sid + ":" + pp.index;
            if (sepMap[sepKey]) { curHeading = sepMap[sepKey]; }
            continue; // сам текст разделителя в файл не идёт
          }

          var pText = "";
          try { pText = pp.contents; } catch (eTx2) { pText = ""; }
          if (!pText || !trim(pText).length) { continue; }

          var sNameEarly = "";
          try { sNameEarly = pp.appliedParagraphStyle.name || ""; } catch (eNmE) {}

          // 1a) Исключённые стили (рубрика, колонтитул, колонцифра…):
          //     пропускаем БЕЗ сброса сегмента, чтобы основной текст
          //     до и после такого абзаца остался единым куском.
          if (matchesAny(sNameEarly, excludeMatchers)) {
            stats.excludedParas++;
            continue;
          }

          // 2) Позиция именно этого абзаца, а не верха целого фрейма.
          var pPage = -1, pY = 0, pX = 0;
          var posOk = false;
          try {
            if (pp.insertionPoints.length > 0) {
              var pFrames = pp.insertionPoints[0].parentTextFrames;
              if (pFrames.length > 0 && pFrames[0].parentPage) {
                pPage = pFrames[0].parentPage.documentOffset;
                var pgb = pFrames[0].geometricBounds;
                pX = pgb[1];
                pY = pp.lines.length > 0 ? pp.lines[0].baseline : pgb[0];
                posOk = true;
              }
            }
          } catch (ePos) {}

          if (!posOk) {
            // Абзац в overset или на монтажном столе: не теряем его,
            // относим к текущей секции на последней известной позиции.
            if (curHeading && lastPage >= 0) {
              pPage = lastPage; pY = lastY; pX = lastX;
            } else {
              continue;
            }
          }
          lastPage = pPage; lastY = pY; lastX = pX;

          // 3) Целевая секция: текущая из потока,
          //    иначе — геометрический поиск (с колоночным фильтром).
          var target = curHeading;
          if (!target) {
            target = findHeadingForPoint(pPage, pY, pX);
          }
          if (!target) { continue; }

          var sName = sNameEarly;
          var role = roleForStyle(sName, roleRules);
          if (!role) {
            stats.unknownStyleParas++;
            var keyU = sName || "(без имени)";
            unknownStyleNames[keyU] = (unknownStyleNames[keyU] || 0) + 1;
            if (includeOther) { role = "other"; }
          }
          if (!role) {
            // Нераспознанный стиль просто пропускается и НЕ разрывает
            // текущий сегмент: следующий абзац той же роли продолжит
            // тот же кусок текста, а не начнёт новый.
            continue;
          }

          // 4) Склеиваем подряд идущие абзацы одной роли одной секции.
          if (seg.heading !== target || seg.role !== role) {
            flushStorySeg();
            seg.heading = target;
            seg.role = role;
            seg.page = pPage;
            seg.y = pY;
            seg.story = sid;
          }
          if (pPage >= 0) { pageHasSectionText[pPage] = true; }
          seg.buf += String(pText);
        }

        flushStorySeg();
      }

      // ---- 12.5 Запись RTF ---------------------------------------------------
      //
      // ГЛАВНОЕ ПРАВИЛО СБОРКИ: сегменты одной истории (story) всегда стоят
      // ПОДРЯД. Сортировка по координатам «вперемешку» недопустима — из-за
      // неё текст одного фрейма прерывался вставкой из другого.
      //
      // Поэтому каждая история получает «якорь» — позицию своего ПЕРВОГО
      // сегмента в этом списке. Списки упорядочиваются по якорям (страница,
      // вертикаль, порядок обхода), а сегменты внутри истории — по seq,
      // то есть строго в порядке чтения.
      function sortFramesByPosition(frames) {
        if (!frames || !frames.length) { return; }

        var anchorSeq = {};
        var anchorPage = {};
        var anchorY = {};
        var iSp;
        for (iSp = 0; iSp < frames.length; iSp++) {
          var frA = frames[iSp];
          var keyA = frA.story == null ? "?" : String(frA.story);
          if (anchorSeq[keyA] === undefined || frA.seq < anchorSeq[keyA]) {
            anchorSeq[keyA] = frA.seq;
            anchorPage[keyA] = frA.pageIndex;
            anchorY[keyA] = frA.y;
          }
        }

        frames.sort(function (a, b) {
          var ka = a.story == null ? "?" : String(a.story);
          var kb = b.story == null ? "?" : String(b.story);
          if (ka !== kb) {
            if (anchorPage[ka] !== anchorPage[kb]) { return anchorPage[ka] - anchorPage[kb]; }
            if (anchorY[ka] !== anchorY[kb]) { return anchorY[ka] - anchorY[kb]; }
            return anchorSeq[ka] - anchorSeq[kb];
          }
          return a.seq - b.seq;
        });
      }

      function appendFrameBlock(frames, buffer) {
        if (!frames || !frames.length) { return buffer; }
        var wroteAny = false;
        for (var iFB = 0; iFB < frames.length; iFB++) {
          var fr = frames[iFB];
          if (!fr || !fr.text || !trim(fr.text).length) { continue; }
          if (buffer !== "" && (iFB === 0 || wroteAny)) {
            buffer += "\r\r"; // пустая строка между блоками и фреймами
          }
          buffer += String(fr.text);
          wroteAny = true;
        }
        return buffer;
      }

      for (var h2 = 0; h2 < headings.length; h2++) {
        var hObj = headings[h2];

        progress.set(84 + Math.round(14 * h2 / Math.max(1, headings.length)),
                     "Запись RTF: " + (h2 + 1) + " из " + headings.length);

        var fileContents = "";
        var headingText = "";
        try {
          headingText = hObj.para && hObj.para.contents !== undefined
            ? hObj.para.contents : hObj.text;
        } catch (eHT) {
          headingText = hObj.text;
        }

        if (trim(headingText).length) {
          fileContents = String(headingText); // разделитель всегда первым
        }

        for (var ro = 0; ro < fileOrder.length; ro++) {
          var field = ROLE_FIELD[fileOrder[ro]];
          sortFramesByPosition(hObj[field]);
          fileContents = appendFrameBlock(hObj[field], fileContents);
        }

        if (!trim(fileContents).length) {
          stats.emptyRanges++;
          continue;
        }

        var folderName2 = getSafeName(hObj.text);
        try {
          saveTextToFile(rootFolder, folderName2, hObj.text, fileContents);
          stats.textFiles++;
        } catch (eWrite) {
          log("ОШИБКА записи RTF: " + folderName2 + " — " + eWrite.message);
        }
      }
      log("Создано RTF-файлов: " + stats.textFiles);
      log("Абзацев исключено по списку: " + stats.excludedParas);

      var unkList = [];
      for (var un in unknownStyleNames) {
        if (unknownStyleNames.hasOwnProperty(un)) {
          unkList.push(un + " (" + unknownStyleNames[un] + ")");
        }
      }
      if (unkList.length) {
        log("Стили вне списка ролей — не попали в файлы: " + unkList.join("; "));
      }
    }

    // ---- 12.5b Подписи к фото: источник «что изображено» ---------------------
    //
    // ExtendScript не анализирует пиксели, поэтому содержимое кадра берётся
    // из двух надёжных источников: подписи к фото в самой вёрстке и
    // XMP-метаданных файла (описание/заголовок/ключевые слова).
    var captions = []; // { page, top, bottom, left, right, text }

    if (renameImages && captionMatchers.length) {
      progress.set(80, "Сбор подписей к фото…");
      var capFrames = doc.textFrames;

      for (var cf = 0; cf < capFrames.length; cf++) {
        var cfr = capFrames[cf];
        if (!cfr.isValid) { continue; }

        var cPage = null;
        try { cPage = cfr.parentPage; } catch (eCP) { cPage = null; }
        if (!cPage) { continue; }

        var cParas;
        try { cParas = cfr.paragraphs; } catch (eCPar) { continue; }
        if (!cParas || !cParas.length) { continue; }

        var capText = [];
        for (var cp = 0; cp < cParas.length; cp++) {
          var cName = "";
          try { cName = cParas[cp].appliedParagraphStyle.name || ""; } catch (eCN) {}
          if (!matchesAny(cName, captionMatchers)) { continue; }
          var cTx = "";
          try { cTx = cParas[cp].contents; } catch (eCT) { cTx = ""; }
          if (trim(cTx).length) { capText.push(String(cTx)); }
        }
        if (!capText.length) { continue; }

        var cgb;
        try { cgb = cfr.geometricBounds; } catch (eCG) { continue; }

        captions.push({
          page: cPage.documentOffset,
          top: cgb[0], left: cgb[1], bottom: cgb[2], right: cgb[3],
          text: capText.join(" ")
        });
      }
      log("Найдено подписей к фото: " + captions.length);
    }

    // Ближайшая подпись к кадру: приоритет — подпись ПОД изображением
    // с горизонтальным перекрытием, затем любая ближайшая в радиусе.
    function findCaptionFor(item) {
      if (!captions.length) { return null; }

      var best = null, bestScore = 1e9;
      var iTop = item.y, iLeft = item.x;
      var iBottom = item.bottom, iRight = item.right;

      for (var i = 0; i < captions.length; i++) {
        var c = captions[i];
        if (c.page !== item.pageIndex) { continue; }

        // горизонтальное перекрытие кадра и подписи
        var overlap = Math.min(iRight, c.right) - Math.max(iLeft, c.left);
        var vGap;
        if (c.top >= iBottom) {
          vGap = c.top - iBottom;          // подпись под кадром
        } else if (c.bottom <= iTop) {
          vGap = (iTop - c.bottom) * 1.6;  // над кадром — менее вероятно
        } else {
          vGap = 0;                        // подпись внутри/поверх кадра
        }
        if (vGap > captionMaxDist) { continue; }
        if (overlap <= 0) { continue; }    // подпись не под этим кадром

        var score = vGap - Math.min(overlap, 200) * 0.05;
        if (score < bestScore) { bestScore = score; best = c; }
      }
      return best;
    }

    // Имя файла «по содержанию»: подпись → XMP → исходное имя.
    function describeItem(item, headingRec, indexInSection) {
      var caption = "", source = "";
      var i;

      for (i = 0; i < renameSources.length && !caption.length; i++) {
        var src = renameSources[i];
        if (src === "caption") {
          var capRec = findCaptionFor(item);
          if (capRec) {
            caption = summarize(capRec.text, 7);
            if (caption.length) { source = "подпись"; }
          }
        } else if (src === "xmp") {
          var xmpTx = xmpDescription(item.link);
          if (trim(xmpTx).length) {
            caption = summarize(xmpTx, 7);
            if (caption.length) { source = "XMP"; }
          }
        } else if (src === "orig") {
          var origName = "";
          try {
            origName = item.file ? (item.file.displayName || item.file.name) : "";
          } catch (eON) {}
          var dotO = origName.lastIndexOf(".");
          if (dotO > 0) { origName = origName.substring(0, dotO); }
          // «DSC_0042», «IMG 1204» и прочие камерные имена бесполезны
          if (origName.length && !/^(dsc|img|image|photo|foto|p|_)?[\s_\-]*\d{2,}$/i.test(trim(origName))) {
            caption = summarize(origName.replace(/[_\-]+/g, " "), 7);
            if (caption.length) { source = "имя файла"; }
          }
        }
      }

      var origBase = "";
      try {
        origBase = item.file ? (item.file.displayName || item.file.name) : "";
        var dotB = origBase.lastIndexOf(".");
        if (dotB > 0) { origBase = origBase.substring(0, dotB); }
      } catch (eOB) {}

      var pageName = String(item.pageIndex + 1);
      try {
        if (item.pageRef && item.pageRef.name) { pageName = String(item.pageRef.name); }
      } catch (ePN) {}

      var tokens = {
        nn: (indexInSection < 10 ? "0" : "") + indexInSection,
        section: summarize(headingRec ? headingRec.text : "", 6),
        caption: caption,
        page: pageName,
        orig: origBase,
        source: source
      };
      if (item.isOpener && !caption.length) {
        tokens.caption = "открывающее фото";
        source = source || "полоса";
      }

      return {
        name: buildImageName(renameTemplate, tokens, renameMaxLen, translitNames),
        source: source || "заголовок"
      };
    }

    // ---- 12.6 Копирование файлов с учётом «открывающей полосы» ---------------
    //
    // Классическая вёрстка: статья открывается фотографией на всю полосу
    // (обычно чётная, левая страница разворота), а заголовок стоит уже на
    // СЛЕДУЮЩЕЙ, нечётной странице. Геометрический поиск «ближайший
    // заголовок выше» относил такое фото к ПРЕДЫДУЩЕЙ статье.
    //
    // Правило look-ahead применяется, только если совпало всё сразу:
    //   • на странице фото нет ни одного заголовка;
    //   • на этой странице нет текста ни одной секции (полоса «чистая»);
    //   • фото занимает существенную долю площади страницы (openerRatio);
    //   • на следующей странице есть заголовок в её верхней части.
    // Приоритет отдаётся заголовку на ТОМ ЖЕ развороте.
    function findHeadingForImage(item) {
      var geo = findHeadingForPoint(item.pageIndex, item.y, item.x);
      if (!lookAheadImages) { return geo; }

      // Если на странице фото есть собственные заголовки — ничего не меняем.
      var ownHeads = headingsByPage[item.pageIndex];
      if (ownHeads && ownHeads.length) { return geo; }

      // Полоса должна быть «чистой»: без текста других секций.
      if (pageHasSectionText[item.pageIndex]) { return geo; }

      // И достаточно крупной, чтобы считаться открывающей.
      if (!item.isOpener) { return geo; }

      for (var step = 1; step <= lookAheadPages; step++) {
        var nextIdx = item.pageIndex + step;
        var nextHeads = headingsByPage[nextIdx];
        if (!nextHeads || !nextHeads.length) { continue; }

        var cand = nextHeads[0]; // первый заголовок следующей страницы
        if (cand.yRatio > lookAheadTopZone) { break; } // стоит слишком низко

        var sameSpread = (item.spread >= 0 && cand.spread >= 0 &&
                          item.spread === cand.spread);
        if (lookAheadSameSpreadOnly && !sameSpread) { break; }

        stats.lookAhead++;
        log("Открывающая полоса: стр. " + (item.pageIndex + 1) +
            " (" + Math.round(item.coverage * 100) + "% площади" +
            (item.evenPage ? ", чётная" : "") + ")" +
            (sameSpread ? " — тот же разворот" : "") +
            " → «" + trim(cand.text) + "»");
        return cand;
      }

      return geo;
    }

    if (copyImages) {
      var copiedMap = {};     // дедупликация: «файл → папка»
      var sectionCounter = {}; // папка → порядковый номер изображения
      var renameRows = [];     // строки таблицы «было → стало»

      for (var k = 0; k < items.length; k++) {
        var info = items[k];

        progress.set(84 + Math.round(12 * k / Math.max(1, items.length)),
                     "Копирование файлов: " + (k + 1) + " из " + items.length);

        var headingForItem = findHeadingForImage(info);
        if (!headingForItem) { stats.skippedNoHeading++; continue; }
        if (!info.file || !info.file.exists) { stats.skippedNoFile++; continue; }

        var folderName = getSafeName(headingForItem.text);
        try {
          var mapKey = lc(info.file.fsName) + " -> " + lc(folderName);
          if (!copyEachInstance && copiedMap[mapKey]) {
            stats.reused++; // этот файл уже лежит в этой папке
            continue;
          }

          var newBase = null, nameSource = "";
          if (renameImages) {
            sectionCounter[folderName] = (sectionCounter[folderName] || 0) + 1;
            var described = describeItem(info, headingForItem, sectionCounter[folderName]);
            newBase = described.name;
            nameSource = described.source;
          }

          var destFile = getDestinationFile(rootFolder, folderName, info.file, newBase);
          info.file.copy(destFile);
          copiedMap[mapKey] = destFile.fsName;
          stats.copied++;

          if (renameImages) {
            stats.renamed++;
            if (nameSource === "подпись") { stats.namedByCaption++; }
            else if (nameSource === "XMP") { stats.namedByXmp++; }
            renameRows.push([
              folderName,
              String(info.pageIndex + 1),
              info.file.displayName || info.file.name,
              destFile.displayName || destFile.name,
              nameSource
            ]);
          }
        } catch (eCopy) {
          log("ОШИБКА копирования: " + info.file.fsName + " — " + eCopy.message);
        }
      }
      log("Файлов скопировано: " + stats.copied +
          "; повторы не копировались: " + stats.reused +
          "; открывающих полос перенесено вперёд: " + stats.lookAhead);

      if (renameImages) {
        log("Переименовано: " + stats.renamed +
            " (по подписи: " + stats.namedByCaption +
            ", по XMP: " + stats.namedByXmp + ")");
      }

      // Таблица «было → стало» для проверки и отката
      if (renameImages && writeRenameMap && renameRows.length) {
        try {
          var mapFile = new File(rootFolder.fsName + "/rename-map_" + timeStampForFile() + ".csv");
          mapFile.encoding = "UTF-8";
          if (mapFile.open("w")) {
            mapFile.write("\uFEFF");
            mapFile.write("Секция;Страница;Исходный файл;Новое имя;Источник имени\n");
            for (var rr = 0; rr < renameRows.length; rr++) {
              var row = renameRows[rr];
              var cells = [];
              for (var cc = 0; cc < row.length; cc++) {
                cells.push('"' + String(row[cc]).replace(/"/g, '""') + '"');
              }
              mapFile.write(cells.join(";") + "\n");
            }
            mapFile.close();
            log("Таблица переименований: " + mapFile.fsName);
          }
        } catch (eMapW) {
          log("ОШИБКА записи таблицы переименований: " + eMapW.message);
        }
      }
    }

    progress.set(100, "Готово");

  } catch (fatal) {
    progress.close();
    alert("Ошибка выполнения скрипта:\n" + fatal.message +
          (fatal.line ? "\nСтрока: " + fatal.line : ""));
    log("ФАТАЛЬНАЯ ОШИБКА: " + fatal.message);
    return;
  } finally {
    progress.close();
  }

  // ---------------------------------------------------------------------------
  // 13. Лог на диск
  // ---------------------------------------------------------------------------

  log("Завершено");

  if (writeLog) {
    try {
      var logFile = new File(rootFolder.fsName + "/export-log_" + timeStampForFile() + ".txt");
      logFile.encoding = "UTF-8";
      if (logFile.open("w")) {
        logFile.write("﻿\n");
        for (var lg = 0; lg < logLines.length; lg++) {
          logFile.write(logLines[lg] + "\n");
        }
        logFile.close();
      }
    } catch (eLog) {}
  }

  // ---------------------------------------------------------------------------
  // 14. Финальный отчёт
  // ---------------------------------------------------------------------------

  var summary =
    "Готово.\n" +
    "Секций (заголовков): " + headings.length + "\n" +
    "Связей в документе: " + stats.totalLinks + "\n" +
    "Объектов на обычных страницах: " + stats.itemsTotal + "\n" +
    "— скопировано файлов: " + stats.copied + "\n" +
    "— открывающих полос отнесено к следующей странице: " + stats.lookAhead + "\n" +
    (renameImages
      ? "— переименовано: " + stats.renamed +
        " (по подписи: " + stats.namedByCaption +
        ", по XMP: " + stats.namedByXmp + ")\n"
      : "") +
    "— повторов не копировалось: " + stats.reused + "\n" +
    "— без подходящего заголовка: " + stats.skippedNoHeading + "\n" +
    "— нет файла на диске (URL, библиотека и т.п.): " + stats.skippedNoFile + "\n" +
    "— связи без файлов (на этапе сбора): " + stats.linksNoFile + "\n" +
    "— без корректного PageItem/parentPage: " + stats.linksNoPage + "\n" +
    "— связи со статусом «не в норме»: " + stats.linksBadStatus + "\n" +
    "Историй с текстом обработано: " + stats.storiesSeen + "\n" +
    "RTF-файлов создано: " + stats.textFiles + "\n" +
    "Абзацев исключено по списку: " + stats.excludedParas + "\n" +
    "Абзацев вне списка ролей: " + stats.unknownStyleParas +
    (writeLog ? "\n\nЛог: export-log_" + timeStampForFile() + ".txt" : "");

  alert(summary);

  if (openFolder) {
    try {
      if (Folder.fs === "Windows") {
        rootFolder.execute();
      } else {
        system.callSystem('open "' + rootFolder.fsName + '"');
      }
    } catch (eOpen) {}
  }
})();
