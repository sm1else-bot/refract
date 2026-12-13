from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import model_validator, Field


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file='.env', extra='ignore')
    environment: str = 'development'
    llm_provider: str = 'mock'
    openrouter_api_key: str = ''
    openrouter_model: str = ''
    openrouter_base_url: str = 'https://openrouter.ai/api/v1'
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
        if self.llm_provider not in {'mock', 'openrouter'}:
            raise ValueError('Unsupported inference provider')
        if self.llm_provider == 'openrouter' and (not self.openrouter_model or not self.openrouter_api_key):
            raise ValueError('OpenRouter requires an explicit model and API key')
        if self.environment == 'production':
            if self.development_verification:
                raise ValueError('Production forbids development verification')
            if not self.public_origin.startswith('https://'):
                raise ValueError('Production requires an HTTPS public origin')
            if not self.turnstile_secret or not self.turnstile_site_key:
                raise ValueError('Production requires Turnstile configuration')
            if self.llm_provider != 'openrouter' or not self.openrouter_api_key or not self.openrouter_model:
                raise ValueError('Production requires an explicitly selected OpenRouter model')
        return self
