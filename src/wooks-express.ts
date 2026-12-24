import type { TWooksHttpOptions } from '@wooksjs/event-http'
import { WooksHttp } from '@wooksjs/event-http'
import type { Application, NextFunction } from 'express'
import type { IncomingMessage, Server, ServerResponse } from 'http'
import type { Wooks, WooksAdapterBase } from 'wooks'

export interface TWooksExpressOptions extends TWooksHttpOptions {
    /**
     * When true, respond with 404 for unmatched Wooks routes
     * instead of passing to the next Express middleware.
     * @default false
     */
    raise404?: boolean
}

/**
 * Express adapter for Wooks.
 *
 * Uses Wooks routing and composables on top of an Express application.
 * Registers itself as Express middleware — requests matching Wooks routes
 * are handled by Wooks; unmatched requests fall through to Express.
 * Takes all options of `createHttpApp()`.
 *
 * @example
 * ```ts
 * import express from 'express'
 * import { WooksExpress } from '@wooksjs/express-adapter'
 * import { useRouteParams } from '@wooksjs/event-http'
 *
 * const app = express()
 * const wooks = new WooksExpress(app)
 *
 * wooks.get('/hello/:name', () => {
 *     const { get } = useRouteParams()
 *     return { hello: get('name') }
 * })
 *
 * wooks.listen(3000)
 * ```
 */
export class WooksExpress extends WooksHttp {
    private warned = false

    constructor(
        protected expressApp: Application,
        protected expressOpts: TWooksExpressOptions = {},
        wooks?: Wooks | WooksAdapterBase,
    ) {
        super(expressOpts, wooks)
        this.expressApp.use(this.getExpressMiddleware())
    }

    /**
     * Start the Express server and return a promise that resolves when listening.
     * WebSocket upgrades are wired when a WebSocket adapter was created before.
     */
    override listen(...args: unknown[]): Promise<void> {
        const server = (this.expressApp.listen as (...a: unknown[]) => Server)(...args)
        this.attachServer(server)
        if (this.hasUpgradeHandler()) {
            server.on('upgrade', this.getUpgradeCb())
        }
        return new Promise((resolve, reject) => {
            server.once('listening', () => resolve())
            server.once('error', reject)
        })
    }

    /**
     * Returns Express middleware that routes requests through Wooks.
     * Matched routes are handled by Wooks; unmatched requests call `next()`.
     */
    getExpressMiddleware() {
        const { raise404, onNotFound } = this.expressOpts
        const answerAll = raise404 || onNotFound ? this.getServerCb() : undefined

        return (req: IncomingMessage, res: ServerResponse, next: NextFunction): void => {
            if (req.readableEnded && !this.warned && 'body' in req) {
                this.warned = true
                this.logger.warn(
                    'A body parser of Express ran before Wooks, so the body composables of Wooks find ' +
                        'an empty body. Create WooksExpress before `app.use(express.json())`.',
                )
            }
            const handle = answerAll ?? this.getServerCb(() => next())
            handle(req, res)
        }
    }
}
