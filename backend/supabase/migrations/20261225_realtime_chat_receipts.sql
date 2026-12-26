-- ============================================================================
-- BriefResolve — Migration: WhatsApp-like Real-Time Chat Receipts & Security
-- ============================================================================
-- Safe, additive, and idempotent.
-- Preserves all existing messages, IDs, attachments, and conversation links.
-- Run AFTER backend/supabase/schema.sql in the Supabase SQL Editor.

-- 1. Receipt & idempotency columns on public.messages
alter table public.messages
  add column if not exists client_msg_id text,
  add column if not exists sent_at timestamptz,
  add column if not exists delivered_at timestamptz;

-- Backfill historical rows safely without modifying created_at or read_at
update public.messages
set sent_at = created_at
where sent_at is null;

update public.messages
set delivered_at = read_at
where delivered_at is null
  and read_at is not null;

alter table public.messages
  alter column sent_at set default now(),
  alter column sent_at set not null;

-- 2. Idempotency constraint so retries never create duplicate messages
create unique index if not exists idx_messages_client_msg_id
  on public.messages (conversation_id, sender_id, client_msg_id)
  where client_msg_id is not null;

-- 3. Performance indexes for pagination, sync, and receipt batching
create index if not exists idx_messages_conv_created_desc
  on public.messages (conversation_id, created_at desc, id desc);

create index if not exists idx_messages_conv_undelivered
  on public.messages (conversation_id, sender_id)
  where delivered_at is null;

create index if not exists idx_messages_conv_unread
  on public.messages (conversation_id, sender_id)
  where read_at is null;

create index if not exists idx_conversations_client_last_msg
  on public.conversations (client_id, last_message_at desc);

create index if not exists idx_conversations_dev_last_msg
  on public.conversations (developer_id, last_message_at desc);

-- 4. Guard message updates: recipients may ONLY advance delivery/read receipts
--    (prevents editing message body, spoofing sender_id, or clearing receipts).
create or replace function public.protect_message_receipt_update()
returns trigger
language plpgsql
as $$
begin
  if current_setting('role', true) <> 'service_role' then
    -- Lock immutable message content & identity fields
    if new.id is distinct from old.id
      or new.conversation_id is distinct from old.conversation_id
      or new.sender_id is distinct from old.sender_id
      or new.body is distinct from old.body
      or new.message_type is distinct from old.message_type
      or new.attachment_id is distinct from old.attachment_id
      or new.attachment_name is distinct from old.attachment_name
      or new.attachment_mime is distinct from old.attachment_mime
      or new.attachment_size is distinct from old.attachment_size
      or new.client_msg_id is distinct from old.client_msg_id
      or new.sent_at is distinct from old.sent_at
      or new.created_at is distinct from old.created_at then
      raise exception 'Only delivery and read receipt timestamps may be updated.';
    end if;

    -- Sender cannot mark their own message as delivered or read
    if old.sender_id = auth.uid() then
      raise exception 'Senders cannot acknowledge delivery or read receipts for their own messages.';
    end if;

    -- Preserve monotonic receipt timestamps (never clear or overwrite once set)
    if old.delivered_at is not null then
      new.delivered_at := old.delivered_at;
    end if;

    if old.read_at is not null then
      new.read_at := old.read_at;
    end if;

    -- Marking a message read implies it was also delivered
    if new.read_at is not null and new.delivered_at is null then
      new.delivered_at := new.read_at;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_message_receipt_update on public.messages;
create trigger trg_protect_message_receipt_update
  before update on public.messages
  for each row execute procedure public.protect_message_receipt_update();

-- 5. Tighten Row Level Security on public.messages
drop policy if exists "messages_insert" on public.messages;
create policy "messages_insert" on public.messages
  for insert with check (
    sender_id = auth.uid()
    and public.can_access_conversation(conversation_id)
    and delivered_at is null
    and read_at is null
  );

drop policy if exists "messages_update_read" on public.messages;
create policy "messages_update_read" on public.messages
  for update using (
    public.can_access_conversation(conversation_id)
    and sender_id is distinct from auth.uid()
  )
  with check (
    public.can_access_conversation(conversation_id)
    and sender_id is distinct from auth.uid()
  );

-- 6. Fast conversation summary RPC (eliminates loading full message history
--    for every thread just to render the conversation sidebar).
--    SECURITY INVOKER ensures caller's RLS policies are strictly enforced.
create or replace function public.get_conversation_summaries()
returns table (
  conversation_id uuid,
  last_message_id uuid,
  last_message_sender_id uuid,
  last_message_body text,
  last_message_type text,
  last_message_attachment_name text,
  last_message_created_at timestamptz,
  last_message_sent_at timestamptz,
  last_message_delivered_at timestamptz,
  last_message_read_at timestamptz,
  last_message_client_msg_id text,
  unread_count bigint,
  undelivered_count bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    c.id as conversation_id,
    lm.id as last_message_id,
    lm.sender_id as last_message_sender_id,
    lm.body as last_message_body,
    lm.message_type as last_message_type,
    lm.attachment_name as last_message_attachment_name,
    lm.created_at as last_message_created_at,
    lm.sent_at as last_message_sent_at,
    lm.delivered_at as last_message_delivered_at,
    lm.read_at as last_message_read_at,
    lm.client_msg_id as last_message_client_msg_id,
    coalesce(stats.unread_count, 0) as unread_count,
    coalesce(stats.undelivered_count, 0) as undelivered_count
  from public.conversations c
  left join lateral (
    select
      m.id,
      m.sender_id,
      m.body,
      m.message_type,
      m.attachment_name,
      m.created_at,
      m.sent_at,
      m.delivered_at,
      m.read_at,
      m.client_msg_id
    from public.messages m
    where m.conversation_id = c.id
    order by m.created_at desc, m.id desc
    limit 1
  ) lm on true
  left join lateral (
    select
      count(*) filter (where m.sender_id is distinct from auth.uid() and m.read_at is null) as unread_count,
      count(*) filter (where m.sender_id is distinct from auth.uid() and m.delivered_at is null) as undelivered_count
    from public.messages m
    where m.conversation_id = c.id
  ) stats on true
  where c.client_id = auth.uid() or c.developer_id = auth.uid()
  order by c.last_message_at desc;
$$;

grant execute on function public.get_conversation_summaries() to authenticated;

-- 7. Ensure Realtime broadcasts complete row data on UPDATE/INSERT for receipts
alter table public.messages replica identity full;

do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.conversations;
exception when duplicate_object then null; when undefined_object then null; end $$;
