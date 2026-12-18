import { graduationConfig as C } from "@/config/graduation.config";

/** The same story told in type alone, for browsers without WebGL or JavaScript. */
export function Fallback() {
  const G = C.graduate;
  return (
    <main className="mx-auto max-w-3xl space-y-24 px-6 py-24">
      <header>
        <p className="font-serif text-2xl italic text-gold-light">{C.invitation.headline}</p>
        <h1 className="display mt-6 text-6xl sm:text-8xl">{G.fullName}</h1>
        <p className="mt-6 text-lg">
          {G.degree}, {G.honours}
          <br />
          {G.faculty}, {G.university}
        </p>
      </header>
      <section>
        <h2 className="display text-4xl">{C.journey.headline}</h2>
        <p className="mt-3 text-lg text-ivory/80">{C.journey.body}</p>
      </section>
      <section className="space-y-8">
        {C.hardWork.books.map((b) => (
          <div key={b.title}>
            <h3 className="font-serif text-3xl">{b.title}</h3>
            <p className="mt-2 text-ivory/80">
              {b.pageLeft} {b.pageRight}
            </p>
          </div>
        ))}
      </section>
      <section>
        <h2 className="display text-4xl">
          {C.memories.headline} {C.memories.subline}
        </h2>
        <ul className="mt-6 space-y-4">
          {C.memories.items.map((m) => (
            <li key={m.title}>
              <strong>{m.title}</strong>, {m.date}. {m.caption}
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-8">
        {C.friendship.people.map((p) => (
          <blockquote key={p.name} className="font-serif text-2xl italic">
            “{p.message}”<footer className="mt-2 font-sans text-sm not-italic text-gold">{p.name}, {p.role}</footer>
          </blockquote>
        ))}
      </section>
      <footer>
        <h2 className="display text-5xl">{C.finale.congratulations}, {G.fullName}!</h2>
        <p className="mt-4 font-serif text-2xl italic">{C.finale.message}</p>
        <p className="mt-6 text-gold">
          Class of {G.graduationYear} — {C.finale.signoff}.
        </p>
      </footer>
    </main>
  );
}
