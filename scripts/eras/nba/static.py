# Hand-kept history tables for the NBA eras build: franchise lineage, divisions, playoff formats, champions,
# Finals MVPs and era colors. Everything here is keyed by the dataset's own season abbreviations and by the
# year a season ENDS (1966 = 1965-66). Sources: league history as generally published (Basketball-Reference,
# Wikipedia season pages). Colors are approximate period colors, used only for UI accents.

FIRST, LAST = 1966, 2020

# dataset abbreviation -> today's franchise short code in src/data/nba-teams.js
# (the game's own legacy choices: Sonics history sits on OKC, Vancouver on MEM, the 1988-2002 Hornets on CHA)
FR = {
    'ATL': 'ATL', 'STL': 'ATL', 'BAL': 'WAS', 'CAP': 'WAS', 'WSB': 'WAS', 'WAS': 'WAS', 'BOS': 'BOS',
    'BRK': 'BKN', 'NJN': 'BKN', 'NYN': 'BKN', 'BUF': 'LAC', 'SDC': 'LAC', 'LAC': 'LAC',
    'CHA': 'CHA', 'CHH': 'CHA', 'CHO': 'CHA', 'CHI': 'CHI', 'CIN': 'SAC', 'KCO': 'SAC', 'KCK': 'SAC', 'SAC': 'SAC',
    'CLE': 'CLE', 'DAL': 'DAL', 'DEN': 'DEN', 'DET': 'DET', 'GSW': 'GSW', 'SFW': 'GSW', 'HOU': 'HOU', 'SDR': 'HOU',
    'IND': 'IND', 'LAL': 'LAL', 'MEM': 'MEM', 'VAN': 'MEM', 'MIA': 'MIA', 'MIL': 'MIL', 'MIN': 'MIN',
    'NOH': 'NOP', 'NOK': 'NOP', 'NOP': 'NOP', 'NOJ': 'UTA', 'UTA': 'UTA', 'NYK': 'NYK', 'OKC': 'OKC', 'SEA': 'OKC',
    'ORL': 'ORL', 'PHI': 'PHI', 'PHO': 'PHX', 'POR': 'POR', 'SAS': 'SAS', 'TOR': 'TOR',
    # pre-1966 clubs (only met when matching legends' early stints)
    'PHW': 'GSW', 'MNL': 'LAL', 'SYR': 'PHI', 'ROC': 'SAC', 'FTW': 'DET', 'MLH': 'ATL', 'TRI': 'ATL', 'CHP': 'WAS', 'CHZ': 'WAS',
}

NICKS = ['Trail Blazers', '76ers', 'SuperSonics', 'Timberwolves', 'Mavericks', 'Cavaliers', 'Grizzlies', 'Clippers', 'Warriors',
         'Pelicans', 'Hornets', 'Bobcats', 'Celtics', 'Bullets', 'Wizards', 'Rockets', 'Nuggets', 'Pistons', 'Raptors', 'Thunder',
         'Knicks', 'Lakers', 'Royals', 'Braves', 'Pacers', 'Hawks', 'Bulls', 'Kings', 'Bucks', 'Spurs', 'Magic', 'Heat', 'Nets', 'Jazz', 'Suns']


def split_name(full):
    for n in NICKS:
        if full.endswith(' ' + n):
            return full[:-len(n) - 1], n
    raise ValueError(full)


