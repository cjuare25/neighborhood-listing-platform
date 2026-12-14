-- Lab 5: preserve existing migration history.
BEGIN;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY properties_delete_own ON public.properties;
CREATE POLICY properties_delete_own
ON public.properties
FOR DELETE TO authenticated
USING (
  owner_id = (SELECT auth.uid())
  AND status IN ('draft', 'rejected')
  AND EXISTS (
    SELECT 1 FROM public.profiles AS profile
    WHERE profile.id = (SELECT auth.uid())
      AND profile.role = 'property_owner'
  )
);

DROP POLICY inquiries_insert_anyone ON public.inquiries;
CREATE POLICY inquiries_insert_anyone
ON public.inquiries
FOR INSERT TO anon, authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.properties AS property
    WHERE property.id = inquiries.property_id
      AND property.status = 'approved'
  )
);

ALTER TABLE public.properties
  ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD CONSTRAINT lab5_property_address_length
    CHECK (
      char_length(address) <= 200
      AND char_length(btrim(address)) >= 5
      AND address !~ '[[:cntrl:]]'
    );

ALTER TABLE public.sponsors
  ADD CONSTRAINT lab5_sponsor_name_length
    CHECK (
      char_length(name) <= 120
      AND char_length(btrim(name)) >= 2
      AND name !~ '[[:cntrl:]]'
    );

ALTER TABLE public.inquiries
  ADD CONSTRAINT lab5_inquiry_email_length
    CHECK (char_length(inquirer_email) <= 254),
  ADD CONSTRAINT lab5_inquiry_message_length
    CHECK (
      char_length(message) <= 2000
      AND char_length(
        regexp_replace(
          message, '^[[:space:]]+|[[:space:]]+$', '', 'g'
        )
      ) >= 10
      AND translate(message, chr(9) || chr(10) || chr(13), '')
        !~ '[[:cntrl:]]'
    );

CREATE FUNCTION public.lab5_touch_property_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.lab5_touch_property_updated_at()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER lab5_property_updated_at
BEFORE UPDATE ON public.properties
FOR EACH ROW
EXECUTE FUNCTION public.lab5_touch_property_updated_at();


-- Reviewed Lab 5 hardening additions.
-- now() preserves the instant independently of session TimeZone.
ALTER TABLE public.profiles
  ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.properties
  ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.sponsors
  ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.inquiries
  ALTER COLUMN created_at SET DEFAULT now();

-- Clients edit content; trusted server code manages status.
REVOKE UPDATE (status) ON public.properties FROM authenticated;

-- A downgraded profile retains public visibility, not private owner access.
DROP POLICY properties_read_own ON public.properties;
CREATE POLICY properties_read_own
ON public.properties
FOR SELECT TO authenticated
USING (
  owner_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.profiles AS profile
    WHERE profile.id = (SELECT auth.uid())
      AND profile.role = 'property_owner'
  )
);

DROP POLICY inquiries_read_property_owner ON public.inquiries;
CREATE POLICY inquiries_read_property_owner
ON public.inquiries
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.properties AS property
    WHERE property.id = inquiries.property_id
      AND property.owner_id = (SELECT auth.uid())
  )
  AND EXISTS (
    SELECT 1 FROM public.profiles AS profile
    WHERE profile.id = (SELECT auth.uid())
      AND profile.role = 'property_owner'
  )
);

COMMIT;
