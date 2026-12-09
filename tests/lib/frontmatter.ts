// Minimal YAML frontmatter reader for the structure tests.
// It handles the flat `key: value` lines that skills, agents, evals and OKF notes use.

export interface Parsed {
  data: Record<string, string>;
  body: string;
}

const BLOCK = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/;

export function parseFrontmatter(text: string): Parsed | null {
  const src = text.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = BLOCK.exec(src);
  if (!m) return null;
  const body = src.slice(m[0].length).replace(/^\n+/, '');
  const data: Record<string, string> = {};
  for (const line of m[1].split('\n')) {
    if (!line.trim() || line.startsWith(' ') || line.startsWith('#')) continue;
    const i = line.indexOf(':');
    if (i <= 0) continue;
    const key = line.slice(0, i).trim();
    let value = line.slice(i + 1).trim();
    if (value.length >= 2 && (value[0] === '"' || value[0] === "'") && value.at(-1) === value[0]) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }
  return { data, body };
}
