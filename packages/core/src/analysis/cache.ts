import { AnalysisCache, AnalysisUpdate } from "./contracts";

export class InMemoryAnalysisCache implements AnalysisCache {
  private readonly entries = new Map<string, AnalysisUpdate>();

  async get(key: string): Promise<AnalysisUpdate | undefined> {
    return this.entries.get(key);
  }

  async set(key: string, update: AnalysisUpdate): Promise<void> {
    this.entries.set(key, update);
  }

  clear(): void {
    this.entries.clear();
  }
}
