# Ship a player update

Lucien or Cloud can do this. Engineer does not have to be in the session.

One release. Both files. Same version. Players already look here.

- Tag: `v1.0.33`
- Phone: `AshenFrontier-1.0.33.apk`
- PC: `AshenFrontier-1.0.33.exe`

The apk must be signed with the existing Ashen Frontier key (the one on 1.0.32). A new key will not install over the old game. Do not put the keystore or the password in chat or in this repo.

You need `gh` logged in as someone with push on this repo, and `apksigner` from Android build-tools.

```
node publish-player-release.mjs 1.0.33 signed.apk game.exe --check
node publish-player-release.mjs 1.0.33 signed.apk game.exe
```

`--check` uploads nothing. It stops a bad signature, a wrong version number, or a missing exe.

Cloud still needs to be added to this repo before Cloud's GitHub login can publish. Lucien already can.
