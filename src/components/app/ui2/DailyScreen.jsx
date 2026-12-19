import { AppDailyWeb } from '../AppDaily'
import './daily.css'

// The app's Daily is the website's Daily (owner 12-19: "the app ui style diverges from the website"). The app keeps
// only what is its own, in daily.css: the HUD and the dock in place of the close key and the site footer.
export default function DailyScreen(props) {
  return <AppDailyWeb {...props} />
}
