# Blog post draft (edit into your own voice before publishing)

Publish on dev.to, Medium or Hashnode **during the submission period** (before Dec 4, 2:00 PM Pacific). It must say it was written for the Kiroween 2026 hackathon. Prizes go to the top 100 submissions with a blog, so a real, specific post matters. Replace every [bracket] with your own experience.

---

# I turned hurricane prep into a horror game with Kiro (Kiroween 2026)

*This post is part of my submission to the Kiroween 2026 hackathon.*

## The problem
[One or two sentences from your own life: a storm you remember, empty shelves, a family member who waited too long.] Preparedness checklists are useful and easy to ignore. So I asked: what if the checklist haunted you?

## The idea: Duppy Storm
In Caribbean folklore a duppy is a ghost. In Duppy Storm, the ghost is a hurricane. You pick your town and a real storm, Maria for example, and the app replays NOAA's best-track data moved to your location. As it closes in, the interface goes dark, the rain thickens, lightning hits, and the items you have not packed start whispering. At landfall you only see what your flashlight touches. Then you get a real household plan that works offline.

[Screenshot: calm start screen next to the landfall screen]

## How Kiro shaped the build
**Specs first.** I wrote eight specs (`.kiro/specs`). Each requirement uses EARS form, for example "WHEN medical needs are set THEN the plan SHALL add a critical medicine item". The design files list correctness properties before any code. [Your observation: did this feel slower at first? Where did it pay off?]

**Property-based tests.** Those properties became fast-check tests: water is always at least one gallon per person per day, dread never drops as the storm gets closer, lightning never exceeds three flashes per second. [Did any property fail first? If so, what did it find? If not, say that honestly.]

**Steering.** A `safety.md` steering file made Kiro treat every number as a claim that needs a source, which matters for an app about real danger. A global steering rule made Kiro run every build and test in Docker. [Which steering rule changed Kiro's output most for you?]

**Hooks.** Editing the English strings triggers a hook that syncs Spanish, French and Dutch and runs the translation test. Editing a UI file triggers an accessibility check. [One time a hook saved you work.]

**Browser tests found real bugs.** Playwright with axe-core found that my blackout effect hid the header (1.4:1 contrast) and that a fast tap on Play could be lost while the map loaded. A unit test would never have caught either.

## What I would do differently
[Your honest answer.]

## Try it
[Live link] · [GitHub link] · [YouTube demo]

*Duppy Storm is a planning aid and a game, not an official warning. Always follow your local authorities.*
