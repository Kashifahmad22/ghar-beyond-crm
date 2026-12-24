'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <><div className="head"><h1>This page did not load</h1></div><div className="stack"><p>Nothing was lost. Try again, and if it keeps happening tell whoever runs the server.</p><button className="btn" onClick={reset}>Try again</button></div></>;
}
