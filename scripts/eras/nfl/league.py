"""The real league structure, 1966-2019: which clubs existed, what they were called, where they played, how they were
aligned and how the playoffs worked. Hand-entered from the record (every line here is listed as an assumption in
REPORT.md where it is a judgement call: the id codes and the colours). W-L-T is NOT here: it is computed from game scores."""

FIRST, LAST = 1966, 2019
WAS_NAME = 'Redskins'      # the club's real name through 2019; one switch if the owner wants it softened

# fr = today's franchise code exactly as in src/data/nfl-teams.js
# identity eras per franchise: (first season, last season, id, city, name)
IDENT = {
    'ARI': [(1966, 1987, 'STL', 'St. Louis', 'Cardinals'), (1988, 1993, 'PHO', 'Phoenix', 'Cardinals'), (1994, 2019, 'ARI', 'Arizona', 'Cardinals')],
    'ATL': [(1966, 2019, 'ATL', 'Atlanta', 'Falcons')],
    'BAL': [(1996, 2019, 'BAL', 'Baltimore', 'Ravens')],
    'BUF': [(1966, 2019, 'BUF', 'Buffalo', 'Bills')],
    'CAR': [(1995, 2019, 'CAR', 'Carolina', 'Panthers')],
    'CHI': [(1966, 2019, 'CHI', 'Chicago', 'Bears')],
    'CIN': [(1968, 2019, 'CIN', 'Cincinnati', 'Bengals')],
    'CLE': [(1966, 1995, 'CLE', 'Cleveland', 'Browns'), (1999, 2019, 'CLE', 'Cleveland', 'Browns')],
    'DAL': [(1966, 2019, 'DAL', 'Dallas', 'Cowboys')],
    'DEN': [(1966, 2019, 'DEN', 'Denver', 'Broncos')],
    'DET': [(1966, 2019, 'DET', 'Detroit', 'Lions')],
    'GB':  [(1966, 2019, 'GB', 'Green Bay', 'Packers')],
    'HOU': [(2002, 2019, 'HOU', 'Houston', 'Texans')],
    'IND': [(1966, 1983, 'BAL', 'Baltimore', 'Colts'), (1984, 2019, 'IND', 'Indianapolis', 'Colts')],
    'JAX': [(1995, 2019, 'JAX', 'Jacksonville', 'Jaguars')],
    'KC':  [(1966, 2019, 'KC', 'Kansas City', 'Chiefs')],
    'LV':  [(1966, 1981, 'OAK', 'Oakland', 'Raiders'), (1982, 1994, 'RAI', 'Los Angeles', 'Raiders'), (1995, 2019, 'OAK', 'Oakland', 'Raiders')],
    'LAC': [(1966, 2016, 'SD', 'San Diego', 'Chargers'), (2017, 2019, 'LAC', 'Los Angeles', 'Chargers')],
    'LAR': [(1966, 1981, 'LA', 'Los Angeles', 'Rams'), (1982, 1994, 'RAM', 'Los Angeles', 'Rams'), (1995, 2015, 'STL', 'St. Louis', 'Rams'), (2016, 2019, 'LA', 'Los Angeles', 'Rams')],
    'MIA': [(1966, 2019, 'MIA', 'Miami', 'Dolphins')],
    'MIN': [(1966, 2019, 'MIN', 'Minnesota', 'Vikings')],
    'NE':  [(1966, 1970, 'BOS', 'Boston', 'Patriots'), (1971, 2019, 'NE', 'New England', 'Patriots')],
    'NO':  [(1967, 2019, 'NO', 'New Orleans', 'Saints')],
    'NYG': [(1966, 2019, 'NYG', 'New York', 'Giants')],
    'NYJ': [(1966, 2019, 'NYJ', 'New York', 'Jets')],
    'PHI': [(1966, 2019, 'PHI', 'Philadelphia', 'Eagles')],
    'PIT': [(1966, 2019, 'PIT', 'Pittsburgh', 'Steelers')],
    'SF':  [(1966, 2019, 'SF', 'San Francisco', '49ers')],
    'SEA': [(1976, 2019, 'SEA', 'Seattle', 'Seahawks')],
    'TB':  [(1976, 2019, 'TB', 'Tampa Bay', 'Buccaneers')],
    'TEN': [(1966, 1996, 'HOU', 'Houston', 'Oilers'), (1997, 1998, 'TEN', 'Tennessee', 'Oilers'), (1999, 2019, 'TEN', 'Tennessee', 'Titans')],
    'WAS': [(1966, 2019, 'WAS', 'Washington', WAS_NAME)],
}

