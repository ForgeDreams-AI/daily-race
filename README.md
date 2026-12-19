# So I Died - Part One: The Forest

Browser game from Logan Abele's book *So I Died*. Play Kaelen and the Turnip Company through Part One: survive the Mossbrook raid, kill the Thorn Brute, beat Grubnak, and free the Thornmother (the First Seal).

Built with: Three.js (render), Jolt Physics WASM (bodies), Recast Navigation WASM (enemy pathing).

    npm install
    npm run build      # bundles src/main.js -> dist/game.js (committed, so static hosting works)
    python3 -m http.server   # open http://localhost:8000

Controls: WASD/arrows/touch joystick, Space/click/ATTACK, hold E/FREE to free a Warden.
