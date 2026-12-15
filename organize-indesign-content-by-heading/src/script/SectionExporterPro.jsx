// =============================================================================
//  SECTION EXPORTER PRO  v2.0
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
//  Чем v2.0 отличается от исходной «зашитой» версии:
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
      copyImages: "true",
      exportText: "true",
      includeOther: "false",
      copyEachInstance: "false",
      writeLog: "true",
      openFolder: "false",
      yTolerance: "2",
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

  // К какой роли относится стиль с данным именем (или null — «не наша» роль)
  function roleForStyle(styleName, rules) {
    var n = lc(styleName);
    if (!n) { return null; }
    for (var i = 0; i < rules.length; i++) {
      var ms = rules[i].matchers;
      for (var j = 0; j < ms.length; j++) {
        if (ms[j].contains) {
          if (n.indexOf(ms[j].value) !== -1) { return rules[i].role; }
        } else if (n === ms[j].value) {
          return rules[i].role;
        }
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
    cfg.copyImages = String(cbImages.value);
    cfg.exportText = String(cbText.value);
    cfg.includeOther = String(cbOther.value);
    cfg.copyEachInstance = String(cbDup.value);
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

  function getDestinationFile(root, folderName, sourceFile) {
    var folder = ensureFolder(root, folderName);
    var baseName = sourceFile.displayName || sourceFile.name;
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
  var Y_TOL = parseFloat(cfg.yTolerance);
  if (isNaN(Y_TOL) || Y_TOL < 0) { Y_TOL = 2; }
  var copyImages = parseBool(cfg.copyImages);
  var exportText = parseBool(cfg.exportText);
  var includeOther = parseBool(cfg.includeOther);
  var copyEachInstance = parseBool(cfg.copyEachInstance);
  var writeLog = parseBool(cfg.writeLog);
  var openFolder = parseBool(cfg.openFolder);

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
  log("Section Exporter Pro v2.0 — старт");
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
    textFramesSeen: 0,
    unknownStyleParas: 0
  };

  try {

    // ---- 12.1 Собираем заголовки-разделители --------------------------------
    progress.set(2, "Поиск заголовков-разделителей…");

    var headings = [];
    var stories = doc.stories;
    var seqGlobal = 0;

    for (var s = 0; s < stories.length; s++) {
      var story = stories[s];
      var parasInStory;
      try { parasInStory = story.paragraphs; } catch (eStory) { continue; }

      for (var pi = 0; pi < parasInStory.length; pi++) {
        var para = parasInStory[pi];
        try {
          if (para.appliedParagraphStyle !== headingStyle) { continue; }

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

          headings.push({
            para: para,
            pageIndex: tf.parentPage.documentOffset,
            y: y,
            x: gbH[1],
            seq: seqGlobal++,
            text: para.contents,
            titleFrames: [], subheadFrames: [], bodyFrames: [],
            quoteFrames: [], authorFrames: [], addressFrames: [],
            otherFrames: []
          });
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
    // Если выше нет — первый на странице. Если на странице их нет —
    // последний заголовок до этой точки в документе.
    function findHeadingForPoint(pageIndex, y) {
      var chosen = null;
      var pageHeads = headingsByPage[pageIndex];

      if (pageHeads && pageHeads.length) {
        for (var i = 0; i < pageHeads.length; i++) {
          var hh = pageHeads[i];
          if (hh.y <= y + Y_TOL) { chosen = hh; } else { break; }
        }
        if (!chosen) { chosen = pageHeads[0]; }
        return chosen;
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

      items.push({
        link: link,
        file: fileObj,
        pageIndex: pageItem.parentPage.documentOffset,
        y: gb[0],
        x: gb[1]
      });
    }

    stats.itemsTotal = items.length;
    log("Связей всего: " + stats.totalLinks + "; объектов на страницах: " + items.length);

    if (copyImages) {
      var copiedMap = {}; // дедупликация: «файл → папка»
      for (var k = 0; k < items.length; k++) {
        var info = items[k];

        progress.set(40 + Math.round(20 * k / Math.max(1, items.length)),
                     "Копирование файлов: " + (k + 1) + " из " + items.length);

        var headingForItem = findHeadingForPoint(info.pageIndex, info.y);
        if (!headingForItem) { stats.skippedNoHeading++; continue; }
        if (!info.file || !info.file.exists) { stats.skippedNoFile++; continue; }

        var folderName = getSafeName(headingForItem.text);
        try {
          var mapKey = lc(info.file.fsName) + " -> " + lc(folderName);
          if (!copyEachInstance && copiedMap[mapKey]) {
            stats.reused++; // этот файл уже лежит в этой папке
            continue;
          }
          var destFile = getDestinationFile(rootFolder, folderName, info.file);
          info.file.copy(destFile);
          copiedMap[mapKey] = destFile.fsName;
          stats.copied++;
        } catch (eCopy) {
          log("ОШИБКА копирования: " + info.file.fsName + " — " + eCopy.message);
        }
      }
      log("Файлов скопировано: " + stats.copied +
          "; повторы не копировались: " + stats.reused);
    }

    // ---- 12.4 Текст: классификация на уровне абзаца --------------------------
    if (exportText) {
      progress.set(62, "Разбор текстовых фреймов…");

      var textFrames = doc.textFrames;
      var segSeq = 0;

      // Состояние текущего сегмента текста (объявлено один раз, вне цикла —
      // ExtendScript не любит объявления функций внутри блоков).
      var curRole = null;
      var buf = "";
      var segTarget = null;
      var segPage = 0;
      var segY = 0;

      function flushSeg() {
        if (curRole && segTarget && trim(buf).length) {
          segTarget[ROLE_FIELD[curRole]].push({
            pageIndex: segPage,
            y: segY,
            seq: segSeq++,
            text: buf
          });
        }
        buf = "";
      }

      for (var tfIdx = 0; tfIdx < textFrames.length; tfIdx++) {
        var tfr = textFrames[tfIdx];

        if (tfIdx % 25 === 0) {
          progress.set(62 + Math.round(20 * tfIdx / Math.max(1, textFrames.length)),
                       "Текстовые фреймы: " + tfIdx + " из " + textFrames.length);
        }

        if (!tfr.isValid) { continue; }

        var pageTF = null;
        try { pageTF = tfr.parentPage; } catch (ePP) { pageTF = null; }
        if (!pageTF) { continue; }

        var gbTF;
        try { gbTF = tfr.geometricBounds; } catch (eGBTF) { continue; }
        var yTopTF = gbTF[0];
        var pageIndexTF = pageTF.documentOffset;

        var frameParas;
        try { frameParas = tfr.paragraphs; } catch (ePar) { frameParas = null; }
        if (!frameParas || !frameParas.length) { continue; }

        stats.textFramesSeen++;

        var headingForText = findHeadingForPoint(pageIndexTF, yTopTF);
        if (!headingForText) { continue; }

        // Пробегаем абзацы и режем их на сегменты одной роли.
        // Так цитата внутри фрейма с основой попадёт в блок цитат,
        // а не «растворится» в основном тексте.
        segTarget = headingForText;
        segPage = pageIndexTF;
        segY = yTopTF;
        curRole = null;
        buf = "";

        for (var fp = 0; fp < frameParas.length; fp++) {
          var p;
          try { p = frameParas[fp]; } catch (eGet) { continue; }

          var isSeparator = false;
          try {
            if (p.appliedParagraphStyle === headingStyle) { isSeparator = true; }
          } catch (eHS) {}
          if (isSeparator) { continue; } // сам разделитель в текст не идёт

          var styleName = "";
          try { styleName = p.appliedParagraphStyle.name || ""; } catch (eNm) {}

          var pText = "";
          try { pText = p.contents; } catch (eTx) { pText = ""; }
          if (!pText || !trim(pText).length) { continue; }

          var role = roleForStyle(styleName, roleRules);
          if (!role) {
            stats.unknownStyleParas++;
            if (includeOther) { role = "other"; }
          }
          if (!role) {
            // нераспознанный абзац разрывает текущий сегмент
            flushSeg();
            curRole = null;
            continue;
          }
          if (role !== curRole) {
            flushSeg();
            curRole = role;
          }
          buf += String(pText);
        }
        flushSeg();
      }

      // ---- 12.5 Запись RTF ---------------------------------------------------
      function sortFramesByPosition(frames) {
        if (!frames || !frames.length) { return; }
        frames.sort(function (a, b) {
          if (a.pageIndex !== b.pageIndex) { return a.pageIndex - b.pageIndex; }
          if (a.y !== b.y) { return a.y - b.y; }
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
    "— повторов не копировалось: " + stats.reused + "\n" +
    "— без подходящего заголовка: " + stats.skippedNoHeading + "\n" +
    "— нет файла на диске (URL, библиотека и т.п.): " + stats.skippedNoFile + "\n" +
    "— связи без файлов (на этапе сбора): " + stats.linksNoFile + "\n" +
    "— без корректного PageItem/parentPage: " + stats.linksNoPage + "\n" +
    "— связи со статусом «не в норме»: " + stats.linksBadStatus + "\n" +
    "RTF-файлов создано: " + stats.textFiles + "\n" +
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
