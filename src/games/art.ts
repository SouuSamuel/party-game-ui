import type { ImageSourcePropType } from 'react-native';
import type { GameId } from './types';

/**
 * Original artwork for each game (assets/games, sources in assets/games/src).
 * New game: draw a 320x240 SVG in the same style (game color + cream #FFF3DF + ink #15171E),
 * export it as a 640x480 PNG and add it here.
 */
export const gameArt: Record<GameId, ImageSourcePropType> = {
  'mimica': require('../../assets/games/mimica.png'),
  'contato': require('../../assets/games/contato.png'),
  'nota': require('../../assets/games/nota.png'),
  'impostor': require('../../assets/games/impostor.png'),
  'frase': require('../../assets/games/frase.png'),
  'mais-provavel': require('../../assets/games/mais-provavel.png'),
  'jogo-da-nota': require('../../assets/games/jogo-da-nota.png'),
  'desafios': require('../../assets/games/desafios.png'),
  'ranking': require('../../assets/games/ranking.png'),
  'mega-resenha': require('../../assets/games/mega-resenha.png'),
  'quem-sou-eu': require('../../assets/games/quem-sou-eu.png'),
  'batalha': require('../../assets/games/batalha.png'),
  'mesma-onda': require('../../assets/games/mesma-onda.png'),
  'duvido': require('../../assets/games/duvido.png'),
  'historia-maluca': require('../../assets/games/historia-maluca.png'),
  'imagem-misteriosa': require('../../assets/games/imagem-misteriosa.png'),
  'complete-a-musica': require('../../assets/games/complete-a-musica.png'),
  'respostas-sem-perguntas': require('../../assets/games/respostas-sem-perguntas.png'),
  'monte-personagem': require('../../assets/games/monte-personagem.png'),
  'monte-time': require('../../assets/games/monte-time.png'),
};

export function getGameArt(gameId: GameId): ImageSourcePropType {
  return gameArt[gameId];
}