def division(tid, s):
    """(conf, div) for the dataset team id in the season ending in year s."""
    f = FR[tid]
    if s <= 1970:   # two divisions, no conferences
        if s == 1966:
            east = {'BOS', 'SAC', 'NYK', 'PHI'}
        elif s == 1967:
            east = {'WAS', 'BOS', 'SAC', 'NYK', 'PHI'}
        elif s == 1968:
            east = {'WAS', 'BOS', 'SAC', 'DET', 'NYK', 'PHI'}
        else:
            east = {'WAS', 'BOS', 'SAC', 'DET', 'MIL', 'NYK', 'PHI'}
        return ('East', 'Eastern') if f in east else ('West', 'Western')
    if s <= 2004:   # four divisions
        if s <= 1972:
            d = {'Atlantic': 'BOS LAC NYK PHI', 'Central': 'ATL WAS SAC CLE', 'Midwest': 'CHI DET MIL PHX', 'Pacific': 'LAL POR HOU OKC GSW'}
        elif s <= 1974:
            d = {'Atlantic': 'BOS LAC NYK PHI', 'Central': 'ATL WAS CLE HOU', 'Midwest': 'CHI DET SAC MIL', 'Pacific': 'GSW LAL PHX POR OKC'}
        elif s <= 1976:
            d = {'Atlantic': 'BOS LAC NYK PHI', 'Central': 'ATL WAS CLE HOU UTA', 'Midwest': 'CHI DET SAC MIL', 'Pacific': 'GSW LAL PHX POR OKC'}
        elif s <= 1978:
            d = {'Atlantic': 'BOS LAC NYK BKN PHI', 'Central': 'ATL CLE HOU UTA SAS WAS', 'Midwest': 'CHI DEN DET IND SAC MIL', 'Pacific': 'GSW LAL PHX POR OKC'}
        elif s == 1979:
            d = {'Atlantic': 'BOS BKN NYK PHI WAS', 'Central': 'ATL CLE DET HOU UTA SAS', 'Midwest': 'CHI DEN IND SAC MIL', 'Pacific': 'GSW LAL PHX POR LAC OKC'}
        elif s == 1980:
            d = {'Atlantic': 'BOS BKN NYK PHI WAS', 'Central': 'ATL CLE DET HOU IND SAS', 'Midwest': 'CHI DEN SAC MIL UTA', 'Pacific': 'GSW LAL PHX POR LAC OKC'}
        elif s <= 1988:
            d = {'Atlantic': 'BOS BKN NYK PHI WAS', 'Central': 'ATL CHI CLE DET IND MIL', 'Midwest': 'DAL DEN HOU SAC SAS UTA', 'Pacific': 'GSW LAL PHX POR LAC OKC'}
        elif s == 1989:
            d = {'Atlantic': 'BOS CHA BKN NYK PHI WAS', 'Central': 'ATL CHI CLE DET IND MIL', 'Midwest': 'DAL DEN HOU MIA SAS UTA', 'Pacific': 'GSW LAC LAL PHX POR SAC OKC'}
        elif s == 1990:
            d = {'Atlantic': 'BOS MIA BKN NYK PHI WAS', 'Central': 'ATL CHI CLE DET IND MIL ORL', 'Midwest': 'CHA DAL DEN HOU MIN SAS UTA', 'Pacific': 'GSW LAC LAL PHX POR SAC OKC'}
        elif s == 1991:
            d = {'Atlantic': 'BOS MIA BKN NYK PHI WAS', 'Central': 'ATL CHA CHI CLE DET IND MIL', 'Midwest': 'DAL DEN HOU MIN ORL SAS UTA', 'Pacific': 'GSW LAC LAL PHX POR SAC OKC'}
        else:   # 1992-2004 (Toronto to the Central and Vancouver to the Midwest in 1996; the Hornets stay Central as New Orleans in 2003-04)
            d = {'Atlantic': 'BOS MIA BKN NYK ORL PHI WAS', 'Central': 'ATL CHA CHI CLE DET IND MIL TOR NOP', 'Midwest': 'DAL DEN HOU MIN SAS UTA MEM', 'Pacific': 'GSW LAC LAL PHX POR SAC OKC'}
        for name, teams in d.items():
            if f in teams.split():
                return ('East' if name in ('Atlantic', 'Central') else 'West'), name
        raise ValueError((tid, s))
    d = {'Atlantic': 'BOS BKN NYK PHI TOR', 'Central': 'CHI CLE DET IND MIL', 'Southeast': 'ATL CHA MIA ORL WAS',
         'Northwest': 'DEN MIN POR OKC UTA', 'Pacific': 'GSW LAC LAL PHX SAC', 'Southwest': 'DAL HOU MEM NOP SAS'}
    for name, teams in d.items():
        if f in teams.split():
            return ('East' if name in ('Atlantic', 'Central', 'Southeast') else 'West'), name
    raise ValueError((tid, s))


