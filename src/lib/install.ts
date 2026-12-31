// A first deployment can serve the verified build while npm publication is pending.
export const cli =
  process.env.MKT2_INSTALL_FROM_ARCHIVE === '1'
    ? 'npx https://mkt2.marcebollin.com/mkt2.tgz'
    : 'npx mkt2@latest'
export function instruction(action: string) {
  return `Run ${cli} ${action} and follow the instructions`
}
