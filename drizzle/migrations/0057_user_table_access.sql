CREATE TABLE public.user_table_access (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  screen_key text NOT NULL,
  allowed boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, screen_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_table_access TO authenticated;
GRANT ALL ON public.user_table_access TO service_role;

ALTER TABLE public.user_table_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_table_access_read ON public.user_table_access
FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  OR (select public.is_super_admin((select auth.uid())))
  OR (select public.has_screen((select auth.uid()), 'admin.users'))
);

CREATE POLICY user_table_access_insert ON public.user_table_access
FOR INSERT TO authenticated
WITH CHECK (
  (select public.is_super_admin((select auth.uid())))
  OR (select public.has_screen((select auth.uid()), 'admin.users'))
);

CREATE POLICY user_table_access_update ON public.user_table_access
FOR UPDATE TO authenticated
USING (
  (select public.is_super_admin((select auth.uid())))
  OR (select public.has_screen((select auth.uid()), 'admin.users'))
)
WITH CHECK (
  (select public.is_super_admin((select auth.uid())))
  OR (select public.has_screen((select auth.uid()), 'admin.users'))
);

CREATE POLICY user_table_access_delete ON public.user_table_access
FOR DELETE TO authenticated
USING (
  (select public.is_super_admin((select auth.uid())))
  OR (select public.has_screen((select auth.uid()), 'admin.users'))
);

CREATE TRIGGER update_user_table_access_updated_at
BEFORE UPDATE ON public.user_table_access
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();