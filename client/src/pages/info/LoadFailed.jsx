/** A page's own data did not arrive (network or server trouble). It is not a "not found": offer to try again. */
export function LoadFailed({ what = 'this page' }) {
  return (
    <section className="nf" role="alert">
      <h1>We couldn't load {what}</h1>
      <p>Please check your connection and try again.</p>
      <div className="nf-actions">
        <button type="button" className="btn btn-dark btn-pill" onClick={() => window.location.reload()}>Try again</button>
      </div>
    </section>
  );
}
