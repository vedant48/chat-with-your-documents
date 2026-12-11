-- Enable pgvector extension for 384-dimensional embeddings
create extension if not exists vector;

-- Documents table
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  version int not null default 1,
  superseded_at timestamptz null,
  created_at timestamptz default now()
);

-- Partial index for active (non-superseded) document lookups
create index if not exists idx_documents_active
  on documents (user_id, id)
  where superseded_at is null;

-- Chunks table
create table if not exists chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(id) on delete cascade,
  user_id uuid not null,
  content text not null,
  page int,
  embedding vector(384),
  created_at timestamptz default now()
);

create index if not exists idx_chunks_document_id on chunks (document_id);
create index if not exists idx_chunks_user_id on chunks (user_id);
create index if not exists idx_chunks_embedding_ivfflat
  on chunks using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

-- Chats table
create table if not exists chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  document_id uuid not null references documents(id) on delete cascade,
  title text,
  created_at timestamptz default now()
);

-- Messages table
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references chats(id) on delete cascade,
  user_id uuid not null,
  role text not null,
  content text not null,
  citations jsonb,
  created_at timestamptz default now()
);

create index if not exists idx_messages_chat_id on messages (chat_id);

-- API keys table
create table if not exists api_keys (
  user_id uuid primary key,
  provider text not null,
  model text,
  key_cipher text not null,
  created_at timestamptz default now()
);

-- Vector similarity search restricted to active (non-superseded) documents
create or replace function match_chunks(
  p_document_id uuid,
  p_query_embedding vector(384),
  p_limit int default 6
)
returns table (
  id uuid,
  content text,
  page int,
  similarity float
)
language sql
stable
as $$
  select
    c.id,
    c.content,
    c.page,
    1 - (c.embedding <=> p_query_embedding) as similarity
  from chunks c
  join documents d on d.id = c.document_id
  where c.document_id = p_document_id
    and d.superseded_at is null
  order by c.embedding <=> p_query_embedding
  limit p_limit;
$$;
