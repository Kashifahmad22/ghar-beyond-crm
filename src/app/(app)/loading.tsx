export default function Loading() {
  return <div role="status"><span className="visually-hidden">Loading</span>{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton" />)}</div>;
}
