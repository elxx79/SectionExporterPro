import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  Download,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Activity,
} from "lucide-react";
import { downloadScript, SCRIPT_LINES } from "../lib/scriptSource";
import { REPO_URL } from "../lib/repo";
import GitHubMark from "./GitHubMark";

const ease = [0.22, 1, 0.36, 1] as const;

const LINKS_ROWS = [
  { name: "img_1204.tif", page: 12, ok: true },
  { name: "photo_07.psd", page: 13, ok: true },
  { name: "cover_final.pdf", page: 14, ok: true },
  { name: "scan_old.eps", page: 15, ok: false },
  { name: "portrait_a3.tif", page: 16, ok: true },
];

const FOLDER_ROWS = [
  { name: "История района", files: 8, rtf: true, indent: 1 },
  { name: "Портрет недели", files: 6, rtf: true, indent: 1 },
  { name: "Точка на карте", files: 10, rtf: true, indent: 1 },
];

function LinksPanel() {
  return (
    <div
      className="floaty w-[300px] rounded-xl border border-line bg-panel/95 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] backdrop-blur"
      style={{ "--tilt": "-2deg" } as React.CSSProperties}
    >
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Layers className="h-3.5 w-3.5 text-accent" />
        <span className="font-mono text-[11px] uppercase tracking-widest text-cream">Связи</span>
        <span className="ml-auto rounded-full bg-white/5 px-2 py-0.5 font-mono text-[10px] text-muted">24</span>
      </div>
      <div className="p-2">
        {LINKS_ROWS.map((r, i) => (
          <motion.div
            key={r.name}
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.7 + i * 0.12, duration: 0.5, ease }}
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-white/[0.04]"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-accent/40 to-violet/40">
              <ImageIcon className="h-3.5 w-3.5 text-cream" />
            </div>
            <span className="font-mono text-[11px] text-cream">{r.name}</span>
            <span className="ml-auto font-mono text-[10px] text-faint">стр. {r.page}</span>
            <span className={`h-1.5 w-1.5 rounded-full ${r.ok ? "bg-mint" : "bg-amber"}`} />
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function FolderPanel() {
  return (
    <div
      className="floaty w-[320px] rounded-xl border border-line bg-panel/95 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] backdrop-blur"
      style={{ "--tilt": "1.5deg", animationDelay: "-3.5s" } as React.CSSProperties}
    >
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <FolderOpen className="h-3.5 w-3.5 text-amber" />
        <span className="font-mono text-[11px] uppercase tracking-widest text-cream">ЭКСПОРТ_ЖУРНАЛА</span>
      </div>
      <div className="p-2">
        {FOLDER_ROWS.map((r, i) => (
          <motion.div
            key={r.name}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 1.0 + i * 0.15, duration: 0.5, ease }}
            className="px-2 py-1.5"
          >
            <div className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-amber" />
              <span className="text-[12px] font-medium">{r.name}</span>
              <span className="ml-auto rounded-full bg-accent/15 px-2 py-0.5 font-mono text-[10px] text-accent">
                {r.files} файлов
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2 pl-8">
              <FileText className="h-3.5 w-3.5 text-sky" />
              <span className="font-mono text-[10.5px] text-muted">{r.name}.rtf</span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-faint">unicode</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

const MARQUEE_ITEMS = [
  "папки по заголовкам",
  "unicode-rtf для word",
  "стилевые роли без кода",
  "лог операций utf-8",
  "диалог настроек scriptui",
  "внешний конфиг редакции",
  "дедупликация копий",
  "безопасные имена файлов",
];

export default function Hero() {
  return (
    <header className="relative overflow-hidden">
      {/* фон: сетка + свечения */}
      <div className="grid-paper pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -left-40 top-24 h-[420px] w-[420px] rounded-full bg-accent/25 blur-[140px]" />
      <div className="pointer-events-none absolute -right-32 top-64 h-[380px] w-[380px] rounded-full bg-violet/25 blur-[140px]" />

      {/* навигация */}
      <nav className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-6 md:px-10">
        <a href="#top" className="flex items-center gap-3" data-hover>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent font-display text-sm font-black text-white shadow-[0_0_28px_rgba(255,61,127,0.5)]">
            S
          </span>
          <span className="leading-tight">
            <span className="block font-display text-[13px] font-bold tracking-wide">SECTION EXPORTER</span>
            <span className="block font-mono text-[10px] tracking-[0.3em] text-muted">PRO · V2.5</span>
          </span>
        </a>
        <div className="hidden items-center gap-8 font-mono text-xs uppercase tracking-widest text-muted lg:flex">
          <a href="#features" className="link-underline hover:text-cream" data-hover>Улучшения</a>
          <a href="#workflow" className="link-underline hover:text-cream" data-hover>Процесс</a>
          <a href="#code" className="link-underline hover:text-cream" data-hover>Код</a>
          <a href="#config" className="link-underline hover:text-cream" data-hover>Конфиг</a>
          <a href="#faq" className="link-underline hover:text-cream" data-hover>FAQ</a>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            data-hover
            title="Исходный код на GitHub"
            className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2.5 font-mono text-xs text-cream transition-colors hover:border-cream"
          >
            <GitHubMark className="h-4 w-4" />
            <span className="hidden sm:inline">GitHub</span>
          </a>
          <button
            onClick={downloadScript}
            className="group inline-flex items-center gap-2 rounded-full border border-accent/60 bg-accent/10 px-5 py-2.5 font-mono text-xs font-medium text-accent transition-all hover:bg-accent hover:text-white"
            data-hover
          >
            <Download className="h-3.5 w-3.5 transition-transform group-hover:translate-y-0.5" />
            Скачать .jsx
          </button>
        </div>
      </nav>

      {/* основной блок */}
      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 gap-14 px-5 pb-20 pt-14 md:px-10 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:pb-28 lg:pt-20">
        <div>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease }}
            className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-line bg-panel/70 px-4 py-2 backdrop-blur"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-mint" />
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted">
              Adobe InDesign · ExtendScript · v2.5
            </span>
          </motion.div>

          <h1 className="font-display font-black leading-[0.98]">
            <motion.span
              initial={{ opacity: 0, y: 60 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.1, ease }}
              className="text-stroke block text-[clamp(2.6rem,7.5vw,6.2rem)]"
            >
              ЭКСПОРТЁР
            </motion.span>
            <motion.span
              initial={{ opacity: 0, y: 60 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.22, ease }}
              className="block text-[clamp(2.6rem,7.5vw,6.2rem)]"
            >
              СЕКЦИЙ{" "}
              <span className="relative inline-block text-accent">
                PRO
                <ArrowUpRight className="absolute -right-8 top-1 hidden h-7 w-7 text-accent md:block" strokeWidth={2.5} />
              </span>
            </motion.span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.38, ease }}
            className="mt-7 max-w-xl text-[15px] leading-relaxed text-muted md:text-base"
          >
            Универсальная версия скрипта для верстальщиков и редакций:
            находит все связанные файлы и текст, определяет, к какому
            заголовку-разделителю они относятся, и раскладывает всё по папкам.
            Теперь — с диалогом настроек, Unicode-RTF, логом и внешним конфигом.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.5, ease }}
            className="mt-9 flex flex-wrap items-center gap-4"
          >
            <button
              onClick={downloadScript}
              className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full bg-accent px-8 py-4 font-display text-sm font-bold text-white transition-transform hover:scale-[1.03] active:scale-95"
              data-hover
            >
              <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              <Download className="h-4 w-4" />
              Скачать скрипт
            </button>
            <a
              href="#code"
              className="inline-flex items-center gap-3 rounded-full border border-line px-8 py-4 font-display text-sm font-bold text-cream transition-colors hover:border-cream"
              data-hover
            >
              Смотреть код
              <ArrowDown className="h-4 w-4" />
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.7 }}
            className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 font-mono text-[11px] uppercase tracking-widest text-faint"
          >
            <span><span className="text-cream">{SCRIPT_LINES}</span> строк</span>
            <span className="h-3 w-px bg-line" />
            <span><span className="text-cream">7</span> стилевых ролей</span>
            <span className="h-3 w-px bg-line" />
            <span>CS6 → CC</span>
            <span className="h-3 w-px bg-line" />
            <span><span className="text-cream">0</span> зашитых имён</span>
          </motion.div>
        </div>

        {/* схема: связи → папки */}
        <div className="relative hidden h-[540px] lg:block">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.55, ease }}
            className="absolute left-0 top-8"
          >
            <LinksPanel />
          </motion.div>

          {/* соединители */}
          <svg
            className="absolute left-[270px] top-0 h-full w-[160px]"
            viewBox="0 0 160 540"
            fill="none"
            preserveAspectRatio="none"
          >
            <path d="M0,120 C80,120 80,180 160,180" stroke="#ff3d7f" strokeOpacity="0.55" strokeWidth="1.5" className="dash-flow" />
            <path d="M0,230 C80,230 80,290 160,290" stroke="#7c5cff" strokeOpacity="0.55" strokeWidth="1.5" className="dash-flow" />
            <path d="M0,330 C80,330 80,400 160,400" stroke="#ffb454" strokeOpacity="0.45" strokeWidth="1.5" className="dash-flow" />
          </svg>

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.75, ease }}
            className="absolute right-0 top-28"
          >
            <FolderPanel />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 1.25, ease }}
            className="absolute bottom-6 left-10 flex items-center gap-3 rounded-xl border border-line bg-panel/90 px-4 py-3 backdrop-blur"
            style={{ transform: "rotate(-1.5deg)" }}
          >
            <Activity className="h-4 w-4 text-mint" />
            <div>
              <div className="font-mono text-[11px] text-cream">export-log_2026-02-11.txt</div>
              <div className="font-mono text-[9px] uppercase tracking-widest text-faint">UTF-8 · все операции и счётчики</div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* бегущая строка */}
      <div className="relative z-10 border-y border-line bg-panel-2/40 py-4 backdrop-blur">
        <div className="flex overflow-hidden">
          <div className="marquee-track flex shrink-0 items-center gap-10 whitespace-nowrap pr-10">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
              <span key={i} className="flex items-center gap-10 font-mono text-xs uppercase tracking-[0.3em] text-muted">
                {item}
                <span className="inline-block h-1.5 w-1.5 rotate-45 bg-accent/70" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
