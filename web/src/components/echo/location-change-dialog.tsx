import { Dialog } from "@/components/shared/dialog";
import type { WildfirePoint } from "@/lib/data/wildfire";

export function LocationChangeDialog({ candidate, onCancel, onConfirm }: {
  candidate: WildfirePoint; onCancel: () => void; onConfirm: (point: WildfirePoint) => void;
}) {
  return <Dialog kind="confirm" title="Change analysis location?" onClose={onCancel}>
    <p>Check alerts, hazards and nearby earthquakes for latitude {candidate.latitude.toFixed(5)}, longitude {candidate.longitude.toFixed(5)}?</p>
    <div className="location-dialog-actions">
      <button className="text-button" type="button" onClick={onCancel}>Keep current location</button>
      <button className="primary-button" type="button" onClick={() => onConfirm(candidate)}>Analyze this location</button>
    </div>
  </Dialog>;
}
