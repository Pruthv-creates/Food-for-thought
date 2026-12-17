# src/lib/logistics

Owner: Shreyas (D2)

checkout, shelf, windows, riders, pools, squads, clubs services.

## Running the ordering demo

Use Node 24.16 or newer on the 24.x line for the locked test dependencies. Run `npm ci` and `npm run dev`. Start at [checkout](http://localhost:3000/checkout). The student pages sit inside the shared shell (`src/components/shell`).

- Riya can place a demo order and collect it at Block B. Block A demonstrates lockers. Kabir defaults to address delivery. Switch personas in the app shell's top bar.
- For a complete window demo, choose a future slot on /windows and place an order. From tracking, open **Rider runs** and find the matching block and time. Click **Fill to 12 and close**, then **Auto**. The simulator keeps the existing orders and fills the remaining places with fixtures. After about 20 seconds, open **Checkout → Track latest order → View pickup shelf** and collect the highlighted order with its OTP.
- To test cancellation instead, choose **Close window now** below eight orders. The student receives normal delivery with the fee waived. To test a kitchen delay, use **Advance** until pickup and choose **Not ready**. Affected orders switch to separate delivery and the remaining restaurant tickets update.
- Start a pool on /pool, switch to Meera and join. Switch back to Riya and close the pool. The failure toggle lets a member retry payment.
- Use /squad/new to select a slot. Fill a demo squad, book it and uncheck two guests before arrival. Calculate shares, then pay or cover each pending amount.

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. For Playwright, use a fresh server and run `npm run test:e2e -- ordering.spec.ts` with Chromium installed. This prototype uses process memory. Restart the server between independent demo sessions. It is unsuitable for multiple workers or real payments.

## Integration points

- Pruthvi can call POST /api/checkout with CheckoutRequest and the same x-persona as the cart. The shared CheckoutResponse carries order, walletAppliedPaise and shelfBag. Replays use the same receipt. The mock token is scoped to a persona and rotates when the cart changes. Replace the local gateway in core.ts and the fixture dispatch in components/ordering/client.ts together when the shared gateway lands. The menu names and slot timestamps currently serve as fixture IDs.
- POST /api/windows/:id/orders accepts cartConfirmToken. Look for error.details.nextWindowId on CUTOFF_PASSED. Scheduled bags appear only when dropped. Direct pickup orders go straight to the shelf in mock mode. A user can view only their own OTP. Ops can collect with a code supplied by the student.
- Arpita's wallet, Supabase and economics implementations are absent in this scaffold. Local events represent late credits and refunds without moving money. Replace the local pricing estimate and zero-only redeem adapter when the engine is ready.
- The ordering styles are scoped under .campus-ordering. The student pages use the app shell's top bar and bottom nav; only `/ops/runs` has its own frame.
- The optional demo fields are demoBatch on window close, fail on pool join, demo on squad join, cancel on squad book and member on pay-share for host coverage. The pool creator sends items with restaurantId to price the first member. The default fixture selects one main item when only restaurantId is provided.

## Squad Table receipt walkthrough

From /squad/new choose a dinner slot, create a squad, fill it to six people and book. Mark all six present. Choose **By item**, change Riya's food to ₹50 and add ₹100 of alcohol for Kabir. Leave everyone else's food at ₹400. The 15% discount applies to food only. Riya has ₹57.50 left from her deposit, and ₹1,300 remains payable across the five other guests. Use **Cover** to pay those shares and expand **Payment requests** to see who owes the host.

The Squad tab lists the current persona's five most recently created squads. Invite links allow students to join while the group is forming. Once booked, only members can open the receipt. This is a demo persona check, with no production authentication. Refunds and payment requests stay in process memory. No real payments or notifications are sent.
