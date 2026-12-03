const fmt = (n) => Number(n ?? 0).toLocaleString();

/** SDG 12 impact numbers: used for the community on the home page and per member on "My loans". */
export default function ImpactStats({ impact, extra = [] }) {
  if (!impact) return null;
  const stats = [
    { value: fmt(impact.loans), label: 'loans instead of purchases' },
    { value: `${fmt(impact.co2SavedKg)} kg`, label: 'CO₂e avoided (est.)' },
    { value: `KES ${fmt(impact.moneySavedKes)}`, label: 'not spent on new items' },
    ...extra,
  ];
  return (
    <div className="impact-stats">
      {stats.map((s) => (
        <div key={s.label} className="impact-stat">
          <span className="impact-value">{s.value}</span>
          <span className="impact-label">{s.label}</span>
        </div>
      ))}
    </div>
  );
}
