/** رسم أعمدة بسيط (سلسلة وحدة، لون الماتشا) مع تلميح عند المرور */
export function BarChart({
  data,
  height = 200,
  format,
  labelEvery = 1,
}: {
  data: { label: string; value: number; tip: string }[];
  height?: number;
  format: (v: number) => string;
  labelEvery?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="bar-chart" style={{ height: height + 28 }} dir="ltr">
      <div className="bar-grid" style={{ height }}>
        <span style={{ bottom: "100%" }}>{format(max)}</span>
        <span style={{ bottom: "50%" }}>{format(max / 2)}</span>
      </div>
      <div className="bars" style={{ height, gridTemplateColumns: `repeat(${data.length}, 1fr)` }}>
        {data.map((d, i) => (
          <div key={i} className="bar-slot" tabIndex={0} aria-label={d.tip}>
            <div className="bar" style={{ height: `${(d.value / max) * 100}%` }} />
            <div className="bar-tip" role="tooltip">{d.tip}</div>
          </div>
        ))}
      </div>
      <div className="bar-labels" style={{ gridTemplateColumns: `repeat(${data.length}, 1fr)` }}>
        {data.map((d, i) => <span key={i}>{i % labelEvery === 0 ? d.label : ""}</span>)}
      </div>
    </div>
  );
}
