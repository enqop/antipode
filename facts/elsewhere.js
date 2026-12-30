// What we say about attacks, and who has seen it. These numbers do not come from
// Cloudflare's documentation but from reports, papers and blogs, so no program can
// check them for us. Read on the day under READ.
//
//   say   what we take from it, in plain words
//   who   who says it
//   when  when they said it
//   url   where

export const READ = '2026-12-30';

const FRONT = 'https://blog.cloudflare.com/defending-against-ai-powered-cyber-attacks/';
const ORCHESTRA = 'https://blog.cloudflare.com/adapting-to-ai-penetration-testing-orchestrators/';

export const elsewhere = {
  // ------------------------------------------------------ who comes, and why ---
  'seen.ct': { say: 'In 2018, researchers made eleven new addresses and told nobody. The first lookups came after 73 seconds to three minutes, the first visits mostly within two hours.', who: 'Scheitle and others, Internet Measurement Conference', when: '2018', url: 'https://arxiv.org/abs/1809.08325' },
  'seen.pentests': { say: 'In November 2026 Cloudflare saw thirty times as many requests from programs that attack by themselves as on the first of October.', who: 'Cloudflare', when: '2026-11-13', url: ORCHESTRA },
  'seen.previews': { say: 'In a real attack, a program guessed the numbers of test versions for six hours. About 800 of 3,000 guesses were right. Nobody had locked them.', who: 'Cloudflare', when: '2026-12-22', url: FRONT },
  'seen.twin': { say: 'In the same attack, the address of the company was protected, and the address that the platform gives to every program was not. Behind both was the same data.', who: 'Cloudflare', when: '2026-12-22', url: FRONT },
  'seen.walk': { say: 'Then it counted: about 300 numbers in two minutes, one after the other, without a login.', who: 'Cloudflare', when: '2026-12-22', url: FRONT },
  'seen.errors': { say: 'On a page for new passwords, a program needed three answers to learn the whole form: 415, then 400, then 500.', who: 'Cloudflare', when: '2026-12-22', url: FRONT },
  'seen.invoices': { say: 'With one half-finished login and numbers that count up, somebody took 7,156 documents of other people in one day.', who: 'Cloudflare', when: '2026-12-22', url: FRONT },
  'seen.token': { say: 'One stolen key that could only read was enough to carry away 28 gigabytes in ten hours.', who: 'Cloudflare', when: '2026-12-22', url: FRONT },
  'seen.spies': { say: 'In 2025, a group let a language model do 80 to 90 percent of the work of a spying campaign against about thirty organizations. People decided four to six times per target.', who: 'Anthropic', when: '2025-11-13', url: 'https://www.anthropic.com/news/disrupting-AI-espionage' },
  'seen.holes': { say: 'In 2026, breaches began with a hole in software more often than with a stolen password: 31 percent. That is new in nineteen years of this report.', who: 'Verizon, Data Breach Investigations Report', when: '2026', url: 'https://www.verizon.com/about/news/breach-industry-wide-dbir-finds' },

  'owasp.first': { say: 'In the OWASP list of the ten most serious risks, first place in 2025 is still this: a program does not check whether somebody may do what they ask for.', who: 'OWASP Top 10', when: '2025', url: 'https://owasp.org/Top10/2025/A01_2025-Broken_Access_Control/' },

  // ------------------------------------------------------------- passwords ---
  'seen.reuse': { say: 'Of all logins that worked, 41 percent used a password that had already been stolen somewhere.', who: 'Cloudflare', when: '2025-03-17', url: 'https://blog.cloudflare.com/password-reuse-rampant-half-user-logins-compromised/' },
  'seen.leakedbots': { say: 'And 95 percent of the tries with a stolen password came from programs.', who: 'Cloudflare', when: '2025-03-17', url: 'https://blog.cloudflare.com/password-reuse-rampant-half-user-logins-compromised/' },
  'seen.stuffing': { say: 'On an ordinary day, one login in five is a program with a list of stolen passwords.', who: 'Verizon', when: '2025', url: 'https://www.verizon.com/business/resources/articles/credential-stuffing-attacks-2025-dbir-research/' },

  'seen.scams': { say: 'In 2025, people in the United States reported a loss of 893 million dollars to frauds that used AI: copied voices, false pictures, letters written by programs.', who: 'FBI Internet Crime Report, reported by Malwarebytes', when: '2026-06', url: 'https://www.malwarebytes.com/blog/news/2026/06/americans-lost-nearly-900-million-to-ai-powered-scams-fbi-says' },

  // ---------------------------------------------------------------- keys ---
  'seen.key8': { say: 'Researchers left working keys in public packages. The fastest one was tried 7.86 seconds after it had been published.', who: 'Stony Brook University, reported by Malwarebytes', when: '2026-11-24', url: 'https://www.malwarebytes.com/blog/ai/2026/11/a-bot-tested-an-aws-key-within-8-seconds-of-exposure' },
  'seen.secrets': { say: 'In 2025, people put 28.65 million new keys into public code. Of those from 2022, more than 64 percent still worked in January 2026.', who: 'GitGuardian', when: '2026', url: 'https://blog.gitguardian.com/the-state-of-secrets-sprawl-2026/' },

  // --------------------------------------------------- models, and packages ---
  'seen.trifecta': { say: 'Private data, words from strangers, and a way to send something out: whoever gives all three to a language model has built a leak.', who: 'Simon Willison', when: '2025-06-16', url: 'https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/' },
  'seen.second': { say: 'Researchers tried twelve published defences against orders hidden in text. With patience they got past most of them more than 90 percent of the time.', who: 'Nasr and others, USENIX Security', when: '2025-10-10', url: 'https://arxiv.org/abs/2510.09023' },
  'seen.two': { say: 'The security team of Meta has a rule of two: strangers’ words, private things, changing something or sending it out. An agent may have two of them, and for the third it asks a person.', who: 'Meta', when: '2025-10-31', url: 'https://ai.meta.com/blog/practical-ai-agent-security/' },
  'owasp.llm': { say: 'In the OWASP list for programs with language models, first place in 2026 is a letter that gives orders to the model.', who: 'OWASP Top 10 for LLM Applications, reported by Help Net Security', when: '2026-08-06', url: 'https://www.helpnetsecurity.com/2026/08/06/owasp-2026-llm-top-10-released/' },
  'seen.npm': { say: 'In May 2026, 84 poisoned packages of one well-known project appeared within six minutes. Each of them came with a valid proof of where it was built.', who: 'Unit 42', when: '2026', url: 'https://unit42.paloaltonetworks.com/monitoring-npm-supply-chain-attacks/' },
  'seen.bitwarden': { say: 'In April 2026, a poisoned version of a well-known tool was online for an hour and a half before somebody noticed.', who: 'Unit 42', when: '2026', url: 'https://unit42.paloaltonetworks.com/monitoring-npm-supply-chain-attacks/' },
  'seen.axios': { say: 'In March 2026, a poisoned version of axios was found about three hours after it was published. Axios is downloaded more than 100 million times a week.', who: 'Datadog Security Labs', when: '2026', url: 'https://securitylabs.datadoghq.com/articles/dependency-cooldowns/' },
  'seen.cooldown': { say: 'GitHub’s Dependabot waits three days before it suggests a new version. Repairs for known holes do not have to wait.', who: 'GitHub', when: '2026', url: 'https://blog.github.com/security/supply-chain-security/the-case-for-a-cooldown-why-dependabot-now-waits-before-issuing-version-updates/' },
  'seen.slop': { say: 'Five coding models have invented a package name in 4.6 to 6.1 of 100 answers. All five invented the same 127 names, and 53 of them could still be registered.', who: 'A. Churilov, preprint', when: '2026', url: 'https://www.alphaxiv.org/abs/2605.17062' },

  // ----------------------------------------------------------------- holes ---
  'seen.react': { say: 'A hole in React became known on 3 December 2025. The first tries came within hours, and in the eight days after that there were 582 million.', who: 'Cloudflare', when: '2025-12', url: 'https://blog.cloudflare.com/react2shell-rsc-vulnerabilities-exploitation-threat-brief/' },
  'seen.used': { say: 'In January 2026, 5,045 new holes in software became known, and in August 10,740. About one in 430 was used in an attack. Until somebody used one of these, it took 120 days in 2025, and 80 in the first half of 2026.', who: 'Google Threat Intelligence, in CSO', when: '2026', url: 'https://www.csoonline.com/article/4230247/ai-accelerates-n-day-attacks-as-flaw-disclosures-and-exploits-double.html' },
  'seen.log': { say: 'After an attack in December 2026, the team at Cloudflare wrote: rules that only write a log do not stop anything.', who: 'Cloudflare', when: '2026-12-22', url: FRONT },
  'seen.audit': { say: 'Cloudflare has tested its published skill for security audits: it found seven of ten known holes, for 15 to 100 dollars a run.', who: 'Cloudflare', when: '2026-12-09', url: 'https://blog.cloudflare.com/new-security-audit-skill/' },

  // ----------------------------------------------------------------- after ---
  'law.72h': { say: 'In the European Union, a company has to report a loss of personal data within 72 hours after it has noticed.', who: 'GDPR, article 33', when: '2016', url: 'https://gdpr-info.eu/art-33/' },
};
