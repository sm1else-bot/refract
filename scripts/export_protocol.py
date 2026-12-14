"""Export reviewable machine-readable contracts from the implemented schemas."""
import json
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'backend'))
from app.contracts import Event, Artifact, Plan, TaskOutput, EvaluationReport, Experiment, GeneratedSuite, GeneratedTestsCompletion
from app.event_payloads import PAYLOADS

contracts={model.__name__:model.model_json_schema() for model in (Event,Artifact,Plan,TaskOutput,EvaluationReport,Experiment,GeneratedSuite,GeneratedTestsCompletion)}
contracts['event_payloads']={name:model.model_json_schema() for name,model in PAYLOADS.items()}
(ROOT/'docs'/'protocol.schema.json').write_text(json.dumps(contracts,indent=2),encoding='utf-8')