# era colours (primary, secondary). Where nothing is listed for a stretch, today's colours from src/data/nfl-teams.js are used.
# (from season, primary, secondary)   -- judgement calls, listed in REPORT.md
COLORS = {
    'ARI': [(1966, '#97233F', '#FFFFFF'), (2005, '#97233F', '#000000')],
    'ATL': [(1966, '#C8102E', '#000000'), (1990, '#000000', '#A71930'), (2003, '#A71930', '#000000')],
    'DEN': [(1966, '#FC4C02', '#0C2C8C'), (1997, '#FB4F14', '#002244')],
    'IND': [(1966, '#003B7B', '#FFFFFF'), (2002, '#002C5F', '#A2AAAD')],
    'LAC': [(1966, '#5BC2E7', '#FFC20E'), (1974, '#0033A0', '#FFC20E'), (1985, '#0C2340', '#FFB81C'), (2019, '#0080C6', '#FFC20E')],
    'LAR': [(1966, '#003594', '#FFFFFF'), (1973, '#003594', '#FFD100'), (2000, '#002244', '#B3995D'), (2017, '#002244', '#FFFFFF')],
    'NE':  [(1966, '#C60C30', '#002244'), (1993, '#00337F', '#C60C30'), (2000, '#002244', '#C60C30')],
    'NYJ': [(1966, '#17633A', '#FFFFFF'), (1978, '#00823E', '#FFFFFF'), (1998, '#203731', '#FFFFFF'), (2019, '#125740', '#FFFFFF')],
    'PHI': [(1966, '#046A38', '#A5ACAF'), (1996, '#004C54', '#A5ACAF')],
    'SEA': [(1976, '#00338D', '#00843D'), (2002, '#4F6D8E', '#002244'), (2012, '#002244', '#69BE28')],
    'TB':  [(1976, '#FF7900', '#D50A0A'), (1997, '#D50A0A', '#34302B')],
    'TEN': [(1966, '#4B92DB', '#C8102E'), (1999, '#0C2340', '#4B92DB')],
    'JAX': [(1995, '#007198', '#D7A22A'), (2013, '#006778', '#D7A22A')],
    'NYG': [(1966, '#0B2265', '#A71930')],
}

def ident(fr, y):
    for a, b, tid, city, name in IDENT[fr]:
        if a <= y <= b: return tid, city, name
    return None

def color(fr, y, today):
    best = None
    for a, c1, c2 in COLORS.get(fr, []):
        if a <= y: best = (c1, c2)
    return best or (today[fr]['color'], today[fr]['color2'])

def franchises(y):
    return [fr for fr in IDENT if ident(fr, y)]

# ── alignment ────────────────────────────────────────────────────────────────
def alignment(y):
    """fr -> (conf, div) for season y, by today's franchise code."""
    A = {}
    def put(conf, div, frs):
        for fr in frs.split():
            if ident(fr, y): A[fr] = (conf, div)
    if y <= 1969:
        if y == 1966:
            put('NFL', 'Eastern Conference', 'ATL CLE DAL NYG PHI PIT ARI WAS')
            put('NFL', 'Western Conference', 'IND CHI DET GB LAR MIN SF')
        else:
            # the Giants and the Saints traded divisions in 1968 and went back in 1969
            cap, cen = ('DAL NYG PHI WAS', 'CLE NO PIT ARI') if y == 1968 else ('DAL NO PHI WAS', 'CLE NYG PIT ARI')
            put('NFL', 'Capitol Division', cap); put('NFL', 'Century Division', cen)
            put('NFL', 'Central Division', 'CHI DET GB MIN'); put('NFL', 'Coastal Division', 'ATL IND LAR SF')
        put('AFL', 'Eastern Division', 'NE BUF TEN MIA NYJ')
        put('AFL', 'Western Division', 'DEN KC LV LAC CIN')
    elif y <= 2001:
        put('AFC', 'AFC East', 'IND NE BUF MIA NYJ')
        put('AFC', 'AFC Central', 'CIN CLE TEN PIT JAX BAL')
        put('AFC', 'AFC West', 'DEN KC LV LAC')
        put('NFC', 'NFC East', 'DAL NYG PHI ARI WAS')
        put('NFC', 'NFC Central', 'CHI DET GB MIN')
        put('NFC', 'NFC West', 'ATL LAR NO SF CAR')
        if y == 1976: A['SEA'] = ('NFC', 'NFC West'); A['TB'] = ('AFC', 'AFC West')
        elif y >= 1977: A['SEA'] = ('AFC', 'AFC West'); A['TB'] = ('NFC', 'NFC Central')
    else:
        put('AFC', 'AFC East', 'BUF MIA NE NYJ'); put('AFC', 'AFC North', 'BAL CIN CLE PIT')
        put('AFC', 'AFC South', 'HOU IND JAX TEN'); put('AFC', 'AFC West', 'DEN KC LV LAC')
        put('NFC', 'NFC East', 'DAL NYG PHI WAS'); put('NFC', 'NFC North', 'CHI DET GB MIN')
        put('NFC', 'NFC South', 'ATL CAR NO TB'); put('NFC', 'NFC West', 'ARI SF SEA LAR')
    return A

