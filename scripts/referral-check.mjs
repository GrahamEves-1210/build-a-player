// Runs supabase/referrals.sql in a throwaway Postgres (PGlite, in memory; nothing touches the live DB) and plays
// the invite rules through it: tying a new account, no self-invite, old accounts never tied, one referrer, the
// device rule, paid only after a season, never paid twice, the referrer's cap of 3, and the amounts matching
// src/lib/referral.js.   node scripts/referral-check.mjs
// (PGlite isn't a dependency of the game: the first run installs it once into the system's temp folder.)
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { REFERRAL_COINS, REFERRAL_CAP } from '../src/lib/referralRules.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const PGL_VER = '0.2.17'

async function loadPGlite() {
  try { return (await import('@electric-sql/pglite')).PGlite } catch { /* not in the game's node_modules */ }
  const dir = process.env.PGLITE_DIR || join(tmpdir(), 'bap-pglite')
  const entry = join(dir, 'node_modules', '@electric-sql', 'pglite', 'dist', 'index.js')
  if (!existsSync(entry)) {
    console.log(`(installing PGlite ${PGL_VER} into ${dir}, once)`)
    mkdirSync(dir, { recursive: true })
    execSync(`npm i --no-save --prefix "${dir}" @electric-sql/pglite@${PGL_VER}`, { stdio: 'ignore' })
  }
  return (await import(pathToFileURL(entry).href)).PGlite
}

let fails = 0
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'}  ${what}`); if (!cond) fails++ }

// ── the amounts in the SQL match the game's ──
const sql = readFileSync(join(root, 'supabase/referrals.sql'), 'utf8')
const consts = name => [...sql.matchAll(new RegExp(`${name} constant int := (\\d+)`, 'g'))].map(m => +m[1])
ok(consts('cap').length >= 3 && consts('cap').every(n => n === REFERRAL_CAP), `cap is ${REFERRAL_CAP} in every function (${consts('cap').join(', ')})`)
ok(consts('coins').length >= 2 && consts('coins').every(n => n === REFERRAL_COINS), `coins are ${REFERRAL_COINS} in every function (${consts('coins').join(', ')})`)

const PGlite = await loadPGlite()
const db = new PGlite()

// a stand-in for Supabase: auth.users, auth.uid() from a setting, the roles, and the tables the SQL needs
await db.exec(`
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key, created_at timestamptz not null default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select 'authenticated' $$;
  create table public.accounts (id uuid primary key, username text);
  create table public.simulations (id serial primary key, user_id uuid, created_at timestamptz default now());
`)
await db.exec(readFileSync(join(root, 'supabase/coin_purchases.sql'), 'utf8'))
await db.exec(sql)
await db.exec(sql)   // "safe to run again"
ok(true, 'referrals.sql runs, twice')

let n = 0
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
async function account(name, { ageHours = 0 } = {}) {
  const id = uuid()
  await db.query(`insert into auth.users (id, created_at) values ($1, now() - make_interval(hours => $2))`, [id, ageHours])
  await db.query(`insert into public.accounts (id, username) values ($1, $2)`, [id, name])
  return id
}
async function as(uid, q, params = []) {
  await db.query(`select set_config('test.uid', $1, false)`, [uid ?? ''])
  const r = await db.query(q, params)
  return r.rows[0] ? Object.values(r.rows[0])[0] : null
}
const mine = (u, dev = null) => as(u, 'select public.my_referral($1)', [dev])
const claim = (u, code, dev = null) => as(u, 'select public.claim_referral($1, $2)', [code, dev])
const settle = u => as(u, 'select public.settle_referral()')
const season = u => db.query('insert into public.simulations (user_id) values ($1)', [u])
const coinsOf = async u => +(await db.query(`select coalesce(sum(coins), 0) as c from public.coin_purchases where user_id = $1 and source = 'referral'`, [u])).rows[0].c
const collect = u => as(u, 'select public.claim_coin_purchases()')

// ── guests ──
const g = await mine(null)
ok(g.ok === false && g.reason === 'signin' && g.cap === REFERRAL_CAP, 'a guest is told to sign in (the row knows it is set up)')

// ── the referrer's code ──
const ann = await account('ann', { ageHours: 24 * 30 })
const a1 = await mine(ann, 'device-ann-1')
ok(a1.ok && /^[A-Z2-9]{6}$/.test(a1.code) && !/[01OIL]/.test(a1.code), `a 6-letter code with no look-alikes (${a1.code})`)
ok((await mine(ann)).code === a1.code, 'the same code every time')
ok(a1.joined === 0 && a1.paid === 0, 'no friends yet')
ok((await claim(null, a1.code)).reason === 'signin', 'a guest cannot claim')

