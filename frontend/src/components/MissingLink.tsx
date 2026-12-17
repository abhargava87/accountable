// What a deal shows when its organization or main contact was deleted (spec decision 1): muted text and a Marigold dot.
export function MissingLink({ text }: { text: string }) {
  return (
    <span className="missing-link">
      <span className="missing-dot" aria-hidden="true" />
      {text}
    </span>
  );
}
