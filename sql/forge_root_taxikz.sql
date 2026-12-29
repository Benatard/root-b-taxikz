-- ============================================================================
-- ROOT-TAXIKZ - Schema ForgeConsole (PostgreSQL)
-- Import : Forge Console > Schema > Import SQL
-- ForgeConsole genere l'id interne de chaque ligne. L'application cree des
-- UUID locaux puis les remplace par les ids Forge apres la synchronisation.
-- Le fichier ne charge aucune donnee metier : seul le compte proprietaire
-- initial et les parametres de l'agence sont crees.
--
-- Apres l'import, dans Forge Console > Auth :
--   table = users, identifiant = email, mot de passe = password_hash
--   marquer password_hash comme colonne cachee (hidden).
-- Compte initial : admin@roottaxi.cd / admin (a changer apres la premiere connexion).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. PARAMETRES DE L'AGENCE (ligne unique)
-- ----------------------------------------------------------------------------
create table if not exists company_settings (
  id uuid primary key default gen_random_uuid(),
  business_id text not null unique default 'main',
  name text not null default 'ROOT TAXI KOLWEZI',
  legal_name text not null default '',
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  currency text not null default 'FC',
  timezone text not null default 'Africa/Lubumbashi',
  receipt_prefix text not null default 'REC',
  default_amount numeric(14, 2) not null default 0,
  default_frequency text not null default 'daily'
    check (default_frequency in ('daily', 'weekly', 'monthly', 'custom')),
  -- Jour chauffeur propose aux nouvelles affectations journalieres (1 jour sur N, 0 = aucun).
  default_driver_day_every integer not null default 6,
  telegram_alerts_enabled boolean not null default false,
  telegram_chat_id text not null default '',
  whatsapp_recipient text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint company_settings_singleton check (business_id = 'main')
);

alter table company_settings
  add column if not exists telegram_alerts_enabled boolean not null default false;
alter table company_settings
  add column if not exists telegram_chat_id text not null default '';
alter table company_settings
  add column if not exists whatsapp_recipient text not null default '';
alter table company_settings
  add column if not exists default_driver_day_every integer not null default 6;

-- ----------------------------------------------------------------------------
-- 2. COMPTES UTILISATEURS
-- Forge Console utilise email + password_hash pour /auth/login.
-- role et statut sont les champs metier Root-Taxikz.
-- ----------------------------------------------------------------------------
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  name text,
  first_name text,
  last_name text,
  phone text,
  role text not null default 'Gestionnaire'
    check (role in ('Propriétaire', 'Gestionnaire', 'Chauffeur',
                    'admin', 'direction', 'proprietaire', 'gestionnaire', 'chauffeur')),
  statut text not null default 'active'
    check (statut in ('active', 'inactive')),
  driver_id uuid,
  must_change_password boolean not null default false,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. CHAUFFEURS
-- ----------------------------------------------------------------------------
create table if not exists drivers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  first_name text not null default '',
  middle_name text not null default '',
  last_name text not null default '',
  gender text not null default 'M' check (gender in ('M', 'F')),
  birth_date text not null default '',
  phone text not null default '',
  address text not null default '',
  emergency_contact text not null default '',
  license_number text not null default '',
  license_category text not null default '',
  license_issued_at text not null default '',
  license_expires_at text not null default '',
  photo text not null default '',
  hired_at text not null default '',
  status text not null default 'active'
    check (status in ('active', 'suspended', 'leave', 'inactive')),
  notes text not null default '',
  created_at text not null default ''
);

alter table users add column if not exists name text;
alter table users add column if not exists first_name text;
alter table users add column if not exists last_name text;
alter table users add column if not exists phone text;
alter table users add column if not exists role text not null default 'Gestionnaire';
alter table users add column if not exists statut text not null default 'active';
alter table users add column if not exists must_change_password boolean not null default false;
alter table users add column if not exists last_login_at timestamptz;
alter table users
  add column if not exists driver_id uuid references drivers(id) on delete set null;

-- ----------------------------------------------------------------------------
-- 4. VEHICULES
-- ----------------------------------------------------------------------------
create table if not exists vehicles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  brand text not null default '',
  model text not null default '',
  plate text not null default '',
  color text not null default '',
  year integer not null default 0,
  chassis_number text not null default '',
  engine_number text not null default '',
  type text not null default '',
  seats integer not null default 0,
  acquired_at text not null default '',
  purchase_price numeric(14, 2) not null default 0,
  mileage integer not null default 0,
  photo text not null default '',
  status text not null default 'available'
    check (status in ('available', 'in_service', 'maintenance', 'immobilized', 'sold')),
  notes text not null default '',
  created_at text not null default ''
);

