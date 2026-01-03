import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Docker from 'dockerode';

export interface SandboxConfig {
  image?: string;
  memoryLimit?: number;
  timeout?: number;
  networkEnabled?: boolean;
  workDir?: string;
}

export interface ExecutionResult {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  duration: number;
}

export interface TestResult extends ExecutionResult {
  passed: number;
  failed: number;
  skipped: number;
  coverage?: {
    lines: number;
    branches: number;
    functions: number;
  };
}

export class SandboxRunner {
  private docker: Docker;
  private config: Required<SandboxConfig>;

  constructor(config: SandboxConfig = {}) {
    this.config = {
      image: config.image || 'node:20-alpine',
      memoryLimit: config.memoryLimit || 512 * 1024 * 1024, // 512MB
      timeout: config.timeout || 30000,
      networkEnabled: config.networkEnabled || false,
      workDir: config.workDir || tmpdir(),
    };
    this.docker = new Docker();
  }

  async runCommand(command: string, files?: Record<string, string>): Promise<ExecutionResult> {
    const startTime = Date.now();
    const runId = randomUUID();
    const workDir = join(this.config.workDir, `sandbox-${runId}`);

    try {
      // Create work directory and write files
      await mkdir(workDir, { recursive: true });
      if (files) {
        for (const [filename, content] of Object.entries(files)) {
          const filepath = join(workDir, filename);
          await mkdir(join(filepath, '..'), { recursive: true });
          await writeFile(filepath, content);
        }
      }

      // Create and start container
      const container = await this.docker.createContainer({
        Image: this.config.image,
        Cmd: ['sh', '-c', command],
        WorkingDir: '/app',
        HostConfig: {
          Binds: [`${workDir}:/app`],
          Memory: this.config.memoryLimit,
          NetworkMode: this.config.networkEnabled ? 'bridge' : 'none',
          AutoRemove: true,
          ReadonlyRootfs: false,
        },
      });

      await container.start();

      // Wait for completion with timeout
      const timeoutPromise = new Promise<{ StatusCode: number }>((_, reject) =>
        setTimeout(() => {
          container.kill().catch(() => {});
          reject(new Error('Execution timeout'));
        }, this.config.timeout)
      );

      const result = await Promise.race([container.wait(), timeoutPromise]);

      // Get logs
      const logs = await container.logs({ stdout: true, stderr: true });
      const output = logs.toString('utf8');

      // Simple split for stdout/stderr (in real impl, use stream demuxing)
      const stdout = output;
      const stderr = '';

      return {
        success: result.StatusCode === 0,
        exitCode: result.StatusCode,
        stdout,
        stderr,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        exitCode: -1,
        stdout: '',
        stderr: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    } finally {
      // Cleanup
      await rm(workDir, { recursive: true, force: true });
    }
  }

  async runTest(
    testCode: string,
    options: {
      targetFile?: string;
      targetCode?: string;
      framework?: 'vitest' | 'jest';
      dependencies?: string[];
    } = {}
  ): Promise<TestResult> {
    const framework = options.framework || 'vitest';
    const files: Record<string, string> = {
      'test.spec.ts': testCode,
    };

    if (options.targetFile && options.targetCode) {
      files[options.targetFile] = options.targetCode;
    }

    // Create package.json with dependencies
    const extraDeps = options.dependencies
      ? Object.fromEntries(options.dependencies.map((dep) => [dep, 'latest']))
      : {};
    const packageJson = {
      type: 'module',
      devDependencies: {
        [framework]: 'latest',
        typescript: 'latest',
        ...extraDeps,
      },
    };
    files['package.json'] = JSON.stringify(packageJson, null, 2);

    const command = `npm install && npx ${framework} run --reporter=json`;
    const result = await this.runCommand(command, files);

    // Parse test results from stdout
    let passed = 0;
    let failed = 0;
    let skipped = 0;

    try {
      const jsonMatch = result.stdout.match(/\{[\s\S]*"numPassedTests"[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        passed = parsed.numPassedTests || 0;
        failed = parsed.numFailedTests || 0;
        skipped = parsed.numPendingTests || 0;
      }
    } catch {
      // Fallback: estimate from output
    }

    return {
      ...result,
      passed,
      failed,
      skipped,
    };
  }

  async runLint(code: string, _config?: object): Promise<ExecutionResult> {
    const files: Record<string, string> = {
      'code.ts': code,
      'package.json': JSON.stringify({
        type: 'module',
        devDependencies: {
          eslint: 'latest',
          '@typescript-eslint/parser': 'latest',
          '@typescript-eslint/eslint-plugin': 'latest',
        },
      }),
    };

    return this.runCommand('npm install && npx eslint code.ts --format=json', files);
  }
}
