import { LegalShell, S, U } from '@/components/Legal';

export const metadata = { title: 'Refund Policy — Plug AI' };

export default function Refund() {
  return (
    <LegalShell title="Refund Policy" updated="December 30, 2026">
      <U>
        We want you to be happy with Plug AI. This policy explains when and how refunds work for
        subscriptions and one-time purchases, in line with payment processor requirements (Stripe /
        Lemon Squeezy) and applicable consumer law.
      </U>

      <S>1. Try Before You Buy</S>
      <U>
        The Service includes a <b>free tier of 3 generations</b> before any payment is required. We encourage
        you to use it first so you know exactly what you are paying for.
      </U>

      <S>2. Digital Product Nature</S>
      <U>
        Plug AI sells access to an AI text-suggestion Service. Once a billing period has started and the
        Service has been used, the digital content has been supplied — this matters for the refund rules below.
      </U>

      <S>3. Subscriptions (Weekly / Monthly)</S>
      <U>
        <b>Cancellation:</b> you can cancel anytime before your renewal date to stop all future charges — no
        questions asked. Cancelling does not automatically refund the current period.
      </U>
      <U>
        <b>Refund window:</b> if something went wrong with your subscription (for example, you were charged
        after cancelling, you were double-charged, or the Service was materially unavailable), email us within
        <b> 7 days of the charge</b> and we will make it right — a repair, credit, or full refund of that
        charge, at your choice where feasible.
      </U>
      <U>
        <b>General change of mind:</b> if you have used the Service in the current billing period, the used
        portion is non-refundable. If you have <b>not</b> used any generation in the period and ask within 48
        hours of the charge, we refund in full as a courtesy.
      </U>

      <S>4. Lifetime Purchases</S>
      <U>
        Lifetime purchases are eligible for a <b>full refund within 7 days of purchase</b>, provided the
        Service has been used for no more than a reasonable handful of generations to test it. After that,
        lifetime purchases are non-refundable, except where the Service is materially broken or the payment was
        made in error.
      </U>

      <S>5. Right of Withdrawal (EU / UK &amp; similar)</S>
      <U>
        If your local law grants a statutory right of withdrawal for digital content, purchasing a
        subscription and immediately requesting access to the Service means the content is supplied without
        delay and the withdrawal right ends once delivery begins. Where your mandatory local consumer law
        gives you stronger rights than this policy, those rights apply.
      </U>

      <S>6. How to Request a Refund</S>
      <U>
        Email <b>billing@plugai.app</b> with (a) the email or account used at purchase, (b) the order/receipt
        ID from your payment confirmation, and (c) a one-line reason. We review every good-faith request and
        reply within 5 business days. Approved refunds are returned to the original payment method; your bank
        or card may take 5–10 additional business days to show it.
      </U>

      <S>7. Chargebacks</S>
      <U>
        Please talk to us before filing a chargeback — refund requests are handled quickly and politely.
        Chargebacks filed without first contacting us may result in suspension of access, and we may submit
        evidence of Service usage to the processor to resolve the dispute.
      </U>

      <S>8. Abuse</S>
      <U>
        Repeated refund abuse (buying, using heavily and refunding, again and again) may lead to refusal of
        future refunds and termination of access.
      </U>

      <S>9. Contact</S>
      <U>
        Everything billing-related: <b>billing@plugai.app</b>.
      </U>
    </LegalShell>
  );
}
