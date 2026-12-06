import Link from "next/link";
import { ContactLink, LegalPage, LegalSection } from "@/components/legal";

export const metadata = {
  title: "Terms of service",
  description: "The rules for using Lumiere, in plain words.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of service"
      intro={
        <p>
          These terms are the agreement between you and Lumiere when you use the site. By using Lumiere you agree to them.
          They’re written to be readable; if anything is unclear, ask us at <ContactLink />.
        </p>
      }
    >
      <LegalSection title="Who can use Lumiere">
        <p>
          Anyone can browse. To make an account you need to be at least 13 years old. One account per person, please, and
          keep your sign-in details to yourself: you’re responsible for what happens on your account.
        </p>
      </LegalSection>

      <LegalSection title="Your content">
        <p>
          Your username, picture, banner, bio, list, scores, notes and reviews are yours. By adding them, you let us store and show them on
          Lumiere, following the visibility you choose in Settings, and include your scores, without your name, in site-wide
          numbers like our rankings. That permission ends when you delete the content or your account, apart from those
          anonymous totals.
        </p>
        <p>Only upload pictures and text you have the right to use.</p>
        <p>
          Reviews are public under your username (unless your profile is private). Keep them about the title, and warn before
          spoilers. Moderators may remove reviews that break the rules below.
        </p>
      </LegalSection>

      <LegalSection title="What’s not allowed">
        <ul>
          <li>Usernames, pictures, banners or bios that are hateful, harassing, sexual, violent or illegal.</li>
          <li>Pretending to be someone else.</li>
          <li>Spam, or using bots or scripts to copy the site, create accounts or flood it with requests.</li>
          <li>Trying to break into accounts or the site, or getting around its limits and security.</li>
        </ul>
        <p>
          We may remove content or suspend accounts that break these rules. For anything short of serious abuse, we’ll tell
          you why.
        </p>
      </LegalSection>

      <LegalSection title="Movie and TV information">
        <p>
          Titles, pictures, cast and where-to-watch details come from TMDB, and outside scores from IMDb, Rotten Tomatoes,
          Metacritic and Letterboxd via MDBList. Lumiere isn’t endorsed by any of them. We show this information as we receive
          it and can’t promise it’s complete or correct, especially what’s streaming where, which changes often: check the
          service before you pay for anything.
        </p>
        <p>
          Posters, logos and pictures belong to their owners and are shown only to identify the titles. Please don’t copy
          them from Lumiere.
        </p>
      </LegalSection>

      <LegalSection title="The service">
        <p>
          Lumiere is free and provided “as is”. We work to keep it running and your list safe, but we can’t promise it will
          always be available or error-free, and we may change or remove features. To the extent the law allows, Lumiere
          isn’t liable for indirect losses or for losses caused by things outside our control. Nothing in these terms limits
          rights you have under the law where you live.
        </p>
      </LegalSection>

      <LegalSection title="Leaving">
        <p>
          You can stop using Lumiere and delete your account at any time in Settings, or ask us to (see the{" "}
          <Link href="/privacy">privacy policy</Link>). We may close accounts that seriously or repeatedly break these
          terms.
        </p>
      </LegalSection>

      <LegalSection title="Changes to these terms">
        <p>
          If we change these terms, we’ll update the date at the top. For big changes, we’ll let signed-in users know on the
          site before they take effect. Using Lumiere after that means you accept the new terms.
        </p>
      </LegalSection>

      <p className="text-sm text-muted">
        Questions about these terms: <ContactLink />.
      </p>
    </LegalPage>
  );
}
