# Pulso Verde

[English version](README.en.md)

> Alertas avisam. A comunidade age.

Protótipo web de mobilização comunitária desenvolvido em equipe para um hackathon acadêmico com o tema **Super El Niño: o desafio do século 21**. A proposta combina gamificação, educação ambiental e informações meteorológicas para explorar como comunidades podem se preparar coletivamente para eventos climáticos extremos.

**Status:** MVP de hackathon • Interface em português • Demonstração local

## O projeto

O Pulso Verde reúne missões mensais, campanhas de conscientização, pontuação e telas de interação comunitária em uma interface mobile-first. O MVP explora a ideia de reconhecer a participação dos moradores com emblemas digitais e pulseiras de material reciclado.

### Funcionalidades e estágio atual

| Recurso | Implementação no protótipo |
|---|---|
| Missões e gamificação | Conclusão de missões, pontuação, bônus mensal e progresso; persistência local e integração parcial com Supabase. |
| Calendário e conquistas | Interface com 12 campanhas, emblemas e marcos de reconhecimento. A apresentação usa dados ilustrativos e mantém outubro como mês de referência em algumas telas. |
| Perfil | Visualização de pontuação, conquistas e informações do participante. |
| Alertas meteorológicos | Consulta de previsão por cidade via Open-Meteo, regras experimentais de risco e uso de dados simulados. |
| Autenticação | Entrada demonstrativa local e integração com Supabase Auth (e-mail e Google), dependente de configuração e revisão antes de uso real. |
| Feed e ranking | Fluxos simulados de publicação, confirmação de ações e classificação de bairros. |
| Doações e resgate de pulseiras | Demonstração de interface; não realiza pagamentos, envios ou emissão de comprovantes reais. |

**Importante:** este MVP não é um serviço oficial de alertas, nem uma plataforma pronta para produção. Os sinais meteorológicos são experimentais e atualmente podem ser exibidos ao lado de exemplos simulados. Não utilize o aplicativo para tomar decisões de emergência. Use apenas dados fictícios na demonstração; não informe senhas, endereços ou outros dados pessoais reais.

## Tecnologias

| Tecnologia | Aplicação |
|---|---|
| JavaScript e React 18 | Interface, componentes e gerenciamento de estado |
| Vite | Ambiente de desenvolvimento e build |
| Tailwind CSS | Estilização responsiva |
| React Router v6 | Navegação e proteção de rotas no frontend |
| Supabase Auth e PostgreSQL | Integração de autenticação e persistência experimental |
| Open-Meteo | Consulta de previsões meteorológicas |
| localStorage | Estado da demonstração local |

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

O modo local não oferece autenticação real. Não use o formulário de cadastro para armazenar credenciais pessoais.

### Integração com Supabase (experimental)

O arquivo [`.env.example`](.env.example) documenta as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. O diretório [`supabase/`](supabase/) contém o [esquema SQL](supabase/schema.sql) e os [dados iniciais](supabase/seed.sql).

Caso a integração seja estudada, utilize somente um ambiente de teste isolado, com dados fictícios e uma chave pública do cliente. Nunca coloque uma chave de serviço ou segredos em variáveis `VITE_*`. A autenticação, as políticas de acesso ao banco e a integridade da pontuação precisam de revisão antes de qualquer publicação com usuários reais.

### Build e pré-visualização

```bash
npm run build
npm run preview
```

A pré-visualização local serve para conferir o build; não representa uma implantação pública validada.

## Estrutura do repositório

```text
src/
├── components/   # Componentes reutilizáveis
├── context/      # Autenticação e estado de gamificação
├── data/         # Catálogo de missões e alertas simulados
├── lib/          # Cliente Supabase
├── pages/        # Telas e fluxos do protótipo
├── services/     # Integração meteorológica
└── theme/        # Cores e campanhas mensais
supabase/         # Esquema SQL e dados iniciais
fotos/            # Registros do projeto
```

- [Contexto e requisitos do hackathon](CONTEXT.md)
- [Prompts utilizados no processo de desenvolvimento](PROMPTS_ANTIGRAVITY.md)
- [Registros do projeto](fotos/)

Esses materiais preservam a proposta original; não constituem garantia de que todos os requisitos foram implementados.

## Próximos passos técnicos

- Separar a entrada demonstrativa da autenticação real e revisar o armazenamento local de dados.
- Distinguir visualmente previsões obtidas da API e cenários simulados.
- Revisar as políticas de acesso do Supabase, a integridade da pontuação e a persistência.
- Substituir referências de calendário fixas por progresso baseado em data e estado do usuário.
- Adicionar testes automatizados e validar uma demonstração pública segura.

## Equipe e contribuições

Projeto desenvolvido em colaboração durante o hackathon:

| Integrante | Contribuição principal |
|---|---|
| [Christian Rodrigues dos Santos](https://github.com/christiancode26) | Responsável principal pelo desenvolvimento do protótipo. |
| Victor Otavio Marques Garcia do Nascimento | Responsável principal pela idealização do projeto e definição de suas propostas. |

## Direitos autorais

Desenvolvido para fins de hackathon acadêmico. Todos os direitos reservados aos autores.
