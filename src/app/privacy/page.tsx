import Link from "next/link";
import { ContactLink, LegalPage, LegalSection } from "@/components/legal";

export const metadata = {
  title: "Privacy policy",
  description: "What Lumiere collects, why, who handles it, and how to get it deleted.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={
        <p>
          Lumiere is a place to track the movies and shows you watch. This page explains, in plain words, what we collect,
          why, who helps us run the site, and how you can see or delete your information. Questions: <ContactLink />.
        </p>
      }
    >
      <LegalSection title="The short version">
        <ul>
          <li>We only collect what the site needs to keep your list and profile.</li>
          <li>We don’t sell your information, and we don’t show ads or use ad trackers.</li>
          <li>You can make your profile private, download your data, and delete your account yourself at any time.</li>
        </ul>
      </LegalSection>

      <LegalSection title="What we collect">
        <p>
          <strong>Browsing without an account:</strong> nothing is stored about you. Like any website, our hosting provider
          sees your IP address and browser type when you load a page, and keeps short-term technical logs.
        </p>
        <p>
          <strong>When you sign in</strong> with Google, Discord or an email link, we receive your email address and, from
          Google or Discord, your name and profile picture. We never see or store your Google or Discord password. If you set
          a Lumiere password in Settings, it is stored scrambled (hashed) by our sign-in provider, never in plain text.
        </p>
        <p>
          <strong>What you add yourself:</strong> your username, profile picture, banner and bio; the titles on your list
          with their status, scores, episode progress, favorites, private notes and watchlists; reviews you post; your
          answers to suggestions (“Not interested”, “Already seen”, “More like this”); and your settings (profile visibility and the country
          used for “where to watch”).
        </p>
        <p>
          <strong>The browser extension</strong>, if you add it and sign in, runs only on Netflix, Prime Video, JioHotstar and
          Apple TV. When you start watching something, when you’re nearly done, and when you open the extension while it plays,
          it sends us the title, year, season and episode, so we can find it and update your list. It doesn’t send your streaming account,
          your viewing history or anything else you browse. Turn off “Mark things as watched for me” and it sends something
          only when you open it or press a button. Your choices and sign-in are kept in your browser.
        </p>
        <p>
          <strong>Cookies:</strong> we use only the cookies needed to keep you signed in. No analytics, advertising or
          tracking cookies.
        </p>
      </LegalSection>

      <LegalSection title="How we use it">
        <ul>
          <li>To run your account: save your list, show your profile and keep you signed in.</li>
          <li>
            To suggest titles you might like, worked out on our own servers from your list, scores and answers to
            suggestions. Nothing is sent to an outside company for this.
          </li>
          <li>To send sign-in links and messages about your account, such as an email change. No newsletters or marketing.</li>
          <li>
            To build site-wide numbers, like our rankings, from everyone’s scores combined. These never show who gave which
            score.
          </li>
          <li>To keep the site safe, for example by limiting how fast one account or email address can make changes.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Who can see your information">
        <p>
          With a <strong>public</strong> profile, anyone can see your username, picture, banner, bio, list, scores, favorites
          and profile stats, and your reviews appear on title pages under your username. With your profile set to{" "}
          <strong>only me</strong> (in <Link href="/settings">Settings</Link>), others see only your username and picture,
          and your reviews are hidden from everyone but you. Your notes on titles, your suggestions and your email address are
          never shown to other people. How many people have a title on their list is shown as a total, without names.
        </p>
      </LegalSection>

      <LegalSection title="Services that help run Lumiere">
        <p>These companies handle data for us, only to provide their service:</p>
        <ul>
          <li>
            <strong>Supabase</strong>: our database, sign-in and picture storage. Your account and list live here, in Tokyo,
            Japan.
          </li>
          <li>
            <strong>Vercel</strong>: hosts the website (servers in Tokyo, with copies of pages cached around the world).
          </li>
          <li>
            <strong>Upstash</strong>: briefly counts requests per account or email address, to stop abuse.
          </li>
          <li>
            <strong>Resend</strong>: delivers sign-in emails.
          </li>
          <li>
            <strong>Google and Discord</strong>: only if you choose to sign in with them. Their own privacy policies apply to
            your accounts there.
          </li>
          <li>
            <strong>TMDB</strong>: posters and pictures load straight from TMDB’s servers, so TMDB sees your IP address when
            they load. It doesn’t learn who you are on Lumiere.
          </li>
        </ul>
        <p>
          Your information may be processed outside your country, mainly in Japan and the United States. Links to IMDb,
          Rotten Tomatoes, streaming services and other sites take you to their pages, where their own policies apply.
        </p>
      </LegalSection>

      <LegalSection title="Keeping and deleting your information">
        <p>
          We keep your account and list until you delete them. In <Link href="/settings#account">Settings</Link>, under
          Account, you can download a copy of everything we keep about you (a JSON file) and delete your account. Deleting
          your account removes your profile, list, scores, notes, reviews, watchlists and pictures straight away and for good;
          it can’t be undone. Short-term technical logs and backups at our providers expire on their own within a few weeks.
          You can also email <ContactLink /> from the address you sign in with and we’ll do it for you.
        </p>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          Depending on where you live, you may have the right to see, correct, download or delete your information, or object
          to how it’s used. You can change your profile, list and settings yourself at any time; for anything else, email{" "}
          <ContactLink />. We reply within 30 days.
        </p>
      </LegalSection>

      <LegalSection title="Age">
        <p>
          You need to be at least 13 to make an account. If you believe a child under 13 has signed up, tell us and we’ll
          delete the account.
        </p>
      </LegalSection>

      <LegalSection title="Changes to this policy">
        <p>
          If we change this policy, we’ll update the date at the top. For big changes, we’ll let signed-in users know on the
          site before they take effect.
        </p>
      </LegalSection>

      <p className="text-sm text-muted">
        See also our <Link href="/terms">terms of service</Link>.
      </p>
    </LegalPage>
  );
}