def playoff_format(y):
    games = 9 if y == 1982 else 15 if y == 1987 else 14 if y <= 1977 else 16
    f = {'games': games, 'notes': ''}
    if y == 1966:
        f.update(seeds=2, byes=0, rounds=['League Championship', 'Super Bowl'], seedsBy={'NFL': 2, 'AFL': 2},
                 roundsBy={'NFL': ['NFL Championship', 'Super Bowl'], 'AFL': ['AFL Championship', 'Super Bowl']},
                 notes='Two separate leagues. The NFL Eastern and Western Conference winners meet in the NFL Championship; the AFL Eastern and Western Division winners meet in the AFL Championship; the two champions play the first AFL-NFL World Championship Game (Super Bowl I).')
    elif y <= 1968:
        f.update(seeds=4, byes=0, rounds=['Conference Championship', 'League Championship', 'Super Bowl'], seedsBy={'NFL': 4, 'AFL': 2},
                 roundsBy={'NFL': ['Conference Championship', 'NFL Championship', 'Super Bowl'], 'AFL': ['AFL Championship', 'Super Bowl']},
                 notes='NFL: the four division winners (Capitol v Century, Central v Coastal), then the NFL Championship. AFL: the two division winners meet in the AFL Championship' + (' (Oakland beat Kansas City in a tie-breaker playoff for the West first).' if y == 1968 else '.'))
    elif y == 1969:
        f.update(seeds=4, byes=0, rounds=['Divisional', 'League Championship', 'Super Bowl'], seedsBy={'NFL': 4, 'AFL': 4},
                 roundsBy={'NFL': ['Conference Championship', 'NFL Championship', 'Super Bowl'], 'AFL': ['Interdivisional Playoff', 'AFL Championship', 'Super Bowl']},
                 notes='NFL: the four division winners. AFL: the top two of each division, crossing over (first in the East v second in the West). Last season before the merger.')
    elif y <= 1977:
        f.update(seeds=4, byes=0, rounds=['Divisional', 'Conference Championship', 'Super Bowl'],
                 notes='Three division winners and one wild card per conference.' + (' Home field rotated by division until 1975.' if y < 1975 else ''))
    elif y == 1982:
        f.update(seeds=8, byes=0, rounds=['First Round', 'Second Round', 'Conference Championship', 'Super Bowl'],
                 notes='Players\' strike: nine games. Divisions were ignored; the top eight in each conference made the "Super Bowl Tournament".')
    elif y <= 1989:
        f.update(seeds=5, byes=3, rounds=['Wild Card', 'Divisional', 'Conference Championship', 'Super Bowl'],
                 notes='Three division winners (all with a bye) and two wild cards who play each other.' + (' Players\' strike: 15 games, three of them with replacement players.' if y == 1987 else ''))
    elif y <= 2001:
        f.update(seeds=6, byes=2, rounds=['Wild Card', 'Divisional', 'Conference Championship', 'Super Bowl'],
                 notes='Three division winners and three wild cards per conference; the top two division winners have a bye.')
    else:
        f.update(seeds=6, byes=2, rounds=['Wild Card', 'Divisional', 'Conference Championship', 'Super Bowl'],
                 notes='Four division winners and two wild cards per conference; the top two seeds have a bye.')
    return f

# ── code maps ────────────────────────────────────────────────────────────────
def fr_of_roster(code, y):
    """nflverse roster team code (they change through the years) -> today's franchise."""
    m = {'ARZ': 'ARI', 'PHO': 'ARI', 'PHX': 'ARI', 'SL': 'LAR', 'LA': 'LAR', 'RAM': 'LAR', 'LAR': 'LAR', 'RAI': 'LV', 'OAK': 'LV', 'LV': 'LV',
         'BLT': 'BAL', 'BOS': 'NE', 'CLV': 'CLE', 'HST': 'HOU', 'SD': 'LAC', 'LAC': 'LAC', 'JAC': 'JAX'}
    if code == 'STL': return 'ARI' if y <= 1987 else 'LAR'
    if code == 'BAL': return 'IND' if y <= 1983 else 'BAL'
    if code == 'HOU': return 'TEN' if y <= 1996 else 'HOU'
    return m.get(code, code)

NICK = {'Cardinals': 'ARI', 'Falcons': 'ATL', 'Ravens': 'BAL', 'Bills': 'BUF', 'Panthers': 'CAR', 'Bears': 'CHI', 'Bengals': 'CIN', 'Browns': 'CLE',
        'Cowboys': 'DAL', 'Broncos': 'DEN', 'Lions': 'DET', 'Packers': 'GB', 'Texans': 'HOU', 'Colts': 'IND', 'Jaguars': 'JAX', 'Chiefs': 'KC',
        'Raiders': 'LV', 'Chargers': 'LAC', 'Rams': 'LAR', 'Dolphins': 'MIA', 'Vikings': 'MIN', 'Patriots': 'NE', 'Saints': 'NO', 'Giants': 'NYG',
        'Jets': 'NYJ', 'Eagles': 'PHI', 'Steelers': 'PIT', '49ers': 'SF', 'Seahawks': 'SEA', 'Buccaneers': 'TB', 'Oilers': 'TEN', 'Titans': 'TEN',
        'Redskins': 'WAS', 'Team': 'WAS', 'Commanders': 'WAS'}

