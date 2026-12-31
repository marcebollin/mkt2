// The archive remains available if package installation is unavailable.
export const cli =
  process.env.MKT2_USE_NPM === '0'
    ? 'npx https://github.com/marcebollin/mkt2/releases/latest/download/mkt2.tgz'
    : 'npx @marcebollin/mkt2@latest'
export function instruction(action: string) {
  return `Run ${cli} ${action} and follow the instructions`
}
