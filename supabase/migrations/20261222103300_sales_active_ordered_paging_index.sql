CREATE INDEX IF NOT EXISTS zfisales_detail_active_posting_id_idx
  ON public.zfisales_detail (posting_date ASC, id ASC)
  WHERE is_active_snapshot = true;
COMMENT ON INDEX public.zfisales_detail_active_posting_id_idx IS
  'Supports complete active sales report paging ordered by posting_date and id without sorting every active row per request.';
