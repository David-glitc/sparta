export interface DirectoryTeam {
  id: string;
  name: string;
  shortName: string;
  abbreviation: string;
  sportId: string;
  leagueName: string;
}

export interface DirectoryAthlete {
  id: string;
  fullName: string;
  sportId: string;
  teamName: string;
  position: string;
}

export const FALLBACK_TEAMS: DirectoryTeam[] = [
  { id: "team-ars", name: "Arsenal", shortName: "Arsenal", abbreviation: "ARS", sportId: "football", leagueName: "Premier League" },
  { id: "team-rma", name: "Real Madrid", shortName: "Real Madrid", abbreviation: "RMA", sportId: "football", leagueName: "La Liga" },
  { id: "team-bar", name: "FC Barcelona", shortName: "Barcelona", abbreviation: "BAR", sportId: "football", leagueName: "La Liga" },
  { id: "team-liv", name: "Liverpool", shortName: "Liverpool", abbreviation: "LIV", sportId: "football", leagueName: "Premier League" },
  { id: "team-che", name: "Chelsea", shortName: "Chelsea", abbreviation: "CHE", sportId: "football", leagueName: "Premier League" },
  { id: "team-mci", name: "Manchester City", shortName: "Man City", abbreviation: "MCI", sportId: "football", leagueName: "Premier League" },
  { id: "team-bay", name: "Bayern Munich", shortName: "Bayern", abbreviation: "BAY", sportId: "football", leagueName: "Bundesliga" },
  { id: "team-psg", name: "Paris Saint-Germain", shortName: "PSG", abbreviation: "PSG", sportId: "football", leagueName: "Ligue 1" },
  { id: "team-int", name: "Inter Milan", shortName: "Inter", abbreviation: "INT", sportId: "football", leagueName: "Serie A" },
  { id: "team-lal", name: "Los Angeles Lakers", shortName: "Lakers", abbreviation: "LAL", sportId: "basketball", leagueName: "NBA" },
  { id: "team-bos", name: "Boston Celtics", shortName: "Celtics", abbreviation: "BOS", sportId: "basketball", leagueName: "NBA" },
  { id: "team-gsw", name: "Golden State Warriors", shortName: "Warriors", abbreviation: "GSW", sportId: "basketball", leagueName: "NBA" },
  { id: "team-okc", name: "Oklahoma City Thunder", shortName: "Thunder", abbreviation: "OKC", sportId: "basketball", leagueName: "NBA" },
  { id: "team-den", name: "Denver Nuggets", shortName: "Nuggets", abbreviation: "DEN", sportId: "basketball", leagueName: "NBA" },
  { id: "team-nyk", name: "New York Knicks", shortName: "Knicks", abbreviation: "NYK", sportId: "basketball", leagueName: "NBA" },
  { id: "team-fer", name: "Scuderia Ferrari", shortName: "Ferrari", abbreviation: "FER", sportId: "motorsport", leagueName: "Formula 1" },
  { id: "team-rbr", name: "Oracle Red Bull Racing", shortName: "Red Bull", abbreviation: "RBR", sportId: "motorsport", leagueName: "Formula 1" },
  { id: "team-mcl", name: "McLaren F1 Team", shortName: "McLaren", abbreviation: "MCL", sportId: "motorsport", leagueName: "Formula 1" },
  { id: "team-mer", name: "Mercedes-AMG Petronas", shortName: "Mercedes", abbreviation: "MER", sportId: "motorsport", leagueName: "Formula 1" },
  { id: "team-kc", name: "Kansas City Chiefs", shortName: "Chiefs", abbreviation: "KC", sportId: "american-football", leagueName: "NFL" },
  { id: "team-phi", name: "Philadelphia Eagles", shortName: "Eagles", abbreviation: "PHI", sportId: "american-football", leagueName: "NFL" },
];

