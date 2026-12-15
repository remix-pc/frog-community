import './library.css';

// Short original stories and curiosities shelved in the Biblioteca do Brejo. Each shelf has its own topic.
const SHELVES: { topic: string; books: { title: string; text: string }[] }[] = [
  { topic: 'Curiosidades', books: [
    { title: 'Pele que bebe', text: 'Sapos quase não bebem água pela boca: eles absorvem umidade pela pele, principalmente pela barriga. Por isso adoram uma grama molhada.' },
    { title: 'Olhos que ajudam a engolir', text: 'Na hora de engolir, muitos sapos fecham os olhos e empurram a comida para dentro com eles. Piscar também é comer!' },
    { title: 'Coro da chuva', text: 'Depois de uma boa chuva, o brejo vira um concerto. Cada espécie tem seu canto, e os sapos reconhecem os vizinhos pela voz.' },
    { title: 'Troca de roupa', text: 'Sapos trocam a pele de tempos em tempos. E, muitas vezes, comem a pele velha. Nada se perde no brejo.' },
  ] },
  { topic: 'Contos do brejo', books: [
    { title: 'A vitória-régia teimosa', text: 'Diz a lenda que uma vitória-régia se recusou a boiar até ouvir uma piada boa. O sapo mais tímido do brejo contou uma, e desde então ela nunca mais afundou.' },
    { title: 'O girino que queria voar', text: 'Um girino passava as tardes olhando as libélulas. Cresceu, virou sapo, e descobriu que um pulo bem dado também é um pouco de voo.' },
    { title: 'A lanterna da praça', text: 'Os mais velhos contam que a primeira luminária da praça foi acesa por um vagalume cansado, que queria descansar sem deixar ninguém no escuro.' },
    { title: 'O cristal que cantava', text: 'Na caverna há um cristal que, dizem, zumbe baixinho quando seis amigos o visitam juntos. Ninguém sabe se é verdade, mas vale tentar.' },
  ] },
  { topic: 'Receitas', books: [
    { title: 'Chá de lírio do café', text: 'Pétalas de lírio, água da fonte do jardim e uma gota de mel de abelha-do-brejo. Servir morno, de preferência numa conversa longa.' },
    { title: 'Bolo de mosca', text: 'A receita é segredo do café. Sabemos apenas que leva paciência, farinha de taboa e moscas douradas encontradas na floresta.' },
    { title: 'Suco de amora', text: 'Amoras colhidas à beira da trilha, amassadas com carinho. Fica ainda melhor dividido com um amigo no banco do jardim.' },
  ] },
  { topic: 'Guia do brejo', books: [
    { title: 'Como regar o jardim', text: 'Pare ao lado de um canteiro para regá-lo. Cada visita faz as flores crescerem um pouco; sem cuidado, elas murcham com o tempo.' },
    { title: 'Acendendo a caverna', text: 'Encoste nos cristais para acendê-los. Se todos brilharem ao mesmo tempo, algo especial acontece. Chame os amigos!' },
    { title: 'Subindo ao palco', text: 'Quem fica em cima do palco ganha um holofote, e suas mensagens aparecem em letras grandes para toda a plateia.' },
    { title: 'Moscas douradas', text: 'Na trilha da floresta, cinco moscas douradas se escondem todo dia. Cada uma vale duas moscas para sua carteira.' },
  ] },
];

/** A little open-book card shown when a frog picks a shelf in the library. */
export class LibraryUI {
  private card = document.createElement('section');
  private last = new Map<number, number>();
  constructor() {
    this.card.id = 'library-card'; this.card.className = 'library-card'; this.card.hidden = true;
    this.card.setAttribute('role', 'dialog'); this.card.setAttribute('aria-labelledby', 'library-title');
    this.card.innerHTML = `<div class="library-head"><span class="eyebrow" data-topic></span><button type="button" class="icon-button" data-close aria-label="Fechar livro">×</button></div>
      <h2 id="library-title" data-title></h2><p data-text></p><button type="button" class="library-next" data-next>Outro livro desta estante ›</button>`;
    document.querySelector('.world-panel')!.append(this.card);
    this.card.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.close();
    this.card.querySelector<HTMLButtonElement>('[data-next]')!.onclick = () => this.open(Number(this.card.dataset.shelf));
  }
  /** Opens a book from the shelf, never repeating the one just read. */
  open(shelf: number) {
    const entry = SHELVES[shelf % SHELVES.length], previous = this.last.get(shelf) ?? -1;
    let index = Math.floor(Math.random() * entry.books.length);
    if (index === previous) index = (index + 1) % entry.books.length;
    this.last.set(shelf, index);
    const book = entry.books[index];
    this.card.dataset.shelf = String(shelf);
    this.card.querySelector('[data-topic]')!.textContent = entry.topic.toUpperCase();
    this.card.querySelector('[data-title]')!.textContent = book.title;
    this.card.querySelector('[data-text]')!.textContent = book.text;
    this.card.hidden = false;
  }
  close() { this.card.hidden = true; }
  get isOpen() { return !this.card.hidden; }
}
