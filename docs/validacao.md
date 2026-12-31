# Validação técnica e apresentação — 31/12/2026

Escopo: revisão local do MVP consolidado após as PRs #1–#5, em Node.js 24.24.0 e npm 11.21.3, com build de produção e Chromium headless. Nenhuma alteração foi feita em um projeto Supabase real.

## Resultados da revisão

| Verificação | Resultado |
|---|---|
| Instalação reprodutível (`npm ci`) | Concluída |
| Testes Node (`npm test`) | 64 aprovados, 0 falhas |
| Compilação (`npm run build`) | Concluída, sem aviso de tamanho de chunk |
| Auditoria (`npm audit`) | 0 vulnerabilidades conhecidas no lockfile revisado (6 antes da atualização) |
| Navegação responsiva | 9 rotas × 5 larguras: 320, 390, 768, 1024 e 1440 px; sem overflow horizontal nos elementos verificados |
| Smoke tests de interface | 11 verificações agrupadas, incluindo as cinco larguras |
| Regressão de calendário e autenticação | 13 verificações agrupadas: modo local e integração com respostas simuladas |
| Banco SQL isolado | 6 verificações agrupadas (PostgreSQL via PGlite, roles e auth.uid simulados) |

A atualização de Vite 6 e React Router 7 inclui mudanças de versão principal para tratar avisos de segurança conhecidos; o lockfile registra as versões instaladas. O carregamento sob demanda das páginas reduziu o chunk JavaScript inicial de 522,56 kB para 440,95 kB (~15,6%, antes de gzip, conforme a saída do build); outros chunks são baixados conforme a navegação.

A auditoria é um retrato das vulnerabilidades publicadas para as dependências e não garante segurança completa. Os smoke tests foram executados com automação temporária de navegador e serviços simulados; somente os testes de Node e SQL estão versionados.

## Roteiro de conferência manual

Execute `npm ci`, `npm test`, `npm run build` e `npm run preview` sem variáveis Supabase, e abra o endereço indicado.

- [ ] Abrir diretamente uma rota protegida: deve redirecionar ao login.
- [ ] Entrar como Lucas Mendes sem digitar credenciais; o progresso inicial é zero.
- [ ] Concluir as missões vigentes: conferir +10 por missão, bônus único de +5, emblema e persistência após recarregar.
- [ ] Conferir calendário anual, impossibilidade de concluir campanhas encerradas/futuras e bloqueio de marcos ainda não conquistados.
- [ ] Em telas estreitas e largas, acessar Início, Feed, Calendário, Alertas, Ranking e Perfil; conferir a navegação e ausência de rolagem horizontal.
- [ ] Conferir foco por teclado, seleção de doação por teclado, publicação e confirmação simuladas. Nenhuma doação processa pagamentos.
- [ ] Alternar entre previsão e simulações: conferir origem clara; em falha, previsão indisponível, nunca substituição por dados fictícios.
- [ ] Sair, abrir rota protegida novamente e confirmar redirecionamento.

Para repetir a verificação SQL, siga o [guia do Supabase](../supabase/README.md) em uma base descartável. Os ensaios isolados cobriram instalação nova na ordem documentada, regras de integridade anteriores, migração anual e seus testes de RLS/restrições, migração de histórico compatível e rejeição de datas/emblemas legados incompatíveis.

## Capturas de portfólio

- [Dashboard desktop](screenshots/dashboard.jpg)
- [Calendário desktop](screenshots/calendario.jpg)
- [Alertas mobile](screenshots/mobile-alertas.jpg)

Imagens capturadas da aplicação local, não mockups. Foi utilizado um cenário fictício em abril de 2026, com três campanhas já concluídas e uma missão vigente concluída. A tela de alertas mostra cenário fictício, não previsão corrente.

## Limitações e pendências

- Não há validação em um projeto Supabase real, OAuth real, envio de e-mail, concorrência entre conexões ou tráfego real da API Open-Meteo.
- O ensaio SQL local não substitui a revisão de configurações e permissões no ambiente Supabase.
- A verificação de interface em Chromium e teclado não constitui auditoria integral de acessibilidade (WCAG), compatibilidade entre navegadores ou desempenho em dispositivos reais.
- Não existe demonstração pública validada nesta etapa; feed, ranking, doações e resgates são ilustrativos. Os indicadores de clima não são alertas oficiais.

## Preparação para publicação pública da demo (não executada)

1. Em um host estático compatível com SPA (por exemplo Vercel), utilize a configuração `vercel.json` já presente no repositório, com build `npm run build`, instalação `npm ci` e saída `dist`.
2. Use Node.js 22 ou superior, em domínio raiz, e **não configure** `VITE_SUPABASE_URL` nem `VITE_SUPABASE_ANON_KEY` para a demo pública. Não publique credenciais.
3. Valide HTTPS, carregamento das imagens, entrada demonstrativa, navegação direta e recarregamento de rotas, previsão ou mensagem de indisponibilidade e identificação de dados fictícios. Confirme ausência de requisições ao Supabase.
4. Se os testes em publicação forem aprovados, registre o endereço no README e no campo Website do GitHub. Só depois considere uma release do MVP.
5. Uma implantação com autenticação real exige um ambiente de teste isolado e revisão específica de RLS, autenticação, migração e proteção de dados; não é parte da demo.
