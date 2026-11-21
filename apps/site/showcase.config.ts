/**
 * showcase.config.ts (common sheet §5): what this showcase is, validated with zod at build time.
 * The layout, the root page and the about page read it; change the piece here, not in templates.
 */
import { z } from 'zod';

const config = z.object({
  name: z.string().min(1),
  locales: z.array(z.enum(['en', 'es'])).min(1),
  defaultLocale: z.enum(['en', 'es']),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  links: z.object({ repo: z.url(), pack: z.url() }),
  /** Repository links appear on the site only once the repository is public (ADR 0007). */
  repoPublic: z.boolean(),
  metrics: z.array(z.enum(['pipeline', 'first_frame', 'lighthouse', 'tests'])).min(1),
});

export const SHOWCASE = config.parse({
  name: 'XR Showroom',
  locales: ['en', 'es'],
  defaultLocale: 'en',
  accent: '#0b6b66',
  links: {
    repo: 'https://github.com/Trysac/l54-webxr-galeria-assets',
    pack: 'https://github.com/Trysac/l35-blender-assets-as-code',
  },
  repoPublic: false,
  metrics: ['pipeline', 'first_frame', 'lighthouse', 'tests'],
});
