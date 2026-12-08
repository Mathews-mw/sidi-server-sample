import z from 'zod';
import { createHttpErrorSchemaFactory } from './http-error-factory';

export const badRequestErrors = createHttpErrorSchemaFactory({
	status: 400,
	codes: ['BAD_REQUEST_ERROR'],
	defaultCode: 'BAD_REQUEST_ERROR',
});

type Code = z.infer<typeof badRequestErrors.codeSchema>;
export type Code400Identifiers = Code;

export class BadRequestError extends Error {
	readonly code: Code;

	constructor(message?: string, code?: Code) {
		super(message ?? 'Bad Request Error');
		this.code = code ?? 'BAD_REQUEST_ERROR';
		this.name = 'BadRequestError';

		Object.setPrototypeOf(this, BadRequestError.prototype);
	}
}
