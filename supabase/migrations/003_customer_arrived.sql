-- =====================================================================
--  زر "وصلت" للعميل — شغّليه مرة وحدة في Supabase > SQL Editor
--  (آمن لو انشغّل أكثر من مرة)
-- =====================================================================
alter table public.orders add column if not exists arrived_at timestamptz;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('new_order','free_cup_order','free_cup_earned','stamp_added','new_review','customer_arrived'));

-- يسجّل وصول العميل مرة وحدة فقط لكل طلب مؤكد، ويرجع رقم الطلب (أو null لو ما ينفع)
create or replace function public.mark_order_arrived(p_order uuid, p_card uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  update public.orders
     set arrived_at = now()
   where id = p_order and card_id = p_card and arrived_at is null
     and status in ('paid','free_confirmed','preparing','completed')
  returning * into v_order;
  if not found then return null; end if;

  insert into public.notifications (type, title, body, order_id, card_id)
  values ('customer_arrived', 'العميل وصل 🚗 طلب #' || v_order.order_number,
          v_order.customer_name || ' — ' || v_order.phone, v_order.id, v_order.card_id);
  return v_order.order_number;
end;
$$;
revoke all on function public.mark_order_arrived(uuid, uuid) from public, anon, authenticated;
grant execute on function public.mark_order_arrived(uuid, uuid) to service_role;
