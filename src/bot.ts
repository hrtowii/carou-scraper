import { Bot, GrammyError } from 'grammy';
import { CarousellScraper } from './scraper';
import { ListingStorage } from './storage';
import type { Listing, ScheduledJob } from './types';

const botToken = process.env.TELEGRAM_BOT_TOKEN;
if (!botToken) {
  throw new Error('TELEGRAM_BOT_TOKEN environment variable is required');
}

const bot = new Bot(botToken);
const scraper = new CarousellScraper({ headless: true });
const storage = new ListingStorage();
// Keep one job per query for each chat. This lets a chat monitor multiple
// products without replacing the jobs that were already started.
const scheduledJobs = new Map<number, Map<string, ScheduledJob>>();

// Format listing for Telegram message
function formatListing(listing: Listing): string {
  return `
🔔 <b>New Listing Found!</b>

📝 <b>Title:</b> ${listing.title}
💰 <b>Price:</b> ${listing.priceFormatted}
📦 <b>Condition:</b> ${listing.condition || 'N/A'}
👤 <b>Seller:</b> ${listing.seller || 'N/A'}
❤️ <b>Likes:</b> ${listing.likes}

🔗 <a href="${listing.url}">View Listing</a>
`.trim();
}

// Start monitoring a query
async function startMonitoring(chatId: number, query: string): Promise<void> {
  // Restart this query if it is already being monitored, while preserving
  // other products monitored by the same chat.
  stopMonitoring(chatId, query);

  // Each query has its own persisted set of seen listings.
  const seenListings = storage.getSeen(query);

  // Send initial message
  await bot.api.sendMessage(chatId, `🔍 Now monitoring: "${query}"\n⏱ Checking every 1 minute...`);

  // Schedule scraping every 1 minute
  const intervalId = setInterval(async () => {
    try {
      const results = await scraper.scrape(query, { maxScrolls: 3, delay: 1000 });

      // Find new listings
      const newListings = results.listings.filter(l => !seenListings.has(l.id));

      if (newListings.length > 0) {
        // Add to seen
        for (const listing of newListings) {
          seenListings.add(listing.id);
          storage.addSeen(query, listing.id);
        }

        // Send notifications
        for (const listing of newListings) {
          await bot.api.sendMessage(chatId, formatListing(listing), { parse_mode: 'HTML' });
        }
      }
    } catch (error) {
      console.error('Scraping error:', error);
    }
  }, 60 * 1000); // 1 minute

  let chatJobs = scheduledJobs.get(chatId);
  if (!chatJobs) {
    chatJobs = new Map();
    scheduledJobs.set(chatId, chatJobs);
  }
  chatJobs.set(query, { query, chatId, intervalId, seenListings });
}

// Stop monitoring one query, or all queries when no query is provided.
function stopMonitoring(chatId: number, query?: string): void {
  const chatJobs = scheduledJobs.get(chatId);
  if (!chatJobs) return;

  if (query) {
    const job = chatJobs.get(query);
    if (job) {
      clearInterval(job.intervalId);
      chatJobs.delete(query);
    }
  } else {
    for (const job of chatJobs.values()) {
      clearInterval(job.intervalId);
    }
    chatJobs.clear();
  }

  if (chatJobs.size === 0) {
    scheduledJobs.delete(chatId);
  }
}

// Bot commands
bot.command('start', (ctx) => ctx.reply(
  '👋 Welcome to Carousell.sg Scraper Bot!\n\n' +
  'Commands:\n' +
  '/search <query> - Start monitoring a search query\n' +
  '/stop [query] - Stop one query, or all monitoring\n' +
  '/status - Check current status'
));

bot.command('search', async (ctx) => {
  const query = ctx.match?.trim();
  if (!query) {
    return ctx.reply('Please provide a search query.\nExample: /search crt tv');
  }
  await startMonitoring(ctx.chat.id, query);
});

bot.command('stop', async (ctx) => {
  const query = ctx.match?.trim();
  stopMonitoring(ctx.chat.id, query);

  if (query) {
    await ctx.reply(`✅ Monitoring stopped for "${query}".`);
  } else {
    await ctx.reply('✅ All monitoring stopped.');
  }
});

bot.command('status', async (ctx) => {
  const chatJobs = scheduledJobs.get(ctx.chat.id);
  if (chatJobs && chatJobs.size > 0) {
    const jobs = Array.from(chatJobs.values())
      .map(job => `🔍 "${job.query}" — ${job.seenListings.size} seen listings`)
      .join('\n');
    await ctx.reply(`📊 Monitoring ${chatJobs.size} quer${chatJobs.size === 1 ? 'y' : 'ies'}:\n${jobs}`);
  } else {
    await ctx.reply('❌ Not monitoring any query. Use /search to start.');
  }
});

// Initialize and start bot
async function main() {
  await storage.load();
  console.log('Bot starting...');
  await bot.start();
}

main().catch(console.error);
