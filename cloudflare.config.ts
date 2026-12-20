import { defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'pesquisarr',
		compatibilityDate: '2026-09-23',
		compatibilityFlags: ['nodejs_compat'],
		workersDev: true
	}
});
