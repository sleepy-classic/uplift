-- The code for one site costs 19 €, not 29 €. The monthly plans do not change.

update public.upl_settings
set price_line = 'Free to look. 19 € to keep the code.'
where id = 1 and price_line = 'Free to look. 29 € to keep the code.';

alter table public.upl_settings
  alter column price_line set default 'Free to look. 19 € to keep the code.';
