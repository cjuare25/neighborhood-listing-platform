# ChatGPT Initial Adversarial Review

Basis: static review of the supplied selector and the student's
16-test execution output. Integration remains pending.

Additional cases to verify:
- Leading-zero ZIP remains a string and matches exactly.
- ZIP+4, missing ZIP, and unexpected identity fields fail closed.
- One millisecond after campaign end cannot qualify.
- Invalid calendar dates and reversed windows cannot qualify.
- A nearby distance just beyond radius cannot qualify.
- Synthetic nearby data cannot qualify in reference mode.
- Zero radius still permits an exact ZIP.
- Explicit priority can outrank geographic specificity.
- Duplicate nearby ZIPs and nonfinite distances are rejected.
- Approved-host suffix tricks, credentials, ports, and control
  characters cannot create a redirect destination.

The ranking and lack of rotation are deliberate policy choices.
No claim of geographic accuracy or legal compliance follows from
a fixture distance or its source label.
