import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'

const characters = ['luffy', 'alvida-v3', 'koby']
const ships = ['Lady-Mary', 'Miss-Love-Duck']

for (const app of ['', 'v2']) {
  const out = join('dist', app)
  const html = await readFile(join(out, 'index.html'), 'utf8')
  const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(m => m[1])
  assert(assets.some(file => file.endsWith('.js')), 'Script absent dans ' + out)
  for (const file of assets) {
    assert(file.startsWith('./assets/'), 'Chemin public inattendu dans ' + out + ' → ' + file)
    assert((await readFile(join(out, file))).length > 0, 'Fichier vide dans ' + out)
  }
  for (const name of app ? [...characters, ...ships] : characters) {
    const model = join('models', name + '.glb')
    const source = await readFile(join(app, 'public', model))
    assert(source.equals(await readFile(join(out, model))), 'Modèle incorrect dans ' + out + '/' + model)
  }
  console.log(out + '/index.html et ses ressources sont prêts.')
}
