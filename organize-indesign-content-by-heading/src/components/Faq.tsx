import { motion } from "framer-motion";
import { CircleHelp } from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const QA = [
  {
    q: "Как установить скрипт?",
    a: "Скачайте .jsx и положите его в папку Scripts Panel: на macOS — /Applications/Adobe InDesign <версия>/Scripts/Scripts Panel, на Windows — %APPDATA%\\Adobe\\InDesign\\<версия>\\<локаль>\\Scripts\\Scripts Panel. Затем запустите двойным кликом из палитры «Скрипты» (Окно → Утилиты → Скрипты).",
  },
  {
    q: "Какие версии InDesign поддерживаются?",
    a: "Любые, где есть ExtendScript и ScriptUI: от CS6 до актуальных CC. Скрипт написан на ES3 сознательно — без синтаксиса, который старые версии не поймут.",
  },
  {
    q: "Скрипт что-то меняет в документе?",
    a: "Нет. Документ читается, но не изменяется: берутся только координаты объектов, стили, тексты и пути связей. Все записи — на диск: копии файлов, RTF-заметки и лог.",
  },
  {
    q: "Word показывал кракозябры в RTF. Исправлено?",
    a: "Да. Исходная версия полагалась на Windows-1251, что ломалось на других локалях. Теперь весь текст вне ASCII экранируется как \\uNNNN — кодировка файла больше не играет роли.",
  },
  {
    q: "У нас другие названия стилей. Править код?",
    a: "Нет. Соответствия задаются прямо в диалоге при запуске или один раз — в SectionExporterPro.config.txt для всей редакции. Префикс «~» ловит стили по фрагменту имени без учёта регистра.",
  },
  {
    q: "Одноимённые заголовки и повторные файлы — что будет?",
    a: "Секции с одинаковым именем делят одну папку, а RTF получают суффиксы _1, _2. Повторное размещение одного и того же файла не создаёт лишних копий — повтор просто считается в отчёте.",
  },
];

export default function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-36">
      <div className="mb-14 text-center">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.35em] text-accent">
          {"// вопросы"}
        </p>
        <h2 className="font-display text-4xl font-bold leading-[1.05] md:text-6xl">
          Частые <span className="text-stroke-accent">вопросы</span>
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {QA.map((item, i) => (
          <motion.div
            key={item.q}
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.55, delay: (i % 2) * 0.1, ease }}
            className="group rounded-2xl border border-line bg-panel p-6 transition-colors duration-300 hover:border-accent/40"
          >
            <div className="mb-3 flex items-center gap-3">
              <CircleHelp className="h-4 w-4 shrink-0 text-accent" />
              <h3 className="font-display text-[15px] font-bold">{item.q}</h3>
            </div>
            <p className="text-[13px] leading-relaxed text-muted">{item.a}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