def fr_of_name(full):
    """'St. Louis Cardinals' / '[[Baltimore Colts (1953-1983)|Baltimore Colts]]' -> franchise, by nickname."""
    for w in reversed(full.replace(']', ' ').replace('[', ' ').replace('|', ' ').split()):
        if w in NICK: return NICK[w]
    return None

# Pro-Football-Reference style codes used in nflverse draft_picks.csv
def fr_of_pfr(code, y):
    m = {'KAN': 'KC', 'GNB': 'GB', 'NWE': 'NE', 'SFO': 'SF', 'TAM': 'TB', 'NOR': 'NO', 'SDG': 'LAC', 'LAC': 'LAC', 'RAI': 'LV', 'OAK': 'LV', 'LVR': 'LV',
         'RAM': 'LAR', 'LAR': 'LAR', 'PHO': 'ARI', 'ARI': 'ARI', 'CLT': 'IND', 'IND': 'IND', 'OTI': 'TEN', 'TEN': 'TEN', 'HTX': 'HOU', 'RAV': 'BAL',
         'CRD': 'ARI', 'JAC': 'JAX', 'NYJ': 'NYJ', 'NYG': 'NYG', 'WAS': 'WAS'}
    if code == 'STL': return 'ARI' if y <= 1987 else 'LAR'
    if code == 'BAL': return 'IND' if y <= 1983 else 'BAL'
    if code == 'HOU': return 'TEN' if y <= 1996 else 'HOU'
    return m.get(code, code)


# 1987: the scores file leaves out the three weeks played with replacement players, which counted. Final standings, 15 games.
REC_1987 = {'IND': (9, 6, 0), 'NE': (8, 7, 0), 'MIA': (8, 7, 0), 'BUF': (7, 8, 0), 'NYJ': (6, 9, 0), 'CLE': (10, 5, 0), 'TEN': (9, 6, 0), 'PIT': (8, 7, 0), 'CIN': (4, 11, 0),
            'DEN': (10, 4, 1), 'SEA': (9, 6, 0), 'LAC': (8, 7, 0), 'LV': (5, 10, 0), 'KC': (4, 11, 0), 'WAS': (11, 4, 0), 'DAL': (7, 8, 0), 'ARI': (7, 8, 0), 'PHI': (7, 8, 0), 'NYG': (6, 9, 0),
            'CHI': (11, 4, 0), 'MIN': (8, 7, 0), 'GB': (5, 9, 1), 'TB': (4, 11, 0), 'DET': (4, 11, 0), 'SF': (13, 2, 0), 'NO': (12, 3, 0), 'LAR': (6, 9, 0), 'ATL': (3, 12, 0)}


