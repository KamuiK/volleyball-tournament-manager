import Link from "next/link";

export default function Home() {
  return (
    <main>
      <h1>Volleyball Tournament Manager</h1>
      <p>
        Manage teams, courts, results, standings, and the knockout bracket for a mixed volleyball
        tournament.
      </p>
      <p>
        <Link href="/upcoming">Upcoming games</Link>
      </p>
      <p>
        <Link href="/standings">Group standings and results</Link>
      </p>
      <p>
        <Link href="/bracket">Knockout bracket</Link>
      </p>
    </main>
  );
}
