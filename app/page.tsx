import Link from "next/link";

export default function Home() {
  return (
    <>
      <h1>Website analytics without cookies.</h1>
      <p className="muted">Traffic, sources and AI referrals on one screen. Open source and self-hostable.</p>
      <p><Link className="button" href="/sites">Get started</Link></p>
    </>
  );
}
