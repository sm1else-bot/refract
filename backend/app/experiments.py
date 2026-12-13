from pathlib import Path
from .contracts import Experiment

ROOT = Path(__file__).resolve().parents[2]


def load_experiments() -> dict[str, Experiment]:
    return {e.id: e for p in sorted((ROOT / 'experiments').glob('*.json')) if (e := Experiment.model_validate_json(p.read_text(encoding='utf-8')))}
