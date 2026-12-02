-- One SMS submission attempt per Vapi call.
-- No phone numbers, message bodies, or transcripts are stored.

CREATE TABLE public.voice_sms_receipts (
  call_id UUID PRIMARY KEY,
  submission_status TEXT NOT NULL DEFAULT 'reserved'
    CHECK (submission_status IN ('reserved', 'accepted', 'unconfirmed')),
  message_sid TEXT
    CHECK (message_sid ~ '^SM[0-9a-fA-F]{32}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (submission_status = 'accepted' AND message_sid IS NOT NULL)
    OR
    (submission_status IN ('reserved', 'unconfirmed') AND message_sid IS NULL)
  )
);

ALTER TABLE public.voice_sms_receipts
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.voice_sms_receipts
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT, INSERT, DELETE
ON TABLE public.voice_sms_receipts
TO service_role;

GRANT UPDATE (submission_status, message_sid)
ON TABLE public.voice_sms_receipts
TO service_role;
