# Pulso Verde

[English version](README.en.md)

> Alertas avisam. A comunidade age.

Protótipo web de mobilização comunitária desenvolvido em equipe para um hackathon acadêmico com o tema **Super El Niño: o desafio do século 21**. A proposta combina gamificação, educação ambiental e informações meteorológicas para explorar como comunidades podem se preparar coletivamente para eventos climáticos extremos.

**Status:** MVP de hackathon • Interface em português • Demonstração local

## Demonstração visual

![Painel do Pulso Verde com campanha mensal, missões e progresso](docs/screenshots/dashboard.jpg)

| Calendário anual | Alertas no celular |
|---|---|
| [![Calendário de campanhas](docs/screenshots/calendario.jpg)](docs/screenshots/calendario.jpg) | <a href="docs/screenshots/mobile-alertas.jpg"><img src="docs/screenshots/mobile-alertas.jpg" alt="Alertas meteorológicos simulados em tela mobile" width="200"></a> |

Capturas da aplicação executada localmente, com dados fictícios e relógio controlado em abril de 2026. A tela de alertas mostra explicitamente uma simulação. Não há demonstração pública validada; siga as instruções de execução abaixo.

## O projeto

O Pulso Verde reúne missões mensais, campanhas de conscientização, pontuação e telas de interação comunitária em uma interface mobile-first. O MVP explora a ideia de reconhecer a participação dos moradores com emblemas digitais e pulseiras de material reciclado.

### Funcionalidades e estágio atual

| Recurso | Implementação no protótipo |
|---|---|
| Missões e gamificação | Conclusão de missões, pontuação, bônus mensal e progresso; persistência local na demo e conclusão autodeclarada por RPC no Supabase experimental. |
| Calendário e conquistas | 12 campanhas por edição anual, mês vigente no horário de São Paulo, emblemas por duas missões concluídas e marcos de 3, 6 e 12 campanhas. |
| Perfil | Visualização de pontuação, conquistas e informações do participante. |
| Alertas meteorológicos | Previsões indicativas por cidade via Open-Meteo e cenários fictícios em modos separados, com regras experimentais e origem explícita. |
| Autenticação | Entrada demonstrativa sem credenciais e autenticação Supabase Auth (e-mail e Google) em ambientes separados; integração experimental. |
| Feed e ranking | Fluxos simulados de publicação, confirmação de ações e classificação de bairros. |
| Doações e resgate de pulseiras | Demonstração de interface; não realiza pagamentos, envios ou emissão de comprovantes reais. |

**Importante:** este MVP não é um serviço oficial de alertas, nem uma plataforma pronta para produção. Os indicadores meteorológicos são experimentais. Previsões e simulações nunca são combinadas, e falhas exibem indisponibilidade sem substituição por exemplos fictícios. Não utilize o aplicativo para tomar decisões de emergência. Use apenas dados fictícios na demonstração; não informe senhas, endereços ou outros dados pessoais reais.

## Previsões e cenários meteorológicos

- **Previsão Open-Meteo:** consulta municipal por cidade brasileira (com estado opcional). Exibe localidade, período, momento da consulta e indicadores calculados a partir da máxima e do total diário previstos no primeiro dia e de sequências consecutivas na previsão. Cidades ambíguas, falhas de consulta e dados inválidos não geram indicadores.
- **Simulações:** exemplos fictícios selecionados explicitamente, separados das previsões até no texto copiado. As missões ilustrativas concedem pontos fictícios somente no modo demonstração.

As cores e os limiares de temperatura/precipitação são critérios educativos do hackathon, não critérios oficiais. Sequências de chuva ou de dias sem precipitação são previsões, não diagnósticos de enchente, deslizamento ou seca. A ausência de indicadores não significa ausência de risco. Consulte os avisos oficiais.

