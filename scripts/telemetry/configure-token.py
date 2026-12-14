from pathlib import Path
import re
import secrets
import subprocess

path = Path(".env.security.local")
assert path.is_file(), "Generate the security environment first."
assert subprocess.run(
    ["git", "check-ignore", "-q", str(path)]
).returncode == 0, "Credential file must be ignored."
assert not subprocess.check_output(
    ["git", "ls-files", "--", str(path)], text=True
).strip(), "Credential file must not be tracked."

source = path.read_text()
values = [
    line.split("=", 1)[1]
    for line in source.splitlines()
    if line.startswith("ANALYTICS_AUDIT_TOKEN=")
]
assert len(values) <= 1, "Duplicate analytics credential settings."

if values:
    assert re.fullmatch(r"[a-f0-9]{64}", values[0]), (
        "Existing analytics credential has an unexpected format."
    )
    print("Preserved the existing analytics administrator credential.")
else:
    source = source.rstrip() + "\nANALYTICS_AUDIT_TOKEN=" + secrets.token_hex(32) + "\n"
    path.write_text(source)
    print("Generated the local analytics administrator credential.")

path.chmod(0o600)
print("Credential remains ignored, owner-readable only, and was not printed.")
