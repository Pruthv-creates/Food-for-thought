-- Swiggy Campus (Food for Thought 2.0) — Initial Schema
-- Owner: Arpita (D4)
-- Money is ALWAYS integer paise (bigint). Timestamps are timestamptz.
-- Prototype choice: RLS is disabled; all writes go through server routes using the service-role key (see DECISIONS.md).

create extension if not exists "pgcrypto";

-- Enums
do $$ begin
  create type persona_key_enum as enum ('riya', 'kabir', 'meera', 'ops', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type residence_type_enum as enum ('family', 'hostel_mess', 'hostel_no_mess', 'pg_meals', 'pg_no_meals', 'flat');
exception when duplicate_object then null; end $$;

do $$ begin
  create type diet_enum as enum ('veg', 'jain', 'egg', 'nonveg', 'vegan', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type drop_point_kind_enum as enum ('shelf', 'locker');
exception when duplicate_object then null; end $$;

do $$ begin
  create type licence_tier_enum as enum ('basic', 'state');
exception when duplicate_object then null; end $$;

do $$ begin
  create type kitchen_status_enum as enum ('applied', 'audit', 'trial', 'live', 'paused');
exception when duplicate_object then null; end $$;

do $$ begin
  create type dish_source_enum as enum ('swiggy', 'kitchen');
exception when duplicate_object then null; end $$;

do $$ begin
  create type nutrition_source_enum as enum ('label', 'estimate', 'none');
exception when duplicate_object then null; end $$;

do $$ begin
  create type plan_tier_enum as enum ('basic', 'protein');
exception when duplicate_object then null; end $$;

do $$ begin
  create type plan_slots_enum as enum ('lunch_dinner', 'dinner_only');
exception when duplicate_object then null; end $$;

do $$ begin
  create type subscription_status_enum as enum ('active', 'paused', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type meal_slot_enum as enum ('lunch', 'dinner');
exception when duplicate_object then null; end $$;

do $$ begin
  create type plan_meal_status_enum as enum ('planned', 'skipped', 'late_skip', 'delivered', 'missed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type wallet_kind_enum as enum ('skip_credit', 'late_skip_credit', 'redeem_food', 'redeem_dineout', 'boost', 'expire', 'refund');
exception when duplicate_object then null; end $$;

do $$ begin
  create type window_status_enum as enum ('open', 'closed', 'cancelled', 'dispatched', 'delivered');
exception when duplicate_object then null; end $$;

do $$ begin
  create type rider_run_status_enum as enum ('offered', 'accepted', 'pickup', 'enroute', 'dropped', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type shelf_bag_status_enum as enum ('waiting', 'collected', 'expired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type pool_status_enum as enum ('open', 'solo_offer', 'locked', 'placed', 'cancelled', 'solo');
exception when duplicate_object then null; end $$;

do $$ begin
  create type squad_status_enum as enum ('forming', 'booked', 'seated', 'billed', 'settled', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type reel_input_kind_enum as enum ('screenshot', 'link', 'caption');
exception when duplicate_object then null; end $$;

do $$ begin
  create type reel_outcome_enum as enum ('same_restaurant', 'nearby_match', 'dineout', 'recipe', 'no_food', 'unsure');
exception when duplicate_object then null; end $$;

-- Drop points & hostels
create table if not exists drop_points (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind drop_point_kind_enum not null,
  lat double precision not null,
  lng double precision not null,
  capacity integer not null check (capacity > 0),
  staffed boolean not null default false,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists hostels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  lat double precision not null,
  lng double precision not null,
  residents integer not null check (residents >= 0),
  drop_point_id uuid not null references drop_points(id) on delete restrict,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_hostels_drop_point_id on hostels(drop_point_id);

-- Users
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  year integer check (year is null or (year >= 1 and year <= 5)),
  residence_type residence_type_enum not null,
  diet diet_enum not null,
  protein_goal boolean not null default false,
  hostel_id uuid references hostels(id) on delete set null,
  drop_point_id uuid references drop_points(id) on delete set null,
  student_verified boolean not null default false,
  onboarded boolean not null default false,
  persona_key persona_key_enum unique,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_users_hostel_id on users(hostel_id);
create index if not exists idx_users_drop_point_id on users(drop_point_id);

-- Kitchens & dishes
create table if not exists kitchens (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  fssai_number text,
  licence_tier licence_tier_enum,
  status kitchen_status_enum not null default 'applied',
  daily_cap integer not null default 100 check (daily_cap > 0),
  rating double precision check (rating is null or (rating >= 0 and rating <= 5)),
  safety_complaints_7d integer not null default 0 check (safety_complaints_7d >= 0),
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_kitchens_status on kitchens(status);

create table if not exists dishes (
  id uuid primary key default gen_random_uuid(),
  source dish_source_enum not null,
  swiggy_restaurant_id text,
  swiggy_item_id text,
  kitchen_id uuid references kitchens(id) on delete set null,
  name text not null,
  price_paise bigint not null check (price_paise > 0),
  original_price_paise bigint check (original_price_paise is null or original_price_paise >= price_paise),
  protein_g double precision check (protein_g is null or protein_g >= 0),
  kcal double precision check (kcal is null or kcal >= 0),
  diet_tags diet_enum[] not null default '{}',
  nutrition_source nutrition_source_enum not null default 'none',
  image_hint text,
  distance_km double precision not null default 1.2,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_dishes_kitchen_id on dishes(kitchen_id);
create index if not exists idx_dishes_source on dishes(source);

-- Plans, subscriptions & weekly plan meals
create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tier plan_tier_enum not null,
  slots plan_slots_enum not null,
  meals_per_month integer not null check (meals_per_month > 0),
  price_per_meal_paise bigint not null check (price_per_meal_paise > 0),
  pass_fee_paise bigint not null check (pass_fee_paise >= 0),
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  plan_id uuid not null references plans(id) on delete restrict,
  status subscription_status_enum not null default 'active',
  locked_price_per_meal_paise bigint not null check (locked_price_per_meal_paise > 0),
  starts_on date not null,
  ends_on date not null,
  paused_until date,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_subscriptions_user_id on subscriptions(user_id);
create index if not exists idx_subscriptions_status on subscriptions(status);

create table if not exists plan_meals (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references subscriptions(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  drop_point_id uuid references drop_points(id) on delete set null,
  date date not null,
  slot meal_slot_enum not null,
  slot_starts_at timestamptz not null,
  dish_id uuid references dishes(id) on delete set null,
  price_paise bigint not null check (price_paise > 0),
  status plan_meal_status_enum not null default 'planned',
  skipped_at timestamptz,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now(),
  unique (subscription_id, date, slot)
);

create index if not exists idx_plan_meals_user_id on plan_meals(user_id);
create index if not exists idx_plan_meals_status on plan_meals(status);
create index if not exists idx_plan_meals_drop_point_id on plan_meals(drop_point_id);
create index if not exists idx_plan_meals_date on plan_meals(date);

create table if not exists swipe_skip_signals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  dish_id text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_swipe_skip_signals_user_id on swipe_skip_signals(user_id);

-- Wallet ledger (append-only)
create table if not exists wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  amount_paise bigint not null,
  kind wallet_kind_enum not null,
  ref_id text,
  idempotency_key text unique,
  metadata jsonb not null default '{}'::jsonb,
  expires_at timestamptz,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_wallet_ledger_user_id on wallet_ledger(user_id);
create index if not exists idx_wallet_ledger_created_at on wallet_ledger(created_at);

-- Drop Windows, orders, rider runs, shelf bags
create table if not exists windows (
  id uuid primary key default gen_random_uuid(),
  drop_point_id uuid not null references drop_points(id) on delete restrict,
  label text not null,
  slot_at timestamptz not null,
  cutoff_at timestamptz not null,
  status window_status_enum not null default 'open',
  min_orders integer not null default 8 check (min_orders > 0),
  window_fee_paise bigint not null default 500,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_windows_drop_point_id on windows(drop_point_id);
create index if not exists idx_windows_status on windows(status);

create table if not exists window_orders (
  id uuid primary key default gen_random_uuid(),
  window_id uuid not null references windows(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  restaurant_id text not null,
  cart_snapshot jsonb not null,
  amount_paise bigint not null check (amount_paise >= 0),
  status text not null default 'joined',
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_window_orders_window_id on window_orders(window_id);
create index if not exists idx_window_orders_user_id on window_orders(user_id);

create table if not exists rider_runs (
  id uuid primary key default gen_random_uuid(),
  window_id uuid references windows(id) on delete set null,
  batch_ref text not null,
  rider_name text not null,
  status rider_run_status_enum not null default 'offered',
  guaranteed_pay_paise bigint not null check (guaranteed_pay_paise >= 0),
  orders_count integer not null default 0 check (orders_count >= 0),
  started_at timestamptz,
  dropped_at timestamptz,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_rider_runs_window_id on rider_runs(window_id);
create index if not exists idx_rider_runs_status on rider_runs(status);

create table if not exists shelf_bags (
  id uuid primary key default gen_random_uuid(),
  drop_point_id uuid not null references drop_points(id) on delete restrict,
  order_ref text not null,
  user_id uuid not null references users(id) on delete cascade,
  otp text not null check (otp ~ '^\d{4}$'),
  compartment text,
  status shelf_bag_status_enum not null default 'waiting',
  placed_at timestamptz not null default now(),
  hold_until timestamptz not null,
  collected_at timestamptz,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_shelf_bags_drop_point_id on shelf_bags(drop_point_id);
create index if not exists idx_shelf_bags_user_id on shelf_bags(user_id);
create index if not exists idx_shelf_bags_status on shelf_bags(status);

-- Hostel Pools
create table if not exists pools (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references users(id) on delete cascade,
  hostel_id uuid not null references hostels(id) on delete restrict,
  restaurant_id text not null,
  restaurant_name text not null,
  expires_at timestamptz not null,
  status pool_status_enum not null default 'open',
  tier integer not null default 0,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_pools_status on pools(status);
create index if not exists idx_pools_created_at on pools(created_at);

create table if not exists pool_members (
  pool_id uuid not null references pools(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  alias text not null,
  items jsonb not null default '[]'::jsonb,
  amount_paise bigint not null check (amount_paise >= 0),
  paid boolean not null default false,
  is_synthetic boolean not null default false,
  primary key (pool_id, user_id)
);

-- Squad Table (Dineout)
create table if not exists squads (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references users(id) on delete cascade,
  dineout_restaurant_id text not null,
  restaurant_name text not null,
  slot_at timestamptz not null,
  occasion text not null default 'other',
  status squad_status_enum not null default 'forming',
  deposit_per_head_paise bigint not null default 10000,
  bill_paise bigint,
  discount_pct integer not null default 0,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_squads_status on squads(status);

create table if not exists squad_members (
  squad_id uuid not null references squads(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  is_student boolean not null default true,
  share_paise bigint,
  paid boolean not null default false,
  arrived boolean not null default false,
  is_synthetic boolean not null default false,
  primary key (squad_id, user_id)
);

-- Milestones, Reel matches, Eval runs, Clubs
create table if not exists milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,
  title text not null,
  progress integer not null default 0 check (progress >= 0),
  target integer not null check (target > 0),
  reward_text text not null,
  unlocked_at timestamptz,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_milestones_user_id on milestones(user_id);

create table if not exists reel_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  input_kind reel_input_kind_enum not null,
  outcome reel_outcome_enum not null,
  dish_name text,
  restaurant_name text,
  confidence double precision not null check (confidence >= 0 and confidence <= 1),
  created_at timestamptz not null default now()
);

create index if not exists idx_reel_matches_user_id on reel_matches(user_id);
create index if not exists idx_reel_matches_created_at on reel_matches(created_at);

create table if not exists eval_runs (
  id uuid primary key default gen_random_uuid(),
  run_at timestamptz not null default now(),
  total integer not null check (total >= 0),
  invented_dish_rate double precision not null,
  violation_rate double precision not null,
  success_rate double precision not null,
  avg_tool_calls double precision not null,
  avg_latency_ms double precision not null,
  cost_paise bigint not null,
  report jsonb not null default '{}'::jsonb
);

create index if not exists idx_eval_runs_created_at on eval_runs(run_at);

create table if not exists clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  treasurer_id uuid references users(id) on delete set null,
  budget_paise bigint not null check (budget_paise >= 0),
  spent_paise bigint not null default 0 check (spent_paise >= 0),
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists club_orders (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references clubs(id) on delete cascade,
  requester_id uuid references users(id) on delete set null,
  headcount integer not null check (headcount > 0),
  amount_paise bigint not null check (amount_paise >= 0),
  status text not null default 'pending',
  invoice_meta jsonb not null default '{}'::jsonb,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

-- Prototype-only: RLS disabled; server routes use service-role key exclusively.
alter table drop_points disable row level security;
alter table hostels disable row level security;
alter table users disable row level security;
alter table kitchens disable row level security;
alter table dishes disable row level security;
alter table plans disable row level security;
alter table subscriptions disable row level security;
alter table plan_meals disable row level security;
alter table swipe_skip_signals disable row level security;
alter table wallet_ledger disable row level security;
alter table windows disable row level security;
alter table window_orders disable row level security;
alter table rider_runs disable row level security;
alter table shelf_bags disable row level security;
alter table pools disable row level security;
alter table pool_members disable row level security;
alter table squads disable row level security;
alter table squad_members disable row level security;
alter table milestones disable row level security;
alter table reel_matches disable row level security;
alter table eval_runs disable row level security;
alter table clubs disable row level security;
alter table club_orders disable row level security;
