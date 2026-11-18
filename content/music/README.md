# Music

The record player in the room plays the tracks listed in `playlist.json`, with the audio files next to it in this folder:

```json
{ "tracks": [ { "file": "my-song.mp3", "title": "My Song", "artist": "Me" } ] }
```

- Use only music you made or have the rights to. Supported: mp3, ogg, m4a, wav, opus, webm.
- With no tracks, the player uses a built-in lo-fi loop generated in the browser.
- To embed a Spotify or YouTube playlist instead, set `"music": { "embed": "https://open.spotify.com/playlist/..." }` in `content/room.json`. It only loads after the visitor presses "Load player".
