from pathlib import Path
import os
import secrets
import subprocess

path = Path(".env.development.local")

ignored = subprocess.run(
    ["git", "check-ignore", "-q", str(path)]
).returncode == 0
assert ignored, "Credential file must be ignored by Git."

if path.exists():
    print("Preserved existing credential file.")
else:
    owner_password = secrets.token_hex(24)
    reader_password = secrets.token_hex(24)
    redis_password = secrets.token_hex(24)

    values = {
        "NODE_ENV": "development",
        "POSTGRES_USER": "security_owner",
        "POSTGRES_PASSWORD": owner_password,
        "POSTGRES_DB": "neighborhood_chaos",
        "APP_DB_PASSWORD": reader_password,
        "DATABASE_URL": (
            "postgresql://security_reader:"
            + reader_password
            + "@db:5432/neighborhood_chaos"
        ),
        "REDIS_PASSWORD": redis_password,
        "SECURITY_REDIS_URL": (
            "redis://:" + redis_password + "@redis:6379/0"
        ),
        "FRONTEND_URL": "http://localhost:3001",
    }

    descriptor = os.open(
        path,
        os.O_WRONLY | os.O_CREAT | os.O_EXCL,
        0o600,
    )
    with os.fdopen(descriptor, "w") as file:
        file.write("".join(
            f"{key}={value}\n" for key, value in values.items()
        ))

    print("Created ignored credential file with owner-only permissions.")
    print("Credential values were not printed.")
