-- Uplift — which provider sent each mail.
-- The log row is written by upl_mail_reserve before the send; the function
-- stamps the provider after the send, so a refused send keeps its provider too.
-- Old rows were all Resend, so that is the default.

alter table public.upl_mail_log
  add column if not exists provider text not null default 'resend';

alter table public.upl_mail_log
  drop constraint if exists upl_mail_log_provider_check;

alter table public.upl_mail_log
  add constraint upl_mail_log_provider_check
  check (provider in ('brevo', 'resend'));

-- RLS stays on with no policy. The service role stamps the row, and needs
-- update rights for that one column.
grant select, update on public.upl_mail_log to service_role;
