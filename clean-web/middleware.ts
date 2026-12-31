// Retain the existing rate limit, normal session refresh and access checks.
export {middleware} from '../src/middleware';
export const config = {matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|custom-sw.js).*)"]};
