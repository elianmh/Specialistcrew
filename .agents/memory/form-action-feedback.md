---
name: Form action feedback
description: Why form-management confirmations and navigation need visible in-page feedback.
---

In Formularios, use in-page confirmation dialogs for destructive actions and sending-status confirmation rather than browser-native confirm windows.

**Why:** Native browser dialogs can be suppressed in embedded previews. The user reported that many form-management buttons appeared to do nothing.

**How to apply:** Require an explicit confirmation before mutation, keep cancellation available before sending, and display pending, success, and error states. Opening an editor or inline preview must also scroll and move focus to it; setting state below the visible area is not sufficient feedback. If clipboard access fails, select the link and explain manual copying instead of failing silently.