// The public release asset works without a registry account or a browser challenge.
export const cli =
  process.env.MKT2_USE_NPM === '1'
    ? 'npx mkt2@latest'
    : 'npx https://github.com/marcebollin/mkt2/releases/latest/download/mkt2.tgz'
export function instruction(action: string) {
  return `Run ${cli} ${action} and follow the instructions`
}
