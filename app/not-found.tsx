import Link from "next/link";

export default function NotFound() {
  return (
    <div className="narrow">
      <h1>We couldn’t find that page.</h1>
      <p className="lead">The link may be old, or the piece may no longer be sold.</p>
      <Link href="/shop" className="btn">
        Shop all pieces
      </Link>
    </div>
  );
}
