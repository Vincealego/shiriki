export default function AvailabilityBadge({ item }) {
  return item.availableUnits > 0 ? (
    <span className="badge badge-success">{item.availableUnits} available</span>
  ) : (
    <span className="badge badge-warning">All out on loan</span>
  );
}
