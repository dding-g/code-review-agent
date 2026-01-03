# Code Review Agent Architecture

## System Overview

The Code Review Agent is a monorepo-based system that provides AI-powered code review capabilities for GitHub pull requests.

## High-Level Architecture

```mermaid
graph TB
    subgraph "External Services"
        GitHub[GitHub]
        Claude[Claude API<br/>Anthropic]
        OpenAI[OpenAI API<br/>Embeddings]
    end

    subgraph "Review Bot Service"
        Webhook[Webhook Handler<br/>Express.js]
        Queue[Job Queue<br/>BullMQ]
        Worker[Review Worker]
    end

    subgraph "Core Library"
        Agent[AgentRunner]
        Tools[Agent Tools]
        VectorDB[Vector DB Client]
        Embedder[Embedding Service]
        Chunker[Code Chunker]
    end

    subgraph "Data Layer"
        Postgres[(PostgreSQL<br/>+ pgvector)]
        Redis[(Redis)]
    end

    subgraph "Sandbox"
        Docker[Docker Container<br/>Isolated Execution]
    end

    GitHub -->|Webhooks| Webhook
    Webhook -->|Queue Jobs| Queue
    Queue -->|Store Jobs| Redis
    Worker -->|Process Jobs| Queue
    Worker -->|Run Agent| Agent
    Agent -->|API Calls| Claude
    Agent -->|Use| Tools
    Tools -->|Query| VectorDB
    VectorDB -->|Similarity Search| Postgres
    Embedder -->|Generate| OpenAI
    Embedder -->|Store| Postgres
    Chunker -->|Parse Code| Embedder
    Worker -->|Post Comments| GitHub
    Tools -->|Execute Tests| Docker
```

## Package Structure

```
code-review-agent/
├── packages/
│   ├── core/                 # Shared library
│   │   ├── agent/            # AgentRunner (Claude tool-use loop)
│   │   ├── vectordb/         # PostgreSQL/pgvector client
│   │   ├── embedding/        # OpenAI embeddings
│   │   ├── chunking/         # AST-based code chunking
│   │   └── tools/            # Common agent tools
│   │
│   ├── review-bot/           # Main service
│   │   ├── webhook/          # GitHub webhook handlers
│   │   ├── queue/            # BullMQ job queue
│   │   ├── worker/           # Review job workers
│   │   ├── agent/            # Review agent configuration
│   │   └── github/           # GitHub API integration
│   │
│   ├── embedder/             # CLI embedding tool
│   │   ├── crawler/          # Repository file crawler
│   │   ├── processor/        # Chunk processor
│   │   └── scheduler/        # Incremental update scheduler
│   │
│   └── testgen/              # CLI test generator
│       ├── agent/            # Test generation agent
│       └── cli/              # Command-line interface
│
└── sandbox/                  # Isolated code execution
    └── src/                  # Docker-based sandbox runner
```

## Data Flow

### 1. Code Embedding Pipeline

```mermaid
sequenceDiagram
    participant CLI as embedder CLI
    participant Crawler as File Crawler
    participant Chunker as Code Chunker
    participant OpenAI as OpenAI API
    participant DB as PostgreSQL

    CLI->>Crawler: Scan repository
    Crawler->>Chunker: Process files
    Chunker->>Chunker: Parse AST (Babel)
    Chunker->>Chunker: Extract functions, classes, etc.
    loop For each chunk
        Chunker->>OpenAI: Generate embedding (1536-dim)
        OpenAI-->>Chunker: Return vector
        Chunker->>DB: Store chunk + embedding
    end
    DB->>DB: Index with IVFFlat
```

### 2. PR Review Flow

