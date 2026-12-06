// Matcher de Testing Library para un `ScoreChip` por su texto (`86/100`): el número y `/100` van en nodos distintos,
// así que `getByText("86/100")` no lo encuentra (openspec: color-scores-sitewide).
export function scoreChipText(text: string) {
  return (_content: string, element: Element | null) =>
    element?.getAttribute("data-testid") === "score-chip" && element.textContent === text;
}
