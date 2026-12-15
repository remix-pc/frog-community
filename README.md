# Frog Community

Um cantinho do brejo para encontrar amigos. Jogo multiplayer de navegador com uma praça ilustrada, sapos personalizáveis, movimento por clique e conversa pública em tempo real. Todo o desenho é original, feito com SVG; a live do cinema é incorporada pelo player da Twitch.

## Rodar em desenvolvimento

Requer Node.js 22.12+ ou 24 LTS e npm.

```sh
npm install
npm run dev
```

Abra **http://localhost:5173**. O Vite atende a interface e encaminha a conexão Socket.IO ao servidor na porta 3000. É necessário deixar o terminal aberto. Use apelidos diferentes em duas abas ou navegadores para experimentar o multiplayer.

## Executar a versão compilada

```sh
npm run build
npm start
```

Abra **http://localhost:3000**. Um único servidor atende os arquivos compilados e o multiplayer, pela mesma origem. `PORT` pode alterar a porta de produção (o proxy de desenvolvimento usa a porta 3000).

### Jogar pela rede local

1. Conecte os computadores à mesma rede Wi-Fi ou cabo.
2. No computador que está executando o jogo, use `ipconfig` no Windows e procure o IPv4 da conexão ativa, por exemplo `192.168.1.25`.
3. Nos outros computadores, abra `http://192.168.1.25:3000` para a versão compilada, ou `http://192.168.1.25:5173` durante o desenvolvimento.
4. Se o Windows pedir autorização para o Node.js, permita acesso na rede **privada**. Redes de convidados podem impedir comunicação entre computadores.

Os endereços são exemplos: use o IP real da máquina. Não é necessário configurar o endereço do servidor no cliente. Publicação na internet não faz parte desta versão.

## Como jogar

- Escolha um apelido de 3 a 20 caracteres (letras, números, espaço, `_` ou `-`), uma das oito cores e até uma roupa, um par de óculos e um chapéu. As abas da entrada mostram quatro peças de cada tipo, além da opção sem acessório. Apelidos em uso não podem ser repetidos.
- Clique na grama ou nos caminhos. Seu sapo contorna bancos, árvores, pedras e o lago. Um novo clique muda seu destino.
- O botão 😀 ao lado do seu apelido (ou a tecla **E**) abre os emotes: dez carinhas que aparecem num balão sobre o seu sapo por três segundos (com o menu aberto, **1–0** escolhem direto). Há também três ações: **Dançar** (**D**), **Acenar** (**W**, dura alguns segundos) e **Sentar** na grama (**S**). Andar encerra a ação. Emotes respeitam o silenciamento e podem ser enviados no máximo a cada 0,7 s.
- O botão 🟤 (ou a tecla **T**) prepara uma **bolinha de lama**: o próximo clique no cenário a arremessa em arco até ali, com respingo visto por todos do mapa (no lago, vira uma ondinha). O alcance é de 420 unidades e há um intervalo de 0,9 s entre arremessos. **Esc** cancela a mira.
- Digite no chat flutuante dentro do jogo e pressione Enter para enviar. Shift+Enter adiciona uma quebra de linha; Escape tira o foco do campo. As mensagens aparecem para todos em balões sobre os sapos durante seis segundos e no histórico. O botão **−** recolhe o histórico para liberar o cenário, mantendo o campo de mensagem disponível.
- A aba **Na praça** mostra os participantes. Silenciar oculta o histórico e os balões daquele participante apenas no seu navegador. Voltar a ouvir restaura as mensagens ainda no histórico. O silêncio vale para a sessão atual do participante.
- O botão **Personalizar sapo** ao lado do seu apelido abre o editor. Experimente as peças na prévia e escolha **Salvar visual** para mostrá-las a todos; **Cancelar** mantém o visual anterior. O editor fica indisponível durante uma partida no fliperama. O botão ao lado sai da praça. Apelido, cor e visual confirmado ficam salvos no navegador, quando o armazenamento local está disponível.

## Fliperama do Brejo

Chegue perto da máquina junto ao caminho central e escolha **Jogar** no convite. Ao escolher **Agora não**, o convite só volta depois de se afastar e se aproximar novamente.

No **Pulo do Sapo**, siga a vitória-régia mais próxima com as setas **← / →** ou os botões. As próximas cinco folhas ficam visíveis. Cada salto correto vale **10 pontos**, com intervalo de 250 ms. Cair na água ou completar **60 segundos** encerra a partida e registra o resultado. **Escape** ou **Sair do fliperama** cancela a tentativa sem salvar pontos. Durante a partida seu sapo fica parado na praça; outras pessoas podem jogar ao mesmo tempo.

