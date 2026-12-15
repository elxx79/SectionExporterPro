import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileDown,
  Braces,
  Ruler,
} from "lucide-react";
import { tokenize, tokenClass } from "../lib/highlight";
import {
  SCRIPT,
  SCRIPT_FILE_NAME,
  SCRIPT_LINES,
  copyScript,
  downloadScript,
} from "../lib/scriptSource";

export default function CodeViewer() {
  const [copied, setCopied] = useState(false);
  const lines = useMemo(() => tokenize(SCRIPT), []);

  const onCopy = async () => {
    const ok = await copyScript();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <section id="code" className="relative mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-36">
      {/* заголовок секции */}
      <div className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.35em] text-accent">
            {"// исходный код"}
          </p>
          <h2 className="font-display text-4xl font-bold leading-[1.05] md:text-6xl">
            Один файл —<br />
            <span className="text-stroke">весь скрипт</span>
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-muted md:text-right">
          Без зависимостей, без плагинов — чистый ExtendScript (ES3).
          Сохраните файл как <span className="font-mono text-cream">.jsx</span> в
          папку Scripts Panel — и запускайте из палитры «Скрипты».
        </p>
      </div>

      {/* карточка с кодом */}
      <motion.div
        initial={{ opacity: 0, y: 48 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="overflow-hidden rounded-2xl border border-line bg-panel shadow-[0_40px_120px_-40px_rgba(255,61,127,0.25)]"
      >
        {/* тулбар */}
        <div className="flex flex-wrap items-center gap-3 border-b border-line bg-panel-2/70 px-4 py-3 md:px-6">
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          </div>
          <div className="flex items-center gap-2 font-mono text-xs text-cream">
            <FileCode2 className="h-4 w-4 text-accent" />
            {SCRIPT_FILE_NAME}
          </div>
          <span className="hidden rounded-full border border-line px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-muted sm:inline">
            ExtendScript ES3
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={onCopy}
              className="group inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 font-mono text-xs text-cream transition-colors hover:border-accent hover:text-accent"
              data-hover
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-mint" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Скопировано" : "Копировать"}
            </button>
            <button
              onClick={downloadScript}
              className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 font-mono text-xs font-medium text-white transition-transform hover:scale-[1.03] active:scale-95"
              data-hover
            >
              <Download className="h-3.5 w-3.5" />
              Скачать .jsx
            </button>
          </div>
        </div>

        {/* тело кода */}
        <div className="code-scroll code-body max-h-[70vh] overflow-auto bg-[#0d0b14]">
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((tokens, i) => (
                <tr key={i} className="group/line hover:bg-white/[0.025]">
                  <td className="sticky left-0 w-12 select-none border-r border-line/60 bg-[#0d0b14] pr-3 text-right align-top font-mono text-[11px] leading-[1.72] text-faint/70">
                    {i + 1}
                  </td>
                  <td className="whitespace-pre pl-4 pr-6 align-top">
                    {tokens.length === 0 ? (
                      <span>&nbsp;</span>
                    ) : (
                      tokens.map((t, j) => (
                        <span key={j} className={tokenClass(t.type)}>
                          {t.text}
                        </span>
                      ))
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* мини-факты под кодом */}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            icon: Ruler,
            value: String(SCRIPT_LINES),
            label: "строк с подробными комментариями",
          },
          {
            icon: Braces,
            value: "ES3",
            label: "совместимость CS6 → последние CC",
          },
          {
            icon: FileDown,
            value: "1 файл",
            label: "никаких внешних библиотек и плагинов",
          },
        ].map((f) => (
          <div
            key={f.label}
            className="flex items-center gap-4 rounded-xl border border-line bg-panel-2/50 px-5 py-4"
          >
            <f.icon className="h-5 w-5 shrink-0 text-accent" />
            <div>
              <div className="font-display text-lg font-bold">{f.value}</div>
              <div className="text-xs text-muted">{f.label}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
