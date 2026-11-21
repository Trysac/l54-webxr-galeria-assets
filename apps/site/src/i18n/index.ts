/** Site dictionaries (ES/EN). Keys must match; tests/unit/i18n.test.ts checks parity. */
export type Locale = 'es' | 'en';
export const LOCALES: readonly Locale[] = SHOWCASE.locales;
import { SHOWCASE } from '../../showcase.config.ts';

export const REPO_URL = SHOWCASE.links.repo;
export const REPO_PUBLIC = SHOWCASE.repoPublic;

const en = {
  'site.name': 'XR Showroom',
  'site.tagline': 'Put low-poly assets in your room or walk among them in VR, from a link. No app.',
  'demo.band': 'Demo gallery · CC0 assets from the Trysac Low-Poly Sampler',
  skip: 'Skip to content',
  'nav.main': 'Main navigation',
  'nav.gallery': 'Gallery',
  'nav.room': 'VR room',
  'nav.component': 'Component',
  'nav.about': 'How it is made',
  'nav.lang': 'Español',
  'theme.toggle': 'Switch between light and dark theme',
  'home.lead':
    'Open an asset, then view it in 3D, place it on your floor (AR on Android Chrome), open it in Quick Look (iPhone) or walk around it in VR (Meta Quest browser).',
  'home.featured': 'Try it now',
  'home.all': 'All {n} assets',
  'home.filter': 'Filter by kit',
  'home.filterAll': 'All',
  'home.count': '{n} assets shown',
  'kit.NAT': 'Nature',
  'kit.SIE': 'Highland village',
  'kit.CMP': 'Camp',
  'card.tris': '{n} triangles',
  'card.size': '{kb} KB',
  'asset.data': 'Asset data',
  'asset.triangles': 'Triangles',
  'asset.bytes': 'glTF file',
  'asset.before': 'Before the pipeline',
  'asset.textures': 'Textures',
  'asset.materials': 'Materials',
  'asset.realSize': 'Real size (W × D × H)',
  'asset.license': 'Licence',
  'asset.kit': 'Kit',
  'asset.downloads': 'Files',
  'asset.glb': 'glTF binary (.glb)',
  'asset.usdz': 'USDZ for AR Quick Look',
  'asset.pack': 'From the Low-Poly Sampler {tag}',
  'asset.back': 'Back to the gallery',
  'asset.static': 'Picture and data stay available without WebGL or JavaScript.',
  'room.title': 'VR room',
  'room.lead':
    'All {n} assets on pedestals in a neutral room. In a Meta Quest browser, enter VR, teleport with the trigger or a pinch, pick a model up and turn it in your hand.',
  'room.list': 'In the room',
  'component.title': 'The <xr-asset-viewer> component',
  'component.lead':
    'One custom element: poster first, three.js only when the visitor opens the viewer, and only the buttons the device supports.',
  'component.example': 'Five-line integration',
  'component.attrs': 'Attributes',
  'component.events': 'Events',
  'component.npm': 'npm: @trysac/xr-asset-viewer (publication pending).',
  'about.title': 'How it is made',
  'about.metrics': 'Measured',
  'about.pipeline': 'Asset pipeline',
  'about.compat': 'Browser support',
  'compat.browser': 'Browser',
  'compat.mode': 'What it offers',
  'compat.verified': 'How it was checked',
  'licenses.title': 'Licences and credits',
  'privacy.title': 'Privacy',
  'a11y.title': 'Accessibility statement',
  'notfound.title': 'Page not found',
  'notfound.back': 'Back to the gallery',
  'footer.repo': 'Source code',
  'footer.made': 'Built by the Trysac factory. Code MIT, models CC0.',
  'footer.licenses': 'Licences',
  'footer.privacy': 'Privacy',
  'footer.a11y': 'Accessibility',
  'lang.choose': 'Choose a language',
} as const;

export type Key = keyof typeof en;

