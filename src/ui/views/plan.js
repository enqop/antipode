// What Terraform is going to do, the way it prints it, with the words that people
// need to read it.

import { h } from '../dom.js';

const KIND = { '+': 'add', '~': 'change', '-': 'gone', '-/+': 'gone', '': '' };
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function planView(host, report) {
  if (!report.plans?.length) return host.replaceChildren(h('p.quiet', 'Terraform has not been asked.')), { draw() {} };
  host.replaceChildren(...report.plans.map((p, i) => h('section.plan', { 'aria-label': `Plan ${i + 1}` },
    h('p.command', h('span', '$ '), p.applied ? 'terraform apply' : 'terraform plan'),
    h('pre', { tabindex: '0' }, p.lines.map(([sign, text]) => h('span', { class: `l ${KIND[sign]}` }, `${text}\n`))),
    p.applied ? h('p', { class: p.applied === true ? 'done' : 'failed' }, p.applied === true ? 'Apply complete.' : p.applied.join(' ')) : null,
    h('p.small.quiet', p.add + p.change + p.destroy === 0 ? 'The file and Cloudflare say the same.' : [
      p.add && `${count(p.add, 'thing is', 'things are')} new`, p.change && `${count(p.change, 'thing changes', 'things change')} and ${p.change === 1 ? 'stays' : 'stay'} where ${p.change === 1 ? 'it is' : 'they are'}`, p.destroy && `${count(p.destroy, 'thing is', 'things are')} taken away`,
    ].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()) + '.'))));
  return { draw() {} };
}