def fmt(s):
    """Regular-season length and playoff format for the season ending in year s."""
    games = 80 if s == 1966 else 81 if s == 1967 else 50 if s == 1999 else 66 if s == 2012 else 82
    notes = ''
    by = 'conference'
    if s == 1966:
        by, n = 'division', 3
        rounds = [('Division Semifinals', 5), ('Division Finals', 7), ('NBA Finals', 7)]
        notes = 'Three teams per division; each division winner had a bye to the Division Finals.'
    elif s == 1967:
        by, n = 'division', 4
        rounds = [('Division Semifinals', 5), ('Division Finals', 7), ('NBA Finals', 7)]
    elif s <= 1970:
        by, n = 'division', 4
        rounds = [('Division Semifinals', 7), ('Division Finals', 7), ('NBA Finals', 7)]
    elif s <= 1974:
        n = 4
        rounds = [('Conference Semifinals', 7), ('Conference Finals', 7), ('NBA Finals', 7)]
        if s <= 1972:
            notes = 'The two division winners and two runners-up in each conference.'
    elif s <= 1976:
        n = 5
        rounds = [('First Round', 3), ('Conference Semifinals', 7), ('Conference Finals', 7), ('NBA Finals', 7)]
        notes = 'Five teams per conference; the fourth and fifth seeds played a best-of-three First Round, the top three had byes.'
    elif s <= 1983:
        n = 6
        rounds = [('First Round', 3), ('Conference Semifinals', 7), ('Conference Finals', 7), ('NBA Finals', 7)]
        notes = 'Six teams per conference; the two division winners had First Round byes.'
    elif s <= 2002:
        n = 8
        rounds = [('First Round', 5), ('Conference Semifinals', 7), ('Conference Finals', 7), ('NBA Finals', 7)]
    else:
        n = 8
        rounds = [('First Round', 7), ('Conference Semifinals', 7), ('Conference Finals', 7), ('NBA Finals', 7)]
    if s == 1999:
        notes = 'Lockout season: 50 games, no All-Star Game.'
    if s == 2012:
        notes = 'Lockout season: 66 games.'
    if s == 2020:
        games = 72
        notes = 'Season stopped in March 2020 and finished in the Orlando bubble: teams played 63 to 75 games (82 were scheduled). A play-in decided the West eighth seed.'
    return {'games': games, 'playoffTeams': n, 'by': by, 'rounds': [{'name': a, 'bestOf': b} for a, b in rounds], 'threePoint': s >= 1980, 'notes': notes}


CHAMPS = {1966: 'BOS', 1967: 'PHI', 1968: 'BOS', 1969: 'BOS', 1970: 'NYK', 1971: 'MIL', 1972: 'LAL', 1973: 'NYK', 1974: 'BOS', 1975: 'GSW',
          1976: 'BOS', 1977: 'POR', 1978: 'WSB', 1979: 'SEA', 1980: 'LAL', 1981: 'BOS', 1982: 'LAL', 1983: 'PHI', 1984: 'BOS', 1985: 'LAL',
          1986: 'BOS', 1987: 'LAL', 1988: 'LAL', 1989: 'DET', 1990: 'DET', 1991: 'CHI', 1992: 'CHI', 1993: 'CHI', 1994: 'HOU', 1995: 'HOU',
          1996: 'CHI', 1997: 'CHI', 1998: 'CHI', 1999: 'SAS', 2000: 'LAL', 2001: 'LAL', 2002: 'LAL', 2003: 'SAS', 2004: 'DET', 2005: 'SAS',
          2006: 'MIA', 2007: 'SAS', 2008: 'BOS', 2009: 'LAL', 2010: 'LAL', 2011: 'DAL', 2012: 'MIA', 2013: 'MIA', 2014: 'SAS', 2015: 'GSW',
          2016: 'CLE', 2017: 'GSW', 2018: 'GSW', 2019: 'TOR', 2020: 'LAL'}