-- ----------------------------------------------------------------------------
-- 5. AFFECTATIONS
-- ----------------------------------------------------------------------------
create table if not exists assignments (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  driver_id uuid not null references drivers(id) on delete restrict,
  vehicle_id uuid not null references vehicles(id) on delete restrict,
  start_date text not null default '',
  end_date text not null default '',
  expected_amount numeric(14, 2) not null default 0,
  frequency text not null default 'daily'
    check (frequency in ('daily', 'weekly', 'monthly', 'custom')),
  custom_period_days integer not null default 0,
  -- Jour chauffeur : 1 jour sur N reserve au chauffeur (journalier ; 0 = aucun).
  driver_day_every integer not null default 6,
  due_time text not null default '',
  working_days text not null default '',
  rest_days text not null default '',
  breakdown_terms text not null default '',
  absence_terms text not null default '',
  notes text not null default '',
  status text not null default 'active'
    check (status in ('active', 'ended', 'cancelled')),
  condition_history jsonb not null default '[]'::jsonb,
  created_at text not null default ''
);

-- ----------------------------------------------------------------------------
-- 6. ECHEANCES
-- ----------------------------------------------------------------------------
create table if not exists dues (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references assignments(id) on delete cascade,
  driver_id uuid not null references drivers(id) on delete restrict,
  vehicle_id uuid not null references vehicles(id) on delete restrict,
  period_start text not null default '',
  period_end text not null default '',
  due_date text not null default '',
  expected_amount numeric(14, 2) not null default 0,
  paid_amount numeric(14, 2) not null default 0,
  status text not null default 'pending'
    check (status in ('pending', 'partial', 'paid', 'overdue', 'waived')),
  note text not null default ''
);

-- Une seule échéance par affectation et par date : protège contre les doublons
-- si deux appareils génèrent les échéances automatiques en même temps.
create unique index if not exists dues_assignment_due_date_key
  on dues (assignment_id, due_date);

-- ----------------------------------------------------------------------------
-- 7. VERSEMENTS
-- ----------------------------------------------------------------------------
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null unique,
  assignment_id uuid references assignments(id) on delete set null,
  due_id uuid references dues(id) on delete set null,
  driver_id uuid references drivers(id) on delete set null,
  vehicle_id uuid references vehicles(id) on delete set null,
  date text not null default '',
  period_label text not null default '',
  expected_amount numeric(14, 2) not null default 0,
  amount numeric(14, 2) not null default 0,
  remaining_after numeric(14, 2) not null default 0,
  method text not null default 'cash'
    check (method in ('cash', 'mobile', 'transfer', 'other')),
  received_by uuid references users(id) on delete set null,
  reference text not null default '',
  note text not null default ''
);

-- ----------------------------------------------------------------------------
-- 8. DEPENSES
-- ----------------------------------------------------------------------------
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  date text not null default '',
  category text not null default 'other'
    check (category in ('fuel', 'repair', 'maintenance', 'parts', 'wash', 'parking',
                        'admin', 'insurance', 'taxes', 'salary', 'other')),
  amount numeric(14, 2) not null default 0,
  vehicle_id uuid references vehicles(id) on delete set null,
  driver_id uuid references drivers(id) on delete set null,
  description text not null default '',
  paid_by text not null default '',
  method text not null default 'cash'
    check (method in ('cash', 'mobile', 'transfer', 'other')),
  receipt_url text not null default '',
  notes text not null default '',
  user_id uuid references users(id) on delete set null
);

-- ----------------------------------------------------------------------------
-- 9. AVANCES
-- ----------------------------------------------------------------------------
create table if not exists advances (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  driver_id uuid references drivers(id) on delete set null,
  date text not null default '',
  amount numeric(14, 2) not null default 0,
  reason text not null default '',
  repayment_mode text not null default '',
  installments integer not null default 0,
  repaid_amount numeric(14, 2) not null default 0,
  status text not null default 'open' check (status in ('open', 'closed')),
  note text not null default '',
  user_id uuid references users(id) on delete set null
);

