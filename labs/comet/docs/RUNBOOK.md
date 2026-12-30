# When something is wrong tonight

For the person who has been woken up. Do the first line that fits. Understand it tomorrow.

Before the evening, try every command once. A command that nobody has tried is a wish.

## Which one is it?

```sh
curl -s https://comet.example.com/api/evening      # does it answer, and what is the number?
npx wrangler tail --status error                   # what goes wrong right now?
npx wrangler deployments list                      # has somebody changed something?
```

| What people say | Look here first |
|---|---|
| “I get an error” | Was there a deployment? [Back to the old version](#back-to-the-old-version) |
| “It says I am not a person” | [Nobody gets through the door](#nobody-gets-through-the-door) |
| “I have a seat and no letter” | [Letters do not arrive](#letters-do-not-arrive) |
| “It was sold out in two seconds” | [Somebody is taking all the seats](#somebody-is-taking-all-the-seats) |
| “Somebody else has my data” | [Somebody is in](#somebody-is-in) |

## Back to the old version

```sh
npx wrangler rollback
```

It takes seconds. It brings back the code and the settings of that version, and not the data. If the error is still there, it was not the deployment.

## Nobody gets through the door

In the log: `the door does not answer`. Look at <https://www.cloudflarestatus.com>, at Turnstile.

- It is down: wait. The seats are safe. Put a sentence on the page, so that people know.
- It is up: does the secret belong to the site key? `npx wrangler secret list` shows only names, so put it in again.

Do not open the door for everybody. The robots have been waiting for that.

## Letters do not arrive

In the log: `a letter has to wait`, with the reason. Nothing is lost. The queue tries ten times, a little later each time, for some hours.

After that, a letter goes to `comet-mail-lost`. When the reason is gone, read them and send them again:

```sh
npx wrangler queues info comet-mail-lost
```

And nobody needs the letter to get in. The list for the door is at `/office`.

## Somebody is taking all the seats

At `/office`, look at the list. Many bookings of four, seconds apart, with names that look alike?

1. In the dashboard, under Security, switch on **Under Attack mode** for this name. Everybody waits for some seconds now, and simple programs do not get through.
2. Give their seats back, with the codes from the list: `POST /api/give-back`.
3. Tomorrow: how did they get past Turnstile? Probably people, for money. Then a limit for each address helps less than one for each payment card.

## Somebody is in

Do not look for the reason yet. The order matters.

1. **Close.** Roll the token that they have: My Profile or Manage Account, then API Tokens. If you do not know which, roll all of them.
2. **Look at what is still theirs.** Tokens, members, Workers and routes that you do not know. A stranger who has time makes a second door.
   ```sh
   curl -s "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/logs/audit?since=2027-02-06&before=2027-02-08" \
     -H "Authorization: Bearer $AUDIT_TOKEN"
   ```
   `AUDIT_TOKEN` can read the audit log and nothing else. It is kept somewhere outside of this account.
3. **Put back what is ours.** `npx wrangler rollback`, then roll `TURNSTILE_SECRET` in the dashboard, then deploy from a clean computer. A rollback brings the old secrets back, so the order is this one.
4. **Tell people.** We keep names, email addresses and seats. In the EU there are 72 hours to tell the authority, counted from the moment when you know. Write down when that was.

## Afterwards

One page, within a week. What happened, minute by minute. Why it was possible. What is different now. No names of people who made a mistake.
