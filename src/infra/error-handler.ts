import z from 'zod';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import type { FastifyReply, FastifyRequest, RawServerBase, RouteGenericInterface } from 'fastify';

import { ForbiddenError } from '@/core/errors/forbidden-error';
import { BadRequestError } from '@/core/errors/bad-request-errors';
import { UnauthorizedError } from '@/core/errors/unauthorized-error';
import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error';

export async function errorHandler<Server extends RawServerBase>(
	error: unknown,
	_request: FastifyRequest<RouteGenericInterface, Server>,
	reply: FastifyReply<RouteGenericInterface, Server>
) {
	if (error instanceof z.ZodError) {
		return reply.status(400).send({
			status: 400,
			code: 'VALIDATION_ERROR',
			message: 'Validation error',
			errors: z.treeifyError(error),
		});
	}

	if (hasZodFastifySchemaValidationErrors(error)) {
		console.log(`hasZodFastifySchemaValidationErrors: `, error.validation);
		const errorsPayload = error.validation.map((err) => {
			return {
				instancePath: err.instancePath,
				message: err.message,
				params: err.params,
			};
		});

		return reply.status(400).send({
			status: 400,
			code: 'VALIDATION_ERROR',
			message: 'Validation Error',
			errors: errorsPayload,
		});
	}

	if (error instanceof BadRequestError) {
		return reply.status(400).send({
			status: 400,
			code: error.code,
			message: error.message,
		});
	}

	if (error instanceof UnauthorizedError) {
		return reply.status(401).send({
			status: 401,
			code: error.code,
			message: error.message,
		});
	}

	if (error instanceof ForbiddenError) {
		return reply.status(403).send({
			status: 403,
			code: error.code,
			message: error.message,
		});
	}

	if (error instanceof ResourceNotFoundError) {
		return reply.status(404).send({
			status: 404,
			code: error.code,
			message: error.message,
		});
	}

	console.error('Unexpected error: ', error);

	return reply.status(500).send({ message: 'Internal server error' });
}
