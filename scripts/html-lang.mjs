import fs from 'node:fs'
import path from 'node:path'

/**
 * Après `next build` : la bonne langue dans le HTML des pages françaises.
 *
 * Le site n'a qu'un gabarit racine (`<html lang="en">`) et DocLang/useLang ne
 * corrigent la langue que dans le navigateur. Google, lui, lit le fichier.
 */
const OUT = 'out'
// Pages hors de /fr/ dont le contenu écrit au build est en français.
const FRENCH = ['adafri.html', 'careers.html', 'radar.html', 'publicite-paris-sportifs.html']

const inFr = fs
  .readdirSync(path.join(OUT, 'fr'), { recursive: true })
  .filter((f) => f.endsWith('.html'))
  .map((f) => path.join('fr', f))

for (const file of [...FRENCH, ...inFr]) {
  const target = path.join(OUT, file)
  const html = fs.readFileSync(target, 'utf8')
  if (!html.includes('<html lang="en"')) throw new Error(`${file} : <html lang="en"> introuvable, le gabarit racine a changé`)
  fs.writeFileSync(target, html.replace('<html lang="en"', '<html lang="fr"'))
}
console.log(`lang="fr" posé sur ${FRENCH.length + inFr.length} pages`)
