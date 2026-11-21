/** llms.txt (common sheet §2.7; plays the role of u082-llms-txt-gen): a plain index for agents. */
import type { APIRoute } from 'astro';
import { loadAssets } from '../lib/assets.ts';

export const GET: APIRoute = ({ site }) => {
  const u = (p: string) => new URL(p, site).toString();
  const lines = loadAssets().map(
    (a) =>
      `- [${a.name.en}](${u(`/en/assets/${a.id}/`)}): ${a.alt.en} ${String(a.stats.triangles)} triangles, glb ${u(`/${a.files.glb}`)}, usdz ${u(`/${a.files.usdz}`)}.`,
  );
  return new Response(
    `# XR Showroom\n\n> A web gallery of CC0 low-poly assets you can view in 3D, place in your room with WebXR AR, open in AR Quick Look or walk among in WebXR VR, from a link and without an app. Built around the <xr-asset-viewer> web component.\n\n## Assets\n\n${lines.join('\n')}\n\n## Pages\n\n- [VR room](${u('/en/vr-room/')})\n- [Component documentation](${u('/en/component/')})\n- [How it is made](${u('/en/about/')})\n`,
    { headers: { 'content-type': 'text/plain; charset=utf-8' } },
  );
};
