from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    openrouter_api_key: str = ""
    openai_api_key: str = ""
    supervisor_model: str = "openai/gpt-4o-mini"
    subagent_model: str = "openai/gpt-4o"
    dev_mode: bool = False
    sunat_mock: bool = False
    supabase_jwt_secret: str = ""

    model_config = {"env_file": (".env", ".env.local"), "extra": "ignore"}


settings = Settings()
