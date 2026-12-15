import { motion } from "framer-motion";
import {
  SlidersHorizontal,
  ListTree,
  FileText,
  Pilcrow,
  Activity,
  ShieldCheck,
  Files,
  FileCog,
  BookOpen,
  Tags,
} from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const FEATURES = [
  {
    icon: SlidersHorizontal,
    title: "Диалог настроек",
    text: "Стиль-разделитель, роли и опции выбираются в окне ScriptUI. Последний выбор запоминается — повторный запуск в одну кнопку.",
  },
  {
    icon: ListTree,
    title: "Ноль зашитых имён",
    text: "Роли задаются списками стилей через запятую. Префикс «~» ловит совпадение по любой части имени: «~цитата» найдёт и «Цитату нов.».",
  },
  {
    icon: FileText,
    title: "Unicode-RTF",
    text: "Весь текст вне ASCII экранируется как \\uNNNN и открывается в Word на любой локали. Windows-1251 больше не нужна.",
  },
  {
    icon: Pilcrow,
    title: "Точность до абзаца",
    text: "Текст идёт по абзацам в порядке чтения истории, а сегменты одной колонки в файле всегда стоят подряд — никаких чужих вставок.",
  },
  {
    icon: Tags,
    title: "Имена по содержанию",
    text: "Копии изображений получают осмысленные имена: подпись к фото из вёрстки, XMP-описание файла или заголовок статьи — по вашему шаблону.",
  },
  {
    icon: BookOpen,
    title: "Открывающая полоса",
    text: "Фото во всю страницу перед заголовком уходит в следующую статью, а не в предыдущую: учитывается разворот «чётная слева — нечётная справа».",
  },
  {
    icon: Activity,
    title: "Прогресс и лог",
    text: "Палитра с полосой прогресса в реальном времени и подробный UTF-8 лог рядом с папкой экспорта: каждая операция со временем.",
  },
  {
    icon: ShieldCheck,
    title: "Безопасные имена",
    text: "Запрещённые символы, зарезервированные имена Windows (CON, NUL, COM1…), хвостовые точки и длина 80 символов — под контролем.",
  },
  {
    icon: Files,
    title: "Дедупликация",
    text: "Один и тот же файл не копируется в одну папку дважды: повтор учитывается отдельным счётчиком, а не плодит копии _1, _2, _3.",
  },
  {
    icon: FileCog,
    title: "Внешний конфиг",
    text: "Файл SectionExporterPro.config.txt рядом со скриптом фиксирует настройки для всей редакции. Больше никто не правит код.",
  },
];

export default function Improvements() {
  return (
    <section id="features" className="relative mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-36">
      <div className="mb-14 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.35em] text-accent">
            {"// что улучшено"}
          </p>
          <h2 className="font-display text-4xl font-bold leading-[1.05] md:text-6xl">
            Стало<br />
            <span className="text-stroke-accent">универсальнее</span>
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-muted md:text-right">
          Исходный скрипт был «прошит» под конкретный журнал: имена стилей,
          кодировка, роли — всё в коде. Теперь это настраиваемый инструмент
          для любого издания.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {FEATURES.map((f, i) => (
          <motion.div
            key={f.title}
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.6, delay: (i % 4) * 0.08, ease }}
            className="group relative overflow-hidden rounded-2xl border border-line bg-panel p-6 transition-all duration-300 hover:-translate-y-1.5 hover:border-accent/50"
            data-hover
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-accent/0 blur-2xl transition-all duration-500 group-hover:bg-accent/20" />
            <div className="mb-6 flex items-start justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-panel-2 text-accent transition-colors duration-300 group-hover:border-accent group-hover:bg-accent group-hover:text-white">
                <f.icon className="h-5 w-5" />
              </span>
              <span className="font-mono text-xs text-faint">{String(i + 1).padStart(2, "0")}</span>
            </div>
            <h3 className="mb-2.5 font-display text-[15px] font-bold">{f.title}</h3>
            <p className="text-[13px] leading-relaxed text-muted">{f.text}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
