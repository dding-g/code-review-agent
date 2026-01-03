# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Development Commands

```bash
# Install dependencies
bun install

# Build all packages
bun run build

# Run tests across all packages
bun run test

# Lint all packages
bun run lint

# Run a single package's tests
cd packages/core && bun test

# Run a specific test file
cd packages/core && bun test src/__tests__/agent.test.ts

# Watch mode for development
bun run dev

# Database management (requires Docker)
bun run db:up      # Start Postgres (pgvector) and Redis
bun run db:down    # Stop containers
bun run db:reset   # Reset with fresh data
```

## Architecture Overview

This is a Turborepo monorepo for an AI-powered code review agent system using Bun as the runtime.

### Package Structure

**@code-review-agent/core** - Shared library containing:
- `agent/` - AgentRunner class wrapping Anthropic Claude API with tool-use support
- `vectordb/` - PostgreSQL/pgvector integration for code embeddings (1536-dim vectors)
- `embedding/` - OpenAI embeddings generation
- `chunking/` - Code parsing and chunking (uses @babel/parser for AST)
- `tools/` - Common agent tools

**@code-review-agent/review-bot** - Express server that:
- Receives GitHub webhooks at `/webhook/github`
- Processes PR review jobs via BullMQ/Redis queue
- Orchestrates the review agent

**@code-review-agent/embedder** - CLI tool for code embedding pipeline:
- `embedder run` - Process local or GitHub repos into vector embeddings
- Supports incremental updates via file SHA tracking

**@code-review-agent/testgen** - CLI tool for AI test generation:
- `testgen generate <file>` - Generate tests for a specific file
- `testgen diff` - Generate tests for changed files between branches

**@code-review-agent/sandbox** - Docker-based sandbox runner:
- Isolated code execution in containers
- Test running with vitest/jest support
- Memory limits, timeouts, network isolation

### Data Flow

1. Code is chunked (AST-aware) and embedded via OpenAI
2. Embeddings stored in PostgreSQL with pgvector for similarity search
3. GitHub webhooks trigger review jobs queued in Redis/BullMQ
4. AgentRunner executes review with tools that query the vector DB for context
5. Generated tests run in sandboxed Docker containers

### Key Configuration

Environment variables (see `.env.example`):
- `ANTHROPIC_API_KEY` - Claude API for agent reasoning
- `OPENAI_API_KEY` - Embeddings generation
- `GITHUB_TOKEN`, `GITHUB_WEBHOOK_SECRET` - GitHub integration
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis for job queue

### ESLint Rules

- Unused variables with `_` prefix are allowed (`argsIgnorePattern: '^_'`)
- `@typescript-eslint/no-explicit-any` is a warning, not error
