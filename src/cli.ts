import fs from 'fs/promises';
import path from 'path';
import { CarousellScraper } from './scraper';
import type { CliOptions, ScrapeResult } from './types';

export async function runCli(args: string[]): Promise<ScrapeResult> {
  const query: string | undefined = args[0];

  if (!query) {
    console.error('Usage: node src/index.js "<search query>" [options]');
    console.error('Example: node src/index.js "crt tv" --output=output.json --headless=false');
    process.exit(1);
  }

  // Parse options
  const options: CliOptions = {
    output: null,
    headless: true,
    maxScrolls: 10,
    delay: 2000
  };

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];

    // Handle --flag=value format
    if (arg.startsWith('--')) {
      const [flag, value] = arg.split('=');

      if (flag === '--output' || flag === '-o') {
        options.output = value || args[++i];
      } else if (flag === '--headless' || flag === '-h') {
        const headlessValue = value || args[++i];
        options.headless = headlessValue !== 'false';
      } else if (flag === '--max-scrolls' || flag === '-m') {
        options.maxScrolls = parseInt(value || args[++i]);
      } else if (flag === '--delay' || flag === '-d') {
        options.delay = parseInt(value || args[++i]);
      }
    }
    // Handle -f value format
    else if (arg === '-o') {
      options.output = args[++i];
    } else if (arg === '-h') {
      options.headless = args[++i] !== 'false';
    } else if (arg === '-m') {
      options.maxScrolls = parseInt(args[++i]);
    } else if (arg === '-d') {
      options.delay = parseInt(args[++i]);
    }
  }

  // Set default output if not specified
  if (!options.output) {
    const timestamp = Date.now();
    options.output = path.join(process.cwd(), 'output', `listings-${timestamp}.json`);
  }

  // Ensure output directory exists
  const outputDir = path.dirname(options.output as string);
  await fs.mkdir(outputDir, { recursive: true });

  // Run scraper
  console.log(`Scraping Carousell.sg for: "${query}"`);
  console.log(`Options: headless=${options.headless}, maxScrolls=${options.maxScrolls}, delay=${options.delay}ms`);
  console.log('');

  const scraper = new CarousellScraper({
    headless: options.headless,
    maxScrolls: options.maxScrolls,
    delay: options.delay
  });

  const startTime = Date.now();
  const results = await scraper.scrape(query, {
    maxScrolls: options.maxScrolls,
    delay: options.delay
  });
  const elapsed = Date.now() - startTime;

  console.log('');
  console.log(`Scraped ${results.totalResults} listings in ${(elapsed / 1000).toFixed(2)}s`);

  // Write output
  await fs.writeFile(options.output as string, JSON.stringify(results, null, 2));
  console.log(`Results saved to: ${options.output}`);

  return results;
}
