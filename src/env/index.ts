import z from 'zod';
import process from 'node:process';

export const envSchema = z.object({
	NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
	PORT: z.coerce.number().default(3937),
	HOST: z.string().default('0.0.0.0'),
	SERVER_PROTOCOL: z.enum(['http', 'https1', 'https2', 'https-auto']).default('http'),
	TLS_CERT_PATH: z.string().trim().min(1).default('certs/localhost.pem'),
	TLS_KEY_PATH: z.string().trim().min(1).default('certs/localhost-key.pem'),
});

const parsedEnv = envSchema.safeParse(process.env);

if (parsedEnv.success === false) {
	console.log('❌ Invalid environment variables:', parsedEnv.error.format());

	throw new Error('Invalid environment variables');
}

export const env = parsedEnv.data;
