/**
 * Root page: picks /es/ or /en/ on the client (Pages has no server, common sheet §2.3): a remembered
 * choice first, then the browser languages. Without JS the page shows both links.
 */
import { chooseLocale } from '../lib/locale.ts';

let saved: string | null = null;
try {
  saved = localStorage.getItem('l54-locale');
} catch {
  saved = null;
}
location.replace(`/${chooseLocale(saved, navigator.languages)}/`);
