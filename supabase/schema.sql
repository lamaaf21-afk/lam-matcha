-- =====================================================================
--  لام ماتشا — قاعدة البيانات
--  يُشغَّل هذا الملف مرة وحدة في Supabase > SQL Editor
--  كل الجداول مقفلة بـ Row Level Security: الزائر يقرأ المنتجات وإعدادات
--  الواجهة فقط، وكل شيء ثاني (الطلبات، بطاقات الولاء، التنبيهات) يقرأه
--  المشرف فقط، والكتابة عليه تتم من الخادم فقط.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- المشرفين ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- إعدادات الواجهة (صف واحد) ----------
create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.site_settings (id, data) values (1, '{}'::jsonb) on conflict do nothing;

-- ---------- المنتجات ----------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  name_en text check (char_length(name_en) <= 80),
  description text check (char_length(description) <= 500),
  price_halalas int not null check (price_halalas >= 0 and price_halalas <= 10000000),
  image_url text,
  badge text check (char_length(badge) <= 30),
  allergens text check (char_length(allergens) <= 120),
  options jsonb not null default '[]'::jsonb,
  is_drink boolean not null default true,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- بطاقات الولاء ----------
create table if not exists public.loyalty_cards (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  customer_name text,
  phone text,
  stamps int not null default 0 check (stamps between 0 and 6),
  lifetime_stamps int not null default 0,
  free_cups_redeemed int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- الطلبات ----------
create sequence if not exists public.order_number_seq start 1001;
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint not null unique default nextval('public.order_number_seq'),
  card_id uuid references public.loyalty_cards(id) on delete set null,
  customer_name text not null check (char_length(customer_name) between 2 and 60),
  phone text not null check (phone ~ '^05[0-9]{8}$'),
  notes text check (char_length(notes) <= 300),
  items jsonb not null,
  subtotal_halalas int not null check (subtotal_halalas >= 0),
  discount_halalas int not null default 0 check (discount_halalas >= 0),
  total_halalas int not null check (total_halalas >= 0),
  currency text not null default 'SAR',
  status text not null default 'pending_payment'
    check (status in ('pending_payment','paid','free_confirmed','preparing','completed','cancelled')),
  is_free_cup boolean not null default false,
  promo_percent int not null default 0 check (promo_percent between 0 and 90),
  payment_id text unique,
  payment_method text,
  paid_at timestamptz,
  stamp_added boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);

-- ---------- تنبيهات صاحبة المتجر ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  title text not null,
  body text,
  order_id uuid references public.orders(id) on delete cascade,
  card_id uuid references public.loyalty_cards(id) on delete set null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_created_idx on public.notifications (created_at desc);
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('new_order','free_cup_order','free_cup_earned','stamp_added','new_review','customer_arrived'));

