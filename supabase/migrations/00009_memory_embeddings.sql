-- Semantic memory: conversation summaries with vector embeddings
CREATE TABLE memory_embeddings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    conversation_id uuid NOT NULL,
    summary text NOT NULL,
    embedding vector(1536) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_memory_embeddings_tenant ON memory_embeddings (tenant_id);
CREATE INDEX idx_memory_embeddings_vector ON memory_embeddings
    USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

ALTER TABLE memory_embeddings ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_memory_embeddings ON memory_embeddings
    FOR ALL USING (tenant_id = get_my_tenant_id());

-- RPC function for similarity search
CREATE OR REPLACE FUNCTION match_memories(
    p_tenant_id uuid,
    p_embedding vector(1536),
    p_limit int DEFAULT 5
)
RETURNS TABLE (
    id uuid,
    conversation_id uuid,
    summary text,
    similarity float
)
LANGUAGE sql STABLE
AS $$
    SELECT id, conversation_id, summary,
           1 - (embedding <=> p_embedding) AS similarity
    FROM memory_embeddings
    WHERE tenant_id = p_tenant_id
    ORDER BY embedding <=> p_embedding
    LIMIT p_limit;
$$;
