---
name: Optional AI availability
description: Keep core application features usable when AI credentials are unavailable.
---

Treat AI configuration as optional for starting the application; AI requests must fail explicitly when not configured.

**Why:** Missing AI integration configuration prevented the whole server from starting while the user only needed to test administration and declined supplying a key.

**How to apply:** Keep AI initialization out of unconditional startup imports. Preserve login, administration, and non-AI content operations without AI credentials; return a clear unavailable response for AI operations.
