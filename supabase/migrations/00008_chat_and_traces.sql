-- Chat messages: visible conversation turns only
CREATE TABLE chat_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    conversation_id uuid NOT NULL,
    role text NOT NULL CHECK (role IN ('user', 'assistant')),
    content text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_chat_messages_conv ON chat_messages (tenant_id, conversation_id, created_at);

ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_chat_messages ON chat_messages
    FOR ALL USING (tenant_id = get_my_tenant_id());

-- Agent traces: full execution audit log
CREATE TABLE agent_traces (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    conversation_id uuid NOT NULL,
    message_id uuid REFERENCES chat_messages(id),
    domain text,
    model text,
    tools_called jsonb DEFAULT '[]'::jsonb,
    input_tokens int DEFAULT 0,
    output_tokens int DEFAULT 0,
    total_duration_ms int DEFAULT 0,
    error text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_agent_traces_conv ON agent_traces (tenant_id, conversation_id);

ALTER TABLE agent_traces ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_agent_traces ON agent_traces
    FOR ALL USING (tenant_id = get_my_tenant_id());
