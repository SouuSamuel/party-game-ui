import { EmojiGuessScreen } from '../components/EmojiGuessGame';
import { mysteryModule } from '../games/mystery/state';
import { getGameArt } from '../games/art';

export default function MysteryImageScreen() {
  return (
    <EmojiGuessScreen
      name="Imagem Misteriosa"
      eyebrow="Que filme é esse?"
      icon="film-outline"
      art={getGameArt('imagem-misteriosa')}
      module={mysteryModule}
      target="o filme ou a série"
      rulesText="Os emojis contam um filme ou uma série. Na sua vez, adivinhe o título: sem dica vale 3, com dicas vale menos. Se errar, os outros podem roubar."
    />
  );
}
