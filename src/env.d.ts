/// <reference types="astro/client" />

import type { getServices } from './lib/server/services';

declare global {
	namespace App {
		interface Locals {
			services: ReturnType<typeof getServices>;
			locale?: string;
			/** Cloudflare execution context (Cloudflare adapter) */
			cfContext?: ExecutionContext;
		}
	}
}

export {};

// Augment when Cloudflare Worker types are generated (`cf workers types`)
interface Env {
	[key: string]: unknown;
}

declare module 'cloudflare:workers' {
	export const env: Env;
}
