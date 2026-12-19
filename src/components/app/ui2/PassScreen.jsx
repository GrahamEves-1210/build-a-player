import { AppPassWeb } from '../AppPass'
import './pass2.css'

// The app's Builder Pass is the website's (owner 12-19: "the app ui style diverges from the website"). The app keeps
// only what is its own, in pass2.css.
export default function PassScreen(props) {
  return <AppPassWeb {...props} />
}
