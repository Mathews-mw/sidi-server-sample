import { FastifyInstance } from 'fastify';
import { healthCheckApi } from './health-check-api';
import { filesApi } from './files-api';

export async function routes(app: FastifyInstance) {
	app.register(healthCheckApi, { prefix: '/' });
	app.register(filesApi, { prefix: '/files' });
}
