import { LegalShell, S, U } from '@/components/Legal';

export const metadata = { title: 'Privacy Policy — Plug AI' };

export default function Privacy() {
  return (
    <LegalShell title="Privacy Policy" updated="December 30, 2026">
      <U>
        Plug AI (“Plug AI”, “we”, “us”, “our”) operates an AI dating &amp; texting assistant that turns
        chat screenshots or profile text into suggested replies. This policy explains exactly what happens
        to your data — in plain language. By using the app you agree to this policy.
      </U>

      <S>1. Zero-Retention Policy for Screenshots</S>
      <U>
        Uploaded chat screenshots and text inputs are <b>transmitted securely via HTTPS</b>, processed in
        <b> real-time memory</b> by third-party AI APIs (such as Google Gemini / OpenAI) solely to generate
        suggestions, and are <b>immediately and permanently deleted</b> after your response is returned. We
        <b> never store, view, sell, or train AI models</b> on user screenshots. We do not keep copies on our
        servers, disks, logs or backups, and we do not use your conversations for advertising or model training.
      </U>

      <S>2. Third-Party Consent Disclaimer</S>
      <U>
        Before uploading a screenshot, please <b>crop out personal identifiers</b> such as phone numbers, full
        names, profile photos, addresses, or any financial information. You are also <b>responsible for
        respecting the privacy of the people you message</b>: only upload conversations you are a part of, and
        never upload someone else’s private content without their consent. If a screenshot contains another
        person’s data, you confirm you have their consent to share it for processing.
      </U>

      <S>3. Data We Collect</S>
      <U>
        We deliberately keep data collection minimal:
      </U>
      <U>
        <b>(a) Account email</b> — if you create an account or subscribe, we collect your email address solely
        for login, receipts and service notices. <b>(b) Subscription status</b> — whether your plan is free,
        weekly, monthly or lifetime, so the app knows what you can access. <b>(c) Anonymous usage analytics</b> —
        aggregated, non-identifying metrics such as pages viewed, features used and device type, which help us
        fix bugs and improve the app. Analytics are never linked to your chat content, because we do not store
        your chat content at all.
      </U>
      <U>
        Your free-generation credit count is stored <b>locally in your browser (localStorage)</b> on your own
        device. Clearing your browser storage resets it.
      </U>

      <S>4. Payments</S>
      <U>
        Payments, if you choose to subscribe, are processed by third-party payment processors (such as
        <b> Stripe</b> or <b>Lemon Squeezy</b>). Your card details go directly to the processor over encrypted
        connections — we never see or store your full card number. We receive only a subscription status
        (active, cancelled or refunded) and enough information to issue receipts.
      </U>

      <S>5. AI Providers</S>
      <U>
        Message generation is performed by third-party AI providers, currently <b>Google Gemini</b>. When you
        use the app, the compressed screenshot or the text you typed, together with a short instruction, is sent
        to that provider to produce your suggestions. Their own privacy and terms govern how they handle that
        transient data during processing.
      </U>

      <S>6. Age Restriction — Strictly 18+ Only</S>
      <U>
        Plug AI is <b>strictly for adults aged 18 or over</b>. We do not knowingly collect, process or retain
        any data from anyone under 18. If we learn that a user is under 18, their access is terminated and any
        associated data is deleted. If you believe a minor has used the app, contact us and we will act promptly.
      </U>

      <S>7. Cookies &amp; Local Storage</S>
      <U>
        We use only what the app needs to function: localStorage for your credit count and preferences. We do
        not use advertising or cross-site tracking cookies.
      </U>

      <S>8. Your Rights</S>
      <U>
        Because of our zero-retention design, most of your data is already gone by the time you close the app.
        For the data that does exist (email, subscription status), you may request access, correction or
        deletion at any time by emailing <b>privacy@plugai.app</b> — we respond within 30 days. Deleting your
        email also cancels any stored subscription link with it.
      </U>

      <S>9. Security</S>
      <U>
        All traffic is encrypted with HTTPS/TLS. Processing happens in ephemeral server memory and is discarded
        after each request. No system is perfectly secure, but our architecture minimises what could ever be at
        risk: there is simply no conversation database to breach.
      </U>

      <S>10. International Transfers</S>
      <U>
        Our hosting and AI providers may process data in countries other than your own (for example the United
        States). Because inputs are deleted immediately after processing, no lasting copy exists in any country.
      </U>

      <S>11. Changes to This Policy</S>
      <U>
        We may update this policy as the product evolves. Material changes will be announced in the app or on
        this page with a new “last updated” date. Continued use after changes means acceptance.
      </U>

      <S>12. Contact</S>
      <U>
        Questions about this policy? Email <b>privacy@plugai.app</b>.
      </U>
    </LegalShell>
  );
}
