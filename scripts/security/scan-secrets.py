import json
import os
import shutil
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path

IMAGE = "zricethezav/gitleaks:v8.30.1"
root = Path.cwd()
reports = []

def scan(label, source, command, output_dir):
    raw_report = output_dir / f"{label}.json"
    arguments = [
        "docker", "run", "--rm",
        "--network=none",
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges:true",
        "--user", f"{os.getuid()}:{os.getgid()}",
        "--tmpfs", "/tmp:rw,noexec,nosuid,size=128m",
        "--env", "GIT_CONFIG_COUNT=1",
        "--env", "GIT_CONFIG_KEY_0=safe.directory",
        "--env", "GIT_CONFIG_VALUE_0=/scan",
        "--mount", f"type=bind,source={source},target=/scan,readonly",
        "--mount", f"type=bind,source={output_dir},target=/reports",
        IMAGE,
        command, "/scan",
        "--redact=100",
        "--no-banner",
        "--report-format=json",
        f"--report-path=/reports/{label}.json",
    ]
    if command == "git":
        arguments.append("--log-opts=--all")

    result = subprocess.run(arguments, capture_output=True, text=True)

    if not raw_report.exists():
        raise RuntimeError(
            f"{label}: scanner did not produce a report "
            f"(exit {result.returncode})."
        )

    findings = json.loads(raw_report.read_text()) or []
    if result.returncode not in (0, 1):
        raise RuntimeError(f"{label}: scanner execution failed.")
    if result.returncode == 1 and not findings:
        raise RuntimeError(f"{label}: scanner failed without findings.")

    safe_findings = [
        {
            "rule": finding.get("RuleID"),
            "file": finding.get("File"),
            "line": finding.get("StartLine"),
            "commit": finding.get("Commit"),
        }
        for finding in findings
    ]
    report = {
        "scope": label,
        "scanner_exit_code": result.returncode,
        "finding_count": len(safe_findings),
        "findings": safe_findings,
    }
    reports.append(report)
    print(f"{label}: {len(safe_findings)} potential secret findings.")

with tempfile.TemporaryDirectory(prefix="security-scan-") as temporary:
    temporary = Path(temporary)
    output_dir = temporary / "reports"
    snapshot = temporary / "snapshot"
    output_dir.mkdir()
    snapshot.mkdir()

    scan("fetched-git-history", root, "git", output_dir)

    names = subprocess.check_output([
        "git", "ls-files", "--cached", "--others",
        "--exclude-standard", "-z",
    ]).decode().split("\0")

    for name in sorted(set(filter(None, names))):
        source = root / name
        if source.is_symlink():
            raise RuntimeError("Review symlinks before scanning the snapshot.")
        if source.is_file():
            target = snapshot / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)

    scan("commit-eligible-files", snapshot, "dir", output_dir)

report = {
    "tested_at_utc": datetime.now(timezone.utc).isoformat(),
    "scanner": IMAGE,
    "secret_values_in_report": False,
    "scans": reports,
    "potential_findings": sum(item["finding_count"] for item in reports),
}
destination = root / "docs/evidence/security/secrets-scan.json"
destination.write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
print("Saved sanitized finding locations; no secret values were printed.")
