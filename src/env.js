import { existsSync } from 'node:fs';
import { join } from 'node:path';

const sazumi_file = join(import.meta.dirname, '../.env');
if (existsSync(sazumi_file)) process.loadEnvFile(sazumi_file);
