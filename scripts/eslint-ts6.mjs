// typescript-eslint does not support TypeScript 7 yet, so ESLint runs against
// a second, TypeScript 6 installation. The app itself keeps using TypeScript 7.
import { registerHooks } from 'node:module';

const legacyTrees = [
	'/node_modules/@typescript-eslint/',
	'/node_modules/typescript-eslint/',
	'/node_modules/ts-api-utils/'
];

registerHooks({
	resolve(specifier, context, nextResolve) {
		const parentURL = context.parentURL;
		const fromLegacyTool = parentURL && legacyTrees.some((tree) => parentURL.includes(tree));
		if (fromLegacyTool && (specifier === 'typescript' || specifier.startsWith('typescript/'))) {
			return nextResolve(specifier.replace(/^typescript/, 'typescript6'), context);
		}
		return nextResolve(specifier, context);
	}
});
