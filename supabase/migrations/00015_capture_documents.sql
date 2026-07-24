-- Capture documents: physical comprobante photos/PDFs processed via OCR
-- Separate lifecycle from comprobantes — linked via comprobante_id on approval.

create table capture_documents (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references tenants(id),
  storage_path  text not null,
  filename      text not null,
  mime_type     text not null,
  file_size_bytes integer,
  status        text not null default 'UPLOADED'
    check (status in ('UPLOADED','PROCESSING','OCR_DONE','APPROVED','FAILED','REJECTED')),
  ocr_result    jsonb,
  cuenta_sugerida   text,
  cuenta_aprobada   text,
  razon_clasificacion text,
  confianza_ocr numeric(3,2),
  comprobante_id uuid references comprobantes(id),
  error_message text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index idx_capture_documents_tenant_status
  on capture_documents (tenant_id, status);

create index idx_capture_documents_tenant_created
  on capture_documents (tenant_id, created_at desc);

alter table capture_documents enable row level security;

create policy tenant_isolation_capture_documents on capture_documents
  for all using (tenant_id = get_my_tenant_id());

-- Supabase Storage bucket (created via dashboard or CLI, this is documentation)
-- insert into storage.buckets (id, name, public) values ('captura-docs', 'captura-docs', false);
