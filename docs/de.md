# Google Family Link

Sperren Sie die Geräte Ihrer Kinder und verfolgen Sie deren Bildschirmzeit in Gladys, über Google Family Link.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Google Family Link** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Google bietet keine öffentliche Family-Link-API: Die Integration nutzt dieselben privaten Schnittstellen wie die Family-Link-Webseite, mit den Cookies einer Google-Sitzung. Google dokumentiert sie nicht, sie können sich ändern; die Integration arbeitet nur über die Cloud.

1. Melden Sie sich auf [families.google.com](https://families.google.com/families) mit dem Elternkonto an.
2. Öffnen Sie die Entwicklertools des Browsers (Reiter Netzwerk), laden Sie die Seite neu, wählen Sie eine Anfrage an Google und kopieren Sie deren Anfrage-Header **Cookie**. Er muss `SAPISID` enthalten.
3. Fügen Sie ihn in das Feld **Google-Cookies** der Integration ein und speichern Sie. Der Wert wird als Geheimnis gespeichert und nie protokolliert.
4. Optional: Ändern Sie das **Aktualisierungsintervall** (60 s bis 1 h, standardmäßig 5 Minuten).

Cookies laufen ab. Lehnt Google sie ab, zeigt der Status das an: Fügen Sie neue ein.

## Verwendung

Starten Sie im Reiter **Erkennung** eine Suche: Jedes Gerät jedes beaufsichtigten Kindes wird aufgelistet. Jedes Gerät hat:

- **Gesperrt**: Der Schalter sperrt oder entsperrt das Gerät (der Zustand folgt Family Link);
- **Bildschirmzeit heute**: heute genutzte Minuten (nur lesbar).

## Szenen und Dashboards

- **Auslöser „Gerätesperre geändert“**: Ein Gerät wurde über Gladys oder Family Link gesperrt oder entsperrt. Filter: Gerät, neuer Zustand; Variablen: `state`, `device_name`, `child_name`. Die erste Messung nach einem Start löst nichts aus.
- **Aktionen „Gerät sperren“**, **„Gerät entsperren“** (Ausgabe `done`) und **„Geräte aktualisieren“** (Ausgabe `devices`).
- **Widget „Kindergeräte“**: Sperrzustand jedes Geräts mit Aktualisierungsknopf.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder öffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-google-family-link/issues).
