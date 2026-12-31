const landing = document.querySelector('[data-landing]')

if (new URLSearchParams(window.location.search).get('capture') === 'final') {
  landing?.classList.add('landing--capture')
}

const actionButtons = document.querySelectorAll('[data-action]')
const actionLabel = document.querySelector('[data-command-action]')
const copyButton = document.querySelector('[data-copy-button]')

actionButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const action = button.dataset.action ?? 'init'
    actionButtons.forEach((option) => {
      option.setAttribute('aria-pressed', String(option === button))
    })

    if (actionLabel) {
      actionLabel.textContent = action
      actionLabel.classList.remove('command-action--changing')
      void actionLabel.offsetWidth
      actionLabel.classList.add('command-action--changing')
    }

    if (copyButton) {
      copyButton.dataset.copyText = `Run ${landing.dataset.cli} ${action} and follow the instructions`
      copyButton.classList.remove('command-button--confirmed')
    }
  })
})

const motion = document.querySelector('[data-motion]')
const preference = matchMedia('(prefers-reduced-motion: reduce)')
function setMotion() {
  motion.hidden = preference.matches || landing.classList.contains('landing--capture')
  const paused = preference.matches || motion.getAttribute('aria-pressed') === 'true'
  landing.classList.toggle('landing--paused', paused)
  document.dispatchEvent(new CustomEvent('mkt2-motion'))
}
motion.addEventListener('click', () => {
  const paused = motion.getAttribute('aria-pressed') !== 'true'
  motion.setAttribute('aria-pressed', String(paused))
  motion.setAttribute('aria-label', paused ? 'Resume animation' : 'Pause animation')
  setMotion()
})
preference.addEventListener('change', setMotion)
setMotion()
