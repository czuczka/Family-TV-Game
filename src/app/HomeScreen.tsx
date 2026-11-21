const experienceHighlights = [
  { icon: '☝️', title: 'Együtt', detail: 'Beszéljetek, tippeljetek és nevessetek közösen.' },
  { icon: '📺', title: 'Egy képernyőn', detail: 'Elég egy tévére kötött laptop és egy böngésző.' },
  {
    icon: '✨',
    title: 'Minden korosztálynak',
    detail: 'Könnyed kihívások kicsiknek és nagyoknak.',
  },
];

type HomeScreenProps = Readonly<{
  canResume?: boolean;
  onResume?: () => void;
  onStart?: () => void;
}>;

export function HomeScreen({ canResume = false, onResume, onStart }: HomeScreenProps) {
  return (
    <section className="tv-stage" aria-labelledby="home-title">
      <div className="ambient-shape ambient-shape--one" aria-hidden="true" />
      <div className="ambient-shape ambient-shape--two" aria-hidden="true" />

      <header className="brand-bar">
        <span className="brand-mark" aria-hidden="true">
          CS
        </span>
        <p>A család közös műsora</p>
        <span className="live-badge">Magyarul játszható</span>
      </header>

      <div className="home-content">
        <p className="eyebrow">Készen álltok egy közös estére?</p>
        <h1 id="home-title">
          A Nagy Családi
          <span>Vetélkedő</span>
        </h1>
        <p className="lead">
          Vidám, beszélgetős játékélmény, amelyhez mindössze egyetlen képernyő kell.
        </p>

        <div className="home-actions">
          <button className="primary-button" type="button" onClick={onStart}>
            Játék indítása
          </button>
          {canResume ? (
            <button className="secondary-button" type="button" onClick={onResume}>
              Folytatás
            </button>
          ) : null}
        </div>

        <div className="highlight-grid" aria-label="A játék fő jellemzői">
          {experienceHighlights.map((highlight) => (
            <article className="highlight-card" key={highlight.title}>
              <span className="highlight-icon" aria-hidden="true">
                {highlight.icon}
              </span>
              <div>
                <h2>{highlight.title}</h2>
                <p>{highlight.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </div>

      <footer className="stage-footer">
        <p>Egy eszköz · Közös játék · Telefonok nélkül</p>
        <p className="milestone-label">Nálatok van a főszerep</p>
      </footer>
    </section>
  );
}
