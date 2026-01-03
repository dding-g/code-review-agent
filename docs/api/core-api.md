# @code-review-agent/core API Reference

## AgentRunner

The main class for running Claude-based agents with tool support.

### Constructor

```typescript
new AgentRunner(config: AgentRunnerConfig)
```

#### AgentRunnerConfig

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `apiKey` | `string` | - | Anthropic API key (required) |
| `model` | `string` | `claude-sonnet-4-20250514` | Claude model to use |
| `maxIterations` | `number` | `10` | Maximum tool-use loop iterations |
| `timeout` | `number` | `120000` | Timeout in milliseconds |

### Methods

#### `registerTool(tool: Tool): void`

Register a single tool for the agent to use.

```typescript
agent.registerTool({
  name: 'search_code',
  description: 'Search for code snippets in the codebase',
  input_schema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Search query' }
    },
    required: ['query']
  },
  execute: async (input) => {
    // Implementation
    return results;
  }
});
```

#### `registerTools(tools: Tool[]): void`

Register multiple tools at once.

```typescript
agent.registerTools([searchTool, readFileTool, runTestTool]);
```

#### `run(systemPrompt: string, userMessage: string): Promise<AgentResult>`

Execute the agent with a system prompt and user message.

```typescript
const result = await agent.run(
  'You are a code review assistant...',
  'Review the changes in PR #123'
);

if (result.success) {
  console.log(result.output);
} else {
  console.error(result.error);
}
```

### Types

#### Tool

```typescript
interface Tool {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
  execute: (input: unknown) => Promise<unknown>;
}
```

#### AgentResult

```typescript
interface AgentResult {
  success: boolean;
  output: string;
  toolCalls: Array<{
    tool: string;
    input: unknown;
    output: unknown;
  }>;
  iterations: number;
  totalTokens: {
    input: number;
    output: number;
  };
  error?: string;
}
```

### Usage Example

```typescript
import { AgentRunner } from '@code-review-agent/core';

const agent = new AgentRunner({
  apiKey: process.env.ANTHROPIC_API_KEY!,
  maxIterations: 5,
  timeout: 60000
});

// Register tools
agent.registerTool({
  name: 'get_file',
  description: 'Read a file from the repository',
  input_schema: {
    type: 'object',
    properties: {
      path: { type: 'string' }
    },
    required: ['path']
  },
  execute: async ({ path }) => {
    const content = await fs.readFile(path, 'utf-8');
    return content;
  }
});

// Run the agent
const result = await agent.run(
  `You are a helpful code assistant. Use the get_file tool to read files.`,
  `What does the main function in src/index.ts do?`
);

console.log('Output:', result.output);
console.log('Tool calls:', result.toolCalls.length);
console.log('Tokens used:', result.totalTokens);
```

---

## Sandbox Runner

Docker-based isolated code execution environment.

### Constructor

```typescript
new SandboxRunner(config?: SandboxConfig)
```

#### SandboxConfig

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `image` | `string` | `node:20-alpine` | Docker image to use |
| `memoryLimit` | `number` | `536870912` (512MB) | Memory limit in bytes |
| `timeout` | `number` | `30000` | Execution timeout in ms |
| `networkEnabled` | `boolean` | `false` | Enable network access |
| `workDir` | `string` | `os.tmpdir()` | Working directory |

### Methods

#### `runCommand(command: string, files?: Record<string, string>): Promise<ExecutionResult>`

Execute a command in the sandbox.

```typescript
const result = await sandbox.runCommand('node script.js', {
  'script.js': 'console.log("Hello, World!");'
});

console.log(result.stdout); // "Hello, World!"
```

#### `runTest(testCode: string, options?: TestOptions): Promise<TestResult>`

Run a test file in the sandbox.

```typescript
const result = await sandbox.runTest(`
  import { describe, it, expect } from 'vitest';
  import { add } from './math.js';

  describe('add', () => {
    it('adds two numbers', () => {
      expect(add(1, 2)).toBe(3);
    });
  });
`, {
  targetFile: 'math.js',
  targetCode: 'export const add = (a, b) => a + b;',
  framework: 'vitest'
});

console.log(`Passed: ${result.passed}, Failed: ${result.failed}`);
```

#### `runLint(code: string, config?: object): Promise<ExecutionResult>`

Run ESLint on code.

```typescript
const result = await sandbox.runLint(`
  const x = 1
  console.log(x)
`);
```

### Types

#### ExecutionResult

```typescript
interface ExecutionResult {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  duration: number;
}
```

#### TestResult

```typescript
interface TestResult extends ExecutionResult {
  passed: number;
  failed: number;
  skipped: number;
  coverage?: {
    lines: number;
    branches: number;
    functions: number;
  };
}
```

### Usage Example

```typescript
import { SandboxRunner } from '@code-review-agent/sandbox';

const sandbox = new SandboxRunner({
  memoryLimit: 256 * 1024 * 1024, // 256MB
  timeout: 10000,
  networkEnabled: false
});

// Run a simple command
const result = await sandbox.runCommand('echo "test" && node -e "console.log(1+1)"');
console.log(result.stdout); // "test\n2\n"

// Run tests
const testResult = await sandbox.runTest(`
  import { test, expect } from 'vitest';
  test('example', () => {
    expect(true).toBe(true);
  });
`);

if (testResult.success) {
  console.log(`All ${testResult.passed} tests passed!`);
}
```