create table if not exists advance_repayments (
  id uuid primary key default gen_random_uuid(),
  advance_id uuid not null references advances(id) on delete cascade,
  driver_id uuid references drivers(id) on delete set null,
  date text not null default '',
  amount numeric(14, 2) not null default 0,
  method text not null default 'cash'
    check (method in ('cash', 'mobile', 'transfer', 'other')),
  note text not null default '',
  user_id uuid references users(id) on delete set null
);

-- ----------------------------------------------------------------------------
-- 10. PANES ET REPARATIONS
-- ----------------------------------------------------------------------------
create table if not exists breakdowns (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid references vehicles(id) on delete set null,
  driver_id uuid references drivers(id) on delete set null,
  reported_at text not null default '',
  description text not null default '',
  severity text not null default 'medium'
    check (severity in ('low', 'medium', 'high', 'critical')),
  photo text not null default '',
  mileage integer not null default 0,
  status text not null default 'open'
    check (status in ('open', 'diagnosed', 'repairing', 'repaired', 'closed')),
  user_id uuid references users(id) on delete set null
);

create table if not exists repairs (
  id uuid primary key default gen_random_uuid(),
  breakdown_id uuid references breakdowns(id) on delete set null,
  vehicle_id uuid references vehicles(id) on delete set null,
  garage text not null default '',
  diagnosis text not null default '',
  estimated_cost numeric(14, 2) not null default 0,
  actual_cost numeric(14, 2) not null default 0,
  start_date text not null default '',
  end_date text not null default '',
  parts text not null default '',
  notes text not null default '',
  status text not null default 'planned'
    check (status in ('planned', 'in_progress', 'done')),
  user_id uuid references users(id) on delete set null
);

-- ----------------------------------------------------------------------------
-- 11. KILOMETRAGE ET ENTRETIEN
-- ----------------------------------------------------------------------------
create table if not exists mileage_logs (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid references vehicles(id) on delete cascade,
  driver_id uuid references drivers(id) on delete set null,
  date text not null default '',
  mileage integer not null default 0,
  note text not null default '',
  user_id uuid references users(id) on delete set null
);

create table if not exists maintenance_tasks (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid references vehicles(id) on delete cascade,
  type text not null default 'other'
    check (type in ('oil', 'tires', 'technical', 'service', 'other')),
  title text not null default '',
  due_mileage integer not null default 0,
  due_date text not null default '',
  done_at text not null default '',
  status text not null default 'planned'
    check (status in ('planned', 'done', 'overdue')),
  notes text not null default '',
  user_id uuid references users(id) on delete set null
);

-- ----------------------------------------------------------------------------
-- 12. DOCUMENTS
-- ----------------------------------------------------------------------------
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'other'
    check (type in ('license', 'registration', 'insurance', 'technical',
                    'transport_auth', 'contract', 'receipt', 'invoice', 'other')),
  title text not null default '',
  reference text not null default '',
  driver_id uuid references drivers(id) on delete set null,
  vehicle_id uuid references vehicles(id) on delete set null,
  issued_at text not null default '',
  expires_at text not null default '',
  file_url text not null default '',
  notes text not null default '',
  created_at text not null default ''
);

-- ----------------------------------------------------------------------------
-- 13. TRESORERIE ET CAISSE
-- ----------------------------------------------------------------------------
create table if not exists treasury_entries (
  id uuid primary key default gen_random_uuid(),
  date text not null default '',
  type text not null default 'in' check (type in ('in', 'out')),
  category text not null default '',
  amount numeric(14, 2) not null default 0,
  method text not null default 'cash'
    check (method in ('cash', 'mobile', 'transfer', 'other')),
  reference text not null default '',
  description text not null default '',
  user_id uuid references users(id) on delete set null
);

create table if not exists cash_sessions (
  id uuid primary key default gen_random_uuid(),
  date text not null default '',
  opening_amount numeric(14, 2) not null default 0,
  closing_amount numeric(14, 2) not null default 0,
  theoretical_amount numeric(14, 2) not null default 0,
  real_amount numeric(14, 2) not null default 0,
  difference numeric(14, 2) not null default 0,
  note text not null default '',
  status text not null default 'closed' check (status in ('open', 'closed')),
  user_id uuid references users(id) on delete set null
);

-- ----------------------------------------------------------------------------
-- 14. JOURNAL D'AUDIT
-- ----------------------------------------------------------------------------
create table if not exists audit_entries (
  id uuid primary key default gen_random_uuid(),
  date text not null default '',
  user_id uuid references users(id) on delete set null,
  action text not null default '',
  entity text not null default '',
  entity_id text not null default '',
  old_value text not null default '',
  new_value text not null default '',
  reason text not null default ''
);

