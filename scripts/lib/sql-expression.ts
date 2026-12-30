// Postgres guarda `(a AND b) AND c` como se escribió y, al restaurar, lo reescribe `a AND b AND c`. Es la misma condición, pero el texto
// cambia. Aquí se quitan solo esos paréntesis: los de un AND dentro de otro AND, o un OR dentro de otro OR.

/** Parte `text` por ` word ` fuera de paréntesis y de comillas. */
function splitTopLevel(text: string, word: string): string[] {
  const separator = ` ${word} `;
  const parts: string[] = [];
  let depth = 0;
  let quoted = false;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === "'") quoted = !quoted;
    if (quoted) continue;
    if (char === "(") depth++;
    else if (char === ")") depth--;
    else if (depth === 0 && text.startsWith(separator, i)) {
      parts.push(text.slice(start, i));
      i += separator.length - 1;
      start = i + 1;
    }
  }
  return [...parts, text.slice(start)];
}

/** Contenido de `(…)` si un solo par de paréntesis envuelve todo el texto. */
function unwrap(text: string): string | null {
  if (!text.startsWith("(")) return null;
  const end = closingParen(text, 0);
  return end === text.length - 1 ? text.slice(1, -1) : null;
}

function closingParen(text: string, open: number): number {
  let depth = 0;
  let quoted = false;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "'") quoted = !quoted;
    if (quoted) continue;
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

/** Aplica la regla dentro de cada grupo de paréntesis. */
function flattenGroups(text: string): string {
  let result = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "'") quoted = !quoted;
    const end = !quoted && text[i] === "(" ? closingParen(text, i) : -1;
    if (end === -1) {
      result += text[i];
      continue;
    }
    result += `(${flattenConditions(text.slice(i + 1, end))})`;
    i = end;
  }
  return result;
}

export function flattenConditions(text: string): string {
  let flat = flattenGroups(text);
  for (const [word, other] of [["AND", "OR"], ["OR", "AND"]] as const) {
    const parts = splitTopLevel(flat, word);
    if (parts.length === 1) continue;
    flat = parts
      .map((part) => {
        const inner = unwrap(part);
        // Con el otro operador dentro, los paréntesis deciden el orden: se quedan.
        return inner !== null && splitTopLevel(inner, word).length > 1 && splitTopLevel(inner, other).length === 1 ? inner : part;
      })
      .join(` ${word} `);
  }
  return flat;
}
