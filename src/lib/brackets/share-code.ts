import { bracketRounds, type BracketLayout, type BracketPick } from "./seed";

// Lo elegido en un cuadro, como texto corto para la referencia de su imagen para compartir (openspec: add-anonymous-bracket-share-image).
// Quien juega sin cuenta no tiene cuadro en el servidor: la imagen se arma con los participantes del torneo y este código, como «Mi voto»
// en un duelo. Cada cruce, en el orden de las rondas, vale 0 (sin ganador o pase directo), 1 (gana el de arriba) o 2 (gana el de abajo);
// se empaquetan de a tres por carácter. Funciones puras: el servidor nunca confía en el código, lo vuelve a jugar sobre el cuadro.

const ALPHABET = "0123456789abcdefghijklmnopq"; // 27 = 3³
const PER_CHAR = 3;

function digitsOf(rounds: ReturnType<typeof bracketRounds>): number[] {
  return rounds.flat().map((match) => {
    if (match.bye || match.winner === null) return 0;
    return match.winner === match.a ? 1 : 2;
  });
}

/** El código de las elecciones que siguen en pie. */
export function encodeBracketPicks(items: readonly string[], picks: readonly BracketPick[], layout: BracketLayout = "knockout"): string {
  const digits = digitsOf(bracketRounds(items, picks, layout));
  let code = "";
  for (let index = 0; index < digits.length; index += PER_CHAR) {
    const value = (digits[index] ?? 0) * 9 + (digits[index + 1] ?? 0) * 3 + (digits[index + 2] ?? 0);
    code += ALPHABET[value];
  }
  return code;
}

/**
 * Las elecciones de un código, o `null` si no encaja con el cuadro: largo distinto, un carácter que no es del alfabeto, un ganador en un
 * cruce que todavía no tiene a sus dos participantes o en un pase directo, o relleno distinto de 0. Ronda por ronda, porque quién llega a
 * un cruce depende de lo elegido antes.
 */
export function decodeBracketPicks(items: readonly string[], code: string, layout: BracketLayout = "knockout"): BracketPick[] | null {
  const total = bracketRounds(items, [], layout).flat().length;
  if (code.length !== Math.ceil(total / PER_CHAR)) return null;
  const digits: number[] = [];
  for (const char of code) {
    const value = ALPHABET.indexOf(char);
    if (value < 0) return null;
    digits.push(Math.floor(value / 9), Math.floor(value / 3) % 3, value % 3);
  }
  if (digits.slice(total).some((digit) => digit !== 0)) return null;

  const picks: BracketPick[] = [];
  let offset = 0;
  for (let index = 0; ; index++) {
    const round = bracketRounds(items, picks, layout)[index];
    if (!round) break;
    for (const match of round) {
      const digit = digits[offset++]!;
      if (digit === 0) continue;
      if (match.bye || match.a === null || match.b === null) return null;
      picks.push({ round: match.round, slot: match.slot, winner: digit === 1 ? match.a : match.b });
    }
  }
  return picks;
}
