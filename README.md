# @wooksjs/express-adapter

<p align="center">
<img src="./docs/wooksjs-express.png" height="156px"><br>
<a  href="https://github.com/wooksjs/express-adapter/blob/main/LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" />
</a>
</p>

Use [Wooks](https://wooks.moost.org) route handlers and composables in an existing [Express](https://expressjs.com) app. Requests without a Wooks route go on to Express.

## Install

```bash
npm install @wooksjs/express-adapter @wooksjs/event-core @wooksjs/event-http wooks express
```

## Quick start

```ts
import express from 'express'
import { WooksExpress } from '@wooksjs/express-adapter'
import { HttpError, useRequest, useRouteParams } from '@wooksjs/event-http'

const app = express()
const wooks = new WooksExpress(app)

wooks.get('/hello/:name', () => {
    const { get } = useRouteParams()
    return { hello: get('name') }
})

wooks.post('/upload', async () => {
    const body = await useRequest().rawBody()
    return { received: body.length }
})

wooks.get('/protected', () => {
    throw new HttpError(403, 'Forbidden')
})

await wooks.listen(3000)
```

A handler takes no arguments: it reads the request through [composables](https://wooks.moost.org/webapp/composables/) and returns the response body.

## Next to Express routes

`WooksExpress` registers itself as Express middleware. A request with a Wooks route is answered by Wooks; any other goes on to the next Express middleware.

```ts
import cors from 'cors'
import express from 'express'
import { WooksExpress } from '@wooksjs/express-adapter'

const app = express()
app.use(cors()) // applies to Wooks routes too

const wooks = new WooksExpress(app)
wooks.get('/api/users', () => [{ id: 1, name: 'Alice' }])

// handled by Express
app.post('/legacy', express.json(), (req, res) => {
    res.json({ received: req.body })
})

await wooks.listen(3000)
```

Create `WooksExpress` **before** `app.use(express.json())`, or give the parser to single routes as above. A parser that runs first reads the body, and `useBody()` or `rawBody()` find nothing. The adapter logs a warning when that happens.

## Options

`new WooksExpress(app, options?, wooks?)`

`options` takes everything that [`createHttpApp()`](https://wooks.moost.org/webapp/) takes (`trustProxy`, `compression`, `requestLimits`, `defaultHeaders`, `transformErrorBody`, `onNotFound`, `logger`, …), and:

| Option     | Default | Meaning                                                                                                                                                        |
| ---------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `raise404` | `false` | Wooks answers 404 for a path it has no route for. Express routes registered after it are then never reached. `onNotFound` does the same with your own handler. |

`wooks` is a `Wooks` instance of your own. Without it all adapters in the process share one set of routes; pass `new Wooks()` when you create several apps, for example in tests.

## WebSockets

Create the WebSocket app before the server starts:

```ts
import { createWsApp } from '@wooksjs/event-ws'

const ws = createWsApp(wooks)
wooks.upgrade('/ws', () => ws.upgrade())
ws.onMessage('echo', '/', () => 'hello')

await wooks.listen(3000)
```

## Start and stop

```ts
await wooks.listen(3000)
await wooks.close()
```

The arguments are those of `app.listen()`. The promise resolves when the server listens and rejects when it cannot. You can call `app.listen()` yourself; then attach WebSockets with `server.on('upgrade', wooks.getUpgradeCb())` and stop the server yourself.

## Development

```bash
pnpm install
pnpm test
pnpm build
```

## License

[MIT](./LICENSE)
