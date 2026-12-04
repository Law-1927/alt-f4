alter table public.notifications
    add column dismissed_at timestamptz;

revoke update on table public.notifications from public, anon, authenticated;

grant update (dismissed_at) on table public.notifications to authenticated;

create policy "notifications: recipients dismiss own"
    on public.notifications
    for update to authenticated
    using (
        recipient_id = (select auth.uid())
        and dismissed_at is null
    )
    with check (
        recipient_id = (select auth.uid())
        and dismissed_at is not null
    );
