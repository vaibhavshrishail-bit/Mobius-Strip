// Static, silent H.264. Native HLS on Apple devices, otherwise append the same
// fragments to a single MediaSource so the video element survives every join.
//
// There are three ways to show the film, and lobby-film.js moves on to the next one when a way shows no picture:
//   mse   the fragments appended to one MediaSource
//   file  one plain MP4 of the same film (the 30-frame stream, remuxed, not re-encoded)
//   hls   the playlist itself, played by the browser
// A television's browser can say it plays HLS and then show nothing, with no error. So the playlist goes first only on
// Apple's own media stack (told by its AirPlay event, not by the browser's name) or where there is no MediaSource.
export function filmWays(video) {
  const can = (type) => { try { return !!video.canPlayType(type); } catch (e) { return false; } };
  const mse = !!window.MediaSource, hls = can('application/vnd.apple.mpegurl');
  if (hls && (!mse || 'WebKitPlaybackTargetAvailabilityEvent' in window)) return mse ? ['hls', 'mse', 'file'] : ['hls', 'file'];
  return (mse ? ['mse'] : []).concat(['file'], hls ? ['hls'] : []);
}

// opts.endless (MediaSource only): after the last piece comes the first again, on the same clock, so the picture never
// seeks back to the start. A television freezes for about a second when a film loops by seeking; this way it does not
// loop at all. The film starts the plain way (all of it, then its end), and is extended from behind while it plays;
// what has been watched is let go. opts.from is the film time to begin at, and the
// function that is returned carries `offset`: add it to video.currentTime and take the remainder by FILM_SECONDS to get
// the film time.
export const FILM_SECONDS = 40;
export function streamFilm(video, light, failed, way, opts) {
  const base = 'cinema/media/v3/' + (light ? '30/' : '60/');
  way = way || filmWays(video)[0];
  if (way === 'hls') {
    video.src = base + 'index.m3u8';
    return () => {};
  }
  if (way === 'file') {
    video.src = 'cinema/media/v3/film-30.mp4';
    return () => {};
  }

  const endless = !!(opts && opts.endless) && way === 'mse' && !!window.MediaSource;
  const controller = new AbortController();
  const { signal } = controller;
  let url;
  const fail = () => { if (!signal.aborted) failed(); };
  const read = async file => {
    const res = await fetch(base + file, { signal });
    if (!res.ok) throw Error('Missing film segment');
    return res.arrayBuffer();
  };

  async function open(source) {
    const list = await read('index.m3u8');
    const segments = new TextDecoder().decode(list).split(/\r?\n/).filter(s => /^\d+\.m4s$/.test(s));
    if (!segments.length) throw Error('No film segments');
    // An endless strip may begin part-way through the film: at the piece that holds opts.from.
    const first = endless ? Math.floor((((opts.from || 0) % FILM_SECONDS) + FILM_SECONDS) % FILM_SECONDS / (FILM_SECONDS / segments.length)) : 0;
    stop.offset = first * (FILM_SECONDS / segments.length);
    const init = await read('init.mp4');
    if (signal.aborted) return;
    if (!source) {
      // Last resort for browsers with plain MP4 support only.
      const parts = [init];
      for (const file of segments) parts.push(await read(file));
      if (signal.aborted) return;
      url = URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
      video.src = url;
      video.play().catch(() => {});
      return;
    }
    const bytes = new Uint8Array(init);
    const offset = bytes.findIndex((c, i) => c === 97 && bytes[i+1] === 118 && bytes[i+2] === 99 && bytes[i+3] === 67);
    if (offset < 0) throw Error('Missing AVC decoder configuration');
    const codec = Array.from(bytes.slice(offset+5, offset+8), n => n.toString(16).padStart(2, '0')).join('');
    const buffer = source.addSourceBuffer('video/mp4; codecs="avc1.' + codec + '"');
    // Place the first presentation timestamp at zero, including B-frame encodes.
    buffer.mode = "sequence";
    buffer.addEventListener('error', fail);
    const append = data => new Promise(resolve => {
      buffer.addEventListener('updateend', resolve, {once:true});
      buffer.appendBuffer(data);
    });
    await append(init);
    // The film goes in whole and its end is declared, exactly as it always has been: that is the way seen to start on a
    // television. (A version that fed only a few seconds and declared no end was the one change at the start before
    // the film stopped starting on that set.)
    let n = first;
    for (; n < segments.length; n++) {
      if (signal.aborted) return;
      const data = await read(segments[n]);
      if (signal.aborted) return;
      await append(data);
    }
    if (signal.aborted) return;
    if (source.readyState === 'open') source.endOfStream();
    if (!endless) return;
    // An endless strip is then kept going from behind: before the picture reaches the end, the next few pieces of the
    // film are added after it (which opens the stream again for a moment) and the end is declared once more. What has
    // been watched is let go. If the browser will not have it, the film is left as it stands and loops the plain way,
    // by seeking back to its start; lobby-film.js notices a film that stops and starts it again without this.
    const AHEAD = 14, BEHIND = 8, BATCH = 5, sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const edge = () => { try { const r = buffer.buffered; return r.length ? [r.start(0), r.end(r.length - 1)] : [0, 0]; } catch (e) { return [0, 0]; } };
    try {
      while (!signal.aborted) {
        const to = edge()[1];
        if (video.currentTime < 2 || to - video.currentTime >= AHEAD) { await sleep(500); continue; }
        const batch = [];
        for (let k = 0; k < BATCH; k++) batch.push(await read(segments[(n + k) % segments.length]));
        if (signal.aborted) return;
        for (const data of batch) await append(data);
        n += BATCH;
        const from = edge()[0], cut = video.currentTime - BEHIND;
        if (cut - from > 6) { const gone = new Promise(resolve => buffer.addEventListener('updateend', resolve, {once:true})); buffer.remove(from, cut); await gone; }
        if (signal.aborted) return;
        if (source.readyState === 'open') source.endOfStream();
        stop.laps = (stop.laps || 0) + 1;
      }
    } catch (e) {
      if (signal.aborted) return;
      stop.endless = false; stop.broke = String((e && e.message) || e);
      try { if (source.readyState === 'open' && !buffer.updating) source.endOfStream(); } catch (e2) { /* it plays what it has */ }
    }
  }

  const stop = () => {
    controller.abort();
    if (url) URL.revokeObjectURL(url);
  };
  stop.offset = 0; stop.endless = endless;
  if (window.MediaSource) {
    const source = new MediaSource();
    source.addEventListener('sourceopen', () => open(source).catch(fail), {once:true});
    url = URL.createObjectURL(source);
    video.src = url;
  } else {
    open(null).catch(fail);
  }
  return stop;
}
