export class MemoryStore<T extends { id: string }> {
  private readonly records = new Map<string, T>();

  insert(record: T): T {
    this.records.set(record.id, record);
    return record;
  }

  findById(id: string): T | undefined {
    return this.records.get(id);
  }

  findAll(): T[] {
    return [...this.records.values()];
  }

  clear(): void {
    this.records.clear();
  }
}