O pequeno console de mesa, na parte inferior esquerda da praça, oferece **Pega-Vagalumes**. Toque no vagalume aceso em uma grade de nove posições ou use as teclas **1–9**. Ele muda de lugar a cada 1,5 segundo ou após uma tentativa. Cada acerto vale 10 pontos; erros não pontuam. A partida dura 60 segundos. Só é possível jogar em um fliperama por vez.

No **píer do lago**, na margem sul, fica a **Pescaria do Brejo**. Lance a linha (**Espaço** ou o botão) e espere: quando a boia afundar e aparecer **!**, puxe em até 0,8 s. Puxar antes da hora espanta o peixe, e demorar deixa ele escapar. Lambari vale 10, tilápia 20, bagre 30 e o raro peixe-dourado 60 pontos. A partida dura 60 segundos e conta no mesmo ranking dos fliperamas.

O ranking único mostra os dez melhores resultados e seu recorde pessoal. O servidor valida as jogadas e guarda apenas a maior pontuação de uma partida em qualquer um dos jogos por apelido, ignorando diferenças entre maiúsculas e minúsculas. Empates favorecem o recorde atingido primeiro. Não há contas: quem reutilizar um apelido compartilha aquele recorde. Os recordes existentes do Pulo do Sapo permanecem válidos.

Os recordes sobrevivem ao reinício em `data/arcade-scores.json`, criado automaticamente e ignorado pelo Git. A variável `ARCADE_SCORES_PATH` permite escolher outro arquivo. Preserve esse arquivo ao atualizar ou mover o servidor; ambientes descartáveis precisam de um volume persistente. Se não for possível ler ou salvar, o jogo informa **Ranking indisponível** e preserva o arquivo existente. Desconectar cancela a tentativa, e a reconexão retorna à praça.

## Moscas

Moscas são a moeda do brejo. Ao terminar qualquer partida dos fliperamas (ou da pescaria) você ganha **1 mosca a cada 10 pontos**; o saldo aparece em 🪰 no cartão do seu sapo. Como os recordes, as moscas pertencem ao apelido, sem diferenciar maiúsculas e minúsculas: quem reutilizar um apelido compartilha moscas, compras, girino, amigos e toca.

Esses dados ficam em `data/frogs.json` (ou no caminho de `FROG_DATA_PATH`), com a mesma gravação atômica do ranking. Se o arquivo não puder ser lido ou salvo, o saldo aparece como **🪰 —**, compras ficam indisponíveis e o arquivo existente é preservado.

## Mercadinho do Brejo

A barraca listrada no gramado sul da praça vende peças novas com moscas: macacão, camisa florida, óculos de estrela, chapéu de vitória-régia, gorro e coroa de flores. Chegue perto e escolha **Ver produtos**, ou use o botão 🛒 no cartão do seu sapo. Depois de comprar, **Vestir** aplica a peça na hora, e ela passa a aparecer no **Personalizar sapo**. As peças da tela de entrada continuam grátis; peças pagas só podem ser usadas por quem as comprou, e o servidor as remove ao entrar com um apelido que não as possui.

Na seção **Girinos** do mercadinho você adota um girino de estimação (verde, azul, rosa, roxo ou o raro dourado). **Levar junto** faz ele nadar atrás do seu sapo, visível para todos; **Guardar** manda ele descansar. O girino escolhido fica salvo com o apelido e volta com você na próxima visita.

## Amigos

Na aba **Na praça**, o botão **+** ao lado de um sapo envia um pedido de amizade; quem recebe escolhe **Aceitar** ou **Agora não**. A aba **♥ Amigos** mostra quem está online e onde (praça, cinema ou alguma toca). **➜** leva você até o amigo, mesmo em outro mapa; **🏠** visita a toca dele; **×** desfaz a amizade. Pedidos valem enquanto os dois estão conectados; amizades ficam salvas com o apelido.

## Toca do sapo

Cada apelido tem uma toca, uma salinha cavada na margem do lago. O botão 🏠 no cartão do seu sapo leva até ela, e a porta embaixo volta à praça. Só você e seus amigos podem entrar, mesmo quando você não está lá. Cada toca tem conversa própria, descartada quando fica vazia.

Móveis são comprados no mercadinho (aba **Toca**): tapete, mesa de cogumelo, luminária de vagalume, sofá de folha, vaso de planta, quadro e rádio. Na sua toca, o botão 🪑 abre o modo decorar: escolha um móvel e clique no chão para colocá-lo (de novo, para mudá-lo de lugar), ou clique num móvel para tirá-lo. Cada móvel aparece uma vez, até 15 por toca; a decoração fica salva e é vista por quem estiver dentro.

