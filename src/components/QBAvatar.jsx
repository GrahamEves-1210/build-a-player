import { useState } from 'react'
import { photoOr } from '../lib/noPhoto'

function Img({ src, className, style }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <img
      className={className}
      style={style}
      src={src}
      alt=""
      onError={() => setFailed(true)}
    />
  )
}

// who: the man pictured (his team and number), for the app's jersey where he has no photo (lib/noPhoto.js);
// league: whose jersey, read off logoDir when not given
export default function QBAvatar({ photo: photo0, team, color, size = 48, logoDir = '/logos/', faceCenter, who = null, league = null }) {
  const photo = who ? photoOr(photo0, who.team ? who : { ...who, team }, league ?? (/\/(nba|cbb|cfb)\//.exec(logoDir)?.[1] ?? 'nfl')) : photo0
  const photoStyle = faceCenter ? { objectPosition: `${faceCenter[0]}% ${faceCenter[1]}%` } : undefined
  return (
    <div className="qb-avatar" style={{ width: size, height: size, boxShadow: color ? `0 0 0 2px ${color}` : undefined }}>
      {team && (
        <Img key={team} className="qb-avatar-logo" src={`${logoDir}${team}.png`} />
      )}
      {photo && (
        <Img key={photo} className="qb-avatar-photo" src={photo} style={photoStyle} />
      )}
    </div>
  )
}
