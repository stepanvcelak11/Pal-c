# Můj paměťový svět

Klidný 3D paměťový palác v prohlížeči: tři patrové domy v krajině, poznámky na nástěnkách, u nábytku i kdekoliv ve vzduchu, volná chůze a průlet po vlastní trase. Three.js se načítá z CDN, aplikace nemá žádný build.

## Spuštění

Instalace na plochu a běh offline vyžadují HTTPS nebo `localhost`:

```bash
python3 -m http.server 8000
```

Pak otevři `http://localhost:8000`. Pro mobil a tablet soubory nahraj na libovolný statický hosting s HTTPS (například GitHub Pages) a v prohlížeči zvol „Přidat na plochu“. První spuštění potřebuje internet, další už ne.

## Ovládání

| | PC | Mobil a tablet |
|---|---|---|
| Chůze | WASD nebo šipky, Shift rychleji | joystick vlevo dole |
| Rozhlížení | myš po kliknutí do scény, nebo tažení | tažení prstem mimo joystick |
| Nástěnka | kliknutí nebo E | klepnutí nebo tlačítko vpravo dole |
| Zapamatovat tady | N | tlačítko vpravo dole |
| Sednout si, vstát, lampa, oheň | E | tlačítko vpravo dole |
| Menu | M | tlačítko Menu |
| Průlet | mezerník: pauza a pokračování, WASD: zpět k chůzi | spodní lišta |

## Soubory

- `index.html`, `style.css`: rozhraní
- `app.js`: svět, pohyb, nástěnky, průlet a ukládání (obsah je v úvodním komentáři)
- `houses.js`: domy, nábytek a místa v nich i v krajině
- `sound.js`: zvuky přírody, kroky, oheň a hudba, vše generované bez nahrávek
- `sw.js`, `manifest.json`, `icons/`: PWA; po úpravě souborů zvyš verzi `CACHE` v `sw.js`

Uložená data mají klíč `mujPametovySvet.v1`; data z první verze se načtou beze změny.

Poznámky jsou jen v `localStorage` daného prohlížeče. Mezi zařízeními se přenášejí přes Menu › Záloha.
