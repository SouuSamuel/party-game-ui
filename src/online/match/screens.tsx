import type { ComponentType } from 'react';
import type { GameId } from '../../games/types';
import MostLikelyScreen from '../../app/mais-provavel';
import RatingScreen from '../../app/jogo-da-nota';
import QuizScreen from '../../app/desafios';
import RankingScreen from '../../app/ranking';
import ClueScreen from '../../app/mega-resenha';
import WhoAmIScreen from '../../app/quem-sou-eu';
import BattleScreen from '../../app/batalha';
import WaveScreen from '../../app/mesma-onda';
import DoubtScreen from '../../app/duvido';
import StoryScreen from '../../app/historia-maluca';
import MysteryImageScreen from '../../app/imagem-misteriosa';
import SongScreen from '../../app/complete-a-musica';
import HiddenQuestionScreen from '../../app/respostas-sem-perguntas';
import BuildHeroScreen from '../../app/monte-personagem';
import BuildTeamScreen from '../../app/monte-time';

/** The same screens used on one phone; online they run inside OnlineMatchProvider. */
export const onlineMatchScreens: Partial<Record<GameId, ComponentType>> = {
  'mais-provavel': MostLikelyScreen,
  'jogo-da-nota': RatingScreen,
  desafios: QuizScreen,
  ranking: RankingScreen,
  'mega-resenha': ClueScreen,
  'quem-sou-eu': WhoAmIScreen,
  batalha: BattleScreen,
  'mesma-onda': WaveScreen,
  duvido: DoubtScreen,
  'historia-maluca': StoryScreen,
  'imagem-misteriosa': MysteryImageScreen,
  'complete-a-musica': SongScreen,
  'respostas-sem-perguntas': HiddenQuestionScreen,
  'monte-personagem': BuildHeroScreen,
  'monte-time': BuildTeamScreen,
};
