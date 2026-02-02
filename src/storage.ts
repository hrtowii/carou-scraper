import fs from 'fs/promises';
import path from 'path';
import type { SeenListingsStore } from './types';

const STORAGE_FILE = path.join(process.cwd(), 'data', 'seen-listings.json');

export class ListingStorage {
  private storage: SeenListingsStore = {};
  private saveTimer?: NodeJS.Timeout;

  async load(): Promise<SeenListingsStore> {
    try {
      const data = await fs.readFile(STORAGE_FILE, 'utf-8');
      this.storage = JSON.parse(data);
      // Convert arrays back to Sets
      for (const query in this.storage) {
        this.storage[query] = new Set(this.storage[query] as unknown as string[]);
      }
    } catch {
      this.storage = {};
    }
    return this.storage;
  }

  getSeen(query: string): Set<string> {
    if (!this.storage[query]) {
      this.storage[query] = new Set();
    }
    return this.storage[query];
  }

  addSeen(query: string, listingId: string): void {
    if (!this.storage[query]) {
      this.storage[query] = new Set();
    }
    this.storage[query].add(listingId);
    this.scheduleSave();
  }

  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => this.save(), 5000);
  }

  private async save(): Promise<void> {
    this.saveTimer = undefined;
    const dataDir = path.dirname(STORAGE_FILE);
    await fs.mkdir(dataDir, { recursive: true });

    // Convert Sets to arrays for JSON serialization
    const serializable: Record<string, string[]> = {};
    for (const query in this.storage) {
      serializable[query] = Array.from(this.storage[query]);
    }
    await fs.writeFile(STORAGE_FILE, JSON.stringify(serializable, null, 2));
  }
}
