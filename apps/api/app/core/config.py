from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    openrouter_api_key: str = ""
    openai_api_key: str = ""

    # -- Server ("grande") models — all served through OpenRouter --------------
    # The supervisor routes/classifies (lighter), subagents reason (heavier).
    # These are the models used whenever a component runs server-side: either
    # because its feature flag is "grande", or as the fallback when on-device
    # inference is unavailable (no WebGPU / offline with no cache).
    supervisor_model: str = "google/gemma-4-26b-a4b-it"
    subagent_model: str = "google/gemma-4-31b-it"

    # OCR is vision + server-only (browser on-device tiers are text-only).
    # Default to Gemma 4 grande; fall back to OpenAI vision automatically on
    # error (e.g. if OpenRouter does not expose image_url for the gemma model).
    ocr_model: str = "google/gemma-4-31b-it"
    ocr_fallback_model: str = "openai/gpt-4o"

    # -- On-device tiers (informational; the frontend router picks by device) --
    # The tenant flag only chooses "auto on-device" vs "grande". Which on-device
    # tier actually runs is decided by device capability at runtime:
    # E2B on mobile, E4B on desktop, with a server ("grande") fallback.
    ondevice_mobile_model: str = "gemma-4-e2b"
    ondevice_desktop_model: str = "gemma-4-e4b"

    dev_mode: bool = False
    sunat_mock: bool = False
    supabase_jwt_secret: str = ""

    model_config = {"env_file": (".env", ".env.local"), "extra": "ignore"}


settings = Settings()
