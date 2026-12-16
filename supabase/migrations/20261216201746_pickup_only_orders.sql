-- Keep historical orders intact while accepting only pickup orders going forward.
create or replace function public._require_pickup_order()
returns trigger language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.fulfillment is distinct from 'pickup'
     or nullif(btrim(coalesce(new.delivery_address, '')), '') is not null then
    raise exception 'PICKUP_ONLY';
  end if;
  return new;
end;
$$;

revoke all on function public._require_pickup_order() from public, anon, authenticated;
create trigger require_pickup_order
before insert on public.orders
for each row execute function public._require_pickup_order();

-- Staff can confirm receipt of money without changing order stages.
create or replace function public.shop_admin_update_order(
  p_order_id uuid, p_status text, p_confirm_payment boolean default false
)
returns void language plpgsql security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_membership_id uuid;
  v_status text;
begin
  perform public._assert_shop_admin();
  select membership_id, status into v_membership_id, v_status
    from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if p_status is distinct from v_status then raise exception 'ORDER_STATUS_EDIT_DISABLED'; end if;
  if p_confirm_payment is distinct from true then return; end if;
  update public.orders set updated_at = now(),
    shop_last_handled_by = auth.uid(), shop_last_handled_at = now(),
    shop_payment_confirmed_at = coalesce(shop_payment_confirmed_at, now()),
    shop_payment_confirmed_by = coalesce(shop_payment_confirmed_by, auth.uid())
  where id = p_order_id;
  if v_membership_id is not null then
    update public.memberships set status = 'active' where id = v_membership_id and status = 'pending';
  end if;
end;
$$;
revoke all on function public.shop_admin_update_order(uuid, text, boolean) from public, anon;
grant execute on function public.shop_admin_update_order(uuid, text, boolean) to authenticated;