```mermaid
sequenceDiagram
    participant GH as GitHub
    participant WH as Webhook Handler
    participant Q as Redis Queue
    participant W as Worker
    participant Agent as AgentRunner
    participant Claude as Claude API
    participant VDB as Vector DB

    GH->>WH: POST /webhook/github (PR opened)
    WH->>WH: Verify signature
    WH->>Q: Enqueue review job
    WH-->>GH: 200 OK

    W->>Q: Dequeue job
    W->>Agent: Start review

    loop Agent loop (max 10 iterations)
        Agent->>Claude: Send context + tools
        Claude-->>Agent: Tool call (search_code)
        Agent->>VDB: Similarity search
        VDB-->>Agent: Related code chunks
        Agent->>Claude: Tool result
        Claude-->>Agent: Review comment or next tool
    end

    Agent-->>W: Review complete
    W->>GH: Post PR comments
```

### 3. Test Generation Flow

```mermaid
sequenceDiagram
    participant CLI as testgen CLI
    participant Agent as AgentRunner
    participant Claude as Claude API
    participant VDB as Vector DB
    participant Sandbox as Docker Sandbox

    CLI->>Agent: Generate tests for file.ts
    Agent->>VDB: Find related code context
    VDB-->>Agent: Similar functions, tests

    loop Agent loop
        Agent->>Claude: Context + generate test
        Claude-->>Agent: Test code
        Agent->>Sandbox: Run test
        Sandbox-->>Agent: Test results
        alt Tests pass
            Agent-->>CLI: Return test file
        else Tests fail
            Agent->>Claude: Fix based on errors
        end
    end
```

## Component Details

### AgentRunner (`@code-review-agent/core`)

The central orchestration component that manages the Claude API tool-use loop.

**Key Features:**
- Tool registration and execution
- Iteration limits and timeouts
- Token usage tracking
- Error handling and recovery

**Configuration:**
```typescript
interface AgentRunnerConfig {
  apiKey: string;           // Anthropic API key
  model?: string;           // Default: claude-sonnet-4-20250514
  maxIterations?: number;   // Default: 10
  timeout?: number;         // Default: 120000ms
}
```

### Vector Database Schema

```sql
-- Main embeddings table
CREATE TABLE code_embeddings (
    id SERIAL PRIMARY KEY,
    chunk_id VARCHAR(255) UNIQUE NOT NULL,
    filepath VARCHAR(500) NOT NULL,
    chunk_type VARCHAR(50) NOT NULL,  -- function, class, method, etc.
    name VARCHAR(255),
    content TEXT NOT NULL,
    start_line INTEGER,
    end_line INTEGER,
    language VARCHAR(50),
    metadata JSONB,
    embedding vector(1536),           -- OpenAI ada-002 dimension
    created_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE
);

-- IVFFlat index for fast similarity search
CREATE INDEX idx_embeddings_vector
    ON code_embeddings
    USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);
```

### Sandbox Runner (`@code-review-agent/sandbox`)

Provides isolated code execution using Docker containers.

**Security Features:**
- Memory limits (default: 512MB)
- Execution timeout (default: 30s)
- Network isolation (disabled by default)
- Read-only root filesystem option

**Capabilities:**
- Run arbitrary commands
- Execute test suites (vitest/jest)
- Run linters

## Technology Stack

| Component | Technology |
|-----------|------------|
| Runtime | Bun |
| Language | TypeScript |
| Monorepo | Turborepo |
| API Server | Express.js |
| Job Queue | BullMQ + Redis |
| Database | PostgreSQL + pgvector |
| AI/LLM | Claude (Anthropic) |
| Embeddings | OpenAI ada-002 |
| AST Parsing | Babel |
| Sandbox | Docker (dockerode) |
| Testing | Vitest |

## Environment Configuration

| Variable | Description | Required |
|----------|-------------|----------|
| `ANTHROPIC_API_KEY` | Claude API key | Yes |
| `OPENAI_API_KEY` | OpenAI API key for embeddings | Yes |
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `REDIS_URL` | Redis connection string | Yes |
| `GITHUB_TOKEN` | GitHub API token | Yes |
| `GITHUB_WEBHOOK_SECRET` | Webhook signature secret | Yes |
| `AGENT_MAX_ITERATIONS` | Max agent loop iterations | No (default: 10) |
| `AGENT_TIMEOUT_MS` | Agent execution timeout | No (default: 120000) |
