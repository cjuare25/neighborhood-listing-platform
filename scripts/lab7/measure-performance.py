import json
import os
import statistics
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen

phase = sys.argv[1] if len(sys.argv) == 2 else ""
assert phase in {"before", "after"}, "Use before or after."

base = "http://127.0.0.1:3003"
try:
    with urlopen(base + "/api/health", timeout=5) as response:
        assert response.status == 200
except Exception:
    raise SystemExit(
        "Start the local production server on port 3003 in another terminal."
    )

root = Path("docs/evidence/lab7/performance") / phase
assert not root.exists(), "Existing measurements preserved; inspect before rerunning."
root.mkdir(parents=True)

chrome = subprocess.check_output([
    "node", "-p",
    "require('@playwright/test').chromium.executablePath()",
], text=True).strip()
assert Path(chrome).is_file(), "Playwright Chromium is not installed."

environment = os.environ.copy()
environment["CHROME_PATH"] = chrome
runs = []

for number in range(1, 4):
    destination = root / f"run-{number}.json"
    print(f"Measuring {phase}: mobile run {number}/3...", flush=True)
    result = subprocess.run([
        "npx", "--no-install", "lighthouse", base + "/",
        "--only-categories=performance",
        "--form-factor=mobile",
        "--throttling-method=simulate",
        "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage",
        "--output=json",
        "--output-path=" + str(destination),
        "--quiet",
    ], env=environment, capture_output=True, text=True)

    assert result.returncode == 0, (
        "Lighthouse did not finish successfully. Existing reports were preserved."
    )
    report = json.loads(destination.read_text())
    assert not report.get("runtimeError"), (
        "Lighthouse reported a runtime error; inspect the saved report."
    )
    audits = report["audits"]
    run = {
        "run": number,
        "performance_score": report["categories"]["performance"]["score"],
        "lcp_ms": audits["largest-contentful-paint"]["numericValue"],
        "cls": audits["cumulative-layout-shift"]["numericValue"],
        "total_transfer_bytes": audits["total-byte-weight"]["numericValue"],
    }
    runs.append(run)
    print(json.dumps(run), flush=True)

summary = {
    "measured_at_utc": datetime.now(timezone.utc).isoformat(),
    "phase": phase,
    "url": base + "/",
    "commit": subprocess.check_output(
        ["git", "rev-parse", "HEAD"], text=True,
    ).strip(),
    "source_changes": subprocess.check_output(
        ["git", "diff", "--name-only", "HEAD", "--", "src/", "public/",
         "next.config.ts"],
        text=True,
    ).splitlines(),
    "method": "Three local mobile Lighthouse runs with simulated throttling",
    "limitations": (
        "Local lab measurements, not real-user performance. "
        "Browser storage resets between runs; server image caches may remain warm."
    ),
    "runs": runs,
    "medians": {
        key: statistics.median(run[key] for run in runs)
        for key in [
            "performance_score", "lcp_ms", "cls", "total_transfer_bytes",
        ]
    },
    "configuration": report["configSettings"],
    "lighthouse_version": report["lighthouseVersion"],
}
(root / "summary.json").write_text(
    json.dumps(summary, indent=2) + "\n"
)
print("Median measurements:", json.dumps(summary["medians"]), flush=True)
print("Saved:", root / "summary.json")
