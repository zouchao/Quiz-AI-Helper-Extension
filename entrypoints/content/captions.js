// Video subtitles as reference material: WebVTT / SRT parsing, YouTube transcript scraping,
// and formatting cues into timestamped paragraphs the AI can cite ("[3:25] ...").

// "01:02:03.456" / "02:03,456" / "2:03" → seconds
function parseTime(s) {
    const parts = s.trim().replace(',', '.').split(':').map(Number);
    return parts.reduce((acc, n) => acc * 60 + n, 0);
}

// Does this text look like a WebVTT / SRT file? (scanned <track> urls often have no extension)
export function isSubtitleText(text) {
    const head = text.replace(/^﻿/, '').slice(0, 500);
    return /^WEBVTT/.test(head) || /^\s*\d+\s*\n\s*\d{1,2}:\d{2}:\d{2}[,.]\d{3}\s*-->/.test(head);
}

// WebVTT or SRT → [{ start, text }]
export function parseSubtitles(text) {
    const cues = [];
    const blocks = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/);
    for (const block of blocks) {
        const lines = block.split('\n');
        const i = lines.findIndex(l => l.includes('-->'));
        if (i < 0) continue; // header, NOTE, STYLE, REGION
        const body = lines.slice(i + 1).join(' ')
            .replace(/<[^>]+>/g, '')          // <c>, <v Speaker>, <00:00:01.000> karaoke tags
            .replace(/\{\\[^}]*\}/g, '')      // SRT/ASS style overrides
            .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
            .replace(/\s+/g, ' ').trim();
        if (body) cues.push({ start: parseTime(lines[i].split('-->')[0]), text: body });
    }
    return cues;
}

function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}

// Cues → one "[m:ss] ..." paragraph per ~30 s, so the text stays compact but citable.
// Auto-generated captions roll (each cue repeats the previous line), so repeats are dropped.
export function formatTranscript(cues, every = 30) {
    const paras = [];
    let cur = null, prev = '';
    for (const c of cues) {
        let text = c.text;
        if (text === prev) continue;
        if (prev && text.startsWith(prev)) text = text.slice(prev.length).trim();
        prev = c.text;
        if (!text) continue;
        if (!cur || c.start - cur.start >= every) {
            cur = { start: c.start, parts: [] };
            paras.push(cur);
        }
        cur.parts.push(text);
    }
    return {
        text: paras.map(p => '[' + fmtTime(p.start) + '] ' + p.parts.join(' ')).join('\n'),
        duration: cues.length ? fmtTime(cues[cues.length - 1].start) : ''
    };
}

// ===== YouTube =====
// The timedtext API now needs a player-generated token (requests from outside the player get an
// empty body), so the transcript is read from YouTube's own "Show transcript" panel instead.

export function youtubeVideoId(loc = location) {
    if (!/(^|\.)youtube\.com$/.test(loc.hostname)) return '';
    if (loc.pathname === '/watch') return new URLSearchParams(loc.search).get('v') || '';
    const m = loc.pathname.match(/^\/(?:shorts|live)\/([\w-]{6,})/);
    return m ? m[1] : '';
}

export function youtubeTitle() {
    const h1 = document.querySelector('h1.ytd-watch-metadata, #title h1');
    return (h1 && h1.textContent.trim()) || document.title.replace(/\s*-\s*YouTube$/, '');
}

// Two layouts are live at once (A/B): classic ytd-transcript-segment-renderer and the newer
// transcript-segment-view-model
const SEGMENT_SEL = 'ytd-transcript-segment-renderer, transcript-segment-view-model';
const TS_SEL = '.segment-timestamp, .ytwTranscriptSegmentViewModelTimestamp';
const TEXT_SEL = '.segment-text, .ytAttributedStringHost';

function readSegments() {
    const cues = [];
    document.querySelectorAll(SEGMENT_SEL).forEach(el => {
        const ts = el.querySelector(TS_SEL);
        const tx = el.querySelector(TEXT_SEL);
        const text = (tx ? tx.textContent : '').replace(/\s+/g, ' ').trim();
        if (ts && text) cues.push({ start: parseTime(ts.textContent), text });
    });
    return cues;
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// → cues, or throws Error with code 'ytNoTranscript' / 'ytTimeout'
export async function grabYoutubeTranscript() {
    let cues = readSegments();
    let opened = false;
    if (!cues.length) {
        const btn = document.querySelector('ytd-video-description-transcript-section-renderer button');
        if (!btn) throw Object.assign(new Error('no transcript'), { code: 'ytNoTranscript' });
        btn.click();
        opened = true;
        // Segments render in batches: wait until they appear, then until the count settles
        let last = -1;
        for (let i = 0; i < 60; i++) {
            await sleep(250);
            const n = document.querySelectorAll(SEGMENT_SEL).length;
            if (n && n === last) break;
            last = n;
        }
        cues = readSegments();
        if (!cues.length) throw Object.assign(new Error('timeout'), { code: 'ytTimeout' });
    }
    if (opened) closeTranscriptPanel();
    return cues;
}

// Put YouTube's side panel back the way it was; best effort, layout differs between variants
function closeTranscriptPanel() {
    try {
        document.querySelectorAll('ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]').forEach(p => {
            if (!/transcript/i.test(p.getAttribute('target-id') || '')) return;
            const close = p.querySelector('#visibility-button button, #visibility-button yt-icon-button');
            if (close) close.click();
        });
    } catch (e) { /* leave it open */ }
}
