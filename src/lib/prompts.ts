import init from '../../prompts/init.md?raw'
import update from '../../prompts/update.md?raw'
import remove from '../../prompts/remove.md?raw'
import contract from '../../prompts/contract.md?raw'
import pkg from '../../package.json'

function render(...parts: string[]) {
  return (
    parts
      .map((part) => part.trim())
      .join('\n\n')
      .replaceAll('{{version}}', pkg.version) + '\n'
  )
}
export const prompts = {
  init: render(init, contract),
  update: render(update, contract),
  remove: render(remove),
}
export function promptResponse(prompt: string) {
  return new Response(prompt, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
