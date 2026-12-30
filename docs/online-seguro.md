# GroupGames — Etapa 5: servidor protegido (incremental)

## Estado desta entrega

- Correções de sincronização, reconexão, código compartilhável e status de conexão do incremento 5A.
- Caminho autoritativo opcional para 9/20 jogos: Quem é Mais Provável?, Sintonia da Galera, Mesma Onda, Ranking, Impostor, Mímica, Contato, Frase Cortada e Adivinhe a Nota.
- Votações simultâneas em Quem é Mais Provável?, Sintonia da Galera, Mesma Onda, Ranking e Impostor. Ranking em equipes tem um representante por equipe. A votação em Quem é Mais Provável? e Impostor permite fechar após ausência, com mínimo de dois votos. Nas outras três partidas, o anfitrião pode cancelar uma coleta incompleta por ausência sem inventar respostas ou alterar o placar. Se o grupo mudou, volte à sala e configure a partida.
- O servidor preserva o estado original em `rooms/{room}/secureState/current`; nenhuma leitura ou escrita de cliente é autorizada pelas regras novas. As cartas legadas são projeções em `securePrivateStates/{uid}`, com leitura somente pelo UID correto. O estado público contém o progresso e resultados, nunca o destino individual dos votos de Quem é Mais Provável? ou Impostor. A pontuação original de Quem é Mais Provável? indica quem votou com a maioria, o que permite inferências em algumas rodadas; não é anonimato absoluto. A lista de perguntas/conteúdo distribuída no app offline não é segredo.
- As outras 11 partidas compartilhadas (Desafios, Mega Resenha, Quem Sou Eu?, Batalha, Duvido, História Maluca, Filmes em Emojis, Adivinhe a Música, Respostas sem Perguntas, Monte o Personagem, Monte seu Time) continuam no protocolo anterior: segredos ainda não estão isolados no banco. Não usar a etapa como certificação de segurança, nem abrir salas a desconhecidos com dados sensíveis.
- O modo protegido está desativado por padrão (`EXPO_PUBLIC_SECURE_ONLINE` não definida ou diferente de 1). Não há fallback automático para uma sala protegida com servidor indisponível. Uma sala protegida exige todos os participantes marcados como compatíveis; versões anteriores continuam jogando nas salas antigas. O Firebase não foi alterado em produção.

## Validar antes de ativar

1. Com acesso de rede e certificados confiáveis, instalar dependências do servidor: `npm install --prefix functions` (registrar o lockfile após a instalação real).
2. `npm run typecheck`, `npm test`, `npm run build:online-server`, `npm run validate:words`.
3. `npm run test:secure-rules` usa somente projeto demo-groupgames e emuladores locais, valida acessos negativos e identidade; iniciar os emuladores de auth, firestore e functions também para testes ponta-a-ponta do callable. Não usar o projeto real para os testes negativos.
4. No app de desenvolvimento usar configuração Firebase demo e `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1`, `EXPO_PUBLIC_SECURE_ONLINE=1`; em celular físico usar endereço local do computador, mesma rede. Validar 2–12 clientes, votos concorrentes, reconexão, ausência, ação antiga, troca de anfitrião, cartas, voltar ao lobby e salas legadas.
5. Somente após validação, autorização de custos/plano Firebase e revisão das regras: implantar função e regras no projeto correto. Configurar TTL para `secureState` e `securePrivateStates` conforme os demais documentos.
6. Ativar a variável de repositório GitHub `EXPO_PUBLIC_SECURE_ONLINE=1` para próximo EAS Update **após** implantação da função e regras. Sem esta variável o deploy automático do app não usa a função nova.
7. Para desativar, retirar a variável e publicar atualização; salas protegidas existentes ainda usam o callable e exigem encerramento/retorno normal à sala antes de retirar servidor/regras. Não reverter regras para permitir acesso a dados privados.

## Limitações de infraestrutura

A instalação de Admin SDK/Functions não foi executada com sucesso neste ambiente devido ao erro de certificado do registro npm. Não desabilitar TLS. A tentativa de iniciar os emuladores não passou pelo hub local (timeout), portanto a compilação TypeScript e os testes de lógica não validam a execução real do callable e das regras. Nenhuma implantação Firebase automática é configurada pelo workflow do GitHub.
