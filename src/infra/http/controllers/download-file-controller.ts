import { constants } from 'node:fs';
import { join, resolve } from 'node:path';
import { lstat, open } from 'node:fs/promises';
import type { FastifyReply, FastifyRequest } from 'fastify';

import { ResourceNotFoundError } from '@/core/errors/resource-not-found-error';

const downloadsDirectory = resolve('downloads');
const openFlags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
const unavailableFileCodes = new Set(['ENOENT', 'ENOTDIR', 'ELOOP', 'ENAMETOOLONG']);

function attachmentHeader(filename: string) {
	const asciiFilename = filename.replace(/[^ -~]|%/g, '_');
	const encodedFilename = encodeURIComponent(filename).replace(/['()*]/g, (character) => {
		return `%${character.charCodeAt(0).toString(16).toUpperCase()}`;
	});
	return `attachment; filename="${asciiFilename}"; filename*=UTF-8''${encodedFilename}`;
}

async function openDownload(filename: string) {
	const filePath = join(downloadsDirectory, filename);

	try {
		// lstat checks the directory entry itself, so links and directories are excluded.
		if (!(await lstat(filePath)).isFile()) {
			throw new ResourceNotFoundError('File not found');
		}

		return await open(filePath, openFlags);
	} catch (error) {
		const { code } = error as NodeJS.ErrnoException;

		if (code && unavailableFileCodes.has(code)) {
			throw new ResourceNotFoundError('File not found');
		}

		throw error;
	}
}

export async function downloadFileController(
	request: FastifyRequest<{ Params: { filename: string } }>,
	reply: FastifyReply
) {
	const { filename } = request.params;
	const file = await openDownload(filename);

	try {
		const stats = await file.stat();

		if (!stats.isFile()) {
			throw new ResourceNotFoundError('File not found');
		}

		reply.type('application/octet-stream');
		reply.header('Content-Disposition', attachmentHeader(filename));
		reply.header('Content-Length', stats.size);

		if (request.method === 'HEAD' || stats.size === 0) {
			await file.close();
			return reply.send();
		}

		return reply.send(file.createReadStream({ end: stats.size - 1 }));
	} catch (error) {
		await file.close();
		throw error;
	}
}
