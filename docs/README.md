# Code Review Agent Documentation

## Contents

### API Reference

- [OpenAPI Specification](./api/openapi.yaml) - Review Bot REST API
- [Core API Reference](./api/core-api.md) - AgentRunner and Sandbox APIs

### Architecture

- [Architecture Overview](./architecture/ARCHITECTURE.md) - System design, data flows, and component details

### User Guides

- [CLI Tools Guide](./guides/cli-tools.md) - Using embedder and testgen CLIs
- [Development Guide](./guides/development.md) - Setting up the development environment

## Quick Links

| Topic | Document |
|-------|----------|
| System architecture | [ARCHITECTURE.md](./architecture/ARCHITECTURE.md) |
| API endpoints | [openapi.yaml](./api/openapi.yaml) |
| Using AgentRunner | [core-api.md](./api/core-api.md#agentrunner) |
| Embedding code | [cli-tools.md](./guides/cli-tools.md#embedder-cli) |
| Generating tests | [cli-tools.md](./guides/cli-tools.md#testgen-cli) |
| Dev setup | [development.md](./guides/development.md) |

## Viewing OpenAPI Spec

To view the API documentation interactively:

```bash
# Using Redoc CLI
npx @redocly/cli preview-docs docs/api/openapi.yaml

# Or Swagger UI
npx swagger-ui-express serve docs/api/openapi.yaml
```
