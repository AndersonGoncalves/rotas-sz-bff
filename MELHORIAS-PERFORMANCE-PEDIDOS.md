# Melhorias de Performance e Escalabilidade — Rota `GET /pedido`

> Documento de referência para antes de disponibilizar `GET /pedido` a um novo consumidor (além do app Flutter atual). Reúne os riscos identificados no código hoje e as 4 melhorias recomendadas, em ordem de prioridade.

---

## Sumário

- [Contexto](#contexto)
- [Riscos identificados](#riscos-identificados)
- [1. Paginação obrigatória](#1-paginação-obrigatória)
- [2. Índice para consultas sem `tecnico`](#2-índice-para-consultas-sem-tecnico)
- [3. API key + rate limit (throttle)](#3-api-key--rate-limit-throttle)
- [4. Separar MongoDB da instância da API](#4-separar-mongodb-da-instância-da-api)
- [Resumo de prioridades](#resumo-de-prioridades)

---

## Contexto

A rota `GET /pedido` (`src/features/pedidos/presentation/pedidos.controller.ts:14-27`) é hoje consumida apenas pelo app Flutter, com padrão de acesso previsível (um técnico por vez, período curto). Se ela for exposta para outro app/cliente, o padrão de acesso deixa de ser controlado — e o código atual não tem nenhuma barreira para conter isso.

**Infra atual** (via `docker-compose.yml`, `README.md`, `doc/deploy/deploy-manual.md`):

- Instância EC2 única, sem load balancer nem auto-scaling.
- API (Node/restify) e MongoDB rodando **no mesmo host**.
- PM2 em modo *fork* (`pm2 start dist/main.js`, sem `-i`) — processo Node único, single event loop.
- Sem autenticação em nenhuma rota do BFF (não é específico de `/pedido` — é ausência global, ver `src/shared/http/server.ts`).

Isso significa que uma query pesada em `/pedido` não degrada só essa rota: **trava o event loop do processo inteiro**, afetando visitas, funcionários, checklists, etc., ao mesmo tempo.

---

## Riscos identificados

| # | Risco | Evidência no código |
|---|---|---|
| 1 | Sem paginação — uma chamada sem filtros retorna a coleção inteira de uma vez | `pedido.mongoose.repository.ts:85` — `PedidoModel.find(query).sort(...)` sem `.limit()`/`.skip()` |
| 2 | Índice só ajuda quando `tecnico` é informado | `pedido.mongoose.model.ts:84` — índice composto `{ codigoTecnico: 1, importado: 1, dataRomaneio: -1 }`, mas `tecnico` é opcional no controller |
| 3 | Sem rate limit nem autenticação em toda a API | `server.ts:1-43` — nenhum `restify.plugins.throttle()`, nenhuma verificação de auth |
| 4 | API e MongoDB competem pelo mesmo host, processo Node único | `docker-compose.yml`, `mongoose.connection.ts`, deploy via PM2 sem cluster mode |

---

## 1. Paginação obrigatória

**Prioridade: alta · Esforço: baixo**

### Problema

`findAll` (`src/features/pedidos/infra/repositories/pedido.mongoose.repository.ts:54-87`) não tem `.limit()`/`.skip()`. Cada documento carrega subdocumentos pesados (`produtos`, `servicos`, `tiposPagamento`, `fotos`, `assinatura`). Sem filtros, ou com um filtro amplo, o retorno pode ser todo o histórico de pedidos já gravado — memória do processo Node cresce sem controle, degradando ou derrubando o único processo do BFF.

### Solução proposta

Adicionar `page`/`pageSize` (com teto máximo) no controller e repassar para o repository.

**`pedidos.controller.ts`** — adicionar leitura dos parâmetros:

```typescript
application.get('/pedido', async (req, res, next) => {
  try {
    const month = req.query.month ? parseInt(req.query.month as string) : undefined;
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;
    const day = req.query.day ? parseInt(req.query.day as string) : undefined;
    const codigoTecnico = req.query.tecnico as string | undefined;
    const importado =
      req.query.importado !== undefined ? req.query.importado === 'true' : undefined;

    const MAX_PAGE_SIZE = 200;
    const page = req.query.page ? Math.max(1, parseInt(req.query.page as string)) : 1;
    const pageSize = req.query.pageSize
      ? Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(req.query.pageSize as string)))
      : 50;

    res.json(
      await this.repo.findAll(month, year, day, codigoTecnico, importado, page, pageSize),
    );
    return next();
  } catch (e) {
    return next(e);
  }
});
```

**`pedido.mongoose.repository.ts`** — aplicar `.skip()`/`.limit()`:

```typescript
async findAll(
  month?: number,
  year?: number,
  day?: number,
  codigoTecnico?: string,
  importado?: boolean,
  page = 1,
  pageSize = 50,
): Promise<IPedido[]> {
  const query: any = {};
  // ... (montagem do query permanece igual)

  const docs = await PedidoModel.find(query)
    .sort({ dataRomaneio: -1 })
    .skip((page - 1) * pageSize)
    .limit(pageSize);

  return docs.map((d) => this.toEntity(d));
}
```

> Avaliar se a resposta deve incluir metadados (`total`, `page`, `pageSize`) — nesse caso é necessário um `PedidoModel.countDocuments(query)` em paralelo (`Promise.all`).

### Impacto

Corta o pior caso (payload sem teto) sem quebrar o comportamento atual do app Flutter, desde que `pageSize` padrão comporte os volumes já usados hoje (validar com um `pageSize` generoso, ex. 50–100, antes de restringir mais).

---

## 2. Índice para consultas sem `tecnico`

**Prioridade: média-alta · Esforço: baixo**

### Problema

O único índice existente é `{ codigoTecnico: 1, importado: 1, dataRomaneio: -1 }` (`pedido.mongoose.model.ts:84`). Ele só é eficiente como *seek* quando `codigoTecnico` é informado (prefixo de igualdade do índice composto). Um novo consumidor que busque "todos os pedidos do mês" sem saber o `codigoTecnico` força uma varredura ampla, que piora conforme a coleção cresce.

### Solução proposta

Adicionar um índice complementar cobrindo o caso "filtro só por data":

```typescript
// src/features/pedidos/infra/models/pedido.mongoose.model.ts
pedidoSchema.index({ codigoTecnico: 1, importado: 1, dataRomaneio: -1 });
pedidoSchema.index({ dataRomaneio: -1 }); // suporta consultas sem `tecnico`
```

E, no controller/repository, considerar **exigir** um range de data (`month`+`year` no mínimo) quando `tecnico` não é informado, para evitar consultas sem nenhum filtro:

```typescript
// pedidos.controller.ts, antes de chamar o repo
if (!codigoTecnico && (month === undefined || year === undefined)) {
  return next(new BadRequestError('Informe "tecnico" ou "month"+"year" para listar pedidos'));
}
```

> Criar índice em produção: `db.pedido.createIndex({ dataRomaneio: -1 })` via `mongosh` (ver `doc/comandos-mongodb.md` e `doc/mongodb-indices.md` para o padrão já usado no projeto). Em coleções grandes, considerar `{ background: true }` para não bloquear escritas durante a criação.

### Impacto

Reduz o custo de consultas amplas por data, e a validação no controller elimina o pior caso (nenhum filtro) antes mesmo de chegar ao banco.

---

## 3. API key + rate limit (throttle)

**Prioridade: alta antes de liberar a um novo consumidor · Esforço: baixo-médio**

### Problema

`server.ts:1-43` não registra nenhum middleware de autenticação nem de limitação de taxa. Hoje isso não é um problema porque o único consumidor é o app Flutter, com padrão de tráfego conhecido. Abrir a rota para outro app remove esse controle implícito — nada impede rajadas de requisições concorrentes (uso legítimo intenso, bug de retry/polling, ou uso indevido).

### Solução proposta

**a) Throttle nativo do restify**, aplicado globalmente ou só na rota `/pedido`:

```typescript
// src/shared/http/server.ts
this.application.use(
  restify.plugins.throttle({
    burst: 20,
    rate: 10, // requisições/segundo por IP
    ip: true,
    overrides: {
      // ex.: liberar mais para o IP do app Flutter, se for fixo
    },
  }),
);
```

**b) API key simples por header**, para diferenciar consumidores e permitir revogar acesso sem redeploy:

```typescript
// src/shared/http/api-key.middleware.ts
import * as restify from 'restify';
import { UnauthorizedError } from 'restify-errors';

const VALID_KEYS = (process.env.API_KEYS ?? '').split(',').filter(Boolean);

export const requireApiKey = (req: restify.Request, res: restify.Response, next: restify.Next) => {
  const key = req.header('x-api-key');
  if (!key || !VALID_KEYS.includes(key)) {
    return next(new UnauthorizedError('API key inválida ou ausente'));
  }
  return next();
};
```

```typescript
// server.ts — aplicar antes das rotas que devem ser protegidas
this.application.use(requireApiKey);
```

```env
# .env
API_KEYS=chave-app-flutter,chave-novo-app
```

> Começar só pelo throttle já reduz o risco mais urgente (rajadas). API key é o passo natural seguinte quando o segundo consumidor for de fato definido, para poder identificar/revogar por cliente.

### Impacto

Cria a primeira barreira de contenção da API — hoje inexistente — sem exigir infraestrutura nova (nenhuma dependência externa, só restify + variável de ambiente).

---

## 4. Separar MongoDB da instância da API

**Prioridade: média · Esforço: médio (mudança de infra)**

### Problema

`docker-compose.yml` e o deploy manual (`doc/deploy/deploy-manual.md`) mostram API e MongoDB no mesmo host EC2, com PM2 em modo fork (processo único, sem cluster). Uma query pesada consome CPU/I/O que o próprio MongoDB também precisa — a degradação se propaga nas duas direções, e não há isolamento de recursos entre os dois.

### Solução proposta

- Migrar o MongoDB para uma instância dedicada, ou usar um serviço gerenciado (ex. MongoDB Atlas), mantendo a API na instância atual.
- Ajustar apenas `DB_URL` no `.env` — a aplicação já lê a URL de conexão via `environment.db.url` (`src/shared/config/environment.ts`), então a mudança é só de infraestrutura, sem alteração de código.
- Opcional, de menor esforço e complementar: configurar `maxPoolSize` explícito na conexão (hoje usa o default do driver) para deixar o limite de conexões concorrentes intencional em vez de implícito:

```typescript
// src/shared/database/mongoose.connection.ts
mongoose.connect(environment.db.url, { maxPoolSize: 20 });
```

### Impacto

É a mudança de maior esforço (envolve infraestrutura, não só código), por isso fica em último — mas é a que dá folga real para absorver picos de um segundo consumidor sem afetar o app Flutter existente. Vale priorizar antes de um aumento de tráfego relevante, não necessariamente antes do primeiro teste com o novo consumidor.

---

## Resumo de prioridades

| # | Item | Prioridade | Esforço | Bloqueia liberar a rota? |
|---|---|---|---|---|
| 1 | Paginação obrigatória | Alta | Baixo | Sim — fix de maior impacto |
| 3 | API key + throttle | Alta | Baixo-médio | Sim — primeira barreira de contenção |
| 2 | Índice sem `tecnico` + exigir filtro de data | Média-alta | Baixo | Recomendado, mitiga degradação gradual |
| 4 | Separar MongoDB da instância da API | Média | Médio (infra) | Não bloqueia o primeiro teste; priorizar antes de aumento real de tráfego |

Recomendação de ordem de implementação: **1 → 3 → 2 → 4**.
