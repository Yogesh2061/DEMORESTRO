import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Loads the project-root .env (see .env.example) before any other module reads process.env.
 * Imported first in index.ts: ES modules run in import order.
 */
const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.env');
if (existsSync(file)) process.loadEnvFile(file);
