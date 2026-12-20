"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="sheet">
      <h1>My page slipped.</h1>
      <p role="alert">I couldn’t display the arena. Try opening it again.</p>
      <button onClick={reset}>Try again</button>
    </section>
  );
}