Referências técnicas da API: [Previsão meteorológica](https://open-meteo.com/en/docs) e [Geocodificação](https://open-meteo.com/en/docs/geocoding-api).

## Calendário e progresso

- A campanha vigente é determinada pela data de São Paulo (servidor no Supabase, relógio do dispositivo na demo). Campanhas passadas não podem ser recuperadas; futuras ficam bloqueadas.
- Cada missão do mês concede 10 pontos uma vez por edição. As duas missões concedem um bônus de 5 pontos e um emblema.
- Em janeiro inicia-se nova coleção. Pontos acumulados são preservados, mas o calendário, as missões concluídas e os emblemas exibem somente o ano vigente. A sequência diária pode atravessar a virada do ano e expira após um dia completo sem missão.
- Os marcos contam 3, 6 e 12 campanhas completas dentro da mesma edição (não necessariamente consecutivas). A cor da pulseira corresponde ao mês em que o marco foi atingido. O resgate é somente ilustrativo e exige o marco desbloqueado; não recolhe endereços.
- Ranking e feed permanecem fictícios. Na demo, pontos extras de simulações não contam como missões, emblemas ou sequência. A conclusão continua autodeclarada.

## Tecnologias

| Tecnologia | Aplicação |
|---|---|
| JavaScript e React 18 | Interface, componentes e gerenciamento de estado |
| Vite 6 | Ambiente de desenvolvimento e build |
| Tailwind CSS | Estilização responsiva |
| React Router v7 | Navegação e proteção de rotas no frontend |
| Supabase Auth e PostgreSQL | Integração de autenticação e persistência experimental |
| Open-Meteo | Consulta de previsões meteorológicas |
| localStorage | Estado da demonstração local |

## Arquitetura

- **Frontend:** React, rotas protegidas e carregamento sob demanda das telas; Context para autenticação e gamificação.
- **Demonstração:** persistência local versionada, sem sessão real nem gravações remotas.
- **Integrações experimentais:** serviços de previsão e progresso separados; Supabase Auth, RPCs PostgreSQL e políticas RLS para restringir dados por participante.

## Executar localmente

### Pré-requisitos

- Node.js 22 ou superior, conforme os requisitos de dependências registrados no `package-lock.json`.
- npm e Git.

```bash
git clone https://github.com/christiancode26/Pulso_verde-Hackathon.git
cd Pulso_verde-Hackathon
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite (normalmente `http://localhost:5173`).

### Modo demonstração (recomendado)

1. Inicie o projeto sem configurar as variáveis de ambiente do Supabase.
2. Na tela inicial, selecione **Entrar como Lucas Mendes (Demonstração)**.
3. Explore a navegação, as missões, o calendário e os demais fluxos com dados fictícios.

O modo local não oferece autenticação real e não apresenta formulários de login, cadastro ou Google. Apenas o marcador da demonstração e o progresso fictício são armazenados. A demo começa com zero pontos e registra o progresso anual em uma nova chave local versionada, sem importar contadores antigos sem ano. O progresso fictício anterior é reiniciado; dados do Supabase não são excluídos.

### Integração com Supabase (experimental)

O arquivo [`.env.example`](.env.example) documenta as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. O [guia do Supabase](supabase/README.md) explica como preparar um ambiente isolado: [esquema SQL](supabase/schema.sql) → [migração de integridade](supabase/migrations/20261231_harden_integrity.sql) → [migração de campanhas anuais](supabase/migrations/20261231160000_annual_campaigns.sql) → [dados iniciais](supabase/seed.sql).

Variáveis incompletas ou inválidas bloqueiam a entrada, sem recorrer à demonstração. Com o Supabase configurado, apenas uma sessão emitida pelo SDK libera as rotas. Um cadastro que exige confirmação não inicia sessão até o usuário entrar com sua conta.

Caso a integração seja estudada, utilize somente um ambiente de teste isolado, com dados fictícios e uma chave pública do cliente. Nunca coloque uma chave de serviço ou segredos em variáveis `VITE_*`. A migração revoga escritas diretas dos clientes, restringe a leitura dos dados pessoais ao próprio usuário por RLS e calcula pontuação, bônus e sequência no banco. Ela não valida a realização física das ações. Feed, doações e resgates continuam ilustrativos e não gravam dados. O catálogo é reutilizado anualmente; a conclusão é permitida somente no mês e ano vigentes no banco, com bônus e emblemas únicos por edição.

**Não aplique a migração diretamente em um banco existente:** as migrações bloqueiam históricos não reconciliados, contas sem perfil, duplicidades, políticas personalizadas e datas/emblemas legados incompatíveis. Faça backup e revise os dados antes de qualquer adoção. A integração precisa de validação em um Supabase de teste antes de publicação com usuários reais.

### Build e pré-visualização

```bash
npm test
npm run build
npm run preview
```

Os testes do Node.js verificam a separação de modos de autenticação, a sessão demonstrativa, a limpeza das chaves legadas, a validação de previsões, os cenários meteorológicos, o calendário anual, sequências, marcos e as respostas das RPCs de progresso. Os [testes SQL](supabase/tests/) verificam RLS, permissões, restrições, janela mensal, histórico anual e créditos em banco isolado. Não substituem testes de integração com Supabase e Open-Meteo reais.

Consulte o [relatório de validação e roteiro de publicação](docs/validacao.md) para os resultados, limitações e verificações reproduzíveis.

A pré-visualização local serve para conferir o build; não representa uma implantação pública validada.

## Estrutura do repositório

```text
src/
├── components/   # Componentes reutilizáveis
├── context/      # Autenticação e estado de gamificação
├── data/         # Catálogo de missões e alertas simulados
├── lib/          # Cliente Supabase
├── pages/        # Telas e fluxos do protótipo
├── services/     # Integrações meteorológica e de progresso
└── theme/        # Cores e campanhas mensais
docs/             # Validação e capturas de tela
supabase/         # Esquema, migrações, seeds e testes SQL
fotos/            # Registros do projeto
```

- [Contexto e requisitos do hackathon](CONTEXT.md)
- [Prompts utilizados no processo de desenvolvimento](PROMPTS_ANTIGRAVITY.md)
- [Registros do projeto](fotos/)

Esses materiais preservam a proposta original; não constituem garantia de que todos os requisitos foram implementados.

## Próximos passos técnicos

- Validar a autenticação em um ambiente Supabase de teste (incluindo confirmação de e-mail e OAuth), após separar a entrada demonstrativa da sessão real.
- Validar a consulta Open-Meteo em condições reais de rede e manter a distinção entre previsões e simulações.
- Validar a migração de integridade e suas políticas RLS em um projeto Supabase isolado; reconciliar históricos legados antes de usá-la em bases existentes.
- Validar o calendário anual e as RPCs atualizadas com sessões reais e testes concorrentes em ambiente isolado; manter o ranking apenas ilustrativo até existir integração própria.
- Automatizar regressões de interface em CI e validar uma demonstração pública segura.

## Equipe e contribuições

Projeto desenvolvido em colaboração durante o hackathon:

| Integrante | Contribuição principal |
|---|---|
| [Christian Rodrigues dos Santos](https://github.com/christiancode26) | Responsável principal pelo desenvolvimento do protótipo. |
| Victor Otavio Marques Garcia do Nascimento | Responsável principal pela idealização do projeto e definição de suas propostas. |

## Direitos autorais

Desenvolvido para fins de hackathon acadêmico. Todos os direitos reservados aos autores.
