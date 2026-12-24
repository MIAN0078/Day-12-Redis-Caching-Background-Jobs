# Secrets and PII

- `.env` is ignored and `.env.example` contains placeholders only.
- Startup requires independent access/refresh secrets of at least 32 characters.
- Placeholder JWT values and insecure production cookie combinations are rejected.
- Bootstrap administrator credentials are optional and must be supplied together.
- Logs do not include passwords, refresh tokens, JWT values, or password hashes.
- PII is limited to email, display name, and necessary resource membership fields.
- Production should use a secret manager and perform periodic key and credential rotation.
