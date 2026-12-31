# Supabase — segurança e integridade (experimental)

## Ambiente de teste

O frontend não precisa do Supabase para a demonstração. Para estudar a integração, use um projeto Supabase **descartável e isolado**, com usuários fictícios. A chave pública do cliente pode ser configurada em `.env.local` conforme [`.env.example`](../.env.example); nunca utilize segredos ou a chave `service_role` no frontend.

Em uma base nova, execute os arquivos SQL nesta ordem como administrador do banco (por exemplo, pelo editor SQL do projeto de teste):

1. [schema.sql](schema.sql): tabelas e RLS sem permissões diretas para clientes.
2. [20261231_harden_integrity.sql](migrations/20261231_harden_integrity.sql): restrições, políticas, trigger de cadastro e funções RPC. Executar uma única vez.
3. [20261231160000_annual_campaigns.sql](migrations/20261231160000_annual_campaigns.sql): unicidade anual, janela mensal, emblemas e RPCs atualizadas. Executar uma única vez, após a etapa 2.
4. [seed.sql](seed.sql): catálogo com 24 missões reutilizadas a cada ano.
5. [calendar_integrity.sql](tests/calendar_integrity.sql): testes do esquema atual usando dois usuários fictícios e rollback. **Somente em uma base descartável**, com permissões administrativas. Não execute em produção.

O [integrity.sql](tests/integrity.sql) é o teste de regressão da primeira migração: para executá-lo em uma base de teste separada, aplique etapas 1, 2 e o seed, rode esse teste antes da etapa 3. A assinatura RPC antiga é intencionalmente removida pela segunda migração. A ordem acima é explícita; não ordene os nomes alfabeticamente nem rode testes de versões diferentes no mesmo estado de esquema.

O SQL foi exercitado em PostgreSQL isolado com papéis `anon`/`authenticated` e a interface de Auth simulados. Ainda é necessário validar as funções com sessões JWT, PostgREST e Supabase Auth reais em um projeto de teste dedicado. O frontend experimental depende dessa versão do banco e falha explicitamente caso as RPCs não estejam disponíveis.

## Base antiga

Não reexecute o esquema de criação em uma base existente. Faça backup e inventarie tabelas, funções, permissões, políticas, usuários sem perfil e registros de progresso. A primeira migração de integridade é transacional; se identificar contadores não zerados, missões concluídas ou validadas, emblemas, missões duplicadas, usuários sem perfil ou políticas não reconhecidas, ela aborta sem excluir registros. Restrições incompatíveis com outros dados também interrompem a transação. Não zere pontuação nem apague registros para contornar essa proteção. A reconciliação de dados existentes exige uma migração separada, aprovada após análise da base de teste.

A migração anual deve ser aplicada somente após a primeira. Ela deriva o ano de cada registro a partir de criado_em em São Paulo, conserva registros e pontuação, mas aborta quando há datas ausentes/incompatíveis (por exemplo, conclusões fora do mês ou datas futuras), emblemas sem duas missões compatíveis ou campanhas completas sem emblema. Não invente datas ou crédito para contornar a proteção. Após validação, a nova unicidade é por usuário, ano e missão; os emblemas continuam únicos por usuário, mês e ano.

> O merge no GitHub não executa qualquer script no banco.

Ambas as migrações devem preceder o frontend que chama as RPCs; não há fallback para as escritas antigas. Não execute em um ambiente compartilhado sem plano de backup, janela de manutenção, aprovação e testes de restauração. As tabelas são bloqueadas durante a migração.

## Modelo de acesso

| Recurso | Anônimo | Autenticado |
|---|---|---|
| Catálogo de missões | Leitura | Leitura |
| Perfil, missões do usuário, emblemas, resgates e doações | Sem acesso | Leitura dos próprios registros |
| Escritas diretas nas seis tabelas | Não | Não |
| `get_my_progress()` | Não | Leitura consistente da própria conta |
| `complete_mission(p_mission_id, p_cycle_year)` | Não | Conclusão da própria missão |
| Trigger de criação do perfil | Não executável pelo cliente | Não executável pelo cliente |

O perfil novo começa em zero, sem localização inventada. As funções usam identidade de sessão, não aceitam usuário, mês ou quantidade de pontos informados pelo cliente; o ano solicitado é apenas uma pré-condição, comparada com a data do servidor após obter o bloqueio do perfil. A RPC de conclusão bloqueia a linha do perfil e usa unicidade de missão/emblema para evitar créditos duplicados; o bônus de 5 pontos é concedido uma vez ao completar as duas missões do mês vigente em cada edição. A sequência incrementa no máximo uma vez por dia de São Paulo e reinicia na próxima conclusão após uma lacuna; a leitura exibe zero se o último dia de atividade não for hoje ou ontem. Uma repetição retorna zero pontos adicionais e o estado persistido. A leitura do progresso é feita em um snapshot SQL, sob RLS, contendo data da campanha, missões e emblemas do ano, quantidade de missões do ano e pontos acumulados. A data é calculada no fuso America/Sao_Paulo. O cliente bloqueia operações sem snapshot válido e a RPC rejeita datas fora da janela mesmo que o cliente seja alterado. Os marcos de 3, 6 e 12 campanhas são calculados a partir dos emblemas da edição; nenhum resgate real é autorizado ou persistido.

**Limitações:** a conclusão é autodeclarada, sem prova física ou antifraude comunitária. O histórico anual permanece no banco, mas a interface mostra só a edição vigente; não há tela histórica nem resgate real. Ainda falta validar concorrência multi-conexão e a integração Supabase real. Não há pagamento, entrega, upload, feed compartilhado ou validação comunitária real nesta entrega. Esses fluxos não escrevem no banco. As permissões internas do Supabase não são modificadas; funções/políticas externas ao esquema precisam de auditoria própria.

Referências: [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) e [Database Functions](https://supabase.com/docs/guides/database/functions).
