CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  auto_lock_minutes int NOT NULL DEFAULT 5,
  clipboard_clear_seconds int NOT NULL DEFAULT 20,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name) VALUES (NEW.id, NEW.raw_user_meta_data->>'display_name');
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.vault_meta (
  user_id uuid PRIMARY KEY,
  kdf text NOT NULL,
  kdf_iterations int NOT NULL,
  salt text NOT NULL,
  verifier_ct text NOT NULL,
  verifier_iv text NOT NULL,
  format_version text NOT NULL DEFAULT 'v1',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.vault_meta TO authenticated;
GRANT ALL ON public.vault_meta TO service_role;
ALTER TABLE public.vault_meta ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own meta select" ON public.vault_meta FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own meta insert" ON public.vault_meta FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own meta update" ON public.vault_meta FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.vault_items (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  service_name text NOT NULL,
  category text NOT NULL DEFAULT 'General',
  favorite boolean NOT NULL DEFAULT false,
  ciphertext text NOT NULL,
  iv text NOT NULL,
  format_version text NOT NULL DEFAULT 'v1',
  password_updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX vault_items_user_idx ON public.vault_items(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vault_items TO authenticated;
GRANT ALL ON public.vault_items TO service_role;
ALTER TABLE public.vault_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own items select" ON public.vault_items FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own items insert" ON public.vault_items FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own items update" ON public.vault_items FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own items delete" ON public.vault_items FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.audit_logs (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL,
  event_type text NOT NULL,
  item_id uuid,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_user_idx ON public.audit_logs(user_id, created_at DESC);
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT USAGE ON SEQUENCE public.audit_logs_id_seq TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own logs select" ON public.audit_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own logs insert" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (
  auth.uid() = user_id AND event_type IN ('login','logout','auth_failure','item_create','item_update','item_delete','vault_lock','vault_unlock','vault_setup','rekey','settings_change','profile_update','password_change')
);

CREATE OR REPLACE FUNCTION public.rekey_vault(p_meta jsonb, p_items jsonb) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE it jsonb; n int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT count(*) INTO n FROM public.vault_items WHERE user_id = auth.uid();
  IF n <> jsonb_array_length(p_items) THEN RAISE EXCEPTION 'item count mismatch'; END IF;
  UPDATE public.vault_meta SET kdf = p_meta->>'kdf', kdf_iterations = (p_meta->>'kdf_iterations')::int,
    salt = p_meta->>'salt', verifier_ct = p_meta->>'verifier_ct', verifier_iv = p_meta->>'verifier_iv', updated_at = now()
  WHERE user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'no vault'; END IF;
  FOR it IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    UPDATE public.vault_items SET ciphertext = it->>'ciphertext', iv = it->>'iv', updated_at = now()
    WHERE id = (it->>'id')::uuid AND user_id = auth.uid();
    IF NOT FOUND THEN RAISE EXCEPTION 'item not found'; END IF;
  END LOOP;
  INSERT INTO public.audit_logs(user_id, event_type) VALUES (auth.uid(), 'rekey');
END; $$;
REVOKE EXECUTE ON FUNCTION public.rekey_vault(jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rekey_vault(jsonb, jsonb) TO authenticated;