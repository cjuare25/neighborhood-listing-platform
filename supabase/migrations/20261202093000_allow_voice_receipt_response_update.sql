-- Permit completing an already-reserved voice webhook receipt.
-- Existing SELECT, INSERT, DELETE permissions and RLS remain unchanged.
-- No additional access is granted to public application roles.

GRANT UPDATE (response_twiml)
ON TABLE public.voice_webhook_receipts
TO service_role;
