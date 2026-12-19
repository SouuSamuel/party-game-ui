# GroupGames Online Multiplayer

Este guia cobre a configuracao manual e a arquitetura do multiplayer online com Firebase, Expo SDK 54, Expo Router e EAS Update preview.

## Arquitetura

- `src/games/registry.ts` e a fonte central de metadados: suporte local/online, rotas, limites e versao de protocolo.
- `src/games/online/types.ts` define o contrato `OnlineGameAdapter`.
- `src/games/online/registry.ts` registra os adaptadores online.
- `src/online/firebase/roomService.ts` cuida de salas, participantes, reconexao, actions, estado publico e estado privado por jogador.
- `rooms/{roomId}.gameState` guarda apenas o envelope publico da partida.
- `rooms/{roomId}/privateStates/{uid}` guarda informacoes privadas do jogador, como palavra, papel ou nota.
- `rooms/{roomId}/actions/{actionId}` registra actions processadas para idempotencia.

### Jogos do motor compartilhado (12 jogos novos)

Os jogos feitos com `GameModule` (Quem e Mais Provavel, Jogo da Nota, Desafios, Ranking, Mega Resenha, Quem Sou Eu, Batalha, Mesma Onda, Duvido, Historia Maluca, Imagem Misteriosa, Complete a Musica) jogam online com **as mesmas telas** do modo de um celular:

- `rooms/{roomId}.match` guarda a partida inteira (estado em JSON, configuracao, quem joga, conteudo ja usado). Ver `src/online/match/sync.ts`.
- `useLocalMatch` detecta o `OnlineMatchProvider` e, em vez de guardar o estado no celular, aplica cada acao sobre a copia local da sala e grava direto (sem transacao): a tela muda na hora e a regra `matchStepOk` do firestore.rules so aceita se `match.seq` subir exatamente 1, entao quando dois celulares tocam juntos o mais lento e recusado e o SDK desfaz a mudanca dele. Publique a regra no console ANTES de publicar o app. Qualquer celular da sala aplica as regras puras do jogo; nao existe "servidor" e nada trava se o celular do anfitriao dormir.
- Toque duplo em dois celulares (ex.: "Proxima rodada" ao mesmo tempo) so avanca uma vez: a acao leva a versao que o jogador viu (`seq`) e e recusada se outra pessoa mudou a partida antes. Toques rapidos do mesmo jogador passam.
- Cada modulo pode ter `turn(state)`: quem age agora (`actors`) e quem nao pode ver a tela (`hiddenFrom`). Quem esta escondido ve uma tela de espera; quem nao e da vez ve a tela mas o toque nao vale (aparece "Vez de ...").
- Acoes em paralelo: se `isParallel(action)` do modulo for verdadeiro, a acao roda no estado mais novo e nunca e recusada por versao antiga. As regras precisam ignorar toque repetido. O Monte o Personagem usa isso (`together`): cada time gira e escolhe ao mesmo tempo, e cada jogada leva o passo (`step`) do time.
- `PassPhoneCard` online pula o "passe o celular" e vai direto para a vez da pessoa.
- Se a pessoa da vez sair do app, os outros ganham o botao "Jogar no lugar de ...". Se o anfitriao sumir por ~45 s, quem entrou primeiro vira anfitriao.
- Complete a Musica (modo som): quando a pessoa da vez toca o trecho, os outros celulares tocam junto.

Para levar um jogo novo do motor para o online: adicione o id em `ENGINE_ONLINE_GAMES` (`src/online/match/sync.ts`), a tela em `src/online/match/screens.tsx`, use `useGamePlayers()` na tela e escreva `turn(state)` no modulo se houver vez ou segredo.

### Jogos antigos (Mimica, Contato, Adivinhe a Nota, Impostor, Frase Cortada)

Continuam com os adaptadores de `src/games/<jogo>/onlineAdapter.ts` e a tela `src/components/LegacyOnlineGame.tsx`.

## Firebase

1. Crie um projeto no Firebase Console.
2. Ative Authentication > Sign-in method > Anonymous.
3. Crie o Cloud Firestore em modo production.
4. Publique `firestore.rules`.
5. Publique os indices de `firestore.indexes.json` se o console solicitar.

