// Единый источник правды: сам .jsx подключается как сырая строка (Vite ?raw),
// поэтому код на странице и файл для скачивания никогда не расходятся.
import scriptRaw from "../script/SectionExporterPro.jsx?raw";

export const SCRIPT: string = scriptRaw;

export const SCRIPT_FILE_NAME = "SectionExporterPro.jsx";

export const SCRIPT_LINES = SCRIPT.replace(/\n$/, "").split("\n").length;

export function downloadScript(): void {
  // BOM помогает ExtendScript правильно распознать UTF-8 (кириллица в строках)
  const blob = new Blob(["﻿" + SCRIPT], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = SCRIPT_FILE_NAME;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export async function copyScript(): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(SCRIPT);
    return true;
  } catch {
    // Фолбэк для окружений, где Clipboard API недоступен (iframe и т.п.)
    try {
      const ta = document.createElement("textarea");
      ta.value = SCRIPT;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
