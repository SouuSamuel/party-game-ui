import { EmojiGuessScreen } from '../components/EmojiGuessGame';
import { mysteryModule, mysteryItems } from '../games/mystery/state';
import { getGameArt } from '../games/art';

export default function MysteryImageScreen() {
  return (
    <EmojiGuessScreen gameId="imagem-misteriosa"
      name="Filmes em Emojis"
      eyebrow="Que filme é esse?"
      icon="film-outline"
      art={getGameArt('imagem-misteriosa')}
      topics={mysteryItems.map(item => item.opening ?? '')}
        module={mysteryModule}
      target="o filme ou a série"
      rulesText="Os emojis contam um filme ou uma série. Na sua vez, adivinhe o título: sem dica vale 3, com dicas vale menos. Se errar, os outros podem roubar."
    />
  );
}
