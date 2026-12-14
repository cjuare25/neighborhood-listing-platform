import sys
import time
from urllib.request import urlopen
from common import request

deadline = time.monotonic() + 120
while time.monotonic() < deadline:
    try:
        auth_status, _, _ = request("/auth/v1/health")
        rest_status, _, _ = request("/rest/v1/properties?select=id&limit=1")
        app_ready = True
        if "--app" in sys.argv:
            with urlopen(
                "http://127.0.0.1:3002/api/health", timeout=3,
            ) as response:
                app_ready = response.status == 200
        if auth_status == 200 and rest_status == 200 and app_ready:
            print("Local Supabase Auth, REST, and requested application checks are ready.")
            break
    except Exception:
        pass
    time.sleep(2)
else:
    raise SystemExit("Local readiness checks did not pass within the timeout.")
