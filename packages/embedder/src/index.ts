#!/usr/bin/env node
import 'dotenv/config';
import chalk from 'chalk';
import { Command } from 'commander';

const program = new Command();

program.name('embedder').description('Code embedding pipeline for RAG').version('1.0.0');

program
  .command('run')
  .description('Run embedding pipeline')
  .option('--source <type>', 'Source type (github|local)', 'local')
  .option('--path <path>', 'Local path or owner/repo', './')
  .option('--branch <branch>', 'GitHub branch', 'main')
  .option('--incremental', 'Only process changed files')
  .option('--dry-run', 'Preview without saving')
  .action(async (options) => {
    console.log(chalk.blue('Running embedding pipeline...'));
    console.log('Options:', options);
    // TODO: Implement embedding pipeline
  });

program
  .command('status')
  .description('Show embedding status')
  .action(async () => {
    console.log(chalk.blue('Checking embedding status...'));
    // TODO: Implement status check
  });

program
  .command('remove <filepath>')
  .description('Remove embeddings for a file')
  .action(async (filepath) => {
    console.log(chalk.blue(`Removing embeddings for: ${filepath}`));
    // TODO: Implement removal
  });

program.parse();
