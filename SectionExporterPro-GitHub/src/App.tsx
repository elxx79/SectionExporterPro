import { motion } from "framer-motion";
import { ArrowUp, Download, FileCode2 } from "lucide-react";
import Cursor from "./components/Cursor";
import Hero from "./components/Hero";
import Improvements from "./components/Improvements";
import Workflow from "./components/Workflow";
import CodeViewer from "./components/CodeViewer";
import SpecSheet from "./components/SpecSheet";
import Faq from "./components/Faq";
import { downloadScript, SCRIPT_LINES } from "./lib/scriptSource";
import { REPO_URL } from "./lib/repo";
import GitHubMark from "./components/GitHubMark";

const ease = [0.22, 1, 0.36, 1] as const;

function FinalCta() {
  return (
    <section className="relative overflow-hidden border-t border-line">
      <div className="grid-paper pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[460px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/15 blur-[140px]" />
      <div className="relative mx-auto max-w-7xl px-5 py-28 text-center md:px-10 md:py-40">
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="mb-6 font-mono text-xs uppercase tracking-[0.35em] text-accent"
        >
          {"// один файл · ноль зависимостей"}
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease }}
          className="mx-auto max-w-4xl font-display text-[clamp(2.2rem,6.5vw,5rem)] font-black leading-[1.02]"
        >
          ЗАБЕРИТЕ СКРИПТ <span className="text-stroke">И РАЗЛОЖИТЕ</span> НОМЕР{" "}
          <span className="text-accent">ПО ПАПКАМ</span>
        </motion.h2>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.15, ease }}
          className="mt-12 flex flex-wrap items-center justify-center gap-4"
        >
          <button
            onClick={downloadScript}
            className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full bg-accent px-10 py-5 font-display text-base font-bold text-white transition-transform hover:scale-[1.04] active:scale-95"
            data-hover
          >
            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            <Download className="h-5 w-5" />
            Скачать SectionExporterPro.jsx
          </button>
          <a
            href="#code"
            className="inline-flex items-center gap-3 rounded-full border border-line px-10 py-5 font-display text-base font-bold transition-colors hover:border-cream"
            data-hover
          >
            <FileCode2 className="h-5 w-5 text-accent" />
            {SCRIPT_LINES} строк кода
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-3 rounded-full border border-line px-10 py-5 font-display text-base font-bold transition-colors hover:border-cream"
            data-hover
          >
            <GitHubMark className="h-5 w-5" />
            Репозиторий на GitHub
          </a>
        </motion.div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line bg-ink-2/60">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-5 py-10 md:flex-row md:px-10">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent font-display text-xs font-black text-white">
            S
          </span>
          <div className="leading-tight">
            <div className="font-display text-xs font-bold tracking-wide">SECTION EXPORTER PRO · v2.5</div>
            <div className="font-mono text-[10px] tracking-[0.25em] text-faint">
              ДЛЯ ВЕРСТАЛЬЩИКОВ, РЕДАКЦИЙ И ПРОДАКШН-СТУДИЙ
            </div>
          </div>
        </div>
        <div className="flex items-center gap-6 font-mono text-[11px] uppercase tracking-widest text-faint">
          <span>ExtendScript · InDesign CS6 → CC</span>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="flex items-center gap-2 text-muted transition-colors hover:text-accent"
            data-hover
          >
            <GitHubMark className="h-3.5 w-3.5" />
            Репозиторий
          </a>
          <a
            href="#top"
            className="flex items-center gap-2 text-muted transition-colors hover:text-accent"
            data-hover
          >
            Наверх <ArrowUp className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <div id="top" className="noise relative min-h-screen bg-ink text-cream">
      <Cursor />
      <Hero />
      <Improvements />
      <Workflow />
      <CodeViewer />
      <SpecSheet />
      <Faq />
      <FinalCta />
      <Footer />
    </div>
  );
}
