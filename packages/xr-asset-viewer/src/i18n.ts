/** Built-in UI strings (EN/ES). Pages may override any of them with attributes (ar-label…). */
export type Lang = 'en' | 'es';

const en = {
  view3d: 'View in 3D',
  ar: 'View in your space',
  quickLook: 'View in AR',
  vr: 'Enter VR',
  room: 'Enter the VR room',
  exit: 'Exit',
  photo: 'Take photo',
  loading: 'Loading 3D model…',
  error: 'The 3D model could not be loaded. The picture and data stay available.',
  modes: 'View modes',
  help3d: 'Drag or use the arrow keys to turn the model, + and − to zoom, Home to reset.',
  helpAr:
    'AR: point your phone at the floor, tap to place, tap again to move, use two fingers to turn or resize.',
  helpVr:
    'VR: point and press the trigger (or pinch) on the floor to teleport, on a model to pick it up; push the stick to turn.',
  helpQuickLook: 'AR opens in Quick Look on this device.',
  noXr: 'This browser offers no AR or VR here. The 3D view works everywhere.',
  searching: 'Move your phone slowly to find the floor…',
  ready: 'Tap to place the model.',
  placed: 'Placed. Tap to move, two fingers to turn or resize.',
  size: 'Real size',
  scale: 'Scale',
  viewerLabel: '3D view of {name}. Arrow keys turn it, plus and minus zoom.',
};

export type Key = keyof typeof en;

const es: Record<Key, string> = {
  view3d: 'Ver en 3D',
  ar: 'Ver en tu espacio',
  quickLook: 'Ver en RA',
  vr: 'Entrar en RV',
  room: 'Entrar en la sala de RV',
  exit: 'Salir',
  photo: 'Tomar foto',
  loading: 'Cargando el modelo 3D…',
  error: 'No se pudo cargar el modelo 3D. La imagen y los datos siguen disponibles.',
  modes: 'Modos de vista',
  help3d:
    'Arrastra o usa las flechas para girar el modelo, + y − para acercar, Inicio para volver.',
  helpAr:
    'RA: apunta el teléfono al suelo, toca para colocar, vuelve a tocar para moverlo y usa dos dedos para girarlo o cambiar su tamaño.',
  helpVr:
    'RV: apunta y pulsa el gatillo (o pellizca) en el suelo para teletransportarte o en un modelo para cogerlo; empuja la palanca para girar.',
  helpQuickLook: 'La RA se abre en Quick Look en este dispositivo.',
  noXr: 'Este navegador no ofrece RA ni RV aquí. La vista 3D funciona en todos.',
  searching: 'Mueve el teléfono despacio para encontrar el suelo…',
  ready: 'Toca para colocar el modelo.',
  placed: 'Colocado. Toca para moverlo y usa dos dedos para girarlo o cambiar su tamaño.',
  size: 'Tamaño real',
  scale: 'Escala',
  viewerLabel: 'Vista 3D de {name}. Las flechas lo giran; más y menos acercan.',
};

export const STRINGS: Record<Lang, Record<Key, string>> = { en, es };

export function pickLang(value: string | null | undefined): Lang {
  return value?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function tr(lang: Lang, key: Key, vars: Record<string, string> = {}): string {
  return STRINGS[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
}
