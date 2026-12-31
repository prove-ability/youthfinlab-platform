// Replaced by the OpenNext adapter in trial/prepare.mjs. A plain next dev
// process must never fall back to a public URL or to a production classroom.
export function getCloudflareContext(): { env: unknown } {
  throw new Error("Local Next.js has no Finplay room binding");
}
