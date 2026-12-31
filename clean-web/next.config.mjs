// Independent app; do not inherit the existing application shell, service worker or analytics.
import { fileURLToPath } from 'node:url';
export default {outputFileTracingRoot:fileURLToPath(new URL('..',import.meta.url))};
