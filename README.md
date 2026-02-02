# note: THIS IS VIBE CODED. I DID NOT TOUCH ANYTHING. USE AT OWN RISK 
# Carousell.sg Scraper

A Node.js scraper for extracting product listings from Carousell.sg search results using Playwright.

## Features

- Extract product titles, prices, conditions, seller info, and likes
- Handle infinite scroll pagination
- Configurable scroll iterations and delays
- JSON output with structured data
- Headless and non-headless browser modes

## Installation

```bash
npm install
```

This will install Playwright and its browser binaries.

## Usage

```bash
node src/index.js "<search query>" [options]
```

### Arguments

- `<search query>` - The search term to scrape (required, wrap in quotes)

### Options

| Option | Alias | Description | Default |
|--------|-------|-------------|---------|
| `--output <path>` | `-o` | Output file path | `output/listings-{timestamp}.json` |
| `--headless <bool>` | `-h` | Run in headless mode | `true` |
| `--max-scrolls <num>` | `-m` | Maximum scroll iterations | `10` |
| `--delay <ms>` | `-d` | Delay between scrolls (ms) | `2000` |

### Examples

```bash
# Basic search (headless mode)
node src/index.js "crt tv"

# Search with custom output
node src/index.js "crt tv" --output=my-results.json

# Search in visible browser mode (for testing)
node src/index.js "crt tv" --headless=false

# Search with more scrolls
node src/index.js "iphone 15" --max-scrolls=20 --delay=3000
```

## Output Format

```json
{
  "query": "crt tv",
  "timestamp": "2026-02-02T10:00:00.000Z",
  "url": "https://www.carousell.sg/search/crt%20tv",
  "totalResults": 36,
  "listings": [
    {
      "id": "1416514559",
      "title": "PHILIPS 32 INCH ULTRA HD TV",
      "price": 150,
      "priceFormatted": "S$150",
      "condition": "Brand new",
      "seller": "digitalsmartsingapore",
      "likes": 16,
      "url": "https://www.carousell.sg/p/example-1416514559/"
    }
  ]
}
```

## Data Fields

| Field | Description |
|-------|-------------|
| `id` | Unique listing identifier |
| `title` | Product title |
| `price` | Numeric price value |
| `priceFormatted` | Original price string (e.g., "S$150") |
| `condition` | Item condition (Brand new, Like new, etc.) |
| `seller` | Seller username |
| `likes` | Number of likes |
| `url` | Full listing URL |

## Requirements

- Node.js v18 or higher

## Anti-Bot Considerations

This scraper includes several features to minimize detection:

- Realistic User-Agent header
- Configurable delays between actions
- Uses Playwright's actual browser context

For personal use, consider:
- Using `--headless=false` for testing
- Increasing delay between scrolls (`--delay=3000`)
- Limiting the number of scrolls

## License

MIT
