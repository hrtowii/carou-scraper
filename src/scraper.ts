import { chromium, type Page, type Browser } from 'playwright';
import type { ScraperOptions, ScrapeOptions, Listing, ScrapeResult, Selectors } from './types';

const selectors: Selectors = {
  listingCard: '[data-testid^="listing-card-"]',
  title: 'a[class*="D_mf"] p[style*="--max-line: 2"]',
  price: 'p[class*="D_mi"][title]',
  condition: 'p.D_mm.D_mn.D_mr.D_mt.D_mx.D_mz.D_mj',
  seller: '[data-testid="listing-card-text-seller-name"]',
  link: 'a[href*="/p/"]',
  likes: '[data-testid="listing-card-btn-like"] span'
};

export class CarousellScraper {
  readonly baseUrl: string;
  readonly headless: boolean;
  readonly maxScrolls: number;
  readonly delay: number;

  constructor(options: ScraperOptions = {}) {
    this.baseUrl = 'https://www.carousell.sg';
    this.headless = options.headless ?? true;
    this.maxScrolls = options.maxScrolls ?? 10;
    this.delay = options.delay ?? 2000;
  }

  async scrape(query: string, options: ScrapeOptions = {}): Promise<ScrapeResult> {
    const maxScrolls: number = options.maxScrolls ?? this.maxScrolls;
    const delay: number = options.delay ?? this.delay;

    const browser: Browser = await chromium.launch({
      headless: this.headless
    });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });

    const page: Page = await context.newPage();
    const searchUrl: string = `${this.baseUrl}/search/${encodeURIComponent(query)}`;

    console.log(`Navigating to: ${searchUrl}`);
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

    // Wait for listings to load
    try {
      await page.waitForSelector(selectors.listingCard, { timeout: 10000 });
    } catch (error) {
      console.log('No listings found within timeout');
      await browser.close();
      return {
        query,
        timestamp: new Date().toISOString(),
        url: searchUrl,
        totalResults: 0,
        listings: []
      };
    }

    // Handle infinite scroll pagination
    await this.handleInfiniteScroll(page, maxScrolls, delay);

    // Extract all listings
    const listings: Listing[] = await this.extractListings(page);

    await browser.close();

    return {
      query,
      timestamp: new Date().toISOString(),
      url: searchUrl,
      totalResults: listings.length,
      listings
    };
  }

  async extractListings(page: Page): Promise<Listing[]> {
    const listings: Listing[] = await page.evaluate((baseSelectors: Selectors) => {
      const parsePrice = (priceString: string): number => {
        const cleaned = priceString.replace(/S\$/i, '').replace(/,/g, '').trim();
        const match = cleaned.match(/[\d.]+/);
        return match ? parseFloat(match[0]) : 0;
      };

      const cards = document.querySelectorAll(baseSelectors.listingCard);
      const results: Listing[] = [];

      cards.forEach((card: Element) => {
        try {
          // Extract ID from data-testid
          const dataTestId = card.getAttribute('data-testid');
          const id = dataTestId?.replace('listing-card-', '') || '';

          // Extract title
          const titleEl = card.querySelector(baseSelectors.title);
          const title = titleEl?.textContent?.trim() || '';

          // Extract price
          const priceEl = card.querySelector(baseSelectors.price);
          const priceFormatted = priceEl?.getAttribute('title') || priceEl?.textContent?.trim() || '';
          const price = priceFormatted ? parsePrice(priceFormatted) : 0;

          // Extract condition
          const conditionEl = card.querySelector(baseSelectors.condition);
          const condition = conditionEl?.textContent?.trim() || '';

          // Extract seller
          const sellerEl = card.querySelector(baseSelectors.seller);
          const seller = sellerEl?.textContent?.trim() || '';

          // Extract URL
          const linkEl = card.querySelector(baseSelectors.link);
          const href = linkEl?.getAttribute('href') || '';
          const url = href ? `https://www.carousell.sg${href}` : '';

          // Extract likes
          const likesEl = card.querySelector(baseSelectors.likes);
          const likesText = likesEl?.textContent?.trim() || '0';
          const likes = parseInt(likesText.replace(/,/g, '')) || 0;

          if (id && title) {
            results.push({
              id,
              title,
              price,
              priceFormatted,
              condition,
              seller,
              likes,
              url
            });
          }
        } catch (error) {
          // Skip invalid cards
        }
      });

      return results;
    }, selectors);

    // Deduplicate by ID
    const uniqueListings: Listing[] = [];
    const seenIds = new Set<string>();

    for (const listing of listings) {
      if (!seenIds.has(listing.id)) {
        seenIds.add(listing.id);
        uniqueListings.push(listing);
      }
    }

    return uniqueListings;
  }

  async handleInfiniteScroll(page: Page, maxScrolls: number, delay: number): Promise<void> {
    let previousHeight = 0;
    let scrollCount = 0;
    let sameCount = 0;

    while (scrollCount < maxScrolls) {
      // Scroll to bottom
      await page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight);
      });

      // Wait for content to load
      await page.waitForTimeout(delay);

      // Check if new content loaded
      const currentHeight = await page.evaluate(() => document.body.scrollHeight);
      if (currentHeight === previousHeight) {
        sameCount++;
        if (sameCount >= 3) {
          console.log(`No more content after ${scrollCount} scrolls`);
          break;
        }
      } else {
        sameCount = 0;
        console.log(`Scroll ${scrollCount + 1}/${maxScrolls} - New content loaded`);
      }
      previousHeight = currentHeight;
      scrollCount++;
    }
  }
}
