# Como adicionar um jogo novo

Checklist para colocar um jogo novo no GroupGames sem esquecer nada.

## 1. Cadastro (obrigatório)

1. Em `src/games/types.ts`, adicione o id do jogo em `gameIds` (ex.: `'verdade'`).
2. Em `src/games/registry.ts`, adicione uma entrada em `gameRegistry` com:
   - `name`, `shortName`, `description`, `icon` (nome do Ionicons), `color` (`#RRGGBB`) e `gradient`;
   - `minPlayers` e, se houver, `maxPlayers`;
   - `rules` (pelo menos 2 frases curtas; aparecem na tela de preparar partida e em Regras);
   - `setupRoute: '/setup'` para usar a lista de jogadores compartilhada, ou a rota do próprio jogo se ele tiver setup próprio (como a Mímica);
   - `playRoute`: a rota da tela do jogo (ex.: `'/verdade'` para `src/app/verdade.tsx`);
   - `status: 'ready'` (ou `'beta'` para mostrar a etiqueta Beta, `'planned'` para esconder do menu);
   - `supportsLocal: true` e `supportsOnline: true` (jogos do motor funcionam online, ver seção 6);
   - `validatePlayers` só se o jogo tiver regra extra (ex.: número par de jogadores).

3. **Arte do jogo** (obrigatório, o teste `game-art` confere): desenhe um SVG 320x240 no mesmo estilo das outras artes em `assets/games/src/` (fundo na cor do jogo, formas chapadas e grossas, só creme `#FFF3DF`, tinta `#15171E` e amarelo `#FFD23F` de apoio; sem texto além de letras ou números grandes). Exporte como PNG 640x480 em `assets/games/<id>.png` e adicione a linha em `src/games/art.ts`. Nada de emoji ou imagem baixada da internet.

O menu de jogos, a tela de regras e a tela de preparar partida leem tudo do registro. Não precisa mexer nelas. No cabeçalho da tela do jogo, use `<AppHeader ... art={getGameArt('<id>')} />`.

## 2. Tela do jogo

Crie `src/app/<rota>.tsx`. Ela recebe os jogadores assim:

```tsx
const params = useLocalSearchParams();
const players = useMemo(() => parsePlayersParam(params.players), [params.players]);
```

Monte a tela só com os componentes de `src/components/ui.tsx`, para funcionar em todos os temas:

- `GameScreen` (fundo, margem e rolagem; use `center` para telas curtas);
- `AppText` com `variant` (`eyebrow`, `title`, `subtitle`, `body`, `caption`, `display`) e `tone` (`muted`, `accent`, `danger`, `success`);
- `AppButton`, `OptionButton` (escolher jogador ou opção), `Chip`, `Card`, `HighlightCard` (palavra secreta, placar), `TimerBadge`, `ScorePill`, `EmptyState`, `TextField`.

Não use cores fixas (`#...`) nem `LinearGradient` direto na tela. Se precisar de uma cor, use `useAppTheme().colors`. Para fontes, use `typography` ou `fonts` de `src/styles/theme.ts` (`fontFamily`), não `fontWeight`: no Android a fonte própria ignora o peso.

### Sons

Use `playSoundEffect()` de `src/utils/audio.ts` (nunca toque áudio direto). `AppButton` já faz `tap`, `OptionButton` faz `select`, `PassPhoneCard` faz `turn`, `FinalPanel` faz `victory` e `useCountdown` faz o tique-taque dos últimos 5 segundos sozinho. Na tela do jogo, chame só: `start` (começou a rodada), `correct` / `wrong` (resposta), `reveal` (mostrar votos ou resposta) e `timeUp` (tempo acabou, no `onEnd` do `useCountdown`). Os sons são originais, gerados por `assets/sounds/src/synth.py`; para criar um novo, adicione no script, em `soundEffects` (`src/utils/soundCues.ts`) e em `audio.ts`.

## 3. Conteúdo

Se o jogo usa palavras, coloque o banco em `src/data/` e sorteie com `createDeck` de `src/utils/gameUtils.js` (não repete até acabar). Adicione um teste em `tests/word-banks.test.ts` com o tamanho mínimo.

## 4. Lógica testável (recomendado)

Regras que dá para separar da tela (pontuação, sorteio, fim de rodada) vão em `src/games/<jogo>/` e ganham um teste em `tests/`.

## 5. Conferir

```
npm run typecheck
npm test
```

O teste `tests/game-registry.test.ts` falha se o jogo estiver sem tela, sem regras, com limites de jogadores errados ou marcado como online sem adaptador.

## 6. Online (depois)

Jogos do motor (`GameModule`) ja funcionam online com a mesma tela: adicione o id em `ENGINE_ONLINE_GAMES` (`src/online/match/sync.ts`), a tela em `src/online/match/screens.tsx`, use `useGamePlayers()` em vez do parametro `players` e, se o jogo tiver vez ou segredo, escreva `turn(state)` no modulo. Detalhes em `docs/online-multiplayer.md`.

## 4. Jogos novos com o motor compartilhado (recomendado)

Desde dezembro/2026 os jogos novos seguem o mesmo formato (exemplo simples: `src/games/most-likely/` + `src/app/mais-provavel.tsx`):

1. **Regras puras** em `src/games/<jogo>/state.ts`, exportando um `GameModule` (`src/games/engine/types.ts`): `createInitialState`, `applyAction`, `isFinished` e `usedContentIds`. Sem React e sem Firebase, para testar com `node --test` e, no futuro, rodar online com o anfitrião aplicando as ações.
2. **Pontos** sempre pelo livro de pontos (`src/games/engine/scoreboard.ts`): cada lançamento tem uma chave única, então clicar duas vezes não soma duas vezes. Use `ranking()` para o placar.
3. **Tempo**: guarde `endsAt` no estado (a ação recebe `now`) e use `useCountdown` na tela. Nada de diminuir segundos no estado.
4. **Tela** em `src/app/<rota>.tsx` usando `useLocalMatch(modulo, jogadores)` e as peças de `src/components/game.tsx`: `PassPhoneCard`, `RoundBadge`, `CountdownBar`, `ResultBars`, `Scoreboard`, `Podium`, `FinalPanel`, `PlayerChecklist`, `Stepper`, `ChoiceChips`, `NotEnoughPlayers`.
5. **Registro**: informe também `section` (`festa`, `votacao`, `desafios` ou `escrita`) para o jogo aparecer no grupo certo do menu.
6. **Testes** em `tests/`: tamanho do banco de conteúdo e o fluxo principal das regras.

### Modo duplas

Para um jogo ter "Solo / Duplas", use `usePairs(players)` e `<PairsPicker />` na tela de configuração e passe `pairs.activeTeams` no config.
Helpers em `src/games/engine/teams.ts` (`pairUp`, `randomPairs`, `teamName`, `validTeams`, `interleaveTeams`).
Se o jogo só pontua por participante (quiz, ranking, batalha), basta chamar `match.start(config, teams.map(teamName))`: a dupla vira o participante.
Se cada pessoa joga mas a dupla pontua (Mesma Onda, Jogo da Nota, Quem Sou Eu, Duvido), guarde `teams` no estado e pontue com `teamName(team)`.

### Ao publicar

Adicione uma entrada no topo de `src/data/changelog.ts`. O app mostra essa lista em "Ver novidades" no aviso de atualização, junto com a data do update.
