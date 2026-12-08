import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

import { notFoundErrors } from '@/core/errors/resource-not-found-error';
import { downloadFileController } from '../controllers/download-file-controller';

const invalidFilenameCharacters = /[\\/:*?"<>|\p{Cc}]/u;
const windowsDeviceName = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³]) *(?:\.|$)/i;

const filenameSchema = z
	.string()
	.min(1)
	.max(255)
	.refine(
		(filename) =>
			!filename.startsWith('.') &&
			!/[ .]$/.test(filename) &&
			!invalidFilenameCharacters.test(filename) &&
			!windowsDeviceName.test(filename),
		{ message: 'Expected a valid filename without a directory path' }
	);

export async function filesApi(app: FastifyInstance) {
	app.withTypeProvider<ZodTypeProvider>().route({
		method: ['GET', 'HEAD'],
		url: '/:filename/download',
		schema: {
			tags: ['Files'],
			summary: 'Download a file',
			params: z.object({ filename: filenameSchema }),
			response: {
				200: {
					content: {
						'application/octet-stream': { schema: z.string().meta({ format: 'binary' }) },
					},
				},
				404: notFoundErrors.getErrorSchema(),
			},
		},
		handler: downloadFileController,
	});
}