6. Crie o Realtime Database em modo bloqueado e publique `database.rules.json` (aba Regras). Copie o endereco que aparece no topo da aba Dados para `EXPO_PUBLIC_FIREBASE_DATABASE_URL`.

O jogo inteiro fica no Cloud Firestore. O Realtime Database guarda so a presenca (`presence/{roomId}/{uid}/{connectionId}`): o servidor apaga a entrada sozinho quando a conexao cai (`onDisconnect`). Sem `EXPO_PUBLIC_FIREBASE_DATABASE_URL` o app funciona como antes, so com o heartbeat.

## Variaveis publicas

Configure no ambiente local e no EAS preview:

```bash
EXPO_PUBLIC_FIREBASE_API_KEY=...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
EXPO_PUBLIC_FIREBASE_APP_ID=...
EXPO_PUBLIC_FIREBASE_DATABASE_URL=...
```

No EAS:

```bash
eas env:create --environment preview --name EXPO_PUBLIC_FIREBASE_API_KEY --value "..."
```

Repita para todas as variaveis acima. Elas sao publicas do app cliente; nao use chaves administrativas.

## GitHub Secrets

Crie estes secrets no repositorio:

- `EXPO_TOKEN`
- `EXPO_PUBLIC_FIREBASE_API_KEY`
- `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
- `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `EXPO_PUBLIC_FIREBASE_APP_ID`
- `EXPO_PUBLIC_FIREBASE_DATABASE_URL`

O workflow `.github/workflows/eas-update-preview.yml` executa typecheck, testes, validacao do banco de palavras e `eas update --channel preview`.

## Teste local

```bash
npm install
npm run typecheck
npm test
npm run validate:words
npm run doctor
npm start
```

Para Web:

```bash
npm run web
```

## Teste com dois celulares

1. Abra o mesmo build preview nos dois celulares.
2. Confira se o build recebeu as variaveis `EXPO_PUBLIC_FIREBASE_*`.
3. Celular A: Jogar online > informe nome > Criar sala online.
4. Celular B: Jogar online > informe outro nome > digite o codigo.
5. Confirme que o lobby mostra ambos em tempo real e quem e o anfitriao.
6. Escolha um jogo online no lobby.
7. Inicie a partida e confira se estado publico, dados privados, turnos e placar sincronizam.
8. Feche e abra o app para testar reconexao pela ultima sala.
9. Encerre a sala e confirme que os clientes recebem o status.

## Estado dos jogos online

- Adivinhe a Nota: online completo, com notas privadas por dono da nota.
- Mimica: online completo dentro das regras locais atuais, com palavra privada para quem esta na vez.
- Impostor: online completo dentro das regras locais atuais, com papel/palavra privados e voto unico por jogador.
- Contato: online completo dentro das regras locais simplificadas, com palavra privada para o mestre.
- Frase Cortada: online completo dentro das regras locais atuais, com palavra privada para quem da dicas.

## Publicacao por EAS Update

```bash
eas update --channel preview --message "Multiplayer online modular"
```

Nao publique sem conferir as regras do Firestore e as variaveis do ambiente preview.

## Teste com o emulador do Firebase (sem celular)

Com `firebase-tools` e Java instalados, rode `firebase emulators:start --only auth,firestore` usando o `firestore.rules` do projeto e exporte o app web com `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1` (e as outras variaveis com qualquer valor, `EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-groupgames`). O app passa a usar o emulador local. Foi assim que a sala, a entrada por codigo, a partida, a troca de anfitriao e as regras foram testadas em 2026-12-15.

## Limitacoes

- Nas votacoes e notas secretas, as pessoas jogam uma de cada vez (na ordem), como no modo de um celular.
- Ainda nao foi testado em dois celulares reais.
- Sem Cloud Functions, a validacao autoritativa total contra clientes modificados e limitada. Quem esta na sala consegue ler o estado completo pelo banco (o app so mostra a cada um o que e dele); para um jogo entre amigos isso basta. Para blindagem forte, mova `sendGameAction` para Cloud Functions.
- Presenca usa a conexao do Realtime Database (cai em ~5 s; sem sinal, o servidor pode levar ate ~1 min) e, sem ela, `lastSeenAt`/heartbeat; nao ha limpeza automatica de salas antigas.
