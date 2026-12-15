import { motion } from "framer-motion";
import { Play, Settings2, FolderSearch, PackageOpen } from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const STEPS = [
  {
    icon: Play,
    num: "01",
    title: "Запустите",
    text: "Откройте документ и запустите SectionExporterPro.jsx из палитры «Скрипты». Документ используется только для чтения.",
  },
  {
    icon: Settings2,
    num: "02",
    title: "Настройте",
    text: "В диалоге выберите стиль-разделитель и роли стилей. Умолчания уже разумные — почти всегда можно просто нажать «Запустить».",
  },
  {
    icon: FolderSearch,
    num: "03",
    title: "Укажите папку",
    text: "Выберите корневую папку. Скрипт сам найдёт заголовки, связи, текстовые фреймы и покажет прогресс по каждому этапу.",
  },
  {
    icon: PackageOpen,
    num: "04",
    title: "Заберите результат",
    text: "Папки с именами заголовков: внутри — файлы изображений и RTF с текстом материала для Word. Рядом — подробный лог операций.",
  },
];

export default function Workflow() {
  return (
    <section id="workflow" className="relative border-y border-line bg-ink-2/60">
      <div className="mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-36">
        <div className="mb-14 text-center">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.35em] text-accent">
            {"// как это работает"}
          </p>
          <h2 className="font-display text-4xl font-bold leading-[1.05] md:text-6xl">
            Четыре шага — <span className="text-stroke">и всё по папкам</span>
          </h2>
        </div>

        <div className="relative grid grid-cols-1 gap-10 md:grid-cols-2 xl:grid-cols-4 xl:gap-6">
          {/* пунктирная ось на широких экранах */}
          <div className="pointer-events-none absolute left-0 right-0 top-7 hidden border-t border-dashed border-line xl:block" />
          {STEPS.map((s, i) => (
            <motion.div
              key={s.num}
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.6, delay: i * 0.12, ease }}
              className="relative"
            >
              <div className="relative z-10 mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/40 bg-ink shadow-[0_0_32px_rgba(255,61,127,0.25)]">
                <s.icon className="h-6 w-6 text-accent" />
              </div>
              <div className="mb-2 flex items-baseline gap-3">
                <span className="font-display text-3xl font-black text-faint/60">{s.num}</span>
                <h3 className="font-display text-lg font-bold">{s.title}</h3>
              </div>
              <p className="max-w-xs text-[13px] leading-relaxed text-muted">{s.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
