#!/usr/bin/env node

import { runCli } from './cli';

const args: string[] = process.argv.slice(2);

runCli(args).catch((error: unknown) => {
  console.error('Error:', error instanceof Error ? error.message : String(error));
  process.exit(1);
});
