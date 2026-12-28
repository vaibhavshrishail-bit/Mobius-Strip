// Only the host constructs a player. The QR and actions are kept outside the film.
import { REALMS, REALM_STOPS, STOPS, GAME_NAME, TAGLINE } from './data.js?v=3141e7c0';
import { streamFilm, filmWays, FILM_SECONDS } from './film-stream.js?v=3141e7c0';
import { esc } from './icons.js?v=3141e7c0';

const chapters = Object.entries(REALM_STOPS).map(([key, ids]) => ({
  ...REALMS[key], stops: ids.map(id => STOPS[id].name).join('   ·   ')
}));
const media = 'cinema/media/';
// What the film is doing goes on the ?debug=1 panel, so a photo of the screen says why a film is not playing.
const note = (text) => { const B = window.GC_BOOT; if (B && B.note) B.note('film', text); };
// Whether the endless strip may be used on this screen. A screen where it stalled once goes back to the plain loop for good.
const endlessOk = { get() { try { return localStorage.getItem('gc-film-endless') !== 'no'; } catch (e) { return true; } }, no() { try { localStorage.setItem('gc-film-endless', 'no'); } catch (e) { /* not kept */ } } };
// A television has one video decoder. A film that starts while another is still being put away gets no picture, so a new
// film waits a moment after the last one was closed.
let lastGone = 0;
const kept = { get() { try { return localStorage.getItem('gc-film-way'); } catch (e) { return null; } }, set(v) { try { localStorage.setItem('gc-film-way', v); } catch (e) { /* not kept */ } } };

