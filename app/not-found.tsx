import Link from "next/link";

export default function NotFound() {
  return <div className="container section not-found"><span className="eyebrow">NOT FOUND</span><h1>We couldn't find that vehicle.</h1><p className="muted">It may no longer be listed, or the link may be incorrect. Explore the current showroom to see what's available.</p><Link href="/vehicles" className="button button-primary">Back to showroom</Link></div>;
}
