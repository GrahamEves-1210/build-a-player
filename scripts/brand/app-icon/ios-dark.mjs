// The iPhone's dark-mode app icon (iOS 18+). @capacitor/assets only makes the one light 1024 icon and rewrites the
// AppIcon set's Contents.json to list just that, so this runs right after it (`npm run assets:app`, which Codemagic
// runs on every build): it copies assets/icon-dark.png (made by gen.mjs) into the set and lists it as the dark
// appearance. Without a tinted entry iOS makes the tinted icon itself from the light one.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..') + '/'
const SET = ROOT + 'ios/App/App/Assets.xcassets/AppIcon.appiconset/', SRC = ROOT + 'assets/icon-dark.png', NAME = 'AppIcon-dark-512@2x.png'
if (!fs.existsSync(SET + 'Contents.json')) { console.log('ios-dark: no iOS AppIcon set here, skipped'); process.exit(0) }
if (!fs.existsSync(SRC)) { console.error('ios-dark: assets/icon-dark.png is missing (node scripts/brand/app-icon/gen.mjs makes it)'); process.exit(1) }
fs.copyFileSync(SRC, SET + NAME)
const j = JSON.parse(fs.readFileSync(SET + 'Contents.json', 'utf8'))
const isDark = i => (i.appearances || []).some(a => a.appearance === 'luminosity' && a.value === 'dark')
j.images = j.images.filter(i => !isDark(i))
j.images.push({ appearances: [{ appearance: 'luminosity', value: 'dark' }], filename: NAME, idiom: 'universal', platform: 'ios', size: '1024x1024' })
fs.writeFileSync(SET + 'Contents.json', JSON.stringify(j, null, 2))
console.log('ios-dark: added', NAME, 'as the dark appearance')
