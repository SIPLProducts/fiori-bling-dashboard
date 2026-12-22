CREATE INDEX IF NOT EXISTS zfisales_detail_active_id_idx
  ON public.zfisales_detail (id ASC) WHERE is_active_snapshot = true;
COMMENT ON INDEX public.zfisales_detail_active_id_idx IS
  'Supports id cursor paging over active sales only; report rows are sorted by posting date after complete loading.';
