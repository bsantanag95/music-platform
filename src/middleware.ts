import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Los iconos del sitio (`src/app/{favicon.ico,icon.svg,apple-icon.png}`) se sirven en la raíz, sin idioma.
  matcher: ["/((?!api|_next|uploads|hero/|favicon\\.ico|icon\\.svg|apple-icon\\.png).*)"],
};
