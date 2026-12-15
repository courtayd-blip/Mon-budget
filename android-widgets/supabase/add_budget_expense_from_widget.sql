-- Atomically append one expense to the signed-in user's existing Mon Budget backup.
-- SECURITY INVOKER means the existing budget_backups RLS policies remain in force.
create or replace function public.add_budget_expense_from_widget(
  p_name text,
  p_amount numeric,
  p_date date
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise.';
  end if;
  if p_name is null or pg_catalog.btrim(p_name) = '' then
    raise exception 'Le détail de la dépense est obligatoire.';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000000 then
    raise exception 'Le montant est invalide.';
  end if;
  if p_date is null then
    raise exception 'La date est obligatoire.';
  end if;

  update public.budget_backups
  set backup_data = pg_catalog.jsonb_set(
        coalesce(backup_data, '{}'::jsonb),
        '{data}',
        coalesce(backup_data -> 'data', '{}'::jsonb) ||
        pg_catalog.jsonb_build_object(
          'expenses',
          coalesce(backup_data -> 'data' -> 'expenses', '[]'::jsonb) ||
          pg_catalog.jsonb_build_array(
            pg_catalog.jsonb_build_object(
              'name', pg_catalog.btrim(p_name),
              'amount', p_amount,
              'date', pg_catalog.to_char(p_date, 'DD/MM/YYYY'),
              'dateISO', p_date::text
            )
          )
        ),
        true
      ),
      updated_at = pg_catalog.now()
  where user_id = auth.uid()
  returning backup_data into v_result;

  if not found then
    raise exception 'Aucune sauvegarde Mon Budget trouvée. Ouvre Mon Budget et vérifie sa sauvegarde en ligne avant de réessayer.';
  end if;

  return v_result;
end;
$function$;

revoke all privileges on function public.add_budget_expense_from_widget(text, numeric, date) from public, anon;
grant execute on function public.add_budget_expense_from_widget(text, numeric, date) to authenticated;