# ── curated offensive-line spots before the depth charts (2001) ──────────────
# The roster files say tackle / guard / centre only. These are well-known starters whose side is not in doubt, entered from
# knowledge of those lines, not from a data source: (name, franchise, first season, last season, slot). Everything else stays assumed.
CURATED_OL = [
    # Lombardi's Packers
    ('Bob Skoronski', 'GB', 1966, 1968, 'LT'), ('Fuzzy Thurston', 'GB', 1966, 1967, 'LG'), ('Jerry Kramer', 'GB', 1966, 1968, 'RG'), ('Forrest Gregg', 'GB', 1966, 1970, 'RT'), ('Gale Gillingham', 'GB', 1967, 1976, 'LG'),
    # Cowboys
    ('Ralph Neely', 'DAL', 1966, 1969, 'RT'), ('Ralph Neely', 'DAL', 1970, 1977, 'LT'), ('Rayfield Wright', 'DAL', 1970, 1979, 'RT'), ('John Niland', 'DAL', 1966, 1974, 'LG'), ('Blaine Nye', 'DAL', 1970, 1976, 'RG'), ('Tony Liscio', 'DAL', 1966, 1971, 'LT'),
    ('Herbert Scott', 'DAL', 1976, 1984, 'LG'), ('Pat Donovan', 'DAL', 1977, 1983, 'LT'), ('Jim Cooper', 'DAL', 1980, 1986, 'RT'),
    ('Mark Tuinei', 'DAL', 1987, 1997, 'LT'), ('Nate Newton', 'DAL', 1992, 1998, 'LG'), ('Mark Stepnoski', 'DAL', 1989, 1994, 'C'), ('Erik Williams', 'DAL', 1991, 2000, 'RT'),
    ('Larry Allen', 'DAL', 1995, 1996, 'RG'), ('Larry Allen', 'DAL', 1997, 1998, 'LT'), ('Larry Allen', 'DAL', 1999, 2005, 'LG'), ('Kevin Gogan', 'DAL', 1992, 1993, 'RG'), ('Ray Donaldson', 'DAL', 1995, 1996, 'C'),
    # The Hogs
    ('Joe Jacoby', 'WAS', 1981, 1988, 'LT'), ('Joe Jacoby', 'WAS', 1989, 1993, 'RT'), ('Russ Grimm', 'WAS', 1981, 1991, 'LG'), ('Jeff Bostic', 'WAS', 1981, 1993, 'C'), ('Mark May', 'WAS', 1982, 1989, 'RG'), ('George Starke', 'WAS', 1973, 1984, 'RT'),
    ('Jim Lachey', 'WAS', 1988, 1995, 'LT'), ('Mark Schlereth', 'WAS', 1990, 1994, 'RG'), ('Raleigh McKenzie', 'WAS', 1986, 1994, 'LG'),
    # Raiders
    ('Art Shell', 'LV', 1968, 1982, 'LT'), ('Gene Upshaw', 'LV', 1967, 1981, 'LG'), ('Jim Otto', 'LV', 1966, 1974, 'C'), ('Dave Dalby', 'LV', 1975, 1985, 'C'), ('George Buehler', 'LV', 1970, 1978, 'RG'), ('John Vella', 'LV', 1973, 1979, 'RT'),
    ('Henry Lawrence', 'LV', 1977, 1986, 'RT'), ('Bob Brown', 'LV', 1971, 1973, 'RT'), ('Bob Brown', 'PHI', 1966, 1968, 'RT'), ('Bob Brown', 'LAR', 1969, 1970, 'RT'), ('Harry Schuh', 'LV', 1966, 1970, 'RT'), ('Steve Wisniewski', 'LV', 1989, 2001, 'LG'),
    # Steelers
    ('Jon Kolb', 'PIT', 1971, 1981, 'LT'), ('Sam Davis', 'PIT', 1970, 1979, 'LG'), ('Mike Webster', 'PIT', 1976, 1988, 'C'), ('Ray Mansfield', 'PIT', 1966, 1975, 'C'), ('Gerry Mullins', 'PIT', 1974, 1979, 'RG'), ('Larry Brown', 'PIT', 1977, 1984, 'RT'),
    ('Tunch Ilkin', 'PIT', 1983, 1992, 'RT'), ('Dermontti Dawson', 'PIT', 1989, 2000, 'C'), ('John Jackson', 'PIT', 1989, 1997, 'LT'), ('Alan Faneca', 'PIT', 1998, 2007, 'LG'),
    # Dolphins
    ('Wayne Moore', 'MIA', 1970, 1978, 'LT'), ('Bob Kuechenberg', 'MIA', 1970, 1983, 'LG'), ('Jim Langer', 'MIA', 1972, 1979, 'C'), ('Larry Little', 'MIA', 1969, 1980, 'RG'), ('Norm Evans', 'MIA', 1966, 1975, 'RT'),
    ('Dwight Stephenson', 'MIA', 1981, 1987, 'C'), ('Richmond Webb', 'MIA', 1990, 2000, 'LT'), ('Keith Sims', 'MIA', 1990, 1997, 'LG'), ('Ed Newman', 'MIA', 1979, 1984, 'RG'),
    # Chiefs, Jets, Chargers, Bills of the AFL years and after
    ('Jim Tyrer', 'KC', 1966, 1973, 'LT'), ('Ed Budde', 'KC', 1966, 1976, 'LG'), ('E.J. Holub', 'KC', 1968, 1970, 'C'), ('Dave Hill', 'KC', 1966, 1974, 'RT'), ('Will Shields', 'KC', 1993, 2006, 'RG'), ('John Alt', 'KC', 1987, 1996, 'LT'), ('Tim Grunhard', 'KC', 1990, 2000, 'C'),
    ('Winston Hill', 'NYJ', 1966, 1970, 'LT'), ('Winston Hill', 'NYJ', 1971, 1976, 'RT'), ('Dave Herman', 'NYJ', 1966, 1973, 'RG'), ('John Schmitt', 'NYJ', 1966, 1973, 'C'), ('Marvin Powell', 'NYJ', 1977, 1985, 'RT'), ('Joe Fields', 'NYJ', 1976, 1987, 'C'), ('Randy Rasmussen', 'NYJ', 1967, 1981, 'LG'),
    ('Ron Mix', 'LAC', 1966, 1969, 'RT'), ('Walt Sweeney', 'LAC', 1966, 1973, 'RG'), ('Russ Washington', 'LAC', 1970, 1982, 'RT'), ('Doug Wilkerson', 'LAC', 1971, 1984, 'LG'), ('Ed White', 'LAC', 1978, 1985, 'RG'), ('Don Macek', 'LAC', 1979, 1989, 'C'), ('Billy Shields', 'LAC', 1975, 1983, 'LT'),
    ('Billy Shaw', 'BUF', 1966, 1969, 'LG'), ('Stew Barber', 'BUF', 1966, 1969, 'LT'), ('Joe DeLamielleure', 'BUF', 1973, 1979, 'RG'), ('Reggie McKenzie', 'BUF', 1972, 1982, 'LG'), ('Kent Hull', 'BUF', 1986, 1996, 'C'), ('Jim Ritcher', 'BUF', 1983, 1993, 'LG'),
    ('Will Wolford', 'BUF', 1987, 1992, 'LT'), ('Howard Ballard', 'BUF', 1989, 1993, 'RT'), ('Ruben Brown', 'BUF', 1995, 2003, 'LG'),
    # Patriots, Bengals, Oilers, Browns, Colts
    ('John Hannah', 'NE', 1973, 1985, 'LG'), ('Leon Gray', 'NE', 1973, 1978, 'LT'), ('Bruce Armstrong', 'NE', 1990, 2000, 'LT'), ('Brian Holloway', 'NE', 1981, 1986, 'LT'), ('Pete Brock', 'NE', 1976, 1987, 'C'),
    ('Anthony Muñoz', 'CIN', 1980, 1992, 'LT'), ('Anthony Munoz', 'CIN', 1980, 1992, 'LT'), ('Max Montoya', 'CIN', 1979, 1989, 'RG'), ('Joe Walter', 'CIN', 1985, 1997, 'RT'), ('Dave Lapham', 'CIN', 1974, 1983, 'LG'), ('Willie Anderson', 'CIN', 1996, 2007, 'RT'), ('Bob Johnson', 'CIN', 1968, 1979, 'C'), ('Rufus Mayes', 'CIN', 1970, 1978, 'LT'),
    ('Mike Munchak', 'TEN', 1982, 1993, 'LG'), ('Leon Gray', 'TEN', 1979, 1981, 'LT'), ('Brad Hopkins', 'TEN', 1993, 2005, 'LT'), ('Dean Steinkuhler', 'TEN', 1984, 1991, 'RT'),
    ('Dick Schafrath', 'CLE', 1966, 1971, 'LT'), ('Gene Hickerson', 'CLE', 1966, 1973, 'RG'), ('John Wooten', 'CLE', 1966, 1967, 'LG'), ('Doug Dieken', 'CLE', 1971, 1984, 'LT'), ('Joe DeLamielleure', 'CLE', 1980, 1984, 'RG'), ('Cody Risien', 'CLE', 1979, 1989, 'RT'), ('Tony Jones', 'CLE', 1990, 1995, 'LT'),
    ('Bob Vogel', 'IND', 1966, 1972, 'LT'), ('Jim Parker', 'IND', 1966, 1967, 'LG'), ('Chris Hinton', 'IND', 1986, 1989, 'LT'), ('Ray Donaldson', 'IND', 1980, 1992, 'C'), ('Tarik Glenn', 'IND', 1998, 2006, 'LT'), ('Will Wolford', 'IND', 1993, 1995, 'LT'),
    # NFC
    ('Ron Yary', 'MIN', 1968, 1981, 'RT'), ('Grady Alderman', 'MIN', 1966, 1974, 'LT'), ('Mick Tingelhoff', 'MIN', 1966, 1978, 'C'), ('Ed White', 'MIN', 1969, 1977, 'RG'), ('Gary Zimmerman', 'MIN', 1986, 1992, 'LT'), ('Randall McDaniel', 'MIN', 1988, 1999, 'LG'), ('Todd Steussie', 'MIN', 1994, 2000, 'LT'), ('Korey Stringer', 'MIN', 1995, 2000, 'RT'), ('Tim Irwin', 'MIN', 1982, 1993, 'RT'),
    ('Gary Zimmerman', 'DEN', 1993, 1997, 'LT'), ('Tom Nalen', 'DEN', 1994, 2007, 'C'), ('Mark Schlereth', 'DEN', 1995, 2000, 'LG'), ('Tony Jones', 'DEN', 1997, 2000, 'LT'),
    ('Tom Mack', 'LAR', 1966, 1978, 'LG'), ('Charley Cowan', 'LAR', 1966, 1975, 'LT'), ('Joe Scibelli', 'LAR', 1966, 1975, 'RG'), ('Rich Saul', 'LAR', 1975, 1981, 'C'), ('Doug France', 'LAR', 1975, 1981, 'LT'), ('Dennis Harrah', 'LAR', 1975, 1987, 'RG'), ('Kent Hill', 'LAR', 1979, 1986, 'LG'),
    ('Jackie Slater', 'LAR', 1979, 1995, 'RT'), ('Irv Pankey', 'LAR', 1983, 1990, 'LT'), ('Doug Smith', 'LAR', 1982, 1991, 'C'), ('Tom Newberry', 'LAR', 1986, 1994, 'LG'), ('Orlando Pace', 'LAR', 1997, 2008, 'LT'),
    ('Dan Dierdorf', 'ARI', 1972, 1981, 'RT'), ('Conrad Dobler', 'ARI', 1972, 1977, 'RG'), ('Tom Banks', 'ARI', 1971, 1980, 'C'), ('Bob Young', 'ARI', 1972, 1979, 'LG'), ('Ernie McMillan', 'ARI', 1966, 1974, 'RT'), ('Luis Sharpe', 'ARI', 1982, 1994, 'LT'), ('Lomas Brown', 'ARI', 1996, 1998, 'LT'),
    ('Lomas Brown', 'DET', 1985, 1995, 'LT'), ('Kevin Glover', 'DET', 1987, 1997, 'C'),
    ('Jimbo Covert', 'CHI', 1983, 1990, 'LT'), ('Jim Covert', 'CHI', 1983, 1990, 'LT'), ('Mark Bortz', 'CHI', 1983, 1994, 'LG'), ('Jay Hilgenberg', 'CHI', 1984, 1991, 'C'), ('Tom Thayer', 'CHI', 1985, 1992, 'RG'), ('Keith Van Horne', 'CHI', 1981, 1993, 'RT'),
    ('Keith Fahnhorst', 'SF', 1977, 1987, 'RT'), ('Randy Cross', 'SF', 1979, 1986, 'RG'), ('Fred Quillan', 'SF', 1979, 1987, 'C'), ('John Ayers', 'SF', 1977, 1986, 'LG'), ('Bubba Paris', 'SF', 1983, 1990, 'LT'), ('Harris Barton', 'SF', 1987, 1996, 'RT'), ('Steve Wallace', 'SF', 1988, 1996, 'LT'), ('Guy McIntyre', 'SF', 1988, 1993, 'LG'), ('Jesse Sapolu', 'SF', 1989, 1993, 'C'),
    ('Mike Kenn', 'ATL', 1978, 1994, 'LT'), ('Bill Fralic', 'ATL', 1985, 1992, 'RG'), ('Jeff Van Note', 'ATL', 1970, 1986, 'C'), ('Bob Whitfield', 'ATL', 1993, 2003, 'LT'),
    ('Willie Roaf', 'NO', 1994, 2001, 'LT'), ('William Roaf', 'NO', 1994, 2001, 'LT'), ('Jim Dombrowski', 'NO', 1989, 1996, 'LG'), ('Stan Brock', 'NO', 1980, 1992, 'RT'),
    ('Jumbo Elliott', 'NYG', 1989, 1995, 'LT'), ('John Elliott', 'NYG', 1989, 1995, 'LT'), ('Bart Oates', 'NYG', 1985, 1993, 'C'), ('William Roberts', 'NYG', 1987, 1994, 'LG'), ('Doug Riesenberg', 'NYG', 1988, 1995, 'RT'), ('Brad Benson', 'NYG', 1984, 1987, 'LT'), ('Karl Nelson', 'NYG', 1984, 1986, 'RT'), ('Chris Godfrey', 'NYG', 1984, 1987, 'RG'), ('Billy Ard', 'NYG', 1981, 1988, 'LG'),
    ('Stan Walters', 'PHI', 1975, 1983, 'LT'), ('Jerry Sisemore', 'PHI', 1973, 1984, 'RT'), ('Tra Thomas', 'PHI', 1998, 2008, 'LT'), ('Jon Runyan', 'PHI', 2000, 2008, 'RT'),
    ('Tony Boselli', 'JAX', 1995, 2001, 'LT'), ('Leon Searcy', 'JAX', 1996, 2000, 'RT'), ('Jonathan Ogden', 'BAL', 1997, 2007, 'LT'), ('Orlando Brown', 'BAL', 1996, 1998, 'RT'), ('Walter Jones', 'SEA', 1997, 2008, 'LT'), ('Paul Gruber', 'TB', 1988, 1999, 'LT'), ('Tony Mayberry', 'TB', 1991, 1999, 'C'),
    ('Bruce Matthews', 'TEN', 1987, 1987, 'RT'), ('Bruce Matthews', 'TEN', 1988, 1990, 'RG'), ('Bruce Matthews', 'TEN', 1991, 1994, 'C'), ('Bruce Matthews', 'TEN', 1995, 2001, 'LG'),
    ('Kevin Mawae', 'NYJ', 1998, 2005, 'C'), ('Frank Winters', 'GB', 1992, 2002, 'C'), ('Earl Dotson', 'GB', 1995, 2001, 'RT'), ('Ken Ruettgers', 'GB', 1985, 1996, 'LT'),
]
from lib import norm as _norm
_CUR = {}
for _n, _fr, _a, _b, _slot in CURATED_OL: _CUR.setdefault((_norm(_n), _fr), []).append((_a, _b, _slot))

