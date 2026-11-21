/**
 * The 12 assets of the gallery (L54 §2: 4 per family). L36 and L37 do not exist yet, so the three
 * families are the three kits of the L35 Low-Poly Sampler v1.0.0 (ADR 0002). Names and alt text
 * are written here once; every number shown on the site comes from the pipeline (stats).
 */
export interface Source {
  id: string;
  /** L35 kit: NAT (nature), SIE (highland village), CMP (camp). */
  kit: 'NAT' | 'SIE' | 'CMP';
  /** Source glb in assets/source/, exported by L35 v1.0.0 (LOD0). */
  file: string;
  name: { es: string; en: string };
  alt: { es: string; en: string };
}

export const L35 = {
  repo: 'https://github.com/Trysac/l35-blender-assets-as-code',
  tag: 'v1.0.0',
  commit: 'ec456740ccf7fbbb9766f67201c558b1684e794d',
  license: 'CC0-1.0',
} as const;

export const SOURCES: readonly Source[] = [
  {
    id: 'nat-tree-pine',
    kit: 'NAT',
    file: 'SM_NAT_tree_pine_a.glb',
    name: { en: 'Pine', es: 'Pino' },
    alt: {
      en: 'Stylised low-poly pine: a brown faceted trunk under three stacked dark green cones.',
      es: 'Pino low-poly estilizado: tronco marrón facetado bajo tres conos verde oscuro apilados.',
    },
  },
  {
    id: 'nat-bush-flowering',
    kit: 'NAT',
    file: 'SM_NAT_bush_flowering_a.glb',
    name: { en: 'Flowering bush', es: 'Arbusto en flor' },
    alt: {
      en: 'Round green bush made of a few lumpy lobes, dotted with small red and yellow flowers.',
      es: 'Arbusto verde redondeado de pocos lóbulos irregulares, salpicado de pequeñas flores rojas y amarillas.',
    },
  },
  {
    id: 'nat-rock-medium',
    kit: 'NAT',
    file: 'SM_NAT_rock_medium_a.glb',
    name: { en: 'Medium rock', es: 'Roca mediana' },
    alt: {
      en: 'Grey faceted boulder, wider than tall, with a smaller pale stone at its side.',
      es: 'Roca gris facetada, más ancha que alta, con una piedra clara más pequeña a un lado.',
    },
  },
  {
    id: 'nat-stump',
    kit: 'NAT',
    file: 'SM_NAT_stump_a.glb',
    name: { en: 'Stump', es: 'Tocón' },
    alt: {
      en: 'Short dark brown tree stump with a pale cut top and three roots.',
      es: 'Tocón bajo marrón oscuro con la cara de corte clara y tres raíces.',
    },
  },
  {
    id: 'sie-well',
    kit: 'SIE',
    file: 'SM_SIE_well_a.glb',
    name: { en: 'Well', es: 'Pozo' },
    alt: {
      en: 'Round stone well with water inside, two wooden posts, a bucket and a small red gable roof.',
      es: 'Pozo de piedra redondo con agua, dos postes de madera, un balde y un pequeño techo rojo a dos aguas.',
    },
  },
  {
    id: 'sie-bench',
    kit: 'SIE',
    file: 'SM_SIE_bench_a.glb',
    name: { en: 'Bench', es: 'Banca' },
    alt: {
      en: 'Wooden bench with a plank seat and a backrest, resting on two stone blocks.',
      es: 'Banca de madera con asiento de tablas y respaldo, apoyada en dos bloques de piedra.',
    },
  },
  {
    id: 'sie-cantaro',
    kit: 'SIE',
    file: 'SM_SIE_cantaro_a.glb',
    name: { en: 'Clay jug', es: 'Cántaro' },
    alt: {
      en: 'Terracotta jug with a wide faceted belly and a narrow neck with a dark rim.',
      es: 'Cántaro de terracota de panza ancha y facetada, con cuello estrecho de borde oscuro.',
    },
  },
  {
    id: 'sie-wheelbarrow',
    kit: 'SIE',
    file: 'SM_SIE_wheelbarrow_a.glb',
    name: { en: 'Wheelbarrow', es: 'Carretilla' },
    alt: {
      en: 'Wooden wheelbarrow with a box tray, one wheel and two long handles.',
      es: 'Carretilla de madera con caja, una rueda y dos mangos largos.',
    },
  },
  {
    id: 'cmp-tent',
    kit: 'CMP',
    file: 'SM_CMP_tent_a.glb',
    name: { en: 'Tent', es: 'Carpa' },
    alt: {
      en: 'Ridge tent in cream canvas with a dark open entrance and guy ropes.',
      es: 'Carpa canadiense de lona crema con la entrada abierta y oscura y vientos tensados.',
    },
  },
  {
    id: 'cmp-campfire',
    kit: 'CMP',
    file: 'SM_CMP_campfire_a.glb',
    name: { en: 'Campfire', es: 'Fogata' },
    alt: {
      en: 'Ring of grey stones around crossed logs and a stylised orange flame.',
      es: 'Círculo de piedras grises alrededor de leños cruzados y una llama naranja estilizada.',
    },
  },
  {
    id: 'cmp-lantern',
    kit: 'CMP',
    file: 'SM_CMP_lantern_a.glb',
    name: { en: 'Lantern', es: 'Farol' },
    alt: {
      en: 'Small camping lantern: dark base and cap, glowing yellow glass and a handle on top.',
      es: 'Farol pequeño de campamento: base y tapa oscuras, vidrio amarillo encendido y asa arriba.',
    },
  },
  {
    id: 'cmp-map-table',
    kit: 'CMP',
    file: 'SM_CMP_map_table_a.glb',
    name: { en: 'Map table', es: 'Mesa de mapas' },
    alt: {
      en: 'Wooden table on splayed legs with a paper map and a small mug on top.',
      es: 'Mesa de madera de patas abiertas con un mapa de papel y una taza pequeña encima.',
    },
  },
];
