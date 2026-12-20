// The website as it was typed, shown as a link (spec 2.1). A click on the link doesn't also open the row.
export function WebsiteLink({ website }: { website: string }) {
  const href = /^https?:\/\//i.test(website) ? website : `https://${website}`;
  return (
    <a
      className="record-link"
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={(event) => event.stopPropagation()}
    >
      {website}
    </a>
  );
}
