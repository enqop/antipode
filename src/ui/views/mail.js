// The mailbox of somebody who has to decide. Above, what a person sees. Below, in
// each letter, what the computers have found out about it.

import { h, svg } from '../dom.js';

const PLACE = { inbox: 'In the inbox', spam: 'In the spam folder', refused: 'Refused. Nobody ever sees it.' };
const MARKS = { yes: 'M3.5 8.5l3 3 6-7', no: 'M4 4l8 8M12 4l-8 8', none: 'M4 8h8' };
const mark = (how) => svg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, svg('path', { d: MARKS[how], fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

/** The three questions, and what came out, in words that a person can check. */
function checks(l) {
  const domain = l.from.split('@')[1];
  const s = l.spf;
  const sender = s.fits ? ['yes', `This computer may send for ${s.domain}.`]
    : s.result === 'none' ? ['none', `${s.domain} does not say which computers may send for it.`]
      : s.result === 'pass' ? ['none', `This computer may send for ${s.domain}. But the letter says ${domain}.`]
        : s.result === 'permerror' ? ['no', `The list of ${s.domain} has a mistake, so it does not count.`] : ['no', `This computer is not on the list of ${s.domain}.`];
  const own = l.dkim.find((x) => x.result === 'pass' && l.dkimFits) ?? l.dkim[0];
  const signed = !own ? ['none', 'Nobody has signed it.']
    : own.result === 'pass' && l.dkimFits ? ['yes', `Signed by ${own.d}, and the signature is right.`]
      : own.result === 'pass' ? ['none', `Signed by ${own.d}. But the letter says ${domain}.`]
        : own.result === 'none' ? ['no', `Signed, but there is no key at ${own.at}.`] : ['no', 'The signature does not fit the key.'];
  const p = l.dmarc.policy;
  const wish = !p ? ['none', `${domain} does not say what should happen with forged letters.`]
    : l.proven ? ['yes', `It really comes from ${domain}.`]
      : [p === 'none' ? 'none' : 'no', `It does not come from ${domain}. ${{ none: 'And the owner says: let it through, and tell me.', quarantine: 'The owner says: put it into the spam folder.', reject: 'The owner says: refuse it.' }[p] ?? ''}`];
  return [['SPF', ...sender], ['DKIM', ...signed], ['DMARC', ...wish]];
}

export function mailView(host, report) {
  const rows = (report.letters ?? []).map((l) => {
    const el = h('li', { class: `letter ${l.where}` },
      h('span.face', { 'aria-hidden': 'true' }, (l.name ?? l.from)[0]),
      h('.paper',
        h('p.who', h('b', l.name ?? l.from), h('code', l.from)),
        h('p.subject', l.subject ?? ''),
        l.text ? h('p.text', l.text) : null,
        h('ul.checks', checks(l).map(([name, how, words]) => h('li', { class: how }, mark(how), h('b', name), h('span', words)))),
        h('p.fate', h('strong', PLACE[l.where]), l.by ? h('span', { class: l.false ? 'by false' : 'by' }, `Really written by ${l.by}`) : null)));
    return [el, l.at];
  });
  const empty = h('p.quiet', 'No letters yet.');
  host.replaceChildren(h('ol.letters', rows.map(([el]) => el)), empty);
  return {
    draw(t) {
      let n = 0;
      for (const [el, at] of rows) ((el.hidden = at > t), (n += at <= t));
      empty.hidden = n > 0;
    },
  };
}