## Dia e noite no brejo

O brejo segue o horário de São Paulo (`America/Sao_Paulo`): dia das **06h às 17h59**, noite das **18h às 05h59**. À noite, cada lugar escurece num tom azul-índigo e as luzes abrem círculos de claridade de verdade: luminárias na praça, no cinema e no jardim, lanternas no dojo, velas no café, abajures na biblioteca, a lua refletida na lagoa, cogumelos e vagalumes na floresta e a luminária de vagalume na toca, se você tiver uma. Lugares internos só ficam mais aconchegantes. Todo sapo carrega uma pequena luz própria e os apelidos continuam legíveis por cima da escuridão. A Caverna dos Cristais é escura até de dia.

A aparência é atualizada automaticamente com a página aberta e ao voltar para a aba. É necessário que o relógio do dispositivo esteja correto. Para ver um modo específico, acrescente `?hora=noite` ou `?hora=dia` ao endereço (por exemplo `http://localhost:5173/?hora=noite`).

## Novos cantinhos

- **Caverna dos Cristais** — pela saída esquerda da Trilha da Floresta. Encoste nos seis cristais para acendê-los: cada um brilha por 20 segundos e ilumina a caverna. Com os seis acesos ao mesmo tempo, a caverna inteira brilha. Chame os amigos para acender juntos.
- **Jardim de Flores** — pela saída direita da Lagoa Grande. Clique num canteiro para caminhar até ele e regá-lo; cada visita faz as flores crescerem um estágio (broto, botão, flor). Canteiros sem rega murcham um estágio a cada 10 minutos. O jardim é o mesmo para todos e recomeça quando o servidor reinicia. Há dois bancos para sentar.
- **Biblioteca do Brejo** — pela saída esquerda do Café. Clique numa estante para ler uma curiosidade, um conto ou uma receita do brejo; **Outro livro desta estante** sorteia mais um. Há mesas de leitura com cadeiras.
- **Palco do Brejo** — pela saída direita do Café. Quem sobe no palco ganha um holofote, e suas mensagens aparecem em balões maiores com moldura dourada e 🎤. A plateia senta nas almofadas.

## Cinema do Brejo

Siga o caminho no topo da praça até o cinema ao ar livre: um telão gigante, 24 cadeiras voltadas para ele e corredores para circular, sem carros. Para voltar, caminhe até a passagem na parte inferior do cinema.

