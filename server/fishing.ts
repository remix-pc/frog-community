import { randomInt, randomUUID } from 'node:crypto';
import { FISHING, fishForRoll, type FishingAction, type FishingState } from '../shared/fishing.js';

export class FishingRound {
  readonly id = randomUUID();
  readonly startedAt: number;
  sequence = 0;
  score = 0;
  catches = 0;
  status: FishingState['status'] = 'playing';
  phase: FishingState['phase'] = 'idle';
  lastResult: FishingState['lastResult'] = null;
  private biteAt = 0;
  private fish = fishForRoll(0);
  private lastAttempt = -Infinity;

  constructor(private now = () => performance.now(), private random = () => randomInt(1_000_000) / 1_000_000) {
    this.startedAt = now();
  }
  private settle(result: FishingState['lastResult']) {
    this.phase = 'idle';
    this.lastResult = result;
    this.sequence++;
  }
  /** Moves the bobber along by time. Returns true when the client should hear about it. */
  advance(): boolean {
    if (this.status !== 'playing') return false;
    const now = this.now();
    if (now - this.startedAt >= FISHING.duration) { this.status = 'timeout'; this.phase = 'idle'; return true; }
    if (this.phase === 'waiting' && now >= this.biteAt) { this.phase = 'bite'; this.sequence++; return true; }
    if (this.phase === 'bite' && now >= this.biteAt + FISHING.biteWindow) { this.settle({ kind: 'escaped' }); return true; }
    return false;
  }
  act(input: FishingAction): boolean {
    this.advance();
    if (this.status !== 'playing' || !input || input.id !== this.id || input.sequence !== this.sequence ||
      this.now() - this.lastAttempt < FISHING.attemptDuration) return false;
    if (input.action === 'cast' && this.phase === 'idle') {
      this.biteAt = this.now() + FISHING.biteMin + this.random() * (FISHING.biteMax - FISHING.biteMin);
      this.fish = fishForRoll(this.random());
      this.phase = 'waiting'; this.lastResult = null; this.sequence++;
    } else if (input.action === 'reel' && this.phase === 'waiting') this.settle({ kind: 'early' });
    else if (input.action === 'reel' && this.phase === 'bite') {
      this.score += this.fish.points; this.catches++;
      this.settle({ kind: 'caught', fish: this.fish.id });
    } else return false;
    this.lastAttempt = this.now();
    return true;
  }
  snapshot(): FishingState {
    this.advance();
    return { id: this.id, sequence: this.sequence, score: this.score, catches: this.catches, phase: this.phase, lastResult: this.lastResult,
      remainingMs: Math.max(0, FISHING.duration - (this.now() - this.startedAt)), status: this.status };
  }
}
