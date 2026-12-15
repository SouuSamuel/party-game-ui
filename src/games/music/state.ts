import { createEmojiGuessModule, titleHints, type EmojiGuessItem } from '../emoji-guess/state';
import { songEmojis } from './content';

/** "Complete a Música", emoji mode: emojis that point to a song; the genre is the opening hint. */
export const songItems: EmojiGuessItem[] = songEmojis.map(([emoji, title, artist, genre], index) => ({
  id: `song-${index + 1}`,
  emoji,
  answer: title,
  opening: `Gênero: ${genre}`,
  hints: [...titleHints(title), `Artista: ${artist}`],
  detail: artist
}));

export const songEmojiModule = createEmojiGuessModule(() => songItems);
