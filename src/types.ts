// Data models
export interface Listing {
  id: string;
  title: string;
  price: number;
  priceFormatted: string;
  condition: string;
  seller: string;
  likes: number;
  url: string;
}

export interface ScrapeResult {
  query: string;
  timestamp: string;
  url: string;
  totalResults: number;
  listings: Listing[];
}

// Configuration
export interface ScraperOptions {
  headless?: boolean;
  maxScrolls?: number;
  delay?: number;
}

export interface ScrapeOptions extends ScraperOptions {
  maxScrolls?: number;
  delay?: number;
}

export interface CliOptions {
  output?: string | null;
  headless: boolean;
  maxScrolls: number;
  delay: number;
}

// CSS Selectors
export interface Selectors {
  listingCard: string;
  title: string;
  price: string;
  condition: string;
  seller: string;
  link: string;
  likes: string;
}

// Bot-specific types
export interface SeenListingsStore {
  [query: string]: Set<string>;
}

export interface BotSession {
  query?: string;
  isRunning?: boolean;
  chatId: number;
}

export interface ScheduledJob {
  query: string;
  chatId: number;
  intervalId: NodeJS.Timeout;
  seenListings: Set<string>;
}
