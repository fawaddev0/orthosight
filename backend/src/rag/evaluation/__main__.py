"""Reference preflight and provisional RAG capture/replay."""

import argparse
import json
import sys
from pathlib import Path

from rag.evaluation.judge import evaluate_saved
from rag.evaluation.models import CaseSet
from rag.evaluation.runner import capture_run, preflight, replay_run


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("preflight")
    check.add_argument("--cases", type=Path, required=True)
    run = commands.add_parser("run")
    run.add_argument("--cases", type=Path, required=True)
    run.add_argument("--output", type=Path, required=True)
    run.add_argument("--repetitions", type=int, default=1)
    replay = commands.add_parser("replay")
    replay.add_argument("--run", type=Path, required=True)
    replay.add_argument("--cases", type=Path, help="reviewed rubric with unchanged runtime inputs")
    replay.add_argument("--regrade", action="store_true", help="rerun the semantic judge")
    args = parser.parse_args()
    results: object
    try:
        if args.command == "replay":
            reviewed = CaseSet.model_validate_json(args.cases.read_text(encoding="utf-8")) if args.cases else None
            if reviewed is not None:
                replay_run(args.run, reviewed)
                raise ValueError("Custom fixture replay is not supported by semantic grading")
            results = evaluate_saved(args.run, use_saved=not args.regrade)
        else:
            cases = CaseSet.model_validate_json(args.cases.read_text(encoding="utf-8"))
            if args.command == "preflight":
                results = {key: value.model_dump() for key, value in preflight(cases).items()}
            else:
                capture_run(cases, args.output, repetitions=args.repetitions)
                results = evaluate_saved(args.output)
        print(json.dumps(results, indent=2))
        if args.command == "preflight":
            return 0 if all(item.passed for item in preflight(cases).values()) else 2
        statuses = [item.get("status") for item in results] if isinstance(results, list) else []
        return 2 if "ERROR" in statuses or not statuses else 1 if any(status != "PASS" for status in statuses) else 0
    except (OSError, ValueError) as exc:
        print(f"Dataset/environment error: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
