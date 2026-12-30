# App da Equipe Essense

Aplicativo para Android e iPhone em que cada pessoa da equipe recebe, no próprio celular, os clientes que chegaram pelo WhatsApp da Essense, **só do seu setor**, já com o resumo da conversa.

```
Cliente → WhatsApp da Essense → n8n (triagem + pedido + resumo da IA)
        → backend Kotlin (/eventos/pedido) → banco do app (Supabase app-mobile-Essense)
        → notificação (Expo Push → Google FCM / Apple APNs) só para os celulares do setor
        → app: a pessoa abre, lê o resumo e toca em "Assumir"
```

| Pasta | O que é |
|---|---|
| [`mobile/`](mobile) | App em React Native (Expo SDK 58, Expo Router, TypeScript) |
| [`backend/`](backend) | API em Kotlin (Ktor 3, Java 21), em contêiner Docker |
| [`supabase/`](supabase) | Banco: tabelas, regras de acesso por setor e como cadastrar pessoas |

![Telas do app](docs/telas.png)

**Ver sem servidor (modo demonstração):** `EXPO_PUBLIC_DEMO=1 npx expo start` mostra as telas reais com clientes fictícios, sem login de verdade.

## Como a separação por setor é garantida

- **No banco (RLS):** o app só consegue ler atendimentos dos setores da pessoa logada. Pessoa desativada não vê nada. O app não grava nada direto no banco.
- **No backend:** a notificação vai só para os celulares das pessoas ativas do setor. "Assumir", "Concluir" e "Devolver" conferem o setor e quem assumiu. Só uma pessoa consegue assumir cada cliente.
- **Na notificação:** só o setor e o assunto (ex.: "Novo cliente em Locação · 2ª via ou dúvida de boleto"). Nome, telefone e resumo só aparecem dentro do app, depois do login.

## Backend (Kotlin)

Rotas:

| Rota | Quem chama | O que faz |
|---|---|---|
| `GET /saude` | qualquer um | Está no ar? |
| `POST /eventos/pedido` | n8n (cabeçalho `X-App-Token`) | Cria o atendimento no setor certo e notifica o setor (uma vez por pedido) |
| `GET /eu` | app | Nome e setores de quem está logado |
| `POST /dispositivos`, `DELETE /dispositivos` | app | Liga/desliga as notificações deste celular |
| `POST /atendimentos/{id}/assumir` · `/concluir` · `/devolver` | app | Muda o status (e atualiza a aba Pedidos do portal) |

Rodar e testar:

```bash
cd backend
gradle test installDist
cp .env.example .env   # preencha
set -a; . ./.env; set +a; build/install/essense-equipe-backend/bin/essense-equipe-backend
```

Publicar: qualquer serviço que rode Docker (`backend/Dockerfile`). Recomendado: **Google Cloud Run** (tem cota grátis e não "dorme" de forma que perca avisos: cada chamada do n8n acorda o serviço). Configure as variáveis do `.env.example` no serviço, nunca no código.

## App (React Native / Expo)

```bash
cd mobile
npm install
cp .env.example .env   # EXPO_PUBLIC_API_URL = endereço do backend
npx expo start
```

Notificações precisam de um **development build** (o Expo Go não recebe push no Android):

1. Conta grátis em expo.dev, depois `npx eas-cli@latest init` (grava o projectId).
2. Android: crie um projeto no Firebase e envie a chave do FCM V1 em `npx eas-cli@latest credentials`.
3. iPhone: conta Apple Developer (US$ 99/ano); o `eas build` cria a chave de push.
4. `npx eas-cli@latest build --profile development --platform all`, instale nos celulares.
5. Para a equipe: `eas build` de produção, distribuído pelo TestFlight (iPhone) e teste interno da Play Store (Android).

## Cadastrar a equipe

Veja [`supabase/cadastrar-pessoa.sql`](supabase/cadastrar-pessoa.sql). Uma pessoa pode estar em mais de um setor. Para tirar alguém, marque `ativo = false`: para de ver e de receber na hora.

## Segurança

- Nunca suba `.env`, chaves do Firebase/Apple ou a chave secreta do Supabase.
- A chave *publishable* do Supabase fica no app de propósito: quem protege os dados são as regras do banco.
- **Este repositório deve ser privado** (o código lida com dados de clientes).
