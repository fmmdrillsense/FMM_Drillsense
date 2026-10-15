
-- Helper: updated_at trigger
CREATE OR REPLACE FUNCTION public.tg_set_updated_at() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'user',
  created_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles self read" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles self upsert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles self update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE TRIGGER tg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Wells
CREATE TABLE public.wells (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  field TEXT,
  operator TEXT,
  rig_name TEXT,
  status TEXT DEFAULT 'planning',
  well_type TEXT,
  spud_date DATE,
  target_depth_ft NUMERIC,
  current_depth_ft NUMERIC,
  latitude NUMERIC,
  longitude NUMERIC,
  data JSONB DEFAULT '{}'::jsonb
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wells TO authenticated;
GRANT ALL ON public.wells TO service_role;
ALTER TABLE public.wells ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER tg_wells_updated BEFORE UPDATE ON public.wells FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- Alerts
CREATE TABLE public.alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  well_id TEXT,
  well_name TEXT,
  type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'warning',
  status TEXT NOT NULL DEFAULT 'active',
  title TEXT NOT NULL,
  description TEXT,
  parameter TEXT,
  threshold_value NUMERIC,
  actual_value NUMERIC,
  recommended_action TEXT,
  ai_confidence NUMERIC,
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alerts TO authenticated;
GRANT ALL ON public.alerts TO service_role;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER tg_alerts_updated BEFORE UPDATE ON public.alerts FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;

-- Drilling data
CREATE TABLE public.drilling_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  well_id TEXT,
  ts TIMESTAMPTZ NOT NULL DEFAULT now(),
  bit_depth_ft NUMERIC,
  hole_depth_ft NUMERIC,
  rop_ft_hr NUMERIC,
  wob_klbs NUMERIC,
  rpm NUMERIC,
  torque_kft_lbs NUMERIC,
  spp_psi NUMERIC,
  flow_rate_gpm NUMERIC,
  mud_weight_in_ppg NUMERIC,
  mud_weight_out_ppg NUMERIC,
  pit_volume_bbl NUMERIC,
  gas_units NUMERIC,
  ecd_ppg NUMERIC,
  hook_load_klbs NUMERIC,
  block_position_ft NUMERIC,
  annular_pressure_psi NUMERIC,
  data JSONB DEFAULT '{}'::jsonb
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.drilling_data TO authenticated;
GRANT ALL ON public.drilling_data TO service_role;
ALTER TABLE public.drilling_data ENABLE ROW LEVEL SECURITY;

-- Drilling optimizations
CREATE TABLE public.drilling_optimizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  well_id TEXT,
  well_name TEXT,
  type TEXT NOT NULL DEFAULT 'rop_optimization',
  status TEXT NOT NULL DEFAULT 'pending',
  recommendation TEXT NOT NULL,
  current_value TEXT,
  recommended_value TEXT,
  expected_improvement TEXT,
  ai_confidence NUMERIC,
  cost_impact TEXT,
  risk_assessment TEXT DEFAULT 'low'
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.drilling_optimizations TO authenticated;
GRANT ALL ON public.drilling_optimizations TO service_role;
ALTER TABLE public.drilling_optimizations ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER tg_opts_updated BEFORE UPDATE ON public.drilling_optimizations FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- Platform config
CREATE TABLE public.platform_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  company_name TEXT NOT NULL DEFAULT 'DrillSense',
  access_code TEXT NOT NULL DEFAULT 'DRILL2026',
  welcome_message TEXT,
  thresholds TEXT,
  ai_config TEXT,
  data_integration TEXT,
  security TEXT
);
GRANT SELECT, INSERT, UPDATE ON public.platform_config TO authenticated;
GRANT ALL ON public.platform_config TO service_role;
ALTER TABLE public.platform_config ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER tg_platform_config_updated BEFORE UPDATE ON public.platform_config FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

INSERT INTO public.platform_config (company_name, access_code, welcome_message)
VALUES ('DrillSense', '', 'AI-powered real-time drilling operations.');

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.tg_set_updated_at() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.tg_set_updated_at() SET search_path = public;

-- The app is currently open (no sign-in), so visitors use the public role.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wells, public.alerts, public.drilling_data, public.drilling_optimizations TO anon;
GRANT SELECT, INSERT, UPDATE ON public.platform_config TO anon;

CREATE POLICY "wells open" ON public.wells FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "alerts open" ON public.alerts FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "drilling_data open" ON public.drilling_data FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "opts open" ON public.drilling_optimizations FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "platform_config open read" ON public.platform_config FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "platform_config open write" ON public.platform_config FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "platform_config open update" ON public.platform_config FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.get_platform_public()
RETURNS TABLE (id uuid, company_name text, welcome_message text, requires_access_code boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT id, company_name, welcome_message, false FROM public.platform_config ORDER BY created_date ASC LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.get_platform_public() TO anon, authenticated, service_role;
