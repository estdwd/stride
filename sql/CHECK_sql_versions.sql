-- Did v6 + v7 run? Run this in Supabase > SQL Editor.
-- You want 5 rows back: admin_set_settings, pricing, record_streak,
-- subjects_with_questions, and the trg_payments_set_price trigger.
-- Anything missing = that SQL has not run yet (run RUN_THIS_v6_then_v7.sql).
select 'function' as kind, proname as name
  from pg_proc
 where pronamespace = 'public'::regnamespace
   and proname in ('record_streak','subjects_with_questions','pricing','admin_set_settings')
union all
select 'trigger', tgname
  from pg_trigger
 where tgname = 'trg_payments_set_price' and not tgisinternal
order by 1, 2;
