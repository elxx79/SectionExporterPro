// Лёгкий токенизатор JavaScript/ExtendScript для подсветки кода.
// Работает построчно (в нашем скрипте нет блочных комментариев и
// многострочных строк), поддерживает regex-литералы через эвристику
// «значимого» предыдущего токена.

export type TokenType =
  | "base"
  | "comment"
  | "string"
  | "keyword"
  | "number"
  | "func"
  | "global"
  | "prop"
  | "regex"
  | "op";

export interface Token {
  type: TokenType;
  text: string;
}

const KEYWORDS = new Set([
  "function", "var", "return", "if", "else", "for", "while", "do", "try",
  "catch", "finally", "throw", "new", "in", "of", "typeof", "instanceof",
  "break", "continue", "switch", "case", "default", "this", "null", "true",
  "false", "undefined", "void", "delete",
]);

// Хост-объекты InDesign / ExtendScript / ScriptUI
const GLOBALS = new Set([
  "app", "File", "Folder", "Window", "alert", "prompt", "confirm", "Date",
  "String", "Number", "Boolean", "Math", "RegExp", "Array", "Object", "JSON",
  "LinkStatus", "ScriptLanguage", "Error", "isNaN", "parseInt", "parseFloat",
  "system", "$",
]);

const TOKEN_CLASS: Record<TokenType, string> = {
  base: "tk-b",
  comment: "tk-c",
  string: "tk-s",
  keyword: "tk-k",
  number: "tk-n",
  func: "tk-f",
  global: "tk-g",
  prop: "tk-p",
  regex: "tk-r",
  op: "tk-o",
};

export function tokenClass(type: TokenType): string {
  return TOKEN_CLASS[type];
}

// После этих токенов «/» считается началом regex-литерала, а не делением.
function canStartRegex(prev: Token | null): boolean {
  if (!prev) return true;
  if (prev.type === "op") return true;
  if (prev.type === "keyword" &&
      ["return", "typeof", "case", "in", "of", "delete", "void", "new", "instanceof"].includes(prev.text)) {
    return true;
  }
  return false;
}

const IDENT = /[A-Za-z_$]/;
const IDENT_PART = /[A-Za-z0-9_$]/;

export function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let last: Token | null = null;

  const push = (type: TokenType, text: string) => {
    const t: Token = { type, text };
    tokens.push(t);
    if (type !== "op" || !/^\s+$/.test(text)) last = t;
  };

  while (i < line.length) {
    const ch = line[i];

    // пробелы
    if (ch === " " || ch === "\t") {
      let j = i;
      while (j < line.length && (line[j] === " " || line[j] === "\t")) j++;
      push("base", line.slice(i, j));
      i = j;
      continue;
    }

    // однострочный комментарий
    if (ch === "/" && line[i + 1] === "/") {
      push("comment", line.slice(i));
      break;
    }

    // regex-литерал
    if (ch === "/" && canStartRegex(last) && line[i + 1] !== "=") {
      let j = i + 1;
      let ok = false;
      while (j < line.length) {
        const c = line[j];
        if (c === "\\") { j += 2; continue; }
        if (c === "/") { ok = true; break; }
        if (c === "\n") break;
        j++;
      }
      if (ok && j > i + 1) {
        let k = j + 1;
        while (k < line.length && /[gimsuy]/.test(line[k])) k++;
        push("regex", line.slice(i, k));
        i = k;
        continue;
      }
      // не regex — обычный оператор деления
      push("op", ch);
      i++;
      continue;
    }

    // строки
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\") { j += 2; continue; }
        if (line[j] === ch) { j++; break; }
        j++;
      }
      push("string", line.slice(i, j));
      i = j;
      continue;
    }

    // числа
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < line.length && /[0-9a-fA-FxX._]/.test(line[j])) j++;
      push("number", line.slice(i, j));
      i = j;
      continue;
    }

    // идентификаторы
    if (IDENT.test(ch)) {
      let j = i;
      while (j < line.length && IDENT_PART.test(line[j])) j++;
      const word = line.slice(i, j);
      let k = j;
      while (k < line.length && line[k] === " ") k++;
      const prevNonWs = tokens.filter((t) => t.type !== "base").pop();
      if (KEYWORDS.has(word)) {
        push("keyword", word);
      } else if (GLOBALS.has(word)) {
        push("global", word);
      } else if (line[k] === "(") {
        push("func", word);
      } else if (prevNonWs && prevNonWs.text === "." && prevNonWs.type === "op") {
        push("prop", word);
      } else {
        push("base", word);
      }
      i = j;
      continue;
    }

    // операторы/пунктуация
    push("op", ch);
    i++;
  }

  return tokens;
}

export function tokenize(source: string): Token[][] {
  return source.replace(/\n$/, "").split("\n").map(tokenizeLine);
}