-- ----------------------------------------------------------------------------
-- 15. SUIVI GPS
-- Positions envoyees par le smartphone du chauffeur (source = smartphone)
-- ou, plus tard, par un boitier GPS (source = device).
-- ----------------------------------------------------------------------------
create table if not exists gps_positions (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references vehicles(id) on delete cascade,
  driver_id uuid references drivers(id) on delete set null,
  latitude numeric(10, 6) not null default 0,
  longitude numeric(10, 6) not null default 0,
  accuracy numeric(10, 2) not null default 0,
  speed numeric(10, 2) not null default 0,
  heading numeric(10, 2) not null default 0,
  recorded_at text not null default '',
  source text not null default 'smartphone'
    check (source in ('smartphone', 'device'))
);

-- ----------------------------------------------------------------------------
-- 16. RELAXATION DES COLONNES OPTIONNELLES
-- Forge Console considere toute colonne NOT NULL comme obligatoire a la creation,
-- meme lorsqu'une valeur par defaut existe. On rend donc nullables les champs
-- optionnels ; les cles metier et les FK obligatoires restent NOT NULL.
-- ----------------------------------------------------------------------------
alter table company_settings alter column name drop not null;
alter table company_settings alter column legal_name drop not null;
alter table company_settings alter column address drop not null;
alter table company_settings alter column phone drop not null;
alter table company_settings alter column email drop not null;
alter table company_settings alter column currency drop not null;
alter table company_settings alter column timezone drop not null;
alter table company_settings alter column receipt_prefix drop not null;
alter table company_settings alter column default_amount drop not null;
alter table company_settings alter column default_frequency drop not null;
alter table company_settings alter column created_at drop not null;
alter table company_settings alter column updated_at drop not null;
alter table users alter column role drop not null;
alter table users alter column statut drop not null;
alter table users alter column must_change_password drop not null;
alter table users alter column created_at drop not null;
alter table users alter column updated_at drop not null;
alter table drivers alter column first_name drop not null;
alter table drivers alter column middle_name drop not null;
alter table drivers alter column last_name drop not null;
alter table drivers alter column gender drop not null;
alter table drivers alter column birth_date drop not null;
alter table drivers alter column phone drop not null;
alter table drivers alter column address drop not null;
alter table drivers alter column emergency_contact drop not null;
alter table drivers alter column license_number drop not null;
alter table drivers alter column license_category drop not null;
alter table drivers alter column license_issued_at drop not null;
alter table drivers alter column license_expires_at drop not null;
alter table drivers alter column photo drop not null;
alter table drivers alter column hired_at drop not null;
alter table drivers alter column status drop not null;
alter table drivers alter column notes drop not null;
alter table drivers alter column created_at drop not null;
alter table vehicles alter column brand drop not null;
alter table vehicles alter column model drop not null;
alter table vehicles alter column plate drop not null;
alter table vehicles alter column color drop not null;
alter table vehicles alter column year drop not null;
alter table vehicles alter column chassis_number drop not null;
alter table vehicles alter column engine_number drop not null;
alter table vehicles alter column type drop not null;
alter table vehicles alter column seats drop not null;
alter table vehicles alter column acquired_at drop not null;
alter table vehicles alter column purchase_price drop not null;
alter table vehicles alter column mileage drop not null;
alter table vehicles alter column photo drop not null;
alter table vehicles alter column status drop not null;
alter table vehicles alter column notes drop not null;
alter table vehicles alter column created_at drop not null;
-- Jour chauffeur (1 jour sur N, journalier). Les affectations existantes passent a 6 (5 jours agence, le 6e chauffeur).
alter table assignments add column if not exists driver_day_every integer not null default 6;
alter table assignments alter column start_date drop not null;
alter table assignments alter column end_date drop not null;
alter table assignments alter column expected_amount drop not null;
alter table assignments alter column frequency drop not null;
alter table assignments alter column custom_period_days drop not null;
alter table assignments alter column due_time drop not null;
alter table assignments alter column working_days drop not null;
alter table assignments alter column rest_days drop not null;
alter table assignments alter column breakdown_terms drop not null;
alter table assignments alter column absence_terms drop not null;
alter table assignments alter column notes drop not null;
alter table assignments alter column status drop not null;
alter table assignments alter column condition_history drop not null;
alter table assignments alter column created_at drop not null;
alter table dues alter column period_start drop not null;
alter table dues alter column period_end drop not null;
alter table dues alter column due_date drop not null;
alter table dues alter column expected_amount drop not null;
alter table dues alter column paid_amount drop not null;
alter table dues alter column status drop not null;
alter table dues alter column note drop not null;
alter table payments alter column date drop not null;
alter table payments alter column period_label drop not null;
alter table payments alter column expected_amount drop not null;
alter table payments alter column amount drop not null;
alter table payments alter column remaining_after drop not null;
alter table payments alter column method drop not null;
alter table payments alter column reference drop not null;
alter table payments alter column note drop not null;
alter table expenses alter column date drop not null;
alter table expenses alter column category drop not null;
alter table expenses alter column amount drop not null;
alter table expenses alter column description drop not null;
alter table expenses alter column paid_by drop not null;
alter table expenses alter column method drop not null;
alter table expenses alter column receipt_url drop not null;
alter table expenses alter column notes drop not null;
alter table advances alter column date drop not null;
alter table advances alter column amount drop not null;
alter table advances alter column reason drop not null;
alter table advances alter column repayment_mode drop not null;
alter table advances alter column installments drop not null;
alter table advances alter column repaid_amount drop not null;
alter table advances alter column status drop not null;
alter table advances alter column note drop not null;
alter table advance_repayments alter column date drop not null;
alter table advance_repayments alter column amount drop not null;
alter table advance_repayments alter column method drop not null;
alter table advance_repayments alter column note drop not null;
alter table breakdowns alter column reported_at drop not null;
alter table breakdowns alter column description drop not null;
alter table breakdowns alter column severity drop not null;
alter table breakdowns alter column photo drop not null;
alter table breakdowns alter column mileage drop not null;
alter table breakdowns alter column status drop not null;
alter table repairs alter column garage drop not null;
alter table repairs alter column diagnosis drop not null;
alter table repairs alter column estimated_cost drop not null;
alter table repairs alter column actual_cost drop not null;
alter table repairs alter column start_date drop not null;
alter table repairs alter column end_date drop not null;
alter table repairs alter column parts drop not null;
alter table repairs alter column notes drop not null;
alter table repairs alter column status drop not null;
alter table mileage_logs alter column date drop not null;
alter table mileage_logs alter column mileage drop not null;
alter table mileage_logs alter column note drop not null;
alter table maintenance_tasks alter column type drop not null;
alter table maintenance_tasks alter column title drop not null;
alter table maintenance_tasks alter column due_mileage drop not null;
alter table maintenance_tasks alter column due_date drop not null;
alter table maintenance_tasks alter column done_at drop not null;
alter table maintenance_tasks alter column status drop not null;
alter table maintenance_tasks alter column notes drop not null;
alter table documents alter column type drop not null;
alter table documents alter column title drop not null;
alter table documents alter column reference drop not null;
alter table documents alter column issued_at drop not null;
alter table documents alter column expires_at drop not null;
alter table documents alter column file_url drop not null;
alter table documents alter column notes drop not null;
alter table documents alter column created_at drop not null;
alter table treasury_entries alter column date drop not null;
alter table treasury_entries alter column type drop not null;
alter table treasury_entries alter column category drop not null;
alter table treasury_entries alter column amount drop not null;
alter table treasury_entries alter column method drop not null;
alter table treasury_entries alter column reference drop not null;
alter table treasury_entries alter column description drop not null;
alter table cash_sessions alter column date drop not null;
alter table cash_sessions alter column opening_amount drop not null;
alter table cash_sessions alter column closing_amount drop not null;
alter table cash_sessions alter column theoretical_amount drop not null;
alter table cash_sessions alter column real_amount drop not null;
alter table cash_sessions alter column difference drop not null;
alter table cash_sessions alter column note drop not null;
alter table cash_sessions alter column status drop not null;
alter table audit_entries alter column date drop not null;
alter table audit_entries alter column action drop not null;
alter table audit_entries alter column entity drop not null;
alter table audit_entries alter column entity_id drop not null;
alter table audit_entries alter column old_value drop not null;
alter table audit_entries alter column new_value drop not null;
alter table audit_entries alter column reason drop not null;

