# n8n Self-hosted Environment

## Quick Start

```bash
# Install dependencies and lint YAML
npm run setup

# Start n8n
npm start

# View logs
npm run logs

# Stop n8n
npm stop
```

## Access

- n8n UI: http://localhost:5678
- Database: PostgreSQL on port 5432 (internal)

## Data Persistence

- n8n workflows: `n8n_data` volume
- PostgreSQL data: `postgres_data` volume