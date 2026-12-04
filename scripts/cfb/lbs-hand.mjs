// The College Football LB hand-check (scripts/cfb/build-lbs.mjs reads it). Every entry carries its reason.
//   grades: { 'TEAM|Name': { shift, traits, why } }  (shift moves the listed traits, or every trait but Size, by that
//           many steps, after the formula). Checked 2026-12-04 against the season's honors: the Butkus Award's 15
//           semifinalists (Oct. 28) and five finalists (Nov. 20: Rasheem Biles, Chris Cole, Sammy Omosigho, Mason Posa,
//           Ben Roberts) and the AP midseason All-America team (first team: Omosigho, Cole, Nicholas Rodriguez; second:
//           Biles, Tony Rojas, EJ Smith). The formula already had Biles, Roberts, Rojas and Cam Buffington at 98-99.
export const HAND = {
  grades: {
    'UCLA|Sammy Omosigho': { shift: 1, why: 'Butkus finalist and AP midseason first-team All-American; leads the country\'s linebackers in pressures (34) with 5 forced fumbles. The box score (LB2 by tackles behind Jalen Woods) undersells him' },
    'UGA|Chris Cole': { shift: 1, traits: ['tackling', 'playRecognition'], why: 'Butkus finalist and AP midseason first-team All-American; second among linebackers in pressures (29)' },
    'WIS|Mason Posa': { shift: 1, traits: ['tackling', 'playRecognition'], why: 'Butkus finalist, Wisconsin\'s first since Leo Chenal in 2021' },
    'MIZ|Nicholas Rodriguez': { shift: 1, traits: ['tackling', 'range'], why: 'AP midseason first-team All-American: 121 tackles' },
    'NEV|EJ Smith': { shift: 1, traits: ['tackling', 'range'], why: 'AP midseason All-American (with Biles and Rojas): 124 tackles, 7 passes defended' },
    'LTU|Alonzo Jackson Jr.': { shift: -1, why: 'no national honors found (a 2025 backup with two starts) and a Conference USA schedule; eased so he sits behind the Butkus finalists' },
    'OHIO|Michael Molnar': { shift: -1, why: 'preseason second-team All-MAC, no national honors found and a MAC schedule; eased behind the Butkus finalists' },
    'AUB|Elijah Melendez': { shift: -1, why: 'a sophomore with no Butkus semifinal or All-America notice found; eased behind the Butkus finalists' },
  },
  notes() {
    return Object.entries(this.grades).map(([k, g]) => `//   ${k.replace('|', ' ')}: ${g.shift > 0 ? '+' : ''}${g.shift} ${g.traits ? g.traits.join('/') : 'every trait but Size'}. ${g.why}`).join('\n')
  },
}
