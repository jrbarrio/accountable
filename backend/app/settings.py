"""The settings: from the environment first, then .env at the repo root."""

import os
from pathlib import Path

from dotenv import dotenv_values

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class MissingSetting(RuntimeError):
    pass


def required(*names: str) -> list[str]:
    """The value of each named setting. Stops, naming them, if any is missing."""
    # No interpolation: a value is taken as it was pasted, $ signs and all
    values = dotenv_values(ENV_FILE, interpolate=False) | dict(os.environ)
    found = {name: values.get(name) for name in names}
    missing = [name for name, value in found.items() if not value]
    if missing:
        raise MissingSetting(f"Set {', '.join(missing)} in .env at the repo root, or in the environment.")
    return [value for value in found.values() if value]
