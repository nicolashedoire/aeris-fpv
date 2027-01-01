"""Identify the archived DJI library without installing, loading or running it."""
import hashlib
from pathlib import Path
import sys
import lief

DIGEST = "6102f3cca03b6b07877f2e83bc139264f2769337d98f66012b9060683fdd3e4f"


def describe(path):
    if path.stat().st_size != 15065048:
        raise ValueError("taille différente")
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError("empreinte différente")
    images = lief.MachO.parse(data)
    if images is None or images.size != 1:
        raise ValueError("format inattendu")
    image = images.at(0)
    return {
        "architecture": image.header.cpu_type.name,
        "type": image.header.file_type.name,
        "sections": len(image.sections),
        "has_code_signature": image.has_code_signature,
        "has_dwarf_segment": image.has_segment("__DWARF"),
    }


if __name__ == "__main__":
    import json
    if len(sys.argv) != 2:
        sys.exit("Indiquez le fichier local à comparer avec l’empreinte de novembre.")
    try:
        print(json.dumps(describe(Path(sys.argv[1])), indent=2))
    except (OSError, ValueError):
        sys.exit("Bibliothèque inaccessible ou différente de celle de l’archive.")