def curated_ol(nn, fr, y):
    for a, b, slot in _CUR.get((nn, fr), ()):
        if a <= y <= b: return slot
    return None


# ── the AFL's own awards, 1966-69 (AP / UPI AFL player of the year; rookie of the year is UPI's). Entered from knowledge,
#    with the club so a namesake cannot take them. League champions for both leagues, by franchise (NFL, AFL).
AFL_AWARDS = {
    1966: {'aflMvp': ('Jim Nance', 'NE'), 'aflRoy': ('Bobby Burnett', 'BUF')},
    1967: {'aflMvp': ('Daryle Lamonica', 'LV'), 'aflRoy': ('George Webster', 'TEN')},
    1968: {'aflMvp': ('Joe Namath', 'NYJ'), 'aflRoy': ('Paul Robinson', 'CIN')},
    1969: {'aflMvp': ('Daryle Lamonica', 'LV'), 'aflRoy': ('Greg Cook', 'CIN')},
}
LEAGUE_CHAMPS = {1966: ('GB', 'KC'), 1967: ('GB', 'LV'), 1968: ('IND', 'NYJ'), 1969: ('MIN', 'KC')}

# ── names a man did not have yet: (roster name, first season, best-known name, [(from, to, name then)]) ──
AKA = [
    ('chad johnson', 2001, 'Chad Johnson', [(2008, 2011, 'Chad Ochocinco')]),
    ('steve smith', 2001, 'Steve Smith Sr.', [(2001, 2013, 'Steve Smith')]),
    ('ahmad rashad', 1972, 'Ahmad Rashad', [(1972, 1972, 'Bobby Moore')]),
    ('maurice jones drew', 2006, 'Maurice Jones-Drew', [(2006, 2006, 'Maurice Drew')]),
    ('too tall jones', 1974, 'Ed "Too Tall" Jones', []),
    ('joe greene', 1969, 'Joe Greene', []),
    ('cris collinsworth', 1981, 'Cris Collinsworth', []),
]

