import type { Socket } from 'socket.io-client';
import type { ClientEvents, Player, ServerEvents } from '../shared/protocol';
import { ArcadeProximity, type ArcadeRanking } from '../shared/arcade';
import { FISH, FISHING, fishingSpotIn, type FishingSpot, type FishingState } from '../shared/fishing';
import { earnedFliesText as earned } from '../shared/frogs';
import './fishing.css';

export class FishingUI {
  private spot: FishingSpot | undefined;
  private proximity = new ArcadeProximity(FISHING);
  private dialog = document.createElement('dialog');
  private prompt = document.createElement('section');
  private round: FishingState | null = null;
  private ranking: ArcadeRanking | null = null;
  private busy = false;
  private generation = 0;
  private rankingVersion = 0;
  private saving = false;
  private remainingUntil = 0;
  private previousFocus: HTMLElement | null = null;
  private tick?: ReturnType<typeof setInterval>;

  constructor(private socket: Socket<ServerEvents, ClientEvents>, private changed: () => void, private canOpen: () => boolean) {
    this.prompt.id = 'fishing-invite';
    this.prompt.className = 'arcade-invite fishing-invite';
    this.prompt.hidden = true;
    this.prompt.setAttribute('aria-label', 'Convite da pescaria');
    this.prompt.innerHTML = `<span class="arcade-eyebrow">PÍER DO LAGO</span><p role="status">Vamos pescar?</p>
      <div class="arcade-actions"><button type="button" data-play>Pescar</button><button type="button" data-decline>Agora não</button></div>`;
    document.querySelector('.world-panel')!.append(this.prompt);
    this.prompt.querySelector<HTMLButtonElement>('[data-play]')!.onclick = () => this.open();
    this.prompt.querySelector<HTMLButtonElement>('[data-decline]')!.onclick = () => { this.prompt.hidden = true; };

    this.dialog.id = 'fishing-dialog';
    this.dialog.className = 'arcade-dialog fishing-dialog';
    this.dialog.setAttribute('aria-labelledby', 'fishing-title');
    this.dialog.innerHTML = `<div class="arcade-heading"><div><span class="arcade-eyebrow">PÍER DO LAGO</span><h2 id="fishing-title">Pescaria do Brejo</h2></div><button type="button" data-close aria-label="Sair da pescaria">×</button></div>
      <div class="arcade-layout"><section class="arcade-game"><p class="arcade-instructions">Lance a linha e espere. Quando a boia afundar, puxe rápido com <kbd>Espaço</kbd> ou o botão! Puxar antes da hora espanta o peixe.</p>
      <div class="arcade-meters"><span>PONTOS <strong data-score>0</strong></span><span>PEIXES <strong data-catches>0</strong></span><span>TEMPO <strong data-time>60s</strong></span></div>
      <div class="fishing-water" data-phase="idle" aria-hidden="true"><span class="fishing-line"></span><span class="fishing-bobber"></span><span class="fishing-alert">!</span><span class="fishing-catch" data-catch hidden></span></div>
      <button type="button" class="fishing-main" data-main>Lançar a linha</button>
      <p data-status role="status" class="arcade-status">Preparando a vara…</p>
      <div class="arcade-actions" data-finished hidden><button type="button" data-retry>Pescar de novo</button><button type="button" data-back>Voltar ao brejo</button></div></section>
      <aside class="arcade-ranking"><span class="arcade-eyebrow">OS GRANDES JOGADORES</span><h3>Ranking do brejo</h3><p data-best>Seu recorde: —</p><ol data-ranking></ol><p data-ranking-status role="status">Carregando ranking…</p><small>${FISH.map(f => `${f.name} ${f.points}`).join(' · ')}<br/>Vale a maior partida em qualquer jogo.</small></aside></div>`;
    document.body.append(this.dialog);
    this.get<HTMLButtonElement>('[data-main]').onclick = () => this.act();
    this.get<HTMLButtonElement>('[data-close]').onclick = () => this.close();
    this.get<HTMLButtonElement>('[data-back]').onclick = () => this.close();
    this.get<HTMLButtonElement>('[data-retry]').onclick = () => this.start();
    this.dialog.addEventListener('cancel', event => { event.preventDefault(); this.close(); });
    document.addEventListener('keydown', event => {
      if (!this.active) return;
      event.stopPropagation();
      if (event.key === ' ' && !event.repeat && !(event.target instanceof HTMLButtonElement && event.target !== this.get('[data-main]'))) { event.preventDefault(); this.act(); }
    }, true);
    socket.on('fishing:state', state => { if (this.active && this.round?.id === state.id) this.receive(state); });
    socket.on('arcade:ranking', ranking => { this.rankingVersion++; this.ranking = ranking; this.saving = false; if (this.active) this.renderRanking(); });
  }
  private get<T extends HTMLElement = HTMLElement>(selector: string) { return this.dialog.querySelector<T>(selector)!; }
  get active() { return this.dialog.open; }
  update(player: Player) {
    const spot = fishingSpotIn(player.mapId);
    if (!spot) { this.proximity.reset(); this.prompt.hidden = true; return; }
    if (spot !== this.spot) { this.spot = spot; this.proximity = new ArcadeProximity(spot); this.prompt.dataset.mapId = spot.mapId; }
    if (this.active) return;
    const action = this.proximity.update(player);
    if (action === 'open') this.prompt.hidden = false;
    if (action === 'close') this.prompt.hidden = true;
  }
  reset() { this.close(); this.proximity.reset(); this.ranking = null; this.prompt.hidden = true; }
  private open() {
    if (this.active || !this.socket.connected || !this.canOpen()) return;
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.prompt.hidden = true;
    this.dialog.showModal(); this.changed();
    this.tick = setInterval(() => this.refreshControls(), 100);
    this.start(); this.requestRanking();
  }
  close() {
    const wasOpen = this.active;
    this.generation++; this.round = null; this.busy = false; this.saving = false;
    if (this.tick) clearInterval(this.tick);
    this.tick = undefined;
    if (wasOpen) {
      if (this.socket.connected) this.socket.emit('fishing:leave');
      this.dialog.close(); this.changed();
      const focus = this.previousFocus;
      if (focus?.isConnected && !focus.closest('[hidden], [inert]')) focus.focus();
      else document.querySelector<HTMLTextAreaElement>('#message-input')?.focus();
    }
  }
  private start() {
    if (this.busy || !this.active) return;
    const generation = ++this.generation;
    this.busy = true; this.round = null; this.saving = false;
    this.get('[data-status]').textContent = 'Preparando a vara…';
    this.get('[data-score]').textContent = '0'; this.get('[data-catches]').textContent = '0'; this.get('[data-time]').textContent = '60s';
    this.get('[data-finished]').hidden = true; this.get('[data-catch]').hidden = true;
    this.renderWater(); this.renderRanking(); this.refreshControls();
    this.socket.timeout(5000).emit('fishing:start', (error, reply) => {
      if (!this.active || generation !== this.generation) return;
      this.busy = false;
      if (error || !reply?.ok) {
        this.socket.emit('fishing:leave');
        this.get('[data-status]').textContent = error ? 'Não conseguimos começar. Tente novamente.' : reply && !reply.ok ? reply.error : 'Não conseguimos começar.';
        this.get('[data-finished]').hidden = false; this.refreshControls(); this.get('[data-retry]').focus(); return;
      }
      this.receive(reply.data); this.get('[data-main]').focus();
    });
  }
  private receive(state: FishingState) {
    if (this.round && (this.round.id !== state.id || state.sequence < this.round.sequence)) return;
    const finishedBefore = !!this.round && this.round.status !== 'playing';
    const previous = this.round;
    this.round = state;
    this.remainingUntil = performance.now() + state.remainingMs;
    this.get('[data-score]').textContent = String(state.score);
    this.get('[data-catches]').textContent = String(state.catches);
    const result = state.lastResult;
    if (result?.kind === 'caught' && state.phase === 'idle' && previous && previous.sequence !== state.sequence) {
      const fish = FISH.find(f => f.id === result.fish)!;
      const label = this.get('[data-catch]'); label.hidden = false; label.textContent = `🐟 ${fish.name}! +${fish.points}`;
    } else if (state.phase !== 'idle') this.get('[data-catch]').hidden = true;
    this.get('[data-status]').textContent = state.status === 'timeout' ? `Fim da pescaria! Você fez ${state.score} pontos${earned(state.score)}.`
      : state.phase === 'bite' ? 'Fisgou! Puxe agora!'
      : state.phase === 'waiting' ? 'Esperando o peixe morder…'
      : result?.kind === 'escaped' ? 'O peixe escapou. Lance de novo!'
      : result?.kind === 'early' ? 'Puxou cedo demais e espantou o peixe.'
      : result?.kind === 'caught' ? 'Que beleza! Lance de novo.' : 'Lance a linha no lago.';
    this.get('[data-finished]').hidden = state.status === 'playing';
    if (state.status !== 'playing') this.busy = false;
    this.renderWater(); this.refreshControls();
    if (state.status !== 'playing' && !finishedBefore) {
      this.saving = true; this.rankingVersion++; this.renderRanking(); this.get('[data-retry]').focus();
      this.requestRanking();
    }
  }
  private act() {
    if (!this.round || this.round.status !== 'playing' || this.busy || performance.now() >= this.remainingUntil) return;
    const generation = this.generation, action = this.round.phase === 'idle' ? 'cast' : 'reel';
    this.busy = true; this.refreshControls();
    this.socket.timeout(5000).emit('fishing:act', { id: this.round.id, sequence: this.round.sequence, action }, (error, reply) => {
      if (!this.active || generation !== this.generation) return;
      this.busy = false;
      if (error) {
        this.socket.emit('fishing:leave'); this.round = null;
        this.get('[data-status]').textContent = 'A conexão falhou. Esta pescaria foi cancelada.';
        this.get('[data-finished]').hidden = false; this.renderWater(); this.refreshControls(); this.get('[data-retry]').focus(); return;
      }
      if (reply?.ok) this.receive(reply.data);
      this.refreshControls();
    });
  }
  private renderWater() { this.get('.fishing-water').dataset.phase = this.round?.status === 'playing' ? this.round.phase : 'idle'; }
  private refreshControls() {
    const playing = this.round?.status === 'playing';
    const remaining = this.round && !playing ? this.round.remainingMs : Math.max(0, this.remainingUntil - performance.now());
    if (this.round) this.get('[data-time]').textContent = `${Math.ceil(remaining / 1000)}s`;
    const main = this.get<HTMLButtonElement>('[data-main]');
    main.disabled = !playing || this.busy || remaining <= 0;
    main.textContent = this.round?.phase === 'idle' || !playing ? 'Lançar a linha' : 'Puxar!';
    this.get<HTMLButtonElement>('[data-retry]').disabled = this.busy;
  }
  private requestRanking() {
    const generation = this.generation, version = this.rankingVersion;
    this.socket.timeout(5000).emit('arcade:ranking', (error, reply) => {
      if (!this.active || generation !== this.generation || version !== this.rankingVersion) return;
      this.rankingVersion++; this.saving = false;
      this.ranking = !error && reply?.ok ? reply.data : { available: false, entries: [], personalBest: 0 };
      this.renderRanking();
    });
  }
  private renderRanking() {
    const list = this.get('[data-ranking]'); list.replaceChildren();
    const available = this.ranking?.available;
    this.get('[data-best]').textContent = `Seu recorde: ${available ? `${this.ranking!.personalBest} pontos` : '—'}`;
    this.get('[data-ranking-status]').textContent = this.saving ? 'Salvando resultado…' : !this.ranking ? 'Carregando ranking…' : !available ? 'Ranking indisponível. Os resultados não podem ser salvos agora.' : !this.ranking.entries.length ? 'O primeiro recorde pode ser seu!' : '';
    if (available) for (const entry of this.ranking!.entries) {
      const row = document.createElement('li'), name = document.createElement('span'), score = document.createElement('strong');
      name.textContent = entry.nickname; score.textContent = String(entry.score); row.append(name, score); list.append(row);
    }
  }
}