// ── self, old accounts, bad codes ──
ok((await claim(ann, a1.code)).reason === 'self', 'no self-invite')
const old = await account('old', { ageHours: 72 })
ok((await claim(old, a1.code, 'device-old')).reason === 'old', 'an existing account (3 days old) is never tied')
const bob = await account('bob', { ageHours: 1 })
ok((await claim(bob, 'NOPE99', 'device-bob')).reason === 'bad', 'an unknown code is refused')
ok((await claim(bob, a1.code, 'device-ann-1')).reason === 'device', "a new account on the referrer's own device is refused")

// ── a friend joins, plays, both paid ──
const b = await claim(bob, a1.code.toLowerCase(), 'device-bob')
ok(b.ok && b.by === 'ann', 'a new account is tied (any case), and told who sent it')
ok((await claim(bob, a1.code, 'device-bob')).reason === 'already', 'one referrer per account (a second claim)')
const cal = await account('cal', { ageHours: 2 })
const c1 = await mine(cal, 'device-cal')
ok((await claim(bob, c1.code, 'device-bob')).reason === 'already', 'one referrer per account (another code)')
ok((await mine(bob)).by === 'ann' && (await mine(bob)).mine === 'pending', "the friend's own row shows who invited him, pending")
ok((await mine(ann)).joined === 1 && (await mine(ann)).paid === 0, 'the referrer sees 1 joined, 0 paid')

ok((await settle(bob)).reason === 'season', 'nothing paid before a season')
ok((await coinsOf(bob)) === 0 && (await coinsOf(ann)) === 0, 'no coins before a season')
await season(bob)
const s1 = await settle(bob)
ok(s1.ok && s1.outcome === 'paid', 'first season: paid')
ok((await coinsOf(bob)) === REFERRAL_COINS && (await coinsOf(ann)) === REFERRAL_COINS, `both get ${REFERRAL_COINS}`)
const s2 = await settle(bob)
ok(s2.ok && s2.done, 'settling again only reports it was done')
await season(bob); await settle(bob)
ok((await coinsOf(bob)) === REFERRAL_COINS && (await coinsOf(ann)) === REFERRAL_COINS, 'never paid twice')
ok((await collect(ann)) === REFERRAL_COINS && (await collect(ann)) === 0, 'the referrer collects once through claim_coin_purchases')
ok((await settle(ann)).reason === 'none', 'an account with no referrer has nothing to settle')

// ── the device rule: one tied account per device ──
const dan = await account('dan', { ageHours: 1 })
ok((await claim(dan, a1.code, 'device-bob')).reason === 'device', 'a second new account on the same device is refused')

// ── the cap: 3 paid, then the code ties no one new; a friend tied before the cap filled still gets his own ──
const friends = []
for (const nm of ['eve', 'fay', 'gus']) {
  const f = await account(nm, { ageHours: 1 })
  ok((await claim(f, a1.code, `device-${nm}`)).ok, `${nm} tied`)
  friends.push(f)
}
await season(friends[0]); await settle(friends[0])
await season(friends[1]); await settle(friends[1])
const full = await mine(ann)
ok(full.paid === REFERRAL_CAP && full.joined === 4, `the referrer is at ${full.paid} of ${REFERRAL_CAP} paid (4 joined)`)
ok((await coinsOf(ann)) === REFERRAL_COINS * REFERRAL_CAP, `the referrer has ${REFERRAL_COINS * REFERRAL_CAP} from 3 friends`)
await season(friends[2])
const late = await settle(friends[2])
ok(late.ok && late.outcome === 'friend', 'a 4th friend tied before the cap filled: settled as friend-only')
ok((await coinsOf(friends[2])) === REFERRAL_COINS, 'the 4th friend still gets his own coins')
ok((await coinsOf(ann)) === REFERRAL_COINS * REFERRAL_CAP, 'the referrer is not paid past the cap')
const hal = await account('hal', { ageHours: 1 })
ok((await claim(hal, a1.code, 'device-hal')).reason === 'full', 'after 3 paid the code ties no one new')
ok((await mine(ann)).paid === REFERRAL_CAP, 'paid never shows above the cap')

// ── the daily limit on new ties ──
const ivy = await account('ivy', { ageHours: 24 * 30 })
const ic = (await mine(ivy)).code
let busy = null
for (let i = 0; i < 11; i++) {
  const f = await account(`spam${i}`, { ageHours: 1 })
  busy = await claim(f, ic, `device-spam-${i}`)
}
ok(busy.reason === 'busy', 'more than 10 new ties a day on one code are refused')

// ── players can't touch the tables ──
const grants = await db.query(`select grantee, privilege_type from information_schema.role_table_grants where table_name in ('referrals', 'referral_codes') and grantee in ('anon', 'authenticated')`)
ok(grants.rows.length === 0, 'no table rights for players (functions only)')

console.log(fails ? `\n${fails} FAILED` : '\nall referral checks pass')
process.exit(fails ? 1 : 0)
