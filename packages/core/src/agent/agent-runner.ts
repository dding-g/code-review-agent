import Anthropic from '@anthropic-ai/sdk';

export interface Tool {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
  execute: (input: unknown) => Promise<unknown>;
}

export interface AgentRunnerConfig {
  apiKey: string;
  model?: string;
  maxIterations?: number;
  timeout?: number;
}

export interface AgentResult {
  success: boolean;
  output: string;
  toolCalls: Array<{ tool: string; input: unknown; output: unknown }>;
  iterations: number;
  totalTokens: { input: number; output: number };
  error?: string;
}

export class AgentRunner {
  private anthropic: Anthropic;
  private tools: Map<string, Tool> = new Map();
  private config: Required<AgentRunnerConfig>;

  constructor(config: AgentRunnerConfig) {
    this.config = {
      model: 'claude-sonnet-4-20250514',
      maxIterations: 10,
      timeout: 120000,
      ...config,
    };
    this.anthropic = new Anthropic({ apiKey: config.apiKey });
  }

  registerTool(tool: Tool): void {
    this.tools.set(tool.name, tool);
  }

  registerTools(tools: Tool[]): void {
    for (const tool of tools) {
      this.registerTool(tool);
    }
  }

  async run(systemPrompt: string, userMessage: string): Promise<AgentResult> {
    const messages: Anthropic.MessageParam[] = [{ role: 'user', content: userMessage }];

    const toolDefinitions: Anthropic.Tool[] = Array.from(this.tools.values()).map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.input_schema as Anthropic.Tool['input_schema'],
    }));

    const toolCalls: AgentResult['toolCalls'] = [];
    let iterations = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Agent timeout')), this.config.timeout)
    );

    try {
      while (iterations < this.config.maxIterations) {
        iterations++;

        const response = await Promise.race([
          this.anthropic.messages.create({
            model: this.config.model,
            max_tokens: 4096,
            system: systemPrompt,
            tools: toolDefinitions.length > 0 ? toolDefinitions : undefined,
            messages,
          }),
          timeoutPromise,
        ]);

        totalInputTokens += response.usage.input_tokens;
        totalOutputTokens += response.usage.output_tokens;

        // Check for end of conversation
        if (response.stop_reason === 'end_turn') {
          const textBlock = response.content.find(
            (b): b is Anthropic.TextBlock => b.type === 'text'
          );
          return {
            success: true,
            output: textBlock?.text || '',
            toolCalls,
            iterations,
            totalTokens: { input: totalInputTokens, output: totalOutputTokens },
          };
        }

        // Process tool calls
        if (response.stop_reason === 'tool_use') {
          messages.push({ role: 'assistant', content: response.content });

          const toolResults: Anthropic.ToolResultBlockParam[] = [];

          for (const block of response.content) {
            if (block.type === 'tool_use') {
              const tool = this.tools.get(block.name);

              if (!tool) {
                toolResults.push({
                  type: 'tool_result',
                  tool_use_id: block.id,
                  content: `Error: Unknown tool "${block.name}"`,
                  is_error: true,
                });
                continue;
              }

              try {
                console.log(`[Agent] Calling tool: ${block.name}`, block.input);
                const result = await tool.execute(block.input);
                console.log('[Agent] Tool result:', result);

                toolCalls.push({
                  tool: block.name,
                  input: block.input,
                  output: result,
                });

                toolResults.push({
                  type: 'tool_result',
                  tool_use_id: block.id,
                  content: typeof result === 'string' ? result : JSON.stringify(result),
                });
              } catch (error) {
                const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                console.error('[Agent] Tool error:', errorMessage);

                toolCalls.push({
                  tool: block.name,
                  input: block.input,
                  output: { error: errorMessage },
                });

                toolResults.push({
                  type: 'tool_result',
                  tool_use_id: block.id,
                  content: `Error: ${errorMessage}`,
                  is_error: true,
                });
              }
            }
          }

          messages.push({ role: 'user', content: toolResults });
        }
      }

      return {
        success: false,
        output: '',
        toolCalls,
        iterations,
        totalTokens: { input: totalInputTokens, output: totalOutputTokens },
        error: `Max iterations (${this.config.maxIterations}) reached`,
      };
    } catch (error) {
      return {
        success: false,
        output: '',
        toolCalls,
        iterations,
        totalTokens: { input: totalInputTokens, output: totalOutputTokens },
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}
