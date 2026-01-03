# Developer Setup Guide

## Prerequisites

- **Bun** (v1.0+) - JavaScript runtime
- **Docker** - For PostgreSQL, Redis, and sandbox execution
- **Node.js** (v20+) - Optional, for some tooling

## Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd code-review-agent
bun install
```

### 2. Environment Setup

```bash
cp .env.example .env
```

Edit `.env` with your API keys:

```bash
# Required API keys
ANTHROPIC_API_KEY=sk-ant-xxxxx
OPENAI_API_KEY=sk-xxxxx

# Optional: GitHub integration
GITHUB_TOKEN=ghp_xxxxx
GITHUB_WEBHOOK_SECRET=your-webhook-secret
```

### 3. Start Infrastructure

```bash
# Start PostgreSQL (with pgvector) and Redis
bun run db:up

# Verify services are running
docker ps
```

### 4. Build All Packages

```bash
bun run build
```

### 5. Run Tests

```bash
bun run test
```

## Development Workflow

### Watch Mode

Run all packages in watch mode for hot-reload during development:

```bash
bun run dev
```

Or run a specific package:

```bash
cd packages/core
bun run dev
```

### Running the Review Bot

```bash
cd packages/review-bot
bun run dev
```

The server starts at `http://localhost:3000`. Test it:

```bash
curl http://localhost:3000/health
```

### Running Tests

```bash
# All packages
bun run test

# Single package
cd packages/core
bun test

# Specific test file
cd packages/core
bun test src/__tests__/agent.test.ts

# With coverage
cd packages/core
bun test --coverage
```

### Linting

```bash
bun run lint
```

## Package Development

### Adding a New Package

1. Create directory under `packages/`:
   ```bash
   mkdir packages/my-package
   cd packages/my-package
   ```

2. Initialize `package.json`:
   ```json
   {
     "name": "@code-review-agent/my-package",
     "version": "1.0.0",
     "type": "module",
     "main": "./dist/index.js",
     "scripts": {
       "build": "bun run tsc",
       "dev": "tsc --watch",
       "test": "bun test",
       "clean": "rm -rf dist"
     }
   }
   ```

3. Create `tsconfig.json`:
   ```json
   {
     "extends": "../../tsconfig.json",
     "compilerOptions": {
       "outDir": "./dist",
       "rootDir": "./src"
     },
     "include": ["src"]
   }
   ```

4. Add to workspace by creating `src/index.ts`

### Using Core Library

```typescript
import { AgentRunner } from '@code-review-agent/core';
import type { Tool, AgentResult } from '@code-review-agent/core/agent';
```

### Using Sandbox

```typescript
import { SandboxRunner } from '@code-review-agent/sandbox';

const sandbox = new SandboxRunner({
  timeout: 10000,
  networkEnabled: false
});

const result = await sandbox.runTest(testCode, {
  framework: 'vitest'
});
```

## Database Management

### Start/Stop

```bash
bun run db:up     # Start containers
bun run db:down   # Stop containers
```

### Reset Database

```bash
bun run db:reset  # Stop, remove volumes, restart
```

### Direct Access

```bash
# PostgreSQL
docker exec -it code-review-postgres psql -U dev -d code_review_bot

# Redis
docker exec -it code-review-redis redis-cli
```

### View Embeddings

```sql
-- Connect to PostgreSQL
SELECT chunk_type, COUNT(*)
FROM code_embeddings
GROUP BY chunk_type;

-- Search similar code
SELECT filepath, name, chunk_type
FROM code_embeddings
WHERE embedding <-> (SELECT embedding FROM code_embeddings WHERE name = 'AgentRunner')
ORDER BY embedding <-> (SELECT embedding FROM code_embeddings WHERE name = 'AgentRunner')
LIMIT 5;
```

## Project Structure

```
code-review-agent/
├── packages/
│   ├── core/              # Shared library
│   ├── review-bot/        # Express webhook server
│   ├── embedder/          # CLI for embedding
│   └── testgen/           # CLI for test generation
├── sandbox/               # Docker sandbox runner
├── scripts/
│   └── init-db.sql        # Database initialization
├── docs/                  # Documentation
├── turbo.json             # Turborepo config
├── package.json           # Root package.json
└── tsconfig.json          # Root TypeScript config
```

## Turborepo Commands

The monorepo uses Turborepo for task orchestration:

```bash
# Build all packages (respects dependencies)
turbo run build

# Build a specific package
turbo run build --filter=@code-review-agent/core

# Clean all build artifacts
bun run clean
```

## Debugging

### Agent Debugging

The AgentRunner logs tool calls to console:

```
[Agent] Calling tool: search_code { query: "authentication" }
[Agent] Tool result: [... results ...]
```

Set log level via environment:

```bash
LOG_LEVEL=debug bun run dev
```

### VS Code Launch Config

Create `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Debug Review Bot",
      "cwd": "${workspaceFolder}/packages/review-bot",
      "runtimeExecutable": "bun",
      "runtimeArgs": ["run", "src/index.ts"],
      "env": {
        "NODE_ENV": "development"
      }
    }
  ]
}
```

## Common Issues

### Port Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill it
kill -9 <PID>
```

### Bun Build Errors

```bash
# Clear Bun cache
bun pm cache rm

# Reinstall
rm -rf node_modules
bun install
```

### TypeScript Errors After Changes

```bash
# Rebuild all packages
bun run clean
bun run build
```
