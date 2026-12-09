import type { Market } from "@/lib/types";

export type SportsEntityKind = "club" | "athlete" | "competition";

export interface SportsEntity {
  id: string;
  name: string;
  sport: Market["sport"];
  league: string;
  kind: SportsEntityKind;
  aliases: string[];
}

export interface SuggestedMarketDraft {
  question: string;
  league: string;
  oracleAdapter: string;
}

export const SPORTS_ENTITIES: readonly SportsEntity[] = [
  // ── Football Clubs (40) ────────────────────────────────────────────────────
  { id: "club-arsenal", name: "Arsenal", sport: "football", league: "Premier League", kind: "club", aliases: ["Arsenal", "Arsenal FC", "Gunners"] },
  { id: "club-man-city", name: "Manchester City", sport: "football", league: "Premier League", kind: "club", aliases: ["Manchester City", "Man City", "MCFC"] },
  { id: "club-liverpool", name: "Liverpool", sport: "football", league: "Premier League", kind: "club", aliases: ["Liverpool", "Liverpool FC", "LFC"] },
  { id: "club-chelsea", name: "Chelsea", sport: "football", league: "Premier League", kind: "club", aliases: ["Chelsea", "Chelsea FC"] },
  { id: "club-man-utd", name: "Manchester United", sport: "football", league: "Premier League", kind: "club", aliases: ["Manchester United", "Man Utd", "Man United", "MUFC", "Red Devils"] },
  { id: "club-tottenham", name: "Tottenham Hotspur", sport: "football", league: "Premier League", kind: "club", aliases: ["Tottenham", "Tottenham Hotspur", "Spurs"] },
  { id: "club-newcastle", name: "Newcastle United", sport: "football", league: "Premier League", kind: "club", aliases: ["Newcastle", "Newcastle United", "Magpies", "NUFC"] },
  { id: "club-aston-villa", name: "Aston Villa", sport: "football", league: "Premier League", kind: "club", aliases: ["Aston Villa", "Villans", "AVFC"] },
  { id: "club-brighton", name: "Brighton", sport: "football", league: "Premier League", kind: "club", aliases: ["Brighton", "Brighton & Hove Albion", "Seagulls"] },
  { id: "club-west-ham", name: "West Ham United", sport: "football", league: "Premier League", kind: "club", aliases: ["West Ham", "West Ham United", "Hammers"] },
  { id: "club-everton", name: "Everton", sport: "football", league: "Premier League", kind: "club", aliases: ["Everton", "Toffees"] },
  { id: "club-nottingham-forest", name: "Nottingham Forest", sport: "football", league: "Premier League", kind: "club", aliases: ["Nottingham Forest", "Nottm Forest"] },
  { id: "club-crystal-palace", name: "Crystal Palace", sport: "football", league: "Premier League", kind: "club", aliases: ["Crystal Palace", "Palace"] },
  { id: "club-fulham", name: "Fulham", sport: "football", league: "Premier League", kind: "club", aliases: ["Fulham", "Cottagers"] },
  { id: "club-bournemouth", name: "AFC Bournemouth", sport: "football", league: "Premier League", kind: "club", aliases: ["Bournemouth", "AFC Bournemouth", "Cherries"] },
  { id: "club-brentford", name: "Brentford", sport: "football", league: "Premier League", kind: "club", aliases: ["Brentford"] },
  { id: "club-wolves", name: "Wolverhampton Wanderers", sport: "football", league: "Premier League", kind: "club", aliases: ["Wolverhampton", "Wolverhampton Wanderers", "Wolves"] },
  { id: "club-real-madrid", name: "Real Madrid", sport: "football", league: "La Liga", kind: "club", aliases: ["Real Madrid", "Los Blancos"] },
  { id: "club-barcelona", name: "FC Barcelona", sport: "football", league: "La Liga", kind: "club", aliases: ["Barcelona", "FC Barcelona", "Barca", "Blaugrana"] },
  { id: "club-atletico-madrid", name: "Atletico Madrid", sport: "football", league: "La Liga", kind: "club", aliases: ["Atletico Madrid", "Atletico", "Atleti"] },
  { id: "club-sevilla", name: "Sevilla", sport: "football", league: "La Liga", kind: "club", aliases: ["Sevilla", "Sevilla FC"] },
  { id: "club-athletic-bilbao", name: "Athletic Bilbao", sport: "football", league: "La Liga", kind: "club", aliases: ["Athletic Bilbao", "Athletic Club"] },
  { id: "club-real-sociedad", name: "Real Sociedad", sport: "football", league: "La Liga", kind: "club", aliases: ["Real Sociedad"] },
  { id: "club-villarreal", name: "Villarreal", sport: "football", league: "La Liga", kind: "club", aliases: ["Villarreal"] },
  { id: "club-inter-milan", name: "Inter Milan", sport: "football", league: "Serie A", kind: "club", aliases: ["Inter Milan", "Inter", "Nerazzurri"] },
  { id: "club-ac-milan", name: "AC Milan", sport: "football", league: "Serie A", kind: "club", aliases: ["AC Milan", "Rossoneri"] },
  { id: "club-juventus", name: "Juventus", sport: "football", league: "Serie A", kind: "club", aliases: ["Juventus", "Juve", "Bianconeri"] },
  { id: "club-napoli", name: "Napoli", sport: "football", league: "Serie A", kind: "club", aliases: ["Napoli", "SSC Napoli"] },
  { id: "club-as-roma", name: "AS Roma", sport: "football", league: "Serie A", kind: "club", aliases: ["AS Roma", "Roma"] },
  { id: "club-atalanta", name: "Atalanta", sport: "football", league: "Serie A", kind: "club", aliases: ["Atalanta"] },
  { id: "club-lazio", name: "Lazio", sport: "football", league: "Serie A", kind: "club", aliases: ["Lazio"] },
  { id: "club-bayern-munich", name: "Bayern Munich", sport: "football", league: "Bundesliga", kind: "club", aliases: ["Bayern Munich", "Bayern", "FC Bayern"] },
  { id: "club-borussia-dortmund", name: "Borussia Dortmund", sport: "football", league: "Bundesliga", kind: "club", aliases: ["Borussia Dortmund", "Dortmund", "BVB"] },
  { id: "club-bayer-leverkusen", name: "Bayer Leverkusen", sport: "football", league: "Bundesliga", kind: "club", aliases: ["Bayer Leverkusen", "Leverkusen"] },
  { id: "club-rb-leipzig", name: "RB Leipzig", sport: "football", league: "Bundesliga", kind: "club", aliases: ["RB Leipzig", "Leipzig"] },
  { id: "club-psg", name: "Paris Saint-Germain", sport: "football", league: "Ligue 1", kind: "club", aliases: ["Paris Saint-Germain", "Paris SG", "PSG"] },
  { id: "club-marseille", name: "Olympique Marseille", sport: "football", league: "Ligue 1", kind: "club", aliases: ["Marseille", "Olympique Marseille"] },
  { id: "club-monaco", name: "AS Monaco", sport: "football", league: "Ligue 1", kind: "club", aliases: ["AS Monaco", "Monaco"] },
  { id: "club-benfica", name: "Benfica", sport: "football", league: "Primeira Liga", kind: "club", aliases: ["Benfica", "SL Benfica"] },
  { id: "club-porto", name: "FC Porto", sport: "football", league: "Primeira Liga", kind: "club", aliases: ["FC Porto", "Porto"] },
  { id: "club-sporting-cp", name: "Sporting CP", sport: "football", league: "Primeira Liga", kind: "club", aliases: ["Sporting CP", "Sporting Lisbon"] },
  { id: "club-ajax", name: "Ajax", sport: "football", league: "Eredivisie", kind: "club", aliases: ["Ajax", "AFC Ajax"] },
  { id: "club-psv", name: "PSV Eindhoven", sport: "football", league: "Eredivisie", kind: "club", aliases: ["PSV", "PSV Eindhoven"] },
  { id: "club-celtic", name: "Celtic", sport: "football", league: "Scottish Premiership", kind: "club", aliases: ["Celtic", "Celtic FC"] },
  { id: "club-rangers", name: "Rangers", sport: "football", league: "Scottish Premiership", kind: "club", aliases: ["Rangers", "Rangers FC"] },
  { id: "club-inter-miami", name: "Inter Miami", sport: "football", league: "MLS", kind: "club", aliases: ["Inter Miami"] },

  // ── NBA Teams (24) ─────────────────────────────────────────────────────────
  { id: "nba-celtics", name: "Boston Celtics", sport: "basketball", league: "NBA", kind: "club", aliases: ["Boston Celtics", "Celtics"] },
  { id: "nba-lakers", name: "Los Angeles Lakers", sport: "basketball", league: "NBA", kind: "club", aliases: ["Los Angeles Lakers", "LA Lakers", "Lakers"] },
  { id: "nba-warriors", name: "Golden State Warriors", sport: "basketball", league: "NBA", kind: "club", aliases: ["Golden State Warriors", "Golden State", "Warriors", "GSW"] },
  { id: "nba-thunder", name: "Oklahoma City Thunder", sport: "basketball", league: "NBA", kind: "club", aliases: ["Oklahoma City Thunder", "Thunder", "OKC"] },
  { id: "nba-nuggets", name: "Denver Nuggets", sport: "basketball", league: "NBA", kind: "club", aliases: ["Denver Nuggets", "Nuggets"] },
  { id: "nba-knicks", name: "New York Knicks", sport: "basketball", league: "NBA", kind: "club", aliases: ["New York Knicks", "Knicks"] },
  { id: "nba-bucks", name: "Milwaukee Bucks", sport: "basketball", league: "NBA", kind: "club", aliases: ["Milwaukee Bucks", "Bucks"] },
  { id: "nba-76ers", name: "Philadelphia 76ers", sport: "basketball", league: "NBA", kind: "club", aliases: ["Philadelphia 76ers", "76ers", "Sixers"] },
  { id: "nba-heat", name: "Miami Heat", sport: "basketball", league: "NBA", kind: "club", aliases: ["Miami Heat"] },
  { id: "nba-mavericks", name: "Dallas Mavericks", sport: "basketball", league: "NBA", kind: "club", aliases: ["Dallas Mavericks", "Mavericks", "Mavs"] },
  { id: "nba-suns", name: "Phoenix Suns", sport: "basketball", league: "NBA", kind: "club", aliases: ["Phoenix Suns", "Suns"] },
  { id: "nba-cavaliers", name: "Cleveland Cavaliers", sport: "basketball", league: "NBA", kind: "club", aliases: ["Cleveland Cavaliers", "Cavaliers", "Cavs"] },
  { id: "nba-timberwolves", name: "Minnesota Timberwolves", sport: "basketball", league: "NBA", kind: "club", aliases: ["Minnesota Timberwolves", "Timberwolves", "T-Wolves"] },
  { id: "nba-clippers", name: "LA Clippers", sport: "basketball", league: "NBA", kind: "club", aliases: ["LA Clippers", "Los Angeles Clippers", "Clippers"] },
  { id: "nba-rockets", name: "Houston Rockets", sport: "basketball", league: "NBA", kind: "club", aliases: ["Houston Rockets", "Rockets"] },
  { id: "nba-spurs", name: "San Antonio Spurs", sport: "basketball", league: "NBA", kind: "club", aliases: ["San Antonio Spurs", "Spurs"] },
  { id: "nba-pacers", name: "Indiana Pacers", sport: "basketball", league: "NBA", kind: "club", aliases: ["Indiana Pacers", "Pacers"] },
  { id: "nba-magic", name: "Orlando Magic", sport: "basketball", league: "NBA", kind: "club", aliases: ["Orlando Magic"] },
  { id: "nba-grizzlies", name: "Memphis Grizzlies", sport: "basketball", league: "NBA", kind: "club", aliases: ["Memphis Grizzlies", "Grizzlies"] },
  { id: "nba-kings", name: "Sacramento Kings", sport: "basketball", league: "NBA", kind: "club", aliases: ["Sacramento Kings"] },
  { id: "nba-hawks", name: "Atlanta Hawks", sport: "basketball", league: "NBA", kind: "club", aliases: ["Atlanta Hawks", "Hawks"] },
  { id: "nba-bulls", name: "Chicago Bulls", sport: "basketball", league: "NBA", kind: "club", aliases: ["Chicago Bulls", "Bulls"] },
  { id: "nba-nets", name: "Brooklyn Nets", sport: "basketball", league: "NBA", kind: "club", aliases: ["Brooklyn Nets"] },
  { id: "nba-pistons", name: "Detroit Pistons", sport: "basketball", league: "NBA", kind: "club", aliases: ["Detroit Pistons", "Pistons"] },

  // ── F1 Teams & Drivers (21) ────────────────────────────────────────────────
  { id: "f1-red-bull", name: "Red Bull Racing", sport: "motorsport", league: "Formula 1", kind: "club", aliases: ["Red Bull Racing", "Red Bull"] },
  { id: "f1-ferrari", name: "Scuderia Ferrari", sport: "motorsport", league: "Formula 1", kind: "club", aliases: ["Scuderia Ferrari", "Ferrari"] },
  { id: "f1-mclaren", name: "McLaren", sport: "motorsport", league: "Formula 1", kind: "club", aliases: ["McLaren", "McLaren F1"] },
  { id: "f1-mercedes", name: "Mercedes-AMG F1", sport: "motorsport", league: "Formula 1", kind: "club", aliases: ["Mercedes-AMG", "Mercedes F1", "Mercedes"] },
  { id: "f1-aston-martin", name: "Aston Martin F1", sport: "motorsport", league: "Formula 1", kind: "club", aliases: ["Aston Martin"] },
  { id: "f1-williams", name: "Williams Racing", sport: "motorsport", league: "Formula 1", kind: "club", aliases: ["Williams Racing", "Williams F1"] },
  { id: "f1-alpine", name: "Alpine F1", sport: "motorsport", league: "Formula 1", kind: "club", aliases: ["Alpine F1", "Alpine"] },
  { id: "f1-haas", name: "Haas F1", sport: "motorsport", league: "Formula 1", kind: "club", aliases: ["Haas F1", "Haas"] },
  { id: "driver-verstappen", name: "Max Verstappen", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Max Verstappen", "Verstappen"] },
  { id: "driver-norris", name: "Lando Norris", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Lando Norris", "Norris"] },
  { id: "driver-hamilton", name: "Lewis Hamilton", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Lewis Hamilton", "Hamilton"] },
  { id: "driver-leclerc", name: "Charles Leclerc", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Charles Leclerc", "Leclerc"] },
  { id: "driver-piastri", name: "Oscar Piastri", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Oscar Piastri", "Piastri"] },
  { id: "driver-russell", name: "George Russell", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["George Russell", "Russell"] },
  { id: "driver-sainz", name: "Carlos Sainz", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Carlos Sainz", "Sainz"] },
  { id: "driver-alonso", name: "Fernando Alonso", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Fernando Alonso", "Alonso"] },
  { id: "driver-antonelli", name: "Kimi Antonelli", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Kimi Antonelli", "Andrea Kimi Antonelli", "Antonelli"] },
  { id: "driver-tsunoda", name: "Yuki Tsunoda", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Yuki Tsunoda", "Tsunoda"] },
  { id: "driver-albon", name: "Alex Albon", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Alex Albon", "Albon"] },
  { id: "driver-gasly", name: "Pierre Gasly", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Pierre Gasly", "Gasly"] },
  { id: "driver-lawson", name: "Liam Lawson", sport: "motorsport", league: "Formula 1", kind: "athlete", aliases: ["Liam Lawson", "Lawson"] },

  // ── Tennis Stars (15) ──────────────────────────────────────────────────────
  { id: "tennis-alcaraz", name: "Carlos Alcaraz", sport: "tennis", league: "ATP Tour", kind: "athlete", aliases: ["Carlos Alcaraz", "Alcaraz"] },
  { id: "tennis-sinner", name: "Jannik Sinner", sport: "tennis", league: "ATP Tour", kind: "athlete", aliases: ["Jannik Sinner", "Sinner"] },
  { id: "tennis-djokovic", name: "Novak Djokovic", sport: "tennis", league: "ATP Tour", kind: "athlete", aliases: ["Novak Djokovic", "Djokovic", "Nole"] },
  { id: "tennis-zverev", name: "Alexander Zverev", sport: "tennis", league: "ATP Tour", kind: "athlete", aliases: ["Alexander Zverev", "Zverev"] },
  { id: "tennis-swiatek", name: "Iga Swiatek", sport: "tennis", league: "WTA Tour", kind: "athlete", aliases: ["Iga Swiatek", "Swiatek"] },
  { id: "tennis-sabalenka", name: "Aryna Sabalenka", sport: "tennis", league: "WTA Tour", kind: "athlete", aliases: ["Aryna Sabalenka", "Sabalenka"] },
  { id: "tennis-gauff", name: "Coco Gauff", sport: "tennis", league: "WTA Tour", kind: "athlete", aliases: ["Coco Gauff", "Gauff"] },
  { id: "tennis-medvedev", name: "Daniil Medvedev", sport: "tennis", league: "ATP Tour", kind: "athlete", aliases: ["Daniil Medvedev", "Medvedev"] },
  { id: "tennis-fritz", name: "Taylor Fritz", sport: "tennis", league: "ATP Tour", kind: "athlete", aliases: ["Taylor Fritz", "Fritz"] },
  { id: "tennis-draper", name: "Jack Draper", sport: "tennis", league: "ATP Tour", kind: "athlete", aliases: ["Jack Draper", "Draper"] },
  { id: "tennis-shelton", name: "Ben Shelton", sport: "tennis", league: "ATP Tour", kind: "athlete", aliases: ["Ben Shelton", "Shelton"] },
  { id: "tennis-rune", name: "Holger Rune", sport: "tennis", league: "ATP Tour", kind: "athlete", aliases: ["Holger Rune", "Rune"] },
  { id: "tennis-tsitsipas", name: "Stefanos Tsitsipas", sport: "tennis", league: "ATP Tour", kind: "athlete", aliases: ["Stefanos Tsitsipas", "Tsitsipas"] },
  { id: "tennis-rybakina", name: "Elena Rybakina", sport: "tennis", league: "WTA Tour", kind: "athlete", aliases: ["Elena Rybakina", "Rybakina"] },
  { id: "tennis-pegula", name: "Jessica Pegula", sport: "tennis", league: "WTA Tour", kind: "athlete", aliases: ["Jessica Pegula", "Pegula"] },

  // ── Football Stars (18) ────────────────────────────────────────────────────
  { id: "foot-haaland", name: "Erling Haaland", sport: "football", league: "Premier League", kind: "athlete", aliases: ["Erling Haaland", "Haaland"] },
  { id: "foot-mbappe", name: "Kylian Mbappe", sport: "football", league: "La Liga", kind: "athlete", aliases: ["Kylian Mbappe", "Mbappe"] },
  { id: "foot-saka", name: "Bukayo Saka", sport: "football", league: "Premier League", kind: "athlete", aliases: ["Bukayo Saka", "Saka"] },
  { id: "foot-salah", name: "Mohamed Salah", sport: "football", league: "Premier League", kind: "athlete", aliases: ["Mohamed Salah", "Mo Salah", "Salah"] },
  { id: "foot-vinicius", name: "Vinicius Junior", sport: "football", league: "La Liga", kind: "athlete", aliases: ["Vinicius Junior", "Vinicius Jr", "Vinicius", "Vini Jr"] },
  { id: "foot-bellingham", name: "Jude Bellingham", sport: "football", league: "La Liga", kind: "athlete", aliases: ["Jude Bellingham", "Bellingham"] },
  { id: "foot-yamal", name: "Lamine Yamal", sport: "football", league: "La Liga", kind: "athlete", aliases: ["Lamine Yamal", "Yamal"] },
  { id: "foot-palmer", name: "Cole Palmer", sport: "football", league: "Premier League", kind: "athlete", aliases: ["Cole Palmer", "Palmer"] },
  { id: "foot-kane", name: "Harry Kane", sport: "football", league: "Bundesliga", kind: "athlete", aliases: ["Harry Kane", "Kane"] },
  { id: "foot-rice", name: "Declan Rice", sport: "football", league: "Premier League", kind: "athlete", aliases: ["Declan Rice"] },
  { id: "foot-rodri", name: "Rodri", sport: "football", league: "Premier League", kind: "athlete", aliases: ["Rodri"] },
  { id: "foot-foden", name: "Phil Foden", sport: "football", league: "Premier League", kind: "athlete", aliases: ["Phil Foden", "Foden"] },
  { id: "foot-odegaard", name: "Martin Odegaard", sport: "football", league: "Premier League", kind: "athlete", aliases: ["Martin Odegaard", "Odegaard"] },
  { id: "foot-isak", name: "Alexander Isak", sport: "football", league: "Premier League", kind: "athlete", aliases: ["Alexander Isak", "Isak"] },
  { id: "foot-wirtz", name: "Florian Wirtz", sport: "football", league: "Bundesliga", kind: "athlete", aliases: ["Florian Wirtz", "Wirtz"] },
  { id: "foot-musiala", name: "Jamal Musiala", sport: "football", league: "Bundesliga", kind: "athlete", aliases: ["Jamal Musiala", "Musiala"] },
  { id: "foot-lewandowski", name: "Robert Lewandowski", sport: "football", league: "La Liga", kind: "athlete", aliases: ["Robert Lewandowski", "Lewandowski"] },
  { id: "foot-messi", name: "Lionel Messi", sport: "football", league: "MLS", kind: "athlete", aliases: ["Lionel Messi", "Messi"] },

  // ── NBA Stars (14) ─────────────────────────────────────────────────────────
  { id: "nba-jokic", name: "Nikola Jokic", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Nikola Jokic", "Jokic"] },
  { id: "nba-lebron", name: "LeBron James", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["LeBron James", "LeBron"] },
  { id: "nba-curry", name: "Stephen Curry", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Stephen Curry", "Steph Curry", "Curry"] },
  { id: "nba-tatum", name: "Jayson Tatum", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Jayson Tatum", "Tatum"] },
  { id: "nba-sga", name: "Shai Gilgeous-Alexander", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Shai Gilgeous-Alexander", "Gilgeous-Alexander", "SGA"] },
  { id: "nba-doncic", name: "Luka Doncic", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Luka Doncic", "Doncic"] },
  { id: "nba-wembanyama", name: "Victor Wembanyama", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Victor Wembanyama", "Wembanyama", "Wemby"] },
  { id: "nba-giannis", name: "Giannis Antetokounmpo", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Giannis Antetokounmpo", "Giannis", "Antetokounmpo"] },
  { id: "nba-edwards", name: "Anthony Edwards", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Anthony Edwards"] },
  { id: "nba-durant", name: "Kevin Durant", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Kevin Durant", "Durant"] },
  { id: "nba-embiid", name: "Joel Embiid", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Joel Embiid", "Embiid"] },
  { id: "nba-brunson", name: "Jalen Brunson", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Jalen Brunson", "Brunson"] },
  { id: "nba-brown", name: "Jaylen Brown", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Jaylen Brown"] },
  { id: "nba-flagg", name: "Cooper Flagg", sport: "basketball", league: "NBA", kind: "athlete", aliases: ["Cooper Flagg"] },

  // ── UFC & Esports Stars / Teams (14) ───────────────────────────────────────
  { id: "ufc-makhachev", name: "Islam Makhachev", sport: "esports", league: "UFC", kind: "athlete", aliases: ["Islam Makhachev", "Makhachev"] },
  { id: "ufc-topuria", name: "Ilia Topuria", sport: "esports", league: "UFC", kind: "athlete", aliases: ["Ilia Topuria", "Topuria"] },
  { id: "ufc-pereira", name: "Alex Pereira", sport: "esports", league: "UFC", kind: "athlete", aliases: ["Alex Pereira", "Pereira", "Poatan"] },
  { id: "ufc-aspinall", name: "Tom Aspinall", sport: "esports", league: "UFC", kind: "athlete", aliases: ["Tom Aspinall", "Aspinall"] },
  { id: "ufc-jones", name: "Jon Jones", sport: "esports", league: "UFC", kind: "athlete", aliases: ["Jon Jones"] },
  { id: "ufc-du-plessis", name: "Dricus Du Plessis", sport: "esports", league: "UFC", kind: "athlete", aliases: ["Dricus Du Plessis", "Du Plessis"] },
  { id: "ufc-chimaev", name: "Khamzat Chimaev", sport: "esports", league: "UFC", kind: "athlete", aliases: ["Khamzat Chimaev", "Chimaev"] },
  { id: "ufc-dvalishvili", name: "Merab Dvalishvili", sport: "esports", league: "UFC", kind: "athlete", aliases: ["Merab Dvalishvili", "Dvalishvili"] },
  { id: "ufc-pantoja", name: "Alexandre Pantoja", sport: "esports", league: "UFC", kind: "athlete", aliases: ["Alexandre Pantoja", "Pantoja"] },
  { id: "esports-vitality", name: "Team Vitality", sport: "esports", league: "PGL Major", kind: "club", aliases: ["Team Vitality", "Vitality"] },
  { id: "esports-navi", name: "Natus Vincere", sport: "esports", league: "PGL Major", kind: "club", aliases: ["Natus Vincere", "NaVi"] },
  { id: "esports-spirit", name: "Team Spirit", sport: "esports", league: "PGL Major", kind: "club", aliases: ["Team Spirit"] },
  { id: "esports-faze", name: "FaZe Clan", sport: "esports", league: "PGL Major", kind: "club", aliases: ["FaZe Clan", "FaZe"] },
  { id: "esports-g2", name: "G2 Esports", sport: "esports", league: "PGL Major", kind: "club", aliases: ["G2 Esports", "G2"] },

  // ── Major Competitions (14) ────────────────────────────────────────────────
  { id: "comp-premier-league", name: "Premier League", sport: "football", league: "Premier League", kind: "competition", aliases: ["Premier League", "EPL"] },
  { id: "comp-ucl", name: "UEFA Champions League", sport: "football", league: "Champions League", kind: "competition", aliases: ["Champions League", "UEFA Champions League", "UCL"] },
  { id: "comp-la-liga", name: "La Liga", sport: "football", league: "La Liga", kind: "competition", aliases: ["La Liga", "LaLiga"] },
  { id: "comp-serie-a", name: "Serie A", sport: "football", league: "Serie A", kind: "competition", aliases: ["Serie A"] },
  { id: "comp-bundesliga", name: "Bundesliga", sport: "football", league: "Bundesliga", kind: "competition", aliases: ["Bundesliga"] },
  { id: "comp-ligue-1", name: "Ligue 1", sport: "football", league: "Ligue 1", kind: "competition", aliases: ["Ligue 1"] },
  { id: "comp-fa-cup", name: "FA Cup", sport: "football", league: "FA Cup", kind: "competition", aliases: ["FA Cup"] },
  { id: "comp-europa-league", name: "UEFA Europa League", sport: "football", league: "Europa League", kind: "competition", aliases: ["Europa League", "UEFA Europa League", "UEL"] },
  { id: "comp-nba", name: "NBA", sport: "basketball", league: "NBA", kind: "competition", aliases: ["NBA", "NBA Playoffs", "NBA Finals"] },
  { id: "comp-atp", name: "ATP Tour", sport: "tennis", league: "ATP Tour", kind: "competition", aliases: ["ATP", "ATP Tour", "Wimbledon", "Roland Garros", "French Open", "US Open", "Australian Open"] },
  { id: "comp-wta", name: "WTA Tour", sport: "tennis", league: "WTA Tour", kind: "competition", aliases: ["WTA", "WTA Tour"] },
  { id: "comp-f1", name: "Formula 1", sport: "motorsport", league: "Formula 1", kind: "competition", aliases: ["Formula 1", "Formula One", "F1", "Grand Prix"] },
  { id: "comp-ufc", name: "UFC", sport: "esports", league: "UFC", kind: "competition", aliases: ["UFC"] },
  { id: "comp-pgl-major", name: "PGL Major", sport: "esports", league: "PGL Major", kind: "competition", aliases: ["PGL Major", "CS2 Major"] },
];

function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface CompiledEntityPattern {
  entity: SportsEntity;
  regex: RegExp;
}

const COMPILED_PATTERNS: readonly CompiledEntityPattern[] = SPORTS_ENTITIES.map((entity) => {
  const uniqueNormalizedAliases = Array.from(
    new Set([entity.name, ...entity.aliases].map((a) => normalizeText(a).trim()).filter(Boolean))
  ).sort((a, b) => b.length - a.length);

  const alternation = uniqueNormalizedAliases.map(escapeRegex).join("|");
  // Strict alphanumeric word boundaries so "inter" never matches "international"
  // and "f1" never matches "f150".
  const regex = new RegExp(`(?<![a-z0-9])(?:${alternation})(?![a-z0-9])`);
  return { entity, regex };
});

/**
 * Extracts canonical clubs, athletes, and competitions from free text using
 * diacritic-stripped, word-boundary regexes.
 */
export function extractSportsEntities(text: string): SportsEntity[] {
  if (!text || !text.trim()) return [];
  const normalized = normalizeText(text);
  const matched: SportsEntity[] = [];
  const seenIds = new Set<string>();

  for (const { entity, regex } of COMPILED_PATTERNS) {
    if (seenIds.has(entity.id)) continue;
    if (regex.test(normalized)) {
      seenIds.add(entity.id);
      matched.push(entity);
    }
  }

  return matched;
}

/**
 * Strict news-to-market correlation:
 * Matches a market ONLY when BOTH the news item and the market share at least
 * one exact canonical `club` or `athlete` entity in the SAME sport.
 */
export function findBestMatchingMarket(
  headline: string,
  description: string,
  sport: Market["sport"],
  markets: Market[]
): Market | undefined {
  const candidates = markets.filter(
    (m) => m.sport === sport && m.status !== "resolved" && m.status !== "void"
  );
  if (candidates.length === 0) return undefined;

  const newsEntityIds = new Set(
    extractSportsEntities(`${headline} ${description}`)
      .filter((e) => e.sport === sport && (e.kind === "club" || e.kind === "athlete"))
      .map((e) => e.id)
  );
  if (newsEntityIds.size === 0) return undefined;

  let bestMarket: Market | undefined;
  let bestOverlap = 0;

  for (const market of candidates) {
    const marketEntities = extractSportsEntities(`${market.question} ${market.league}`).filter(
      (e) => e.sport === sport && (e.kind === "club" || e.kind === "athlete")
    );
    if (marketEntities.length === 0) continue;

    let overlap = 0;
    for (const ent of marketEntities) {
      if (newsEntityIds.has(ent.id)) overlap += 1;
    }
    if (overlap === 0) continue;

    if (!bestMarket || overlap > bestOverlap) {
      bestOverlap = overlap;
      bestMarket = market;
      continue;
    }

    if (overlap === bestOverlap) {
      const marketIsSparta = market.venue === "pm-amm";
      const bestIsSparta = bestMarket.venue === "pm-amm";
      if (marketIsSparta && !bestIsSparta) {
        bestMarket = market;
      } else if (marketIsSparta === bestIsSparta) {
        const marketScore = market.volume24h + market.liquidity * 0.1;
        const bestScore = bestMarket.volume24h + bestMarket.liquidity * 0.1;
        if (marketScore > bestScore) {
          bestMarket = market;
        }
      }
    }
  }

  return bestMarket;
}

const DEFAULT_LEAGUE_BY_SPORT: Record<Market["sport"], string> = {
  football: "Premier League",
  basketball: "NBA",
  tennis: "ATP / WTA Tour",
  motorsport: "Formula 1",
  esports: "UFC / Esports",
};

function cleanHeadlineText(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/\s*[-|]\s*(ESPN|BBC Sport|Sky Sports|The Guardian|CBS Sports)\s*$/i, "")
    .replace(/[.!]+$/, "")
    .trim();
}

/**
 * Generates a crisp yes/no prediction market draft from a breaking sports news
 * headline and its detected canonical entities.
 */
export function suggestMarketFromNews(
  headline: string,
  sport: Market["sport"],
  entities: SportsEntity[]
): SuggestedMarketDraft {
  const cleaned = cleanHeadlineText(headline);
  const lower = normalizeText(cleaned);

  const sameSportEntities = entities.filter((e) => e.sport === sport);
  const primarySubject =
    sameSportEntities.find((e) => e.kind === "club" || e.kind === "athlete") ??
    entities.find((e) => e.kind === "club" || e.kind === "athlete");
  const competition =
    sameSportEntities.find((e) => e.kind === "competition") ??
    entities.find((e) => e.kind === "competition");

  const league = competition?.league ?? primarySubject?.league ?? DEFAULT_LEAGUE_BY_SPORT[sport];

  const isOffFieldEvent =
    /\b(points? deduction|charges?|ffp|psr|transfer|signing|bid|sack|sacked|fired|contract|extension|ban|suspended)\b/.test(
      lower
    );
  const oracleAdapter = isOffFieldEvent ? "UMA Optimistic Oracle" : "ESPN Official Box Score";

  if (primarySubject) {
    const subjectName = primarySubject.name;

    if (/\b(points? deduction|charges?|ffp|psr|sanction)\b/.test(lower)) {
      return {
        question: `Will ${subjectName} avoid a points deduction in the ${league}?`,
        league,
        oracleAdapter,
      };
    }

    if (/\b(transfer|sign|signing|bid|target|linked|join|move to)\b/.test(lower)) {
      return {
        question: `Will ${subjectName} complete the reported transfer before the window closes?`,
        league,
        oracleAdapter,
      };
    }

    if (/\b(sack|sacked|fired|dismissed|manager|head coach)\b/.test(lower)) {
      return {
        question: `Will ${subjectName} change head coach before the end of the season?`,
        league,
        oracleAdapter,
      };
    }

    if (/\b(injury|injured|ruled out|doubt|hamstring|knee|ankle|fitness)\b/.test(lower)) {
      return {
        question: `Will ${subjectName} start the next ${league} fixture?`,
        league,
        oracleAdapter,
      };
    }

    if (/\b(title|championship|trophy|crown|finals?)\b/.test(lower)) {
      return {
        question: `Will ${subjectName} win the ${league} title this season?`,
        league,
        oracleAdapter,
      };
    }

    if (/\b(top 4|top four|champions league|playoffs?|relegat)\b/.test(lower)) {
      const targetOutcome =
        sport === "basketball"
          ? "reach the NBA Playoffs"
          : lower.includes("relegat")
            ? `avoid relegation from the ${league}`
            : `finish top 4 in the ${league}`;
      return {
        question: `Will ${subjectName} ${targetOutcome} this season?`,
        league,
        oracleAdapter,
      };
    }

    if (sport === "motorsport" && /\b(pole|podium|grand prix|qualifying|sprint|race)\b/.test(lower)) {
      return {
        question: `Will ${subjectName} finish on the podium at the next Formula 1 Grand Prix?`,
        league,
        oracleAdapter,
      };
    }

    if (sport === "esports" && league === "UFC" && /\b(fight|bout|ufc|title|ko|knockout|rematch)\b/.test(lower)) {
      return {
        question: `Will ${subjectName} win their next UFC bout?`,
        league,
        oracleAdapter,
      };
    }
  }

  if (cleaned.endsWith("?")) {
    return { question: cleaned, league, oracleAdapter };
  }

  if (primarySubject) {
    const colonIdx = cleaned.indexOf(":");
    const detail = colonIdx > 0 && colonIdx < 40 ? cleaned.slice(colonIdx + 1).trim() : cleaned;
    const loweredFirst =
      detail.length > 0 && !/^[A-Z]{2,}\b/.test(detail)
        ? `${detail.charAt(0).toLowerCase()}${detail.slice(1)}`
        : detail;
    const normalizedQ = loweredFirst.startsWith("will ") ? `${detail}?` : `Will ${loweredFirst}?`;
    return {
      question: normalizedQ.length > 120 ? `Will ${primarySubject.name} win their next ${league} outing?` : normalizedQ,
      league,
      oracleAdapter,
    };
  }

  const fallbackFirst =
    cleaned.length > 0 && !/^[A-Z]{2,}\b/.test(cleaned)
      ? `${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}`
      : cleaned;
  return {
    question: cleaned ? `Will ${fallbackFirst}?` : `Will the favorite win in ${league}?`,
    league,
    oracleAdapter,
  };
}
