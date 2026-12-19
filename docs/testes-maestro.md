# Testes de tela com Maestro

Os roteiros ficam em `.maestro/` e rodam no app instalado num Android (emulador ou celular), sem mudar nada no app.

1. Instale o [Maestro](https://docs.maestro.dev) (precisa de Java 17 ou mais novo).
2. Deixe um emulador aberto com o app instalado.
3. Rode `maestro test .maestro`, ou `maestro test --include-tags=local .maestro` para pular o que precisa de internet.

- `abrir-app.yaml`: chega à tela inicial.
- `respostas-digitando.yaml`: joga digitando e confere que o campo e o botão aparecem com o teclado aberto.
- `online-criar-sala.yaml`: cria uma sala online e sai dela.
