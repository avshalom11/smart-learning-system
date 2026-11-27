// Vercel function: all /api/* requests are rewritten here (see vercel.json).
// The bundle is produced during the build by artifacts/api-server/build-vercel.mjs.
export { default } from "../artifacts/api-server/dist/vercel.mjs";
