// Prints every phrase the app can say, as JSON. Input for make-voice.py.
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, ws: false }, appType: 'custom' });
const { spokenPhrases } = await server.ssrLoadModule('/src/game/spoken.ts');
console.log(JSON.stringify(spokenPhrases()));
await server.close();
