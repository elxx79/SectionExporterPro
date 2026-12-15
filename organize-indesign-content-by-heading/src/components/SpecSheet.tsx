import { motion } from "framer-motion";
import { ArrowRight, FileCog, FolderTree, History } from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const CONFIG_ROWS: Array<[string, string, string]> = [
  ["headingStyle", "Заг Руфо", "стиль-разделитель секций"],
  ["role.title", "Заголовок", "заголовок материала"],
  ["role.subhead", "Подзаг,Подзаголовок", "несколько имён через запятую"],
  ["role.body", "Основа,Основа без висяков", "основной текст"],
  ["role.quote", "~цитата", "~ — совпадение по части имени"],
  ["role.author", "Автор,Автор сжатый", "авторские строки"],
  ["role.address", "~адрес", "адресный блок"],
  ["copyImages", "true", "копировать связанные файлы"],
  ["exportText", "true", "писать notes в .rtf"],
  ["includeOther", "false", "складывать нераспознанное в «Прочее»"],
  ["copyEachInstance", "false", "копировать повторы одного файла"],
  ["writeLog", "true", "вести export-log рядом с папкой"],
  ["openFolder", "false", "открыть папку по завершении"],
  ["yTolerance", "2", "допуск привязки по вертикали, pt"],
  ["fileOrder", "title,subhead,body,quote,…", "порядок блоков в RTF"],
];

const CHANGELOG = [
  "prompt() заменён полноценным диалогом ScriptUI — выбор запоминается",
  "Стили внутри групп больше не теряются: поиск идёт через allParagraphStyles",
  "RTF экранируется в \\uNNNN — Word открывает файл на любой локали",
  "Текст классифицируется по абзацам, а не по целым фреймам",
  "Ошибки копирования и записи попадают в лог, а не глотаются молча",
  "Повторные размещения одного файла не создают лишних копий",
  "Имена CON, NUL, COM1 и хвостовые точки перестали ломать экспорт в Windows",
  "Палитра прогресса показывает, что происходит на больших документах",
];

export default function SpecSheet() {
  return (
    <section id="config" className="relative border-t border-line bg-ink-2/40">
      <div className="mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-36">
        <div className="mb-14 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-4 font-mono text-xs uppercase tracking-[0.35em] text-accent">
              {"// конфигурация"}
            </p>
            <h2 className="font-display text-4xl font-bold leading-[1.05] md:text-6xl">
              Настройки —<br />
              <span className="text-stroke">не трогая код</span>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted md:text-right">
            Файл <span className="font-mono text-cream">SectionExporterPro.config.txt</span> рядом
            со скриптом фиксирует настройки для всей редакции. Формат —
            простые пары «ключ = значение», решётка начинает комментарий.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* конфиг */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.7, ease }}
            className="overflow-hidden rounded-2xl border border-line bg-panel"
          >
            <div className="flex items-center gap-2.5 border-b border-line bg-panel-2/70 px-5 py-3.5">
              <FileCog className="h-4 w-4 text-accent" />
              <span className="font-mono text-xs text-cream">SectionExporterPro.config.txt</span>
              <span className="ml-auto font-mono text-[10px] uppercase tracking-widest text-faint">key = value</span>
            </div>
            <div className="max-h-[430px] overflow-auto p-5 font-mono text-[12.5px] leading-[2.05] code-scroll">
              {CONFIG_ROWS.map(([key, val, desc]) => (
                <div key={key} className="flex flex-wrap items-baseline gap-x-3">
                  <span className="text-accent">{key}</span>
                  <span className="text-faint">=</span>
                  <span className="text-amber">{val}</span>
                  <span className="text-faint/70">{"# "}{desc}</span>
                </div>
              ))}
            </div>
          </motion.div>

          <div className="flex flex-col gap-6">
            {/* дерево результата */}
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.7, delay: 0.1, ease }}
              className="overflow-hidden rounded-2xl border border-line bg-panel"
            >
              <div className="flex items-center gap-2.5 border-b border-line bg-panel-2/70 px-5 py-3.5">
                <FolderTree className="h-4 w-4 text-amber" />
                <span className="font-mono text-xs text-cream">Что окажется в папке экспорта</span>
              </div>
              <pre className="overflow-x-auto p-5 font-mono text-[12px] leading-[1.9] text-muted code-scroll">
{`ЭКСПОРТ_ЖУРНАЛА/
├─ `}<span className="text-amber">История района/</span>{`
│  ├─ `}<span className="text-cream">img_1204.tif</span>{`
│  ├─ `}<span className="text-cream">cover_final.pdf</span>{`
│  └─ `}<span className="text-sky">История района.rtf</span>{`
├─ `}<span className="text-amber">Портрет недели/</span>{`
│  ├─ `}<span className="text-cream">photo_07.psd</span>{`
│  └─ `}<span className="text-sky">Портрет недели.rtf</span>{`
└─ `}<span className="text-mint">export-log_2026-02-11_15-42.txt</span>
              </pre>
            </motion.div>

            {/* ченджлог */}
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.7, delay: 0.2, ease }}
              className="flex-1 overflow-hidden rounded-2xl border border-line bg-panel"
            >
              <div className="flex items-center gap-2.5 border-b border-line bg-panel-2/70 px-5 py-3.5">
                <History className="h-4 w-4 text-violet" />
                <span className="font-mono text-xs text-cream">1.x</span>
                <ArrowRight className="h-3.5 w-3.5 text-faint" />
                <span className="font-mono text-xs text-accent">2.0 — журнал изменений</span>
              </div>
              <ul className="divide-y divide-line/60 p-2">
                {CHANGELOG.map((c) => (
                  <li key={c} className="flex items-start gap-3 px-3 py-2.5 text-[13px] text-muted">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rotate-45 bg-accent/80" />
                    {c}
                  </li>
                ))}
              </ul>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
