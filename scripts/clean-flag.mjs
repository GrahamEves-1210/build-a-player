// The clean build (IP-safe: jerseys and team tags for photos and logos, no league marks or team nicknames in the
// copy) is on for EVERY build since 11-30 (owner: the website goes clean too), so main, app and app-clean ship the
// same thing. It's off only when turned off by hand at build time:
//   VITE_CLEAN=0                 any build (npm run build, npm run build:app, vite), for a look at the old site
// vite.config.js turns it into __CLEAN__ (lib/platform.js: CLEAN), and scripts/clean-dist.mjs cleans the built HTML,
// drops the logo files and fails the build on a leak (scripts/clean-audit.mjs).
export const isClean = (env = process.env) => !(env.VITE_CLEAN === '0' || env.VITE_CLEAN === 'false')
