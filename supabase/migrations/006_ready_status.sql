-- =====================================================================
--  006: حالة جديدة "جاهز للاستلام" (ready) قبل "مكتمل"
--  جاهز = نبلّغ العميل يجي يستلم. مكتمل = تسلّم طلبه وخلصنا.
--  آمن لو انشغل أكثر من مرة
-- =====================================================================
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending_payment','paid','free_confirmed','preparing','ready','out_for_delivery','completed','cancelled'));

create or replace function public.add_loyalty_stamp(p_order uuid, p_card uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_stamps int;
begin
  if exists (select 1 from public.loyalty_cards where id = p_card and stamps >= 6) then
    return -2;
  end if;

  update public.orders
     set stamp_added = true
   where id = p_order and card_id = p_card and status in ('paid','preparing','ready','out_for_delivery','completed')
     and stamp_added = false and is_free_cup = false
  returning * into v_order;
  if not found then return -1; end if;

  update public.loyalty_cards
     set stamps = least(stamps + 1, 6), lifetime_stamps = lifetime_stamps + 1, updated_at = now()
   where id = p_card
  returning stamps into v_stamps;

  insert into public.notifications (type, title, body, order_id, card_id)
  values ('stamp_added', 'ختم ولاء جديد (' || v_stamps || '/6)',
          v_order.customer_name || ' — ' || v_order.phone || ' أضاف ختم على طلب #' || v_order.order_number, p_order, p_card);

  if v_stamps = 6 then
    insert into public.notifications (type, title, body, order_id, card_id)
    values ('free_cup_earned', 'عميل أكمل ٦ أكواب 🎉',
            v_order.customer_name || ' — ' || v_order.phone || ' يستحق الكوب السابع مجاناً', p_order, p_card);
  end if;
  return v_stamps;
end;
$$;
revoke all on function public.add_loyalty_stamp(uuid, uuid) from public, anon, authenticated;
grant execute on function public.add_loyalty_stamp(uuid, uuid) to service_role;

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
     and status in ('paid','free_confirmed','preparing','ready','completed')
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
