import { lazy, Suspense } from 'react'
import AppHome from './AppHome'
import { classicHome, useClassicHome } from '../../lib/homeLook'
import AdConsentPrompt from '../AdConsentPrompt'   // RELEVANT ADS, the one-time ask (website only, lib/adConsent.js)

// Home: today's (AppHome), or the classic one, the game's first Home (June 2026), when
// Settings → Classic Home is on (lib/homeLook.js). Same props for both. The classic
// one is its own chunk, so it costs nothing until someone turns it on.
const load = () => import('./AppHomeClassic')
const AppHomeClassic = lazy(load)
if (classicHome()) load()

export default function AppHomeSwitch(props) {
  const classic = useClassicHome()
  if (!classic) return <><AppHome {...props} /><AdConsentPrompt user={props.user} /></>
  return (
    <>
      <Suspense fallback={<div className={`ag-home ag-home--${props.sport ?? 'nfl'}`} />}>
        <AppHomeClassic {...props} />
      </Suspense>
      <AdConsentPrompt user={props.user} />
    </>
  )
}
