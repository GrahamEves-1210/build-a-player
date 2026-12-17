// The brand goat standing (the tutorial's welcome figure: GoatSays.jsx, public/brand/goat/goat-gd*.webp), for the
// screens with nothing else to show: page not found and the crash screen (owner 12-17). Sized, so nothing moves when it lands.
const G = '/brand/goat/'
export default function GoatPose({ className = 'inf-goat' }) {
  return (
    <img className={className} src={`${G}goat-gd-384.webp`} srcSet={`${G}goat-gd-192.webp 192w, ${G}goat-gd-384.webp 384w, ${G}goat-gd.webp 765w`}
      sizes="168px" width="765" height="665" alt="" loading="lazy" decoding="async" draggable={false} />
  )
}
