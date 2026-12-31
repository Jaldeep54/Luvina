-- Remembers when an order reached each status, so customers can follow it.
alter table public.orders add column status_times jsonb not null default '{}';
update public.orders set status_times = jsonb_strip_nulls(jsonb_build_object('pending', created_at, 'paid', paid_at));

create function private.note_status() returns trigger language plpgsql set search_path = '' as $$
begin
  new.status_times := new.status_times || jsonb_build_object(new.status, now());
  return new;
end $$;
create trigger orders_first_status before insert on public.orders for each row execute function private.note_status();
create trigger orders_new_status before update of status on public.orders for each row
  when (old.status is distinct from new.status) execute function private.note_status();
