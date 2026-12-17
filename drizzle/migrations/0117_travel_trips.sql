CREATE TABLE public.travel_trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('mission', 'training', 'event')),
  entity_id uuid NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  location text,
  mode text CHECK (mode IN ('car', 'train', 'plane', 'transit')),
  status text NOT NULL DEFAULT 'to_book' CHECK (status IN ('to_book', 'booked', 'to_modify', 'cancelled')),
  no_travel boolean NOT NULL DEFAULT false,
  overnight boolean NOT NULL DEFAULT false,
  arrive_day_before boolean NOT NULL DEFAULT false,
  outbound_departure timestamp,
  outbound_arrival timestamp,
  return_departure timestamp,
  return_arrival timestamp,
  home_lead_minutes integer CHECK (home_lead_minutes IS NULL OR home_lead_minutes BETWEEN 0 AND 720),
  kilometers numeric(8,1) CHECK (kilometers IS NULL OR kilometers >= 0),
  notes text,
  review_reason text,
  dossier_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  expenses_closed boolean NOT NULL DEFAULT false,
  calendar_user_id uuid,
  gcal_outbound_event_id text,
  gcal_return_event_id text,
  gcal_taxi_event_id text,
  gcal_sync_error text,
  gcal_synced_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT travel_trips_dates_check CHECK (end_date >= start_date)
);
COMMENT ON TABLE public.travel_trips IS 'Déplacements en présentiel d''un dossier (formation, mission, événement). Horaires en heure locale Europe/Paris.';

CREATE INDEX idx_travel_trips_entity ON public.travel_trips (entity_type, entity_id, start_date);
CREATE INDEX idx_travel_trips_dates ON public.travel_trips (start_date, end_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.travel_trips TO authenticated;
GRANT ALL ON public.travel_trips TO service_role;
ALTER TABLE public.travel_trips ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_manage_all ON public.travel_trips
  FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());
CREATE POLICY staff_only_select ON public.travel_trips
  AS RESTRICTIVE FOR SELECT TO authenticated USING (public.is_staff_user());
CREATE POLICY staff_only_insert ON public.travel_trips
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.is_staff_user());
CREATE POLICY staff_only_update ON public.travel_trips
  AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.is_staff_user());
CREATE POLICY staff_only_delete ON public.travel_trips
  AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_staff_user());

CREATE TRIGGER travel_trips_set_updated_at BEFORE UPDATE ON public.travel_trips
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.travel_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.travel_trips(id) ON DELETE CASCADE,
  expense_type text NOT NULL CHECK (expense_type IN ('train', 'plane', 'hotel', 'taxi', 'parking', 'toll', 'meal', 'other')),
  expense_date date NOT NULL,
  amount numeric(10,2) NOT NULL CHECK (amount >= 0),
  receipt_path text,
  receipt_name text,
  rebillable boolean NOT NULL DEFAULT false,
  rebilled boolean NOT NULL DEFAULT false,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.travel_expenses IS 'Frais d''un déplacement, avec justificatif en stockage privé et suivi de refacturation.';

CREATE INDEX idx_travel_expenses_trip ON public.travel_expenses (trip_id, expense_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.travel_expenses TO authenticated;
GRANT ALL ON public.travel_expenses TO service_role;
ALTER TABLE public.travel_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_manage_all ON public.travel_expenses
  FOR ALL TO authenticated
  USING (public.is_staff_user()) WITH CHECK (public.is_staff_user());
CREATE POLICY staff_only_select ON public.travel_expenses
  AS RESTRICTIVE FOR SELECT TO authenticated USING (public.is_staff_user());
CREATE POLICY staff_only_insert ON public.travel_expenses
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.is_staff_user());
CREATE POLICY staff_only_update ON public.travel_expenses
  AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.is_staff_user());
CREATE POLICY staff_only_delete ON public.travel_expenses
  AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_staff_user());

CREATE TRIGGER travel_expenses_set_updated_at BEFORE UPDATE ON public.travel_expenses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.logistics_checklist_items
  ADD COLUMN trip_id uuid REFERENCES public.travel_trips(id) ON DELETE CASCADE,
  ADD COLUMN item_key text;
COMMENT ON COLUMN public.logistics_checklist_items.trip_id IS 'Déplacement auquel le point est rattaché ; vide pour un point général du dossier.';
COMMENT ON COLUMN public.logistics_checklist_items.item_key IS 'Clé du point dans la checklist du mode de transport (un seul par déplacement).';

CREATE INDEX idx_logistics_items_trip ON public.logistics_checklist_items (trip_id) WHERE trip_id IS NOT NULL;
CREATE UNIQUE INDEX uq_logistics_items_trip_key ON public.logistics_checklist_items (trip_id, item_key)
  WHERE trip_id IS NOT NULL AND item_key IS NOT NULL;

INSERT INTO public.agent_schema_registry (table_name, description, display_order) VALUES
  ('travel_trips', 'Déplacements en présentiel d''une formation, mission ou événement (entity_type / entity_id) : dates, lieu, mode, horaires, statut, kilomètres', 76),
  ('travel_expenses', 'Frais d''un déplacement (trip_id) : type, date, montant, à refacturer, refacturé', 76)
ON CONFLICT (table_name) DO NOTHING;