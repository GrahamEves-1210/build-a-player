import { AppShopWeb } from '../AppShop'
import './shop.css'

// The app's Shop is the website's Shop (owner 12-19: "the app ui style diverges from the website"). The app keeps
// only what is its own, in shop.css: the HUD and the dock in place of the close key and the site footer.
export default function ShopU2(props) {
  return <AppShopWeb {...props} />
}