# Finals MVP by dataset player_id (the award began in 1969)
FINALS_MVP = {1969: 'westje01', 1970: 'reedwi01', 1971: 'abdulka01', 1972: 'chambwi01', 1973: 'reedwi01', 1974: 'havlijo01', 1975: 'barryri01',
              1976: 'whitejo01', 1977: 'waltobi01', 1978: 'unselwe01', 1979: 'johnsde01', 1980: 'johnsma02', 1981: 'maxwece01', 1982: 'johnsma02',
              1983: 'malonmo01', 1984: 'birdla01', 1985: 'abdulka01', 1986: 'birdla01', 1987: 'johnsma02', 1988: 'worthja01', 1989: 'dumarjo01',
              1990: 'thomais01', 1991: 'jordami01', 1992: 'jordami01', 1993: 'jordami01', 1994: 'olajuha01', 1995: 'olajuha01', 1996: 'jordami01',
              1997: 'jordami01', 1998: 'jordami01', 1999: 'duncati01', 2000: 'onealsh01', 2001: 'onealsh01', 2002: 'onealsh01', 2003: 'duncati01',
              2004: 'billuch01', 2005: 'duncati01', 2006: 'wadedw01', 2007: 'parketo01', 2008: 'piercpa01', 2009: 'bryanko01', 2010: 'bryanko01',
              2011: 'nowitdi01', 2012: 'jamesle01', 2013: 'jamesle01', 2014: 'leonaka01', 2015: 'iguodan01', 2016: 'jamesle01', 2017: 'duranke01',
              2018: 'duranke01', 2019: 'leonaka01', 2020: 'jamesle01'}
FINALS_MVP_NAMES = {'westje01': 'Jerry West', 'reedwi01': 'Willis Reed', 'abdulka01': 'Kareem Abdul-Jabbar', 'chambwi01': 'Wilt Chamberlain',
                    'havlijo01': 'John Havlicek', 'barryri01': 'Rick Barry', 'whitejo01': 'Jo Jo White', 'waltobi01': 'Bill Walton',
                    'unselwe01': 'Wes Unseld', 'johnsde01': 'Dennis Johnson', 'johnsma02': 'Magic Johnson', 'maxwece01': 'Cedric Maxwell',
                    'malonmo01': 'Moses Malone', 'birdla01': 'Larry Bird', 'worthja01': 'James Worthy', 'dumarjo01': 'Joe Dumars',
                    'thomais01': 'Isiah Thomas', 'jordami01': 'Michael Jordan', 'olajuha01': 'Hakeem Olajuwon', 'duncati01': 'Tim Duncan',
                    'onealsh01': "Shaquille O'Neal", 'billuch01': 'Chauncey Billups', 'wadedw01': 'Dwyane Wade', 'parketo01': 'Tony Parker',
                    'piercpa01': 'Paul Pierce', 'bryanko01': 'Kobe Bryant', 'nowitdi01': 'Dirk Nowitzki', 'jamesle01': 'LeBron James',
                    'leonaka01': 'Kawhi Leonard', 'iguodan01': 'Andre Iguodala', 'duranke01': 'Kevin Durant'}

