import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';

export type GameStatus = 'ready' | 'beta' | 'planned';
/** Menu group shown on the games screen. */
export type GameSection = 'festa' | 'votacao' | 'desafios' | 'escrita';
// To add a game: put its id here, add an entry in registry.ts and a screen in src/app/.
export const gameIds = ['mimica', 'contato', 'nota', 'impostor', 'frase', 'mais-provavel', 'jogo-da-nota', 'desafios', 'ranking', 'mega-resenha', 'quem-sou-eu', 'batalha', 'mesma-onda', 'duvido', 'historia-maluca', 'imagem-misteriosa', 'complete-a-musica', 'respostas-sem-perguntas', 'monte-personagem', 'monte-time'] as const;
export type GameId = (typeof gameIds)[number];
// Expo Router path of a screen in src/app (e.g. '/contato' for src/app/contato.tsx).
export type GameRoute = `/${string}`;
export type OnlineGameRoute = '/online-game' | '/adivinhe-nota-online';
export type SetupRoute = '/setup' | GameRoute;
export type GameIconName = ComponentProps<typeof Ionicons>['name'];

export type GameConfigSchema = {
  teams?: boolean;
  players?: boolean;
  categories?: boolean;
  difficulties?: boolean;
  duration?: boolean;
  scoreTarget?: boolean;
  rounds?: boolean;
};

export type GameDefinition = {
  id: GameId;
  name: string;
  shortName: string;
  description: string;
  icon: GameIconName;
  emoji: string;
  color: string;
  gradient: readonly [string, string];
  estimatedMinutes: number;
  minPlayers: number;
  maxPlayers?: number;
  /** '/setup' uses the shared player list screen; a game route means the game has its own setup. */
  setupRoute: SetupRoute;
  /** Screen that receives `players` (JSON string array) when setupRoute is '/setup'. */
  playRoute: GameRoute;
  onlineRoute?: OnlineGameRoute;
  status: GameStatus;
  section: GameSection;
  supportsLocal: boolean;
  supportsOnline: boolean;
  onlineProtocolVersion?: number;
  rules: string[];
  config: GameConfigSchema;
  /** Extra player checks beyond min/max and unique names. Return an error message or undefined. */
  validatePlayers?: (players: string[]) => string | undefined;
};