O telão reproduz a live do canal [magunna12022](https://www.twitch.tv/magunna12022) quando ela está no ar; fora do ar, o player informa a disponibilidade do canal. Ele é carregado ao entrar no cinema e começa silenciado. Use os controles da Twitch no próprio telão para ativar o som. O player exige uma área de ao menos 400 × 300 pixels; em janelas menores, a arte de boas-vindas continua visível. O domínio atual é enviado automaticamente como `parent`, requisito de incorporação da Twitch.

Clique em uma cadeira para caminhar até ela e sentar de frente para o telão. A cadeira fica reservada durante o trajeto, e cada assento comporta apenas um sapo. Clique no chão para levantar; escolher outro destino libera a cadeira anterior. Saídas e desconexões também liberam assentos e reservas. A cor e os acessórios continuam visíveis na postura sentada.

Cada mapa tem seus próprios participantes, balões e histórico das últimas 50 mensagens. Ao mudar de espaço, você passa a conversar com quem está naquele local. O cinema acompanha o mesmo ciclo de dia e noite, mantendo a estrutura do telão iluminada. Os fliperamas continuam na praça; reconectar retorna à praça, sem guardar mapa ou assento.

## Novos lugares para explorar

Placas de madeira nas bordas da praça mostram para onde cada caminho leva. Todo lugar tem uma saída de volta para a praça, com chat e lista de participantes próprios.

- **Dojo do Brejo** (caminho no alto, à direita do cinema): quatro mesas de cartas, cada uma com duas almofadas. É a casa das Cartas do Brejo.
- **Lagoa Grande** (saída à direita): praia de areia em volta de um lago com um segundo píer. A pescaria funciona igual à da praça.
- **Trilha da Floresta** (saída à esquerda): mata fechada com cinco moscas douradas escondidas. Passe por cima de uma para ganhar 2 moscas; cada uma paga uma vez por dia (o dia vira à meia-noite de São Paulo).
- **Café do Brejo** (saída embaixo): mesinhas com cadeiras para sentar e conversar.

## Cartas do Brejo

Um duelo de cartas para dois sapos. Em cada rodada os dois escolhem uma carta em segredo e elas são reveladas juntas:

- **Água 💧 vence Fogo 🔥**, **Fogo 🔥 vence Planta 🌿** e **Planta 🌿 vence Água 💧**.
- Com o mesmo elemento, vence o número maior; números iguais empatam.
- Quem vence a rodada guarda a carta. Ganha a partida quem juntar **três cartas de elementos diferentes** ou **três do mesmo elemento**.
- Cada rodada tem 20 segundos; quem não escolher recebe uma carta ao acaso. Depois de 25 rodadas sem vencedor, dá empate.

Para jogar, sente numa almofada do Dojo: quando outro sapo sentar do outro lado da mesma mesa, o duelo começa. Também dá para desafiar um amigo online pelo botão ⚔ na lista de amigos, de onde ele estiver. Desistir ou sair do brejo conta como derrota.

Vitória vale 10 moscas, empate 5 e derrota 3. Só os 10 primeiros duelos de cada sapo por dia pagam moscas.

Todo sapo começa com 15 cartas. O botão 🃏 abre sua coleção (33 cartas no total) e vende pacotes de 3 cartas surpresa por 25 moscas; cada carta repetida volta como 5 moscas. A coleção fica salva com o apelido.

## Arquitetura e limites

- `client/`: Phaser desenha a praça e anima os sapos; HTML/CSS formam a interface acessível de entrada e conversa. Arte SVG em `client/art.ts`.
- `server/`: Node.js, Express e Socket.IO. O servidor é a autoridade sobre identidade, posição, velocidade, trajetos e autoria de mensagens.
- `shared/`: protocolo TypeScript, validações, mapa e busca A* com verificação de segmentos e suavização dos trajetos.
- Praça, cinema e uma toca por apelido, com até **20 jogadores no total**, snapshots de posições por mapa a **10 Hz**, interpolação no cliente e velocidade de 135 unidades por segundo. Transições e reservas de assentos são controladas pelo servidor.
- Participantes e chat apenas em memória; o servidor guarda as últimas **50 mensagens de cada mapa**. Reiniciar limpa participantes e históricos, mas mantém os recordes do fliperama em disco. As preferências locais são opcionais, sem contas ou autenticação.
- Mensagens de até **200 caracteres**, no máximo **uma por segundo por conexão**. Texto é inserido com `textContent` e nunca interpretado como HTML. Payloads Socket.IO têm limite de 8 KB.
- Ao detectar uma desconexão, o cliente desativa chat e movimento. Após reconectar, tenta entrar com o mesmo perfil e recebe um estado completo. Se o apelido tiver sido ocupado ou a praça estiver cheia, a entrada reaparece com a explicação. Mensagens e destinos não são reenviados automaticamente.
- Versão para computadores e grupos conhecidos. Contas, moderação para público aberto, celular e banco de dados ficam fora desta entrega.

## Avisos de atualização no Discord

Cada Release estável publicada neste repositório envia suas notas ao canal do Discord configurado. Pré-lançamentos, pushes e edições posteriores da Release não enviam avisos. Se a descrição da Release estiver vazia, o aviso mostrará a versão e o link, indicando que não há notas.

1. No canal do Discord, crie um webhook em **Editar canal → Integrações → Webhooks** e copie sua URL.
2. No GitHub, abra **Settings → Secrets and variables → Actions → New repository secret** e salve a URL como `DISCORD_WEBHOOK_URL`. Não coloque a URL em arquivos do projeto.
3. Publique uma Release estável com uma tag de versão e escreva as notas no campo de descrição. O workflow **Anunciar Release no Discord** enviará o texto ao canal. Notas longas são divididas em várias mensagens.

Para testar o formatador e o envio simulado, sem acessar o Discord, execute `node --test scripts/announce-release.test.mjs`. Para conferir a integração real, publique uma Release estável depois que o workflow estiver na branch principal e verifique a execução em **Actions** e a mensagem no canal.

## Verificação

```sh
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Vitest testa caminhos, validação e servidor com múltiplos clientes Socket.IO reais, incluindo movimento, substituição de destino, limites, reentrada e histórico. Também verifica proximidade do fliperama, regras dos saltos, partidas simultâneas e persistência e falhas do ranking. Playwright testa navegadores independentes, chat, texto HTML literal, silenciamento, saída, preferências e o fluxo do fliperama em 1280×720 e 1920×1080. Os testes usam armazenamento temporário ou em memória, sem alterar os recordes reais.

Os testes de navegador usam Microsoft Edge no caminho padrão do Windows quando disponível. Em outro ambiente, execute `npx playwright install chromium` uma vez. Cada teste inicia seu próprio servidor em uma porta livre, servindo o cliente compilado; rode `npm run build` antes. Capturas de tela ficam em `test-results/`. Os testes não alteram a praça em execução na porta 3000.