# era colors: franchise -> [(last season this look applies to, primary, secondary), ...] in time order
COLORS = {
    'ATL': [(1970, '#C8102E', '#FFFFFF'), (1972, '#0057B8', '#78BE20'), (1992, '#E03A3E', '#FFFFFF'), (2007, '#E03A3E', '#FFCD00'), (2015, '#002B5C', '#E03A3E'), (9999, '#E03A3E', '#C1D32F')],
    'BOS': [(9999, '#007A33', '#FFFFFF')],
    'BKN': [(1990, '#C8102E', '#002A60'), (1997, '#002A60', '#C8102E'), (2012, '#002A60', '#CD1041'), (9999, '#000000', '#FFFFFF')],
    'LAC': [(1973, '#000000', '#FF6A13'), (1978, '#6CACE4', '#FFFFFF'), (1984, '#6CACE4', '#FF6A13'), (9999, '#C8102E', '#1D428A')],
    'CHA': [(2002, '#00778B', '#280071'), (2012, '#F26532', '#2E5A8B'), (2014, '#002B5C', '#F26532'), (9999, '#1D1160', '#00788C')],
    'CHI': [(9999, '#CE1141', '#000000')],
    'CLE': [(1983, '#860038', '#FDBB30'), (1994, '#E35205', '#00205B'), (2003, '#000000', '#5C88DA'), (2010, '#860038', '#FDBB30'), (9999, '#6F263D', '#FFB81C')],
    'DAL': [(2001, '#0050B5', '#007A53'), (9999, '#00538C', '#B8C4CA')],
    'DEN': [(1981, '#1D428A', '#C8102E'), (1993, '#1D428A', '#FFC72C'), (2003, '#0E2240', '#B9975B'), (2018, '#5091CD', '#FDB927'), (9999, '#0E2240', '#FEC524')],
    'DET': [(1996, '#1D42BA', '#C8102E'), (2001, '#00788C', '#8D1B3D'), (9999, '#C8102E', '#1D42BA')],
    'GSW': [(1997, '#1D428A', '#FFC72C'), (2010, '#002B5C', '#F58426'), (9999, '#1D428A', '#FFC72C')],
    'HOU': [(1971, '#00805A', '#FFC72C'), (1995, '#CE1141', '#FFC72C'), (2003, '#002B5C', '#CE1141'), (9999, '#CE1141', '#000000')],
    'IND': [(9999, '#002D62', '#FDBB30')],
    'LAL': [(1967, '#1D428A', '#FFFFFF'), (9999, '#552583', '#FDB927')],
    'MEM': [(2004, '#00B2A9', '#E43C40'), (9999, '#12173F', '#5D76A9')],
    'MIA': [(9999, '#98002E', '#F9A01B')],
    'MIL': [(1993, '#00471B', '#C8102E'), (2006, '#702F8A', '#00471B'), (2015, '#00471B', '#C8102E'), (9999, '#00471B', '#EEE1C6')],
    'MIN': [(1996, '#0050B5', '#00843D'), (2017, '#005083', '#00A94F'), (9999, '#0C2340', '#78BE20')],
    'NOP': [(2008, '#00778B', '#FDB927'), (2013, '#0093B2', '#FDB927'), (9999, '#0C2340', '#C8102E')],
    'UTA': [(1996, '#5F259F', '#FFC72C'), (2004, '#3E2680', '#00A9B8'), (2010, '#002B5C', '#6CAEDF'), (9999, '#002B5C', '#F9A01B')],
    'NYK': [(9999, '#006BB6', '#F58426')],
    'OKC': [(1995, '#00653A', '#FFC200'), (2001, '#00542E', '#A1343C'), (2008, '#00653A', '#FFC200'), (9999, '#007AC1', '#EF3B24')],
    'ORL': [(1998, '#0077C0', '#000000'), (9999, '#0077C0', '#C4CED4')],
    'PHI': [(1977, '#006BB6', '#ED174C'), (1997, '#D0103A', '#003DA5'), (2009, '#000000', '#C5B358'), (9999, '#006BB6', '#ED174C')],
    'PHX': [(1992, '#5F259F', '#FF8200'), (9999, '#1D1160', '#E56020')],
    'POR': [(9999, '#E03A3E', '#000000')],
    'SAC': [(1985, '#0033A0', '#C8102E'), (1994, '#0077C0', '#C8102E'), (2016, '#5A2D81', '#000000'), (9999, '#5A2D81', '#63727A')],
    'SAS': [(9999, '#000000', '#C4CED4')],
    'TOR': [(2003, '#753BBD', '#CE1141'), (9999, '#CE1141', '#000000')],
    'WAS': [(1968, '#0033A0', '#FF6A13'), (1997, '#E31837', '#002B5C'), (2011, '#0C2340', '#BC9B6A'), (9999, '#002B5C', '#E31837')],
}


def colors(tid, s):
    for last, c1, c2 in COLORS[FR[tid]]:
        if s <= last:
            return c1, c2
    raise ValueError((tid, s))


