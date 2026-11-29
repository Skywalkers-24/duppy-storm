# Requirements Document: Optional AI Advice

## Introduction
The app is complete without AI. This feature adds one short, friendly paragraph of advice on the plan screen, written by Meta's Muse Spark model through the Meta Model API (Responses API), in the user's language. It is an optional extra with hard limits: it sends no personal data, it can never block the plan, it has a cost cap, and it falls back to a fixed template text on any problem. The key is never in the browser.

## Glossary
- **Advice Function**: the serverless endpoint `api/advice` (the only code that holds the key)
- **Meta Model API**: Meta's hosted API (model `muse-spark-1.3`), OpenAI-compatible, Responses API at `https://api.meta.ai/v1`; pay per token, no free tier
- **Advice Request**: `{ lang, people, babies, olderAdults, pets, houseType, hasVehicle, medicalNeeds, mobilityNeeds }`: counts and flags only
- **Template Advice**: the fixed `advice.template` text in each language
- **Daily Cap**: the maximum model calls per day across all users (`AI_DAILY_CAP`, default 200)
- **Cache Key**: a hash of the Advice Request
- **AI Label**: the visible text "AI-written. Check with local authorities." in the user's language

## Requirements

### Requirement 1
**User Story:** As a user, I want a short plain-language summary for my household.

#### Acceptance Criteria
1. WHEN the plan screen opens and the Advice Function is reachable THEN the app SHALL replace the Template Advice with the model's text and SHALL show the AI Label
2. THE model text SHALL be at most 150 words, in the chosen language, in plain words
3. THE app SHALL show the Template Advice immediately and swap in the AI text only when it arrives

### Requirement 2
**User Story:** As a user, I want the app to work exactly the same without AI.

#### Acceptance Criteria
1. WHEN the key is missing, the cap is reached, the request times out after 12 seconds, the network is offline or the response is invalid THEN the app SHALL keep showing the Template Advice and SHALL NOT show an error
2. THE plan, kit, timeline, shelter, documents and notes SHALL NEVER depend on the model
3. THE app SHALL pass all tests with the Advice Function disabled

### Requirement 3
**User Story:** As a privacy-minded user, I want no personal data sent.

#### Acceptance Criteria
1. THE Advice Request SHALL contain only counts, flags, house type and language
2. THE Advice Request SHALL NOT contain location, place name, names, free text or device identifiers
3. THE Advice Function SHALL NOT log the request body or the key
4. THE Advice Function SHALL validate the request against a strict schema and reject anything else with HTTP 400

### Requirement 4
**User Story:** As the owner, I want a cost ceiling.

#### Acceptance Criteria
1. THE Advice Function SHALL stop calling the model after the Daily Cap and return the template marker
2. THE Advice Function SHALL cache each answer by Cache Key so a repeated household costs nothing
3. THE Advice Function SHALL limit each client to a small number of calls per minute
4. THE Advice Function SHALL set a maximum output length, low reasoning effort, no provider-side storage and a 10 second timeout on every model call
5. THE project SHALL stay free for judges to test until Jan 29, 2027 within these caps

### Requirement 5
**User Story:** As a safety reviewer, I want the model kept inside the plan.

#### Acceptance Criteria
1. THE system prompt SHALL tell the model to use only the plan facts it is given, not to invent official instructions, not to give medical advice, not to predict the weather, and to tell the reader to follow local authorities
2. THE Advice Function SHALL reject output that is empty, over 1200 characters, contains a URL, or contains digits followed by "mg" or "ml"
3. THE `safety-reviewer` agent SHALL review the system prompt and sample outputs in all four languages before release

### Requirement 6
**User Story:** As a maintainer, I want the key safe.

#### Acceptance Criteria
1. THE key SHALL exist only as a server environment variable (`MODEL_API_KEY`), never in `src/`, never in a `VITE_` variable, never in the repository
2. `.env.example` SHALL contain placeholders only and `.env` SHALL be git-ignored
3. THE `secret-guard` hook SHALL check these rules on every edit to server or config files
