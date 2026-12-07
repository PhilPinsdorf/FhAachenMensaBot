import { readFileSync } from 'fs';
import { join } from 'path';

// The release pipeline (semantic-release) writes the version into package.json
// before the Docker image is built. Local builds show "0.0.0-semantic-release".
export const version: string = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8')).version;
export const is_release: boolean = !version.startsWith('0.0.0');
