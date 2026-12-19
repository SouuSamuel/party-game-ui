import { createEmojiGuessModule, titleHints, type EmojiGuessItem } from '../emoji-guess/state';
import { emojiTitles } from './content';

/** "Imagem Misteriosa": emojis that point to a movie or show. */
export const mysteryItems: EmojiGuessItem[] = emojiTitles.map(([emoji, title, kind, accept], index) => ({
  id: `title-${index + 1}`,
  emoji,
  answer: title,
  accept,
  opening: kind,
  hints: titleHints(title)
}));

export const mysteryModule = createEmojiGuessModule(() => mysteryItems);
