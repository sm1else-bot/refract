from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import model_validator, Field, SecretStr


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file='.env', extra='ignore', hide_input_in_errors=True)
    environment: str = 'development'
    archive_mode: bool = True
    llm_provider: str = 'mock'
    openrouter_api_key: str = ''
    openrouter_model: str = ''
    openrouter_base_url: str = 'https://openrouter.ai/api/v1'
    openai_compat_api_key: SecretStr = SecretStr('')
    openai_compat_base_url: str = ''
    openai_compat_model: str = ''
    allow_paid_inference: bool = False
    database_path: str = 'data/refract.sqlite'
    max_model_calls_per_run: int = Field(default=8, gt=0, le=32)
    max_daily_model_calls: int = Field(default=600, gt=0)
    max_concurrent_model_calls: int = Field(default=3, gt=0, le=16)
    max_concurrent_runs: int = Field(default=3, gt=0, le=32)
    max_run_duration_seconds: int = Field(default=180, gt=0, le=900)
    max_runs_per_hour: int = Field(default=3, gt=0)
    max_retries: int = Field(default=1, ge=0, le=2)
    development_verification: bool = True
    public_origin: str = 'http://127.0.0.1:5173'
    turnstile_secret: str = ''
    turnstile_site_key: str = ''
    frontend_dist: str = str(Path(__file__).resolve().parents[2] / 'frontend' / 'dist')

    @model_validator(mode='after')
    def production_guard(self):
        if self.llm_provider not in {'mock', 'openrouter', 'openai_compatible'}:
            raise ValueError('Unsupported inference provider')
        if self.llm_provider == 'openrouter' and (not self.openrouter_model or not self.openrouter_api_key):
            raise ValueError('OpenRouter requires an explicit model and API key')
        if self.llm_provider == 'openai_compatible':
            if not self.openai_compat_model or not self.openai_compat_api_key.get_secret_value() or not self.openai_compat_base_url:
                raise ValueError('OpenAI-compatible inference requires an explicit model, base URL and API key')
            from urllib.parse import urlparse
            base = urlparse(self.openai_compat_base_url)
            if base.scheme != 'https' or not base.hostname or base.username or base.password or base.query or base.fragment:
                raise ValueError('Inference requires a credential-free HTTPS base URL')
            if not self.allow_paid_inference:
                raise ValueError('Paid inference must be explicitly enabled for this provider')
        if self.environment == 'production':
            if self.development_verification and not self.archive_mode:
                raise ValueError('Production forbids development verification')
            if not self.public_origin.startswith('https://'):
                raise ValueError('Production requires an HTTPS public origin')
            if not self.archive_mode and (not self.turnstile_secret or not self.turnstile_site_key):
                raise ValueError('Production requires Turnstile configuration')
            if self.llm_provider == 'mock' and not self.archive_mode:
                raise ValueError('Production requires an explicitly configured inference provider')
        return self
