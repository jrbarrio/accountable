# Sign-in and people

Part of [the spec](../spec.md). The Supabase project is set up as in [setup.md](setup.md), and the themes are in [design.md](design.md).

## Requirements

- **R42** Everyone signs in with an email and password, through Supabase Auth. There is no sign-up page: people are added in Supabase's dashboard.
- **R43** Signed out, every address shows the sign-in screen and every API route refuses.
- **R44** A button with your initials opens a menu that holds the theme and signing out.
- **R45** Each organization, contact, deal and activity records who added it and who last changed it, and shows who added it.
- **R46** A person's name comes from their email address: `jane.okafor@acme.example` shows as Jane Okafor, with the initials JO.

## Sign-in screen

```
                          Accountable

               +------------------------------+
               | Sign in                      |
               | Email                        |
               | [                          ] |
               | Password                     |
               | [                          ] |
               |                    [Sign in] |
               +------------------------------+
            No account? Ask whoever runs Accountable.
```

- A panel in the middle of the page, under the name "Accountable". "Sign in" is a main button. There are no links for signing up or for a forgotten password.
- It shows at every address while signed out, and the address stays, so signing in lands on the page that was asked for.
- While the browser looks for a saved sign-in, the page says "Loading…", so the sign-in screen doesn't flash up for someone who is signed in.
- The button can't be pressed again while signing in. An empty field says so beside it.
- Wrong email or password: "That email and password don't match."
- Too many tries: "Too many tries. Wait a minute, then try again."
- Supabase can't be reached: "Couldn't sign in. Check your connection, then try again."

## Staying signed in

- The browser keeps the sign-in and renews it until the person signs out, so it survives a restart. If the browser blocks storage, it lasts until a reload.
- Signing out signs out this browser, all its tabs, and clears the data they had loaded, including the Copilot's conversation and any change it was waiting to have confirmed. It works even if Supabase can't be reached.
- If the sign-in can't be renewed, or the API refuses it, the sign-in screen returns with "Your sign-in has ended. Sign in again." Anything typed in an open form is lost.
- Losing the connection doesn't end a sign-in. If a saved one can't be renewed as the app opens because Supabase can't be reached, the app says "Couldn't reach Accountable. Check your connection, then reload." in place of the sign-in screen, and keeps the sign-in. "Loading…" shows for about half a minute first, while Supabase's client retries.

## The menu

- The button is at the far right of the top bar: a white circle (black in dark mode) with the person's initials, labelled "Your menu". It has a thin grey ring while hovered or while the menu is open.
- The menu shows the name and email address, then "Theme" with Light, Dark and System, the current one ticked, then "Sign out".
- Choosing a theme applies it at once, moves the tick and leaves the menu open. Escape or a click elsewhere closes it.

## Names

- The name is the email address up to the @, or up to a + if there is one, split at dots and underscores, with each part capitalized. Hyphens stay, and the letter after one is capitalized too: `mary-jane.smith` is Mary-Jane Smith.
- The initials are the first letters of the first and last parts. An address with one part gives one letter: `jane@` is Jane, J.

## Who added and changed

- The backend takes the person from the checked token. A request can't say who it is from.
- Adding a record sets both. Editing it, moving a deal to another stage and marking a follow-up done or not done set who last changed it. So does a win that makes a contact a customer.
- Reordering cards within a column doesn't count as a change.
- A stage entry is added by whoever moved the deal.
- A record page's details end with "Added by" and "Last changed by". Timeline entries and Recent activity show who added each one. Tables, board cards and follow-up lists don't.
- A change made through the Copilot, once confirmed, is the person's own: it records their email, as if they had made it in the app ([copilot.md](copilot.md)).
- The four tables each have `added_by` and `changed_by`, holding email addresses. The API returns both, and neither can be sent to it. Both are empty for the sample data, which shows as "Sample data".

## Checking requests

- Every `/api` route needs the person's Supabase access token, in `Authorization: Bearer`. That includes the Copilot's two routes, and the calls the Copilot makes to the app's own routes use the same token, so it can do no more than the person.
- The backend checks the token's signature against the project's published keys, and that it comes from this project, hasn't expired and belongs to a signed-in person with an email address. Anything else gets 401, and so does the publishable key on its own.
- The signature may be ES256 or RS256, whichever the project's keys make, and 30 seconds is allowed for the two clocks to differ.
- The keys are fetched from Supabase and kept for 10 minutes. If they can't be fetched, the API answers 503: "Couldn't check your sign-in. Try again shortly."
- The browser is given only the project's address and publishable key. Accountable never uses the secret key.

## Choices beyond the requirements

- Record pages show who last changed a record as well as who added it.
- Signing out leaves the person's other browsers signed in.
- The app won't start while the Supabase project lets anyone sign up. If Supabase can't be asked, because it can't be reached or refuses the publishable key, the app logs a warning and starts, and asks again next time.

## Known limitations

- **Removing someone isn't immediate.** The backend checks tokens without asking Supabase, so a removed person can still get in until their token expires, up to an hour with Supabase's usual settings.
- **Passwords can't be changed in Accountable.** Whoever adds a person sets their password.
- **A longer Supabase outage stops everyone.** Supabase says not to keep its signing keys for over 10 minutes, so after that even people already signed in are told their sign-in can't be checked.
- **Everyone can do everything,** including deleting any record.
- **Names are only as good as the email address.** `jsmith@` shows as Jsmith.
- **A sign-in has no time limit.** A browser left signed in stays that way.