-- ---------- التقييمات (مخفية لين صاحبة المتجر تنشرها) ----------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  card_id uuid references public.loyalty_cards(id) on delete set null,
  customer_name text not null,
  show_name boolean not null default false,
  rating int not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 500),
  status text not null default 'pending' check (status in ('pending','published','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists reviews_status_idx on public.reviews (status, created_at desc);

-- ---------- محدد المحاولات (حماية من الإغراق) ----------
create table if not exists public.rate_limits (
  key text primary key,
  count int not null,
  window_start timestamptz not null
);

-- =====================================================================
--  Row Level Security
-- =====================================================================
alter table public.admins          enable row level security;
alter table public.site_settings   enable row level security;
alter table public.products        enable row level security;
alter table public.loyalty_cards   enable row level security;
alter table public.orders          enable row level security;
alter table public.notifications   enable row level security;
alter table public.rate_limits     enable row level security;
alter table public.reviews         enable row level security;

drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins for select to authenticated using (user_id = auth.uid());

drop policy if exists "settings public read" on public.site_settings;
create policy "settings public read" on public.site_settings for select using (true);
drop policy if exists "settings admin update" on public.site_settings;
create policy "settings admin update" on public.site_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "products public read active" on public.products;
create policy "products public read active" on public.products for select using (active or public.is_admin());
drop policy if exists "products admin insert" on public.products;
create policy "products admin insert" on public.products for insert to authenticated with check (public.is_admin());
drop policy if exists "products admin update" on public.products;
create policy "products admin update" on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "products admin delete" on public.products;
create policy "products admin delete" on public.products for delete to authenticated using (public.is_admin());

drop policy if exists "cards admin read" on public.loyalty_cards;
create policy "cards admin read" on public.loyalty_cards for select to authenticated using (public.is_admin());

drop policy if exists "orders admin read" on public.orders;
create policy "orders admin read" on public.orders for select to authenticated using (public.is_admin());
drop policy if exists "orders admin update" on public.orders;
create policy "orders admin update" on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "notifications admin read" on public.notifications;
create policy "notifications admin read" on public.notifications for select to authenticated using (public.is_admin());
drop policy if exists "notifications admin update" on public.notifications;
create policy "notifications admin update" on public.notifications for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "reviews admin read" on public.reviews;
create policy "reviews admin read" on public.reviews for select to authenticated using (public.is_admin());
drop policy if exists "reviews admin update" on public.reviews;
create policy "reviews admin update" on public.reviews for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "reviews admin delete" on public.reviews;
create policy "reviews admin delete" on public.reviews for delete to authenticated using (public.is_admin());
-- الزوار ما يقرون جدول التقييمات مباشرة: الخادم يعرض المنشور فقط ويخفي الاسم إذا العميل اختار «زائر»
revoke update on public.reviews from authenticated;
grant update (status, show_name) on public.reviews to authenticated;

-- rate_limits: بدون أي سياسة = لا أحد يوصل له إلا الخادم (service role)

-- صلاحيات صريحة (حتى لو المشروع أُنشئ بدون منح تلقائي) — RLS فوق تحدد الصفوف
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select on public.products, public.site_settings to anon, authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, update on public.site_settings to authenticated;
grant select on public.admins, public.loyalty_cards, public.orders, public.notifications, public.reviews to authenticated;
grant update on public.notifications to authenticated;
grant delete on public.reviews to authenticated;

-- المشرف يقدر يغيّر حالة الطلب فقط، مو المبالغ أو بيانات الدفع
revoke update on public.orders from authenticated;
grant update (status) on public.orders to authenticated;

-- =====================================================================
--  دوال ذرّية (تشتغل من الخادم فقط)
-- =====================================================================

-- تأكيد الدفع: ما يتأكد الطلب إلا إذا المبلغ مطابق
create or replace function public.confirm_order_payment(p_order uuid, p_payment_id text, p_amount int, p_method text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  update public.orders
     set status = 'paid', payment_id = p_payment_id, payment_method = p_method, paid_at = now()
   where id = p_order and status = 'pending_payment' and total_halalas = p_amount
  returning * into v_order;

  if not found then
    return false;
  end if;

  if v_order.is_free_cup and v_order.card_id is not null then
    update public.loyalty_cards
       set stamps = greatest(stamps - 6, 0), free_cups_redeemed = free_cups_redeemed + 1, updated_at = now()
     where id = v_order.card_id;
  end if;

  insert into public.notifications (type, title, body, order_id, card_id)
  values (
    case when v_order.is_free_cup then 'free_cup_order' else 'new_order' end,
    case when v_order.is_free_cup then 'طلب كوب مجاني #' else 'طلب جديد مدفوع #' end || v_order.order_number,
    v_order.customer_name || ' — ' || v_order.phone || ' — ' || (v_order.total_halalas / 100.0)::text || ' ر.س',
    v_order.id, v_order.card_id
  );
  return true;
end;
$$;

-- طلب الكوب المجاني بدون دفع (المجموع صفر)
create or replace function public.confirm_free_order(p_order uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_ok boolean;
begin
  select * into v_order from public.orders
   where id = p_order and status = 'pending_payment' and total_halalas = 0 and is_free_cup
   for update;
  if not found then return false; end if;

  update public.loyalty_cards
     set stamps = stamps - 6, free_cups_redeemed = free_cups_redeemed + 1, updated_at = now()
   where id = v_order.card_id and stamps >= 6;
  v_ok := found;
  if not v_ok then
    update public.orders set status = 'cancelled' where id = p_order;
    return false;
  end if;

  update public.orders set status = 'free_confirmed', payment_method = 'free_cup', paid_at = now() where id = p_order;

  insert into public.notifications (type, title, body, order_id, card_id)
  values ('free_cup_order', 'طلب كوب مجاني #' || v_order.order_number,
          v_order.customer_name || ' — ' || v_order.phone || ' يطلب كوبه المجاني', v_order.id, v_order.card_id);
  return true;
end;
$$;

-- إضافة ختم: مرة وحدة لكل طلب مدفوع، ولنفس بطاقة العميل فقط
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
  -- البطاقة مكتملة (٦ أختام): لازم يستخدم كوبه المجاني أول
  if exists (select 1 from public.loyalty_cards where id = p_card and stamps >= 6) then
    return -2;
  end if;

  update public.orders
     set stamp_added = true
   where id = p_order and card_id = p_card and status in ('paid','preparing','completed')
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

-- محدد محاولات بسيط
create or replace function public.hit_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_count int;
begin
  insert into public.rate_limits as r (key, count, window_start) values (p_key, 1, now())
  on conflict (key) do update
    set count = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.count + 1 end,
        window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning count into v_count;
  return v_count <= p_limit;
end;
$$;

revoke all on function public.confirm_order_payment(uuid, text, int, text) from public, anon, authenticated;
revoke all on function public.confirm_free_order(uuid) from public, anon, authenticated;
revoke all on function public.add_loyalty_stamp(uuid, uuid) from public, anon, authenticated;
revoke all on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.confirm_order_payment(uuid, text, int, text) to service_role;
grant execute on function public.confirm_free_order(uuid) to service_role;
grant execute on function public.add_loyalty_stamp(uuid, uuid) to service_role;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;

-- =====================================================================
--  تخزين الصور (bucket: media) — قراءة للجميع، رفع/حذف للمشرف فقط
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "media admin insert" on storage.objects;
create policy "media admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin update" on storage.objects;
create policy "media admin update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin delete" on storage.objects;
create policy "media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());

-- =====================================================================
--  منتجات تجريبية (عدّليها أو احذفيها من لوحة التحكم)
-- =====================================================================
insert into public.products (name, name_en, description, price_halalas, badge, allergens, options, is_drink, sort)
select * from (values
  ('كلاسيك ماتشا', 'Classic Matcha', 'حليب: فانيليا أو جوز هند', 2200, null, 'صويا',
    '[{"name":"نوع الحليب","required":true,"choices":[{"label":"فانيليا","price_halalas":0},{"label":"جوز الهند","price_halalas":0}]}]'::jsonb, true, 1),
  ('سيجنتشر لام', 'Signature Lam', 'ماتشا اللوتس', 2200, 'الأفضل مبيعاً', 'صويا', '[]'::jsonb, true, 2),
  ('ماتشا قرفة', 'Cinnamon Matcha', null, 2200, null, 'صويا، قرفة', '[]'::jsonb, true, 3)
) as v(name, name_en, description, price_halalas, badge, allergens, options, is_drink, sort)
where not exists (select 1 from public.products);

-- =====================================================================
--  بعد إنشاء حساب المشرف من Authentication > Users، يُشغَّل هذا السطر
--  (مع وضع إيميل الحساب) عشان يصير الحساب مشرف:
--
--  insert into public.admins (user_id)
--  select id from auth.users where email = 'YOUR_EMAIL_HERE';
-- =====================================================================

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
