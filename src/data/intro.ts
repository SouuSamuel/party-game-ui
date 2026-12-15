import type { GameId } from '../games/types';

/** Slides of the welcome intro (first launch, and Ajustes > Ver apresentação). */
export const introSlides: Array<{ game: GameId; text: string }> = [
  { game: 'mimica', text: 'Mímica, quiz e votação\npra resenha' },
  { game: 'mais-provavel', text: 'Passa o celular\nde mão em mão' },
  { game: 'complete-a-musica', text: 'Adivinha a música\nem 5 segundos' },
  { game: 'mesma-onda', text: 'Ou joga online,\ncada um no seu' },
];

export const INTRO_SEEN_KEY = '@hangout:introSeen';
