create extension if not exists "pgcrypto";

create table if not exists users (
  "id"            uuid primary key default gen_random_uuid(),
  "userName"      text not null unique,
  "authProvider"  text not null check ("authProvider" in ('google', 'email')),
  "googleUid"     text unique,
  "email"         text unique,
  "passwordHash"  text,
  "isActive"      boolean not null default true,
  "createdAt"     timestamptz not null default now(),
  "lastSeenAt"    timestamptz,

  constraint google_user_check check (
    "authProvider" != 'google' or "googleUid" is not null
  ),
  constraint email_user_check check (
    "authProvider" != 'email' or ("email" is not null and "passwordHash" is not null)
  )
);

create index if not exists idx_users_google_uid on users("googleUid");
create index if not exists idx_users_email      on users("email");
create index if not exists idx_users_username   on users("userName");