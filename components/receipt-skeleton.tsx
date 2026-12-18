export default function ReceiptSkeleton() {
  return (
    <article className="receipt-document" aria-busy="true">
      <header className="receipt-header">
        <span />
        <div className="receipt-skeleton receipt-skeleton--pill" style={{ width: 112, height: 32 }} />
      </header>

      <section className="receipt-hero">
        <div className="receipt-hero-top">
          <div className="receipt-hero-kind">
            <div className="receipt-skeleton receipt-skeleton--pill" style={{ width: 76, height: 22 }} />
            <div className="receipt-skeleton" style={{ width: 112, height: 16 }} />
          </div>
          <div className="receipt-skeleton" style={{ width: 72, height: 14 }} />
        </div>
        <div className="receipt-hero-headline">
          <div className="receipt-skeleton" style={{ width: 210, height: 52, marginInline: "auto" }} />
          <div className="receipt-skeleton" style={{ width: 132, height: 22, margin: "12px auto 0" }} />
        </div>
        <div className="receipt-hero-parties">
          <div className="receipt-party">
            <div className="receipt-skeleton" style={{ width: 34, height: 12, marginBottom: 8 }} />
            <div className="receipt-party-body">
              <div className="receipt-skeleton receipt-skeleton--avatar" />
              <div className="receipt-party-info" style={{ gap: 6 }}>
                <div className="receipt-skeleton" style={{ width: "42%", height: 16 }} />
                <div className="receipt-skeleton" style={{ width: "86%", height: 13 }} />
              </div>
            </div>
          </div>
          <div className="receipt-flow-divider" aria-hidden="true">
            <span className="receipt-flow-line" />
            <div className="receipt-skeleton receipt-skeleton--pill" style={{ width: 22, height: 22 }} />
            <span className="receipt-flow-line" />
          </div>
          <div className="receipt-party">
            <div className="receipt-skeleton" style={{ width: 20, height: 12, marginBottom: 8 }} />
            <div className="receipt-party-body">
              <div className="receipt-skeleton receipt-skeleton--avatar" />
              <div className="receipt-party-info" style={{ gap: 6 }}>
                <div className="receipt-skeleton" style={{ width: "42%", height: 16 }} />
                <div className="receipt-skeleton" style={{ width: "86%", height: 13 }} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="receipt-section">
        <div className="receipt-skeleton" style={{ width: 58, height: 18, marginBottom: 12 }} />
        <div className="receipt-list-tile">
          <ul className="receipt-detail-list">
            {[110, 84, 96, 176].map((width, idx) => (
              <li key={idx} className="receipt-detail-row">
                <div className="receipt-skeleton" style={{ width: 72, height: 16 }} />
                <div className="receipt-skeleton" style={{ width, height: 16 }} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="receipt-actions receipt-actions--bottom">
        <div className="receipt-skeleton receipt-skeleton--pill" style={{ width: 140, height: 32 }} />
      </div>
    </article>
  );
}
