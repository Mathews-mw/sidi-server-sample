import z from 'zod';
import { createHttpErrorSchemaFactory } from './http-error-factory';

export const notFoundErrors = createHttpErrorSchemaFactory({
	status: 404,
	codes: ['RESOURCE_NOT_FOUND_ERROR', 'USER_NOT_FOUND'],
	defaultCode: 'RESOURCE_NOT_FOUND_ERROR',
});

type Code = z.infer<typeof notFoundErrors.codeSchema>;

export class ResourceNotFoundError extends Error {
	readonly code: Code;

	constructor(message?: string, code?: Code) {
		super(message ?? 'Resource not found');
		this.code = code ?? 'RESOURCE_NOT_FOUND_ERROR';
		this.name = 'ResourceNotFoundError';

		Object.setPrototypeOf(this, ResourceNotFoundError.prototype);
	}
}
