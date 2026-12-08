-- =====================================================================
--  التوصيل والاستلام من المنزل — شغّليه مرة وحدة في Supabase > SQL Editor
--  (آمن لو انشغّل أكثر من مرة)
-- =====================================================================

-- نوع الطلب + رسوم التوصيل + العنوان
alter table public.orders add column if not exists fulfillment text not null default 'pickup';
alter table public.orders add column if not exists delivery_fee_halalas int not null default 0;
alter table public.orders add column if not exists address jsonb;
do $$ begin
  alter table public.orders add constraint orders_fulfillment_check check (fulfillment in ('pickup','delivery'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.orders add constraint orders_delivery_fee_check check (delivery_fee_halalas between 0 and 20000);
exception when duplicate_object then null; end $$;

-- حالة جديدة: بالطريق (لطلبات التوصيل)
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending_payment','paid','free_confirmed','preparing','out_for_delivery','completed','cancelled'));

-- موقع البيت للاستلام: جدول خاص ما يقدر يقرأه إلا المشرف (والخادم بعد الدفع)
create table if not exists public.private_settings (
  id int primary key default 1 check (id = 1),
  pickup_map_url text check (pickup_map_url is null or (pickup_map_url ~ '^https://' and char_length(pickup_map_url) <= 500)),
  pickup_note text check (pickup_note is null or char_length(pickup_note) <= 300),
  updated_at timestamptz not null default now()
);
insert into public.private_settings (id, pickup_note) values (1, 'الباب الأسود عند الدرج')
on conflict (id) do nothing;
alter table public.private_settings enable row level security;
drop policy if exists "private admin read" on public.private_settings;
create policy "private admin read" on public.private_settings for select to authenticated using (public.is_admin());
drop policy if exists "private admin update" on public.private_settings;
create policy "private admin update" on public.private_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.private_settings from anon;
grant select, update on public.private_settings to authenticated;
grant all on public.private_settings to service_role;

-- الختم مسموح بعد على الطلبات اللي بالطريق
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
   where id = p_order and card_id = p_card and status in ('paid','preparing','out_for_delivery','completed')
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
