// Only the host constructs a player. The QR and actions are kept outside the film.
import { REALMS, REALM_STOPS, STOPS, GAME_NAME, TAGLINE } from './data.js?v=b4c0fa53';
import { streamFilm } from './film-stream.js?v=b4c0fa53';
import { esc } from './icons.js?v=b4c0fa53';

const chapters = Object.entries(REALM_STOPS).map(([key, ids]) => ({
  ...REALMS[key], stops: ids.map(id => STOPS[id].name).join('   ·   ')
}));
const media = 'cinema/media/';

export class LobbyFilm {
  constructor(stage, opts = {}) {
    const root = this.root = document.createElement('section');
    root.className = 'tour';
    root.innerHTML = `
      <video muted loop playsinline preload="none" aria-hidden="true" poster="${media}still.jpg?v=tour3"></video>
      <div class="tour-brand"><h1>${esc(GAME_NAME)}</h1><p>${esc(TAGLINE)}</p></div>
      <div class="tour-caption">
        <div class="tour-route">${chapters.map(() => '<i></i>').join('')}<span></span></div>
        <h2></h2><p></p>
      </div>
      <button class="tour-toggle" type="button">Play film</button>
      <div class="tour-panel"><div class="tour-join"></div><div class="tour-roster"></div></div>`;
    stage.appendChild(root);
    const v = this.video = root.querySelector('video');
    v.muted = true;
    this.button = root.querySelector('.tour-toggle');
    this.button.onclick = () => {
      if (!v.paused) v.pause();
      else if (!this.stopStream || v.error) this.load(false);
      else this.play();
    };
    v.onplaying = () => { this.button.textContent = 'Pause film'; this.sample = null; };
    v.onpause = () => { this.button.textContent = 'Play film'; };
    v.ontimeupdate = () => {
      if (v.readyState < 2) return;
      this.caption(v.currentTime);
      if (this.light || !v.getVideoPlaybackQuality || v.paused || document.hidden) return;
      const q = v.getVideoPlaybackQuality();
      if (!this.sample) this.sample = q;
      const frames = q.totalVideoFrames - this.sample.totalVideoFrames;
      if (frames >= 150) {
        if (q.droppedVideoFrames - this.sample.droppedVideoFrames > frames * .05) this.load(true);
        this.sample = q;
      }
    };
    this.failed = v.onerror = () => {
      if (!this.light) this.load(true);
      else {
        if (this.stopStream) this.stopStream();
        this.stopStream = null;
        this.button.textContent = 'Retry film';
        v.style.visibility = 'hidden';
        this.caption(0);
      }
    };
    this.caption(0);
    // The film plays by itself on every screen but one given the Basic quality, which has no film. It needs no help
    // from the quality tier: it moves to the lighter stream if frames are dropped, and to the still picture if the
    // browser cannot play it at all.
    const tier = opts.tier || 'standard';
    if (tier === 'basic') this.button.hidden = true;
    if (tier !== 'basic' && (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      this.load(!!(navigator.connection && navigator.connection.saveData));
    }
  }

  caption(t) {
    // Captions stay tied to the media clock through seeking, buffering and loopback.
    // -1 is the overhead view, 8 and 9 are opposite passes of the same twist.
    const idx = t < 4 || t >= 38 ? -1
      : t < 16 ? Math.floor((t - 4) / 3)
      : t < 22 ? 8
      : t < 34 ? 4 + Math.floor((t - 22) / 3)
      : 9;
    if (idx === this.index) return;
    this.index = idx;
    const box = this.root.querySelector('.tour-caption');
    box.hidden = idx === -1;
    if (box.hidden) return;
    box.querySelector('.tour-route').hidden = idx >= 8;
    if (idx >= 8) {
      box.querySelector('h2').textContent = 'The Twist';
      box.querySelector('p').textContent = idx === 8 ? 'From the Above to the Below' : 'From the Below to the Above';
      return;
    }
    const c = chapters[idx];
    box.querySelector('h2').textContent = c.name;
    box.querySelector('p').textContent = c.stops;
    box.querySelector('span').textContent = `The ${c.side}   /   0${idx + 1}`;
    box.querySelectorAll('i').forEach((el, i) => el.classList.toggle('current', i === idx));
  }

  load(light) {
    const v = this.video, at = v.currentTime;
    this.light = light;
    this.sample = null;
    v.style.visibility = '';
    v.onloadedmetadata = () => { if (at > 0 && at < v.duration) v.currentTime = at; };
    if (this.stopStream) this.stopStream();
    // A browser that cannot stream the film at all must not take the lobby down with it.
    try { this.stopStream = streamFilm(v, light, this.failed); }
    catch (e) { this.stopStream = null; this.light = true; this.failed(); return; }
    if (v.src) this.play();
  }

  play() {
    const p = this.video.play();
    if (p) p.catch(() => { if (this.video.paused && !this.video.error) this.button.textContent = 'Play film'; });
  }

  update(join, roster) {
    if (join !== this.join) { this.root.querySelector('.tour-join').innerHTML = join; this.join = join; }
    if (roster !== this.roster) { this.root.querySelector('.tour-roster').innerHTML = roster; this.roster = roster; }
  }

  destroy() {
    const v = this.video;
    v.onplaying = v.onpause = v.onloadedmetadata = v.ontimeupdate = v.onerror = null;
    if (this.stopStream) this.stopStream();
    v.pause(); v.removeAttribute('src'); v.load();
    this.root.remove();
  }
}
