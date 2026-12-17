// Shown in place of the pages while the backend isn't answering (spec 2.7).
export function BackendDown() {
  return (
    <section className="panel backend-down" role="alert">
      <h1>Accountable isn't running</h1>
      <p>Start it with npm run dev, then reload this page.</p>
    </section>
  );
}
