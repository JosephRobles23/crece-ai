-- Conversations: groups chat_messages into named threads
CREATE TABLE conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    title text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_conversations_tenant ON conversations (tenant_id, updated_at DESC);

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_conversations ON conversations
    FOR ALL USING (tenant_id = get_my_tenant_id());

-- Backfill conversations from existing chat_messages
INSERT INTO conversations (id, tenant_id, title, created_at, updated_at)
SELECT DISTINCT ON (cm.conversation_id)
    cm.conversation_id,
    cm.tenant_id,
    COALESCE(first_msg.title, 'Conversación'),
    cm.created_at,
    cm.created_at
FROM chat_messages cm
LEFT JOIN LATERAL (
    SELECT LEFT(content, 60) AS title
    FROM chat_messages
    WHERE conversation_id = cm.conversation_id AND role = 'user'
    ORDER BY created_at
    LIMIT 1
) first_msg ON true
ORDER BY cm.conversation_id, cm.created_at
ON CONFLICT DO NOTHING;

-- Link chat_messages to conversations
ALTER TABLE chat_messages
    ADD CONSTRAINT fk_chat_messages_conversation
    FOREIGN KEY (conversation_id) REFERENCES conversations(id);
