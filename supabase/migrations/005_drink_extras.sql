-- =====================================================================
--  005: إضافات اختيارية لكل المشروبات: اكسترا ماتشا +1 واكسترا فوم +1
--  آمن لو انشغل أكثر من مرة (ما يكرر الإضافة)
-- =====================================================================
update public.products p
set options = p.options || '[{"name":"اكسترا ماتشا","required":false,"choices":[{"label":"أضف","price_halalas":100}]}]'::jsonb
where p.is_drink
  and not exists (select 1 from jsonb_array_elements(p.options) g where g->>'name' = 'اكسترا ماتشا');

update public.products p
set options = p.options || '[{"name":"اكسترا فوم","required":false,"choices":[{"label":"أضف","price_halalas":100}]}]'::jsonb
where p.is_drink
  and not exists (select 1 from jsonb_array_elements(p.options) g where g->>'name' = 'اكسترا فوم');
