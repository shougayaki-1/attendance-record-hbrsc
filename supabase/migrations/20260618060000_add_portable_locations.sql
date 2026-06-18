-- Provider-neutral coordinates shared by Web, iOS and future Android clients.
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS location_address text,
  ADD COLUMN IF NOT EXISTS location_latitude double precision,
  ADD COLUMN IF NOT EXISTS location_longitude double precision;

ALTER TABLE public.event_templates
  ADD COLUMN IF NOT EXISTS location_address text,
  ADD COLUMN IF NOT EXISTS location_latitude double precision,
  ADD COLUMN IF NOT EXISTS location_longitude double precision;

ALTER TABLE public.location_templates
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision;

ALTER TABLE public.events ADD CONSTRAINT events_location_latitude_check
  CHECK (location_latitude IS NULL OR location_latitude BETWEEN -90 AND 90);
ALTER TABLE public.events ADD CONSTRAINT events_location_longitude_check
  CHECK (location_longitude IS NULL OR location_longitude BETWEEN -180 AND 180);
ALTER TABLE public.event_templates ADD CONSTRAINT event_templates_location_latitude_check
  CHECK (location_latitude IS NULL OR location_latitude BETWEEN -90 AND 90);
ALTER TABLE public.event_templates ADD CONSTRAINT event_templates_location_longitude_check
  CHECK (location_longitude IS NULL OR location_longitude BETWEEN -180 AND 180);
ALTER TABLE public.location_templates ADD CONSTRAINT location_templates_latitude_check
  CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90);
ALTER TABLE public.location_templates ADD CONSTRAINT location_templates_longitude_check
  CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180);
