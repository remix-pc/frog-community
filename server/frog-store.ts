import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { nicknameKey } from '../shared/arcade.js';
import { emptyRecord, parseFrogRecord, type FrogRecord } from '../shared/frogs.js';

const copy = (record: FrogRecord): FrogRecord => {
  const result: FrogRecord = { ...record, inventory: [...record.inventory], friends: [...record.friends], toca: record.toca.map(item => ({ ...item })) };
  if (record.cards) result.cards = [...record.cards];
  if (record.forest) result.forest = { day: record.forest.day, found: [...record.forest.found] };
  return result;
};

// Same durability rules as the arcade ranking: writes are queued and atomic, and an unreadable
// file makes the store unavailable instead of being replaced.
export class FrogStore {
  private records = new Map<string, FrogRecord>();
  private queue: Promise<unknown>;
  available = true;
  constructor(private path?: string) { this.queue = this.load(); }
  private async load() {
    if (!this.path) return;
    try {
      const data: unknown = JSON.parse(await readFile(this.path, 'utf8'));
      if (!Array.isArray(data)) throw new Error('Invalid frogs');
      for (const item of data) {
        const record = parseFrogRecord(item);
        if (!record || this.records.has(nicknameKey(record.nickname))) throw new Error('Invalid frogs');
        this.records.set(nicknameKey(record.nickname), record);
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') { this.available = false; this.records.clear(); }
    }
  }
  async get(nickname: string): Promise<FrogRecord> {
    await this.queue;
    const record = this.records.get(nicknameKey(nickname));
    return record ? copy(record) : emptyRecord(nickname);
  }
  /** Committed inventory, read synchronously. Purchases only add items, so a pending write can only make it shorter. */
  inventory(nickname: string): string[] {
    return this.peek(nickname)?.inventory ?? [];
  }
  /** Committed record, read synchronously, or undefined when absent or unavailable. */
  peek(nickname: string): FrogRecord | undefined {
    const record = this.available ? this.records.get(nicknameKey(nickname)) : undefined;
    return record && copy(record);
  }
  /** Applies several changes atomically. `change` receives copies and returns the records to save, or an error message. */
  transaction(nicknames: string[], change: (records: FrogRecord[]) => FrogRecord[] | string): Promise<{ ok: true; records: FrogRecord[] } | { ok: false; error: string }> {
    const result = this.queue.then(async () => {
      if (!this.available) return { ok: false as const, error: 'Os dados do brejo estão indisponíveis agora.' };
      const before = nicknames.map(name => { const record = this.records.get(nicknameKey(name)); return record ? copy(record) : emptyRecord(name); });
      const changed = change(before);
      if (typeof changed === 'string') return { ok: false as const, error: changed };
      const updated = new Map(this.records);
      for (const record of changed) updated.set(nicknameKey(record.nickname), copy(record));
      if (this.path) {
        const temporary = `${this.path}.${randomUUID()}.tmp`;
        try {
          await mkdir(dirname(this.path), { recursive: true });
          await writeFile(temporary, JSON.stringify([...updated.values()], null, 2), 'utf8');
          await rename(temporary, this.path);
        } catch {
          this.available = false;
          await unlink(temporary).catch(() => {});
          return { ok: false as const, error: 'Não foi possível salvar agora.' };
        }
      }
      this.records = updated;
      return { ok: true as const, records: changed.map(copy) };
    });
    this.queue = result;
    return result;
  }
  async update(nickname: string, change: (record: FrogRecord) => FrogRecord | string) {
    const result = await this.transaction([nickname], ([record]) => { const next = change(record); return typeof next === 'string' ? next : [next]; });
    return result.ok ? { ok: true as const, record: result.records[0] } : result;
  }
  async flush() { await this.queue; }
}
