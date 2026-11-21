"""Checks every USDZ with Pixar's UsdValidation framework (usd-core, pinned in
requirements-tools.txt, installed by `make setup` into .tools/venv): every registered validator
(USDZ package layout and 64-byte alignment, file extensions, encapsulation, material bindings,
shader compliance, stage metadata...) must report no error or warning. Adds the AR Quick Look
rules the framework leaves out: Y up, metres, triangulated meshes, PNG/JPEG textures only.

    .tools/venv/Scripts/python -I scripts/assets/check_usdz.py apps/site/public/assets
"""

import sys
import zipfile
from pathlib import Path

from pxr import Usd, UsdGeom, UsdValidation

REGISTRY = UsdValidation.ValidationRegistry()
VALIDATORS = REGISTRY.GetOrLoadAllValidators()


def check(path: Path) -> list[str]:
    stage = Usd.Stage.Open(str(path))
    ctx = UsdValidation.ValidationContext(VALIDATORS)
    problems = []
    for err in ctx.Validate(stage):
        if err.GetType() in (UsdValidation.ValidationErrorType.Error, UsdValidation.ValidationErrorType.Warn):
            problems.append(f"{err.GetName()}: {err.GetMessage()}")
    if UsdGeom.GetStageUpAxis(stage) != UsdGeom.Tokens.y:
        problems.append("up axis is not Y")
    if UsdGeom.GetStageMetersPerUnit(stage) != 1.0:
        problems.append("metersPerUnit is not 1")
    meshes = [UsdGeom.Mesh(p) for p in stage.Traverse() if p.IsA(UsdGeom.Mesh)]
    if not meshes:
        problems.append("no mesh")
    for m in meshes:
        counts = m.GetFaceVertexCountsAttr().Get()
        if not counts or any(c != 3 for c in counts):
            problems.append("faces are not triangles")
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        if not names or not names[0].endswith((".usda", ".usdc")):
            problems.append("first entry is not the root layer")
        for n in names[1:]:
            if not n.lower().endswith((".png", ".jpg", ".jpeg")):
                problems.append(f"unsupported file for Quick Look: {n}")
    return problems


def main(folder: str) -> int:
    files = sorted(Path(folder).glob("*.usdz"))
    if not files:
        print(f"no .usdz in {folder}", file=sys.stderr)
        return 1
    bad = 0
    for f in files:
        problems = check(f)
        if problems:
            bad += 1
            print(f"FAIL {f.name}: {'; '.join(problems[:5])}")
    print(f"usdz: {len(files) - bad}/{len(files)} pass {len(VALIDATORS)} USD validators + Quick Look rules")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "apps/site/public/assets"))
