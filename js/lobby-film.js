// Only the host constructs a player. The QR and actions are kept outside the film.
import { REALMS, REALM_STOPS, STOPS, GAME_NAME, TAGLINE } from './data.js?v=dbc61435';
import { esc } from './icons.js?v=dbc61435';

const chapters = Object.entries(REALM_STOPS).map(([key, ids]) => ({
  ...REALMS[key], stops: ids.map(id => STOPS[id].name).join('   ·   ')
}));
const media = 'cinema/media/';

export class LobbyFilm {
  constructor(stage) {
    const root = this.root = document.createElement('section');
    root.className = 'tour';
    root.innerHTML = `
      <video muted loop playsinline preload="none" aria-hidden="true" poster="${media}still.jpg"></video>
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
      else if (!v.src || v.error) this.load(false);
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
    v.onerror = () => {
      if (!this.light) this.load(true);
      else {
        this.button.textContent = 'Retry film';
        v.style.visibility = 'hidden';
        this.caption(17.45);
      }
    };
    this.caption(17.45);
    if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.load(!!(navigator.connection && navigator.connection.saveData));
    }
  }

  caption(t) {
    const idx = Math.floor(t / 5) % chapters.length;
    if (idx === this.index) return;
    this.index = idx;
    const c = chapters[idx], box = this.root.querySelector('.tour-caption');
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
    v.src = media + (light ? 'journey30.mp4' : 'journey.mp4');
    this.play();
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
    v.pause(); v.removeAttribute('src'); v.load();
    this.root.remove();
  }
}
