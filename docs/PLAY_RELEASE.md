# Android: vom internen Test in die Produktion

Der bestehende Tag-Workflow `submit-android.yml` lädt ein neues Bundle nur in den
internen Test. `promote-android.yml` läuft **ausschließlich manuell**. Er weist
Google Play an, dasselbe Bundle über dessen Versionscode zu verwenden. Er baut
nichts neu, lädt kein AAB hoch und erhöht den Versionscode nicht.

## Ablauf

1. Unter `release-notes/android/<App-Version>.json` die Hinweise für `de-DE` und
   `en-US` pflegen, jeweils höchstens 500 Zeichen. Beispiel:
   [1.0.6.json](../release-notes/android/1.0.6.json). Die App-Version kommt aus
   dem ausgewählten EAS-Build, nicht aus dem aktuellen Stand von `app.json`.
2. Nach dem internen Test den **Android-VersionCode** aus dem getesteten Build
   ablesen. Für 1.0.6 ist das `5`, nicht die Versionsnummer oder die Build-UUID.
3. In [Expo Workflows](https://expo.dev/accounts/plemo/projects/zutatenkompass/workflows)
   `promote-android.yml` auf dem geprüften `main`-Stand mit `version_code` und
   `mode=preview` starten. Alternativ im Repository mit aktueller EAS CLI:

   ```bash
   git fetch origin main
   SHA=$(git rev-parse origin/main)
   eas workflow:run .eas/workflows/promote-android.yml --ref "$SHA" -F version_code=5 -F mode=preview
   ```

4. Vorschau, Versionscode und beide Texte prüfen. `preview` legt **kein** Play-Edit
   an. Erst wenn die Freigabe zur Produktion vorliegt, denselben Stand und
   Versionscode mit `mode=publish` starten. Dieser Modus reicht einen vollständigen
   Produktions-Rollout ein, keine gestaffelte Freigabe.

   ```bash
   eas workflow:run .eas/workflows/promote-android.yml --ref "$SHA" -F version_code=5 -F mode=publish
   ```

5. In der Play Console den Prüfstatus kontrollieren. Googles Prüfung und ggf.
   die manuelle Veröffentlichung bei aktivierter verwalteter Veröffentlichung
   bleiben bestehen. Die Store-Beschreibung wird nicht verändert.

## Rechte und Fehlerfälle

- Nur vertrauenswürdige, geprüfte Revisionen starten. Der Job verlangt bei Expo
  mindestens Release Manager und verwendet das bereits für diese App bei Expo
  hinterlegte Google-Play-Dienstkonto nur im Arbeitsspeicher. Es benötigt für
  `com.zutatenkompass` Lesezugriff und die Berechtigung zur Produktion. Ein
  erfolgreicher interner Upload allein belegt diese Berechtigung nicht.
- Keine Schlüssel in Git, CLI-Parameter oder Logs schreiben. Die Zuordnung des
  Submit-Schlüssels und der Build werden per Expo GraphQL ermittelt. Ändert sich
  diese Schnittstelle, erst die Vorschau reparieren, nicht manuell nachladen.
- Keine parallelen Änderungen in der Play Console. Vorher auch andere nicht
  eingereichte Änderungen prüfen. Die Produktion wird bei Konflikten nicht
  automatisch überschrieben und eine laufende Prüfung nicht abgebrochen.
- Bei unklarem Commit-Ergebnis oder fehlender Rückbestätigung zuerst den
  Produktions-Track prüfen, nicht blind neu starten. `pnpm test:play-release`
  prüft den Ablauf lokal ohne Anmeldedaten oder Store-Zugriff.
