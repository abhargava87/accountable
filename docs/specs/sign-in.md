# Accountable spec: Sign-in and the user menu

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

The theme choice in the menu is in [appearance.md](appearance.md). The top bar and the sign-in screen's layout are in [visual-design.md](visual-design.md), 3.6. The "Added by" line on each record is in [records.md](records.md), 2.1.

## 2.9 Sign-in, people and the user menu

**Sign-in**
- Signing in uses Supabase Auth, with an email and password. Nothing else signs a person in: no Google sign-in and no magic links.
- There's no sign-up page and no password reset. People are added in Supabase's dashboard.
- Signed out, every page shows the sign-in screen in place of its content. Once signed in, the page shows its content.
- The sign-in screen has an Email field, a Password field and a Sign in button. An empty field shows "Enter your email." or "Enter your password." under it. A wrong email or password shows "The email or password isn't right." under the form. If Supabase can't be reached, it shows "Accountable can't reach sign-in. Check the internet connection, then try again."
- The browser holds only the publishable key. The backend checks the sign-in token on every request and takes the person from that token, never from the request.
- Every API route except `GET /health` refuses a request without a valid sign-in (3.3). If a sign-in ends while a page is open, the page goes back to the sign-in screen.
- A reload keeps the person signed in. Signing out ends it.

**Names**
- A person is shown by their display name, as set on their Supabase user. If none is set, the part of their email before the @ is used.
- The menu's initials are the first letters of the first two words of that name. "Jane Smith" gives "JS".

**User menu** (every page)
- A round button with the person's initials, at the right of the top bar.
- Clicking it opens a panel with the person's name, then the theme choice (Light, Dark and System, with the current one marked), then Sign out. Choosing a theme keeps the panel open. A press outside the panel, Escape, or a second press on the button closes it.
- Signing out returns to the sign-in screen. It ends the sign-in in this browser, and clears what the page had loaded, so the next person sees none of it. Supabase is also told to end this sign-in only, so the person's other devices stay signed in.

**Access**
- Everyone on the team sees and changes every record. There are no roles, so everyone can do everything.
