"""Export the OpenAPI spec to a JSON file for offline codegen."""
import json
import sys
from pathlib import Path

# Ensure the api root (apps/api/) is on sys.path so `app` package is importable.
api_root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(api_root))

from app.main import app  # noqa: E402

spec = app.openapi()
output_path = api_root / "openapi.json"
with open(output_path, "w") as f:
    json.dump(spec, f, indent=2)
print(f"OpenAPI spec exported to {output_path}")
