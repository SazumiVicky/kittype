# Kittype

Type fast. Stay sharp.

Kittype is a typing speed test with separate leaderboards for desktop and mobile. Pick a time or a word count, start typing, and see how you did. It works without an account. If you sign up, your runs are saved and you can climb the board.

![Typing test on desktop](docs/screenshots/desktop-typing.png)

## Why another typing test

Phones and keyboards are not the same thing, so ranking them together never felt fair. Kittype keeps them apart. The server decides which board you belong to, and it also does the scoring, so a number sent from the browser is never trusted.

You also don't need the space bar. When you type the last letter of a word, the cursor moves to the next one. If your thumb hits space out of habit, nothing breaks.

## What you can do as a user

* Take tests of 15, 30, 60 or 120 seconds, or 10, 25, 50 or 100 words
* See your WPM, accuracy, errors and consistency after each run
* Compete on the desktop and mobile leaderboards
* Follow your progress with a WPM chart, day streaks and ten achievements
* Edit your username, name, bio, website and social links
* Chat with support right on the site, even without an account
* Get a notification when support replies or an admin does something to your account
* Report a user who looks like they are cheating or being rude

![Leaderboard on desktop](docs/screenshots/desktop-leaderboard.png)

![Profile progress on desktop](docs/screenshots/desktop-profile.png)

### On a phone

Every page works on small screens.

<p>
  <img src="docs/screenshots/mobile-typing.png" width="32%" alt="Typing test on a phone">
  <img src="docs/screenshots/mobile-leaderboard.png" width="32%" alt="Mobile leaderboard on a phone">
  <img src="docs/screenshots/mobile-profile.png" width="32%" alt="Profile progress on a phone">
</p>
<p>
  <img src="docs/screenshots/mobile-notifications.png" width="32%" alt="Notifications on a phone">
  <img src="docs/screenshots/mobile-support.png" width="32%" alt="Support chat on a phone">
  <img src="docs/screenshots/mobile-admin-user.png" width="32%" alt="User controls in the admin panel on a phone">
</p>

## What you can do as an admin

The admin panel lives at `/admin` and has its own login. The username and password come from your `.env` file. If either one is missing, the panel is turned off.

**Overview** shows user counts, runs per day for the last two weeks and the newest users. This is also where you post an announcement for the whole site.

![Admin overview](docs/screenshots/desktop-admin-overview.png)

**Users** lets you search for anyone and open their account. You can edit a profile, reset a password, send a message, log someone out everywhere, clear their scores or delete the account. You can ban someone from the leaderboard with a reason they will see, or suspend the account completely. Bans and suspensions can be undone from the same list.

**Runs** collects the tests that looked suspicious. Approve or reject them and the leaderboard updates by itself.

![Runs waiting for review](docs/screenshots/desktop-admin-runs.png)

**Reports** holds what users have flagged. **Support** is the other side of the chat. **Log** keeps a record of admin actions for 90 days.

![Support chat in the admin panel](docs/screenshots/desktop-admin-chat.png)

## Getting started

You need Node.js 22.13 or newer and a MongoDB database. A free Atlas cluster is enough to try it.

Get the code, open a terminal in the project folder and install the packages.

```bash
npm install
```

Copy `.env.example` to a new file named `.env`.

```bash
cp .env.example .env
```

Open `.env` and set `MONGODB_URI` to your own connection string. Pick an `ADMIN_USERNAME` and a long `ADMIN_PASSWORD` too. The admin panel stays off while the password is empty.

Then start it.

```bash
npm start
```

Open `http://localhost:3000` and start typing. All data goes into a database named `kittype`, and the collections are created on the first run.

### Other settings

These are optional and go in the same `.env` file.

| Name | What it does |
| --- | --- |
| `PORT` | The port to listen on. The default is 3000. |
| `NODE_ENV` | Set it to `production` when you serve the site over HTTPS. Cookies will then only travel over a secure connection. |
| `TRUST_PROXY` | The number of proxies in front of the app. Set it to 1 behind a single reverse proxy so rate limits see the real visitor. |

### While you are coding

Run these in two terminals. The first restarts the server when a file changes and the second rebuilds the styles.

```bash
npm run dev
```

```bash
npm run watch
```

## How the scoring works

Five correct characters count as one word. Only finished words without mistakes add to your speed. Fixing a typo saves the word, but the mistake still lowers your accuracy. You need at least 75% accuracy to reach the leaderboard.

## About cheating

The browser sends what was typed and when. The server replays it, works out the score and looks for things people rarely do, like perfectly even timing, pasted text or keys that are never held down. Odd runs are held for review and obvious ones are rejected. Five rejected runs in one day means a week off the leaderboard.

It is not perfect. A bot that copies human rhythm well enough can still get through, and now and then a real person gets held. That is why runs can be reviewed by hand and why two clean runs at a similar speed release a held one.

## Where the text comes from

Sentences are picked from random articles on [Simple English Wikipedia](https://simple.wikipedia.org), then filtered and stored in the database. The app asks slowly and backs off when Wikipedia tells it to. If nothing has been collected yet, a small built in set is used.

That text is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). If you run your own copy, please keep the credit line under the typing area.

## Project layout

```text
server.js          starts the app
src/controllers    handles pages and requests
src/services       scoring checks, leaderboard, accounts, chat and the rest
src/shared         scoring code used by both the server and the browser
src/styles         Tailwind source
views              EJS pages and partials
public/js          browser scripts
```

It is built with Node.js, Express, EJS, Tailwind CSS and MongoDB through Mongoose. There is no frontend framework.

## Before you put it online

* Use a long admin password and keep `.env` out of Git
* Serve the site over HTTPS and set `NODE_ENV` to `production`
* Accounts have no email address, so check who you are talking to before you reset a password
* Streaks and daily charts follow Jakarta time. Change `sazumi_zone` in `src/services/stats.js` if you want another time zone

## Contributing

Bug reports and pull requests are welcome. For anything big, open an issue first so we can talk it through. Try to match the style of the code around your change, and check your work on a phone sized screen too.

## License

The code is released under the [MIT License](LICENSE). The Wikipedia sentences keep their own license, as described above.

## Credits

Icons are from [Phosphor](https://phosphoricons.com). The fonts are Familjen Grotesk and Sometype Mono.

Powered By PT SAZUMI CLOUD INC.
