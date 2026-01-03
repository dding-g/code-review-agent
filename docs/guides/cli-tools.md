# CLI Tools User Guide

## Embedder CLI

The embedder CLI processes code repositories and generates vector embeddings for semantic search.

### Installation

```bash
# From the monorepo root
bun install
bun run build

# The CLI is available at packages/embedder
cd packages/embedder
```

### Commands

#### `embedder run`

Process a repository and generate embeddings.

```bash
embedder run [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `--source <type>` | Source type: `github` or `local` | `local` |
| `--path <path>` | Local path or `owner/repo` for GitHub | `./` |
| `--branch <branch>` | GitHub branch to process | `main` |
| `--incremental` | Only process changed files | `false` |
| `--dry-run` | Preview without saving to database | `false` |

**Examples:**

```bash
# Embed a local directory
embedder run --source local --path ./my-project

# Embed a GitHub repository
embedder run --source github --path myorg/myrepo --branch main

# Incremental update (only changed files)
embedder run --source local --path ./my-project --incremental

# Dry run to preview chunks
embedder run --source local --path ./src --dry-run
```

#### `embedder status`

Check the current embedding status for the configured repository.

```bash
embedder status
```

**Output:**
```
Repository: ./my-project
Last indexed: 2024-01-15T10:30:00Z
Total files: 142
Total chunks: 1,247
```

#### `embedder remove <filepath>`

Remove embeddings for a specific file.

```bash
embedder remove src/old-file.ts
```

### Configuration

Set these environment variables (or use a `.env` file):

```bash
DATABASE_URL=postgresql://dev:dev123@localhost:5432/code_review_bot
OPENAI_API_KEY=sk-xxxxx
```

---

## Testgen CLI

The testgen CLI uses AI to generate test files for your code.

### Installation

```bash
# From the monorepo root
bun install
bun run build

# The CLI is available at packages/testgen
cd packages/testgen
```

### Commands

#### `testgen generate <filepath>`

Generate tests for a specific file.

```bash
testgen generate <filepath> [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-o, --output <path>` | Output file path | Auto-generated |
| `-f, --framework <name>` | Test framework: `vitest` or `jest` | `vitest` |
| `--no-run` | Generate without running tests | `false` |
| `--coverage <number>` | Target coverage percentage | `80` |

**Examples:**

```bash
# Generate tests with default settings
testgen generate src/utils/parser.ts

# Generate Jest tests
testgen generate src/utils/parser.ts --framework jest

# Generate tests to a specific output file
testgen generate src/utils/parser.ts -o src/utils/__tests__/parser.test.ts

# Generate without running (faster)
testgen generate src/utils/parser.ts --no-run

# Target 90% coverage
testgen generate src/utils/parser.ts --coverage 90
```

#### `testgen diff`

Generate tests for all files changed between two git references.

```bash
testgen diff [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `--base <ref>` | Base git reference | `main` |
| `--head <ref>` | Head git reference | `HEAD` |
| `-o, --output-dir <dir>` | Output directory for test files | Adjacent to source |

**Examples:**

```bash
# Generate tests for changes vs main
testgen diff

# Generate tests for a specific commit range
testgen diff --base main~5 --head HEAD

# Output all tests to a directory
testgen diff --output-dir ./generated-tests
```

#### `testgen status`

Show the current embedding status (used for context retrieval).

```bash
testgen status
```

#### `testgen init`

Initialize testgen configuration for your project.

```bash
testgen init
```

### Configuration

Set these environment variables (or use a `.env` file):

```bash
ANTHROPIC_API_KEY=sk-ant-xxxxx
DATABASE_URL=postgresql://dev:dev123@localhost:5432/code_review_bot
OPENAI_API_KEY=sk-xxxxx
```

### Workflow Example

```bash
# 1. First, embed your codebase (one-time or periodic)
cd packages/embedder
embedder run --source local --path ../../my-project

# 2. Generate tests for a file
cd ../testgen
testgen generate ../../my-project/src/auth/login.ts

# 3. Review generated tests
cat ../../my-project/src/auth/__tests__/login.test.ts

# 4. Generate tests for all changed files before a PR
testgen diff --base main
```

---

## Common Troubleshooting

### Database Connection Issues

```
Error: Connection refused
```

Ensure PostgreSQL is running:
```bash
bun run db:up
```

### Missing API Keys

```
Error: ANTHROPIC_API_KEY not set
```

Create a `.env` file in the project root:
```bash
cp .env.example .env
# Edit .env with your API keys
```

### Docker Issues (Sandbox)

```
Error: Cannot connect to Docker daemon
```

Ensure Docker is installed and running:
```bash
docker info
```
