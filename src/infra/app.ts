import 'reflect-metadata';

import { readFileSync } from 'node:fs';
import rawBody from 'fastify-raw-body';
import fastifyCors from '@fastify/cors';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import fastify, { type FastifyInstance, type RawServerBase } from 'fastify';
import {
	jsonSchemaTransform,
	serializerCompiler,
	validatorCompiler,
	type ZodTypeProvider,
} from 'fastify-type-provider-zod';

import { env } from '@/env';
import { routes } from './http/routes';
import { errorHandler } from './error-handler';

function configureApp<Server extends RawServerBase>(instance: FastifyInstance<Server>) {
	const app = instance.withTypeProvider<ZodTypeProvider>();

	app.setSerializerCompiler(serializerCompiler);
	app.setValidatorCompiler(validatorCompiler);
	app.setErrorHandler(errorHandler);

	app.register(fastifySwagger, {
		openapi: {
			info: {
				title: 'Custom Server API',
				description: 'An API to test the custom server',
				version: `${process.env.npm_package_version}`,
			},
		},
		transform: jsonSchemaTransform,
	});

	app.register(rawBody, {
		field: 'rawBody',
		global: false,
		encoding: 'utf8',
		runFirst: true,
		routes: [],
		jsonContentTypes: [],
	});

	app.register(fastifySwaggerUi, { routePrefix: '/api/docs' });

	app.register(fastifyCors, {
		credentials: true,
		methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
		allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
	});

	// Debug only
	app.addHook('onRequest', (request, _reply, done) => {
		console.log(`[${request.protocol.toUpperCase()} HTTP/${request.raw.httpVersion}] ${request.method} ${request.url}`);
		done();
	});

	app.register(routes, { prefix: '/api' });
	return app;
}

function createApp() {
	const options = {
		trustProxy: true,
		routerOptions: { maxParamLength: 255 },
	};

	const protocol = env.SERVER_PROTOCOL;

	if (protocol === 'http') {
		return configureApp(fastify(options));
	}

	const tls = {
		key: readFileSync(env.TLS_KEY_PATH),
		cert: readFileSync(env.TLS_CERT_PATH),
	};

	if (protocol === 'https1') {
		return configureApp(fastify({ ...options, https: tls }));
	}

	return configureApp(
		fastify({
			...options,
			http2: true,
			https: { ...tls, allowHTTP1: protocol === 'https-auto' },
		})
	);
}

export const app = createApp();
