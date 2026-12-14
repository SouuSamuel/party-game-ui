export function getRandomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export function shuffleArray(array) {
  // Fisher-Yates: embaralhamento uniforme (o sort com Math.random favorece algumas posições).
  const result = [...array];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function getRandomPhraseCutWord(bank) {
  const category = getRandomItem(bank);
  const word = getRandomItem(category.words);

  return {
    category: category.category,
    word,
  };
}

export function getRandomNote() {
  return Math.floor(Math.random() * 11);
}

// Baralho embaralhado: entrega todos os itens antes de repetir algum.
// Quando acaba, embaralha de novo evitando repetir o último item sorteado.
export function createDeck(items) {
  let pile = [];
  let last;

  return function draw() {
    if (items.length === 0) return undefined;
    if (pile.length === 0) {
      pile = shuffleArray(items);
      if (pile.length > 1 && pile[pile.length - 1] === last) {
        [pile[0], pile[pile.length - 1]] = [pile[pile.length - 1], pile[0]];
      }
    }
    last = pile.pop();
    return last;
  };
}

export function createPhraseCutDeck(bank) {
  const entries = bank.flatMap((group) => group.words.map((word) => ({ category: group.category, word })));
  return createDeck(entries);
}