export const FALLBACK_ATHLETES: DirectoryAthlete[] = [
  { id: "ath-saka", fullName: "Bukayo Saka", sportId: "football", teamName: "Arsenal", position: "RW" },
  { id: "ath-yamal", fullName: "Lamine Yamal", sportId: "football", teamName: "FC Barcelona", position: "RW" },
  { id: "ath-mbappe", fullName: "Kylian Mbappé", sportId: "football", teamName: "Real Madrid", position: "FW" },
  { id: "ath-bellingham", fullName: "Jude Bellingham", sportId: "football", teamName: "Real Madrid", position: "MF" },
  { id: "ath-palmer", fullName: "Cole Palmer", sportId: "football", teamName: "Chelsea", position: "AM" },
  { id: "ath-salah", fullName: "Mohamed Salah", sportId: "football", teamName: "Liverpool", position: "RW" },
  { id: "ath-haaland", fullName: "Erling Haaland", sportId: "football", teamName: "Manchester City", position: "ST" },
  { id: "ath-tatum", fullName: "Jayson Tatum", sportId: "basketball", teamName: "Boston Celtics", position: "SF" },
  { id: "ath-lebron", fullName: "LeBron James", sportId: "basketball", teamName: "Los Angeles Lakers", position: "SF" },
  { id: "ath-curry", fullName: "Stephen Curry", sportId: "basketball", teamName: "Golden State Warriors", position: "PG" },
  { id: "ath-sga", fullName: "Shai Gilgeous-Alexander", sportId: "basketball", teamName: "Oklahoma City Thunder", position: "PG" },
  { id: "ath-jokic", fullName: "Nikola Jokić", sportId: "basketball", teamName: "Denver Nuggets", position: "C" },
  { id: "ath-hamilton", fullName: "Lewis Hamilton", sportId: "motorsport", teamName: "Scuderia Ferrari", position: "Driver" },
  { id: "ath-leclerc", fullName: "Charles Leclerc", sportId: "motorsport", teamName: "Scuderia Ferrari", position: "Driver" },
  { id: "ath-verstappen", fullName: "Max Verstappen", sportId: "motorsport", teamName: "Red Bull Racing", position: "Driver" },
  { id: "ath-norris", fullName: "Lando Norris", sportId: "motorsport", teamName: "McLaren", position: "Driver" },
  { id: "ath-alcaraz", fullName: "Carlos Alcaraz", sportId: "tennis", teamName: "ATP Tour", position: "Singles" },
  { id: "ath-sinner", fullName: "Jannik Sinner", sportId: "tennis", teamName: "ATP Tour", position: "Singles" },
  { id: "ath-djokovic", fullName: "Novak Djokovic", sportId: "tennis", teamName: "ATP Tour", position: "Singles" },
  { id: "ath-topuria", fullName: "Ilia Topuria", sportId: "mma", teamName: "UFC", position: "Lightweight" },
  { id: "ath-makhachev", fullName: "Islam Makhachev", sportId: "mma", teamName: "UFC", position: "Lightweight" },
  { id: "ath-pereira", fullName: "Alex Pereira", sportId: "mma", teamName: "UFC", position: "Light Heavyweight" },
];

export function filterFallbackTeams(query: string | null, limit = 20): DirectoryTeam[] {
  const q = (query || "").trim().toLowerCase();
  const list = q
    ? FALLBACK_TEAMS.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.shortName.toLowerCase().includes(q) ||
          t.abbreviation.toLowerCase().includes(q) ||
          t.leagueName.toLowerCase().includes(q) ||
          t.sportId.toLowerCase().includes(q)
      )
    : FALLBACK_TEAMS;
  return list.slice(0, limit);
}

export function filterFallbackAthletes(query: string | null, limit = 20): DirectoryAthlete[] {
  const q = (query || "").trim().toLowerCase();
  const list = q
    ? FALLBACK_ATHLETES.filter(
        (a) =>
          a.fullName.toLowerCase().includes(q) ||
          a.teamName.toLowerCase().includes(q) ||
          a.sportId.toLowerCase().includes(q)
      )
    : FALLBACK_ATHLETES;
  return list.slice(0, limit);
}
