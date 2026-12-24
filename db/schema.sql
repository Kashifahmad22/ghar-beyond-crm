-- Safe to run again: creates only what is missing.
create table if not exists agencies (
  id bigint generated always as identity primary key,
  is_host boolean not null default false,
  active boolean not null default true,
  name text not null,
  tagline text not null default '',
  phone text not null default '', email text not null default '', website text not null default '',
  address text not null default '', state text not null default '', gstin text not null default '',
  logo bytea, logo_mime text,
  color_primary text not null default '#002b5b', color_accent text not null default '#fb8000',
  gst_rate numeric(5,2) not null default 5, sac text not null default '998555',
  pricing jsonb not null default '{}',
  terms text not null default '', cancellation text not null default '', documents text not null default '',
  payment_details text not null default '',
  quote_prefix text not null default 'Q', invoice_prefix text not null default 'INV',
  created_at timestamptz not null default now()
);
create unique index if not exists one_host on agencies (is_host) where is_host;

create table if not exists users (
  id bigint generated always as identity primary key,
  agency_id bigint not null references agencies on delete cascade,
  name text not null, email text not null, password_hash text not null,
  role text not null check (role in ('owner','staff')),
  active boolean not null default true,
  failed_logins int not null default 0, locked_until timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists users_email on users (lower(email));

create table if not exists sessions (
  token_hash text primary key,
  user_id bigint not null references users on delete cascade,
  expires_at timestamptz not null
);

create table if not exists catalogue (
  id bigint generated always as identity primary key,
  agency_id bigint not null references agencies on delete cascade,
  kind text not null check (kind in ('hotel','vehicle','activity')),
  destination text not null, area text not null default '', name text not null,
  stars smallint check (stars between 1 and 7), seats smallint, vendor text not null default '',
  description text not null default '',
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create unique index if not exists catalogue_key on catalogue (agency_id, kind, lower(destination), lower(area), lower(name));

create table if not exists rates (
  id bigint generated always as identity primary key,
  item_id bigint not null references catalogue on delete cascade,
  room_type text not null default '', meal_plan text not null default '', food text not null default '',
  route text not null default '',
  basis text not null check (basis in ('room_night','day','trip','person','group')),
  valid_from date, valid_to date,
  amount bigint not null check (amount >= 0),
  extra_adult bigint, child_bed bigint, child_no_bed bigint,
  check (valid_from is null or valid_to is null or valid_from <= valid_to)
);
create index if not exists rates_item on rates (item_id);

create table if not exists uploads (
  id bigint generated always as identity primary key,
  agency_id bigint not null references agencies on delete cascade,
  user_id bigint references users on delete set null,
  name text not null, mime text not null, bytes bytea,
  status text not null default 'reading' check (status in ('reading','ready','failed','saved')),
  result jsonb, error text not null default '',
  started_at timestamptz not null default now(), created_at timestamptz not null default now()
);

create table if not exists packages (
  id bigint generated always as identity primary key,
  agency_id bigint not null references agencies on delete cascade,
  title text not null, destination text not null, nights smallint not null check (nights between 0 and 60),
  days jsonb not null default '[]', inclusions text not null default '', exclusions text not null default ''
);
create unique index if not exists packages_key on packages (agency_id, lower(title));

create table if not exists customers (
  id bigint generated always as identity primary key,
  agency_id bigint not null references agencies on delete cascade,
  name text not null, gender text not null default '', phone text not null default '', email text not null default '',
  address text not null default '', state text not null default '', gstin text not null default '',
  notes text not null default '', created_at timestamptz not null default now()
);

create table if not exists quotes (
  id bigint generated always as identity primary key,
  agency_id bigint not null references agencies on delete cascade,
  customer_id bigint not null references customers,
  created_by bigint references users on delete set null,
  number text not null,
  status text not null default 'draft' check (status in ('draft','sent','accepted','lost')),
  title text not null, destination text not null, start_date date not null,
  nights smallint not null check (nights between 0 and 60),
  adults smallint not null check (adults >= 1), children smallint not null default 0 check (children >= 0),
  pets text not null default '', travellers jsonb not null default '[]',
  items jsonb not null default '[]', days jsonb not null default '[]',
  inclusions text not null default '', exclusions text not null default '', notes text not null default '',
  discount bigint not null default 0,
  price jsonb not null, total bigint not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (agency_id, number)
);

create table if not exists invoices (
  id bigint generated always as identity primary key,
  agency_id bigint not null references agencies on delete cascade,
  quote_id bigint not null references quotes,
  number text not null, issued_on date not null,
  status text not null default 'issued' check (status in ('issued','cancelled')),
  data jsonb not null, total bigint not null,
  created_at timestamptz not null default now(),
  unique (agency_id, number)
);
create unique index if not exists one_live_invoice on invoices (quote_id) where status = 'issued';

create table if not exists payments (
  id bigint generated always as identity primary key,
  invoice_id bigint not null references invoices on delete cascade,
  paid_on date not null, amount bigint not null check (amount > 0),
  method text not null default '', note text not null default ''
);

create table if not exists counters (
  agency_id bigint not null references agencies on delete cascade,
  key text not null, value int not null,
  primary key (agency_id, key)
);
