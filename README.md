# Gartenbande Hemmingen

Eine ruhige, mobile-first PWA als digitales Schwarzes Brett fuer Hemmingen.

## Funktionen

- Momente teilen: Foto, ein Satz, fertig
- Pflanzentausch: Suche und Biete
- Wer kann helfen: freie Anfrage mit automatischer Einordnung
- Hinweise, Vermisstmeldungen und außergewöhnliche Beobachtungen mit Admin-Freigabe
- „Was daraus wurde“ zeigt die Rückmeldung zu geklärten Beobachtungen
- Dorfplatz, Ortsteile, Sammelalbum und Monatschallenge
- PWA-Unterstuetzung mit Manifest, Icons und Service Worker
- Supabase Magic-Link-Anmeldung und Live-Datenbasis

## Lokal starten

Die App ist statisch und kann direkt ueber einen lokalen Server gestartet werden:

```bash
python -m http.server 4179
```

Dann oeffnen:

```text
http://127.0.0.1:4179/index.html
```

## Supabase

Vor dem Deployment des Dorfplatzes den aktualisierten Inhalt von `supabase-schema.sql` im Supabase SQL Editor ausführen. Das Skript ergänzt bestehende Tabellen, ersetzt die Zugriffsregeln für Hinweise und legt die Lesefunktion für freigegebene Beobachtungen an. Es kann auf einer bestehenden Gartenbande-Datenbank erneut ausgeführt werden.

Danach in Supabase unter `Authentication > URL Configuration` die Live-Domain als Site URL und Redirect URL eintragen.
