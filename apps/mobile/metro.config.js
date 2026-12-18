const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Monorepo support: watch the whole workspace and resolve hoisted modules.
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// Allow the .js extension-mapped ESM specifiers used across the monorepo
// (e.g. `import { x } from './enums.js'` inside @medaster/shared-types resolves to
// `enums.ts`). Metro's default resolver does not map .js -> .ts on its own.
const upstreamResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = upstreamResolve || ((ctx, name, plat) => ctx.resolveRequest(ctx, name, plat));
  if (moduleName.endsWith('.js') && !moduleName.startsWith('node:')) {
    const withoutExtension = moduleName.replace(/\.js$/, '');
    try {
      return resolve(context, withoutExtension, platform);
    } catch {
      // fall through to the original request below
    }
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
