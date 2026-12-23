export function Panel({ title, sub, children, action }) {
  return <div className="panel"><div className="panel-head"><h3>{title}</h3><small>{sub}</small></div>{children}{action}</div>;
}
