// Galleries are plain links marked data-lightbox="<group>"; without this they open the image.
const links = [...document.querySelectorAll('a[data-lightbox]')]

const dialog = document.createElement('dialog')
dialog.className = 'lightbox'
dialog.innerHTML = `
  <button type="button" data-close>Close</button>
  <img alt="" />
  <p>
    <button type="button" data-step="-1">Previous</button>
    <span></span>
    <button type="button" data-step="1">Next</button>
  </p>`
document.body.append(dialog)

const image = dialog.querySelector('img')
const caption = dialog.querySelector('span')
let group = []
let index = 0

function show(next) {
  index = (next + group.length) % group.length
  const { href, title } = group[index]
  image.classList.add('loading')
  image.src = href
  image.alt = title
  caption.textContent = [`${index + 1} / ${group.length}`, title].filter(Boolean).join(' · ')
}

for (const settled of ['load', 'error']) {
  image.addEventListener(settled, () => image.classList.remove('loading'))
}

for (const link of links) {
  link.addEventListener('click', (event) => {
    // Leave "open in a new tab" alone.
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    group = links.filter((other) => other.dataset.lightbox === link.dataset.lightbox)
    show(group.indexOf(link))
    dialog.showModal()
  })
}

dialog.addEventListener('click', ({ target }) => {
  if (target.dataset.step) show(index + Number(target.dataset.step))
  else if (target === image) show(index + 1)
  else if (target === dialog || 'close' in target.dataset) dialog.close()
})

dialog.addEventListener('keydown', ({ key }) => {
  if (key === 'ArrowLeft') show(index - 1)
  if (key === 'ArrowRight') show(index + 1)
})
