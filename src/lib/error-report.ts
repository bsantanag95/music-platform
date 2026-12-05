// Aviso de un fallo de página (openspec: add-error-report-link, docs/05-features/error-reporting.md).
// Funciones puras que reciben solo los datos permitidos, nunca el objeto `Error`: así el mensaje y la traza
// no pueden colarse en lo que la persona envía.

/** Largo máximo con que se incluye la identificación del navegador. */
export const USER_AGENT_MAX_LENGTH = 300;

export interface ErrorReportData {
  /** `digest` que Next entrega para un error del servidor; `null` si el error no lo trae. */
  code: string | null;
  pathname: string;
  date: Date;
  userAgent: string;
}

/** Etiquetas ya traducidas al idioma de la interfaz. */
export interface ErrorReportLabels {
  code: string;
  page: string;
  date: string;
  browser: string;
  /** Pregunta final, tras la que queda sitio para que la persona cuente qué estaba haciendo. */
  activity: string;
}

/** Solo la ruta: en la consulta y el fragmento viajan tokens (verificación, restablecimiento, baja) y búsquedas. */
export function reportPath(pathname: string): string {
  return pathname.split(/[?#]/, 1)[0] || "/";
}

export function formatErrorReport(data: ErrorReportData, labels: ErrorReportLabels): string {
  const lines = [
    data.code ? `${labels.code}: ${data.code}` : null,
    `${labels.page}: ${reportPath(data.pathname)}`,
    `${labels.date}: ${data.date.toISOString()}`,
    `${labels.browser}: ${data.userAgent.slice(0, USER_AGENT_MAX_LENGTH)}`,
  ].filter((line) => line !== null);
  return `${lines.join("\n")}\n\n${labels.activity}\n`;
}

/** Enlace `mailto:` con asunto y cuerpo; los saltos de línea van como CRLF (RFC 6068). */
export function errorReportMailto(address: string, subject: string, body: string): string {
  const encodedBody = encodeURIComponent(body.replace(/\r?\n/g, "\r\n"));
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodedBody}`;
}

// Sin espacios, separadores de lista ni caracteres con significado en una URL `mailto:`.
const EMAIL_PATTERN = /^[^\s@<>"',;:?&#%/]+@[^\s@<>"',;:?&#%/]+\.[^\s@<>"',;:?&#%/]+$/;

/** Dirección configurada, o `null` si falta o no parece una dirección: entonces no se ofrece el correo. */
export function parseSupportEmail(raw: string | undefined): string | null {
  const value = raw?.trim() ?? "";
  return EMAIL_PATTERN.test(value) ? value : null;
}
