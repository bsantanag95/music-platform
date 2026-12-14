import type { UserListSummary } from "@/lib/api/schemas/lists";

const PATHS = {
  private: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z",
  followers: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c0-3.5 2.9-6 6.5-6s6.500 2.500 6.500 6M16 4.300a3.500 3.500 0 0 1 0 6.400M18 14.500c2.100.800 3.500 2.800 3.500 5.500",
  public: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3c2.500 2.400 3.800 5.600 3.800 9s-1.300 6.600-3.800 9c-2.500-2.400-3.800-5.600-3.800-9s1.300-6.600 3.800-9",
} as const;

// Quién ve la lista, como ícono en la tarjeta de Mis listas (openspec: redesign-me-lists-phase2, D3): la palabra queda
// como nombre accesible y como `title`.
export function AudienceIcon({ audience, label }: { audience: UserListSummary["audience"]; label: string }) {
  return (
    <span role="img" aria-label={label} title={label} className="inline-flex">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden>
        <path d={PATHS[audience]} />
      </svg>
    </span>
  );
}
