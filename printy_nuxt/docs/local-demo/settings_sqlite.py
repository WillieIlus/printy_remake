"""
Local sandbox settings: config.settings with SQLite instead of PostgreSQL.
Used only for the demo environment (DJANGO_SETTINGS_MODULE). No code changes.
"""
from .settings import *  # noqa: F401,F403

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": "/tmp/printy_api/db.sqlite3",
    }
}

# LocMem cache is allowed only in DEBUG/test; DEBUG comes from the environment.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
    }
}
