const SECTIONS = [
  { title: "Continue watching", empty: "Shows you're watching will appear here with a +1 episode button." },
  { title: "For you", empty: "Rate a few titles and we'll start recommending things you'll like." },
  { title: "Trending this week", empty: "Trending movies and shows from TMDB." },
];

export default function HomePage() {
  return (
    <div className="flex flex-col gap-10">
      {SECTIONS.map((s) => (
        <section key={s.title} aria-labelledby={`h-${s.title}`} className="flex flex-col gap-3">
          <h2 id={`h-${s.title}`} className="text-xl font-bold">
            {s.title}
          </h2>
          <p className="rounded-2xl border border-dashed border-line bg-surface p-6 text-muted">{s.empty}</p>
        </section>
      ))}
    </div>
  );
}
