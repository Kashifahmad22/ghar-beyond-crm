import Link from 'next/link';
export default function NotFound() {
  return <><div className="head"><h1>That page is not here</h1></div><div className="stack"><p>It may have been removed, or your login may not be allowed to open it.</p><Link className="btn" href="/trips">Go to trips</Link></div></>;
}