const es: Record<Key, string> = {
  'site.name': 'XR Showroom',
  'site.tagline': 'Pon assets low-poly en tu sala o recórrelos en RV desde un enlace. Sin app.',
  'demo.band': 'Galería de demostración · assets CC0 del Trysac Low-Poly Sampler',
  skip: 'Saltar al contenido',
  'nav.main': 'Navegación principal',
  'nav.gallery': 'Galería',
  'nav.room': 'Sala de RV',
  'nav.component': 'Componente',
  'nav.about': 'Cómo está hecho',
  'nav.lang': 'English',
  'theme.toggle': 'Cambiar tema claro u oscuro',
  'home.lead':
    'Abre un asset y míralo en 3D, colócalo en tu suelo (RA en Chrome para Android), ábrelo en Quick Look (iPhone) o camina a su alrededor en RV (navegador de Meta Quest).',
  'home.featured': 'Pruébalo ahora',
  'home.all': 'Los {n} assets',
  'home.filter': 'Filtrar por kit',
  'home.filterAll': 'Todos',
  'home.count': '{n} assets a la vista',
  'kit.NAT': 'Naturaleza',
  'kit.SIE': 'Pueblo de sierra',
  'kit.CMP': 'Campamento',
  'card.tris': '{n} triángulos',
  'card.size': '{kb} KB',
  'asset.data': 'Datos del asset',
  'asset.triangles': 'Triángulos',
  'asset.bytes': 'Archivo glTF',
  'asset.before': 'Antes del pipeline',
  'asset.textures': 'Texturas',
  'asset.materials': 'Materiales',
  'asset.realSize': 'Tamaño real (an × prof × al)',
  'asset.license': 'Licencia',
  'asset.kit': 'Kit',
  'asset.downloads': 'Archivos',
  'asset.glb': 'glTF binario (.glb)',
  'asset.usdz': 'USDZ para RA Quick Look',
  'asset.pack': 'Del Low-Poly Sampler {tag}',
  'asset.back': 'Volver a la galería',
  'asset.static': 'La imagen y los datos siguen disponibles sin WebGL ni JavaScript.',
  'room.title': 'Sala de RV',
  'room.lead':
    'Los {n} assets sobre pedestales en una sala neutra. En el navegador de Meta Quest, entra en RV, teletranspórtate con el gatillo o un pellizco, coge un modelo y gíralo en la mano.',
  'room.list': 'En la sala',
  'component.title': 'El componente <xr-asset-viewer>',
  'component.lead':
    'Un solo elemento: primero el póster, three.js solo cuando el visitante abre el visor y únicamente los botones que el dispositivo admite.',
  'component.example': 'Integración en cinco líneas',
  'component.attrs': 'Atributos',
  'component.events': 'Eventos',
  'component.npm': 'npm: @trysac/xr-asset-viewer (publicación pendiente).',
  'about.title': 'Cómo está hecho',
  'about.metrics': 'Medido',
  'about.pipeline': 'Pipeline de assets',
  'about.compat': 'Compatibilidad',
  'compat.browser': 'Navegador',
  'compat.mode': 'Qué ofrece',
  'compat.verified': 'Cómo se comprobó',
  'licenses.title': 'Licencias y créditos',
  'privacy.title': 'Privacidad',
  'a11y.title': 'Declaración de accesibilidad',
  'notfound.title': 'Página no encontrada',
  'notfound.back': 'Volver a la galería',
  'footer.repo': 'Código fuente',
  'footer.made': 'Hecho por la fábrica Trysac. Código MIT, modelos CC0.',
  'footer.licenses': 'Licencias',
  'footer.privacy': 'Privacidad',
  'footer.a11y': 'Accesibilidad',
  'lang.choose': 'Elige un idioma',
};

export const DICT: Record<Locale, Record<Key, string>> = { en, es };

export function t(locale: Locale, key: Key, vars: Record<string, string | number> = {}): string {
  return DICT[locale][key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

export function isLocale(v: string | undefined): v is Locale {
  return v === 'es' || v === 'en';
}
