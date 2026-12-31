# Supabase — segurança e integridade (experimental)

## Ambiente de teste

O frontend não precisa do Supabase para a demonstração. Para estudar a integração, use um projeto Supabase **descartável e isolado**, com usuários fictícios. A chave pública do cliente pode ser configurada em `.env.local` conforme [`.env.example`](../.env.example); nunca utilize segredos ou a chave `service_role` no frontend.

Em uma base nova, execute os arquivos SQL nesta ordem como administrador do banco (por exemplo, pelo editor SQL do projeto de teste):

1. [schema.sql](schema.sql): tabelas e RLS sem permissões diretas para clientes.
2. [20261231_harden_integrity.sql](migrations/20261231_harden_integrity.sql): restrições, políticas, trigger de cadastro e funções RPC. Executar uma única vez.
3. [seed.sql](seed.sql): catálogo com 24 missões. Execute antes de testar a conclusão.
4. [integrity.sql](tests/integrity.sql): teste com dois usuários fictícios, transação revertida ao final. **Somente em uma base descartável**, com permissões administrativas. Não execute em produção.

O SQL foi exercitado em PostgreSQL isolado com papéis `anon`/`authenticated` e a interface de Auth simulados. Ainda é necessário validar as funções com sessões JWT, PostgREST e Supabase Auth reais em um projeto de teste dedicado. O frontend experimental depende dessa versão do banco e falha explicitamente caso as RPCs não estejam disponíveis.

## Base antiga

Não reexecute o esquema de criação em uma base existente. Faça backup e inventarie tabelas, funções, permissões, políticas, usuários sem perfil e registros de progresso. A migração é transacional; se identificar contadores não zerados, missões concluídas ou validadas, emblemas, missões duplicadas, usuários sem perfil ou políticas não reconhecidas, ela aborta sem excluir registros. Restrições incompatíveis com outros dados também interrompem a transação. Não zere pontuação nem apague registros para contornar essa proteção. A reconciliação de dados existentes exige uma migração separada, aprovada após análise da base de teste.

A migração deve preceder o frontend que chama as RPCs; não há fallback para as escritas antigas. Não execute em um ambiente compartilhado sem plano de backup, janela de manutenção, aprovação e testes de restauração. As tabelas são bloqueadas durante a migração.

## Modelo de acesso

| Recurso | Anônimo | Autenticado |
|---|---|---|
| Catálogo de missões | Leitura | Leitura |
| Perfil, missões do usuário, emblemas, resgates e doações | Sem acesso | Leitura dos próprios registros |
| Escritas diretas nas seis tabelas | Não | Não |
| `get_my_progress()` | Não | Leitura consistente da própria conta |
| `complete_mission(p_mission_id)` | Não | Conclusão da própria missão |
| Trigger de criação do perfil | Não executável pelo cliente | Não executável pelo cliente |

O perfil novo começa em zero, sem localização inventada. As funções usam identidade de sessão, não aceitam usuário, mês ou quantidade de pontos informados pelo cliente. A RPC de conclusão bloqueia a linha do perfil e usa unicidade de missão/emblema para evitar créditos duplicados; o bônus de 5 pontos é concedido uma vez ao completar as duas missões do mês do catálogo. A sequência incrementa no máximo uma vez por dia de São Paulo e reinicia na próxima conclusão após uma lacuna. Uma repetição retorna zero pontos adicionais e o estado persistido. A leitura do progresso é feita em um snapshot SQL, sob RLS.

**Limitações:** a conclusão é autodeclarada, sem prova física ou antifraude comunitária. Não há restrição temporal das missões, renovação anual nem recálculo de sequência na leitura; o ajuste de calendário/progresso é uma etapa posterior. Não há pagamento, entrega, upload, feed compartilhado ou validação comunitária real nesta entrega. Esses fluxos não escrevem no banco. As permissões internas do Supabase não são modificadas; funções/políticas externas ao esquema precisam de auditoria própria.

Referências: [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) e [Database Functions](https://supabase.com/docs/guides/database/functions).