-- ----------------------------------------------------------------------------
-- 17. INDEX
-- ----------------------------------------------------------------------------
create index if not exists idx_users_role on users (role);
create index if not exists idx_users_driver on users (driver_id);

create index if not exists idx_drivers_status on drivers (status);
create index if not exists idx_vehicles_status on vehicles (status);
create index if not exists idx_assignments_driver on assignments (driver_id);
create index if not exists idx_assignments_vehicle on assignments (vehicle_id);
create index if not exists idx_assignments_status on assignments (status);
create index if not exists idx_dues_assignment on dues (assignment_id);
create index if not exists idx_dues_driver on dues (driver_id);
create index if not exists idx_dues_vehicle on dues (vehicle_id);
create index if not exists idx_dues_status on dues (status);
create index if not exists idx_dues_due_date on dues (due_date);
create index if not exists idx_payments_assignment on payments (assignment_id);
create index if not exists idx_payments_due on payments (due_id);
create index if not exists idx_payments_driver on payments (driver_id);
create index if not exists idx_payments_vehicle on payments (vehicle_id);
create index if not exists idx_payments_date on payments (date);
create index if not exists idx_expenses_vehicle on expenses (vehicle_id);
create index if not exists idx_expenses_driver on expenses (driver_id);
create index if not exists idx_expenses_date on expenses (date);
create index if not exists idx_advances_driver on advances (driver_id);
create index if not exists idx_advances_status on advances (status);
create index if not exists idx_advance_repayments_advance on advance_repayments (advance_id);
create index if not exists idx_advance_repayments_driver on advance_repayments (driver_id);
create index if not exists idx_breakdowns_vehicle on breakdowns (vehicle_id);
create index if not exists idx_breakdowns_driver on breakdowns (driver_id);
create index if not exists idx_breakdowns_status on breakdowns (status);
create index if not exists idx_repairs_breakdown on repairs (breakdown_id);
create index if not exists idx_repairs_vehicle on repairs (vehicle_id);
create index if not exists idx_repairs_status on repairs (status);
create index if not exists idx_mileage_logs_vehicle on mileage_logs (vehicle_id);
create index if not exists idx_mileage_logs_driver on mileage_logs (driver_id);
create index if not exists idx_mileage_logs_date on mileage_logs (date);
create index if not exists idx_maintenance_tasks_vehicle on maintenance_tasks (vehicle_id);
create index if not exists idx_maintenance_tasks_status on maintenance_tasks (status);
create index if not exists idx_maintenance_tasks_due_date on maintenance_tasks (due_date);
create index if not exists idx_documents_driver on documents (driver_id);
create index if not exists idx_documents_vehicle on documents (vehicle_id);
create index if not exists idx_documents_expires_at on documents (expires_at);
create index if not exists idx_treasury_entries_date on treasury_entries (date);
create index if not exists idx_treasury_entries_type on treasury_entries (type);
create index if not exists idx_cash_sessions_date on cash_sessions (date);
create index if not exists idx_audit_entries_date on audit_entries (date);
create index if not exists idx_audit_entries_user on audit_entries (user_id);
create index if not exists idx_gps_positions_vehicle on gps_positions (vehicle_id, recorded_at);
create index if not exists idx_gps_positions_driver on gps_positions (driver_id);
create index if not exists idx_gps_positions_recorded_at on gps_positions (recorded_at);

-- ----------------------------------------------------------------------------
-- 18. AMORCAGE MINIMAL
-- Aucune donnee metier : uniquement l'agence et un proprietaire initial.
-- Mot de passe initial : admin  (a changer apres la premiere connexion)
-- ----------------------------------------------------------------------------
insert into company_settings (
  business_id, name, legal_name, address, phone, email, currency, timezone,
  receipt_prefix, default_amount, default_frequency
) values (
  'main',
  'ROOT TAXI KOLWEZI',
  'Root-Taxikz Agence de Transport SARL',
  'Avenue Kasa-Vubu, Kolwezi, Province du Lualaba',
  '+243 970 000 000',
  'contact@root-taxikz.cd',
  'FC',
  'Africa/Lubumbashi',
  'REC',
  20000,
  'daily'
)
on conflict (business_id) do nothing;

insert into users (email, password_hash, name, first_name, last_name, role, statut)
values (
  'admin@roottaxi.cd',
  '$2b$10$Idwry51cuXXcm61Op66h7OHemRKK9curqmMBqzv9XvCWCs5G.b5aS',
  'Direction Root-Taxikz',
  'Direction',
  'Root-Taxikz',
  'admin',
  'active'
)
on conflict (email) do nothing;