# ───────────────────────── names and schools as they were at the time ─────────────────────────
# the name a player is listed under in the files (the dataset uses each man's latest legal name)
NAME = {'kanteen01': 'Enes Kanter', 'artesro01': 'Ron Artest'}
# what he was called then: dataset player_id -> [(first season, last season, name)], seasons are END years, inclusive
AKA = {
    'abdulka01': [(1970, 1971, 'Lew Alcindor')],            # took the name Kareem Abdul-Jabbar in 1971
    'artesro01': [(2012, 2017, 'Metta World Peace')],       # Ron Artest through 2010-11
    'freewo01': [(1976, 1981, 'Lloyd Free')],               # World B. Free from December 1981
    'olajuha01': [(1985, 1991, 'Akeem Olajuwon')],          # added the H in March 1991
    'abdulza01': [(1969, 1976, 'Don Smith')],
    'wilkeja01': [(1975, 1975, 'Keith Wilkes')],
    'abdulma01': [(1973, 1974, 'Mahdi Abdul-Rahman')],      # Walt Hazzard's last two seasons
    'hilarne01': [(2003, 2003, 'Nenê Hilário')],
    'pendeje02': [(2010, 2013, 'Jeff Pendergraph')],
    'delebi01': [(1992, 1998, 'Brian Williams')],
    'abdulta01': [(1998, 1998, 'Olivier Saint-Jean')],
    'willima01': [(2004, 2005, 'Maurice Williams')],        # (approximate: box scores moved to "Mo" around 2005-06)
}

# territorial picks (the rule ended after the 1965 draft): taken before the first round, so they carry pick 0, round 0
TERRITORIAL = {1949: ['Ed Macauley', 'Vern Mikkelsen'], 1950: ['Paul Arizin'], 1951: ['Myer Skoog'], 1952: ['Bill Mlkvy'], 1953: ['Ernie Beck', 'Walter Dukes'],
               1955: ['Dick Garmaker', 'Tom Gola'], 1956: ['Tom Heinsohn'], 1958: ['Guy Rodgers'], 1959: ['Wilt Chamberlain', 'Bob Ferry'], 1960: ['Oscar Robertson'],
               1962: ['Dave DeBusschere', 'Jerry Lucas'], 1963: ['Tom Thacker'], 1964: ['Walt Hazzard', 'George Wilson'], 1965: ['Bill Bradley', 'Bill Buntin', 'Gail Goodrich']}

# the dataset's (modern) school string -> [(last draft year the old name applies, name then), ...]; None = always
COLLEGE_THEN = {
    'University of Texas Rio Grande Valley': [(1989, 'Pan American'), (2015, 'Texas-Pan American')],
    'University of North Texas': [(1988, 'North Texas State'), (9999, 'North Texas')],
    'Missouri State': [(2005, 'Southwest Missouri State')],
    'West Texas A&M University': [(1993, 'West Texas State'), (9999, 'West Texas A&M')],
    'Texas-El Paso': [(1967, 'Texas Western')],
    'Memphis': [(1994, 'Memphis State')],
    'Louisiana': [(1999, 'Southwestern Louisiana')],
    'Louisiana-Monroe': [(1999, 'Northeast Louisiana')],
    'Lamar': [(1971, 'Lamar Tech')],
    'Texas State University': [(2003, 'Southwest Texas State'), (9999, 'Texas State')],
    'Truman State University': [(1996, 'Northeast Missouri State'), (9999, 'Truman State')],
    'Detroit Mercy': [(1990, 'Detroit')],
    'UNLV': [(1969, 'Nevada Southern')],
    'UT Arlington': [(1967, 'Arlington State')],
    'Loyola Marymount': [(1973, 'Loyola (CA)')],
    'NC Central': [(1969, 'North Carolina College')],
    'University of Arkansas at Pine Bluff': [(1972, 'Arkansas AM&N'), (9999, 'Arkansas-Pine Bluff')],
    'University of Maryland Eastern Shore': [(1970, 'Maryland State'), (9999, 'Maryland-Eastern Shore')],
    'University of Southern Colorado': [(1975, 'Southern Colorado State'), (9999, 'Southern Colorado')],
    'Little Rock': [(2015, 'Arkansas-Little Rock')],
    'Oklahoma State': [(1957, 'Oklahoma A&M')],
    'Colorado State': [(1957, 'Colorado A&M')],
    'Cal State Long Beach': [(9999, 'Long Beach State')],
    'Manhattan University': [(9999, 'Manhattan')],
}


def college_then(name, draft_year):
    """The school's name when he was drafted (or came into the league)."""
    if not name:
        return name
    for last, then in COLLEGE_THEN.get(name, []):
        if draft_year is None or draft_year <= last:
            return then
    return name
