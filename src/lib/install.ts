// The hosted, checksummed archive on the About page is also usable offline.
export const cli = 'npx mkt2@latest'
export function instruction(action: string) {
  return `Run ${cli} ${action} and follow the instructions`
}