export class LobbyFilm {
  constructor(stage, opts = {}) {
    const root = this.root = document.createElement('section');
    root.className = 'tour';
    root.innerHTML = `
      <video muted autoplay loop playsinline preload="none" aria-hidden="true" poster="${media}still.jpg?v=tour3"></video>
      <div class="tour-brand"><h1>${esc(GAME_NAME)}</h1><p>${esc(TAGLINE)}</p></div>
      <div class="tour-caption">
        <div class="tour-route">${chapters.map(() => '<i></i>').join('')}<span></span></div>
        <h2></h2><p></p>
      </div>
      <button class="tour-toggle" type="button">Play film</button>
      <div class="tour-panel"><div class="tour-join"></div><div class="tour-roster"></div></div>`;
    stage.appendChild(root);
    const v = this.video = root.querySelector('video');
    v.muted = true; v.defaultMuted = true; // a silent film may start by itself in every browser that plays one
    // The ways this browser may show the film, starting with the one that played here last time. ?film=file (or mse, hls) forces one.
    const forced = /[?&]film=(mse|file|hls)\b/.exec(typeof location === 'undefined' ? '' : location.search);
    this.ways = forced ? [forced[1]] : filmWays(v); this.wayAt = Math.max(0, this.ways.indexOf(kept.get())); this.tried = 0;
    this.button = root.querySelector('.tour-toggle');
    this.button.onclick = () => {
      if (!v.paused) { this.userPaused = true; v.pause(); }
      else { this.userPaused = false; if (!this.stopStream || v.error) { this.tried = 0; this.load(this.preferLight); } else this.play(); }
    };
    v.onplaying = () => { this.button.textContent = 'Pause film'; this.sample = null; this.unhold(); };
    v.onpause = () => { this.button.textContent = 'Play film'; };
    v.ontimeupdate = () => {
      if (v.readyState < 2) return;
      this.caption(this.filmTime());
      if (this.light || !v.getVideoPlaybackQuality || v.paused || document.hidden) return;
      const q = v.getVideoPlaybackQuality();
      if (!this.sample) this.sample = q;
      const frames = q.totalVideoFrames - this.sample.totalVideoFrames;
      if (frames >= 150) {
        if (q.droppedVideoFrames - this.sample.droppedVideoFrames > frames * .05) this.load(true);
        this.sample = q;
      }
    };
    // An error left over from a source that has already been replaced is not a failure of the new one.
    v.onerror = () => { if (v.error !== null) this.failed(); };
    this.failed = () => {
      if (!this.light) this.load(true);
      else if (!this.nextWay('it could not be played')) {
        clearInterval(this.dog);
        if (this.stopStream) this.stopStream();
        this.stopStream = null;
        this.button.textContent = 'Retry film';
        v.style.visibility = 'hidden';
        this.caption(0);
        note('this browser could not play it (tried: ' + this.ways.join(', ') + '). The still picture is shown');
      }
    };
    this.caption(0);
    // Give less powerful screens the lighter stream first. Always leave manual playback available.
    this.preferLight = (opts.tier || 'standard') !== 'standard' || !!(navigator.connection && navigator.connection.saveData);
    if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const wait = Math.max(0, 700 - (Date.now() - lastGone));
      if (wait) this.startT = setTimeout(() => { this.startT = null; this.load(this.preferLight); }, wait); else this.load(this.preferLight);
      this.guard();
    } else note('not started: this screen asks for less motion');
  }

  // A film that was playing and has stopped by itself is started again. Nobody is at a display to do it. If it was the
  // endless strip that stopped, this screen goes back to the plain loop, now and on every later visit.
  guard() {
    clearInterval(this.pulse); let last = -1, since = Date.now(), again = 0;
    this.pulse = setInterval(() => {
      const v = this.video, now = Date.now();
      if (this.userPaused || document.hidden || !this.stopStream || !this.started || this.held) { last = v.currentTime; since = now; return; }
      if (v.currentTime !== last) { last = v.currentTime; since = now; return; }
      if (v.paused) this.play();
      if (now - since < 8000) return;
      since = now; this.started = false;
      if (this.stopStream.endless || this.stopStream.laps) { endlessOk.no(); note('the endless strip stopped on this screen: looping the plain way from now on'); this.load(this.light); }
      else if (++again <= 3) { note('stopped: starting it again'); this.load(this.light); }
      else if (!this.nextWay('it keeps stopping')) note('it keeps stopping. The still picture is shown');
    }, 2000);
    if (this.pulse && this.pulse.unref) this.pulse.unref();
  }

  way() { return this.ways[this.wayAt % this.ways.length]; }
  // Another way of showing the same film, until every way has had its turn.
  nextWay(why) {
    if (++this.tried >= this.ways.length) return false;
    const from = this.way(); this.wayAt++; note(from + ': ' + why + '. Trying ' + this.way());
    this.load(this.preferLight); return true;
  }
  // Nobody is at a display to press Play. So: ask again while the film sits paused (some browsers drop a play() made before
  // the film has any data), and if a way shows no picture in 10 seconds, move on to the next way.
  watch() {
    clearInterval(this.dog); const v = this.video, t0 = Date.now(); let last = v.currentTime, moved = 0;
    this.dog = setInterval(() => {
      if (this.userPaused || document.hidden || !this.stopStream) return;
      if (v.currentTime !== last) { last = v.currentTime; moved++; }
      if (moved >= 3) { clearInterval(this.dog); this.started = true; kept.set(this.way()); note('playing (' + this.way() + (this.light && this.way() !== 'file' ? ', lighter stream' : '') + ')'); return; }
      if (this.held) return; // only a press on the screen can start it now
      if (v.paused) this.play();
      if (!moved && Date.now() - t0 > 10000) { clearInterval(this.dog); if (!this.nextWay('no picture after 10 seconds')) note('no picture from ' + this.ways.join(', ') + '. The still picture is shown'); }
    }, 1000);
    if (this.dog && this.dog.unref) this.dog.unref();
  }
  // A browser that will not start any film without a press: the first press of anything on the screen starts it.
  hold() {
    if (this.held) return; this.held = () => { this.unhold(); if (!this.userPaused) this.play(); };
    ['keydown', 'pointerdown', 'click'].forEach((k) => document.addEventListener(k, this.held, true));
    this.button.textContent = 'Press OK to play film'; this.button.classList.toggle('held', true); note('this browser holds films until a button is pressed');
  }
  unhold() { this.button.classList.toggle('held', false); if (!this.held) return; ['keydown', 'pointerdown', 'click'].forEach((k) => document.removeEventListener(k, this.held, true)); this.held = null; }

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

  // Where the film is, whatever the video's own clock says: an endless strip keeps counting past the film's length.
  filmTime() { const st = this.stopStream, t = this.video.currentTime + ((st && st.offset) || 0); return ((t % FILM_SECONDS) + FILM_SECONDS) % FILM_SECONDS; }

  load(light) {
    const v = this.video, at = this.filmTime();
    this.light = light || this.way() === 'file'; // the plain file is the lighter stream already
    this.sample = null;
    v.style.visibility = '';
    v.onloadedmetadata = () => { if (this.stopStream && this.stopStream.endless) return; if (at > 0 && at < v.duration) v.currentTime = at; }; // an endless strip already begins at the right piece
    if (this.stopStream) this.stopStream();
    // A browser that cannot stream the film at all must not take the lobby down with it.
    try { this.stopStream = streamFilm(v, light, this.failed, this.way(), { endless: endlessOk.get(), from: at }); }
    catch (e) { this.stopStream = null; this.light = true; this.failed(); return; }
    note('loading (' + this.way() + ')');
    if (v.src) this.play();
    this.watch();
  }

  play() {
    let p; try { p = this.video.play(); } catch (e) { return; }
    if (p && p.catch) p.catch((e) => {
      if (e && e.name === 'NotAllowedError') this.hold();
      if (this.video.paused && !this.video.error && !this.held) this.button.textContent = 'Play film';
    });
  }

  update(join, roster) {
    if (join !== this.join) { this.root.querySelector('.tour-join').innerHTML = join; this.join = join; }
    if (roster !== this.roster) { this.root.querySelector('.tour-roster').innerHTML = roster; this.roster = roster; }
  }

  destroy() {
    const v = this.video; clearInterval(this.dog); clearInterval(this.pulse); clearTimeout(this.startT); this.unhold(); lastGone = Date.now();
    v.onplaying = v.onpause = v.onloadedmetadata = v.ontimeupdate = v.onerror = null;
    if (this.stopStream) this.stopStream();
    v.pause(); v.removeAttribute('src'); v.load();
    this.root.remove();
  }
}
