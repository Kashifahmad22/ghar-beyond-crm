export default function Loading() {
  return <div role="status"><div className="head"><span className="skeleton title" /></div><div className="sheet"><span className="visually-hidden">Loading</span>{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton" />)}</div></div>;
}
