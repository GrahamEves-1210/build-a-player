// What goes into the <head> of the website's pages, from the one description of the game (src/lib/siteCopy.js):
//  - fillIndexHead(html): index.html's __BAP_*__ tokens (title, description, Open Graph, X, the JSON-LD), filled in by
//    vite.config.js for the dev server and the build, and AI_REF_JS, the AI-assistant referral check
//  - AI_REF_JS also goes on the static ratings pages (scripts/seo-ratings.mjs)
import { SITE, SITE_NAME, SITE_TITLE, SITE_DESC, BUCKET_DESC, SOCIALS } from '../../src/lib/siteCopy.js'

export const escAttr = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const ldScript = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`

const publisher = { '@type': 'Organization', name: 'Playmaker Games LLC', url: SITE, sameAs: SOCIALS }
// Home's structured data: the site, and the game (no ratings or reviews: there are none to cite)
export const homeLd = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE}/#website`, name: SITE_NAME, alternateName: ['Build A Player', 'Build-A-Bucket'], url: `${SITE}/`, description: SITE_DESC, inLanguage: 'en', publisher },
    { '@type': ['VideoGame', 'WebApplication'], '@id': `${SITE}/#game`, name: SITE_NAME, alternateName: 'Build A Player', url: `${SITE}/`, description: SITE_DESC,
      genre: ['Sports', 'Simulation'], gamePlatform: 'Web browser', applicationCategory: 'GameApplication', operatingSystem: 'Any (web browser)',
      playMode: ['SinglePlayer', 'MultiPlayer'], inLanguage: 'en', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      publisher, sameAs: SOCIALS },
    { '@type': ['VideoGame', 'WebApplication'], name: 'Build-A-Bucket', alternateName: ['Build A Bucket', 'Build a Basketball Player', 'NBA Player Builder', 'NBA Player Creator'],
      url: `${SITE}/bucket`, description: BUCKET_DESC, genre: ['Sports', 'Basketball'], gamePlatform: 'Web browser', applicationCategory: 'GameApplication',
      operatingSystem: 'Any (web browser)', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher },
  ],
})

// Visits from AI assistants, to Google Analytics once a session: an 'ai_referral' event with ai_source (chatgpt,
// perplexity, claude, gemini, copilot, you) and the referring host. Runs after gtag is set up; never throws.
// In GA4: Reports > Engagement > Events > ai_referral (live: Reports > Realtime). To break it down by assistant,
// register ai_source (and ai_referrer) once as event-scoped custom dimensions (Admin > Data display > Custom
// definitions), then Explore > Free form: dimension ai_source, metric Event count. Counts start from the day it's added.
export const AI_REF_JS = `(function(){try{var K='bap_ai_ref';if(sessionStorage.getItem(K))return;var h='';try{h=document.referrer?new URL(document.referrer).hostname.toLowerCase():''}catch(e){}var u=(new URLSearchParams(location.search).get('utm_source')||'').toLowerCase();var M=[['chatgpt.com','chatgpt'],['chat.openai.com','chatgpt'],['perplexity.ai','perplexity'],['claude.ai','claude'],['gemini.google.com','gemini'],['bard.google.com','gemini'],['copilot.microsoft.com','copilot'],['you.com','you']];var s='',via='';for(var i=0;i<M.length&&!s;i++){var d=M[i][0];if(h===d||h.slice(-d.length-1)==='.'+d){s=M[i][1];via=h}else if(u===d||u.indexOf(d+'/')===0){s=M[i][1];via='utm:'+u}}if(!s&&/^(chatgpt|openai|perplexity|claude|gemini|copilot)\\b/.test(u)){s=u.split(/[^a-z]/)[0];if(s==='openai')s='chatgpt';via='utm:'+u}if(!s)return;sessionStorage.setItem(K,s);gtag('event','ai_referral',{ai_source:s,ai_referrer:via,landing_page:location.pathname})}catch(e){}})()`

export function fillIndexHead(html) {
  const T = escAttr(SITE_TITLE), D = escAttr(SITE_DESC)
  return html
    .replace(/__BAP_TITLE__/g, T)
    .replace(/__BAP_DESC__/g, D)
    .replace('<!--bap:ld-->', ldScript(homeLd()))
    .replace('<!--bap:ai-ref-->', `<script>${AI_REF_JS}</script>`)
}
