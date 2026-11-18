# Setting up the corkboard notes

Visitors can pin a note on the corkboard in the room. The note is sent privately to you by a free
form service. Nothing a visitor writes is ever shown to other visitors. Their own note stays pinned
on their own board (in their browser only) with a "sent to Rahat" stamp.

Until you add a key, the board says plainly that notes are not set up yet and offers your email
link instead. It never pretends to send.

## Option 1: Web3Forms (recommended, free, no account page to maintain)

1. Go to <https://web3forms.com>.
2. In the "Create your Access Key" box, type the email address where you want the notes delivered
   and press **Create Access Key**.
3. Open the confirmation email Web3Forms sends to that address and click the verification link.
   (If it is not in your inbox, check spam.) The email contains your **Access Key**, a UUID that
   looks like `a1b2c3d4-0000-1111-2222-333344445555`.
4. Open `content/notes.json` and set:

   ```json
   {
     "provider": "web3forms",
     "key": "a1b2c3d4-0000-1111-2222-333344445555",
     "featured": []
   }
   ```

   Keep your own `featured` list; only `provider` and `key` change.
5. Rebuild or restart the dev server (`npm run content` regenerates the data) and deploy.
6. Test it: open the site, click the corkboard, send a note. It arrives in your inbox from
   "Room corkboard", with the visitor's name (or "Anonymous visitor") and message.

The Web3Forms access key is public by design (it is visible in the site's code); it can only send
mail to the address you verified. In the Web3Forms dashboard you can also restrict it to your domain.

## Option 2: Formspree

1. Sign up at <https://formspree.io> (free plan: 50 submissions a month) and click
   **New Form**. Name it "Room notes" and set your email as the recipient.
2. Copy the **form endpoint**, which looks like `https://formspree.io/f/xyzabcde`.
3. In `content/notes.json` set:

   ```json
   {
     "provider": "formspree",
     "key": "https://formspree.io/f/xyzabcde",
     "featured": []
   }
   ```

4. Rebuild and deploy. In the Formspree dashboard, under the form's settings, you can add your
   site's domain as an allowed origin.

## Showing notes publicly (featured notes)

When a visitor's note is one you want everyone to see, add it to `featured` in
`content/notes.json`:

```json
"featured": [
  { "name": "Alex", "message": "Loved the build log on the synth project.", "date": "2026-11-10" }
]
```

- `name` is optional (use an empty string to leave it off); `message` is trimmed to 280 characters;
  `date` is optional (`YYYY-MM-DD`).
- The first two featured notes are pinned as cards on the cork; all of them are listed in the
  "Pinned by Rahat" section of the note card.
- An entry whose message still starts with "TODO" is treated as a placeholder and is not shown.

## What protects the form

- A hidden honeypot field: if anything fills it, the note is silently dropped.
- 280 characters maximum (and 40 for the name).
- One note per minute per browser.
- Web3Forms and Formspree both add their own spam filtering on top.
