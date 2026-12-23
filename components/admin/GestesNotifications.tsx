import { gestesPourAutoriser, NOTE_XIAOMI, type Plateforme } from "@/lib/admin/autoriser";

/** Les gestes pour autoriser les notifications, quand l'appareil les bloque (Vue d'ensemble et Application). */
export function GestesNotifications({ plateforme, installee }: { plateforme: Plateforme; installee: boolean }) {
  return (
    <>
      <ol className="application-etapes t-body t-left">
        {gestesPourAutoriser(plateforme, installee).map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ol>
      {plateforme === "android" ? <p className="t-note">{NOTE_XIAOMI}</p> : null}
    </>
  );
}
