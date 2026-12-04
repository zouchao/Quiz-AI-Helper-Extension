// PowerPoint (.pptx) text extraction. A .pptx is a zip of XML parts, so this reads the zip
// directly (native DecompressionStream, no extra library) and pulls the text of each slide
// plus its speaker notes, in presentation order.

// Zip entries by name → { method, offset, size }, read from the central directory
function readZipIndex(buf) {
    const dv = new DataView(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
        if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('not a zip file');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    const entries = {};
    for (let n = 0; n < count; n++) {
        if (dv.getUint32(p, true) !== 0x02014b50) break;
        const method = dv.getUint16(p + 10, true);
        const size = dv.getUint32(p + 20, true);
        const nameLen = dv.getUint16(p + 28, true);
        const extraLen = dv.getUint16(p + 30, true);
        const commentLen = dv.getUint16(p + 32, true);
        const local = dv.getUint32(p + 42, true);
        const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
        entries[name] = { method, local, size };
        p += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
}

async function readZipText(buf, entries, name) {
    const e = entries[name];
    if (!e) return null;
    const dv = new DataView(buf);
    const start = e.local + 30 + dv.getUint16(e.local + 26, true) + dv.getUint16(e.local + 28, true);
    const raw = new Uint8Array(buf, start, e.size);
    if (e.method === 0) return new TextDecoder().decode(raw);
    if (e.method !== 8) throw new Error('unsupported zip compression');
    const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).text();
}

const parseXml = (s) => new DOMParser().parseFromString(s, 'application/xml');

// Relationship id → absolute part path, from a .rels file next to `part`
async function readRels(buf, entries, part) {
    const dir = part.slice(0, part.lastIndexOf('/') + 1);
    const xml = await readZipText(buf, entries, dir + '_rels/' + part.slice(dir.length) + '.rels');
    const map = {};
    if (!xml) return map;
    for (const r of parseXml(xml).getElementsByTagName('Relationship')) {
        const target = r.getAttribute('Target');
        map[r.getAttribute('Id')] = { type: r.getAttribute('Type') || '', path: resolvePath(dir, target) };
    }
    return map;
}

function resolvePath(dir, target) {
    if (target.startsWith('/')) return target.slice(1);
    const parts = (dir + target).split('/');
    const out = [];
    for (const s of parts) {
        if (s === '..') out.pop();
        else if (s && s !== '.') out.push(s);
    }
    return out.join('/');
}

// One line per paragraph (<a:p>), runs (<a:t>) joined
function xmlText(xml) {
    const doc = parseXml(xml);
    const lines = [];
    for (const p of doc.getElementsByTagNameNS('*', 'p')) {
        if (p.namespaceURI && !/drawingml/.test(p.namespaceURI)) continue;
        const line = Array.from(p.getElementsByTagNameNS('*', 't')).map(t => t.textContent).join('');
        if (line.trim()) lines.push(line.trim());
    }
    return lines.join('\n');
}

// → [{ page, text }] for slides that have any text; notes are appended under `notesLabel`
export async function extractPptx(buf, notesLabel) {
    const entries = readZipIndex(buf);
    const presXml = await readZipText(buf, entries, 'ppt/presentation.xml');
    if (!presXml) throw new Error('not a PowerPoint file');
    const rels = await readRels(buf, entries, 'ppt/presentation.xml');
    const ids = Array.from(parseXml(presXml).getElementsByTagNameNS('*', 'sldId'))
        .map(el => el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || el.getAttribute('r:id'));
    let slides = ids.map(id => rels[id] && rels[id].path).filter(Boolean);
    // Fallback: no usable slide list, go by file name number
    if (!slides.length) {
        slides = Object.keys(entries).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))
            .sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
    }
    const pages = [];
    for (let i = 0; i < slides.length; i++) {
        const xml = await readZipText(buf, entries, slides[i]);
        if (!xml) continue;
        let text = xmlText(xml);
        const notesRel = Object.values(await readRels(buf, entries, slides[i])).find(r => /notesSlide$/.test(r.type));
        if (notesRel) {
            const notesXml = await readZipText(buf, entries, notesRel.path);
            // Notes parts also hold the slide-number placeholder; skip lone digits
            const notes = notesXml ? xmlText(notesXml).split('\n').filter(l => !/^\d+$/.test(l)).join('\n') : '';
            if (notes) text += (text ? '\n' : '') + notesLabel + notes;
        }
        if (text.trim()) pages.push({ page: i + 1, text });
    }
    return pages;
}
