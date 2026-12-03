# Sober

A private, offline sobriety tracker. Plain HTML/CSS/JS, no build step, no account. All data stays in the browser (localStorage); use Settings → Export backup to move it.

## Features
- **Live counter** – years/months/days/hours/min/sec, ring showing progress to the next milestone.
- **Ways to see it** – decimal years, months, weeks, days, hours, minutes, seconds, nights slept, weekends, % of a year, estimated heartbeats and breaths.
- **Streaks** – current, longest, total sober time across all streaks, average streak, 17-week calendar (sober / urge / slip days).
- **Milestones** – 32 milestones from 24 hours to 25 years with dates and a celebration popup.
- **Money** – saved this streak + all-time, per day/week/month/year, projections, savings goals with ETA, time reclaimed.
- **Urges** – "I'm having an urge" SOS screen (box breathing, your reasons, note to self), urge log with intensity, triggers, outcome; stats by time of day and top triggers.
- **Slips** – log a relapse with triggers and notes; history is kept, deleting the latest slip restores the streak.
- **Why** – your reasons, a note to self for hard moments, daily motivational quote, add your own quotes.
- Multiple trackers, every world currency (auto-detected from your phone region, correct decimals per currency), light/dark mode, JSON export/import, installable PWA that works offline.

## Run
```
python3 -m http.server 8000
```
Open http://localhost:8000. On a phone, host it (e.g. GitHub Pages) and use "Add to Home Screen".
