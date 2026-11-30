---
name: Accountant approval boundaries
description: User's final decision on accountant versus administrator financial authority.
---

Kế toán xem, thống kê và gửi yêu cầu để admin duyệt. Kế toán không tự duyệt yêu cầu hoặc chi tiền.

**Why:** The user explicitly changed the earlier choice that would have allowed accountants to approve withdrawals.

**How to apply:** Enforce this boundary in both the UI and backend permissions, including approval endpoints and any alternate action routes. Keep administrator approval separate from accountant request submission.
