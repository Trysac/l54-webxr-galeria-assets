/**
 * USDZ for AR Quick Look, written directly (L54 §3; ADR 0003): one USDA layer with the mesh,
 * normals and `st` UVs, one UsdPreviewSurface reading the palette texture, packed in a stored
 * 64-byte-aligned ZIP. Deterministic: the same mesh gives the same bytes.
 */
import { zipStored } from './zip.ts';

export interface MeshData {
  /** xyz per vertex, metres, Y up. */
  positions: Float32Array | number[];
  normals: Float32Array | number[];
  /** glTF UVs (v grows downwards); flipped here to USD's `st` (t grows upwards). */
  uvs: Float32Array | number[];
  indices: Uint32Array | Uint16Array | number[];
}

/** Fixed-precision number for USDA: up to 6 decimals, no trailing zeros, no "-0". */
export function num(v: number): string {
  const r = Math.round(v * 1e6) / 1e6;
  if (Object.is(r, -0) || r === 0) return '0';
  return String(r);
}

function tuples(a: ArrayLike<number>, n: number, map?: (t: number[]) => number[]): string {
  const out: string[] = [];
  for (let i = 0; i + n <= a.length; i += n) {
    let t = Array.from({ length: n }, (_, k) => a[i + k] ?? 0);
    if (map) t = map(t);
    out.push(`(${t.map(num).join(', ')})`);
  }
  return out.join(', ');
}

export function safeName(id: string): string {
  const s = id.replace(/[^A-Za-z0-9_]/g, '_');
  return /^[A-Za-z_]/.test(s) ? s : `_${s}`;
}

export function usda(mesh: MeshData, name: string, texture = 'textures/palette.png'): string {
  const p = mesh.positions;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < p.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = p[i + k] ?? 0;
      lo[k] = Math.min(lo[k] ?? v, v);
      hi[k] = Math.max(hi[k] ?? v, v);
    }
  }
  const tri = mesh.indices.length / 3;
  const counts = Array.from({ length: tri }, () => '3').join(', ');
  const prim = safeName(name);
  return `#usda 1.0
(
    customLayerData = {
        string creator = "l54-webxr-galeria-assets scripts/assets/usdz.ts"
    }
    defaultPrim = "${prim}"
    metersPerUnit = 1
    upAxis = "Y"
)

def Xform "${prim}" (
    kind = "component"
)
{
    def Mesh "Mesh" (
        prepend apiSchemas = ["MaterialBindingAPI"]
    )
    {
        uniform bool doubleSided = 0
        float3[] extent = [${tuples(lo, 3)}, ${tuples(hi, 3)}]
        int[] faceVertexCounts = [${counts}]
        int[] faceVertexIndices = [${Array.from(mesh.indices).join(', ')}]
        rel material:binding = </${prim}/Materials/Palette>
        normal3f[] normals = [${tuples(mesh.normals, 3)}] (
            interpolation = "vertex"
        )
        point3f[] points = [${tuples(p, 3)}]
        texCoord2f[] primvars:st = [${tuples(mesh.uvs, 2, ([u = 0, v = 0]) => [u, 1 - v])}] (
            interpolation = "vertex"
        )
        uniform token orientation = "rightHanded"
        uniform token subdivisionScheme = "none"
    }

    def Scope "Materials"
    {
        def Material "Palette"
        {
            token outputs:surface.connect = </${prim}/Materials/Palette/Surface.outputs:surface>

            def Shader "Surface"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor.connect = </${prim}/Materials/Palette/Texture.outputs:rgb>
                float inputs:metallic = 0
                float inputs:roughness = 0.9
                token outputs:surface
            }

            def Shader "PrimvarST"
            {
                uniform token info:id = "UsdPrimvarReader_float2"
                string inputs:varname = "st"
                float2 outputs:result
            }

            def Shader "Texture"
            {
                uniform token info:id = "UsdUVTexture"
                asset inputs:file = @${texture}@
                token inputs:sourceColorSpace = "sRGB"
                float2 inputs:st.connect = </${prim}/Materials/Palette/PrimvarST.outputs:result>
                token inputs:wrapS = "clamp"
                token inputs:wrapT = "clamp"
                float3 outputs:rgb
            }
        }
    }
}
`;
}

export function usdz(mesh: MeshData, name: string, texturePng: Uint8Array): Uint8Array {
  const layer = new TextEncoder().encode(usda(mesh, name));
  return zipStored([
    { name: `${safeName(name)}.usda`, data: layer },
    { name: 'textures/palette.png', data: texturePng },
  ]);
}
