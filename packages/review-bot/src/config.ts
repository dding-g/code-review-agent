export const config = {
  port: Number.parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database
  databaseUrl: process.env.DATABASE_URL || 'postgresql://dev:dev123@localhost:5432/code_review_bot',

  // Redis
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  // GitHub
  githubToken: process.env.GITHUB_TOKEN || '',
  githubWebhookSecret: process.env.GITHUB_WEBHOOK_SECRET || '',

  // Anthropic
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',

  // OpenAI
  openaiApiKey: process.env.OPENAI_API_KEY || '',

  // Agent settings
  agentMaxIterations: Number.parseInt(process.env.AGENT_MAX_ITERATIONS || '10', 10),
  agentTimeout: Number.parseInt(process.env.AGENT_TIMEOUT_MS || '120000', 10),
};
