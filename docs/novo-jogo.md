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
   - `supportsLocal: true` e `supportsOnline: false` até existir o modo online;
   - `validatePlayers` só se o jogo tiver regra extra (ex.: número par de jogadores).

O menu de jogos, a tela de regras e a tela de preparar partida leem tudo do registro. Não precisa mexer nelas.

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

Não use cores fixas (`#...`) nem `LinearGradient` direto na tela. Se precisar de uma cor, use `useAppTheme().colors`.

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

Para ter modo online: crie `src/games/<jogo>/onlineAdapter.ts`, registre em `src/games/online/registry.ts` e mude `supportsOnline` para `true`.
