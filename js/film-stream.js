// Static, silent H.264. Native HLS on Apple devices, otherwise append the same
// fragments to a single MediaSource so the video element survives every join.
export function streamFilm(video, light, failed) {
  const base = 'cinema/media/v3/' + (light ? '30/' : '60/');
  if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = base + 'index.m3u8';
    return () => {};
  }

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
    for (const file of segments) {
      if (signal.aborted) return;
      const data = await read(file);
      if (signal.aborted) return;
      await append(data);
    }
    if (!signal.aborted && source.readyState === 'open') source.endOfStream();
  }

  if (window.MediaSource) {
    const source = new MediaSource();
    source.addEventListener('sourceopen', () => open(source).catch(fail), {once:true});
    url = URL.createObjectURL(source);
    video.src = url;
  } else {
    open(null).catch(fail);
  }
  return () => {
    controller.abort();
    if (url) URL.revokeObjectURL(url);
  };
}
