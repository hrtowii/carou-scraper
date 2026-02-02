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
const scheduledJobs = new Map<number, ScheduledJob>();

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
  // Stop any existing job for this chat
  stopMonitoring(chatId);

  // Load previously seen listings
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

  scheduledJobs.set(chatId, { query, chatId, intervalId, seenListings });
}

// Stop monitoring for a chat
function stopMonitoring(chatId: number): void {
  const job = scheduledJobs.get(chatId);
  if (job) {
    clearInterval(job.intervalId);
    scheduledJobs.delete(chatId);
  }
}

// Bot commands
bot.command('start', (ctx) => ctx.reply(
  '👋 Welcome to Carousell.sg Scraper Bot!\n\n' +
  'Commands:\n' +
  '/search <query> - Start monitoring a search query\n' +
  '/stop - Stop monitoring\n' +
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
  stopMonitoring(ctx.chat.id);
  await ctx.reply('✅ Monitoring stopped.');
});

bot.command('status', async (ctx) => {
  const job = scheduledJobs.get(ctx.chat.id);
  if (job) {
    const seenCount = job.seenListings.size;
    await ctx.reply(`📊 Monitoring: "${job.query}"\n👁 Seen listings: ${seenCount}`);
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