# ── colleges by the name they had when he was drafted: (name in the sources, name then, year of the rename) ──
COLLEGE_THEN = [
    ('West Texas A&M', 'West Texas State', 1993), ('Texas A&M-Kingsville', 'Texas A&I', 1993), ('Texas A&M–Kingsville', 'Texas A&I', 1993), ('Memphis', 'Memphis State', 1994),
    ('Louisiana-Lafayette', 'Southwestern Louisiana', 1999), ('Louisiana–Lafayette', 'Southwestern Louisiana', 1999), ('Louisiana', 'Southwestern Louisiana', 1999), ('La-Lafayette', 'Southwestern Louisiana', 1999),
    ('Louisiana-Monroe', 'Northeast Louisiana', 1999), ('Louisiana–Monroe', 'Northeast Louisiana', 1999), ('La-Monroe', 'Northeast Louisiana', 1999),
    ('Texas State', 'Southwest Texas State', 2003), ('UTEP', 'Texas Western', 1967), ('Texas-El Paso', 'Texas Western', 1967), ('North Texas', 'North Texas State', 1988), ('Missouri State', 'Southwest Missouri State', 2005),
    ('Truman State', 'Northeast Missouri State', 1996), ('Troy', 'Troy State', 2005), ('Arkansas-Pine Bluff', 'Arkansas AM&N', 1972), ('Arkansas–Pine Bluff', 'Arkansas AM&N', 1972),
    ('Central Oklahoma', 'Central State (Oklahoma)', 1991), ('Texas-Arlington', 'Arlington State', 1967), ('Texas–Arlington', 'Arlington State', 1967), ('UT Arlington', 'Arlington State', 1967),
    ('Northern Colorado', 'Colorado State College', 1970), ('Emporia State', 'Kansas State Teachers', 1974), ('Texas A&M-Commerce', 'East Texas State', 1996), ('Texas A&M–Commerce', 'East Texas State', 1996),
    ('Minnesota State', 'Mankato State', 1998), ('Minnesota State-Mankato', 'Mankato State', 1998), ('West Alabama', 'Livingston', 1995), ('North Alabama', 'Florence State', 1974),
    ('East Texas A&M', 'East Texas State', 1996), ('Texas St.', 'Southwest Texas State', 2003), ('Minnesota St.', 'Mankato State', 1998), ('Louisiana-Lafayette', 'Southwestern Louisiana', 1999),
    ('Charleston Southern', 'Baptist College', 1990), ('Detroit Mercy', 'Detroit', 1990), ('Cal State Northridge', 'San Fernando Valley State', 1972),
]
_COL = {a.lower(): (b, yr) for a, b, yr in COLLEGE_THEN}

def college_then(col, year):
    """the school's name in the year he was drafted (only the renames listed in COLLEGE_THEN)"""
    if not col or not year: return col, False
    c = _COL.get(col.strip().lower())
    if c and year < c[1]: return c[0], True
    return col, False
